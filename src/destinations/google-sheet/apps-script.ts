// Way 1 of 3 to reach a Google Sheet: a small script the owner pastes into their own sheet and deploys as a web
// app (google-apps-script/Code.gs, steps in docs/google-sheets.md). The row goes from this browser straight to the
// owner's own script. Nobody else is involved, and it needs no approval from Google.
import type { GoogleSheetSetup, SaveOutcome } from '../../shared/types';
import { couldNotReach, failed, type TestResult } from '../destination';
import type { SheetRow } from './sheet-row';

/** Google serves a web app from the first address and answers from the second. */
export const APPS_SCRIPT_SITES = ['https://script.google.com/*', 'https://script.googleusercontent.com/*'];

interface ScriptAnswer {
  ok?: boolean;
  status?: 'added' | 'duplicate';
  sheetName?: string;
  error?: string;
}

const SCRIPT_DID_NOT_ANSWER =
  'The script did not answer as expected. Open the sheet → Extensions → Apps Script → Deploy → Manage deployments, ' +
  'and check it is a web app that runs as you with access set to "Anyone".';

export function isScriptAddress(address: string): boolean {
  return /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec/.test(address.trim());
}

async function askScript(setup: GoogleSheetSetup, message: object): Promise<ScriptAnswer | string> {
  let response: Response;
  try {
    response = await fetch(setup.scriptAddress.trim(), {
      method: 'POST',
      // Apps Script accepts a plain text body without a preflight check; the script parses it as JSON.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(message),
      redirect: 'follow'
    });
  } catch (error) {
    return couldNotReach('your Google Apps Script', error);
  }

  try {
    return (await response.json()) as ScriptAnswer;
  } catch {
    // A script that is not deployed for "Anyone" answers with Google's sign-in page instead of JSON.
    return SCRIPT_DID_NOT_ANSWER;
  }
}

export async function saveThroughAppsScript(setup: GoogleSheetSetup, row: SheetRow): Promise<SaveOutcome> {
  const answer = await askScript(setup, { action: 'append', tabName: setup.tabName.trim(), ...row });
  if (typeof answer === 'string') {
    return failed(answer);
  }
  if (!answer.ok) {
    return failed(answer.error ?? SCRIPT_DID_NOT_ANSWER);
  }
  return answer.status === 'duplicate' ? { status: 'alreadyThere' } : { status: 'added' };
}

export async function testAppsScript(setup: GoogleSheetSetup): Promise<TestResult> {
  const answer = await askScript(setup, { action: 'check', tabName: setup.tabName.trim() });
  if (typeof answer === 'string') {
    return { works: false, message: answer };
  }
  if (!answer.ok) {
    return { works: false, message: answer.error ?? SCRIPT_DID_NOT_ANSWER };
  }
  return { works: true, message: `Connected to the sheet "${answer.sheetName ?? 'your sheet'}".` };
}
