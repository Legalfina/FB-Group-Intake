// The card for any tool reached with the owner's own API key: how to get the key, Connect, choose the list, and a
// "what goes where" table already filled in by matching names. One card for every tool: each differs only in the
// words and fields its `Service` declares.
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { serviceFor } from '../destinations/services';
import { FIRST_NAME_SOURCE, LAST_NAME_SOURCE, suggestedFieldMap, type MappingSource, type ServiceField, type ServiceTarget } from '../destinations/services/service';
import type { GroupSetup, ServiceSetup } from '../shared/types';
import { BusyButton, Field, Switch, TextBox } from './controls';
import type { ChangeDestination } from './destinations-section';

interface ServiceFieldsProps {
  group: GroupSetup;
  setup: ServiceSetup;
  change: ChangeDestination<ServiceSetup>;
}

/** What can be sent: the saved columns (the email too, where it is one of the tool's fields), and the name's halves. */
export function mappingSources(group: GroupSetup, emailIsAField: boolean): MappingSource[] {
  const columns = group.columns
    .filter(column => column.isSaved || column.id === group.duplicateCheckColumnId)
    .filter(column => emailIsAField || column.source.kind !== 'email')
    .map(column => ({ id: column.id, name: column.name }));
  // The name's halves first: right under the email, where people look for them.
  return [{ id: FIRST_NAME_SOURCE, name: 'First name' }, { id: LAST_NAME_SOURCE, name: 'Last name' }, ...columns];
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function ServiceFields({ group, setup, change }: ServiceFieldsProps): JSX.Element {
  const service = serviceFor(setup.service);
  // The credentials are typed here and saved when Connect is pressed (or a box is left), so Connect always uses what
  // is in the boxes, even before storage has caught up.
  const [credentials, setCredentials] = useState<Record<string, string>>(setup.credentials);
  const [targets, setTargets] = useState<ServiceTarget[] | null>(null);
  const [fields, setFields] = useState<ServiceField[] | null>(null);
  const [problem, setProblem] = useState('');
  const [isLoadingFields, setIsLoadingFields] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(!service.credentialProblem(setup.credentials) ? false : true);

  const sources = mappingSources(group, service.emailIsAField);
  const isConnected = targets !== null;

  const saveCredentials = (values: Record<string, string>): void => change(stored => (stored.credentials = { ...values }));

  /** Reads the tool's fields for a target and fills in the matches the owner hasn't set. */
  const loadFields = async (values: Record<string, string>, targetId: string, startOver: boolean): Promise<void> => {
    const needsTargetFirst = service.fieldsDependOnTarget && !targetId;
    if (needsTargetFirst) {
      setFields(null);
      return;
    }
    setIsLoadingFields(true);
    try {
      const loaded = await service.listFields(values, targetId);
      setFields(loaded);
      change(stored => {
        const startingMap = startOver ? {} : stored.fieldMap;
        stored.fieldMap = suggestedFieldMap(sources, loaded, startingMap, service.preferredFields);
      });
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setIsLoadingFields(false);
    }
  };

  const connect = async (values: Record<string, string>, isQuiet: boolean): Promise<void> => {
    setProblem('');
    const missing = service.credentialProblem(values);
    if (missing) {
      if (!isQuiet) setProblem(missing);
      return;
    }
    const sites = service.sites(values);
    // Asked first, straight from the click: the browser only shows its permission prompt in answer to one. A quiet
    // reconnect (opening the page) only checks, never asks.
    const isAllowed = isQuiet
      ? await chrome.permissions.contains({ origins: sites }).catch(() => false)
      : await chrome.permissions.request({ origins: sites }).catch(() => false);
    if (!isAllowed) {
      if (!isQuiet) setProblem(`The browser was not allowed to reach ${service.name}. Press Connect again and choose Allow.`);
      return;
    }
    if (!isQuiet) saveCredentials(values);
    try {
      const loaded = await service.listTargets(values);
      setTargets(loaded);
      setIsHelpOpen(false);
      await loadFields(values, setup.targetId, false);
    } catch (error) {
      setTargets(null);
      if (!isQuiet) setProblem(messageOf(error));
    }
  };

  // Opening the page: reconnect quietly when the key is there and the browser already allows the tool.
  useEffect(() => {
    void connect(setup.credentials, true);
  }, []);

  const chooseTarget = (targetId: string): void => {
    const target = targets?.find(candidate => candidate.id === targetId);
    change(stored => {
      stored.targetId = targetId;
      stored.targetName = target?.name ?? '';
      // A new table or audience has fields of its own: the matching starts over.
      if (service.fieldsDependOnTarget) stored.fieldMap = {};
    });
    void loadFields(credentials, targetId, service.fieldsDependOnTarget);
  };

  const mapSource = (sourceId: string, fieldId: string): void =>
    change(stored => {
      stored.fieldMap = { ...stored.fieldMap, [sourceId]: fieldId };
    });

  return (
    <>
      <div class="service-help">
        <button type="button" class="link-button" aria-expanded={isHelpOpen} onClick={() => setIsHelpOpen(!isHelpOpen)}>
          {isHelpOpen ? 'Hide the steps' : `Where do I find my ${service.name} key?`}
        </button>
        {isHelpOpen ? (
          <>
            <ol class="steps">
              {service.keyHelp.steps.map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <a class="button is-quiet" href={service.keyHelp.url} target="_blank" rel="noreferrer">
              Open {service.name}
            </a>
          </>
        ) : null}
      </div>

      <div class="field-row">
        {service.credentialFields.map(credential => (
          <Field key={credential.key} label={credential.label}>
            <input
              class="text-box is-wide"
              type={credential.isSecret ? 'password' : 'text'}
              value={credentials[credential.key] ?? ''}
              placeholder={credential.placeholder}
              spellcheck={false}
              autocomplete="off"
              onInput={event => setCredentials({ ...credentials, [credential.key]: event.currentTarget.value.trim() })}
              onBlur={() => saveCredentials(credentials)}
            />
          </Field>
        ))}
      </div>

      <div class="connect-row">
        <BusyButton label={isConnected ? 'Reconnect' : 'Connect'} busyLabel="Connecting…" look={isConnected ? 'quiet' : 'primary'} onClick={() => connect(credentials, false)} />
        {isConnected ? <span class="pill is-good">Connected</span> : null}
        <span class="hint">The key stays in this browser and is sent only to {service.name}.</span>
      </div>
      {problem ? <p class="test-result is-bad">{problem}</p> : null}

      {isConnected && service.targetLabel ? (
        <Field label={service.targetLabel}>
          <select class="select" value={setup.targetId} onChange={event => chooseTarget(event.currentTarget.value)}>
            <option value="">{service.needsTarget ? `Choose…` : `None: just add them to ${service.name}`}</option>
            {targets.map(target => (
              <option key={target.id} value={target.id}>
                {target.name}
              </option>
            ))}
          </select>
          {targets.length === 0 ? <span class="hint">There is none yet. Make one in {service.name}, then press Reconnect.</span> : null}
        </Field>
      ) : null}

      {isLoadingFields ? <p class="hint">Reading {service.name}'s fields…</p> : null}

      {isConnected && fields ? (
        <div class="mapping">
          <h4>What goes where</h4>
          <p class="hint">Matched by name. Change any of them, or choose "Don't send".</p>
          <table class="mapping-table">
            <tbody>
              {service.emailIsAField ? null : (
                <tr>
                  <td>Email</td>
                  <td class="mapping-arrow" aria-hidden="true">
                    →
                  </td>
                  <td class="mapping-fixed">{service.name}'s email (always)</td>
                </tr>
              )}
              {sources.map(source => (
                <tr key={source.id}>
                  <td>{source.name}</td>
                  <td class="mapping-arrow" aria-hidden="true">
                    →
                  </td>
                  <td>
                    <select
                      class="select"
                      aria-label={`Where ${source.name} goes`}
                      value={setup.fieldMap[source.id] ?? ''}
                      onChange={event => mapSource(source.id, event.currentTarget.value)}
                    >
                      <option value="">Don't send</option>
                      {fields.map(field => (
                        <option key={field.id} value={field.id}>
                          {field.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {isConnected && service.hasTags ? (
        <Field label="Tags" hint="Given to every new person, so you can tell where they came from. Separate tags with commas.">
          <TextBox value={setup.tags} placeholder="Facebook group" onChange={tags => change(stored => (stored.tags = tags))} />
        </Field>
      ) : null}

      {isConnected && service.hasDoubleOptIn ? (
        <Switch
          isOn={setup.doubleOptIn}
          label="Ask each person to confirm by email first"
          hint="Double opt-in: they join the audience once they press the link in Mailchimp's email."
          onChange={doubleOptIn => change(stored => (stored.doubleOptIn = doubleOptIn))}
        />
      ) : null}

      <p class="hint">
        Someone already in {service.name} is never changed or added twice
        {service.targetLabel ? `; at most they are added to the ${service.targetLabel.toLowerCase()}` : ''}.
      </p>
    </>
  );
}
