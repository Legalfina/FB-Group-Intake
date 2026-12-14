// One place to save: how it is doing, its Test button, and its own fields (a sheet, a key, a webhook…).
import type { JSX } from 'preact';
import { CircleExclamationPoint, PlugZap, Trash } from 'lucide-preact';
import { destinationFor } from '../destinations';
import { samplePerson } from '../destinations/person';
import type { DestinationSetup, GroupSetup, HistoryEntry, Settings, TestRecord } from '../shared/types';
import { BrandMark } from './brand-mark';
import { brandOf } from './brands';
import { ChatFields } from './chat-fields';
import { BusyButton, Card, PageHeader, Switch } from './controls';
import { connectionFingerprint, healthOf, timeAgo, type DestinationHealth } from './destination-health';
import { DESTINATION_OPTIONS } from './destination-options';
import { GoogleSheetFields } from './google-sheet-fields';
import { HealthIcon, HEALTH_WORDS } from './icons';
import { addressOf, goTo, groupAddress } from './navigation';
import { ServiceFields } from './service-fields';
import { changeGroup } from './use-settings';
import { WebAddressFields } from './web-address-fields';

/** Changes one destination of a group and saves it. */
export type ChangeDestination<TSetup extends DestinationSetup> = (edit: (setup: TSetup) => void) => void;

/** Changes one stored destination of a group. Typed by the kind of setup the caller holds. */
function changerFor<TSetup extends DestinationSetup>(groupKey: string, destinationId: string): ChangeDestination<TSetup> {
  return edit =>
    void changeGroup(groupKey, stored => {
      const storedSetup = stored.destinations.find(candidate => candidate.id === destinationId);
      if (storedSetup) {
        edit(storedSetup as TSetup);
      }
    });
}

/** "Email marketing", "Team chat": the kind of tool, from the "Add a place" list. */
function kindWordsOf(setup: DestinationSetup): string {
  const optionKey = setup.kind === 'service' ? `service:${setup.service}` : setup.kind === 'chat' ? `chat:${setup.platform}` : setup.kind === 'webAddress' ? `web:${setup.preset ?? 'other'}` : 'googleSheet';
  return DESTINATION_OPTIONS.find(option => option.key === optionKey)?.group ?? '';
}

/** The line under the place's name: its state, what was last said about it, and when. */
function HealthLine({ health }: { health: DestinationHealth }): JSX.Element {
  return (
    <span class={`health-line is-${health.state}`}>
      <HealthIcon state={health.state} size={16} />
      <strong>{HEALTH_WORDS[health.state]}</strong>
      {health.happenedAt ? <span class="health-when">{timeAgo(health.happenedAt)}</span> : null}
    </span>
  );
}

