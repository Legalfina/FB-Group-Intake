// What every tool reached with the owner's own API key has in common (Mailchimp, HubSpot, Airtable…). Each tool is
// one file beside this one that fills in `Service`; the destination, the settings card and the tests are shared.
//
// The rule every tool keeps, as the sheets do: a person already in the tool is NEVER changed and never added twice.
// At most they are added to the chosen list, form, group or tags, which changes none of their details.
import type { PersonToSave } from '../destination';
import type { SaveOutcome, ServiceId, ServiceSetup } from '../../shared/types';

/** Something the tool refused, or a call that never got an answer, in words for the owner. */
export class ServiceProblem extends Error {}

/** A list, audience, group, form or table people can be added to. */
export interface ServiceTarget {
  id: string;
  name: string;
}

/** One of the tool's fields a value can go to. */
export interface ServiceField {
  id: string;
  name: string;
}

export interface CredentialField {
  key: string;
  label: string;
  placeholder: string;
  /** Shown as dots, like a password. */
  isSecret: boolean;
}

export type ServiceCategory = 'spreadsheet' | 'email' | 'crm';

export interface Service {
  id: ServiceId;
  name: string;
  category: ServiceCategory;
  /** How to make the key in the tool, step by step, and the page that does it. */
  keyHelp: { steps: string[]; url: string };
  credentialFields: CredentialField[];
  /** What the tool calls the thing people are added to ("Audience"), or null when there is nothing to choose. */
  targetLabel: string | null;
  /** Whether a target must be chosen (Mailchimp: yes; MailerLite's group: optional). */
  needsTarget: boolean;
  /** Whether its fields depend on the target (Mailchimp's merge fields are per audience; Airtable's per table). */
  fieldsDependOnTarget: boolean;
  /** Whether the email address is one of the mapped fields (Airtable) instead of the tool's own. */
  emailIsAField: boolean;
  hasTags: boolean;
  hasDoubleOptIn: boolean;
  /** The tool's own choice of field for a source, used first when matching (MailerLite keeps first names in "name"). */
  preferredFields?: Record<string, string>;
  /** The sites it talks to, asked of the browser when the owner presses Connect. */
  sites(credentials: Record<string, string>): string[];
  /** What is missing or wrong in the credentials, in the owner's words, or null. Checked before any call. */
  credentialProblem(credentials: Record<string, string>): string | null;
  listTargets(credentials: Record<string, string>): Promise<ServiceTarget[]>;
  listFields(credentials: Record<string, string>, targetId: string): Promise<ServiceField[]>;
  /** Adds one person. Throws ServiceProblem for anything the owner should see. */
  addPerson(setup: ServiceSetup, person: PersonToSave): Promise<SaveOutcome>;
}

// ---- Calling a tool's API ------------------------------------------------------------------------------------------

export interface ApiAnswer {
  status: number;
  ok: boolean;
  /** The parsed JSON, or null when the answer wasn't JSON. */
  body: unknown;
}

/** One call to a tool's API. Never throws for an HTTP error (the caller reads the status); throws when unreachable. */
export async function callApi(serviceName: string, url: string, init: RequestInit = {}): Promise<ApiAnswer> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ServiceProblem(`Could not reach ${serviceName} (${reason}). Check your connection.`);
  }
  const text = await response.text().catch(() => '');
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, ok: response.ok, body };
}

/** JSON request options with the given headers. */
export function jsonRequest(method: string, headers: Record<string, string>, body?: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  };
}

/**
 * What a tool's error answer says, whatever its shape: Mailchimp's `detail`, Airtable's `error.message`, the first
 * of ActiveCampaign's `errors[].title`, a plain `message`… Null when there is nothing readable.
 */
export function errorWords(body: unknown): string | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const answer = body as Record<string, unknown>;
  const nested = answer['error'];
  const errors = answer['errors'];
  const firstError = Array.isArray(errors) ? errors[0] : undefined;

  const candidates: unknown[] = [
    answer['detail'],
    answer['message'],
    typeof nested === 'object' && nested ? (nested as Record<string, unknown>)['message'] : nested,
    typeof firstError === 'object' && firstError ? (firstError as Record<string, unknown>)['title'] ?? (firstError as Record<string, unknown>)['message'] : firstError,
    answer['codeDescription']
  ];
  const words = candidates.find(candidate => typeof candidate === 'string' && candidate.trim().length > 0);
  return typeof words === 'string' ? words.trim() : null;
}

