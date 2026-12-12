// "Sign in with Google": the extension writing to a sheet through Google's Sheets API. What it asks of Google must
// never write over the owner's cells: headings only after the last one, people only as new rows.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveSignedIn } from '../../src/destinations/google-sheet/signed-in';
import type { GoogleSheetSetup } from '../../src/shared/types';
import { installFakeChrome, type FakeChrome } from '../support/fake-chrome';

const SHEET_ID = '1AbC_dEf-GhIjKlMnOpQrStUvWxYz012345';
const setup: GoogleSheetSetup = {
  kind: 'googleSheet', id: 's', isOn: true, method: 'signIn', scriptAddress: '', tabName: '',
  sheetAddress: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`
};
const row = {
  headers: ['Name', 'Email', 'Case type'],
  values: ['Jordan Sample', 'jordan@example.com', 'Custody'],
  duplicateCheckHeader: 'Email'
};

/** Google's side: the sheet's heading row and email column, and every request the extension made. */
function googleWith(headings: string[], emails: string[]): { method: string; path: string; body: unknown }[] {
  const requests: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (address: string, init: RequestInit) => {
    const path = decodeURIComponent(address.replace('https://sheets.googleapis.com/v4/spreadsheets', ''));
    requests.push({ method: init.method ?? 'GET', path, body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (path.includes('?fields=')) {
      return Response.json({ properties: { title: 'Members' }, sheets: [{ properties: { title: 'Sheet1' } }] });
    }
    if (path.includes('!1:1') && (init.method ?? 'GET') === 'GET') {
      return Response.json({ values: headings.length ? [headings] : [] });
    }
    if (path.includes('majorDimension=COLUMNS')) {
      return Response.json({ values: emails.length ? [emails] : [] });
    }
    return Response.json({});
  });
  return requests;
}

let fake: FakeChrome;

/** This browser as its brand list names it (Google Chrome; Edge and Brave name themselves). */
function browserIs(brand: string): void {
  vi.stubGlobal('navigator', { userAgentData: { brands: [{ brand }, { brand: 'Chromium' }] } });
}

beforeEach(() => {
  fake = installFakeChrome();
  fake.googleTokens = ['token-1'];
  browserIs('Google Chrome');
});
afterEach(() => vi.unstubAllGlobals());

describe('Sign in with Google', () => {
  it("writes only the missing headings, after the owner's last one, and the person as a new row", async () => {
    const requests = googleWith(['Email', 'Notes'], ['a@example.com']);

    expect(await saveSignedIn(setup, row)).toEqual({ status: 'added' });

    const headingWrite = requests.find(request => request.method === 'PUT')!;
    // Two headings there (A and B): the new ones start at C, and only they are sent.
    expect(headingWrite.path).toContain("'Sheet1'!C1");
    expect(headingWrite.body).toEqual({ values: [['Name', 'Case type']] });

    const append = requests.find(request => request.path.includes(':append'))!;
    expect(append.path).toContain('insertDataOption=INSERT_ROWS');
    expect(append.path).toContain('valueInputOption=RAW');
    expect(append.body).toEqual({ values: [['jordan@example.com', '', 'Jordan Sample', 'Custody']] });
  });

  it('writes no heading at all when the sheet has them all', async () => {
    const requests = googleWith(['Name', 'Email', 'Case type'], []);
    await saveSignedIn(setup, row);
    expect(requests.some(request => request.method === 'PUT')).toBe(false);
  });

  it('adds nobody whose email is already in the sheet', async () => {
    const requests = googleWith(['Name', 'Email', 'Case type'], ['a@example.com', 'JORDAN@example.com']);

    expect(await saveSignedIn(setup, row)).toEqual({ status: 'alreadyThere' });
    expect(requests.some(request => request.path.includes(':append'))).toBe(false);
  });

  it('renews a token Google no longer takes, once, without asking the person anything', async () => {
    fake.googleTokens = ['expired', 'fresh'];
    const seenTokens: string[] = [];
    vi.stubGlobal('fetch', async (_address: string, init: RequestInit) => {
      const token = String((init.headers as Record<string, string>)['Authorization']).replace('Bearer ', '');
      seenTokens.push(token);
      if (token === 'expired') {
        return new Response('{}', { status: 401 });
      }
      return Response.json({ properties: { title: 'Members' }, sheets: [{ properties: { title: 'Sheet1' } }], values: [] });
    });

    expect(await saveSignedIn(setup, row)).toEqual({ status: 'added' });
    expect(seenTokens[0]).toBe('expired');
    expect(seenTokens.slice(1).every(token => token === 'fresh')).toBe(true);
    expect(fake.removedTokens).toEqual(['expired']);
  });

  it('says plainly that nobody is signed in', async () => {
    fake.googleTokens = [];
    const outcome = await saveSignedIn(setup, row);
    expect(outcome).toMatchObject({ status: 'failed', message: expect.stringContaining('Nobody is signed in') });
  });

  it('is not offered in a copy built without a Google client, nor outside Google Chrome', async () => {
    browserIs('Microsoft Edge');
    expect(await saveSignedIn(setup, row)).toMatchObject({ status: 'failed', message: expect.stringContaining('Google Chrome only') });

    browserIs('Google Chrome');
    fake.manifest = { ...fake.manifest, oauth2: undefined } as chrome.runtime.Manifest;
    expect(await saveSignedIn(setup, row)).toMatchObject({ status: 'failed', message: expect.stringContaining("isn't set up in this copy") });
  });
});
