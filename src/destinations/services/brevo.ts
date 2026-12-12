// Brevo: adds the person to one list. A contact Brevo already has is NOT updated (updateEnabled: false): Brevo
// refuses it as a duplicate, and the existing contact is only added to the list.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, jsonRequest, mappedValues, refusal, ServiceProblem, type Service } from './service';

const BASE = 'https://api.brevo.com/v3';

function headers(credentials: Record<string, string>): Record<string, string> {
  return { 'api-key': (credentials['apiKey'] ?? '').trim() };
}

export const brevo: Service = {
  id: 'brevo',
  name: 'Brevo',
  category: 'email',
  keyHelp: {
    steps: ['In Brevo, open your name (top right) → SMTP & API → API keys.', 'Press "Generate a new API key", name it "FB Group Intake", and copy it.'],
    url: 'https://app.brevo.com/settings/keys/api'
  },
  credentialFields: [{ key: 'apiKey', label: 'API key', placeholder: 'xkeysib-…', isSecret: true }],
  targetLabel: 'List',
  needsTarget: true,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: false,
  hasDoubleOptIn: false,

  sites: () => ['https://api.brevo.com/*'],

  credentialProblem: credentials => ((credentials['apiKey']?.trim() ?? '').length === 0 ? 'Paste your Brevo API key.' : null),

  async listTargets(credentials) {
    const lists: { id: string; name: string }[] = [];
    // 50 a page; ten pages is more lists than anyone keeps.
    for (let offset = 0; offset < 500; offset += 50) {
      const answer = await callApi('Brevo', `${BASE}/contacts/lists?limit=50&offset=${offset}`, jsonRequest('GET', headers(credentials)));
      if (!answer.ok) throw refusal('Brevo', answer);
      const page = (answer.body as { lists?: { id: number; name: string }[] } | null)?.lists ?? [];
      lists.push(...page.map(list => ({ id: String(list.id), name: list.name })));
      if (page.length < 50) break;
    }
    return lists;
  },

  async listFields(credentials) {
    const answer = await callApi('Brevo', `${BASE}/contacts/attributes`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('Brevo', answer);
    const attributes = (answer.body as { attributes?: { name: string; category: string }[] }).attributes ?? [];
    // Only the contact's own attributes can be written; the others are Brevo's.
    return attributes.filter(attribute => attribute.category === 'normal').map(attribute => ({ id: attribute.name, name: attribute.name }));
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    if (!setup.targetId) throw new ServiceProblem('Choose the list people join.');
    const auth = headers(setup.credentials);
    const listId = Number(setup.targetId);
    const contact = { email: person.email, attributes: mappedValues(setup, person), listIds: [listId], updateEnabled: false };

    const made = await callApi('Brevo', `${BASE}/contacts`, jsonRequest('POST', auth, contact));
    if (made.ok) return { status: 'added' };

    const code = (made.body as { code?: string } | null)?.code;
    if (made.status !== 400 || code !== 'duplicate_parameter') throw refusal('Brevo', made);

    // Already a contact: added to the list, nothing else changed. Brevo lists one already in the list as a "failure".
    const joined = await callApi('Brevo', `${BASE}/contacts/lists/${listId}/contacts/add`, jsonRequest('POST', auth, { emails: [person.email] }));
    const isAlreadyInList = joined.status === 400;
    if (!joined.ok && !isAlreadyInList) throw refusal('Brevo', joined);
    return { status: 'alreadyThere' };
  }
};
