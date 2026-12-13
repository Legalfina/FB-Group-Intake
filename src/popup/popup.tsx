// The toolbar popup: the owner's groups at a glance, each one click from its member requests, plus the settings.
// Over a Facebook group's page it leads with that group: "Add this group", or its settings once it is added. (The page
// script opens the popup by itself when the tab arrives at a group: see src/content/group-visits.ts.)
import { render, type JSX } from 'preact';
import { isReadyToSave } from '../destinations/readiness';
import { memberRequestsAddress } from '../options/links';
import { useStoredData } from '../options/use-settings';
import { Wordmark } from '../options/wordmark';
import { sendMessage } from '../shared/messages';
import { addGroupIfNew, findGroup } from '../shared/storage';
import type { GroupSetup, HistoryEntry } from '../shared/types';
import { useGroupInTab, type GroupInTab } from './group-in-tab';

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

/** The group the tab shows, before it is added: one button adds it. */
function NewGroupPanel({ groupInTab }: { groupInTab: GroupInTab }): JSX.Element {
  // The popup redraws itself once the group is saved (useStoredData follows storage), showing its settings button.
  const addThisGroup = (): void => void addGroupIfNew(groupInTab.groupKey, groupInTab.name);
  return (
    <section class="popup-this-group" aria-label="This group">
      <span class="popup-label">This group</span>
      <span class="popup-group-name">{groupInTab.name}</span>
      <span class="hint">Not added yet. Add it to save the answers people give when they ask to join.</span>
      <button type="button" class="button is-primary" onClick={addThisGroup}>
        Add this group
      </button>
    </section>
  );
}

/** The group the tab shows, once it is added: how it is doing, and one button to its settings. */
function AddedGroupPanel({ group, history }: { group: GroupSetup; history: HistoryEntry[] }): JSX.Element {
  const approved = approvedInLastWeek(history, group.groupKey);
  const openGroupSettings = (): void => void sendMessage({ type: 'openOptions', groupKey: group.groupKey });
  return (
    <section class="popup-this-group" aria-label="This group">
      <span class="popup-label">This group</span>
      <span class="popup-group-name">{group.groupName}</span>
      <span class="hint">
        {stateWords(group)} · {approved} approved this week
      </span>
      <button type="button" class="button is-primary" onClick={openGroupSettings}>
        View Group Intake settings
      </button>
    </section>
  );
}

function Popup(): JSX.Element | null {
  const { settings, history, isLoaded } = useStoredData();
  const tab = useGroupInTab();
  if (!isLoaded || !tab.isLoaded) {
    return null;
  }

  const groupInTab = tab.group;
  const addedGroupInTab = groupInTab ? findGroup(settings, groupInTab.groupKey) : undefined;
  // The tab's own group is shown in its panel above, so the list below leaves it out.
  const listedGroups = settings.groups.filter(group => group.groupKey !== groupInTab?.groupKey);
  const hasNoGroupsAnywhere = settings.groups.length === 0 && groupInTab == null;

  return (
    <div class="popup">
      <header class="popup-head">
        <img src="icons/icon-128.png" alt="" />
        <span>
          <Wordmark />
          <span class="brand-by">Free, by Legalfina</span>
        </span>
      </header>

      {groupInTab && addedGroupInTab ? <AddedGroupPanel group={addedGroupInTab} history={history} /> : null}
      {groupInTab && !addedGroupInTab ? <NewGroupPanel groupInTab={groupInTab} /> : null}

      {hasNoGroupsAnywhere ? (
        <p class="popup-empty">Open your Facebook group: this window opens there and offers to add it.</p>
      ) : null}

      {listedGroups.length > 0 ? (
        <div class="popup-list">
          {groupInTab ? <span class="popup-label">Your other groups</span> : null}
          <div class="popup-groups">
            {listedGroups.map(group => (
              <GroupRow key={group.groupKey} group={group} history={history} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Over a group, that group's own button is the main one; the general settings step back. */}
      <button type="button" class={groupInTab ? 'button is-quiet' : 'button is-primary'} onClick={() => void chrome.runtime.openOptionsPage()}>
        Settings
      </button>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<Popup />, root);
}
