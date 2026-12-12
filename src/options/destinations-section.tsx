// Step 2 of a group's setup: where each person is saved. One card per destination, each with its own Test button.
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { destinationFor } from '../destinations';
import type { TestResult } from '../destinations/destination';
import { samplePerson } from '../destinations/person';
import type { DestinationSetup, GoogleSheetSetup, GroupSetup, LegalfinaListSetup, Settings, WebAddressSetup } from '../shared/types';
import { BusyButton, Pill, Switch } from './controls';
import { GoogleSheetFields } from './google-sheet-fields';
import { LegalfinaListFields } from './legalfina-list-fields';
import { SUGGEST_INTEGRATION_ADDRESS } from './links';
import { changeGroup, newId } from './use-settings';
import { WebAddressFields } from './web-address-fields';

/** Changes one destination of a group and saves it. */
export type ChangeDestination<TSetup extends DestinationSetup> = (edit: (setup: TSetup) => void) => void;

function newLegalfinaList(): LegalfinaListSetup {
  return { kind: 'legalfinaList', id: newId('list'), isOn: true, siteAddress: 'https://www.legalfina.com', connectionKey: '' };
}

function newGoogleSheet(): GoogleSheetSetup {
  return { kind: 'googleSheet', id: newId('sheet'), isOn: true, method: 'shareLink', sheetAddress: '', scriptAddress: '', tabName: '' };
}

function newWebAddress(): WebAddressSetup {
  return { kind: 'webAddress', id: newId('web'), isOn: true, label: '', address: '', method: 'POST', format: 'json', headers: '' };
}

const KINDS: { title: string; lead: string; picture: string; make(): DestinationSetup }[] = [
  { title: 'Google Sheet', lead: 'A new row for every person.', picture: 'images/google-sheets.svg', make: newGoogleSheet },
  { title: 'Legalfina email list', lead: 'Add each person to a list in Legalfina Email Marketing.', picture: 'images/legalfina.svg', make: newLegalfinaList },
  { title: 'Any web address', lead: 'Your CRM, Zapier, Make or your own server.', picture: 'images/web-address.svg', make: newWebAddress }
];

function titleOf(setup: DestinationSetup): string {
  switch (setup.kind) {
    case 'googleSheet':
      return 'Google Sheet';
    case 'legalfinaList':
      return setup.listName ? `Legalfina email list: ${setup.listName}` : 'Legalfina email list';
    case 'webAddress':
      return setup.label.trim() || 'Web address';
  }
}

function pictureOf(setup: DestinationSetup): string {
  switch (setup.kind) {
    case 'googleSheet':
      return 'images/google-sheets.svg';
    case 'legalfinaList':
      return 'images/legalfina.svg';
    case 'webAddress':
      return 'images/web-address.svg';
  }
}

