// HighLevel (GoHighLevel): adds the person as a contact of one sub-account, with tags. The address is looked up
// first: someone already a contact is not changed, only given the tags.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, FIRST_NAME_SOURCE, jsonRequest, LAST_NAME_SOURCE, mappedValues, refusal, tagList, type Service } from './service';

const BASE = 'https://services.leadconnectorhq.com';
const API_VERSION = '2021-07-28';

/** HighLevel's own contact fields; every other field is a custom field, written by its id. */
const OWN_FIELDS = [
  { id: 'firstName', name: 'First name' },
  { id: 'lastName', name: 'Last name' },
  { id: 'phone', name: 'Phone' },
  { id: 'city', name: 'City' },
  { id: 'state', name: 'State' },
  { id: 'country', name: 'Country' },
  { id: 'companyName', name: 'Company name' }
];
const CUSTOM_FIELD_PREFIX = 'field:';

function headers(credentials: Record<string, string>): Record<string, string> {
  return { Authorization: `Bearer ${(credentials['token'] ?? '').trim()}`, Version: API_VERSION };
}

function locationOf(credentials: Record<string, string>): string {
  return (credentials['locationId'] ?? '').trim();
}

export const highlevel: Service = {
  id: 'highlevel',
  name: 'HighLevel',
  category: 'crm',
  keyHelp: {
    steps: [
      'In the HighLevel sub-account, open Settings → Private Integrations → "Create new Integration".',
      'Name it "FB Group Intake" and allow contacts (read and write) and custom fields (read). Copy the token.',
      'Copy the Location ID from Settings → Business Profile.'
    ],
    url: 'https://app.gohighlevel.com/'
  },
  credentialFields: [
    { key: 'token', label: 'Private integration token', placeholder: 'pit-…', isSecret: true },
    { key: 'locationId', label: 'Location ID', placeholder: 've9EPM428h8vShlRW1KT', isSecret: false }
  ],
  targetLabel: null,
  needsTarget: false,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: true,
  hasDoubleOptIn: false,
  preferredFields: { [FIRST_NAME_SOURCE]: 'firstName', [LAST_NAME_SOURCE]: 'lastName' },

  sites: () => ['https://services.leadconnectorhq.com/*'],

  credentialProblem(credentials) {
    if ((credentials['token']?.trim() ?? '').length === 0) return 'Paste your HighLevel private integration token.';
    if (locationOf(credentials).length === 0) return 'Paste the sub-account\'s Location ID.';
    return null;
  },

  listTargets: async () => [],

  async listFields(credentials) {
    const path = `/locations/${encodeURIComponent(locationOf(credentials))}/customFields`;
    const answer = await callApi('HighLevel', BASE + path, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('HighLevel', answer);
    const custom = (answer.body as { customFields?: { id: string; name: string }[] }).customFields ?? [];
    return [...OWN_FIELDS, ...custom.map(field => ({ id: CUSTOM_FIELD_PREFIX + field.id, name: field.name }))];
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    const auth = headers(setup.credentials);
    const locationId = locationOf(setup.credentials);
    const tags = tagList(setup.tags);

    const searchPath = `/contacts/search/duplicate?locationId=${encodeURIComponent(locationId)}&email=${encodeURIComponent(person.email)}`;
    const found = await callApi('HighLevel', BASE + searchPath, jsonRequest('GET', auth));
    if (!found.ok) throw refusal('HighLevel', found);
    const existingId = (found.body as { contact?: { id: string } | null }).contact?.id;

    if (existingId) {
      // Already a contact: only the tags are added (adding a tag changes none of their details).
      if (tags.length > 0) {
        const tagged = await callApi('HighLevel', `${BASE}/contacts/${existingId}/tags`, jsonRequest('POST', auth, { tags }));
        if (!tagged.ok) throw refusal('HighLevel', tagged);
      }
      return { status: 'alreadyThere' };
    }

    const values = mappedValues(setup, person);
    const contact: Record<string, unknown> = { locationId, email: person.email, tags, source: 'FB Group Intake' };
    const customFields: { id: string; field_value: string }[] = [];
    for (const [fieldId, value] of Object.entries(values)) {
      if (fieldId.startsWith(CUSTOM_FIELD_PREFIX)) customFields.push({ id: fieldId.slice(CUSTOM_FIELD_PREFIX.length), field_value: value });
      else contact[fieldId] = value;
    }
    const made = await callApi('HighLevel', `${BASE}/contacts/`, jsonRequest('POST', auth, { ...contact, customFields }));
    if (!made.ok) throw refusal('HighLevel', made);
    return { status: 'added' };
  }
};
