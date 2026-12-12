// Any web address: your own server, a CRM's webhook, Zapier, Make, n8n, a form handler. The person's columns are
// sent as JSON, as form fields, or written into the address itself through {{Column name}} placeholders.
//
// A web address cannot tell us whether a person is already there, so every save counts as "added". Duplicates are
// still caught before the request is made, by the extension's own history in this browser.
import type { Row, SaveOutcome, WebAddressSetup } from '../shared/types';
import { couldNotReach, failed, sitePattern, type Destination, type PersonToSave, type TestResult } from './destination';

/** A response this long is cut before it is shown in an error message. */
const LONGEST_ERROR_SHOWN = 200;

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
export function buildRequest(setup: WebAddressSetup, row: Row): { address: string; init: RequestInit } {
  const headers = parseHeaders(setup.headers);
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

async function send(setup: WebAddressSetup, row: Row): Promise<SaveOutcome> {
  let request: { address: string; init: RequestInit };
  try {
    request = buildRequest(setup, row);
  } catch {
    return failed(`"${setup.address}" is not a web address.`);
  }

  let response: Response;
  try {
    response = await fetch(request.address, request.init);
  } catch (error) {
    return failed(couldNotReach(setup.label || 'the web address', error));
  }

  if (response.ok) {
    return { status: 'added' };
  }
  const answerText = (await response.text().catch(() => '')).slice(0, LONGEST_ERROR_SHOWN);
  return failed(`${setup.label || 'The web address'} answered with error ${response.status}${answerText ? `: ${answerText}` : '.'}`);
}

export const webAddress: Destination<WebAddressSetup> = {
  kind: 'webAddress',

  nameOf(setup) {
    return setup.label.trim() || 'Web address';
  },

  whatIsMissing(setup) {
    const addressWithoutPlaceholders = setup.address.replace(/\{\{[^{}]*\}\}/g, 'x');
    return sitePattern(addressWithoutPlaceholders) == null ? 'Enter the web address to send each person to. It starts with https://' : null;
  },

  sitesNeeded(setup) {
    const addressWithoutPlaceholders = setup.address.replace(/\{\{[^{}]*\}\}/g, 'x');
    const pattern = sitePattern(addressWithoutPlaceholders);
    return pattern ? [pattern] : [];
  },

  save(setup, person: PersonToSave) {
    return send(setup, person.row);
  },

  async test(setup, _settings, sample): Promise<TestResult> {
    // The test sends one made-up person (never a real member), so the receiving side can be checked end to end.
    const outcome = await send(setup, sample.row);
    return outcome.status === 'failed'
      ? { works: false, message: outcome.message }
      : { works: true, message: `The address took a test person (${sample.email}). You can delete that entry on the other side.` };
  }
};
