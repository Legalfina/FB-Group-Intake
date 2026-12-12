// A message in a team chat for every person saved: Slack, Discord, Google Chat or Microsoft Teams, through the
// channel's incoming webhook address. No key: the address itself is what lets a message in.
import type { ChatPlatform, ChatSetup, Row } from '../shared/types';
import { couldNotReach, failed, sitePattern, type Destination, type PersonToSave, type TestResult } from './destination';
import { errorTextOf } from './web-address';

/** Discord refuses messages over 2000 characters; the others take far more. A long message is cut with "…". */
const LONGEST_MESSAGE = 1900;

export const CHAT_PLATFORMS: Record<ChatPlatform, { name: string; addressHint: string; looksRight: (host: string) => boolean }> = {
  slack: { name: 'Slack', addressHint: 'https://hooks.slack.com/services/…', looksRight: host => host === 'hooks.slack.com' },
  discord: { name: 'Discord', addressHint: 'https://discord.com/api/webhooks/…', looksRight: host => host === 'discord.com' || host === 'discordapp.com' },
  googleChat: { name: 'Google Chat', addressHint: 'https://chat.googleapis.com/v1/spaces/…', looksRight: host => host === 'chat.googleapis.com' },
  teams: { name: 'Microsoft Teams', addressHint: 'https://…logic.azure.com/… or …powerplatform.com/…', looksRight: () => true }
};

/** The message's lines: who was saved, and (if asked) every saved value, a line each. */
export function messageLines(person: Pick<PersonToSave, 'name' | 'email' | 'groupName' | 'row'>, includesAnswers: boolean, isTest = false): string[] {
  const who = [person.name, person.email ? `(${person.email})` : ''].filter(part => part.length > 0).join(' ');
  const heading = isTest ? `Test from FB Group Intake: ${who}` : `New member saved in ${person.groupName}: ${who}`;
  if (!includesAnswers) return [heading];
  const answers = answerLines(person.row, person.name, person.email);
  return [heading, ...answers];
}

function answerLines(row: Row, name: string, email: string): string[] {
  return row
    .filter(value => value.value.trim().length > 0)
    // Name and email are in the heading already, and the group is the channel's whole point.
    .filter(value => value.value !== name && value.value !== email && value.sourceKind !== 'groupName')
    .map(value => `• ${value.name}: ${value.value}`);
}

function cut(text: string): string {
  return text.length <= LONGEST_MESSAGE ? text : `${text.slice(0, LONGEST_MESSAGE - 1)}…`;
}

/** What each chat's webhook takes. */
export function chatPayload(platform: ChatPlatform, lines: string[]): object {
  const text = cut(lines.join('\n'));
  switch (platform) {
    case 'slack':
    case 'googleChat':
      return { text };
    case 'discord':
      // allowed_mentions: a stranger's answer saying "@everyone" must not ping the whole server.
      return { content: text, username: 'FB Group Intake', allowed_mentions: { parse: [] } };
    case 'teams':
      // Teams' "Post to a channel when a webhook request is received" workflow takes an Adaptive Card.
      return {
        type: 'message',
        attachments: [
          {
            contentType: 'application/vnd.microsoft.card.adaptive',
            content: {
              $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
              type: 'AdaptiveCard',
              version: '1.4',
              body: lines.map((line, index) => ({ type: 'TextBlock', text: line, wrap: true, weight: index === 0 ? 'Bolder' : 'Default' }))
            }
          }
        ]
      };
  }
}

async function post(setup: ChatSetup, lines: string[]): Promise<{ ok: true } | { ok: false; message: string }> {
  let response: Response;
  try {
    response = await fetch(setup.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chatPayload(setup.platform, lines))
    });
  } catch (error) {
    return { ok: false, message: couldNotReach(CHAT_PLATFORMS[setup.platform].name, error) };
  }
  if (response.ok) return { ok: true };
  const said = errorTextOf(await response.text().catch(() => '')).slice(0, 200);
  return { ok: false, message: `${CHAT_PLATFORMS[setup.platform].name} answered with error ${response.status}${said ? `: ${said}` : '.'}` };
}

export const chatDestination: Destination<ChatSetup> = {
  kind: 'chat',

  nameOf(setup) {
    return CHAT_PLATFORMS[setup.platform].name;
  },

  whatIsMissing(setup) {
    let url: URL;
    try {
      url = new URL(setup.webhookUrl.trim());
    } catch {
      return `Paste the channel's webhook address (${CHAT_PLATFORMS[setup.platform].addressHint}).`;
    }
    if (url.protocol !== 'https:') return 'The webhook address starts with https://';
    if (!CHAT_PLATFORMS[setup.platform].looksRight(url.hostname)) {
      return `That is not a ${CHAT_PLATFORMS[setup.platform].name} webhook address (${CHAT_PLATFORMS[setup.platform].addressHint}).`;
    }
    return null;
  },

  sitesNeeded(setup) {
    const pattern = sitePattern(setup.webhookUrl.trim());
    return pattern ? [pattern] : [];
  },

  async save(setup, person) {
    const sent = await post(setup, messageLines(person, setup.includesAnswers));
    return sent.ok ? { status: 'added' } : failed(sent.message);
  },

  async test(setup, _settings, sample): Promise<TestResult> {
    const sent = await post(setup, messageLines(sample, setup.includesAnswers, true));
    return sent.ok
      ? { works: true, message: `A test message is in your ${CHAT_PLATFORMS[setup.platform].name} channel.` }
      : { works: false, message: sent.message };
  }
};
