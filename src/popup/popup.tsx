// The toolbar popup: the owner's groups at a glance, each one click from its member requests, plus the settings.
import { render, type JSX } from 'preact';
import { isReadyToSave } from '../destinations/readiness';
import { memberRequestsAddress } from '../options/links';
import { useStoredData } from '../options/use-settings';
import type { GroupSetup, HistoryEntry } from '../shared/types';

const DAY_MS = 24 * 60 * 60 * 1000;

function approvedInLastWeek(history: HistoryEntry[], groupKey: string): number {
  const weekAgo = Date.now() - 7 * DAY_MS;
  return history.filter(entry => entry.groupKey === groupKey && entry.wasApproved && new Date(entry.savedAt).getTime() >= weekAgo).length;
}

function stateWords(group: GroupSetup): string {
  if (!group.isOn) {
    return 'Off';
  }
  if (!isReadyToSave(group)) {
    return 'Needs a destination';
  }
  return group.automation.approvesByItself ? 'Approving by itself' : 'Ready';
}

function GroupRow({ group, history }: { group: GroupSetup; history: HistoryEntry[] }): JSX.Element {
  const approved = approvedInLastWeek(history, group.groupKey);
  const stateClass = !group.isOn ? 'is-off' : isReadyToSave(group) ? 'is-ready' : 'is-waiting';
  return (
    <a class="popup-group" href={memberRequestsAddress(group.groupKey)} target="_blank" rel="noreferrer">
      <span class={`state-dot ${stateClass}`} aria-hidden="true" />
      <span class="popup-group-words">
        <span class="popup-group-name">{group.groupName}</span>
        <span class="hint">
          {stateWords(group)} · {approved} approved this week
        </span>
      </span>
      <span class="popup-go" aria-hidden="true">
        →
      </span>
    </a>
  );
}

function Popup(): JSX.Element | null {
  const { settings, history, isLoaded } = useStoredData();
  if (!isLoaded) {
    return null;
  }

  return (
    <div class="popup">
      <header class="popup-head">
        <img src="icons/icon-128.png" alt="" />
        <span>
          <span class="brand-name">Facebook Group Intake Tool</span>
          <span class="brand-by">Free, by Legalfina</span>
        </span>
      </header>

      {settings.groups.length === 0 ? (
        <p class="popup-empty">Open your Facebook group's <strong>Member requests</strong> page and it will show up here.</p>
      ) : (
        <div class="popup-groups">
          {settings.groups.map(group => (
            <GroupRow key={group.groupKey} group={group} history={history} />
          ))}
        </div>
      )}

      <button type="button" class="button is-primary" onClick={() => void chrome.runtime.openOptionsPage()}>
        Settings
      </button>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<Popup />, root);
}
