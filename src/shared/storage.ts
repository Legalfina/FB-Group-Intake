// Everything the extension remembers lives in this browser only (chrome.storage.local): the groups' setups and the
// history of saved people. Nothing here is sent anywhere except to the destinations the owner set up.
import { EMAIL_COLUMN_ID, startingColumns } from './columns';
import type { GroupSetup, HistoryEntry, Settings } from './types';

const SETTINGS_KEY = 'settings';
const HISTORY_KEY = 'history';

/** History is trimmed to the newest entries so the browser's storage allowance is never reached. */
const MOST_HISTORY_ENTRIES = 5000;

export function defaultSettings(): Settings {
  return { groups: [], keepsHistory: true };
}

export function newGroupSetup(groupKey: string, groupName: string): GroupSetup {
  return {
    groupKey,
    groupName,
    isOn: true,
    columns: startingColumns(),
    duplicateCheckColumnId: EMAIL_COLUMN_ID,
    whenMissing: 'leavePending',
    destinations: [],
    automation: {
      approvesByItself: false,
      approveWhenAll: [],
      declinesByItself: false,
      declineWhenAny: [],
      checkEveryMinutes: 0
    },
    pauseSeconds: 3,
    isPracticeRun: false
  };
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  const saved = stored[SETTINGS_KEY] as Partial<Settings> | undefined;
  // Settings saved by an older version may lack newer fields: the defaults fill them in.
  return inTodaysShape({ ...defaultSettings(), ...saved });
}

/**
 * Settings as this version understands them. Version 1.0 offered destinations and ways to reach a sheet that are
 * gone: such a destination is dropped (the group then shows it needs one) and such a sheet asks for a script.
 */
export function inTodaysShape(settings: Settings): Settings {
  // Versions 1.0 and 1.1 kept the address of a sign-in helper; nothing uses one now.
  delete (settings as Settings & { helperSiteAddress?: string }).helperSiteAddress;
  const knownKinds = ['googleSheet', 'webAddress', 'service', 'chat'];
  const knownSheetMethods = ['appsScript', 'signIn'];
  for (const group of settings.groups) {
    group.destinations = group.destinations
      .filter(destination => knownKinds.includes(destination.kind))
      .map(destination => {
        const isOldSheetMethod = destination.kind === 'googleSheet' && !knownSheetMethods.includes(destination.method);
        return isOldSheetMethod ? { ...destination, method: 'appsScript' as const } : destination;
      });
  }
  return settings;
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

/** Reads the settings, lets the caller change them, and saves the result. Returns what was saved. */
export async function changeSettings(change: (settings: Settings) => void): Promise<Settings> {
  const settings = await loadSettings();
  change(settings);
  await saveSettings(settings);
  return settings;
}

export function findGroup(settings: Settings, groupKey: string): GroupSetup | undefined {
  return settings.groups.find(group => group.groupKey === groupKey);
}

/**
 * Gives a group a setup of its own, shown on the options page from then on. A group added already is left as it is
 * (the popup's "Add this group" and the member requests page may both add the same group at once). Returns the
 * group's setup as saved.
 */
export async function addGroupIfNew(groupKey: string, groupName: string): Promise<GroupSetup | undefined> {
  const saved = await changeSettings(current => {
    const isStillNew = findGroup(current, groupKey) == null;
    if (isStillNew) {
      current.groups.push(newGroupSetup(groupKey, groupName));
    }
  });
  return findGroup(saved, groupKey);
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  const stored = await chrome.storage.local.get(HISTORY_KEY);
  return (stored[HISTORY_KEY] as HistoryEntry[] | undefined) ?? [];
}

/** Adds an entry, or replaces the one with the same id (a person approved after being saved). Newest first. */
export async function writeHistoryEntry(entry: HistoryEntry): Promise<void> {
  const history = await loadHistory();
  const others = history.filter(existing => existing.id !== entry.id);
  const newestFirst = [entry, ...others].slice(0, MOST_HISTORY_ENTRIES);
  await chrome.storage.local.set({ [HISTORY_KEY]: newestFirst });
}

export async function clearHistory(): Promise<void> {
  await chrome.storage.local.remove(HISTORY_KEY);
}

/** Calls back whenever the settings or the history change, from any page of the extension. */
export function onStorageChange(listener: () => void): () => void {
  const handler = (_changes: unknown, areaName: string): void => {
    if (areaName === 'local') {
      listener();
    }
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}
