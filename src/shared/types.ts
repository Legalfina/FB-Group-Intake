// The words this project uses, in one place.
//
//   member request  one person asking to join a Facebook group, as read from the page
//   column          one named value we save for a person ("Email", "Case type")
//   row             a person's values for every column, in order: what a destination receives
//   destination     somewhere a row is saved (a Google Sheet, an email tool, a chat, a web address)
//   group setup     everything the owner chose for one Facebook group

/** One question the group asks people who want to join, with what this person answered. */
export interface QuestionAnswer {
  question: string;
  /** Empty when the person skipped the question. */
  answer: string;
}

/** One person asking to join, exactly as the member requests page shows them. */
export interface MemberRequest {
  /** The person's name as Facebook shows it. */
  name: string;
  /** Facebook's numeric id for the person, when their profile link carries one. */
  userId: string;
  /** A full link to the person's profile inside the group. */
  profileUrl: string;
  /** The answers they gave, in the order the page lists them. */
  answers: QuestionAnswer[];
  /** The other short facts on their card ("Lives in Fresno, California", "12 groups"). */
  details: string[];
  /** When they asked, in Facebook's own words ("3 weeks ago"). */
  requestedAgo: string;
}

/** Where a column's value comes from. */
export type ColumnSource =
  | { kind: 'name' }
  | { kind: 'firstName' }
  | { kind: 'lastName' }
  /** The first email address found in the answers, or in one chosen question's answer. */
  | { kind: 'email'; question?: string }
  | { kind: 'answer'; question: string }
  | { kind: 'profileUrl' }
  | { kind: 'userId' }
  | { kind: 'details' }
  | { kind: 'requestedAgo' }
  | { kind: 'groupName' }
  /** The date and time the person was saved. */
  | { kind: 'savedAt' }
  /** The same text for everyone ("Facebook group"), handy as a tag. */
  | { kind: 'fixedText'; text: string };

export interface Column {
  /** Never changes once made, so rules and the duplicate check keep pointing at the right column when it is renamed. */
  id: string;
  /** The heading a destination sees ("Email"). */
  name: string;
  source: ColumnSource;
  /** A column that is switched off is not saved anywhere. */
  isSaved: boolean;
}

/** A person's values, column by column, in the group's column order. */
export interface RowValue {
  columnId: string;
  name: string;
  value: string;
  /** What kind of value this is, so a destination with its own name or email field can tell which one it is. */
  sourceKind: ColumnSource['kind'];
}

export type Row = RowValue[];

// ---- Destinations -------------------------------------------------------------------------------------------------

/** The last time the owner pressed Test on a destination, and what came of it. Shown on the options page. */
export interface TestRecord {
  works: boolean;
  /** What the test said ("Connected to Mailchimp (Members)", or what went wrong). */
  message: string;
  testedAt: string;
  /**
   * A short fingerprint of the setup's connection details when it was tested (src/options/destination-health.ts).
   * A test of an old key or address says nothing about a new one, so a different fingerprint means "not tested".
   */
  connection: string;
}

/** What every destination has, whatever its kind. */
interface DestinationBasics {
  id: string;
  /** A destination that is off is skipped when saving. */
  isOn: boolean;
  lastTest?: TestRecord;
}

/**
 * The two ways to write to a Google Sheet:
 *   appsScript  a small script the owner pastes into their own sheet (any sheet they already have);
 *   signIn      Sign in with Google: the extension makes a new sheet and writes to it with the owner's own token.
 */
export type GoogleSheetMethod = 'appsScript' | 'signIn';

export interface GoogleSheetSetup extends DestinationBasics {
  kind: 'googleSheet';
  method: GoogleSheetMethod;
  /** signIn: the address of the sheet the extension made. */
  sheetAddress: string;
  /** appsScript: the address of the web app the owner deployed from their sheet. */
  scriptAddress: string;
  /** The tab inside the spreadsheet. Empty means the first one. */
  tabName: string;
}

export type WebAddressFormat = 'json' | 'form' | 'addressOnly';

/** Any web address: a form handler, a CRM or email tool's webhook, Zapier, Make, your own server. */
/** Automation tools whose "catch a webhook" step a web address destination is set up for, with their own steps. */
export type WebAddressPreset = 'zapier' | 'make' | 'taskplumber' | 'n8n' | 'pabbly' | 'other';

export interface WebAddressSetup extends DestinationBasics {
  kind: 'webAddress';
  /** Which tool the address comes from, for the setup steps shown. Missing on setups made before 1.3 = 'other'. */
  preset?: WebAddressPreset;
  /** Shown in lists and messages ("Zapier", "Our CRM"). */
  label: string;
  /** May hold {{Column name}} placeholders, each replaced by that column's value (URL-encoded). */
  address: string;
  method: 'POST' | 'GET';
  /** How a POST carries the row. `addressOnly` sends no body: everything is in the address. */
  format: WebAddressFormat;
  /** Extra request headers, one "Name: value" per line (an API key, for example). */
  headers: string;
}

