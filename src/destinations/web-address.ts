// Any web address: your own server, a CRM or email tool's webhook, Zapier, Make, n8n, a form handler. The person's
// columns are sent as JSON, as form fields, or written into the address itself through {{Column name}} placeholders.
//
// A web address cannot tell us whether a person is already there, so every save counts as "added". Duplicates are
// still caught before the request is made, by the extension's own history in this browser; a receiving side that
// keeps one row per email address (most email tools do) catches the rest.
import type { Row, SaveOutcome, WebAddressSetup } from '../shared/types';
import { couldNotReach, failed, sitePattern, type Destination, type PersonToSave, type TestResult } from './destination';

/** A response this long is cut before it is shown in an error message. */
const LONGEST_ERROR_SHOWN = 200;

/**
 * Sent with the Test button's made-up person (and never with a real one), so a receiving side that knows it can check
 * everything and save nothing (the README says so for people building one).
 */
export const TEST_HEADER = 'X-FB-Group-Intake-Test';

/**
 * Fills the {{Column name}} placeholders of an address with the person's values, URL-encoded. A placeholder that
 * names no column becomes empty. Names are matched without caring about capitals: {{email}} finds "Email".
 */
export function fillAddress(address: string, row: Row): string {
  return address.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_placeholder, columnName: string) => {
    const wanted = columnName.trim().toLowerCase();
    const match = row.find(value => value.name.trim().toLowerCase() === wanted);
    return encodeURIComponent(match?.value ?? '');
  });
}

/** The owner's extra headers, one "Name: value" per line. Lines without a colon are ignored. */
export function parseHeaders(headerLines: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const line of headerLines.split('\n')) {
    const colonAt = line.indexOf(':');
    const name = line.slice(0, colonAt).trim();
    const value = line.slice(colonAt + 1).trim();
    const isHeaderLine = colonAt > 0 && name.length > 0;
    if (isHeaderLine) {
      headers[name] = value;
    }
  }
  return headers;
}

function columnsAsObject(row: Row): Record<string, string> {
  const columns: Record<string, string> = {};
  for (const value of row) {
    columns[value.name] = value.value;
  }
  return columns;
}

/** The request for one person, built without sending it (so it can be tested and previewed). */
export function buildRequest(setup: WebAddressSetup, row: Row, isTest = false): { address: string; init: RequestInit } {
  const ownHeaders = parseHeaders(setup.headers);
  const headers = isTest ? { ...ownHeaders, [TEST_HEADER]: '1' } : ownHeaders;
  const filledAddress = fillAddress(setup.address.trim(), row);
  const columns = columnsAsObject(row);

  if (setup.method === 'GET') {
    // A GET has no body. With no placeholders in the address, every column is added as a query parameter.
    const hasPlaceholders = setup.address.includes('{{');
    const address = hasPlaceholders ? filledAddress : addQueryParameters(filledAddress, columns);
    return { address, init: { method: 'GET', headers } };
  }

  switch (setup.format) {
    case 'json':
      return {
        address: filledAddress,
        init: { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(columns) }
      };
    case 'form':
      return {
        address: filledAddress,
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
          body: new URLSearchParams(columns).toString()
        }
      };
    case 'addressOnly':
      return { address: filledAddress, init: { method: 'POST', headers } };
  }
}

function addQueryParameters(address: string, columns: Record<string, string>): string {
  const url = new URL(address);
  for (const [name, value] of Object.entries(columns)) {
    url.searchParams.set(name, value);
  }
  return url.toString();
}

async function send(setup: WebAddressSetup, row: Row, isTest: boolean): Promise<SaveOutcome> {
  let request: { address: string; init: RequestInit };
  try {
    request = buildRequest(setup, row, isTest);
  } catch {
    return failed(`"${setup.address}" is not a web address.`);
  }

  let response: Response;
  try {
    response = await fetch(request.address, request.init);
  } catch (error) {
    // The destination's own name is put in front of every message by the caller: not repeated here.
    return failed(couldNotReach('the address', error));
  }

  if (response.ok) {
    return { status: 'added' };
  }
  const answerText = errorTextOf(await response.text().catch(() => '')).slice(0, LONGEST_ERROR_SHOWN);
  return failed(`It answered with error ${response.status}${answerText ? `: ${answerText}` : '.'}`);
}

/** What a refusal says: its JSON `error` or `message` when it is JSON that has one, else its text as it came. */
export function errorTextOf(answer: string): string {
  try {
    const parsed = JSON.parse(answer) as { error?: unknown; message?: unknown };
    const said = typeof parsed.error === 'string' ? parsed.error : typeof parsed.message === 'string' ? parsed.message : null;
    return said ?? answer.trim();
  } catch {
    return answer.trim();
  }
}

/**
 * Whether the address can be reached at all: https, or http on this computer (a developer's own server). The browser
 * never lets an extension send people's details to any other plain http address.
 */
export function isReachableAddress(address: string): boolean {
  try {
    const url = new URL(address.replace(/\{\{[^{}]*\}\}/g, 'x'));
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    return url.protocol === 'https:' || (url.protocol === 'http:' && isLocal);
  } catch {
    return false;
  }
}

export const webAddress: Destination<WebAddressSetup> = {
  kind: 'webAddress',

  nameOf(setup) {
    return setup.label.trim() || 'Web address';
  },

  whatIsMissing(setup) {
    return isReachableAddress(setup.address.trim()) ? null : 'Enter the web address to send each person to. It starts with https://';
  },

  sitesNeeded(setup) {
    const addressWithoutPlaceholders = setup.address.replace(/\{\{[^{}]*\}\}/g, 'x');
    const pattern = sitePattern(addressWithoutPlaceholders);
    return pattern ? [pattern] : [];
  },

  save(setup, person: PersonToSave) {
    return send(setup, person.row, false);
  },

  async test(setup, _settings, sample): Promise<TestResult> {
    // The test sends one made-up person (never a real member), marked with TEST_HEADER, so the receiving side can be
    // checked end to end. A side that doesn't know the header saves it like anyone else.
    const outcome = await send(setup, sample.row, true);
    return outcome.status === 'failed'
      ? { works: false, message: outcome.message }
      : { works: true, message: `The address took a test person (${sample.email}). If it saved them, you can delete that entry on the other side.` };
  }
};
