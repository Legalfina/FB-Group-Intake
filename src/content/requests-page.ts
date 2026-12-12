// Runs on one group's member requests page: keeps track of the requests on it, saves and approves people when
// asked (one card's button, the banner's "Save & approve all", or by itself), and stops at the first failure.
import { findActionButtons } from '../facebook/action-buttons';
import { facebookIsDark, groupNameFromTitle } from '../facebook/page-info';
import { pressAndConfirm, wait } from '../facebook/press-button';
import { readMemberRequest } from '../facebook/read-request';
import { findRequestCards } from '../facebook/request-cards';
import { withColumnsForNewQuestions } from '../shared/columns';
import { sendMessage, type SavePersonAnswer } from '../shared/messages';
import { verdictFor } from '../shared/rules';
import { changeSettings, findGroup, loadSettings, newGroupSetup, onStorageChange } from '../shared/storage';
import type { GroupSetup, MemberRequest } from '../shared/types';
import { emptyTally, startingPageState, Store, type CardNote, type PageState, type Tally } from './page-state';

/** How long the page script waits for things. Tests pass shorter waits; the page always uses the normal ones. */
export interface PageTimings {
  /** For Facebook to load more requests after scrolling to the end of the list. */
  waitForMoreMs: number;
  /** For Facebook to act on a pressed Approve or Decline. */
  confirmPressMs: number;
  /** The shortest pause between two people, whatever the group's setting. */
  shortestPauseMs: number;
  /** How often the page is looked at again even when nothing seemed to change. */
  lookAgainEveryMs: number;
}

export const NORMAL_TIMINGS: PageTimings = { waitForMoreMs: 4000, confirmPressMs: 15_000, shortestPauseMs: 500, lookAgainEveryMs: 1500 };

/** What became of one person in a run. A failure ends the run. */
type PersonResult = { ok: true } | { ok: false; message: string };

export class RequestsPage {
  readonly store = new Store<PageState>(startingPageState());

  /** People already dealt with in this visit, so a card that stays on the page (left pending) is not tried twice. */
  private readonly handledPeople = new Set<string>();
  private stopWatching: (() => void)[] = [];
  private stopAsked = false;
  private reloadTimer: number | undefined;

  constructor(
    private readonly groupKey: string,
    private readonly timings: PageTimings = NORMAL_TIMINGS
  ) {}

  /** Starts following the page. Call `leave` when the tab moves to another page. */
  async enter(): Promise<void> {
    await this.readGroupFromStorage();
    this.lookAtThePage();

    // Facebook draws the list bit by bit and redraws it at will: look again on every change, at most every 300 ms.
    let lookSoon: number | undefined;
    const pageWatcher = new MutationObserver(() => {
      window.clearTimeout(lookSoon);
      lookSoon = window.setTimeout(() => this.lookAtThePage(), 300);
    });
    pageWatcher.observe(document.body, { childList: true, subtree: true });

    const lookRegularly = window.setInterval(() => this.lookAtThePage(), this.timings.lookAgainEveryMs);
    const stopFollowingStorage = onStorageChange(() => void this.readGroupFromStorage());

    this.stopWatching = [
      () => pageWatcher.disconnect(),
      () => window.clearInterval(lookRegularly),
      () => window.clearTimeout(lookSoon),
      () => window.clearTimeout(this.reloadTimer),
      stopFollowingStorage
    ];
  }

  leave(): void {
    this.stopAsked = true;
    for (const stop of this.stopWatching) {
      stop();
    }
    this.stopWatching = [];
  }

  /** The cards on the page right now, each with the person it is about. */
  cardsOnPage(): { card: HTMLElement; request: MemberRequest; personKey: string }[] {
    return findRequestCards(document).map(card => {
      const request = readMemberRequest(card, location.href);
      return { card, request, personKey: personKeyOf(request) };
    });
  }

  // ---- Following the page ---------------------------------------------------------------------------------------

  private async readGroupFromStorage(): Promise<void> {
    const settings = await loadSettings();
    let group = findGroup(settings, this.groupKey);

    if (!group) {
      // First visit to this group's requests: it gets a setup of its own, shown on the options page from now on.
      const groupName = groupNameFromTitle(document.title) || this.groupKey;
      const saved = await changeSettings(current => {
        const isStillNew = findGroup(current, this.groupKey) == null;
        if (isStillNew) {
          current.groups.push(newGroupSetup(this.groupKey, groupName));
        }
      });
      group = findGroup(saved, this.groupKey);
    }
    this.store.update({ group: group ?? null });
  }

  private lookAtThePage(): void {
    const cards = this.cardsOnPage();
    this.store.update({ requestsOnPage: cards.length, isDark: facebookIsDark(document) });
    void this.rememberNewQuestions(cards.map(({ request }) => request));
    this.startByItselfIfAsked();
  }

