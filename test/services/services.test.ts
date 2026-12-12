// Every tool reached with the owner's own API key: a new person is added with their mapped values; someone the tool
// already has is NEVER updated or added twice (at most added to the chosen list, form, group or tags); a refusal
// comes back in the tool's own words.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PersonToSave } from '../../src/destinations/destination';
import { serviceDestination } from '../../src/destinations/service-destination';
import { activeCampaignBase } from '../../src/destinations/services/activecampaign';
import { formulaField, formulaText } from '../../src/destinations/services/airtable';
import { mailchimpDataCenter } from '../../src/destinations/services/mailchimp';
import { FIRST_NAME_SOURCE, LAST_NAME_SOURCE, mappedValues, suggestedFieldMap, tagList } from '../../src/destinations/services/service';
import { defaultSettings } from '../../src/shared/storage';
import type { ServiceId, ServiceSetup } from '../../src/shared/types';
import { fakeApi, writes } from './fake-api';

const person: PersonToSave = {
  row: [
    { columnId: 'name', name: 'Name', value: 'Jordan Sample', sourceKind: 'name' },
    { columnId: 'email', name: 'Email', value: 'jordan@example.com', sourceKind: 'email' },
    { columnId: 'case', name: 'Case type', value: 'Child custody', sourceKind: 'answer' },
    { columnId: 'city', name: 'City', value: '', sourceKind: 'answer' }
  ],
  email: 'jordan@example.com',
  name: 'Jordan Sample',
  groupName: 'Sample Group',
  duplicateCheckColumnName: 'Email'
};

function setupFor(service: ServiceId, changes: Partial<ServiceSetup> = {}): ServiceSetup {
  return {
    kind: 'service', id: 's', isOn: true, service, credentials: {}, targetId: '', targetName: '', fieldMap: {}, tags: '', doubleOptIn: false,
    ...changes
  };
}

const save = (setup: ServiceSetup) => serviceDestination.save(setup, person, defaultSettings());

afterEach(() => vi.unstubAllGlobals());

describe('what every tool shares', () => {
  it('sends only mapped values that hold something, the name split in two', () => {
    const setup = setupFor('hubspot', { fieldMap: { [FIRST_NAME_SOURCE]: 'firstname', [LAST_NAME_SOURCE]: 'lastname', case: 'case_type', city: 'city', name: '' } });
    expect(mappedValues(setup, person)).toEqual({ firstname: 'Jordan', lastname: 'Sample', case_type: 'Child custody' });
  });

  it("matches columns to the tool's fields by name and usual other names, each field once, keeping the owner's choices", () => {
    const sources = [
      { id: FIRST_NAME_SOURCE, name: 'First name' },
      { id: LAST_NAME_SOURCE, name: 'Last name' },
      { id: 'case', name: 'Case type' },
      { id: 'city', name: 'City' }
    ];
    const fields = [
      { id: 'FNAME', name: 'First Name' },
      { id: 'LNAME', name: 'Last Name' },
      { id: 'CASE', name: 'case-type' },
      { id: 'TOWN', name: 'Town' }
    ];
    expect(suggestedFieldMap(sources, fields, { city: '' })).toEqual({ [FIRST_NAME_SOURCE]: 'FNAME', [LAST_NAME_SOURCE]: 'LNAME', case: 'CASE', city: '' });
    // A tool's own preference comes first (MailerLite keeps first names in its "name" field).
    expect(suggestedFieldMap(sources.slice(0, 1), [{ id: 'name', name: 'Name' }], {}, { [FIRST_NAME_SOURCE]: 'name' })).toEqual({ [FIRST_NAME_SOURCE]: 'name' });
  });

  it('reads tags as a clean list', () => {
    expect(tagList(' Facebook group, leads ,, leads ')).toEqual(['Facebook group', 'leads']);
  });

  it('says what is missing before calling anyone', () => {
    expect(serviceDestination.whatIsMissing(setupFor('mailchimp'))).toContain('API key');
    expect(serviceDestination.whatIsMissing(setupFor('mailchimp', { credentials: { apiKey: 'abc' } }))).toContain('-us21');
    expect(serviceDestination.whatIsMissing(setupFor('mailchimp', { credentials: { apiKey: 'abc-us21' } }))).toContain('audience');
    expect(serviceDestination.whatIsMissing(setupFor('mailchimp', { credentials: { apiKey: 'abc-us21' }, targetId: 'L1' }))).toBeNull();
  });

  it('turns a tool that cannot be reached into words, never an exception', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const outcome = await save(setupFor('hubspot', { credentials: { accessToken: 't' } }));
    expect(outcome).toMatchObject({ status: 'failed', message: expect.stringContaining('Could not reach HubSpot') });
  });
});

