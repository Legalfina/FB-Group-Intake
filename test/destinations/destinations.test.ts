import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PersonToSave } from '../../src/destinations/destination';
import { saveThroughAppsScript } from '../../src/destinations/google-sheet/apps-script';
import {
  columnHolds,
  columnLetters,
  headingsToAdd,
  quotedTabName,
  sheetRowOf,
  spreadsheetIdIn,
  valuesUnderHeadings
} from '../../src/destinations/google-sheet/sheet-row';
import { buildRequest, errorTextOf, fillAddress, isReachableAddress, parseHeaders, TEST_HEADER, webAddress } from '../../src/destinations/web-address';
import { defaultSettings, inTodaysShape } from '../../src/shared/storage';
import type { GoogleSheetSetup, Row, Settings, WebAddressSetup } from '../../src/shared/types';
import { historyAsCsv, csvField } from '../../src/options/csv';

const row: Row = [
  { columnId: 'name', name: 'Name', value: "Riley O'Example-Tester", sourceKind: 'name' },
  { columnId: 'email', name: 'Email', value: 'riley+groups@example.org', sourceKind: 'email' },
  { columnId: 'case', name: 'Case type', value: 'Divorce & Support / custody?', sourceKind: 'answer' }
];

const person: PersonToSave = {
  row,
  email: 'riley+groups@example.org',
  name: "Riley O'Example-Tester",
  groupName: 'Sample Group',
  duplicateCheckColumnName: 'Email'
};

/** Makes `fetch` answer with the given body and records what was asked of it. */
function answerFetchWith(status: number, body: unknown): { calls: { address: string; init: RequestInit }[] } {
  const calls: { address: string; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (address: string, init: RequestInit) => {
    calls.push({ address, init });
    // A 204 answer has no body at all.
    const text = status === 204 ? null : typeof body === 'string' ? body : JSON.stringify(body);
    return new Response(text, { status });
  });
  return { calls };
}

afterEach(() => vi.unstubAllGlobals());

describe('any web address', () => {
  const setup: WebAddressSetup = { kind: 'webAddress', id: 'w1', isOn: true, label: 'CRM', address: '', method: 'POST', format: 'json', headers: '' };

  it('fills {{Column}} placeholders, encoding spaces and symbols', () => {
    const address = fillAddress('https://example.com/add?email={{ email }}&case={{Case type}}&x={{Nope}}', row);
    expect(address).toBe('https://example.com/add?email=riley%2Bgroups%40example.org&case=Divorce%20%26%20Support%20%2F%20custody%3F&x=');
  });

  it('posts every column as JSON', () => {
    const request = buildRequest({ ...setup, address: 'https://example.com/hook' }, row);
    expect(request.init.method).toBe('POST');
    expect(JSON.parse(String(request.init.body))).toEqual({
      'Name': "Riley O'Example-Tester",
      'Email': 'riley+groups@example.org',
      'Case type': 'Divorce & Support / custody?'
    });
  });

  it('posts form fields when asked', () => {
    const request = buildRequest({ ...setup, address: 'https://example.com/hook', format: 'form' }, row);
    expect(String(request.init.body)).toBe('Name=Riley+O%27Example-Tester&Email=riley%2Bgroups%40example.org&Case+type=Divorce+%26+Support+%2F+custody%3F');
  });

  it('adds every column to a GET address that has no placeholders', () => {
    const request = buildRequest({ ...setup, address: 'https://example.com/add?source=fb', method: 'GET' }, row);
    const url = new URL(request.address);
    expect(url.searchParams.get('source')).toBe('fb');
    expect(url.searchParams.get('Case type')).toBe('Divorce & Support / custody?');
    expect(request.init.body).toBeUndefined();
  });

  it('reads extra headers, one per line', () => {
    expect(parseHeaders('Authorization: Bearer a:b\n\nnot a header\nX-Source:  fb ')).toEqual({ 'Authorization': 'Bearer a:b', 'X-Source': 'fb' });
  });

  it('counts any 2xx as saved and anything else as a failure with the answer shown', async () => {
    answerFetchWith(204, '');
    expect(await webAddress.save({ ...setup, address: 'https://example.com/hook' }, person, defaultSettings())).toEqual({ status: 'added' });

    answerFetchWith(500, 'database is down');
    const outcome = await webAddress.save({ ...setup, address: 'https://example.com/hook' }, person, defaultSettings());
    expect(outcome).toEqual({ status: 'failed', message: 'It answered with error 500: database is down' });
  });

  it('fails, never throws, when the address cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const outcome = await webAddress.save({ ...setup, address: 'https://example.com/hook' }, person, defaultSettings());
    expect(outcome.status).toBe('failed');
  });
});

