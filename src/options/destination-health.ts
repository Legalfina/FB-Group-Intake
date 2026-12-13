// How each place to save is doing, for the sidebar's status icons and the top of each place's page. Worked out from
// three things the extension already knows: whether the setup is finished, the owner's last Test, and the last time
// a real person was sent there (the history).
import { destinationFor } from '../destinations';
import { shortHash } from '../shared/columns';
import type { DestinationSetup, GroupSetup, HistoryEntry } from '../shared/types';

export type HealthState =
  /** Switched off: skipped when saving. */
  | 'off'
  /** Something still has to be filled in. */
  | 'unfinished'
  /** Filled in, but never tested, or changed since the last test. */
  | 'untested'
  /** The last test or the last real save worked. */
  | 'working'
  /** The last test or the last real save failed. */
  | 'failing';

export interface DestinationHealth {
  state: HealthState;
  /** In the owner's words: what is wrong, or what last worked. */
  message: string;
  /** When the last test or save happened (ISO), when one did. */
  happenedAt?: string;
  /** Whether the message comes from a real person's save (so the History page has more). */
  isFromHistory: boolean;
}

/** What one test or one save said about a destination. */
interface Event {
  works: boolean;
  message: string;
  happenedAt: string;
  isFromHistory: boolean;
}

/** The parts of a setup that decide whether it can be reached. A test only vouches for the values it was run with. */
function connectionDetails(setup: DestinationSetup): string {
  switch (setup.kind) {
    case 'googleSheet':
      return [setup.method, setup.scriptAddress, setup.sheetAddress, setup.tabName].join('\n');
    case 'webAddress':
      return [setup.address, setup.method, setup.format, setup.headers].join('\n');
    case 'service': {
      const credentialsInOrder = Object.keys(setup.credentials)
        .sort()
        .map(key => `${key}=${setup.credentials[key]}`);
      return [setup.service, ...credentialsInOrder, setup.targetId].join('\n');
    }
    case 'chat':
      return setup.webhookUrl;
  }
}

/** A short fingerprint of the connection details: stored with a test instead of the details (which hold keys). */
export function connectionFingerprint(setup: DestinationSetup): string {
  return shortHash(connectionDetails(setup));
}

/** The newest save of a real person to this destination, from the history (which is kept newest first). */
function lastSaveTo(destinationId: string, history: HistoryEntry[]): Event | null {
  for (const entry of history) {
    const result = entry.results.find(candidate => candidate.destinationId === destinationId);
    if (!result) {
      continue;
    }
    const outcome = result.outcome;
    const works = outcome.status !== 'failed';
    const message = outcome.status === 'failed' ? outcome.message : 'The last person was saved here.';
    return { works, message, happenedAt: entry.savedAt, isFromHistory: true };
  }
  return null;
}

function newerOf(first: Event | null, second: Event | null): Event | null {
  if (!first || !second) {
    return first ?? second;
  }
  return Date.parse(first.happenedAt) >= Date.parse(second.happenedAt) ? first : second;
}

export function healthOf(setup: DestinationSetup, history: HistoryEntry[]): DestinationHealth {
  if (!setup.isOn) {
    return { state: 'off', message: 'Switched off: people are not sent here.', isFromHistory: false };
  }

  const missing = destinationFor(setup).whatIsMissing(setup);
  if (missing) {
    return { state: 'unfinished', message: missing, isFromHistory: false };
  }

  const lastTest = setup.lastTest;
  const isTestOfTodaysSetup = lastTest != null && lastTest.connection === connectionFingerprint(setup);
  const testEvent: Event | null =
    lastTest && isTestOfTodaysSetup ? { works: lastTest.works, message: lastTest.message, happenedAt: lastTest.testedAt, isFromHistory: false } : null;
  const newest = newerOf(testEvent, lastSaveTo(setup.id, history));

  // A failure comes first: it is what the owner has to act on.
  if (newest && !newest.works) {
    return { state: 'failing', message: newest.message, happenedAt: newest.happenedAt, isFromHistory: newest.isFromHistory };
  }
  const wasChangedSinceTest = lastTest != null && !isTestOfTodaysSetup;
  if (wasChangedSinceTest) {
    return { state: 'untested', message: 'Changed since the last test. Press Test to check it.', isFromHistory: false };
  }
  if (newest) {
    return { state: 'working', message: newest.message, happenedAt: newest.happenedAt, isFromHistory: newest.isFromHistory };
  }
  return { state: 'untested', message: 'Not tested yet. Press Test to check it.', isFromHistory: false };
}

/** A group's state at a glance: off, nowhere to save, a place that needs attention, or ready. */
export type GroupState = 'off' | 'noPlace' | 'needsAttention' | 'ready';

export function groupStateOf(group: GroupSetup, history: HistoryEntry[]): GroupState {
  if (!group.isOn) {
    return 'off';
  }
  const placesInUse = group.destinations.filter(destination => destination.isOn);
  if (placesInUse.length === 0) {
    return 'noPlace';
  }
  const needsAttention = placesInUse.some(destination => {
    const state = healthOf(destination, history).state;
    return state === 'failing' || state === 'unfinished';
  });
  return needsAttention ? 'needsAttention' : 'ready';
}

/** "just now", "5 min ago", "3 h ago", "2 days ago": short enough for a sidebar. */
export function timeAgo(isoTime: string, now: Date = new Date()): string {
  const minutes = Math.round((now.getTime() - Date.parse(isoTime)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