/** The email marketing tools, CRMs and databases reached with the owner's own API key (src/destinations/services/). */
export type ServiceId = 'mailchimp' | 'mailerlite' | 'brevo' | 'kit' | 'activecampaign' | 'getresponse' | 'hubspot' | 'highlevel' | 'airtable';

/**
 * A tool reached with the owner's own API key. Nothing here is ours: the key is made in the owner's account, kept
 * in this browser only, and sent only to that tool.
 */
export interface ServiceSetup extends DestinationBasics {
  kind: 'service';
  service: ServiceId;
  /** What the tool asks for to connect, by the tool's own field keys (apiKey, accountUrl, locationId…). */
  credentials: Record<string, string>;
  /** The audience, list, group, form or table people are added to. '' = none, where the tool allows that. */
  targetId: string;
  targetName: string;
  /**
   * Which of the tool's fields each value goes to: our column id (or '@firstName' / '@lastName', the two halves of
   * the person's name) → the tool's field id. A value with no entry is not sent.
   */
  fieldMap: Record<string, string>;
  /** Tags given to every new person, comma-separated, for tools that have tags. */
  tags: string;
  /** Mailchimp: ask each person to confirm by email first (double opt-in). */
  doubleOptIn: boolean;
}

export type ChatPlatform = 'slack' | 'discord' | 'googleChat' | 'teams';

/** A message in a team chat for every person saved. Reached with an incoming webhook address: no key. */
export interface ChatSetup extends DestinationBasics {
  kind: 'chat';
  platform: ChatPlatform;
  webhookUrl: string;
  /** Put the person's answers in the message, not just their name and email. */
  includesAnswers: boolean;
}

export type DestinationSetup = GoogleSheetSetup | WebAddressSetup | ServiceSetup | ChatSetup;
export type DestinationKind = DestinationSetup['kind'];

// ---- Rules --------------------------------------------------------------------------------------------------------

export type ConditionTest = 'isFilledIn' | 'isEmpty' | 'contains' | 'doesNotContain' | 'is' | 'isNot';

export interface Condition {
  id: string;
  columnId: string;
  test: ConditionTest;
  /** What `contains` / `is` compare with. Unused by `isFilledIn` and `isEmpty`. */
  text: string;
}

/** What to do with a person whose required value (the duplicate check's column) is missing. */
export type WhenMissing = 'leavePending' | 'approveWithoutSaving';

export interface Automation {
  /** Approve by itself, without a click, while the member requests page is open. */
  approvesByItself: boolean;
  /** Only people who pass every one of these are approved by itself. No conditions = everyone who can be saved. */
  approveWhenAll: Condition[];
  declinesByItself: boolean;
  /** A person who matches any one of these is declined. Never used when the list is empty. */
  declineWhenAny: Condition[];
  /** Reload the page this often (minutes) to pick up new requests while approving by itself. 0 = never. */
  checkEveryMinutes: number;
}

// ---- A group's whole setup ----------------------------------------------------------------------------------------

export interface GroupSetup {
  /** The group's part of the address: its number or its short name. */
  groupKey: string;
  groupName: string;
  /**
   * The group's own picture as a small data: address, copied from its member requests page (src/facebook/group-picture.ts).
   * Missing until that page is opened; the options page shows the name's first letter until then.
   */
  picture?: string;
  /** Off = the extension leaves this group's page alone. */
  isOn: boolean;
  columns: Column[];
  /** Nobody is saved twice with the same value in this column. */
  duplicateCheckColumnId: string;
  whenMissing: WhenMissing;
  destinations: DestinationSetup[];
  automation: Automation;
  /** Seconds to wait between two people, so Facebook sees a human pace. */
  pauseSeconds: number;
  /** Save and report, but never press Approve: for trying a setup out. */
  isPracticeRun: boolean;
}

export interface Settings {
  groups: GroupSetup[];
  /** Keep each saved person in this browser's history (for the History page and CSV export). */
  keepsHistory: boolean;
}

// ---- Results ------------------------------------------------------------------------------------------------------

/** What a destination did with a row. */
export type SaveOutcome =
  | { status: 'added' }
  /** The person was already there: counted as a success, nothing was written twice. */
  | { status: 'alreadyThere' }
  | { status: 'failed'; message: string };

export interface DestinationResult {
  destinationId: string;
  destinationName: string;
  outcome: SaveOutcome;
}

/** One saved (or attempted) person, kept in this browser only. */
export interface HistoryEntry {
  id: string;
  groupKey: string;
  groupName: string;
  savedAt: string;
  personName: string;
  duplicateCheckValue: string;
  row: Row;
  results: DestinationResult[];
  /** Whether every destination took the row. */
  wasSaved: boolean;
  wasApproved: boolean;
}
