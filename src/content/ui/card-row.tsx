// What we add to each person's card: our own "Save & approve" button (in Facebook's action bar, beside Approve and
// Decline), and a row at the card's end that says what became of the person.
import type { JSX } from 'preact';
import type { CardNote } from '../page-state';

interface SaveButtonProps {
  /** Off while a run is under way, or when the group has nowhere to save people yet. */
  canSave: boolean;
  /** Why the button is off, shown when the owner points at it. */
  whyNot: string;
  isPracticeRun: boolean;
  /** The extension's own icon, as an address the page may load. */
  markAddress: string;
  onSave(): void;
}

/** Whether a person still gets a button: not while they are being saved, and not once they are dealt with. */
export function showsSaveButtonFor(note: CardNote | undefined): boolean {
  const isSettled = note?.kind === 'approved' || note?.kind === 'declined' || note?.kind === 'working';
  return !isSettled;
}

export function SaveButton({ canSave, whyNot, isPracticeRun, markAddress, onSave }: SaveButtonProps): JSX.Element {
  return (
    <button type="button" class="save-button" disabled={!canSave} title={canSave ? undefined : whyNot} onClick={onSave}>
      <img class="button-mark" src={markAddress} alt="" />
      {isPracticeRun ? 'Save (practice)' : 'Save & approve'}
    </button>
  );
}

export function NoteLine({ note }: { note: CardNote }): JSX.Element {
  switch (note.kind) {
    case 'working':
      return (
        <span class="note">
          <span class="spinner" aria-hidden="true" />
          Saving…
        </span>
      );
    case 'approved':
      return (
        <span class="note is-good">
          <span class="dot" />
          Saved and approved
        </span>
      );
    case 'savedOnly':
      return (
        <span class="note is-good">
          <span class="dot" />
          Saved (practice run: not approved)
        </span>
      );
    case 'declined':
      return (
        <span class="note">
          <span class="dot" />
          Declined by your rules
        </span>
      );
    case 'leftPending':
      return (
        <span class="note">
          <span class="dot" />
          Left pending. {note.reason}
        </span>
      );
    case 'failed':
      return (
        <span class="note is-bad">
          <span class="dot" />
          Not approved. {note.message}
        </span>
      );
  }
}

interface CardRowProps {
  note: CardNote | undefined;
  /**
   * Only when the card has no action bar we recognize: the button then sits in this row, as it did before it moved
   * beside Approve and Decline.
   */
  button: SaveButtonProps | null;
}

/** The row at the end of a card: the person's note, and the button when it has nowhere better to go. */
export function CardRow({ note, button }: CardRowProps): JSX.Element {
  return (
    <div class="card-row">
      {button && showsSaveButtonFor(note) ? <SaveButton {...button} /> : null}
      {note ? <NoteLine note={note} /> : null}
    </div>
  );
}
