// What the extension draws on the member requests page: each card's Save & approve beside Facebook's Approve and
// Decline (which are made only as wide as their words), the note under the card, and the banner that can be closed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findActionBar } from '../../src/facebook/action-bar';
import { findRequestCards } from '../../src/facebook/request-cards';
import { RequestsPage, type PageTimings } from '../../src/content/requests-page';
import { CARD_BUTTON_TAG, CARD_ROW_TAG, PageUi } from '../../src/content/ui/mount';
import type { SavePersonAnswer } from '../../src/shared/messages';
import { defaultSettings, newGroupSetup, saveSettings } from '../../src/shared/storage';
import type { GroupSetup } from '../../src/shared/types';
import { installFakeChrome, type FakeChrome } from '../support/fake-chrome';
import { loadPage } from '../support/fixtures';

const QUICK: PageTimings = { waitForMoreMs: 30, confirmPressMs: 120, shortestPauseMs: 0, lookAgainEveryMs: 50 };

let fake: FakeChrome;
let page: RequestsPage | undefined;
let ui: PageUi | undefined;

/** A group with somewhere to save people, so every button is on. */
function readyGroup(): GroupSetup {
  const group = newGroupSetup('1234567890', 'Sample Group');
  group.pauseSeconds = 0;
  group.destinations.push({ kind: 'webAddress', id: 'w1', isOn: true, label: 'CRM', address: 'https://example.com/hook', method: 'POST', format: 'json', headers: '' });
  return group;
}

async function openPage(group: GroupSetup, save: () => SavePersonAnswer = () => ({ status: 'saved', historyId: 'h1', results: [] })): Promise<void> {
  await saveSettings({ ...defaultSettings(), groups: [group] });
  fake.onMessage = async message => ((message as { type: string }).type === 'savePerson' ? save() : undefined);
  page = new RequestsPage('1234567890', QUICK);
  await page.enter();
  ui = new PageUi(page);
  ui.show();
}

function shadowOf(host: Element | null | undefined): ShadowRoot {
  const shadow = host?.shadowRoot;
  if (!shadow) {
    throw new Error('Expected one of our shadow hosts.');
  }
  return shadow;
}

function bannerShadow(): ShadowRoot {
  return shadowOf(document.querySelector('fb-group-intake-banner'));
}

function firstCard(): HTMLElement {
  return findRequestCards(document)[0]!;
}

beforeEach(() => {
  fake = installFakeChrome();
  window.scrollTo = () => undefined;
  loadPage('member-requests-2026.html');
});

afterEach(() => {
  ui?.remove();
  page?.leave();
  ui = undefined;
  page = undefined;
  vi.unstubAllGlobals();
});

describe("each card's Save & approve", () => {
  it('sits in the action bar, right before Approve', async () => {
    await openPage(readyGroup());

    for (const card of findRequestCards(document)) {
      const actionBar = findActionBar(card)!;
      const ourButtonHost = actionBar.bar.querySelector(CARD_BUTTON_TAG);
      expect(ourButtonHost?.parentElement).toBe(actionBar.bar);
      expect(ourButtonHost?.nextElementSibling).toBe(actionBar.approveSlot);

      const button = shadowOf(ourButtonHost).querySelector('button.save-button');
      expect(button?.textContent).toBe('Save & approve');
      expect(button?.querySelector('img')?.getAttribute('src')).toBe('chrome-extension://test/icons/icon-128.png');
      expect(button?.hasAttribute('disabled')).toBe(false);
    }
  });

  it('is not moved again when nothing changed', async () => {
    await openPage(readyGroup());
    const bar = findActionBar(firstCard())!.bar;
    const watcher = new MutationObserver(() => undefined);
    watcher.observe(bar, { childList: true });

    page!.store.update({});
    page!.store.update({});

    expect(watcher.takeRecords()).toHaveLength(0);
    watcher.disconnect();
  });

  it('is off, and says why, while the group has nowhere to save people', async () => {
    await openPage(newGroupSetup('1234567890', 'Sample Group'));
    const button = shadowOf(firstCard().querySelector(CARD_BUTTON_TAG)).querySelector('button')!;
    expect(button.disabled).toBe(true);
    expect(button.title).toContain('Choose where to save people first');
  });

  it('shows the note row only once there is something to say', async () => {
    await openPage(readyGroup(), () => ({ status: 'failed', message: 'CRM: the server said no.', results: [] }));
    const row = firstCard().querySelector<HTMLElement>(CARD_ROW_TAG)!;
    expect(row.style.display).toBe('none');

    await page!.handleOne('100000000000001');

    expect(row.style.display).toBe('block');
    expect(shadowOf(row).textContent).toContain('Not approved. CRM: the server said no.');
  });

  it('borrows the font and text color of Facebook\'s Approve button', async () => {
    const approveWords = firstCard().querySelector('[aria-label="Approve Jordan Sample"] span span') as HTMLElement;
    approveWords.style.color = 'rgb(1, 2, 3)';
    approveWords.style.fontSize = '15px';
    await openPage(readyGroup());

    const host = firstCard().querySelector<HTMLElement>(CARD_BUTTON_TAG)!;
    expect(host.style.getPropertyValue('--page-button-text')).toBe('rgb(1, 2, 3)');
    expect(host.style.getPropertyValue('--page-button-font-size')).toBe('15px');
  });
});

