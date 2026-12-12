// What happens on the page: Approve is pressed only for people who were saved, and a failure stops the run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestsPage, type PageTimings } from '../../src/content/requests-page';
import type { SavePersonAnswer } from '../../src/shared/messages';
import { defaultSettings, newGroupSetup, saveSettings } from '../../src/shared/storage';
import type { GroupSetup, MemberRequest } from '../../src/shared/types';
import { installFakeChrome, type FakeChrome } from '../support/fake-chrome';
import { loadPage } from '../support/fixtures';

let fake: FakeChrome;
/** The names whose Approve / Decline button was pressed, in order. */
let approved: string[];
let declined: string[];

/** Stands in for Facebook: pressing a card's Approve or Decline removes the card, as the real page does. */
function wireUpFacebook(): void {
  for (const card of Array.from(document.querySelectorAll('[role="article"]'))) {
    const name = (card.getAttribute('aria-label') ?? '').replace('Member request from ', '');
    card.querySelector(`[aria-label="Approve ${name}"]`)!.addEventListener('click', () => {
      approved.push(name);
      card.remove();
    });
    card.querySelector(`[aria-label="Decline ${name}"]`)!.addEventListener('click', () => {
      declined.push(name);
      card.remove();
    });
  }
}

async function openPage(changeGroup: (group: GroupSetup) => void, save: (request: MemberRequest) => SavePersonAnswer): Promise<RequestsPage> {
  const group = newGroupSetup('1234567890', 'Sample Group');
  group.pauseSeconds = 0;
  changeGroup(group);
  await saveSettings({ ...defaultSettings(), groups: [group] });

  fake.onMessage = async message => {
    const typed = message as { type: string; request: MemberRequest };
    return typed.type === 'savePerson' ? save(typed.request) : undefined;
  };

  const page = new RequestsPage('1234567890', QUICK);
  await page.enter();
  return page;
}

/** The test page answers at once and never loads more, so nothing needs a real wait. */
const QUICK: PageTimings = { waitForMoreMs: 30, confirmPressMs: 120, shortestPauseMs: 0, lookAgainEveryMs: 50 };

const saved = (): SavePersonAnswer => ({ status: 'saved', historyId: 'h1', results: [] });

beforeEach(() => {
  fake = installFakeChrome();
  approved = [];
  declined = [];
  // jsdom has no layout, so it has no scrolling either.
  Element.prototype.scrollIntoView = () => undefined;
  window.scrollTo = () => undefined;
  loadPage('member-requests-2026.html');
  wireUpFacebook();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Save & approve all', () => {
  it('approves everyone who was saved', async () => {
    const page = await openPage(() => undefined, saved);
    await page.run({ isByItself: false });
    page.leave();

    expect(approved).toEqual(['Jordan Sample', 'Sample Page Curator', "Riley O'Example-Tester"]);
    expect(page.store.get().run).toEqual({ kind: 'finished' });
    expect(page.store.get().tally.approved).toBe(3);
  });

  it('stops at the first person who could not be saved and approves nobody after them', async () => {
    const page = await openPage(
      () => undefined,
      request => (request.name === 'Sample Page Curator' ? { status: 'failed', message: 'Google Sheet: The sheet is not shared.', results: [] } : saved())
    );
    await page.run({ isByItself: false });
    page.leave();

    // The first person was saved and approved. The second failed: they and the third stay pending.
    expect(approved).toEqual(['Jordan Sample']);
    const run = page.store.get().run;
    expect(run.kind).toBe('stopped');
    expect(run.kind === 'stopped' && run.message).toContain('Google Sheet: The sheet is not shared.');
    expect(document.querySelectorAll('[role="article"]')).toHaveLength(2);
  });

  it('leaves a person with no email pending and carries on', async () => {
    const page = await openPage(
      () => undefined,
      request => (request.name === 'Sample Page Curator' ? { status: 'missingValue', columnName: 'Email' } : saved())
    );
    await page.run({ isByItself: false });
    page.leave();

    expect(approved).toEqual(['Jordan Sample', "Riley O'Example-Tester"]);
    expect(page.store.get().tally).toMatchObject({ approved: 2, leftPending: 1 });
  });

  it('approves a person with no email when the group says to approve without saving', async () => {
    const page = await openPage(
      group => (group.whenMissing = 'approveWithoutSaving'),
      request => (request.name === 'Sample Page Curator' ? { status: 'missingValue', columnName: 'Email' } : saved())
    );
    await page.run({ isByItself: false });
    page.leave();
    expect(approved).toHaveLength(3);
  });

  it('never presses Approve in a practice run', async () => {
    const page = await openPage(group => (group.isPracticeRun = true), saved);
    await page.run({ isByItself: false });
    page.leave();

    expect(approved).toEqual([]);
    expect(page.store.get().tally.savedOnly).toBe(3);
  });

  it('stops when Facebook does not act on Approve', async () => {
    const page = await openPage(() => undefined, saved);
    // Facebook ignores the press: the card stays.
    const firstCard = document.querySelector('[role="article"]')!;
    const stuckButton = firstCard.querySelector('[aria-label="Approve Jordan Sample"]')!;
    stuckButton.replaceWith(stuckButton.cloneNode(true));

    await page.run({ isByItself: false });
    page.leave();

    expect(approved).toEqual([]);
    expect(page.store.get().run.kind).toBe('stopped');
  });
});

describe('approving by itself', () => {
  it('follows the rules: declines matches, approves who passes, leaves the rest', async () => {
    const page = await openPage(group => {
      group.columns.push({ id: 'case', name: 'Case', source: { kind: 'answer', question: 'Do you have a divorce/custody/support case in California?' }, isSaved: true });
      group.automation.declinesByItself = true;
      group.automation.declineWhenAny = [{ id: 'c1', columnId: 'case', test: 'is', text: 'no' }];
      group.automation.approvesByItself = true;
      group.automation.approveWhenAll = [{ id: 'c2', columnId: 'case', test: 'contains', text: 'custody' }];
    }, saved);

    // Entering the page starts the run by itself; wait for it to end.
    await vi.waitFor(() => expect(page.store.get().run.kind).toBe('finished'), { timeout: 4000 });
    page.leave();

    expect(approved).toEqual(['Jordan Sample']);
    expect(declined).toEqual(['Sample Page Curator']);
    // "Divorce & Support" matches neither rule: left for the owner.
    expect(page.store.get().tally).toMatchObject({ approved: 1, declined: 1, leftPending: 1 });
  });
});
