// A destination is somewhere a person's row is saved. Each kind lives in its own file and fills in this one shape,
// so adding an integration means adding one file and listing it in index.ts (see docs/adding-a-destination.md).
import type { DestinationSetup, Row, SaveOutcome, Settings } from '../shared/types';

/** One person, ready to be saved. */
export interface PersonToSave {
  /** Every saved column's value, in order. */
  row: Row;
  /** The person's email address ('' when they gave none). Email lists need it; a sheet does not. */
  email: string;
  name: string;
  groupName: string;
  /** The heading of the column nobody may be saved twice with, or null when the duplicate check is off. */
  duplicateCheckColumnName: string | null;
}

export interface TestResult {
  works: boolean;
  /** What to show the owner: what was reached ("Connected to the list Newsletter"), or what went wrong. */
  message: string;
  /** Changes to keep on the setup after a good test (the list's name, a newly made sheet's address). */
  remember?: Partial<DestinationSetup>;
}

export interface Destination<TSetup extends DestinationSetup = DestinationSetup> {
  kind: TSetup['kind'];

  /** The name shown in messages and history ("Google Sheet", "Legalfina list: Newsletter"). */
  nameOf(setup: TSetup): string;

  /** What is still missing from the setup, in the owner's words, or null when it is ready to use. */
  whatIsMissing(setup: TSetup): string | null;

  /**
   * The sites this destination talks to ("https://script.google.com/*"). The browser asks the owner to allow them
   * once, when the destination is saved: the extension has no blanket access to other sites.
   */
  sitesNeeded(setup: TSetup, settings: Settings): string[];

  /**
   * Saves one person. Must be safe to repeat: saving somebody who is already there answers `alreadyThere`, never a
   * second copy. Never throws: anything that goes wrong comes back as `failed` with a message for the owner.
   */
  save(setup: TSetup, person: PersonToSave, settings: Settings): Promise<SaveOutcome>;

  /**
   * Checks the setup can reach its destination. A destination that can check without writing does so; one that
   * cannot (a plain web address) sends the made-up `sample` person, never a real member.
   */
  test(setup: TSetup, settings: Settings, sample: PersonToSave): Promise<TestResult>;
}

/**
 * Turns a site address the owner typed into the pattern the browser's permission prompt takes. The port is left
 * out on purpose: a permission pattern covers every port of its host.
 */
export function sitePattern(address: string): string | null {
  try {
    const url = new URL(address);
    const isWebAddress = url.protocol === 'https:' || url.protocol === 'http:';
    return isWebAddress ? `${url.protocol}//${url.hostname}/*` : null;
  } catch {
    return null;
  }
}

/** A failed outcome whose message says what the owner can do about it. */
export function failed(message: string): SaveOutcome {
  return { status: 'failed', message };
}

/** The words for a request that never got an answer (offline, blocked, wrong address). */
export function couldNotReach(what: string, error: unknown): string {
  const reason = error instanceof Error ? error.message : String(error);
  return `Could not reach ${what} (${reason}). Check the address and your connection.`;
}

/** Reads a response as JSON without throwing: a server's HTML error page comes back as null. */
export async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