describe('Mailchimp', () => {
  const setup = setupFor('mailchimp', { credentials: { apiKey: 'abc123-us21' }, targetId: 'L1', fieldMap: { [FIRST_NAME_SOURCE]: 'FNAME', case: 'CASE' }, tags: 'Facebook group' });

  it("adds a new member to the audience, in the key's data center", async () => {
    const calls = fakeApi({ 'POST /lists/L1/members': [200, { id: 'x' }] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(calls[0]!.url).toBe('https://us21.api.mailchimp.com/3.0/lists/L1/members');
    expect(calls[0]!.body).toEqual({ email_address: 'jordan@example.com', status: 'subscribed', merge_fields: { FNAME: 'Jordan', CASE: 'Child custody' }, tags: ['Facebook group'] });
  });

  it('leaves someone already in the audience exactly as they are', async () => {
    fakeApi({ 'POST /lists/L1/members': [400, { title: 'Member Exists', detail: 'jordan@example.com is already a list member.' }] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
  });

  it('asks for confirmation first when double opt-in is on', async () => {
    const calls = fakeApi({ 'POST /lists/L1/members': [200, {}] });
    await save({ ...setup, doubleOptIn: true });
    expect(calls[0]!.body).toMatchObject({ status: 'pending' });
  });

  it("shows Mailchimp's own words when it refuses", async () => {
    fakeApi({ 'POST /lists/L1/members': [400, { title: 'Invalid Resource', detail: 'Your merge fields were invalid.' }] });
    expect(await save(setup)).toEqual({ status: 'failed', message: 'Your merge fields were invalid.' });
  });

  it('reads the data center from the key', () => {
    expect(mailchimpDataCenter('0123abc-us21')).toBe('us21');
    expect(mailchimpDataCenter('0123abc')).toBeNull();
  });
});

describe('MailerLite', () => {
  const setup = setupFor('mailerlite', { credentials: { apiKey: 't' }, targetId: 'G1', fieldMap: { [FIRST_NAME_SOURCE]: 'name' } });

  it('adds someone new, in the group', async () => {
    const calls = fakeApi({ 'GET /subscribers/': [404, { message: 'Not found' }], 'POST /subscribers': [201, { data: { id: '9' } }] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(writes(calls)[0]!.body).toEqual({ email: 'jordan@example.com', fields: { name: 'Jordan' }, groups: ['G1'] });
  });

  it('never updates someone it has: they are only added to the group', async () => {
    const calls = fakeApi({ 'GET /subscribers/': [200, { data: { id: '9' } }], 'POST /subscribers/9/groups/G1': [200, {}] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
    expect(writes(calls).map(call => call.url)).toEqual(['https://connect.mailerlite.com/api/subscribers/9/groups/G1']);
  });
});

describe('Brevo', () => {
  const setup = setupFor('brevo', { credentials: { apiKey: 'xkeysib' }, targetId: '7', fieldMap: { [FIRST_NAME_SOURCE]: 'FIRSTNAME' } });

  it('adds a new contact to the list, never updating an existing one', async () => {
    const calls = fakeApi({ 'POST /contacts': [201, { id: 1 }] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(calls[0]!.headers['api-key']).toBe('xkeysib');
    expect(calls[0]!.body).toEqual({ email: 'jordan@example.com', attributes: { FIRSTNAME: 'Jordan' }, listIds: [7], updateEnabled: false });
  });

  it('only adds an existing contact to the list', async () => {
    const calls = fakeApi({
      'POST /contacts/lists/7/contacts/add': [201, { contacts: { success: ['jordan@example.com'] } }],
      'POST /contacts': [400, { code: 'duplicate_parameter', message: 'Contact already exist' }]
    });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
    expect(calls[1]!.body).toEqual({ emails: ['jordan@example.com'] });
  });
});

describe('Kit', () => {
  const setup = setupFor('kit', { credentials: { apiKey: 'kit_x' }, targetId: 'tag:45', fieldMap: { [FIRST_NAME_SOURCE]: 'first_name', case: 'field:case_type' } });

  it('adds someone new with their first name and custom fields, then tags them', async () => {
    const calls = fakeApi({ 'GET /subscribers?email_address=': [200, { subscribers: [] }], 'POST /subscribers': [201, {}], 'POST /tags/45/subscribers': [201, {}] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(writes(calls)[0]!.body).toEqual({ email_address: 'jordan@example.com', first_name: 'Jordan', fields: { case_type: 'Child custody' } });
    expect(writes(calls)[1]!.body).toEqual({ email_address: 'jordan@example.com' });
  });

  it('never re-creates someone it has: they are only tagged', async () => {
    const calls = fakeApi({ 'GET /subscribers?email_address=': [200, { subscribers: [{ id: 1, state: 'active' }] }], 'POST /tags/45/subscribers': [200, {}] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
    expect(writes(calls).map(call => call.url)).toEqual(['https://api.kit.com/v4/tags/45/subscribers']);
  });

  it('leaves someone who unsubscribed entirely alone, so a form cannot sign them up again', async () => {
    const calls = fakeApi({ 'GET /subscribers?email_address=': [200, { subscribers: [{ id: 1, state: 'cancelled' }] }] });
    expect(await save({ ...setup, targetId: 'form:12' })).toEqual({ status: 'alreadyThere' });
    expect(writes(calls)).toEqual([]);
  });
});

describe('ActiveCampaign', () => {
  const credentials = { accountUrl: 'https://acme.api-us1.com/', apiKey: 'k' };
  const setup = setupFor('activecampaign', { credentials, targetId: '3', fieldMap: { [FIRST_NAME_SOURCE]: 'firstName', case: 'field:12' } });

  it('creates a new contact with its custom field, then adds it to the list', async () => {
    const calls = fakeApi({
      'GET /contacts?email=': [200, { contacts: [] }],
      'POST /api/3/contacts': [201, { contact: { id: '55' } }],
      'POST /api/3/contactLists': [201, {}]
    });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(calls[0]!.headers['Api-Token']).toBe('k');
    expect(writes(calls)[0]!.body).toEqual({ contact: { email: 'jordan@example.com', firstName: 'Jordan', fieldValues: [{ field: '12', value: 'Child custody' }] } });
    expect(writes(calls)[1]!.body).toEqual({ contactList: { list: '3', contact: '55', status: 1 } });
  });

  it('does not touch an existing contact who was ever on the list (they may have unsubscribed from it)', async () => {
    const calls = fakeApi({
      'GET /contacts?email=': [200, { contacts: [{ id: '55' }] }],
      'GET /contacts/55/contactLists': [200, { contactLists: [{ list: '3', status: '2' }] }]
    });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
    expect(writes(calls)).toEqual([]);
  });

  it('reads the API URL ActiveCampaign shows', () => {
    expect(activeCampaignBase('https://acme.api-us1.com/')).toBe('https://acme.api-us1.com/api/3');
    expect(activeCampaignBase('https://evil.example.com')).toBeNull();
  });
});

describe('GetResponse', () => {
  const setup = setupFor('getresponse', { credentials: { apiKey: 'k' }, targetId: 'C1', fieldMap: { name: 'name', case: 'field:F9' } });

  it('adds a new contact to the list with its custom field', async () => {
    const calls = fakeApi({ 'POST /contacts': [202, null] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(calls[0]!.headers['X-Auth-Token']).toBe('api-key k');
    expect(calls[0]!.body).toEqual({ email: 'jordan@example.com', name: 'Jordan Sample', campaign: { campaignId: 'C1' }, customFieldValues: [{ customFieldId: 'F9', value: ['Child custody'] }] });
  });

  it('leaves someone already on the list as they are', async () => {
    fakeApi({ 'POST /contacts': [409, { message: 'Contact already added' }] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
  });
});

describe('HubSpot', () => {
  const setup = setupFor('hubspot', { credentials: { accessToken: 'pat' }, fieldMap: { [FIRST_NAME_SOURCE]: 'firstname' } });

  it('adds a new contact', async () => {
    const calls = fakeApi({ 'POST /objects/contacts': [201, { id: '1' }] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(calls[0]!.body).toEqual({ properties: { firstname: 'Jordan', email: 'jordan@example.com' } });
  });

  it('leaves an existing contact as it is', async () => {
    fakeApi({ 'POST /objects/contacts': [409, { message: 'Contact already exists. Existing ID: 1' }] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
  });

  it('says the key was refused, in words', async () => {
    fakeApi({ 'POST /objects/contacts': [401, { message: 'Authentication credentials not found.' }] });
    const outcome = await save(setup);
    expect(outcome).toMatchObject({ status: 'failed', message: expect.stringContaining('did not accept the key') });
  });
});

describe('HighLevel', () => {
  const setup = setupFor('highlevel', {
    credentials: { token: 'pit', locationId: 'LOC' },
    fieldMap: { [FIRST_NAME_SOURCE]: 'firstName', case: 'field:CF1' },
    tags: 'Facebook group'
  });

  it('adds a new contact to the sub-account, tagged, with the API version header', async () => {
    const calls = fakeApi({ 'GET /contacts/search/duplicate': [200, { contact: null }], 'POST /contacts/': [201, { contact: { id: 'n' } }] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(calls[0]!.headers['Version']).toBe('2021-07-28');
    expect(writes(calls)[0]!.body).toEqual({
      locationId: 'LOC', email: 'jordan@example.com', tags: ['Facebook group'], source: 'FB Group Intake', firstName: 'Jordan',
      customFields: [{ id: 'CF1', field_value: 'Child custody' }]
    });
  });

  it('never changes an existing contact: it only gets the tags', async () => {
    const calls = fakeApi({ 'GET /contacts/search/duplicate': [200, { contact: { id: 'old' } }], 'POST /contacts/old/tags': [201, {}] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
    expect(writes(calls).map(call => call.url)).toEqual(['https://services.leadconnectorhq.com/contacts/old/tags']);
  });
});

describe('Airtable', () => {
  const setup = setupFor('airtable', { credentials: { token: 'pat' }, targetId: 'appB/tblT', fieldMap: { email: 'Email', [FIRST_NAME_SOURCE]: 'First name', case: 'Case' } });

  it('looks the email up first and creates a record for someone new', async () => {
    const calls = fakeApi({ 'GET /appB/tblT?maxRecords=1': [200, { records: [] }], 'POST /appB/tblT': [200, { records: [{ id: 'r' }] }] });
    expect(await save(setup)).toEqual({ status: 'added' });
    expect(decodeURIComponent(calls[0]!.url)).toContain('filterByFormula=LOWER(TRIM({Email}&""))="jordan@example.com"');
    expect(writes(calls)[0]!.body).toEqual({ records: [{ fields: { 'Email': 'jordan@example.com', 'First name': 'Jordan', 'Case': 'Child custody' } }], typecast: true });
  });

  it('leaves a record that is already there exactly as it is', async () => {
    const calls = fakeApi({ 'GET /appB/tblT?maxRecords=1': [200, { records: [{ id: 'r' }] }] });
    expect(await save(setup)).toEqual({ status: 'alreadyThere' });
    expect(writes(calls)).toEqual([]);
  });

  it('writes formula text and field names safely, whatever people typed', () => {
    expect(formulaText(String.raw`say "hi" \ bye`)).toBe(String.raw`"say \"hi\" \\ bye"`);
    expect(formulaField('Odd } name')).toBe(String.raw`{Odd \} name}`);
  });
});

describe('a Test', () => {
  it('connects and reads the fields, and adds nobody', async () => {
    const calls = fakeApi({ 'GET /lists?count': [200, { lists: [{ id: 'L1', name: 'Members' }] }], 'GET /lists/L1/merge-fields': [200, { merge_fields: [] }] });
    const result = await serviceDestination.test(setupFor('mailchimp', { credentials: { apiKey: 'k-us21' }, targetId: 'L1', targetName: 'Members' }), defaultSettings(), person);
    expect(result).toMatchObject({ works: true, message: expect.stringContaining('Nobody was added') });
    expect(writes(calls)).toEqual([]);
  });

  it('notices a chosen list that is gone', async () => {
    fakeApi({ 'GET /lists?count': [200, { lists: [] }] });
    const result = await serviceDestination.test(setupFor('mailchimp', { credentials: { apiKey: 'k-us21' }, targetId: 'L1', targetName: 'Members' }), defaultSettings(), person);
    expect(result).toMatchObject({ works: false, message: expect.stringContaining('is gone') });
  });
});
