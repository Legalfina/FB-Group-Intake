// What the owner still has to do before a group is ready, for the overview's "Next steps" card. A step is crossed off
// only when it is really done: a place to save that is added but not filled in still has to be finished.
import { destinationFor } from '../destinations';
import type { DestinationSetup, GroupSetup, HistoryEntry } from '../shared/types';
import { healthOf } from './destination-health';
import { memberRequestsAddress } from './links';
import { groupAddress } from './navigation';

export interface NextStep {
  isDone: boolean;
  title: string;
  hint: string;
  href: string;
  opensFacebook?: boolean;
}

function placeAddress(group: GroupSetup, setup: DestinationSetup): string {
  return groupAddress(group.groupKey, { kind: 'place', destinationId: setup.id });
}

/** Step 2: add a place to save, or finish the one that was added but not filled in. */
function addPlaceStep(group: GroupSetup, placesInUse: DestinationSetup[], history: HistoryEntry[]): NextStep {
  const unfinishedPlace = placesInUse.find(setup => healthOf(setup, history).state === 'unfinished');
  if (unfinishedPlace) {
    const destination = destinationFor(unfinishedPlace);
    return {
      isDone: false,
      title: `Finish setting up ${destination.nameOf(unfinishedPlace)}`,
      hint: destination.whatIsMissing(unfinishedPlace) ?? '',
      href: placeAddress(group, unfinishedPlace)
    };
  }

  return {
    isDone: placesInUse.length > 0,
    title: 'Add a place to save',
    hint: 'A Google Sheet, an email list, a CRM, a chat…',
    href: groupAddress(group.groupKey, { kind: 'addPlace' })
  };
}

/** Step 3: press Test on every place, until each one has worked. */
function testStep(group: GroupSetup, placesInUse: DestinationSetup[], history: HistoryEntry[]): NextStep {
  const firstPlaceNotWorking = placesInUse.find(setup => healthOf(setup, history).state !== 'working');
  const isEveryPlaceWorking = placesInUse.length > 0 && firstPlaceNotWorking == null;
  return {
    isDone: isEveryPlaceWorking,
    title: 'Test it',
    hint: 'Press Test on each place, before anyone is approved.',
    href: firstPlaceNotWorking ? placeAddress(group, firstPlaceNotWorking) : groupAddress(group.groupKey, { kind: 'addPlace' })
  };
}

export function nextStepsFor(group: GroupSetup, history: HistoryEntry[]): NextStep[] {
  const hasQuestions = group.columns.some(column => column.source.kind === 'answer');
  const placesInUse = group.destinations.filter(destination => destination.isOn);
  const hasSavedSomeone = history.some(entry => entry.groupKey === group.groupKey);

  return [
    {
      isDone: hasQuestions,
      title: 'Find your questions',
      hint: 'Open member requests with someone waiting: their questions show up here.',
      href: memberRequestsAddress(group.groupKey),
      opensFacebook: true
    },
    addPlaceStep(group, placesInUse, history),
    testStep(group, placesInUse, history),
    {
      isDone: hasSavedSomeone,
      title: 'Save & approve on Facebook',
      hint: 'One person, or everyone at once from the banner.',
      href: memberRequestsAddress(group.groupKey),
      opensFacebook: true
    }
  ];
}
