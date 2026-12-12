// Every tool reached with the owner's own API key, in the order the picker shows them.
import type { ServiceId } from '../../shared/types';
import { activecampaign } from './activecampaign';
import { airtable } from './airtable';
import { brevo } from './brevo';
import { getresponse } from './getresponse';
import { highlevel } from './highlevel';
import { hubspot } from './hubspot';
import { kit } from './kit';
import { mailchimp } from './mailchimp';
import { mailerlite } from './mailerlite';
import type { Service } from './service';

export const SERVICES: Record<ServiceId, Service> = {
  mailchimp,
  mailerlite,
  brevo,
  kit,
  activecampaign,
  getresponse,
  hubspot,
  highlevel,
  airtable
};

export function serviceFor(id: ServiceId): Service {
  return SERVICES[id];
}
