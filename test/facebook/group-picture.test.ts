// The group's own picture: found at the top left of its member requests page, downloaded once per visit, and kept with
// the group's setup so the options page can show it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestsPage, type PageTimings } from '../../src/content/requests-page';
import { downloadPicture, groupPictureAddress } from '../../src/facebook/group-picture';
import { defaultSettings, loadSettings, newGroupSetup, saveSettings } from '../../src/shared/storage';
import { installFakeChrome } from '../support/fake-chrome';
import { loadPage } from '../support/fixtures';

const PICTURE_ADDRESS = 'https://scontent.example.fbcdn.net/v/group-picture.jpg?ctp=s100x100';
const GROUP_NAME = 'Sample Custody Support Group - California only';

/**
 * The group's picture as Facebook draws it beside the group's name (late 2026): a link to the group's front page,
 * labeled with its name, holding an SVG <image>. Every detail is made up; only the structure is real.
 */
function groupPictureLink(href: string, label: string, address = PICTURE_ADDRESS): string {
  return `<a aria-label="${label}" href="${href}" role="link" tabindex="0"><div><svg aria-hidden="true" data-visualcompletion="ignore-dynamic" role="none" style="height: 48px; width: 48px;"><mask id="m1"><rect cy="24" fill="white" height="48" rx="8" ry="8" width="48" x="0" y="0"></rect></mask><g mask="url(#m1)"><image x="0" y="0" height="100%" preserveAspectRatio="xMidYMid slice" width="100%" xlink:href="${address}" style="height: 48px; width: 48px;"></image></g></svg></div></a>`;
}

function showGroupPicture(linkMarkup: string): void {
  document.body.insertAdjacentHTML('afterbegin', `<div role="navigation">${linkMarkup}</div>`);
}

/** A stand-in for the picture server: answers every download with these bytes. */
function serveDownloads(bytes: number[], type = 'image/jpeg', ok = true): ReturnType<typeof vi.fn> {
  const download = vi.fn(async () => ({ ok, blob: async () => new Blob([new Uint8Array(bytes)], { type }) }));
  vi.stubGlobal('fetch', download);
  return download;
}

beforeEach(() => {
  loadPage('member-requests-2026.html');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("finding the group's picture on the page", () => {
  it('finds the picture linked to the group beside its name', () => {
    showGroupPicture(groupPictureLink('https://www.facebook.com/groups/1234567890/?__tn__=%3C', GROUP_NAME));
    expect(groupPictureAddress(document, '1234567890')).toBe(PICTURE_ADDRESS);
  });

  it('finds it when the link names the group by its short name and the page by its number', () => {
    showGroupPicture(groupPictureLink('/groups/sample.custody.support/', GROUP_NAME));
    expect(groupPictureAddress(document, '1234567890')).toBe(PICTURE_ADDRESS);
  });

  it('finds a picture drawn as a plain <img> too', () => {
    showGroupPicture(`<a aria-label="${GROUP_NAME}" href="/groups/1234567890/"><img src="${PICTURE_ADDRESS}" alt=""></a>`);
    expect(groupPictureAddress(document, '1234567890')).toBe(PICTURE_ADDRESS);
  });

  it("leaves out people's pictures and other groups' pictures", () => {
    showGroupPicture(groupPictureLink('/groups/1234567890/user/100000000000001/', 'Jordan Sample'));
    showGroupPicture(groupPictureLink('/groups/9999999999/', 'Some Other Group'));
    expect(groupPictureAddress(document, '1234567890')).toBeNull();
  });

  it('finds nothing before Facebook draws the picture', () => {
    expect(groupPictureAddress(document, '1234567890')).toBeNull();
  });
});

describe('downloading the picture', () => {
  it('keeps a small picture as a data: address', async () => {
    serveDownloads([0xff, 0xd8, 0xff]);
    expect(await downloadPicture(PICTURE_ADDRESS)).toBe('data:image/jpeg;base64,/9j/');
  });

  it('keeps nothing that is not a small picture, or that did not download', async () => {
    serveDownloads([1, 2, 3], 'text/html');
    expect(await downloadPicture(PICTURE_ADDRESS)).toBeNull();

    serveDownloads(new Array(200_000).fill(0));
    expect(await downloadPicture(PICTURE_ADDRESS)).toBeNull();

    serveDownloads([0xff, 0xd8, 0xff], 'image/jpeg', false);
    expect(await downloadPicture(PICTURE_ADDRESS)).toBeNull();

    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    expect(await downloadPicture(PICTURE_ADDRESS)).toBeNull();
  });
});

describe('on the member requests page', () => {
  const QUICK: PageTimings = { waitForMoreMs: 30, confirmPressMs: 120, shortestPauseMs: 0, lookAgainEveryMs: 20 };

  it("keeps the group's picture with its setup, downloading it once per visit", async () => {
    installFakeChrome();
    await saveSettings({ ...defaultSettings(), groups: [newGroupSetup('1234567890', 'Sample Group')] });
    showGroupPicture(groupPictureLink('/groups/1234567890/', GROUP_NAME));
    const download = serveDownloads([0xff, 0xd8, 0xff]);

    const page = new RequestsPage('1234567890', QUICK);
    await page.enter();
    // The page is looked at again every 20 ms: give it several looks.
    await new Promise(resolve => setTimeout(resolve, 150));
    page.leave();

    const settings = await loadSettings();
    expect(settings.groups[0]?.picture).toBe('data:image/jpeg;base64,/9j/');
    expect(download).toHaveBeenCalledTimes(1);
  });
});
