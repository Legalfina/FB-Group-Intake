// HubSpot: adds the person as a contact. Someone HubSpot already has is refused (409) and left exactly as they are.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, jsonRequest, mappedValues, refusal, type Service } from './service';

const BASE = 'https://api.hubapi.com/crm/v3';

function headers(credentials: Record<string, string>): Record<string, string> {
  return { Authorization: `Bearer ${(credentials['accessToken'] ?? '').trim()}` };
}

interface HubSpotProperty {
  name: string;
  label: string;
  hidden?: boolean;
  calculated?: boolean;
  modificationMetadata?: { readOnlyValue?: boolean };
}

export const hubspot: Service = {
  id: 'hubspot',
  name: 'HubSpot',
  category: 'crm',
  keyHelp: {
    steps: [
      'In HubSpot, open Settings → Integrations → Private Apps, and press "Create a private app".',
      'Name it "FB Group Intake". Under Scopes, tick crm.objects.contacts.write and crm.schemas.contacts.read.',
      'Press "Create app", then copy its access token.'
    ],
    url: 'https://app.hubspot.com/private-apps/'
  },
  credentialFields: [{ key: 'accessToken', label: 'Private app access token', placeholder: 'pat-na1-…', isSecret: true }],
  targetLabel: null,
  needsTarget: false,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: false,
  hasDoubleOptIn: false,

  sites: () => ['https://api.hubapi.com/*'],

  credentialProblem: credentials => ((credentials['accessToken']?.trim() ?? '').length === 0 ? 'Paste your HubSpot private app access token.' : null),

  listTargets: async () => [],

  async listFields(credentials) {
    const answer = await callApi('HubSpot', `${BASE}/properties/contacts`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('HubSpot', answer);
    const properties = (answer.body as { results?: HubSpotProperty[] }).results ?? [];
    const writable = properties.filter(property => !property.hidden && !property.calculated && !property.modificationMetadata?.readOnlyValue && property.name !== 'email');
    return writable.map(property => ({ id: property.name, name: property.label })).sort((one, other) => one.name.localeCompare(other.name));
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    const properties = { ...mappedValues(setup, person), email: person.email };
    const made = await callApi('HubSpot', `${BASE}/objects/contacts`, jsonRequest('POST', headers(setup.credentials), { properties }));
    if (made.ok) return { status: 'added' };
    if (made.status === 409) return { status: 'alreadyThere' };
    throw refusal('HubSpot', made);
  }
};