describe('a web address: what can be reached, tests and refusals', () => {
  const setup: WebAddressSetup = { kind: 'webAddress', id: 'w1', isOn: true, label: 'CRM', address: '', method: 'POST', format: 'json', headers: '' };

  it('takes https addresses, and plain http only on this computer', () => {
    expect(isReachableAddress('https://hooks.example.com/x?email={{Email}}')).toBe(true);
    expect(isReachableAddress('http://localhost:3000/people')).toBe(true);
    expect(isReachableAddress('http://hooks.example.com/people')).toBe(false);
    expect(isReachableAddress('hooks.example.com')).toBe(false);
    expect(webAddress.whatIsMissing({ ...setup, address: 'http://hooks.example.com/people' })).not.toBeNull();
  });

  it('marks only the Test button\'s made-up person as a test', () => {
    const real = buildRequest({ ...setup, address: 'https://example.com/hook' }, row);
    const test = buildRequest({ ...setup, address: 'https://example.com/hook' }, row, true);
    expect((real.init.headers as Record<string, string>)[TEST_HEADER]).toBeUndefined();
    expect((test.init.headers as Record<string, string>)[TEST_HEADER]).toBe('1');
  });

  it("shows a refusal's own words when it answers in JSON", () => {
    expect(errorTextOf('{"error":"The key is wrong."}')).toBe('The key is wrong.');
    expect(errorTextOf('{"message":"Rate limited"}')).toBe('Rate limited');
    expect(errorTextOf('<html>Bad gateway</html>')).toBe('<html>Bad gateway</html>');
  });
});

describe('settings saved by version 1.0', () => {
  it('drop the destinations this version no longer has and ask old sheets for a script', () => {
    const old = {
      ...defaultSettings(),
      groups: [
        {
          destinations: [
            { kind: 'legalfinaList', id: 'l', isOn: true },
            { kind: 'googleSheet', id: 's', isOn: true, method: 'shareLink', sheetAddress: '', scriptAddress: '', tabName: '' },
            { kind: 'webAddress', id: 'w', isOn: true }
          ]
        }
      ]
    } as unknown as Settings;

    const today = inTodaysShape(old);

    expect(today.groups[0]!.destinations.map(destination => destination.kind)).toEqual(['googleSheet', 'webAddress']);
    expect(today.groups[0]!.destinations[0]).toMatchObject({ method: 'appsScript' });
  });
});

describe('a Google Sheet', () => {
  it('reads the spreadsheet id from its link', () => {
    expect(spreadsheetIdIn('https://docs.google.com/spreadsheets/d/1AbC_dEf-GhIjKlMnOpQrStUvWxYz012345/edit?gid=0#gid=0')).toBe('1AbC_dEf-GhIjKlMnOpQrStUvWxYz012345');
    expect(spreadsheetIdIn('https://example.com/sheet')).toBeNull();
  });

  it("adds only the headings the sheet lacks, after its own, and never rewrites the owner's", () => {
    const existing = ['Notes', 'email'];
    const toAdd = headingsToAdd(existing, ['Name', 'Email', 'Case type', ' ']);
    expect(toAdd).toEqual(['Name', 'Case type']);

    const headings = [...existing, ...toAdd];
    expect(valuesUnderHeadings(headings, sheetRowOf(person))).toEqual(['', 'riley+groups@example.org', "Riley O'Example-Tester", 'Divorce & Support / custody?']);
  });

  it('spots a duplicate whatever its capitals', () => {
    expect(columnHolds(['a@example.com', ' Riley+Groups@Example.org '], 'riley+groups@example.org')).toBe(true);
    expect(columnHolds(['a@example.com'], 'riley+groups@example.org')).toBe(false);
    expect(columnHolds(['', ''], '')).toBe(false);
  });

  it('writes ranges the way Sheets wants them', () => {
    expect([columnLetters(0), columnLetters(25), columnLetters(26), columnLetters(701), columnLetters(702)]).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
    expect(quotedTabName("Bob's list")).toBe("'Bob''s list'");
  });

  const scriptSetup: GoogleSheetSetup = {
    kind: 'googleSheet', id: 's1', isOn: true, method: 'appsScript', sheetAddress: '', tabName: '',
    scriptAddress: 'https://script.google.com/macros/s/AKfycbx123/exec'
  };

  it('sends the row to the owner\'s script and reads "duplicate" as already there', async () => {
    const { calls } = answerFetchWith(200, { ok: true, status: 'duplicate' });
    const outcome = await saveThroughAppsScript(scriptSetup, sheetRowOf(person));
    expect(outcome).toEqual({ status: 'alreadyThere' });
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({
      action: 'append',
      tabName: '',
      headers: ['Name', 'Email', 'Case type'],
      values: ["Riley O'Example-Tester", 'riley+groups@example.org', 'Divorce & Support / custody?'],
      duplicateCheckHeader: 'Email'
    });
  });

  it("fails with setup advice when the script answers with Google's sign-in page", async () => {
    answerFetchWith(200, '<html>Sign in</html>');
    const outcome = await saveThroughAppsScript(scriptSetup, sheetRowOf(person));
    expect(outcome.status).toBe('failed');
  });
});

describe('the history as CSV', () => {
  it('quotes what needs quoting and disarms formulas', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a, "b"')).toBe('"a, ""b"""');
    expect(csvField('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
  });

  it('writes one row per person under every column name seen', () => {
    const csv = historyAsCsv([
      {
        id: '1', groupKey: '1', groupName: 'Sample Group', savedAt: '2026-12-01T10:00:00.000Z', personName: 'Riley',
        duplicateCheckValue: 'riley+groups@example.org', row, results: [], wasSaved: true, wasApproved: true
      }
    ]);
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines[0]).toBe('Saved at,Group,Saved everywhere,Approved,Name,Email,Case type');
    expect(lines[1]).toBe("2026-12-01T10:00:00.000Z,Sample Group,yes,yes,Riley O'Example-Tester,riley+groups@example.org,Divorce & Support / custody?");
  });
});
