// Team chat messages: what each chat's webhook receives, that a stranger's answer can't ping a whole Discord server,
// and that a webhook address for the wrong chat is caught before anything is sent.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chatDestination, chatPayload, messageLines } from '../../src/destinations/chat';
import type { PersonToSave } from '../../src/destinations/destination';
import { defaultSettings } from '../../src/shared/storage';
import type { ChatSetup } from '../../src/shared/types';

const person: PersonToSave = {
  row: [
    { columnId: 'name', name: 'Name', value: 'Jordan Sample', sourceKind: 'name' },
    { columnId: 'email', name: 'Email', value: 'jordan@example.com', sourceKind: 'email' },
    { columnId: 'case', name: 'Case type', value: '@everyone custody', sourceKind: 'answer' },
    { columnId: 'group', name: 'Group', value: 'Sample Group', sourceKind: 'groupName' }
  ],
  email: 'jordan@example.com',
  name: 'Jordan Sample',
  groupName: 'Sample Group',
  duplicateCheckColumnName: 'Email'
};

const slack: ChatSetup = { kind: 'chat', id: 'c', isOn: true, platform: 'slack', webhookUrl: 'https://hooks.slack.com/services/T/B/X', includesAnswers: true };

afterEach(() => vi.unstubAllGlobals());

describe('a team chat message', () => {
  it("names the person, then their answers (not again their name, email or the group)", () => {
    expect(messageLines(person, true)).toEqual(['New member saved in Sample Group: Jordan Sample (jordan@example.com)', '• Case type: @everyone custody']);
    expect(messageLines(person, false)).toHaveLength(1);
  });

  it("speaks each chat's language, and never lets an answer ping a whole Discord server", () => {
    const lines = ['First', 'Second'];
    expect(chatPayload('slack', lines)).toEqual({ text: 'First\nSecond' });
    expect(chatPayload('googleChat', lines)).toEqual({ text: 'First\nSecond' });
    expect(chatPayload('discord', lines)).toMatchObject({ content: 'First\nSecond', allowed_mentions: { parse: [] } });
    const teams = chatPayload('teams', lines) as { attachments: { content: { type: string; body: { text: string }[] } }[] };
    expect(teams.attachments[0]!.content.type).toBe('AdaptiveCard');
    expect(teams.attachments[0]!.content.body.map(block => block.text)).toEqual(lines);
  });

  it('cuts a very long message to what every chat takes', () => {
    const payload = chatPayload('discord', ['x'.repeat(5000)]) as { content: string };
    expect(payload.content.length).toBeLessThanOrEqual(1900);
    expect(payload.content.endsWith('…')).toBe(true);
  });

  it('catches a webhook address for the wrong chat, or no address', () => {
    expect(chatDestination.whatIsMissing(slack)).toBeNull();
    expect(chatDestination.whatIsMissing({ ...slack, webhookUrl: 'https://discord.com/api/webhooks/1/x' })).toContain('not a Slack');
    expect(chatDestination.whatIsMissing({ ...slack, webhookUrl: 'http://hooks.slack.com/x' })).toContain('https');
    expect(chatDestination.whatIsMissing({ ...slack, webhookUrl: '' })).toContain('webhook address');
  });

  it('posts the message, and reports a refusal in words', async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response('ok', { status: 200 });
    });
    expect(await chatDestination.save(slack, person, defaultSettings())).toEqual({ status: 'added' });
    expect(bodies[0]).toMatchObject({ text: expect.stringContaining('Jordan Sample') });

    vi.stubGlobal('fetch', async () => new Response('invalid_token', { status: 403 }));
    expect(await chatDestination.save(slack, person, defaultSettings())).toEqual({ status: 'failed', message: 'Slack answered with error 403: invalid_token' });
  });
});
