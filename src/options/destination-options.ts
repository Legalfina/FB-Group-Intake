// Everything the "Add a destination" picker offers, grouped as people look for them. Pure data, pinned by
// test/options/destination-options.test.ts (every option makes a setup of its own kind, every service is offered).
import { SERVICES } from '../destinations/services';
import type { ChatPlatform, DestinationSetup, ServiceId, WebAddressPreset } from '../shared/types';
import { CHAT_BRANDS, PRESET_BRANDS, SERVICE_BRANDS, SHEETS_BRAND, type Brand } from './brands';
import { newId } from './use-settings';

export type OptionGroup = 'Spreadsheets' | 'Email marketing' | 'CRMs' | 'Automation' | 'Team chat';

export const OPTION_GROUPS: OptionGroup[] = ['Spreadsheets', 'Email marketing', 'CRMs', 'Automation', 'Team chat'];

export interface DestinationOption {
  key: string;
  name: string;
  lead: string;
  group: OptionGroup;
  brand: Brand;
  /** No key needed: shown as a small "No key" note. */
  needsNoKey: boolean;
  make(): DestinationSetup;
}

function newService(service: ServiceId): DestinationSetup {
  const hasTags = SERVICES[service].hasTags;
  return {
    kind: 'service',
    id: newId(service),
    isOn: true,
    service,
    credentials: {},
    targetId: '',
    targetName: '',
    fieldMap: {},
    // A tag that says where people came from, for tools that have tags. The owner can change it.
    tags: hasTags ? 'Facebook group' : '',
    doubleOptIn: false
  };
}

function newChat(platform: ChatPlatform): DestinationSetup {
  return { kind: 'chat', id: newId(platform), isOn: true, platform, webhookUrl: '', includesAnswers: true };
}

function newWebAddress(preset: WebAddressPreset, label: string): DestinationSetup {
  return { kind: 'webAddress', id: newId('web'), isOn: true, preset, label, address: '', method: 'POST', format: 'json', headers: '' };
}

const SERVICE_LEADS: Record<ServiceId, string> = {
  mailchimp: 'Add each person to an audience.',
  mailerlite: 'Add each person to a group.',
  brevo: 'Add each person to a list.',
  kit: 'Add each person to a form or tag.',
  activecampaign: 'Add each person to a list.',
  getresponse: 'Add each person to a list.',
  hubspot: 'Add each person as a contact.',
  highlevel: 'Add each person as a tagged contact.',
  airtable: 'A new record per person, in any table.'
};

const SERVICE_GROUPS: Record<string, OptionGroup> = { spreadsheet: 'Spreadsheets', email: 'Email marketing', crm: 'CRMs' };

export const DESTINATION_OPTIONS: DestinationOption[] = [
  {
    key: 'googleSheet',
    name: 'Google Sheets',
    lead: 'A new row per person, in any sheet you have.',
    group: 'Spreadsheets',
    brand: SHEETS_BRAND,
    needsNoKey: true,
    make: () => ({ kind: 'googleSheet', id: newId('sheet'), isOn: true, method: 'appsScript', sheetAddress: '', scriptAddress: '', tabName: '' })
  },
  ...Object.values(SERVICES).map(service => ({
    key: `service:${service.id}`,
    name: service.name,
    lead: SERVICE_LEADS[service.id],
    group: SERVICE_GROUPS[service.category] ?? 'Email marketing',
    brand: SERVICE_BRANDS[service.id],
    needsNoKey: false,
    make: () => newService(service.id)
  })),
  { key: 'web:zapier', name: 'Zapier', lead: 'Start a Zap for each person.', group: 'Automation', brand: PRESET_BRANDS.zapier, needsNoKey: true, make: () => newWebAddress('zapier', 'Zapier') },
  { key: 'web:make', name: 'Make', lead: 'Start a scenario for each person.', group: 'Automation', brand: PRESET_BRANDS.make, needsNoKey: true, make: () => newWebAddress('make', 'Make') },
  { key: 'web:taskplumber', name: 'Task Plumber', lead: 'Start a scenario for each person.', group: 'Automation', brand: PRESET_BRANDS.taskplumber, needsNoKey: true, make: () => newWebAddress('taskplumber', 'Task Plumber') },
  { key: 'web:n8n', name: 'n8n', lead: 'Start a workflow for each person.', group: 'Automation', brand: PRESET_BRANDS.n8n, needsNoKey: true, make: () => newWebAddress('n8n', 'n8n') },
  { key: 'web:pabbly', name: 'Pabbly Connect', lead: 'Start a workflow for each person.', group: 'Automation', brand: PRESET_BRANDS.pabbly, needsNoKey: true, make: () => newWebAddress('pabbly', 'Pabbly Connect') },
  { key: 'web:other', name: 'Any web address', lead: 'Your own server or any webhook.', group: 'Automation', brand: PRESET_BRANDS.other, needsNoKey: true, make: () => newWebAddress('other', '') },
  { key: 'chat:slack', name: 'Slack', lead: 'A message for each new member.', group: 'Team chat', brand: CHAT_BRANDS.slack, needsNoKey: true, make: () => newChat('slack') },
  { key: 'chat:discord', name: 'Discord', lead: 'A message for each new member.', group: 'Team chat', brand: CHAT_BRANDS.discord, needsNoKey: true, make: () => newChat('discord') },
  { key: 'chat:googleChat', name: 'Google Chat', lead: 'A message for each new member.', group: 'Team chat', brand: CHAT_BRANDS.googleChat, needsNoKey: true, make: () => newChat('googleChat') },
  { key: 'chat:teams', name: 'Microsoft Teams', lead: 'A message for each new member.', group: 'Team chat', brand: CHAT_BRANDS.teams, needsNoKey: true, make: () => newChat('teams') }
];

/** The options whose name or lead holds the search words (all of them for an empty search). */
export function optionsMatching(search: string): DestinationOption[] {
  const words = search.trim().toLowerCase();
  if (words.length === 0) return DESTINATION_OPTIONS;
  return DESTINATION_OPTIONS.filter(option => `${option.name} ${option.lead} ${option.group}`.toLowerCase().includes(words));
}
