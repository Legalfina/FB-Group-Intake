// How each destination looks in the picker and on its card: the tool's logo on a tile of its own color. Most logos come
// from the open Simple Icons set (CC0, simple-icons on npm). Where Simple Icons has none (Slack, Microsoft Teams and
// smaller tools), or its one-color logo doesn't read as the tool (Google Chat's plain bubble), the tool's own logo,
// taken from its website, is a square picture in images/logos/. The names and logos are the tools' own, used only to
// say which tool a destination is for.
import {
  siAirtable,
  siBrevo,
  siDiscord,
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
  /** The tool's own logo, a square picture with its background (images/logos/…): the page rounds its corners. */
  logo?: string;
  /** A whole picture of our own instead of a tile (images/…). */
  picture?: string;
}

const fromIcon = (icon: { hex: string; path: string }): Brand => ({ color: `#${icon.hex}`, path: icon.path });

/** A logo picture of our own: `color` is the picture's own background, so the tile looks right while it loads. */
const fromLogo = (file: string, color: string): Brand => ({ color, logo: `images/logos/${file}` });

/** The tile color of a logo that sits on white, as most multi-colored logos do. */
const WHITE = '#FFFFFF';

export const SERVICE_BRANDS: Record<ServiceId, Brand> = {
  mailchimp: fromIcon(siMailchimp),
  mailerlite: fromLogo('mailerlite.svg', WHITE),
  brevo: fromIcon(siBrevo),
  kit: fromIcon(siKit),
  activecampaign: fromLogo('activecampaign.svg', '#004CFF'),
  getresponse: fromLogo('getresponse.svg', WHITE),
  hubspot: fromIcon(siHubspot),
  highlevel: fromLogo('highlevel.svg', '#08223D'),
  airtable: fromIcon(siAirtable)
};

export const CHAT_BRANDS: Record<ChatPlatform, Brand> = {
  slack: fromLogo('slack.svg', WHITE),
  discord: fromIcon(siDiscord),
  googleChat: fromLogo('google-chat.svg', WHITE),
  teams: fromLogo('microsoft-teams.svg', WHITE)
};

export const PRESET_BRANDS: Record<WebAddressPreset, Brand> = {
  zapier: fromIcon(siZapier),
  make: fromIcon(siMake),
  taskplumber: fromLogo('task-plumber.svg', '#6D28D9'),
  n8n: fromIcon(siN8n),
  pabbly: fromLogo('pabbly-connect.svg', WHITE),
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
