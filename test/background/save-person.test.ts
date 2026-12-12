// The promise the whole tool rests on: a person is approved only after EVERY destination took them, and nobody is
// saved twice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resendHistoryEntry, savePerson } from '../../src/background/save-person';
import { withColumnsForNewQuestions } from '../../src/shared/columns';
import { loadHistory, newGroupSetup, saveSettings, defaultSettings } from '../../src/shared/storage';
import type { DestinationSetup, GroupSetup, MemberRequest } from '../../src/shared/types';
import { installFakeChrome } from '../support/fake-chrome';

const Q_EMAIL = 'What is your email address?';

const sheet: DestinationSetup = {
  kind: 'googleSheet', id: 'sheet-1', isOn: true, method: 'appsScript', sheetAddress: '', tabName: '',
  scriptAddress: 'https://script.google.com/macros/s/AKfycbx123/exec'
};
const hook: DestinationSetup = {
  kind: 'webAddress', id: 'hook-1', isOn: true, label: 'Our CRM', address: 'https://hooks.example.com/people', method: 'POST', format: 'json', headers: ''
};

function request(email: string): MemberRequest {
  return {
    name: 'Jordan Sample', userId: '100000000000001', profileUrl: 'https://www.facebook.com/groups/1/user/100000000000001/',
    answers: email ? [{ question: Q_EMAIL, answer: email }] : [], details: [], requestedAgo: 'a day ago'
  };
}

async function storeGroup(change: (group: GroupSetup) => void = () => undefined): Promise<void> {
  const group = newGroupSetup('1', 'Sample Group');
  group.columns = withColumnsForNewQuestions(group.columns, [Q_EMAIL]);
  group.destinations = [hook, sheet];
  change(group);
  await saveSettings({ ...defaultSettings(), groups: [group] });
}

/** Answers each destination's request by its address, and records the order they were called in. */
function answerDestinations(answers: { hook: [number, unknown]; script: [number, unknown] }): string[] {
  const called: string[] = [];
  vi.stubGlobal('fetch', async (address: string) => {
    const isHook = address.includes('hooks.example.com');
    called.push(isHook ? 'hook' : 'script');
    const [status, body] = isHook ? answers.hook : answers.script;
    return new Response(JSON.stringify(body), { status });
  });
  return called;
}

const allowed = async (): Promise<boolean> => true;

beforeEach(() => {
  installFakeChrome();
});
afterEach(() => vi.unstubAllGlobals());

