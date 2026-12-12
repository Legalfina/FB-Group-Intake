// Saving one person: build their row, make sure they are not a duplicate, then hand the row to each destination
// in turn. The first destination that fails stops everything, so the page never approves somebody who is not saved
// everywhere the owner asked for.
import { destinationFor } from '../destinations';
import type { PersonToSave } from '../destinations/destination';
import { personToSave } from '../destinations/person';
import { columnValue, type SavingContext } from '../shared/columns';
import type { ResendAnswer, SavePersonAnswer } from '../shared/messages';
import { findGroup, loadHistory, loadSettings, writeHistoryEntry } from '../shared/storage';
import type { DestinationResult, DestinationSetup, GroupSetup, HistoryEntry, MemberRequest, Settings } from '../shared/types';

/** Lets tests stand in for the browser's permission check. */
export type HasAccess = (sitePatterns: string[]) => Promise<boolean>;

const browserHasAccess: HasAccess = sitePatterns =>
  sitePatterns.length === 0 ? Promise.resolve(true) : chrome.permissions.contains({ origins: sitePatterns });

export async function savePerson(groupKey: string, request: MemberRequest, hasAccess: HasAccess = browserHasAccess): Promise<SavePersonAnswer> {
  const settings = await loadSettings();
  const group = findGroup(settings, groupKey);
  if (!group) {
    return { status: 'failed', message: 'This group is not set up yet. Open the settings to set it up.', results: [] };
  }

  const destinations = group.destinations.filter(destination => destination.isOn);
  if (destinations.length === 0) {
    return { status: 'failed', message: 'Choose where to save people first: open the settings and add a destination.', results: [] };
  }

  const context: SavingContext = { groupName: group.groupName, savedAt: new Date() };
  const duplicateCheckColumn = group.columns.find(column => column.id === group.duplicateCheckColumnId);
  const duplicateCheckValue = duplicateCheckColumn ? columnValue(group, duplicateCheckColumn.id, request, context).trim() : '';

  // A person without a value in the duplicate check's column (usually: no email) cannot be told apart from anyone
  // else, so they are never saved. The page decides what to do with them from the group's own choice.
  if (duplicateCheckColumn && duplicateCheckValue.length === 0) {
    return { status: 'missingValue', columnName: duplicateCheckColumn.name };
  }

  const history = await loadHistory();
  const earlierSave = findEarlierSave(history, group, duplicateCheckValue, destinations);
  if (earlierSave) {
    return { status: 'savedBefore', historyId: earlierSave.id };
  }

  const person = personToSave(group, request, context);
  if (person.row.length === 0) {
    return { status: 'failed', message: 'Every column is switched off. Open the settings and switch on what to save.', results: [] };
  }
  const results = await saveToEach(destinations, person, settings, hasAccess);
  const failure = results.find(result => result.outcome.status === 'failed');

  const entry = historyEntryFor(group, request, person, duplicateCheckValue, results, settings.keepsHistory);
  await writeHistoryEntry(entry);

  if (failure && failure.outcome.status === 'failed') {
    return { status: 'failed', message: `${failure.destinationName}: ${failure.outcome.message}`, results };
  }
  return { status: 'saved', historyId: entry.id, results };
}

/**
 * An earlier, complete save of the same person: same group, same duplicate check value, and every destination
 * that is on today took them then. A destination added since makes the earlier save incomplete, so the person is
 * sent again (the destinations that have them answer "already there").
 */
function findEarlierSave(history: HistoryEntry[], group: GroupSetup, duplicateCheckValue: string, destinations: DestinationSetup[]): HistoryEntry | undefined {
  if (duplicateCheckValue.length === 0) {
    return undefined;
  }
  const wanted = duplicateCheckValue.toLowerCase();
  return history.find(entry => {
    const isSamePerson = entry.groupKey === group.groupKey && entry.duplicateCheckValue.toLowerCase() === wanted;
    const coversEveryDestination = destinations.every(destination =>
      entry.results.some(result => result.destinationId === destination.id && result.outcome.status !== 'failed')
    );
    return isSamePerson && entry.wasSaved && coversEveryDestination;
  });
}

async function saveToEach(destinations: DestinationSetup[], person: PersonToSave, settings: Settings, hasAccess: HasAccess): Promise<DestinationResult[]> {
  const results: DestinationResult[] = [];

  for (const setup of destinations) {
    const destination = destinationFor(setup);
    const destinationName = destination.nameOf(setup);
    const outcome = await saveToOne(setup, person, settings, hasAccess);
    results.push({ destinationId: setup.id, destinationName, outcome });

    if (outcome.status === 'failed') {
      // Stop here: the destinations after this one are not tried, and the person is not approved.
      break;
    }
  }
  return results;
}

