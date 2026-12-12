// How each destination looks in the picker and on its card: a tile in the tool's own color, with its logo where the
// open Simple Icons set has one (CC0, simple-icons on npm), else its initials. The names are the tools' own,
// used only to say which tool a destination is for.
import {
  siAirtable,
  siBrevo,
  siDiscord,
  siGooglechat,
  siGooglesheets,
  siHubspot,
  siKit,
  siMailchimp,
  siMake,
  siN8n,
  siZapier
} from 'simple-icons';
import type { ChatPlatform, DestinationSetup, ServiceId, WebAddressPreset } from '../shared/types';

export interface Brand {
  /** The tile's color, "#RRGGBB". */
  color: string;
  /** The logo's path (24×24 viewBox), drawn in the color that reads on the tile. */
  path?: string;
  /** Initials, when there is no logo. */
  letters?: string;
  /** A whole picture of our own instead of a tile (images/…). */
  picture?: string;
}

const fromIcon = (icon: { hex: string; path: string }): Brand => ({ color: `#${icon.hex}`, path: icon.path });

export const SERVICE_BRANDS: Record<ServiceId, Brand> = {
  mailchimp: fromIcon(siMailchimp),
  mailerlite: { color: '#09C269', letters: 'ML' },
  brevo: fromIcon(siBrevo),
  kit: fromIcon(siKit),
  activecampaign: { color: '#004CFF', letters: 'AC' },
  getresponse: { color: '#00BAFF', letters: 'GR' },
  hubspot: fromIcon(siHubspot),
  highlevel: { color: '#188BF6', letters: 'HL' },
  airtable: fromIcon(siAirtable)
};

export const CHAT_BRANDS: Record<ChatPlatform, Brand> = {
  slack: { color: '#4A154B', letters: 'S' },
  discord: fromIcon(siDiscord),
  googleChat: fromIcon(siGooglechat),
  teams: { color: '#5B5FC7', letters: 'T' }
};

export const PRESET_BRANDS: Record<WebAddressPreset, Brand> = {
  zapier: fromIcon(siZapier),
  make: fromIcon(siMake),
  n8n: fromIcon(siN8n),
  pabbly: { color: '#20B276', letters: 'P' },
  other: { color: '#5B3BE0', picture: 'images/web-address.svg' }
};

export const SHEETS_BRAND: Brand = fromIcon(siGooglesheets);
export const SUGGEST_BRAND: Brand = { color: '#5B3BE0', picture: 'images/suggest.svg' };

export function brandOf(setup: DestinationSetup): Brand {
  switch (setup.kind) {
    case 'googleSheet':
      return SHEETS_BRAND;
    case 'service':
      return SERVICE_BRANDS[setup.service];
    case 'chat':
      return CHAT_BRANDS[setup.platform];
    case 'webAddress':
      return PRESET_BRANDS[setup.preset ?? 'other'];
  }
}

/** Black or white, whichever reads on the color (Mailchimp's yellow takes black; HubSpot's orange takes white). */
export function inkOn(color: string): string {
  const red = parseInt(color.slice(1, 3), 16);
  const green = parseInt(color.slice(3, 5), 16);
  const blue = parseInt(color.slice(5, 7), 16);
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
  return brightness > 165 ? '#14101f' : '#ffffff';
}
