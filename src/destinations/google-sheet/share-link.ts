// Way 2 of 3 to reach a Google Sheet: the owner shares the sheet ("Anyone with the link" as Editor, or with the
// helper's own Google address as Editor) and pastes its link. Writing to a sheet needs a signed-in Google identity
// even when the sheet is open to everyone, so the row goes through a small helper hosted by Legalfina, which
// writes it with Legalfina's Google service account and keeps nothing.
import type { GoogleSheetSetup, SaveOutcome, Settings } from '../../shared/types';
import { couldNotReach, failed, readJson, sitePattern, type TestResult } from '../destination';
import type { SheetRow } from './sheet-row';

interface HelperAnswer {
  status?: 'added' | 'alreadyThere';
  /** On a check: the spreadsheet's title. */
  title?: string;
  /** The Google address the sheet can be shared with instead of "Anyone with the link". */
  shareWith?: string;
  error?: string;
}

function helperAddress(settings: Settings, path: string): string {
  const site = settings.helperSiteAddress.trim().replace(/\/+$/, '');
  return `${site}/api/group-intake/sheets/${path}`;
}

export function shareLinkSites(settings: Settings): string[] {
  const pattern = sitePattern(settings.helperSiteAddress);
  return pattern ? [pattern] : [];
}

async function askHelper(settings: Settings, path: string, message: object): Promise<{ response: Response; answer: HelperAnswer | null } | string> {
  try {
    const response = await fetch(helperAddress(settings, path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message)
    });
    return { response, answer: await readJson<HelperAnswer>(response) };
  } catch (error) {
    return couldNotReach('the Google Sheets helper', error);
  }
}

export async function saveThroughShareLink(setup: GoogleSheetSetup, row: SheetRow, settings: Settings): Promise<SaveOutcome> {
  const result = await askHelper(settings, 'append', { sheetAddress: setup.sheetAddress.trim(), tabName: setup.tabName.trim(), ...row });
  if (typeof result === 'string') {
    return failed(result);
  }
  if (!result.response.ok) {
    return failed(result.answer?.error ?? `The Google Sheets helper answered with error ${result.response.status}.`);
  }
  return result.answer?.status === 'alreadyThere' ? { status: 'alreadyThere' } : { status: 'added' };
}

export async function testShareLink(setup: GoogleSheetSetup, settings: Settings): Promise<TestResult> {
  const result = await askHelper(settings, 'check', { sheetAddress: setup.sheetAddress.trim(), tabName: setup.tabName.trim() });
  if (typeof result === 'string') {
    return { works: false, message: result };
  }
  if (!result.response.ok) {
    return { works: false, message: result.answer?.error ?? `The Google Sheets helper answered with error ${result.response.status}.` };
  }
  return { works: true, message: `Connected to the sheet "${result.answer?.title ?? 'your sheet'}".` };
}

/** The Google address a sheet can be shared with, for owners who would rather not open it to everyone with the link. */
export async function helperGoogleAddress(settings: Settings): Promise<string> {
  try {
    const response = await fetch(helperAddress(settings, 'account'));
    const answer = await readJson<HelperAnswer>(response);
    return answer?.shareWith ?? '';
  } catch {
    return '';
  }
}
