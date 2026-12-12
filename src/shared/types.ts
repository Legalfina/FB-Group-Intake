// The words this project uses, in one place.
//
//   member request  one person asking to join a Facebook group, as read from the page
//   column          one named value we save for a person ("Email", "Case type")
//   row             a person's values for every column, in order: what a destination receives
//   destination     somewhere a row is saved (an email list, a Google Sheet, a web address)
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

/** A Legalfina Email Marketing list, reached with the connection key made on that list's page. */
export interface LegalfinaListSetup {
  kind: 'legalfinaList';
  id: string;
  isOn: boolean;
  /** The Legalfina site the list is on: www.legalfina.com, or a firm's own Legalfina address. */
  siteAddress: string;
  connectionKey: string;
  /** Shown once the connection was tested, so the owner sees which list the key belongs to. */
  listName?: string;
}

/** The three ways to write to a Google Sheet. Each asks something different of the owner. */
export type GoogleSheetMethod = 'shareLink' | 'signIn' | 'appsScript';

export interface GoogleSheetSetup {
  kind: 'googleSheet';
  id: string;
  isOn: boolean;
  method: GoogleSheetMethod;
  /** shareLink and signIn: the sheet's own address. */
  sheetAddress: string;
  /** appsScript: the address of the web app the owner deployed from their sheet. */
  scriptAddress: string;
  /** The tab inside the spreadsheet. Empty means the first one. */
  tabName: string;
}

export type WebAddressFormat = 'json' | 'form' | 'addressOnly';

/** Any web address: a form handler, a CRM's webhook, Zapier, Make, your own server. */
export interface WebAddressSetup {
  kind: 'webAddress';
  id: string;
  isOn: boolean;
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

export type DestinationSetup = LegalfinaListSetup | GoogleSheetSetup | WebAddressSetup;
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
  /** Where the Legalfina-hosted helpers live. Changed only by developers running Legalfina locally. */
  helperSiteAddress: string;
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
