// Way 2 of 2 to reach a Google Sheet: the owner signs in with Google (google-account.ts: Chrome's own sign-in) and
// the extension writes to a spreadsheet it made for them, straight through Google's Sheets API.
import type { GoogleSheetSetup, SaveOutcome } from '../../shared/types';
import { failed, type TestResult } from '../destination';
import { googleToken, renewedGoogleToken, signInAvailability, whySignInIsMissing } from './google-account';
import {
  columnHolds,
  columnLetters,
  duplicateCheckValueOf,
  headingsToAdd,
  quotedTabName,
  sameHeading,
  spreadsheetIdIn,
  valuesUnderHeadings,
  type SheetRow
} from './sheet-row';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

const NOT_SIGNED_IN = 'Nobody is signed in with Google. Open the settings and press "Sign in with Google" on the Google Sheet card.';

/** Why a sheet the owner pasted cannot be used with Sign in with Google. */
const NOT_OURS =
  'Google only lets this extension write to sheets it made itself. Press "Make a new sheet", or switch this ' +
  'destination to "Your own sheet" to use a sheet you already have.';

interface SheetsError {
  error?: { message?: string; status?: string };
}

/** The token one save works with. It may be swapped for a fresh one partway through (see callSheets). */
interface Session {
  token: string;
}

/** A session for the person signed in, or the reason there is none, in the owner's words. */
async function openSession(): Promise<Session | string> {
  const availability = signInAvailability();
  if (availability !== 'ready') {
    return whySignInIsMissing(availability);
  }
  const token = await googleToken(false);
  return token ? { token } : NOT_SIGNED_IN;
}

/**
 * One call to the Sheets API. Returns the parsed answer, or a message for the owner when Google refused. A token
 * Google no longer takes (401) is renewed once, quietly, and the call made again.
 */
