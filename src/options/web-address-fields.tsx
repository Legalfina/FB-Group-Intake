import type { JSX } from 'preact';
import type { GroupSetup, WebAddressFormat, WebAddressSetup } from '../shared/types';
import { Field, TextBox } from './controls';
import type { ChangeDestination } from './destinations-section';

const FORMATS: { value: WebAddressFormat; label: string }[] = [
  { value: 'json', label: 'JSON (most webhooks: Zapier, Make, n8n)' },
  { value: 'form', label: 'Form fields (like a web form being submitted)' },
  { value: 'addressOnly', label: 'Nothing: everything is in the address' }
];

export function WebAddressFields(props: { group: GroupSetup; setup: WebAddressSetup; change: ChangeDestination<WebAddressSetup> }): JSX.Element {
  const { group, setup, change } = props;
  const columnNames = group.columns.filter(column => column.isSaved).map(column => column.name);
  const examplePlaceholder = `{{${columnNames.find(name => /mail/i.test(name)) ?? columnNames[0] ?? 'Email'}}}`;

  return (
    <>
      <Field label="Name" hint="Only for you: it shows in messages and history.">
        <TextBox value={setup.label} placeholder="Zapier" onChange={label => change(stored => (stored.label = label))} />
      </Field>

      <Field
        label="Web address"
        hint={
          <>
            Each person is sent here. To put a value into the address itself, write its column name in double braces, like{' '}
            <code>https://example.com/add?email={examplePlaceholder}</code>. Spaces and symbols are encoded for you.
          </>
        }
      >
        <TextBox
          value={setup.address}
          kind="url"
          isWide
          placeholder="https://hooks.example.com/…"
          onChange={address => change(stored => (stored.address = address.trim()))}
        />
      </Field>

      <div class="field-row">
        <Field label="Method">
          <select class="select" value={setup.method} onChange={event => change(stored => (stored.method = event.currentTarget.value as 'POST' | 'GET'))}>
            <option value="POST">POST</option>
            <option value="GET">GET</option>
          </select>
        </Field>

        {setup.method === 'POST' ? (
          <Field label="Send the columns as">
            <select
              class="select"
              value={setup.format}
              onChange={event => change(stored => (stored.format = event.currentTarget.value as WebAddressFormat))}
            >
              {FORMATS.map(format => (
                <option key={format.value} value={format.value}>
                  {format.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      {setup.method === 'GET' ? (
        <p class="hint">With GET and no braces in the address, every column is added to the address as a parameter named after the column.</p>
      ) : null}

      <Field label="Extra headers (optional)" hint="One per line, like  Authorization: Bearer abc123. They are kept in this browser only.">
        <textarea
          class="text-box is-wide"
          rows={2}
          spellcheck={false}
          value={setup.headers}
          onBlur={event => {
            const headers = event.currentTarget.value;
            change(stored => (stored.headers = headers));
          }}
        />
      </Field>

      <p class="hint">
        Test sends one made-up person (test@example.com), never a real member. Any answer in the 200s counts as saved; anything else stops
        the approving.
      </p>
    </>
  );
}
