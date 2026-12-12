// Mailchimp: adds the person to one audience. Someone already in it (subscribed, unsubscribed or archived) is left
// exactly as they are: Mailchimp answers "Member Exists" and nothing is written.
import type { ServiceSetup } from '../../shared/types';
import type { PersonToSave } from '../destination';
import { callApi, jsonRequest, mappedValues, refusal, ServiceProblem, tagList, type Service } from './service';

/** The data center a key belongs to: the part after its dash ("…-us21" → "us21"). */
export function mailchimpDataCenter(apiKey: string): string | null {
  const dataCenter = apiKey.trim().split('-')[1] ?? '';
  return /^[a-z]+\d+$/.test(dataCenter) ? dataCenter : null;
}

function base(credentials: Record<string, string>): string {
  return `https://${mailchimpDataCenter(credentials['apiKey'] ?? '')}.api.mailchimp.com/3.0`;
}

function headers(credentials: Record<string, string>): Record<string, string> {
  // Mailchimp takes the key as the password of HTTP basic auth, with any user name.
  return { Authorization: `Basic ${btoa(`fbgroupintake:${(credentials['apiKey'] ?? '').trim()}`)}` };
}

export const mailchimp: Service = {
  id: 'mailchimp',
  name: 'Mailchimp',
  category: 'email',
  keyHelp: {
    steps: ['In Mailchimp, open your profile → Extras → API keys.', 'Press "Create A Key", name it "FB Group Intake", and copy it.'],
    url: 'https://us1.admin.mailchimp.com/account/api/'
  },
  credentialFields: [{ key: 'apiKey', label: 'API key', placeholder: 'abc123…-us21', isSecret: true }],
  targetLabel: 'Audience',
  needsTarget: true,
  fieldsDependOnTarget: true,
  emailIsAField: false,
  hasTags: true,
  hasDoubleOptIn: true,

  sites: () => ['https://*.api.mailchimp.com/*'],

  credentialProblem(credentials) {
    const apiKey = credentials['apiKey']?.trim() ?? '';
    if (apiKey.length === 0) return 'Paste your Mailchimp API key.';
    if (!mailchimpDataCenter(apiKey)) return 'That is not a Mailchimp API key: it ends with a dash and a code such as -us21.';
    return null;
  },

  async listTargets(credentials) {
    const answer = await callApi('Mailchimp', `${base(credentials)}/lists?count=1000&fields=lists.id,lists.name`, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('Mailchimp', answer);
    const lists = (answer.body as { lists?: { id: string; name: string }[] }).lists ?? [];
    return lists.map(list => ({ id: list.id, name: list.name }));
  },

  async listFields(credentials, targetId) {
    const path = `/lists/${encodeURIComponent(targetId)}/merge-fields?count=1000&fields=merge_fields.tag,merge_fields.name`;
    const answer = await callApi('Mailchimp', base(credentials) + path, jsonRequest('GET', headers(credentials)));
    if (!answer.ok) throw refusal('Mailchimp', answer);
    const fields = (answer.body as { merge_fields?: { tag: string; name: string }[] }).merge_fields ?? [];
    return fields.map(field => ({ id: field.tag, name: field.name }));
  },

  async addPerson(setup: ServiceSetup, person: PersonToSave) {
    if (!setup.targetId) throw new ServiceProblem('Choose the audience people join.');
    const member = {
      email_address: person.email,
      status: setup.doubleOptIn ? 'pending' : 'subscribed',
      merge_fields: mappedValues(setup, person),
      tags: tagList(setup.tags)
    };
    const answer = await callApi('Mailchimp', `${base(setup.credentials)}/lists/${encodeURIComponent(setup.targetId)}/members`, jsonRequest('POST', headers(setup.credentials), member));
    if (answer.ok) return { status: 'added' };

    const title = (answer.body as { title?: string } | null)?.title ?? '';
    if (answer.status === 400 && title === 'Member Exists') return { status: 'alreadyThere' };
    throw refusal('Mailchimp', answer);
  }
};