async function callSheets<T>(session: Session, path: string, method: 'GET' | 'POST' | 'PUT', body?: object, isRetry = false): Promise<T | string> {
  let response: Response;
  try {
    response = await fetch(`${SHEETS_API}${path}`, {
      method,
      headers: { 'Authorization': `Bearer ${session.token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return `Could not reach Google Sheets (${reason}).`;
  }

  if (response.ok) {
    return (await response.json()) as T;
  }

  const isTokenRefused = response.status === 401;
  if (isTokenRefused && !isRetry) {
    const renewed = await renewedGoogleToken(session.token);
    if (!renewed) {
      return NOT_SIGNED_IN;
    }
    session.token = renewed;
    return callSheets<T>(session, path, method, body, true);
  }

  const isNotOurs = response.status === 403 || response.status === 404;
  if (isNotOurs) {
    return NOT_OURS;
  }
  const details = (await response.json().catch(() => null)) as SheetsError | null;
  return `Google Sheets answered: ${details?.error?.message ?? `error ${response.status}`}`;
}

/** Makes a new spreadsheet in the owner's Drive and returns its address. */
export async function makeNewSheet(title: string): Promise<{ sheetAddress: string } | { problem: string }> {
  const session = await openSession();
  if (typeof session === 'string') {
    return { problem: session };
  }
  const made = await callSheets<{ spreadsheetUrl: string }>(session, '', 'POST', { properties: { title } });
  return typeof made === 'string' ? { problem: made } : { sheetAddress: made.spreadsheetUrl };
}

interface SpreadsheetInfo {
  properties: { title: string };
  sheets: { properties: { title: string } }[];
}

/** The tab to write to: the one the owner named, else the spreadsheet's first. */
async function tabToUse(session: Session, spreadsheetId: string, wantedTabName: string): Promise<{ tabName: string; title: string } | string> {
  const info = await callSheets<SpreadsheetInfo>(session, `/${spreadsheetId}?fields=properties.title,sheets.properties.title`, 'GET');
  if (typeof info === 'string') {
    return info;
  }
  const tabNames = info.sheets.map(sheet => sheet.properties.title);
  const firstTab = tabNames[0];
  if (wantedTabName.length === 0) {
    return firstTab ? { tabName: firstTab, title: info.properties.title } : 'This spreadsheet has no tabs.';
  }
  const match = tabNames.find(name => sameHeading(name, wantedTabName));
  return match ? { tabName: match, title: info.properties.title } : `The spreadsheet has no tab called "${wantedTabName}".`;
}

async function readCells(session: Session, spreadsheetId: string, range: string, readBy: 'ROWS' | 'COLUMNS'): Promise<string[] | string> {
  const answer = await callSheets<{ values?: string[][] }>(
    session,
    `/${spreadsheetId}/values/${encodeURIComponent(range)}?majorDimension=${readBy}`,
    'GET'
  );
  return typeof answer === 'string' ? answer : answer.values?.[0] ?? [];
}

export async function saveSignedIn(setup: GoogleSheetSetup, row: SheetRow): Promise<SaveOutcome> {
  const session = await openSession();
  const spreadsheetId = spreadsheetIdIn(setup.sheetAddress);
  if (typeof session === 'string') {
    return failed(session);
  }
  if (!spreadsheetId) {
    return failed('The Google Sheet address is not a spreadsheet link.');
  }

  const tab = await tabToUse(session, spreadsheetId, setup.tabName.trim());
  if (typeof tab === 'string') {
    return failed(tab);
  }
  const quotedTab = quotedTabName(tab.tabName);

  // 1. The heading row: our headings the sheet lacks are written after its last one. Cells already there are never
  //    written to, so the owner's own headings, formulas and formatting stay exactly as they are.
  const existingHeadings = await readCells(session, spreadsheetId, `${quotedTab}!1:1`, 'ROWS');
  if (typeof existingHeadings === 'string') {
    return failed(existingHeadings);
  }
  const newHeadings = headingsToAdd(existingHeadings, row.headers);
  const headings = [...existingHeadings, ...newHeadings];
  if (newHeadings.length > 0) {
    const firstNewCell = `${quotedTab}!${columnLetters(existingHeadings.length)}1`;
    // RAW keeps every value exactly as text: nothing a stranger typed is ever run as a formula.
    const written = await callSheets(session, `/${spreadsheetId}/values/${encodeURIComponent(firstNewCell)}?valueInputOption=RAW`, 'PUT', {
      values: [newHeadings]
    });
    if (typeof written === 'string') {
      return failed(written);
    }
  }

  // 2. The duplicate check: is this person's value already in that column?
  const duplicateCheckValue = duplicateCheckValueOf(row);
  const checkColumnAt = row.duplicateCheckHeader == null ? -1 : headings.findIndex(heading => sameHeading(heading, row.duplicateCheckHeader ?? ''));
  if (checkColumnAt >= 0 && duplicateCheckValue.length > 0) {
    const letters = columnLetters(checkColumnAt);
    const columnCells = await readCells(session, spreadsheetId, `${quotedTab}!${letters}2:${letters}`, 'COLUMNS');
    if (typeof columnCells === 'string') {
      return failed(columnCells);
    }
    if (columnHolds(columnCells, duplicateCheckValue)) {
      return { status: 'alreadyThere' };
    }
  }

  // 3. The person's row, under the sheet's own heading order. INSERT_ROWS adds a new row after the last one in use:
  //    no row already there is ever written over.
  const appended = await callSheets(
    session,
    `/${spreadsheetId}/values/${encodeURIComponent(`${quotedTab}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    'POST',
    { values: [valuesUnderHeadings(headings, row)] }
  );
  return typeof appended === 'string' ? failed(appended) : { status: 'added' };
}

export async function testSignedIn(setup: GoogleSheetSetup): Promise<TestResult> {
  const session = await openSession();
  const spreadsheetId = spreadsheetIdIn(setup.sheetAddress);
  if (typeof session === 'string') {
    return { works: false, message: session };
  }
  if (!spreadsheetId) {
    return { works: false, message: 'Make a new sheet first, or paste the link of one this extension made.' };
  }
  const tab = await tabToUse(session, spreadsheetId, setup.tabName.trim());
  if (typeof tab === 'string') {
    return { works: false, message: tab };
  }
  return { works: true, message: `Connected to the sheet "${tab.title}" (tab "${tab.tabName}").` };
}
