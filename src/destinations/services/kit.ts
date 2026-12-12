// Kit (formerly ConvertKit): adds the person, then to a form or tag if chosen. Kit's "create subscriber" updates
// someone it already has, so the address is looked up first: someone already there is only added to the form or tag.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, FIRST_NAME_SOURCE, jsonRequest, mappedValues, refusal, type Service } from './service';

const BASE = 'https://api.kit.com/v4';

/** Kit's own first-name field; every other field is a custom field, written by its key. */
const FIRST_NAME_FIELD = 'first_name';
const CUSTOM_FIELD_PREFIX = 'field:';

function headers(credentials: Record<string, string>): Record<string, string> {
  return { 'X-Kit-Api-Key': (credentials['apiKey'] ?? '').trim() };
}

/** A target is a form or a tag: "form:123" / "tag:45". */
function targetPath(targetId: string): string | null {
  const [kind, id] = targetId.split(':');
  if (!id) return null;
  return kind === 'form' ? `/forms/${id}/subscribers` : kind === 'tag' ? `/tags/${id}/subscribers` : null;
}

export const kit: Service = {
  id: 'kit',
  name: 'Kit',
  category: 'email',
  keyHelp: {
    steps: ['In Kit, open Settings → Developer.', 'Under "API Keys (V4)" press "Add a new key", name it "FB Group Intake", and copy it.'],
    url: 'https://app.kit.com/account_settings/developer_settings'
  },
  credentialFields: [{ key: 'apiKey', label: 'API key (V4)', placeholder: 'kit_…', isSecret: true }],
  targetLabel: 'Form or tag',
  needsTarget: false,
  fieldsDependOnTarget: false,
  emailIsAField: false,
  hasTags: false,
  hasDoubleOptIn: false,
  preferredFields: { [FIRST_NAME_SOURCE]: FIRST_NAME_FIELD },

  sites: () => ['https://api.kit.com/*'],

  credentialProblem: credentials => ((credentials['apiKey']?.trim() ?? '').length === 0 ? 'Paste your Kit API key (V4).' : null),

  async listTargets(credentials) {
    const auth = headers(credentials);
    const forms = await callApi('Kit', `${BASE}/forms?per_page=1000`, jsonRequest('GET', auth));
    if (!forms.ok) throw refusal('Kit', forms);
    const tags = await callApi('Kit', `${BASE}/tags?per_page=1000`, jsonRequest('GET', auth));
    if (!tags.ok) throw refusal('Kit', tags);
    const formList = (forms.body as { forms?: { id: number; name: string }[] }).forms ?? [];
    const tagList = (tags.body as { tags?: { id: number; name: string }[] }).tags ?? [];
    return [
      ...formList.map(form => ({ id: `form:${form.id}`, name: `Form: ${form.name}` })),
      ...tagList.map(tag => ({ id: `tag:${tag.id}`, name: `Tag: ${tag.name}` }))
    ];
  },

  async listFields(credentials) {
    const answer = await callApi('Kit', `${BASE}/custom_fields?per_page=1000`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('Kit', answer);
    const custom = (answer.body as { custom_fields?: { key: string; label: string }[] }).custom_fields ?? [];
    return [{ id: FIRST_NAME_FIELD, name: 'First name' }, ...custom.map(field => ({ id: CUSTOM_FIELD_PREFIX + field.key, name: field.label }))];
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    const auth = headers(setup.credentials);
    const found = await callApi('Kit', `${BASE}/subscribers?email_address=${encodeURIComponent(person.email)}`, jsonRequest('GET', auth));
    if (!found.ok) throw refusal('Kit', found);
    const existing = ((found.body as { subscribers?: { state?: string }[] }).subscribers ?? [])[0];
    const isAlreadyThere = existing != null;
    // Someone who unsubscribed (or bounced) is left alone entirely: joining a form could sign them up again.
    const hasLeft = isAlreadyThere && existing.state != null && existing.state !== 'active';
    if (hasLeft) {
      return { status: 'alreadyThere' };
    }

    if (!isAlreadyThere) {
      const values = mappedValues(setup, person);
      const fields: Record<string, string> = {};
      for (const [fieldId, value] of Object.entries(values)) {
        if (fieldId.startsWith(CUSTOM_FIELD_PREFIX)) fields[fieldId.slice(CUSTOM_FIELD_PREFIX.length)] = value;
      }
      const subscriber = { email_address: person.email, first_name: values[FIRST_NAME_FIELD] ?? null, fields };
      const made = await callApi('Kit', `${BASE}/subscribers`, jsonRequest('POST', auth, subscriber));
      if (!made.ok) throw refusal('Kit', made);
    }

    // The form or tag: Kit adds only someone it already has, which by now everyone is. Being on it already is fine.
    const path = targetPath(setup.targetId);
    if (path) {
      const joined = await callApi('Kit', BASE + path, jsonRequest('POST', auth, { email_address: person.email }));
      if (!joined.ok) throw refusal('Kit', joined);
    }
    return isAlreadyThere ? { status: 'alreadyThere' } : { status: 'added' };
  }
};
