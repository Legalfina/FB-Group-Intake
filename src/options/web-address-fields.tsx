import type { JSX } from 'preact';
import type { GroupSetup, WebAddressFormat, WebAddressPreset, WebAddressSetup } from '../shared/types';
import { BrandMark } from './brand-mark';
import { PRESET_BRANDS } from './brands';
import { Field, Footnote, HowTo, TextBox } from './controls';
import type { ChangeDestination } from './place-page';

const FORMATS: { value: WebAddressFormat; label: string }[] = [
  { value: 'json', label: 'JSON (most webhooks: Zapier, Make, n8n)' },
  { value: 'form', label: 'Form fields (like a web form being submitted)' },
  { value: 'addressOnly', label: 'Nothing: everything is in the address' }
];

/** The automation tools whose "catch a webhook" step this card walks through. */
const PRESETS: { value: WebAddressPreset; name: string; steps: string[] }[] = [
  {
    value: 'zapier',
    name: 'Zapier',
    steps: [
      'In Zapier, make a Zap. For its trigger choose "Webhooks by Zapier" → "Catch Hook" (a paid Zapier plan).',
      'Copy the webhook URL it gives you and paste it below, then press Test here.',
      'Back in Zapier, press "Test trigger": the test person shows up with every column, ready to use in your next steps.'
    ]
  },
  {
    value: 'make',
    name: 'Make',
    steps: [
      'In Make, start a scenario with the "Webhooks" app → "Custom webhook". Press Add, name it, and copy the address.',
      'Paste it below and press Test here: Make learns every column from the test person.'
    ]
  },
  {
    value: 'taskplumber',
    name: 'Task Plumber',
    steps: [
      'In Task Plumber, start a scenario with the "Webhooks" app → "Custom Webhook" trigger, and copy its address.',
      "Paste it below and press Test here: the test person arrives as the scenario's first bundle, with every column.",
      'Switch the scenario on, so it runs for every person you save.'
    ]
  },
  {
    value: 'n8n',
    name: 'n8n',
    steps: [
      'In n8n, start a workflow with a "Webhook" node and set its HTTP method to POST.',
      'Copy its Production URL, paste it below, and switch the workflow on. (Use the Test URL while you build it.)'
    ]
  },
  {
    value: 'pabbly',
    name: 'Pabbly Connect',
    steps: ['In Pabbly Connect, make a workflow with "Webhook by Pabbly" as its trigger.', 'Copy its webhook URL, paste it below, and press Test here.']
  },
  { value: 'other', name: 'Other', steps: [] }
];

export function WebAddressFields(props: { group: GroupSetup; setup: WebAddressSetup; change: ChangeDestination<WebAddressSetup> }): JSX.Element {
  const { group, setup, change } = props;
  const preset = PRESETS.find(candidate => candidate.value === (setup.preset ?? 'other')) ?? PRESETS[PRESETS.length - 1]!;
  const isPreset = preset.value !== 'other';

  const choosePreset = (value: WebAddressPreset): void =>
    change(stored => {
      const chosen = PRESETS.find(candidate => candidate.value === value);
      const hadPresetName = PRESETS.some(candidate => candidate.name === stored.label) || stored.label.trim() === '';
      stored.preset = value;
      // The name follows the tool, unless the owner named it themselves.
      if (hadPresetName) stored.label = value === 'other' ? '' : chosen?.name ?? '';
      if (value !== 'other') {
        stored.method = 'POST';
        stored.format = 'json';
      }
    });
  const columnNames = group.columns.filter(column => column.isSaved).map(column => column.name);
  const examplePlaceholder = `{{${columnNames.find(name => /mail/i.test(name)) ?? columnNames[0] ?? 'Email'}}}`;

  return (
    <>
      <div class="preset-row" role="radiogroup" aria-label="Where the address comes from">
        {PRESETS.map(candidate => (
          <button
            key={candidate.value}
            type="button"
            role="radio"
            aria-checked={candidate.value === preset.value}
            class={candidate.value === preset.value ? 'preset is-chosen' : 'preset'}
            onClick={() => choosePreset(candidate.value)}
          >
            <BrandMark brand={PRESET_BRANDS[candidate.value]} size={22} />
            {candidate.name}
          </button>
        ))}
      </div>

      {preset.steps.length > 0 ? (
        <HowTo title={`How to get the ${preset.name} address`} isOpenAtFirst={setup.address.trim().length === 0}>
          <ol class="steps">
            {preset.steps.map(step => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </HowTo>
      ) : null}

      {isPreset ? null : (
        <Field label="Name" hint="Only for you: it shows in messages and history.">
          <TextBox value={setup.label} placeholder="Our CRM" onChange={label => change(stored => (stored.label = label))} />
        </Field>
      )}

      <Field
        label={isPreset ? `${preset.name} webhook address` : 'Web address'}
        hint={
          isPreset ? (
            `Each person is sent there with every column, named as on the Answers page.`
          ) : (
            <>
              Each person is sent here. To put a value into the address itself, write its column name in double braces, like{' '}
              <code>https://example.com/add?email={examplePlaceholder}</code>. Spaces and symbols are encoded for you.
            </>
          )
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

      {isPreset ? null : (
        <>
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

        </>
      )}

      {isPreset ? null : (
        <Field label="Extra headers (optional)" hint="One per line, like  Authorization: Bearer abc123. Kept in this browser only.">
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
      )}

      <Footnote>
        Test sends one made-up person (test@example.com), never a real member. Any answer in the 200s counts as saved; anything else stops
        the approving.
      </Footnote>
    </>
  );
}