function DestinationCard(props: { group: GroupSetup; settings: Settings; setup: DestinationSetup; children: ComponentChildren }): JSX.Element {
  const { group, settings, setup } = props;
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const destination = destinationFor(setup);
  const missing = destination.whatIsMissing(setup);

  const change: ChangeDestination<DestinationSetup> = edit =>
    void changeGroup(group.groupKey, stored => {
      const storedSetup = stored.destinations.find(candidate => candidate.id === setup.id);
      if (storedSetup) {
        edit(storedSetup);
      }
    });

  const test = async (): Promise<void> => {
    if (missing) {
      setTestResult({ works: false, message: missing });
      return;
    }
    // The browser only lets an extension ask for access to a site in direct answer to a click, so this comes
    // before anything else that waits.
    const sites = destination.sitesNeeded(setup, settings);
    const isAllowed = sites.length === 0 || (await chrome.permissions.request({ origins: sites }));
    if (!isAllowed) {
      setTestResult({ works: false, message: 'The browser was not allowed to reach it. Press Test again and choose Allow.' });
      return;
    }

    const result = await destination.test(setup, settings, samplePerson(group));
    if (result.remember) {
      const remembered = result.remember;
      change(stored => Object.assign(stored, remembered));
    }
    setTestResult(result);
  };

  const remove = (): void => {
    const isSure = window.confirm(`Remove "${titleOf(setup)}" from this group? People already saved there stay there.`);
    if (isSure) {
      void changeGroup(group.groupKey, stored => (stored.destinations = stored.destinations.filter(candidate => candidate.id !== setup.id)));
    }
  };

  return (
    <article class={setup.isOn ? 'destination' : 'destination is-off'}>
      <header class="destination-head">
        <img class="destination-picture" src={pictureOf(setup)} alt="" />
        <h3>{titleOf(setup)}</h3>
        {missing ? <Pill tone="plain">Not finished</Pill> : testResult?.works ? <Pill tone="good">Working</Pill> : null}
        <span class="push-right" />
        <Switch isOn={setup.isOn} label={setup.isOn ? 'On' : 'Off'} onChange={isOn => change(stored => (stored.isOn = isOn))} />
        <button type="button" class="icon-button" title="Remove" aria-label={`Remove ${titleOf(setup)}`} onClick={remove}>
          ×
        </button>
      </header>

      <div class="destination-body">{props.children}</div>

      <footer class="destination-foot">
        <BusyButton label="Test" busyLabel="Testing…" look="primary" onClick={test} />
        {testResult ? (
          <p class={testResult.works ? 'test-result is-good' : 'test-result is-bad'} role="status">
            {testResult.message}
          </p>
        ) : (
          <p class="test-result">Press Test to check it works before you approve anybody.</p>
        )}
      </footer>
    </article>
  );
}

export function DestinationsSection({ group, settings }: { group: GroupSetup; settings: Settings }): JSX.Element {
  const add = (make: () => DestinationSetup): void => void changeGroup(group.groupKey, stored => void stored.destinations.push(make()));

  const changerFor =
    <TSetup extends DestinationSetup>(setup: TSetup): ChangeDestination<TSetup> =>
    edit =>
      void changeGroup(group.groupKey, stored => {
        const storedSetup = stored.destinations.find(candidate => candidate.id === setup.id);
        if (storedSetup) {
          edit(storedSetup as TSetup);
        }
      });

  return (
    <div class="section-body">
      {group.destinations.length > 1 ? (
        <p class="notice">
          A person is saved to every destination that is on, top to bottom. If one fails, the rest are not tried and the person is not
          approved.
        </p>
      ) : null}

      {group.destinations.map(setup => (
        <DestinationCard key={setup.id} group={group} settings={settings} setup={setup}>
          {setup.kind === 'googleSheet' ? <GoogleSheetFields group={group} settings={settings} setup={setup} change={changerFor(setup)} /> : null}
          {setup.kind === 'legalfinaList' ? <LegalfinaListFields setup={setup} change={changerFor(setup)} /> : null}
          {setup.kind === 'webAddress' ? <WebAddressFields group={group} setup={setup} change={changerFor(setup)} /> : null}
        </DestinationCard>
      ))}

      <h3>{group.destinations.length === 0 ? 'Choose where people are saved' : 'Add another'}</h3>
      <div class="kind-grid">
        {KINDS.map(kind => (
          <button key={kind.title} type="button" class="kind-card" onClick={() => add(kind.make)}>
            <img src={kind.picture} alt="" />
            <span class="kind-title">{kind.title}</span>
            <span class="hint">{kind.lead}</span>
          </button>
        ))}
        <a class="kind-card is-suggest" href={SUGGEST_INTEGRATION_ADDRESS} target="_blank" rel="noreferrer">
          <img src="images/suggest.svg" alt="" />
          <span class="kind-title">Something else?</span>
          <span class="hint">Tell us which tool you want connected, or build it: this extension is open source.</span>
        </a>
      </div>
    </div>
  );
}
