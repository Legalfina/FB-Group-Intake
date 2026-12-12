// Step 2 of a group's setup: where each person is saved. One card per destination, each with its own Test button,
// and a picker of every tool, grouped and searchable.
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { destinationFor } from '../destinations';
import type { TestResult } from '../destinations/destination';
import { samplePerson } from '../destinations/person';
import type { DestinationSetup, GroupSetup, Settings } from '../shared/types';
import { BrandMark } from './brand-mark';
import { brandOf, SUGGEST_BRAND } from './brands';
import { ChatFields } from './chat-fields';
import { BusyButton, Pill, Switch } from './controls';
import { OPTION_GROUPS, optionsMatching, type DestinationOption } from './destination-options';
import { GoogleSheetFields } from './google-sheet-fields';
import { SUGGEST_INTEGRATION_ADDRESS } from './links';
import { ServiceFields } from './service-fields';
import { changeGroup } from './use-settings';
import { WebAddressFields } from './web-address-fields';

/** Changes one destination of a group and saves it. */
export type ChangeDestination<TSetup extends DestinationSetup> = (edit: (setup: TSetup) => void) => void;

function titleOf(setup: DestinationSetup): string {
  return destinationFor(setup).nameOf(setup);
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
    let isAllowed = sites.length === 0;
    try {
      isAllowed = isAllowed || (await chrome.permissions.request({ origins: sites }));
    } catch {
      // The browser refuses to even ask for an address the extension can never reach (one that isn't https).
      isAllowed = false;
    }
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
        <BrandMark brand={brandOf(setup)} size={34} />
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

/** Every tool, grouped as people look for them, with a search. */
function DestinationPicker({ onPick }: { onPick(option: DestinationOption): void }): JSX.Element {
  const [search, setSearch] = useState('');
  const found = optionsMatching(search);

  return (
    <div class="picker">
      <input
        class="text-box is-wide picker-search"
        type="search"
        placeholder="Search: Mailchimp, Slack, Airtable…"
        aria-label="Search the tools"
        value={search}
        onInput={event => setSearch(event.currentTarget.value)}
      />
      {OPTION_GROUPS.map(groupName => {
        const options = found.filter(option => option.group === groupName);
        if (options.length === 0) return null;
        return (
          <section key={groupName} class="picker-group" aria-label={groupName}>
            <h4>{groupName}</h4>
            <div class="picker-grid">
              {options.map(option => (
                <button key={option.key} type="button" class="picker-option" onClick={() => onPick(option)}>
                  <BrandMark brand={option.brand} size={36} />
                  <span class="picker-words">
                    <span class="picker-name">
                      {option.name}
                      {option.needsNoKey ? <span class="picker-tag">No key</span> : null}
                    </span>
                    <span class="hint">{option.lead}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <a class="picker-option is-suggest" href={SUGGEST_INTEGRATION_ADDRESS} target="_blank" rel="noreferrer">
        <BrandMark brand={SUGGEST_BRAND} size={36} />
        <span class="picker-words">
          <span class="picker-name">{found.length === 0 ? `No "${search.trim()}" yet: ask for it` : 'Something else?'}</span>
          <span class="hint">Tell us which tool you want connected, or build it: this extension is open source.</span>
        </span>
      </a>
    </div>
  );
}

export function DestinationsSection({ group, settings }: { group: GroupSetup; settings: Settings }): JSX.Element {
  const hasNone = group.destinations.length === 0;
  const [isPicking, setIsPicking] = useState(false);

  const add = (option: DestinationOption): void => {
    void changeGroup(group.groupKey, stored => void stored.destinations.push(option.make()));
    setIsPicking(false);
  };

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
          {setup.kind === 'webAddress' ? <WebAddressFields group={group} setup={setup} change={changerFor(setup)} /> : null}
          {setup.kind === 'service' ? <ServiceFields group={group} setup={setup} change={changerFor(setup)} /> : null}
          {setup.kind === 'chat' ? <ChatFields setup={setup} change={changerFor(setup)} /> : null}
        </DestinationCard>
      ))}

      {hasNone || isPicking ? (
        <>
          <div class="picker-head">
            <h3>{hasNone ? 'Choose where people are saved' : 'Add a destination'}</h3>
            {hasNone ? null : (
              <button type="button" class="link-button" onClick={() => setIsPicking(false)}>
                Close
              </button>
            )}
          </div>
          <DestinationPicker onPick={add} />
        </>
      ) : (
        <button type="button" class="button is-quiet add-destination" onClick={() => setIsPicking(true)}>
          + Add a destination
        </button>
      )}
    </div>
  );
}