describe('saving a person', () => {
  it('saves to every destination, in order, and remembers it', async () => {
    await storeGroup();
    const called = answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: true, status: 'added' }] });

    const answer = await savePerson('1', request('jordan@example.com'), allowed);

    expect(answer.status).toBe('saved');
    expect(called).toEqual(['hook', 'script']);
    const history = await loadHistory();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ wasSaved: true, wasApproved: false, duplicateCheckValue: 'jordan@example.com', personName: 'Jordan Sample' });
  });

  it('stops at the first destination that fails and reports it', async () => {
    await storeGroup();
    const called = answerDestinations({ hook: [500, { error: 'The list is closed.' }], script: [200, { ok: true, status: 'added' }] });

    const answer = await savePerson('1', request('jordan@example.com'), allowed);

    expect(answer).toMatchObject({ status: 'failed', message: 'Our CRM: It answered with error 500: The list is closed.' });
    // The sheet, which comes after the failed web address, was never tried.
    expect(called).toEqual(['hook']);
    expect((await loadHistory())[0]).toMatchObject({ wasSaved: false });
  });

  it('fails when a later destination fails, even though an earlier one took the person', async () => {
    await storeGroup();
    answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: false, error: 'No tab called "Leads".' }] });

    const answer = await savePerson('1', request('jordan@example.com'), allowed);
    expect(answer).toMatchObject({ status: 'failed', message: 'Google Sheet: No tab called "Leads".' });
  });

  it('does not send a person again once every destination has them', async () => {
    await storeGroup();
    const called = answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: true, status: 'added' }] });

    await savePerson('1', request('jordan@example.com'), allowed);
    // The same address with other capitals is the same person.
    const second = await savePerson('1', request('Jordan@Example.com'), allowed);

    expect(second.status).toBe('savedBefore');
    expect(called).toEqual(['hook', 'script']);
  });

  it('sends a person again after a failed save, so a retry can finish the job', async () => {
    await storeGroup();
    answerDestinations({ hook: [200, { status: 'added' }], script: [500, {}] });
    await savePerson('1', request('jordan@example.com'), allowed);

    const called = answerDestinations({ hook: [200, { status: 'alreadyOnList' }], script: [200, { ok: true, status: 'added' }] });
    const retry = await savePerson('1', request('jordan@example.com'), allowed);

    expect(retry.status).toBe('saved');
    expect(called).toEqual(['hook', 'script']);
  });

  it('saves nobody who left the duplicate check column empty', async () => {
    await storeGroup();
    const called = answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: true, status: 'added' }] });

    const answer = await savePerson('1', request(''), allowed);

    expect(answer).toEqual({ status: 'missingValue', columnName: 'Email' });
    expect(called).toEqual([]);
  });

  it('skips destinations that are switched off', async () => {
    await storeGroup(group => (group.destinations = [{ ...hook, isOn: false }, sheet]));
    const called = answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: true, status: 'added' }] });

    await savePerson('1', request('jordan@example.com'), allowed);
    expect(called).toEqual(['script']);
  });

  it('fails when there is nowhere to save, when a setup is unfinished, or when the browser has no access', async () => {
    await storeGroup(group => (group.destinations = []));
    expect((await savePerson('1', request('jordan@example.com'), allowed)).status).toBe('failed');

    await storeGroup(group => (group.destinations = [{ ...hook, address: '' }]));
    expect((await savePerson('1', request('jordan@example.com'), allowed)).status).toBe('failed');

    await storeGroup();
    const called = answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: true, status: 'added' }] });
    const refused = await savePerson('1', request('jordan@example.com'), async () => false);
    expect(refused.status).toBe('failed');
    expect(called).toEqual([]);
  });

  it('keeps only the duplicate check value when history is switched off', async () => {
    await storeGroup();
    const stored = (await chrome.storage.local.get('settings'))['settings'] as { keepsHistory: boolean };
    await chrome.storage.local.set({ settings: { ...stored, keepsHistory: false } });
    answerDestinations({ hook: [200, { status: 'added' }], script: [200, { ok: true, status: 'added' }] });

    await savePerson('1', request('jordan@example.com'), allowed);

    expect((await loadHistory())[0]).toMatchObject({ personName: '', row: [], duplicateCheckValue: 'jordan@example.com' });
  });

  it('sends the duplicate check column even when the owner switched it off, so a sheet can spot a repeat', async () => {
    await storeGroup(group => (group.columns.find(column => column.id === 'email')!.isSaved = false));
    const bodies: string[] = [];
    vi.stubGlobal('fetch', async (_address: string, init: RequestInit) => {
      bodies.push(String(init.body));
      return new Response(JSON.stringify({ ok: true, status: 'added' }), { status: 200 });
    });

    await savePerson('1', request('jordan@example.com'), allowed);

    const sentToTheSheet = JSON.parse(bodies[1]!) as { headers: string[]; duplicateCheckHeader: string };
    expect(sentToTheSheet.headers).toContain('Email');
    expect(sentToTheSheet.duplicateCheckHeader).toBe('Email');
  });

  it('sends nothing when every column is switched off', async () => {
    await storeGroup(group => {
      group.duplicateCheckColumnId = '';
      group.columns.forEach(column => (column.isSaved = false));
    });
    const called = answerDestinations({ hook: [200, {}], script: [200, { ok: true, status: 'added' }] });

    const answer = await savePerson('1', request('jordan@example.com'), allowed);

    expect(answer.status).toBe('failed');
    expect(called).toEqual([]);
  });
});

describe('Send again (a failed save, retried from History)', () => {
  it("retries only the destinations that didn't take the person, and marks them saved once all have", async () => {
    await storeGroup();
    // The web address takes them; the sheet refuses.
    answerDestinations({ hook: [200, {}], script: [500, { ok: false, error: 'Sheet is full' }] });
    await savePerson('1', request('jordan@example.com'), allowed);
    const [failedEntry] = await loadHistory();
    expect(failedEntry).toMatchObject({ wasSaved: false });

    const called = answerDestinations({ hook: [200, {}], script: [200, { ok: true, status: 'added' }] });
    const answer = await resendHistoryEntry(failedEntry!.id, allowed);

    expect(answer).toEqual({ status: 'saved' });
    // The web address already had them: only the sheet was tried again.
    expect(called).toEqual(['script']);
    const [entry] = await loadHistory();
    expect(entry).toMatchObject({ wasSaved: true, wasApproved: false });
    expect(entry!.results).toHaveLength(2);
  });

  it('reports a refusal again, and keeps the entry marked not saved', async () => {
    await storeGroup();
    answerDestinations({ hook: [500, {}], script: [200, { ok: true, status: 'added' }] });
    await savePerson('1', request('jordan@example.com'), allowed);
    const [entry] = await loadHistory();

    answerDestinations({ hook: [503, { error: 'Down for maintenance' }], script: [200, { ok: true, status: 'added' }] });
    const answer = await resendHistoryEntry(entry!.id, allowed);

    expect(answer).toMatchObject({ status: 'failed', message: expect.stringContaining('Down for maintenance') });
    expect((await loadHistory())[0]).toMatchObject({ wasSaved: false });
  });

  it("can't send someone whose details weren't kept", async () => {
    await storeGroup();
    const stored = (await chrome.storage.local.get('settings'))['settings'] as { keepsHistory: boolean };
    await chrome.storage.local.set({ settings: { ...stored, keepsHistory: false } });
    answerDestinations({ hook: [500, {}], script: [500, {}] });
    await savePerson('1', request('jordan@example.com'), allowed);

    const answer = await resendHistoryEntry((await loadHistory())[0]!.id, allowed);
    expect(answer).toMatchObject({ status: 'failed', message: expect.stringContaining("weren't kept") });
  });
});

