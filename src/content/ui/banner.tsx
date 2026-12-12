// The banner docked at the bottom of the member requests page: how many requests there are, the one button that
// saves and approves them all, and how a run is going or how it ended.
import type { JSX } from 'preact';
import { isReadyToSave } from '../../destinations/readiness';
import type { PageState, Tally } from '../page-state';

export interface BannerActions {
  saveAndApproveAll(): void;
  stop(): void;
  dismissResult(): void;
  openSettings(): void;
}

interface BannerProps {
  state: PageState;
  actions: BannerActions;
  /** The extension's own icon, as an address the page may load. */
  markAddress: string;
}

function people(count: number): string {
  return count === 1 ? '1 person' : `${count} people`;
}

/** "12 approved · 3 left pending", leaving out whatever is zero. */
function tallyWords(tally: Tally): string {
  const parts: string[] = [];
  if (tally.approved > 0) parts.push(`${tally.approved} approved`);
  if (tally.savedOnly > 0) parts.push(`${tally.savedOnly} saved (practice run, not approved)`);
  if (tally.declined > 0) parts.push(`${tally.declined} declined`);
  if (tally.leftPending > 0) parts.push(`${tally.leftPending} left pending`);
  return parts.length > 0 ? parts.join(' · ') : 'Nobody was approved';
}

function SettingsButton({ onClick }: { onClick(): void }): JSX.Element {
  return (
    <button type="button" class="icon-button" title="Settings" aria-label="Settings" onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </svg>
    </button>
  );
}

export function Banner({ state, actions, markAddress }: BannerProps): JSX.Element | null {
  const { group, run, requestsOnPage, tally } = state;
  // Nothing is drawn for a group the owner switched off, or before its setup has been read.
  if (!group || !group.isOn) {
    return null;
  }

  const mark = <img class="mark" src={markAddress} alt="" />;
  const practiceChip = group.isPracticeRun ? <span class="chip">Practice run</span> : null;

  if (run.kind === 'running') {
    return (
      <div class="banner" role="status">
        {mark}
        <div class="words">
          <div class="title">
            {run.isByItself ? 'Approving by itself…' : 'Saving and approving…'}
            {practiceChip}
          </div>
          <div class="detail">{tallyWords(tally)}. Keep this tab open.</div>
        </div>
        <div class="actions">
          <div class="spinner" aria-hidden="true" />
          <button type="button" class="quiet" onClick={actions.stop}>
            Stop
          </button>
        </div>
      </div>
    );
  }

  if (run.kind === 'stopped') {
    return (
      <div class="banner is-stopped" role="alert">
        {mark}
        <div class="words">
          <div class="title">Stopped. Nobody else was approved.</div>
          <div class="detail">{run.message}</div>
        </div>
        <div class="actions">
          <button type="button" class="primary" onClick={actions.saveAndApproveAll}>
            Try again
          </button>
          <button type="button" class="quiet" onClick={actions.dismissResult}>
            Close
          </button>
          <SettingsButton onClick={actions.openSettings} />
        </div>
      </div>
    );
  }

  if (run.kind === 'finished') {
    return (
      <div class="banner" role="status">
        {mark}
        <div class="words">
          <div class="title">Done{practiceChip}</div>
          <div class="detail">{tallyWords(tally)}.</div>
        </div>
        <div class="actions">
          <button type="button" class="quiet" onClick={actions.dismissResult}>
            OK
          </button>
          <SettingsButton onClick={actions.openSettings} />
        </div>
      </div>
    );
  }

  if (!isReadyToSave(group)) {
    return (
      <div class="banner">
        {mark}
        <div class="words">
          <div class="title">Save these members' answers as you approve them</div>
          <div class="detail">Choose where they go (a Google Sheet, an email list, any web address). It takes a minute.</div>
        </div>
        <div class="actions">
          <button type="button" class="primary" onClick={actions.openSettings}>
            Set up this group
          </button>
        </div>
      </div>
    );
  }

  const isApprovingByItself = group.automation.approvesByItself;
  return (
    <div class="banner">
      {mark}
      <div class="words">
        <div class="title">
          {requestsOnPage === 0 ? 'No member requests right now' : `${people(requestsOnPage)} waiting on this page`}
          {practiceChip}
          {isApprovingByItself && !state.isByItselfPaused ? <span class="chip">Approving by itself</span> : null}
          {isApprovingByItself && state.isByItselfPaused ? <span class="chip">Paused after a failure</span> : null}
        </div>
        <div class="detail">
          {isApprovingByItself && state.isByItselfPaused
            ? 'Approving by itself waits until you press Save & approve all.'
            : 'Each person is saved first and approved only if that worked.'}
        </div>
      </div>
      <div class="actions">
        <button type="button" class="primary" disabled={requestsOnPage === 0} onClick={actions.saveAndApproveAll}>
          {group.isPracticeRun ? 'Save all (practice)' : 'Save & approve all'}
        </button>
        <SettingsButton onClick={actions.openSettings} />
      </div>
    </div>
  );
}