describe("Facebook's Approve and Decline", () => {
  it('are made only as wide as their words, and so is every box around them up to the bar', async () => {
    await openPage(readyGroup());
    const actionBar = findActionBar(firstCard())!;

    for (const button of [actionBar.approve, actionBar.decline]) {
      for (let box: HTMLElement | null = button; box && box !== actionBar.bar; box = box.parentElement) {
        expect(box.style.getPropertyValue('min-width')).toBe('0px');
        expect(box.style.getPropertyPriority('min-width')).toBe('important');
        expect(box.style.getPropertyValue('flex-grow')).toBe('0');
        expect(box.style.getPropertyValue('width')).toBe('auto');
      }
    }
    expect(actionBar.bar.style.getPropertyValue('justify-content')).toBe('flex-end');
  });

  it('get their own look back when the group is switched off', async () => {
    const group = readyGroup();
    await openPage(group);
    const actionBar = findActionBar(firstCard())!;
    expect(actionBar.approve.style.getPropertyValue('min-width')).toBe('0px');

    page!.store.update({ group: { ...group, isOn: false } });

    expect(actionBar.approve.style.getPropertyValue('min-width')).toBe('');
    expect(actionBar.bar.style.getPropertyValue('justify-content')).toBe('');
    expect(firstCard().querySelector<HTMLElement>(CARD_BUTTON_TAG)!.style.display).toBe('none');
  });
});

describe('a card with no action bar we recognize', () => {
  it('keeps the button in the row at the end of the card', async () => {
    // Approve and Decline straight inside the card, beside the name: the only box holding both is the card itself.
    document.body.innerHTML = `
      <div role="main"><div role="feed">
        <div role="article" aria-label="Member request from Pat Example">
          <a href="/groups/1234567890/user/100000000000009/">Pat Example</a>
          <div role="button" aria-label="Approve Pat Example">Approve</div>
          <div role="button" aria-label="Decline Pat Example">Decline</div>
          <ul><li><span>What is your email address?</span><div><span>pat@example.com</span></div></li></ul>
        </div>
      </div></div>`;
    await openPage(readyGroup());

    const card = firstCard();
    expect(findActionBar(card)).toBeNull();
    expect(card.querySelector(CARD_BUTTON_TAG)).toBeNull();
    const row = card.querySelector<HTMLElement>(CARD_ROW_TAG)!;
    expect(row.parentElement).toBe(card);
    expect(row.style.display).toBe('block');
    expect(shadowOf(row).querySelector('button.save-button')?.textContent).toBe('Save & approve');
  });
});

describe('the banner', () => {
  it('closes to a small button at the bottom right, which opens it again', async () => {
    await openPage(readyGroup());
    expect(bannerShadow().querySelector('.banner')).not.toBeNull();

    bannerShadow().querySelector<HTMLButtonElement>('.close-button')!.click();
    expect(bannerShadow().querySelector('.banner')).toBeNull();
    expect(bannerShadow().querySelector('.collapsed')?.textContent).toContain('FB Group Intake');

    bannerShadow().querySelector<HTMLButtonElement>('.collapsed')!.click();
    expect(bannerShadow().querySelector('.banner')).not.toBeNull();
    expect(bannerShadow().querySelector('.collapsed')).toBeNull();
  });

  it('has a close button in the "set up this group" state too', async () => {
    await openPage(newGroupSetup('1234567890', 'Sample Group'));
    expect(bannerShadow().textContent).toContain("Save these members' answers");
    expect(bannerShadow().querySelector('.close-button')).not.toBeNull();
  });

  it('opens again by itself when a run stops on a failure', async () => {
    await openPage(readyGroup(), () => ({ status: 'failed', message: 'CRM: the server said no.', results: [] }));
    bannerShadow().querySelector<HTMLButtonElement>('.close-button')!.click();
    expect(bannerShadow().querySelector('.banner')).toBeNull();

    await page!.run({ isByItself: false });

    const banner = bannerShadow().querySelector('.banner');
    expect(banner?.classList.contains('is-stopped')).toBe(true);
    expect(banner?.textContent).toContain('CRM: the server said no.');
  });
});
