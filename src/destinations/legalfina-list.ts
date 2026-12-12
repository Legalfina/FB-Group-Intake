// Legalfina Email Marketing: adds the person to one list. The list is named by a connection key the list's owner
// makes on that list's page in Legalfina (Email Marketing → Lists → the list → Connect an app).
//
// The list keeps one row per email address, so saving the same person twice answers "already on the list".
import type { LegalfinaListSetup, SaveOutcome, Settings } from '../shared/types';
import { couldNotReach, failed, readJson, sitePattern, type Destination, type PersonToSave, type TestResult } from './destination';

const INTAKE_PATH = '/api/email-marketing/intake';

interface IntakeAnswer {
  /** added = new on the list; updated = was on it, values refreshed; alreadyOnList = was on it, nothing changed. */
  status?: 'added' | 'updated' | 'alreadyOnList';
  /** On a test: the list the key belongs to. */
  list?: string;
  /** What went wrong, in words meant for the list's owner. */
  error?: string;
}

function intakeAddress(setup: LegalfinaListSetup): string {
  const site = setup.siteAddress.trim().replace(/\/+$/, '');
  return `${site}${INTAKE_PATH}`;
}

function headersFor(setup: LegalfinaListSetup): Record<string, string> {
  // The key travels in a header, never in the address: addresses end up in logs.
  return { 'Authorization': `Bearer ${setup.connectionKey.trim()}`, 'Content-Type': 'application/json' };
}

export const legalfinaList: Destination<LegalfinaListSetup> = {
  kind: 'legalfinaList',

  nameOf(setup) {
    return setup.listName ? `Legalfina list: ${setup.listName}` : 'Legalfina email list';
  },

  whatIsMissing(setup) {
    if (sitePattern(setup.siteAddress) == null) {
      return 'Enter the address of your Legalfina site.';
    }
    if (setup.connectionKey.trim().length === 0) {
      return 'Paste the connection key from your list\'s page in Legalfina.';
    }
    return null;
  },

  sitesNeeded(setup) {
    const pattern = sitePattern(setup.siteAddress);
    return pattern ? [pattern] : [];
  },

  async save(setup, person: PersonToSave): Promise<SaveOutcome> {
    if (person.email.length === 0) {
      return failed(`${person.name || 'This person'} gave no email address, and an email list needs one.`);
    }

    // Name and email are the list's own columns. Every other column goes along by its heading: the list matches a
    // heading to its column of that name and makes a new column for a heading it has not seen.
    const otherColumns = person.row.filter(value => value.sourceKind !== 'email' && value.sourceKind !== 'name');
    const body = {
      email: person.email,
      name: person.name,
      fields: otherColumns.map(value => ({ name: value.name, value: value.value })),
      source: 'facebook-group',
      sourceDetail: person.groupName
    };

    let response: Response;
    try {
      response = await fetch(intakeAddress(setup), { method: 'POST', headers: headersFor(setup), body: JSON.stringify(body) });
    } catch (error) {
      return failed(couldNotReach('Legalfina', error));
    }

    const answer = await readJson<IntakeAnswer>(response);
    if (!response.ok) {
      return failed(answer?.error ?? `Legalfina refused the person (error ${response.status}).`);
    }
    return answer?.status === 'added' ? { status: 'added' } : { status: 'alreadyThere' };
  },

  async test(setup, _settings: Settings): Promise<TestResult> {
    let response: Response;
    try {
      response = await fetch(intakeAddress(setup), { method: 'GET', headers: headersFor(setup) });
    } catch (error) {
      return { works: false, message: couldNotReach('Legalfina', error) };
    }

    const answer = await readJson<IntakeAnswer>(response);
    if (!response.ok || !answer?.list) {
      const keyWasRefused = response.status === 401 || response.status === 403;
      const fallback = keyWasRefused
        ? 'Legalfina does not know this connection key. Copy it again from the list\'s page.'
        : `Legalfina answered with error ${response.status}.`;
      return { works: false, message: answer?.error ?? fallback };
    }
    return { works: true, message: `Connected to the list "${answer.list}".`, remember: { listName: answer.list } };
  }
};
