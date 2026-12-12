// ActiveCampaign: adds the person, then to one list if chosen. The address is looked up first: someone already a
// contact is not changed, and is added to the list only if they were never on it (so nobody who unsubscribed from
// it is signed up again).
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, FIRST_NAME_SOURCE, jsonRequest, LAST_NAME_SOURCE, mappedValues, refusal, ServiceProblem, siteOf, type Service } from './service';

/** ActiveCampaign's own contact fields; every other field is a custom field, written by its id. */
const OWN_FIELDS = [
  { id: 'firstName', name: 'First name' },
  { id: 'lastName', name: 'Last name' },
  { id: 'phone', name: 'Phone' }
];
const CUSTOM_FIELD_PREFIX = 'field:';

/** The account's API address, as ActiveCampaign shows it ("https://youraccount.api-us1.com"), tidied. */
export function activeCampaignBase(accountUrl: string): string | null {
  try {
    const url = new URL(accountUrl.trim());
    const isAccountAddress = url.protocol === 'https:' && /\.(api-us1\.com|activehosted\.com)$/.test(url.hostname);
    return isAccountAddress ? `https://${url.hostname}/api/3` : null;
  } catch {
    return null;
  }
}

function base(credentials: Record<string, string>): string {
  return activeCampaignBase(credentials['accountUrl'] ?? '') ?? '';
}

function headers(credentials: Record<string, string>): Record<string, string> {
  return { 'Api-Token': (credentials['apiKey'] ?? '').trim() };
}

export const activecampaign: Service = {
  id: 'activecampaign',
  name: 'ActiveCampaign',
  category: 'email',
  keyHelp: {
    steps: ['In ActiveCampaign, open Settings → Developer.', 'Copy the URL and the Key shown under "API Access".'],
    url: 'https://www.activecampaign.com/login'
  },
  credentialFields: [
    { key: 'accountUrl', label: 'API URL', placeholder: 'https://youraccount.api-us1.com', isSecret: false },
    { key: 'apiKey', label: 'API key', placeholder: 'Your API key', isSecret: true }
  ],
  targetLabel: 'List',
  needsTarget: false,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: false,
  hasDoubleOptIn: false,
  preferredFields: { [FIRST_NAME_SOURCE]: 'firstName', [LAST_NAME_SOURCE]: 'lastName' },

  sites: credentials => {
    const apiBase = base(credentials);
    return apiBase ? [siteOf(apiBase)] : [];
  },

  credentialProblem(credentials) {
    if (!activeCampaignBase(credentials['accountUrl'] ?? '')) return 'Paste your API URL from Settings → Developer (https://youraccount.api-us1.com).';
    if ((credentials['apiKey']?.trim() ?? '').length === 0) return 'Paste your ActiveCampaign API key.';
    return null;
  },

  async listTargets(credentials) {
    const answer = await callApi('ActiveCampaign', `${base(credentials)}/lists?limit=100`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('ActiveCampaign', answer);
    const lists = (answer.body as { lists?: { id: string; name: string }[] }).lists ?? [];
    return lists.map(list => ({ id: String(list.id), name: list.name }));
  },

  async listFields(credentials) {
    const answer = await callApi('ActiveCampaign', `${base(credentials)}/fields?limit=100`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('ActiveCampaign', answer);
    const custom = (answer.body as { fields?: { id: string; title: string }[] }).fields ?? [];
    return [...OWN_FIELDS, ...custom.map(field => ({ id: CUSTOM_FIELD_PREFIX + field.id, name: field.title }))];
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    const apiBase = base(setup.credentials);
    if (!apiBase) throw new ServiceProblem('Paste your ActiveCampaign API URL.');
    const auth = headers(setup.credentials);

    const found = await callApi('ActiveCampaign', `${apiBase}/contacts?email=${encodeURIComponent(person.email)}`, jsonRequest('GET', auth));
    if (!found.ok) throw refusal('ActiveCampaign', found);
    const existingId = ((found.body as { contacts?: { id: string }[] }).contacts ?? [])[0]?.id;

    let contactId = existingId;
    if (!contactId) {
      const values = mappedValues(setup, person);
      const contact: Record<string, unknown> = { email: person.email };
      const fieldValues: { field: string; value: string }[] = [];
      for (const [fieldId, value] of Object.entries(values)) {
        if (fieldId.startsWith(CUSTOM_FIELD_PREFIX)) fieldValues.push({ field: fieldId.slice(CUSTOM_FIELD_PREFIX.length), value });
        else contact[fieldId] = value;
      }
      const made = await callApi('ActiveCampaign', `${apiBase}/contacts`, jsonRequest('POST', auth, { contact: { ...contact, fieldValues } }));
      if (!made.ok) throw refusal('ActiveCampaign', made);
      contactId = (made.body as { contact?: { id: string } }).contact?.id;
    }

    if (setup.targetId && contactId) {
      const memberships = existingId
        ? await callApi('ActiveCampaign', `${apiBase}/contacts/${contactId}/contactLists`, jsonRequest('GET', auth))
        : null;
      if (memberships && !memberships.ok) throw refusal('ActiveCampaign', memberships);
      const lists = ((memberships?.body as { contactLists?: { list: string }[] } | null)?.contactLists ?? []).map(entry => String(entry.list));
      const wasEverOnTheList = lists.includes(setup.targetId);
      if (!wasEverOnTheList) {
        const joined = await callApi('ActiveCampaign', `${apiBase}/contactLists`, jsonRequest('POST', auth, { contactList: { list: setup.targetId, contact: contactId, status: 1 } }));
        if (!joined.ok) throw refusal('ActiveCampaign', joined);
      }
    }
    return existingId ? { status: 'alreadyThere' } : { status: 'added' };
  }
};