/** A real person's save failed here: the most important thing on the page, with the way to History's Send again. */
function FailureAlert({ health }: { health: DestinationHealth }): JSX.Element {
  return (
    <div class="alert is-bad" role="alert">
      <CircleExclamationPoint size={20} strokeWidth={2.25} aria-hidden="true" />
      <div>
        <strong>{health.isFromHistory ? 'The last save here failed' : 'The last test failed'}</strong>
        {health.happenedAt ? <span class="hint"> · {timeAgo(health.happenedAt)}</span> : null}
        <p>{health.message}</p>
        {health.isFromHistory ? (
          <p class="hint">
            Fix it below and press Test. Then use <a href={addressOf({ kind: 'history' })}>Send again</a> in History for the people who weren't saved.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function PlacePage(props: { group: GroupSetup; settings: Settings; history: HistoryEntry[]; setup: DestinationSetup }): JSX.Element {
  const { group, settings, history, setup } = props;
  const destination = destinationFor(setup);
  const name = destination.nameOf(setup);
  const health = healthOf(setup, history);

  const change = changerFor<DestinationSetup>(group.groupKey, setup.id);

  /** Keeps what a test said on the place itself, so the sidebar shows it, and it is still there after a reload. */
  const rememberTest = (works: boolean, message: string, otherChanges?: Partial<DestinationSetup>): void =>
    change(stored => {
      if (otherChanges) {
        Object.assign(stored, otherChanges);
      }
      const record: TestRecord = { works, message, testedAt: new Date().toISOString(), connection: connectionFingerprint(stored) };
      stored.lastTest = record;
    });

  const test = async (): Promise<void> => {
    const missing = destination.whatIsMissing(setup);
    if (missing) {
      // The page already says what is missing; a test can't add anything to that.
      return;
    }
    // The browser only lets an extension ask for access to a site in direct answer to a click, so this comes
    // before anything else that waits.
    const sites = destination.sitesNeeded(setup, settings);
    let isAllowed = sites.length === 0;
    try {
      isAllowed = isAllowed || (await chrome.permissions.request({ origins: sites }));
    } catch {
      // The browser refuses to even ask for an address the extension can never reach (one that isn't https).
      isAllowed = false;
    }
    if (!isAllowed) {
      rememberTest(false, 'The browser was not allowed to reach it. Press Test again and choose Allow.');
      return;
    }

    const result = await destination.test(setup, settings, samplePerson(group));
    rememberTest(result.works, result.message, result.remember);
  };

  const remove = (): void => {
    const isSure = window.confirm(`Remove "${name}" from this group? People already saved there stay there.`);
    if (isSure) {
      goTo(groupAddress(group.groupKey));
      void changeGroup(group.groupKey, stored => (stored.destinations = stored.destinations.filter(candidate => candidate.id !== setup.id)));
    }
  };

  // Test is always shown, so the overview's "Test it" step has a button to point at. Until the setup is filled in
  // there is nothing to test: the button is switched off, and pointing at it says what is missing.
  const missing = destination.whatIsMissing(setup);
  const canTest = missing == null;
  return (
    <div class={setup.isOn ? 'page' : 'page is-place-off'}>
      <PageHeader
        picture={<BrandMark brand={brandOf(setup)} size={48} />}
        title={name}
        lead={
          <>
            <span class="kind-words">{kindWordsOf(setup)}</span>
            <HealthLine health={health} />
          </>
        }
        actions={
          <>
            <Switch isOn={setup.isOn} label={setup.isOn ? 'On' : 'Off'} onChange={isOn => change(stored => (stored.isOn = isOn))} />
            <BusyButton
              label="Test"
              busyLabel="Testing…"
              look="primary"
              icon={PlugZap}
              isUnavailable={!canTest}
              title={canTest ? undefined : `Finish the setup first. ${missing}`}
              onClick={test}
            />
            <button type="button" class="icon-button is-danger" title="Remove this place" aria-label={`Remove ${name}`} onClick={remove}>
              <Trash size={17} strokeWidth={2} />
            </button>
          </>
        }
      />

      {health.state === 'failing' ? <FailureAlert health={health} /> : null}
      {health.state === 'working' || health.state === 'untested' || health.state === 'unfinished' ? (
        <p class={`status-strip is-${health.state}`}>
          <HealthIcon state={health.state} size={16} />
          {health.message}
        </p>
      ) : null}

      <Card className="place-fields">
        {setup.kind === 'googleSheet' ? <GoogleSheetFields group={group} settings={settings} setup={setup} change={changerFor(group.groupKey, setup.id)} /> : null}
        {setup.kind === 'webAddress' ? <WebAddressFields group={group} setup={setup} change={changerFor(group.groupKey, setup.id)} /> : null}
        {setup.kind === 'service' ? <ServiceFields group={group} setup={setup} change={changerFor(group.groupKey, setup.id)} /> : null}
        {setup.kind === 'chat' ? <ChatFields setup={setup} change={changerFor(group.groupKey, setup.id)} /> : null}
      </Card>

      {group.destinations.filter(destination => destination.isOn).length > 1 ? (
        <p class="hint page-note">
          People are saved to every place that is on, in the sidebar's order. If one fails, the rest are not tried and the person is not
          approved.
        </p>
      ) : null}
    </div>
  );
}
