// Airtable: adds the person as a record of one table. Before adding, the table is searched for the duplicate check's
// value (usually the email): a record already there is left exactly as it is. Records are only ever created.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, jsonRequest, mappedValues, refusal, ServiceProblem, type Service } from './service';

const BASE = 'https://api.airtable.com/v0';

/** Field types Airtable computes itself: they can't be written. */
const COMPUTED_TYPES = ['formula', 'rollup', 'lookup', 'multipleLookupValues', 'count', 'autoNumber', 'createdTime', 'lastModifiedTime', 'createdBy', 'lastModifiedBy', 'button', 'externalSyncSource', 'aiText'];

/** A few bases' tables are read at most when listing targets, so an account with hundreds of bases stays quick. */
const MOST_BASES_LISTED = 30;

interface AirtableTable {
  id: string;
  name: string;
  fields: { id: string; name: string; type: string }[];
}

function headers(credentials: Record<string, string>): Record<string, string> {
  return { Authorization: `Bearer ${(credentials['token'] ?? '').trim()}` };
}

/** A target is "baseId/tableId". */
function splitTarget(targetId: string): { baseId: string; tableId: string } {
  const [baseId = '', tableId = ''] = targetId.split('/');
  return { baseId, tableId };
}

async function tablesOf(credentials: Record<string, string>, baseId: string): Promise<AirtableTable[]> {
  const answer = await callApi('Airtable', `${BASE}/meta/bases/${encodeURIComponent(baseId)}/tables`, jsonRequest('GET', headers(credentials)));
  if (!answer.ok) throw refusal('Airtable', answer);
  return (answer.body as { tables?: AirtableTable[] }).tables ?? [];
}

/** A formula string: in double quotes, with its backslashes and quotes escaped. */
export function formulaText(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** A field named in a formula: in braces, with its closing braces escaped. */
export function formulaField(name: string): string {
  return `{${name.replace(/}/g, '\\}')}}`;
}

export const airtable: Service = {
  id: 'airtable',
  name: 'Airtable',
  category: 'spreadsheet',
  keyHelp: {
    steps: [
      'In Airtable, open the Builder Hub → Personal access tokens, and press "Create token".',
      'Name it "FB Group Intake". Add the scopes data.records:read, data.records:write and schema.bases:read.',
      'Under Access, add the base people should go to. Create the token and copy it.'
    ],
    url: 'https://airtable.com/create/tokens'
  },
  credentialFields: [{ key: 'token', label: 'Personal access token', placeholder: 'pat…', isSecret: true }],
  targetLabel: 'Table',
  needsTarget: true,
  fieldsDependOnTarget: true,
  emailIsAField: true,
  hasTags: false,
  hasDoubleOptIn: false,

  sites: () => ['https://api.airtable.com/*'],

  credentialProblem: credentials => ((credentials['token']?.trim() ?? '').length === 0 ? 'Paste your Airtable personal access token.' : null),

  async listTargets(credentials) {
    const answer = await callApi('Airtable', `${BASE}/meta/bases`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('Airtable', answer);
    const bases = ((answer.body as { bases?: { id: string; name: string }[] }).bases ?? []).slice(0, MOST_BASES_LISTED);

    const targets: { id: string; name: string }[] = [];
    for (const base of bases) {
      for (const table of await tablesOf(credentials, base.id)) {
        targets.push({ id: `${base.id}/${table.id}`, name: `${base.name} › ${table.name}` });
      }
    }
    return targets;
  },

  async listFields(credentials, targetId) {
    const { baseId, tableId } = splitTarget(targetId);
    const table = (await tablesOf(credentials, baseId)).find(candidate => candidate.id === tableId);
    if (!table) throw new ServiceProblem('That table is gone. Connect again and choose another.');
    return table.fields.filter(field => !COMPUTED_TYPES.includes(field.type)).map(field => ({ id: field.name, name: field.name }));
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    const { baseId, tableId } = splitTarget(setup.targetId);
    if (!baseId || !tableId) throw new ServiceProblem('Choose the table people go to.');
    const auth = headers(setup.credentials);
    const tablePath = `${BASE}/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`;
    const fields = mappedValues(setup, person);

    // The duplicate check: the Airtable field the duplicate check's column goes to, searched for this person's value.
    const checkColumn = person.row.find(value => value.name === person.duplicateCheckColumnName);
    const checkField = checkColumn ? setup.fieldMap[checkColumn.columnId] : undefined;
    const checkValue = checkColumn?.value.trim() ?? '';
    if (checkField && checkValue) {
      const formula = `LOWER(TRIM(${formulaField(checkField)}&""))=${formulaText(checkValue.toLowerCase())}`;
      const found = await callApi('Airtable', `${tablePath}?maxRecords=1&filterByFormula=${encodeURIComponent(formula)}`, jsonRequest('GET', auth));
      if (!found.ok) throw refusal('Airtable', found);
      const isAlreadyThere = ((found.body as { records?: unknown[] }).records ?? []).length > 0;
      if (isAlreadyThere) return { status: 'alreadyThere' };
    }

    if (Object.keys(fields).length === 0) throw new ServiceProblem('Match at least one column to a field of the table.');
    // typecast: Airtable turns text into the field's own type (a date, a choice) instead of refusing it.
    const made = await callApi('Airtable', tablePath, jsonRequest('POST', auth, { records: [{ fields }], typecast: true }));
    if (!made.ok) throw refusal('Airtable', made);
    return { status: 'added' };
  }
};
