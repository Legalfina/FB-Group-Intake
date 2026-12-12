// The Google Apps Script people paste into their own sheet (google-apps-script/Code.gs), run against a fake sheet
// that refuses any write to a cell already filled in: the owner's rows, headings and formulas are never touched.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { FakeTab } from './fake-sheet';

const SCRIPT = readFileSync(join(__dirname, '..', '..', 'google-apps-script', 'Code.gs'), 'utf8');

interface ScriptAnswer {
  ok: boolean;
  status?: string;
  error?: string;
}

/** Runs the script's doPost against one fake tab, as Google would run it for one request. */
function post(tab: FakeTab, message: object): ScriptAnswer {
  let answerText = '';
  const google = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheets: () => [tab], getSheetByName: () => tab, getName: () => 'Members' }) },
    LockService: { getScriptLock: () => ({ waitLock: () => undefined, releaseLock: () => undefined }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text: string) => {
        answerText = text;
        return { setMimeType: () => undefined };
      }
    }
  };
  const context: Record<string, unknown> = { ...google, String, JSON };
  runInNewContext(SCRIPT, context);
  (context['doPost'] as (request: object) => void)({ postData: { contents: JSON.stringify(message) } });
  return JSON.parse(answerText) as ScriptAnswer;
}

const jordan = {
  action: 'append',
  tabName: '',
  headers: ['Name', 'Email', 'Case type'],
  values: ['Jordan Sample', 'jordan@example.com', '=HYPERLINK("http://x")'],
  duplicateCheckHeader: 'Email'
};

describe('the Google Apps Script', () => {
  it('sets up an empty tab: headings in bold, frozen, then the person', () => {
    const tab = new FakeTab([]);
    expect(post(tab, jordan)).toEqual({ ok: true, status: 'added' });

    expect(tab.rows[0]).toEqual(['Name', 'Email', 'Case type']);
    expect(tab.rows[1]).toEqual(['Jordan Sample', 'jordan@example.com', `'=HYPERLINK("http://x")`]);
    expect(tab.frozenRows).toBe(1);
  });

  it("adds below the owner's rows and never writes a cell already filled in", () => {
    // The owner's sheet: their own column order, an extra column of theirs, two people already there.
    const tab = new FakeTab([
      ['Email', 'Notes', 'Name'],
      ['a@example.com', 'called back', 'Ann'],
      ['b@example.com', '', 'Bo']
    ]);

    expect(post(tab, jordan).status).toBe('added');

    // Rows 1 to 3 are as they were; the new heading went after the last one; the person is a new row 4.
    expect(tab.rows[1]).toEqual(['a@example.com', 'called back', 'Ann']);
    expect(tab.rows[2]).toEqual(['b@example.com', '', 'Bo']);
    expect(tab.rows[0]).toEqual(['Email', 'Notes', 'Name', 'Case type']);
    expect(tab.rows[3]).toEqual(['jordan@example.com', '', 'Jordan Sample', `'=HYPERLINK("http://x")`]);
    // The owner's heading row keeps its own look.
    expect(tab.boldRange).toBeNull();
    expect(tab.frozenRows).toBe(0);
  });

  it('does not add a person whose email is already in the sheet, whatever its capitals', () => {
    const tab = new FakeTab([
      ['Name', 'Email', 'Case type'],
      ['Jordan', ' Jordan@Example.com ', 'Custody']
    ]);

    expect(post(tab, jordan)).toEqual({ ok: true, status: 'duplicate' });
    expect(tab.rows).toHaveLength(2);
  });

  it('adds the same person once when asked twice', () => {
    const tab = new FakeTab([]);
    post(tab, jordan);
    expect(post(tab, jordan).status).toBe('duplicate');
    expect(tab.rows).toHaveLength(2);
  });
});