async function saveToOne(setup: DestinationSetup, person: PersonToSave, settings: Settings, hasAccess: HasAccess): Promise<DestinationResult['outcome']> {
  const destination = destinationFor(setup);

  const missing = destination.whatIsMissing(setup);
  if (missing) {
    return { status: 'failed', message: missing };
  }

  const isAllowed = await hasAccess(destination.sitesNeeded(setup, settings));
  if (!isAllowed) {
    return { status: 'failed', message: 'The browser has not been allowed to reach it yet. Open the settings and press Test on this destination.' };
  }

  try {
    return await destination.save(setup, person, settings);
  } catch (error) {
    // A destination should never throw, but a bug in one must not approve a person who was not saved.
    const reason = error instanceof Error ? error.message : String(error);
    return { status: 'failed', message: `Something went wrong (${reason}).` };
  }
}

function historyEntryFor(
  group: GroupSetup,
  request: MemberRequest,
  person: PersonToSave,
  duplicateCheckValue: string,
  results: DestinationResult[],
  keepsDetails: boolean
): HistoryEntry {
  const wasSaved = results.length > 0 && results.every(result => result.outcome.status !== 'failed');
  return {
    id: crypto.randomUUID(),
    groupKey: group.groupKey,
    groupName: group.groupName,
    savedAt: new Date().toISOString(),
    // With history switched off only the duplicate check's value is kept, which the check itself needs.
    personName: keepsDetails ? request.name : '',
    duplicateCheckValue,
    row: keepsDetails ? person.row : [],
    results,
    wasSaved,
    wasApproved: false
  };
}

/** Marks a history entry's person as approved on Facebook. */
export async function markApproved(historyId: string): Promise<void> {
  const history = await loadHistory();
  const entry = history.find(candidate => candidate.id === historyId);
  if (entry) {
    await writeHistoryEntry({ ...entry, wasApproved: true });
  }
}

/**
 * History's "Send again" (what Groupboss calls re-syncing a failed lead): saves the person a history entry holds to
 * every destination that is on now and didn't take them before, top to bottom, stopping at the first refusal.
 * Never approves anyone: the person may be approved already, or still waiting on Facebook.
 */
export async function resendHistoryEntry(historyId: string, hasAccess: HasAccess = browserHasAccess): Promise<ResendAnswer> {
  const [settings, history] = await Promise.all([loadSettings(), loadHistory()]);
  const entry = history.find(candidate => candidate.id === historyId);
  if (!entry) {
    return { status: 'failed', message: 'That entry is no longer in the history.' };
  }
  if (entry.row.length === 0) {
    return { status: 'failed', message: "This person's details weren't kept (history was switched off), so they can't be sent again." };
  }
  const group = findGroup(settings, entry.groupKey);
  if (!group) {
    return { status: 'failed', message: 'The group of this entry is no longer set up.' };
  }

  const tookThem = new Set(entry.results.filter(result => result.outcome.status !== 'failed').map(result => result.destinationId));
  const stillToDo = group.destinations.filter(destination => destination.isOn && !tookThem.has(destination.id));
  const results = await saveToEach(stillToDo, personFromEntry(entry, group), settings, hasAccess);

  // The new results replace the old ones of the same destinations; the rest stay as they were.
  const retried = new Set(results.map(result => result.destinationId));
  const mergedResults = [...entry.results.filter(result => !retried.has(result.destinationId)), ...results];
  const destinationsOn = group.destinations.filter(destination => destination.isOn);
  const isSavedEverywhere = destinationsOn.every(destination =>
    mergedResults.some(result => result.destinationId === destination.id && result.outcome.status !== 'failed')
  );
  await writeHistoryEntry({ ...entry, results: mergedResults, wasSaved: isSavedEverywhere });

  const failure = results.find(result => result.outcome.status === 'failed');
  if (failure && failure.outcome.status === 'failed') {
    return { status: 'failed', message: `${failure.destinationName}: ${failure.outcome.message}` };
  }
  return { status: 'saved' };
}

/** The person again, from the values the history kept (their email and name are among them). */
function personFromEntry(entry: HistoryEntry, group: GroupSetup): PersonToSave {
  const valueOfKind = (kind: string): string => entry.row.find(value => value.sourceKind === kind)?.value ?? '';
  const duplicateCheckColumn = group.columns.find(column => column.id === group.duplicateCheckColumnId);
  return {
    row: entry.row,
    email: valueOfKind('email') || entry.duplicateCheckValue,
    name: valueOfKind('name') || entry.personName,
    groupName: entry.groupName,
    duplicateCheckColumnName: duplicateCheckColumn?.name ?? null
  };
}
