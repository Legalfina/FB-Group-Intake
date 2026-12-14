// Runs on one group's member requests page: keeps track of the requests on it, saves and approves people when
// asked (one card's button, the banner's "Save & approve all", or by itself), and stops at the first failure.
import { findActionButtons } from '../facebook/action-buttons';
import { downloadPicture, groupPictureAddress } from '../facebook/group-picture';
import { facebookIsDark, groupNameFromTitle } from '../facebook/page-info';
import { pressAndConfirm, wait } from '../facebook/press-button';
import { readMemberRequest } from '../facebook/read-request';
import { findRequestCards } from '../facebook/request-cards';
import { withColumnsForNewQuestions } from '../shared/columns';
import { sendMessage, type SavePersonAnswer } from '../shared/messages';
import { verdictFor } from '../shared/rules';
import { addGroupIfNew, changeSettings, findGroup, loadSettings, onStorageChange } from '../shared/storage';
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

/** What became of one person. A failure ends the run. */
type PersonResult = { ok: true } | { ok: false; message: string };

/** A request card on the page right now, and who it is about. */
interface CardOnPage {
  card: HTMLElement;
  request: MemberRequest;
  personKey: string;
}

export class RequestsPage {
  readonly store = new Store<PageState>(startingPageState());

  /**
   * Everyone handled in this visit, by any run or by hand. Approving by itself only starts for someone NOT in here,
   * so a person its rules left pending is not looked at again every second.
   */
  private readonly handledThisVisit = new Set<string>();

  /** The address of the group's picture this visit already copied (or tried to), so it is downloaded once, not on every look. */
  private pictureAddressCopied: string | null = null;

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
      () => this.cancelPlannedReload(),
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
  cardsOnPage(): CardOnPage[] {
    return findRequestCards(document).map(card => {
      const request = readMemberRequest(card, location.href);
      return { card, request, personKey: personKeyOf(request) };
    });
  }

  /**
   * True while one person is being saved and approved, by a run or by their own button. Only one at a time: two
   * people handled at once could both be saved before either was checked against the other.
   */
  private get isBusy(): boolean {
    return this.store.get().isBusy;
  }

  private setBusy(isBusy: boolean): void {
    this.store.update({ isBusy });
  }

  /** A person's card as the page has it NOW: Facebook may have redrawn it since it was read. */
  private liveCardOf(personKey: string): CardOnPage | undefined {
    return this.cardsOnPage().find(candidate => candidate.personKey === personKey);
  }

  // ---- Following the page ---------------------------------------------------------------------------------------

  private async readGroupFromStorage(): Promise<void> {
    const settings = await loadSettings();
    let group = findGroup(settings, this.groupKey);

    if (!group) {
      // First visit to this group's requests: it gets a setup of its own, shown on the options page from now on.
      const groupName = groupNameFromTitle(document.title) || this.groupKey;
      group = await addGroupIfNew(this.groupKey, groupName);
    }
    this.store.update({ group: group ?? null });
  }

  private lookAtThePage(): void {
    const cards = this.cardsOnPage();
    this.store.update({ requestsOnPage: cards.length, isDark: facebookIsDark(document) });
    void this.rememberNewQuestions(cards.map(({ request }) => request));
    void this.rememberGroupPicture();
    this.startByItselfIfAsked(cards);
  }