  /** A question the group asks that has no column yet gets one, so it shows up on the options page ready to use. */
  private async rememberNewQuestions(requests: MemberRequest[]): Promise<void> {
    const group = this.store.get().group;
    if (!group) {
      return;
    }
    const questionsOnPage = requests.flatMap(request => request.answers.map(answer => answer.question));
    const hasNewQuestion = withColumnsForNewQuestions(group.columns, questionsOnPage) !== group.columns;
    if (!hasNewQuestion) {
      return;
    }
    await changeSettings(settings => {
      const storedGroup = findGroup(settings, this.groupKey);
      if (storedGroup) {
        storedGroup.columns = withColumnsForNewQuestions(storedGroup.columns, questionsOnPage);
      }
    });
  }

  private startByItselfIfAsked(): void {
    const { group, run } = this.store.get();
    const isAsked = group != null && group.isOn && (group.automation.approvesByItself || group.automation.declinesByItself);
    const isFree = run.kind === 'idle' || run.kind === 'finished';
    const hasSomeoneNew = this.cardsOnPage().some(({ personKey }) => !this.handledPeople.has(personKey));

    if (isAsked && isFree && hasSomeoneNew) {
      void this.run({ isByItself: true });
    }
    if (isAsked && isFree && !hasSomeoneNew) {
      this.reloadLaterForNewRequests(group.automation.checkEveryMinutes);
    }
  }

  /** While approving by itself with nothing left to do, the page is reloaded now and then to pick up new requests. */
  private reloadLaterForNewRequests(everyMinutes: number): void {
    const isAlreadyPlanned = this.reloadTimer !== undefined;
    if (everyMinutes <= 0 || isAlreadyPlanned) {
      return;
    }
    this.reloadTimer = window.setTimeout(() => location.reload(), everyMinutes * 60_000);
  }

  // ---- Saving and approving -------------------------------------------------------------------------------------

  /** Saves and approves everyone on the page, loading more as it goes, until nobody is left or something fails. */
  async run(options: { isByItself: boolean }): Promise<void> {
    if (this.store.get().run.kind === 'running') {
      return;
    }
    this.stopAsked = false;
    this.store.update({ run: { kind: 'running', isByItself: options.isByItself }, tally: emptyTally() });

    while (!this.stopAsked) {
      const next = await this.nextPersonToHandle();
      if (!next) {
        break;
      }
      const result = await this.handlePerson(next.card, next.request, next.personKey, options.isByItself);
      if (!result.ok) {
        // Stop at the first failure: nobody after this person is saved or approved until the owner has looked.
        // The person is forgotten again, so "Try again" starts with them.
        this.handledPeople.delete(next.personKey);
        this.store.update({ run: { kind: 'stopped', message: result.message } });
        return;
      }
      await this.pauseBetweenPeople();
    }
    this.store.update({ run: { kind: 'finished' } });
  }

  /** Stops after the person being handled right now. */
  stop(): void {
    this.stopAsked = true;
  }

  /** Back to the resting banner after the owner has read how a run ended. */
  dismissResult(): void {
    this.store.update({ run: { kind: 'idle' } });
  }

  /** One card's own "Save & approve" button. */
  async handleOne(personKey: string): Promise<void> {
    const match = this.cardsOnPage().find(candidate => candidate.personKey === personKey);
    const isBusy = this.store.get().run.kind === 'running';
    if (!match || isBusy) {
      return;
    }
    const result = await this.handlePerson(match.card, match.request, personKey, false);
    if (!result.ok) {
      this.handledPeople.delete(personKey);
      this.store.update({ run: { kind: 'stopped', message: result.message } });
    }
  }

  private async nextPersonToHandle(): Promise<{ card: HTMLElement; request: MemberRequest; personKey: string } | null> {
    const isNew = (candidate: { personKey: string }): boolean => !this.handledPeople.has(candidate.personKey);

    const waiting = this.cardsOnPage().find(isNew);
    if (waiting) {
      return waiting;
    }

    // Everyone in sight is dealt with: scroll to the end so Facebook loads the next batch, and give it a moment.
    window.scrollTo({ top: document.documentElement.scrollHeight });
    const giveUpAt = Date.now() + this.timings.waitForMoreMs;
    while (Date.now() < giveUpAt && !this.stopAsked) {
      await wait(Math.min(400, this.timings.waitForMoreMs));
      const loaded = this.cardsOnPage().find(isNew);
      if (loaded) {
        return loaded;
      }
    }
    return null;
  }

