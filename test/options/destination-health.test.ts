// How each place to save is doing, as the sidebar shows it: worked out from its setup, its last Test and the history.
import { describe, expect, it } from 'vitest';
import { connectionFingerprint, groupStateOf, healthOf, timeAgo } from '../../src/options/destination-health';
import { placeFromAddress, addressOf } from '../../src/options/navigation';
import { newGroupSetup } from '../../src/shared/storage';
import type { ChatSetup, HistoryEntry, SaveOutcome } from '../../src/shared/types';

const slack: ChatSetup = { kind: 'chat', id: 'slack-1', isOn: true, platform: 'slack', webhookUrl: 'https://hooks.slack.com/services/T0/B0/x', includesAnswers: true };

function savedAt(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function entry(minutesAgo: number, outcome: SaveOutcome, destinationId = 'slack-1'): HistoryEntry {
  return {
    id: `h-${minutesAgo}`,
    groupKey: 'g',
    groupName: 'Group',
    savedAt: savedAt(minutesAgo),
    personName: 'Test Person',
    duplicateCheckValue: 'test@example.com',
    row: [],
    results: [{ destinationId, destinationName: 'Slack', outcome }],
    wasSaved: outcome.status !== 'failed',
    wasApproved: false
  };
}

function testedAt(minutesAgo: number, works: boolean, setup: ChatSetup = slack): ChatSetup {
  return { ...setup, lastTest: { works, message: works ? 'Posted a test message.' : 'Slack said no.', testedAt: savedAt(minutesAgo), connection: connectionFingerprint(setup) } };
}

describe('how a place to save is doing', () => {
  it('is off, or not finished, before anything else', () => {
    expect(healthOf({ ...slack, isOn: false }, []).state).toBe('off');
    expect(healthOf({ ...slack, webhookUrl: '' }, []).state).toBe('unfinished');
  });

  it('is not tested until a test or a save says otherwise', () => {
    expect(healthOf(slack, []).state).toBe('untested');
    expect(healthOf(testedAt(5, true), []).state).toBe('working');
    expect(healthOf(slack, [entry(5, { status: 'added' })]).state).toBe('working');
  });

  it('goes by the newest of the last test and the last real save', () => {
    const failedSaveAfterGoodTest = healthOf(testedAt(60, true), [entry(5, { status: 'failed', message: 'Slack said no (404).' })]);
    expect(failedSaveAfterGoodTest.state).toBe('failing');
    expect(failedSaveAfterGoodTest.message).toBe('Slack said no (404).');
    expect(failedSaveAfterGoodTest.isFromHistory).toBe(true);

    const goodTestAfterFailedSave = healthOf(testedAt(1, true), [entry(5, { status: 'failed', message: 'Slack said no (404).' })]);
    expect(goodTestAfterFailedSave.state).toBe('working');
  });

  it('forgets a test once the address it tested is changed', () => {
    const changed = { ...testedAt(5, true), webhookUrl: 'https://hooks.slack.com/services/T0/B0/other' };
    expect(healthOf(changed, []).state).toBe('untested');
  });

  it('only counts saves to this place', () => {
    expect(healthOf(slack, [entry(5, { status: 'failed', message: 'no' }, 'sheet-1')]).state).toBe('untested');
  });

  it('sums a group up: off, nowhere to save, needs attention, or ready', () => {
    const group = newGroupSetup('g', 'Group');
    expect(groupStateOf(group, [])).toBe('noPlace');
    expect(groupStateOf({ ...group, destinations: [slack] }, [])).toBe('ready');
    expect(groupStateOf({ ...group, destinations: [slack] }, [entry(5, { status: 'failed', message: 'no' })])).toBe('needsAttention');
    expect(groupStateOf({ ...group, isOn: false, destinations: [slack] }, [])).toBe('off');
  });

  it('says when, briefly', () => {
    const now = new Date('2026-12-13T12:00:00Z');
    expect(timeAgo('2026-12-13T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-12-13T11:48:00Z', now)).toBe('12 min ago');
    expect(timeAgo('2026-12-13T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-12T10:00:00Z', now)).toBe('yesterday');
  });
});

describe('the options page address', () => {
  it('keeps the address the banner on Facebook opens, and the 1.3 help page', () => {
    expect(placeFromAddress('#group=123')).toEqual({ kind: 'group', groupKey: '123', view: { kind: 'overview' } });
    expect(placeFromAddress('#about')).toEqual({ kind: 'help' });
  });

  it('goes there and back for every page of a group', () => {
    const views = [{ kind: 'answers' }, { kind: 'approving' }, { kind: 'addPlace' }, { kind: 'place', destinationId: 'mailchimp-1a2b' }] as const;
    for (const view of views) {
      const place = { kind: 'group' as const, groupKey: 'my group/1', view };
      expect(placeFromAddress(addressOf(place))).toEqual(place);
    }
  });
});
