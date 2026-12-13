// The banner docked at the bottom of the member requests page: how many requests there are, the one button that
// saves and approves them all, and how a run is going or how it ended. Its close button shrinks it to a small button
// at the bottom right, which opens it again.
import type { ComponentChildren, JSX } from 'preact';
import { isReadyToSave } from '../../destinations/readiness';
import type { PageState, Tally } from '../page-state';

export interface BannerActions {
  saveAndApproveAll(): void;
  stop(): void;
  dismissResult(): void;
  /** The close button: shrink the banner to a small button at the bottom right. */
  collapse(): void;
  /** That small button: the whole banner again. */
  expand(): void;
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

function CloseButton({ onClick }: { onClick(): void }): JSX.Element {
  return (
    <button type="button" class="close-button" title="Hide (it stays at the bottom right)" aria-label="Hide this bar" onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

interface BannerFrameProps {
  markAddress: string;
  isStopped?: boolean;
  /** "alert" for a failure, so a screen reader says it at once; "status" for news that can wait. */
  role?: 'status' | 'alert';
  title: ComponentChildren;
  detail: ComponentChildren;
  actions: ComponentChildren;
  onClose(): void;
}

/** What every state of the banner shares: our icon, a title and a line under it, the buttons, and Close. */
function BannerFrame(props: BannerFrameProps): JSX.Element {
  return (
    <div class={props.isStopped ? 'banner is-stopped' : 'banner'} role={props.role}>
      <img class="mark" src={props.markAddress} alt="" />
      <div class="words">
        <div class="title">{props.title}</div>
        <div class="detail">{props.detail}</div>
      </div>
      <div class="actions">{props.actions}</div>
      <CloseButton onClick={props.onClose} />
    </div>
  );
}

/** The banner once closed: a small button at the bottom right that opens it again. */
function CollapsedBanner({ isRunning, markAddress, onOpen }: { isRunning: boolean; markAddress: string; onOpen(): void }): JSX.Element {
  const label = isRunning ? 'Show the FB Group Intake bar (saving and approving)' : 'Show the FB Group Intake bar';
  return (
    <button type="button" class="collapsed" aria-label={label} title={label} onClick={onOpen}>
      <img class="collapsed-mark" src={markAddress} alt="" />
      <span>FB Group Intake</span>
      {isRunning ? <span class="spinner" aria-hidden="true" /> : null}
    </button>
  );
}

export function Banner({ state, actions, markAddress }: BannerProps): JSX.Element | null {
  const { group, run, requestsOnPage, tally } = state;
  // Nothing is drawn for a group the owner switched off, or before its setup has been read.
  if (!group || !group.isOn) {
    return null;
  }

  if (state.isBannerCollapsed) {
    return <CollapsedBanner isRunning={run.kind === 'running'} markAddress={markAddress} onOpen={actions.expand} />;
  }

  const practiceChip = group.isPracticeRun ? <span class="chip">Practice run</span> : null;
  const frame = { markAddress, onClose: actions.collapse };

  if (run.kind === 'running') {
    return (
      <BannerFrame
        {...frame}
        role="status"
        title={
          <>
            {run.isByItself ? 'Approving by itself…' : 'Saving and approving…'}
            {practiceChip}
          </>
        }
        detail={`${tallyWords(tally)}. Keep this tab open.`}
        actions={
          <>
            <div class="spinner" aria-hidden="true" />
            <button type="button" class="quiet" onClick={actions.stop}>
              Stop
            </button>
          </>
        }
      />
    );
  }

  if (run.kind === 'stopped') {
    return (
      <BannerFrame
        {...frame}
        isStopped
        role="alert"
        title="Stopped. Nobody else was approved."
        detail={run.message}
        actions={
          <>
            <button type="button" class="primary" onClick={actions.saveAndApproveAll}>
              Try again
            </button>
            <button type="button" class="quiet" onClick={actions.dismissResult}>
              OK
            </button>
            <SettingsButton onClick={actions.openSettings} />
          </>
        }
      />
    );
  }

  if (run.kind === 'finished') {
    return (
      <BannerFrame
        {...frame}
        role="status"
        title={<>Done{practiceChip}</>}
        detail={`${tallyWords(tally)}.`}
        actions={
          <>
            <button type="button" class="quiet" onClick={actions.dismissResult}>
              OK
            </button>
            <SettingsButton onClick={actions.openSettings} />
          </>
        }
      />
    );
  }

  if (!isReadyToSave(group)) {
    return (
      <BannerFrame
        {...frame}
        title="Save these members' answers as you approve them"
        detail="Choose where they go (a Google Sheet, an email list, any web address). It takes a minute."
        actions={
          <button type="button" class="primary" onClick={actions.openSettings}>
            Set up this group
          </button>
        }
      />
    );
  }

  const isApprovingByItself = group.automation.approvesByItself;
  return (
    <BannerFrame
      {...frame}
      title={
        <>
          {requestsOnPage === 0 ? 'No member requests right now' : `${people(requestsOnPage)} waiting on this page`}
          {practiceChip}
          {isApprovingByItself && !state.isByItselfPaused ? <span class="chip">Approving by itself</span> : null}
          {isApprovingByItself && state.isByItselfPaused ? <span class="chip">Paused after a failure</span> : null}
        </>
      }
      detail={
        isApprovingByItself && state.isByItselfPaused
          ? 'Approving by itself waits until you press Save & approve all.'
          : 'Each person is saved first and approved only if that worked.'
      }
      actions={
        <>
          <button type="button" class="primary" disabled={requestsOnPage === 0} onClick={actions.saveAndApproveAll}>
            {group.isPracticeRun ? 'Save all (practice)' : 'Save & approve all'}
          </button>
          <SettingsButton onClick={actions.openSettings} />
        </>
      }
    />
  );
}
