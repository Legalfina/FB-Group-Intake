// GetResponse: adds the person to one list ("campaign"). Someone already on it is refused by GetResponse (409) and
// left exactly as they are.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, jsonRequest, mappedValues, refusal, ServiceProblem, type Service } from './service';

const BASE = 'https://api.getresponse.com/v3';
const NAME_FIELD = 'name';
const CUSTOM_FIELD_PREFIX = 'field:';

function headers(credentials: Record<string, string>): Record<string, string> {
  return { 'X-Auth-Token': `api-key ${(credentials['apiKey'] ?? '').trim()}` };
}

export const getresponse: Service = {
  id: 'getresponse',
  name: 'GetResponse',
  category: 'email',
  keyHelp: {
    steps: ['In GetResponse, open Tools → Integrations and API → API.', 'Press "Generate API key", name it "FB Group Intake", and copy it.'],
    url: 'https://app.getresponse.com/api'
  },
  credentialFields: [{ key: 'apiKey', label: 'API key', placeholder: 'Your API key', isSecret: true }],
  targetLabel: 'List',
  needsTarget: true,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: false,
  hasDoubleOptIn: false,

  sites: () => ['https://api.getresponse.com/*'],

  credentialProblem: credentials => ((credentials['apiKey']?.trim() ?? '').length === 0 ? 'Paste your GetResponse API key.' : null),

  async listTargets(credentials) {
    const answer = await callApi('GetResponse', `${BASE}/campaigns?perPage=1000`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('GetResponse', answer);
    const campaigns = (answer.body as { campaignId: string; name: string }[] | null) ?? [];
    return campaigns.map(campaign => ({ id: campaign.campaignId, name: campaign.name }));
  },

  async listFields(credentials) {
    const answer = await callApi('GetResponse', `${BASE}/custom-fields?perPage=1000`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('GetResponse', answer);
    const custom = (answer.body as { customFieldId: string; name: string }[] | null) ?? [];
    return [{ id: NAME_FIELD, name: 'Name' }, ...custom.map(field => ({ id: CUSTOM_FIELD_PREFIX + field.customFieldId, name: field.name }))];
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    if (!setup.targetId) throw new ServiceProblem('Choose the list people join.');
    const values = mappedValues(setup, person);
    const customFieldValues = Object.entries(values)
      .filter(([fieldId]) => fieldId.startsWith(CUSTOM_FIELD_PREFIX))
      .map(([fieldId, value]) => ({ customFieldId: fieldId.slice(CUSTOM_FIELD_PREFIX.length), value: [value] }));
    const contact = {
      email: person.email,
      ...(values[NAME_FIELD] ? { name: values[NAME_FIELD] } : {}),
      campaign: { campaignId: setup.targetId },
      customFieldValues
    };

    const made = await callApi('GetResponse', `${BASE}/contacts`, jsonRequest('POST', headers(setup.credentials), contact));
    if (made.ok) return { status: 'added' };
    if (made.status === 409) return { status: 'alreadyThere' };
    throw refusal('GetResponse', made);
  }
};
