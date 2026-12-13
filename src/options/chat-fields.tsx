// The card for a team chat (Slack, Discord, Google Chat, Microsoft Teams): how to get the channel's webhook address,
// the address, and whether the message carries the person's answers.
import type { JSX } from 'preact';
import { CHAT_PLATFORMS } from '../destinations/chat';
import type { ChatPlatform, ChatSetup } from '../shared/types';
import { Field, Footnote, HowTo, Switch, TextBox } from './controls';
import type { ChangeDestination } from './place-page';

const STEPS: Record<ChatPlatform, string[]> = {
  slack: [
    'Open api.slack.com/apps and press "Create New App" → "From scratch". Name it "FB Group Intake" and pick your workspace.',
    'Open "Incoming Webhooks", switch it on, and press "Add New Webhook to Workspace". Pick the channel.',
    'Copy the webhook URL it shows.'
  ],
  discord: [
    "Open the channel's settings (the gear beside its name) → Integrations → Webhooks.",
    'Press "New Webhook", name it "FB Group Intake", and press "Copy Webhook URL".'
  ],
  googleChat: [
    'Open the space, then its name at the top → "Apps & integrations" → "Webhooks" → "Add webhooks".',
    'Name it "FB Group Intake", save, and copy the address. (Webhooks are in Google Workspace accounts.)'
  ],
  teams: [
    'In the channel, open its menu (…) → "Workflows", and choose "Post to a channel when a webhook request is received".',
    'Follow the steps, then copy the address the workflow gives you.'
  ]
};

export function ChatFields({ setup, change }: { setup: ChatSetup; change: ChangeDestination<ChatSetup> }): JSX.Element {
  const platform = CHAT_PLATFORMS[setup.platform];
  return (
    <>
      <HowTo title={`How to get the ${platform.name} webhook address`} isOpenAtFirst={setup.webhookUrl.trim().length === 0}>
        <ol class="steps">
          {STEPS[setup.platform].map(step => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </HowTo>
      <Field label="Webhook address" hint="Anyone with it can post in the channel: keep it to yourself.">
        <TextBox
          value={setup.webhookUrl}
          kind="url"
          isWide
          placeholder={platform.addressHint}
          onChange={webhookUrl => change(stored => (stored.webhookUrl = webhookUrl.trim()))}
        />
      </Field>
      <Switch
        isOn={setup.includesAnswers}
        label="Put their answers in the message"
        hint="Off: only their name and email, for a channel more people can see."
        onChange={includesAnswers => change(stored => (stored.includesAnswers = includesAnswers))}
      />
      <Footnote>A message is posted for each person saved. Test posts one test message.</Footnote>
    </>
  );
}