/** A refusal for the owner: what the tool said, or its status when it said nothing readable. */
export function refusal(serviceName: string, answer: ApiAnswer): ServiceProblem {
  const keyWasRefused = answer.status === 401 || answer.status === 403;
  if (keyWasRefused) {
    const said = errorWords(answer.body);
    return new ServiceProblem(`${serviceName} did not accept the key${said ? ` (${said})` : ''}. Check it, or make a new one.`);
  }
  return new ServiceProblem(errorWords(answer.body) ?? `${serviceName} answered with error ${answer.status}.`);
}

/** A site pattern for one address ("https://api.hubapi.com/*"). */
export function siteOf(address: string): string {
  const url = new URL(address);
  return `${url.protocol}//${url.hostname}/*`;
}

// ---- The person's values -----------------------------------------------------------------------------------------

/** The two halves of a person's name, as the virtual "columns" a field can be mapped from. */
export const FIRST_NAME_SOURCE = '@firstName';
export const LAST_NAME_SOURCE = '@lastName';

export function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(part => part.length > 0);
  return { first: parts[0] ?? '', last: parts.slice(1).join(' ') };
}

/**
 * The person's values by the tool's field id, from the setup's field map: each mapped column's value (and the halves
 * of the name). Empty values are left out, so nothing in the tool is ever written blank.
 */
export function mappedValues(setup: ServiceSetup, person: PersonToSave): Record<string, string> {
  const name = splitName(person.name);
  const valueBySource = new Map<string, string>(person.row.map(value => [value.columnId, value.value]));
  valueBySource.set(FIRST_NAME_SOURCE, name.first);
  valueBySource.set(LAST_NAME_SOURCE, name.last);

  const values: Record<string, string> = {};
  for (const [sourceId, fieldId] of Object.entries(setup.fieldMap)) {
    const value = valueBySource.get(sourceId)?.trim() ?? '';
    const isMapped = fieldId.length > 0;
    if (isMapped && value.length > 0) {
      values[fieldId] = value;
    }
  }
  return values;
}

/** The setup's tags as a clean list (comma-separated, blanks dropped, each once). */
export function tagList(tags: string): string[] {
  const all = tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
  return [...new Set(all)];
}

// ---- Matching our columns to a tool's fields ----------------------------------------------------------------------

/** A name reduced for comparing: letters and digits only, lower-cased ("First Name" → "firstname"). */
function comparable(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Other names tools use for the same thing. */
const SAME_AS: Record<string, string[]> = {
  firstname: ['fname', 'firstname', 'givenname', 'first'],
  lastname: ['lname', 'lastname', 'surname', 'familyname', 'last'],
  email: ['email', 'emailaddress', 'mail'],
  name: ['name', 'fullname']
};

function sameThing(ourName: string, theirName: string): boolean {
  const ours = comparable(ourName);
  const theirs = comparable(theirName);
  if (ours === theirs) {
    return true;
  }
  return Object.values(SAME_AS).some(names => names.includes(ours) && names.includes(theirs));
}

export interface MappingSource {
  id: string;
  name: string;
}

/**
 * A first field map: each source matched to the tool's field of the same name (or a usual other name), each field
 * used once. `preferred` comes first: a tool's own choice for a source (MailerLite's first name is its "name" field).
 * Sources already mapped by the owner are kept as they are.
 */
export function suggestedFieldMap(
  sources: MappingSource[],
  fields: ServiceField[],
  current: Record<string, string>,
  preferred: Record<string, string> = {}
): Record<string, string> {
  const map: Record<string, string> = { ...current };
  const taken = new Set(Object.values(map).filter(fieldId => fieldId.length > 0));
  const fieldIds = new Set(fields.map(field => field.id));

  for (const source of sources) {
    if (source.id in map) {
      continue;
    }
    const preferredField = preferred[source.id];
    const match = preferredField && fieldIds.has(preferredField) && !taken.has(preferredField)
      ? preferredField
      : fields.find(field => !taken.has(field.id) && sameThing(source.name, field.name))?.id;
    if (match) {
      map[source.id] = match;
      taken.add(match);
    }
  }
  return map;
}
