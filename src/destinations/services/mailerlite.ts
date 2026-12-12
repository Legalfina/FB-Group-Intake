// MailerLite: adds the person, in one group if chosen. MailerLite's own "add subscriber" UPDATES someone it already
// has, so the address is looked up first: someone already there is only added to the group, their details untouched.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, FIRST_NAME_SOURCE, jsonRequest, LAST_NAME_SOURCE, mappedValues, refusal, type Service } from './service';

const BASE = 'https://connect.mailerlite.com/api';

function headers(credentials: Record<string, string>): Record<string, string> {
  return { Authorization: `Bearer ${(credentials['apiKey'] ?? '').trim()}` };
}

export const mailerlite: Service = {
  id: 'mailerlite',
  name: 'MailerLite',
  category: 'email',
  keyHelp: {
    steps: ['In MailerLite, open Integrations → MailerLite API.', 'Press "Generate new token", name it "FB Group Intake", and copy it.'],
    url: 'https://dashboard.mailerlite.com/integrations/api'
  },
  credentialFields: [{ key: 'apiKey', label: 'API token', placeholder: 'eyJ0eXAiOiJKV1Qi…', isSecret: true }],
  targetLabel: 'Group',
  needsTarget: false,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: false,
  hasDoubleOptIn: false,
  // MailerLite's first-name field is the one called "Name" (key "name").
  preferredFields: { [FIRST_NAME_SOURCE]: 'name', [LAST_NAME_SOURCE]: 'last_name' },

  sites: () => ['https://connect.mailerlite.com/*'],

  credentialProblem: credentials => ((credentials['apiKey']?.trim() ?? '').length === 0 ? 'Paste your MailerLite API token.' : null),

  async listTargets(credentials) {
    const answer = await callApi('MailerLite', `${BASE}/groups?limit=1000`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('MailerLite', answer);
    const groups = (answer.body as { data?: { id: string; name: string }[] }).data ?? [];
    return groups.map(group => ({ id: String(group.id), name: group.name }));
  },

  async listFields(credentials) {
    const answer = await callApi('MailerLite', `${BASE}/fields?limit=100`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('MailerLite', answer);
    const fields = (answer.body as { data?: { key: string; name: string }[] }).data ?? [];
    return fields.filter(field => field.key !== 'email').map(field => ({ id: field.key, name: field.name }));
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    const auth = headers(setup.credentials);
    const found = await callApi('MailerLite', `${BASE}/subscribers/${encodeURIComponent(person.email)}`, jsonRequest('GET', auth));

    if (found.ok) {
      const subscriberId = (found.body as { data?: { id: string } }).data?.id;
      if (setup.targetId && subscriberId) {
        const joined = await callApi('MailerLite', `${BASE}/subscribers/${subscriberId}/groups/${encodeURIComponent(setup.targetId)}`, jsonRequest('POST', auth));
        if (!joined.ok) throw refusal('MailerLite', joined);
      }
      return { status: 'alreadyThere' };
    }
    if (found.status !== 404) throw refusal('MailerLite', found);

    const subscriber = {
      email: person.email,
      fields: mappedValues(setup, person),
      ...(setup.targetId ? { groups: [setup.targetId] } : {})
    };
    const made = await callApi('MailerLite', `${BASE}/subscribers`, jsonRequest('POST', auth, subscriber));
    if (!made.ok) throw refusal('MailerLite', made);
    // 201 = new; 200 = someone else added the same address a moment ago.
    return made.status === 201 ? { status: 'added' } : { status: 'alreadyThere' };
  }
};
