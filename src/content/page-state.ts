// What the page script knows about the member requests page right now. The banner and the notes on each card are
// drawn from this, and redrawn whenever it changes.
import type { GroupSetup } from '../shared/types';

/** Whether people are being saved and approved right now, and how the last run ended. */
export type RunState =
  | { kind: 'idle' }
  | { kind: 'running'; isByItself: boolean }
  /** A destination refused or Facebook did not confirm: the run stopped and nobody else was approved. */
  | { kind: 'stopped'; message: string }
  | { kind: 'finished' };

/** What happened to one person, shown on their card. */
export type CardNote =
  | { kind: 'working' }
  | { kind: 'approved' }
  | { kind: 'declined' }
  /** A practice run: saved, but Approve was not pressed. */
  | { kind: 'savedOnly' }
  | { kind: 'leftPending'; reason: string }
  | { kind: 'failed'; message: string };

export interface Tally {
  approved: number;
  declined: number;
  leftPending: number;
  savedOnly: number;
}

export interface PageState {
  /** The group's setup, or null until it has been read from storage. */
  group: GroupSetup | null;
  requestsOnPage: number;
  run: RunState;
  tally: Tally;
  /** Whether Facebook is in dark mode: our own pieces follow it. */
  isDark: boolean;
  /** Someone is being saved and approved right now (by a run or their own button): nobody else can start. */
  isBusy: boolean;
  /**
   * Approving by itself stopped at a failure and waits for the owner: it starts again only after "Try again" (or a
   * reload), never by itself, so a failure that keeps failing is not retried every time the banner is closed.
   */
  isByItselfPaused: boolean;
  /**
   * The owner closed the banner: it shrinks to a small button at the bottom right until they open it again, for the
   * rest of this visit. A run that stops on a failure opens it again by itself, because that is a warning.
   */
  isBannerCollapsed: boolean;
  /** Notes by person (see personKeyOf in requests-page.ts). */
  cardNotes: Map<string, CardNote>;
}

export function emptyTally(): Tally {
  return { approved: 0, declined: 0, leftPending: 0, savedOnly: 0 };
}

export function startingPageState(): PageState {
  return {
    group: null,
    requestsOnPage: 0,
    run: { kind: 'idle' },
    tally: emptyTally(),
    isDark: false,
    isBusy: false,
    isByItselfPaused: false,
    isBannerCollapsed: false,
    cardNotes: new Map()
  };
}

type Listener = () => void;

/** A value with listeners: the smallest thing that lets the drawing code follow the working code. */
export class Store<T> {
  private readonly listeners = new Set<Listener>();

  constructor(private value: T) {}

  get(): T {
    return this.value;
  }

  /** Replaces part of the value and tells every listener. */
  update(changes: Partial<T>): void {
    this.value = { ...this.value, ...changes };
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
