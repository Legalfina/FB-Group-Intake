// The options page's link to storage: the settings and history as they are now, redrawn whenever they change
// (also when the page script on Facebook adds a group or a question), and one way to change a group.
import { useEffect, useState } from 'preact/hooks';
import { changeSettings, defaultSettings, loadHistory, loadSettings, onStorageChange } from '../shared/storage';
import type { GroupSetup, HistoryEntry, Settings } from '../shared/types';

export interface StoredData {
  settings: Settings;
  history: HistoryEntry[];
  /** False until the first read from storage has come back. */
  isLoaded: boolean;
}

export function useStoredData(): StoredData {
  const [data, setData] = useState<StoredData>({ settings: defaultSettings(), history: [], isLoaded: false });

  useEffect(() => {
    const read = async (): Promise<void> => {
      const [settings, history] = await Promise.all([loadSettings(), loadHistory()]);
      setData({ settings, history, isLoaded: true });
    };
    void read();
    return onStorageChange(() => void read());
  }, []);

  return data;
}

/** Changes one group's setup and saves it. Every control on the page saves as it is changed: there is no Save button. */
export async function changeGroup(groupKey: string, change: (group: GroupSetup) => void): Promise<void> {
  await changeSettings(settings => {
    const group = settings.groups.find(candidate => candidate.groupKey === groupKey);
    if (group) {
      change(group);
    }
  });
}

export async function removeGroup(groupKey: string): Promise<void> {
  await changeSettings(settings => {
    settings.groups = settings.groups.filter(group => group.groupKey !== groupKey);
  });
}

/** A short random id for a new column, condition or destination. */
export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