  /** Keeps a copy of the group's picture (top left of the page), so the options page shows it beside the group's name. */
  private async rememberGroupPicture(): Promise<void> {
    const group = this.store.get().group;
    const address = groupPictureAddress(document, this.groupKey);
    const isAlreadyCopied = address === this.pictureAddressCopied;
    if (!group || !address || isAlreadyCopied) {
      return;
    }
    this.pictureAddressCopied = address;

    const picture = await downloadPicture(address);
    const isUnchanged = picture === group.picture;
    if (!picture || isUnchanged) {
      return;
    }
    await changeSettings(settings => {
      const storedGroup = findGroup(settings, this.groupKey);
      if (storedGroup) {
        storedGroup.picture = picture;
      }
    });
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

  private startByItselfIfAsked(cards: CardOnPage[]): void {
    const { group, run } = this.store.get();
    const isAsked = group != null && group.isOn && (group.automation.approvesByItself || group.automation.declinesByItself);
    const isFree = !this.isBusy && (run.kind === 'idle' || run.kind === 'finished');
    const isPaused = this.store.get().isByItselfPaused;
    if (!isAsked || !isFree || isPaused) {
      return;
    }

    const hasSomeoneNew = cards.some(({ personKey }) => !this.handledThisVisit.has(personKey));
    if (hasSomeoneNew) {
      void this.run({ isByItself: true });
    } else {
      this.reloadLaterForNewRequests(group.automation.checkEveryMinutes);
    }
  }

  /**
   * While approving by itself with nothing left to do, the page is reloaded now and then to pick up new requests.
   * Never in the middle of a run: the reload is put off until the page is free again.
   */
  private reloadLaterForNewRequests(everyMinutes: number): void {
    const isAlreadyPlanned = this.reloadTimer !== undefined;
    if (everyMinutes <= 0 || isAlreadyPlanned) {
      return;
    }
    this.reloadTimer = window.setTimeout(() => {
      this.reloadTimer = undefined;
      if (!this.isBusy) {
        location.reload();
      }
    }, everyMinutes * 60_000);
  }

  private cancelPlannedReload(): void {
    window.clearTimeout(this.reloadTimer);
    this.reloadTimer = undefined;
  }

  // ---- Saving and approving -------------------------------------------------------------------------------------

  /**
   * Saves and approves everyone on the page, loading more as it goes, until nobody is left or something fails.
   *
   * A run started by hand looks at everyone still on the page, including people approving by itself left pending
   * earlier. A run by itself looks only at people it has not seen this visit.
   */
  async run(options: { isByItself: boolean }): Promise<void> {
    if (this.isBusy) {
      return;
    }
    this.setBusy(true);
    this.cancelPlannedReload();
    // A run started by hand ("Save & approve all", "Try again") is the owner looking: approving by itself may go on.
    if (!options.isByItself) {
      this.store.update({ isByItselfPaused: false });
    }
    this.stopAsked = false;
    this.store.update({ run: { kind: 'running', isByItself: options.isByItself }, tally: emptyTally() });

    // Who this run has handled, so nobody is handled twice in one run (a practice run leaves everyone on the page).
    const handledThisRun = new Set<string>();
    const isWaiting = (personKey: string): boolean => {
      const isNewToThisRun = !handledThisRun.has(personKey);
      const isNewToByItself = !options.isByItself || !this.handledThisVisit.has(personKey);
      return isNewToThisRun && isNewToByItself;
    };

    try {
      while (!this.stopAsked) {
        const next = await this.nextPersonToHandle(isWaiting);
        if (!next) {
          break;
        }
        handledThisRun.add(next.personKey);
        const result = await this.handlePerson(next.request, next.personKey, options.isByItself);
        if (!result.ok) {
          // Stop at the first failure: nobody after this person is saved or approved until the owner has looked.
          this.store.update({ run: { kind: 'stopped', message: result.message }, isByItselfPaused: true, isBannerCollapsed: false });
          return;
        }
        await this.pauseBetweenPeople();
      }
      this.store.update({ run: { kind: 'finished' } });
    } finally {
      this.setBusy(false);
    }
  }

  /** Stops after the person being handled right now. */
  stop(): void {
    this.stopAsked = true;
  }

  /** Back to the resting banner after the owner has read how a run ended. */
  dismissResult(): void {
    this.store.update({ run: { kind: 'idle' } });
  }

  /** The banner's close button: it shrinks to a small button at the bottom right for the rest of this visit. */
  collapseBanner(): void {
    this.store.update({ isBannerCollapsed: true });
  }

  /** The small button at the bottom right: the whole banner again. */
  expandBanner(): void {
    this.store.update({ isBannerCollapsed: false });
  }

  /** One card's own "Save & approve" button. Does nothing while anyone else is being handled. */
  async handleOne(personKey: string): Promise<void> {
    const match = this.liveCardOf(personKey);
    if (!match || this.isBusy) {
      return;
    }
    this.setBusy(true);
    try {
      const result = await this.handlePerson(match.request, personKey, false);
      if (!result.ok) {
        // A failure is a warning the owner must see: a banner they closed opens again.
        this.store.update({ run: { kind: 'stopped', message: result.message }, isBannerCollapsed: false });
      }
    } finally {
      this.setBusy(false);
    }
  }

  private async nextPersonToHandle(isWaiting: (personKey: string) => boolean): Promise<CardOnPage | null> {
    const waiting = this.cardsOnPage().find(candidate => isWaiting(candidate.personKey));
    if (waiting) {
      return waiting;
    }

    // Everyone in sight is dealt with: scroll to the end so Facebook loads the next batch, and give it a moment.
    window.scrollTo({ top: document.documentElement.scrollHeight });
    const giveUpAt = Date.now() + this.timings.waitForMoreMs;
    while (Date.now() < giveUpAt && !this.stopAsked) {
      await wait(Math.min(400, this.timings.waitForMoreMs));
      const loaded = this.cardsOnPage().find(candidate => isWaiting(candidate.personKey));
      if (loaded) {
        return loaded;
      }
    }
    return null;
  }

  private async handlePerson(request: MemberRequest, personKey: string, isByItself: boolean): Promise<PersonResult> {
    const group = this.store.get().group;
    if (!group) {
      return { ok: false, message: 'This group is not set up yet.' };
    }
    this.handledThisVisit.add(personKey);

    // By itself, the group's rules decide. A run the owner started by hand approves everyone who can be saved.
    if (isByItself) {
      const verdict = verdictFor(group, request, { groupName: group.groupName, savedAt: new Date() });
      if (verdict === 'leaveForMe') {
        this.note(personKey, { kind: 'leftPending', reason: 'Does not match your rules for approving by itself.' }, 'leftPending');
        return { ok: true };
      }
      if (verdict === 'decline') {
        return this.decline(personKey, group);
      }
    }

    this.note(personKey, { kind: 'working' });
    const answer = await this.askToSave(request);

    switch (answer.status) {
      case 'saved':
      case 'savedBefore':
        return this.approve(personKey, group, answer.historyId);
      case 'missingValue':
        return this.handleMissingValue(personKey, group, answer.columnName);
      case 'failed':
        return this.fail(personKey, `${request.name || 'A person'} was not saved, so they were not approved. ${answer.message}`, answer.message);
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

  private async handleMissingValue(personKey: string, group: GroupSetup, columnName: string): Promise<PersonResult> {
    if (group.whenMissing === 'approveWithoutSaving') {
      return this.approve(personKey, group, null);
    }
    this.note(personKey, { kind: 'leftPending', reason: `No ${columnName.toLowerCase()} given, so nothing was saved.` }, 'leftPending');
    return { ok: true };
  }

  private async approve(personKey: string, group: GroupSetup, historyId: string | null): Promise<PersonResult> {
    if (group.isPracticeRun) {
      this.note(personKey, { kind: 'savedOnly' }, 'savedOnly');
      return { ok: true };
    }

    // The card read before saving may have been redrawn while the person was saved: press the button that is on
    // the page now, never a stale copy (pressing that does nothing, and its leaving the page would look like success).
    const buttons = this.liveButtonsOf(personKey);
    if (!buttons) {
      return this.fail(personKey, 'The person was saved, but their Approve button could not be found on the page. Approve them by hand, then try again.', 'The Approve button could not be found.');
    }

    const wasApproved = await pressAndConfirm(buttons.approve, this.timings.confirmPressMs, () => this.isStillPending(personKey));
    if (!wasApproved) {
      return this.fail(personKey, 'The person was saved, but Facebook did not confirm the approval. Check the page, then try again.', 'Facebook did not confirm the approval.');
    }

    if (historyId) {
      await sendMessage({ type: 'markApproved', historyId }).catch(() => undefined);
    }
    this.note(personKey, { kind: 'approved' }, 'approved');
    return { ok: true };
  }

  private async decline(personKey: string, group: GroupSetup): Promise<PersonResult> {
    if (group.isPracticeRun) {
      this.note(personKey, { kind: 'leftPending', reason: 'Practice run: would have been declined.' }, 'leftPending');
      return { ok: true };
    }
    const declineButton = this.liveButtonsOf(personKey)?.decline;
    const wasDeclined = declineButton ? await pressAndConfirm(declineButton, this.timings.confirmPressMs, () => this.isStillPending(personKey)) : false;
    if (!wasDeclined) {
      return this.fail(personKey, 'Facebook did not confirm a decline. Check the page, then try again.', 'Facebook did not confirm the decline.');
    }
    this.note(personKey, { kind: 'declined' }, 'declined');
    return { ok: true };
  }

  private liveButtonsOf(personKey: string): ReturnType<typeof findActionButtons> {
    const live = this.liveCardOf(personKey);
    return live ? findActionButtons(live.card) : null;
  }

  /** Whether the person still has a request card with Approve and Decline: what "not approved yet" looks like. */
  private isStillPending(personKey: string): boolean {
    return this.liveCardOf(personKey) != null;
  }

  /**
   * A failure: noted on the person's card, and the person forgotten again, so the next run (or "Try again")
   * starts with them.
   */
  private fail(personKey: string, runMessage: string, cardMessage: string): PersonResult {
    this.handledThisVisit.delete(personKey);
    this.note(personKey, { kind: 'failed', message: cardMessage });
    return { ok: false, message: runMessage };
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