  private async handlePerson(card: HTMLElement, request: MemberRequest, personKey: string, isByItself: boolean): Promise<PersonResult> {
    const group = this.store.get().group;
    if (!group) {
      return { ok: false, message: 'This group is not set up yet.' };
    }
    this.handledPeople.add(personKey);

    // By itself, the group's rules decide. A run the owner started by hand approves everyone who can be saved.
    if (isByItself) {
      const verdict = verdictFor(group, request, { groupName: group.groupName, savedAt: new Date() });
      if (verdict === 'leaveForMe') {
        this.note(personKey, { kind: 'leftPending', reason: 'Does not match your rules for approving by itself.' }, 'leftPending');
        return { ok: true };
      }
      if (verdict === 'decline') {
        return this.decline(card, personKey, group);
      }
    }

    this.note(personKey, { kind: 'working' });
    const answer = await this.askToSave(request);

    switch (answer.status) {
      case 'saved':
      case 'savedBefore':
        return this.approve(card, personKey, group, answer.historyId);
      case 'missingValue':
        return this.handleMissingValue(card, personKey, group, answer.columnName);
      case 'failed':
        this.note(personKey, { kind: 'failed', message: answer.message });
        return { ok: false, message: `${request.name || 'A person'} was not saved, so they were not approved. ${answer.message}` };
    }
  }

  private async askToSave(request: MemberRequest): Promise<SavePersonAnswer> {
    try {
      return await sendMessage({ type: 'savePerson', groupKey: this.groupKey, request });
    } catch (error) {
      // The extension was updated or switched off while the page stayed open: its background worker is gone.
      const reason = error instanceof Error ? error.message : String(error);
      return { status: 'failed', message: `The extension could not be reached (${reason}). Reload this page and try again.`, results: [] };
    }
  }

  private async handleMissingValue(card: HTMLElement, personKey: string, group: GroupSetup, columnName: string): Promise<PersonResult> {
    if (group.whenMissing === 'approveWithoutSaving') {
      return this.approve(card, personKey, group, null);
    }
    this.note(personKey, { kind: 'leftPending', reason: `No ${columnName.toLowerCase()} given, so nothing was saved.` }, 'leftPending');
    return { ok: true };
  }

  private async approve(card: HTMLElement, personKey: string, group: GroupSetup, historyId: string | null): Promise<PersonResult> {
    if (group.isPracticeRun) {
      this.note(personKey, { kind: 'savedOnly' }, 'savedOnly');
      return { ok: true };
    }

    const buttons = findActionButtons(card);
    if (!buttons) {
      this.note(personKey, { kind: 'failed', message: 'The Approve button could not be found.' });
      return { ok: false, message: 'The person was saved, but their Approve button could not be found on the page. Approve them by hand, then try again.' };
    }

    const wasApproved = await pressAndConfirm(buttons.approve, this.timings.confirmPressMs);
    if (!wasApproved) {
      this.note(personKey, { kind: 'failed', message: 'Facebook did not confirm the approval.' });
      return { ok: false, message: 'The person was saved, but Facebook did not confirm the approval. Check the page, then try again.' };
    }

    if (historyId) {
      await sendMessage({ type: 'markApproved', historyId }).catch(() => undefined);
    }
    this.note(personKey, { kind: 'approved' }, 'approved');
    return { ok: true };
  }

  private async decline(card: HTMLElement, personKey: string, group: GroupSetup): Promise<PersonResult> {
    if (group.isPracticeRun) {
      this.note(personKey, { kind: 'leftPending', reason: 'Practice run: would have been declined.' }, 'leftPending');
      return { ok: true };
    }
    const buttons = findActionButtons(card);
    const wasDeclined = buttons?.decline ? await pressAndConfirm(buttons.decline, this.timings.confirmPressMs) : false;
    if (!wasDeclined) {
      this.note(personKey, { kind: 'failed', message: 'Facebook did not confirm the decline.' });
      return { ok: false, message: 'Facebook did not confirm a decline. Check the page, then try again.' };
    }
    this.note(personKey, { kind: 'declined' }, 'declined');
    return { ok: true };
  }

  /** Writes a note on a person's card and, when given, counts them in the run's tally. */
  private note(personKey: string, note: CardNote, countAs?: keyof Tally): void {
    const { cardNotes, tally } = this.store.get();
    const notes = new Map(cardNotes);
    notes.set(personKey, note);
    const newTally = countAs ? { ...tally, [countAs]: tally[countAs] + 1 } : tally;
    this.store.update({ cardNotes: notes, tally: newTally });
  }

  /** A human-looking pause: the chosen seconds, give or take a third. */
  private async pauseBetweenPeople(): Promise<void> {
    const seconds = this.store.get().group?.pauseSeconds ?? 3;
    const variation = 0.67 + Math.random() * 0.66;
    await wait(Math.max(this.timings.shortestPauseMs, seconds * 1000 * variation));
  }
}

/** What tells one person from another on the page: their Facebook id, else their profile link, else their name. */
export function personKeyOf(request: MemberRequest): string {
  return request.userId || request.profileUrl || request.name;
}
