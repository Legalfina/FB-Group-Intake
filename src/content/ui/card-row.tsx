// The row added under each person's card: their own "Save & approve" button, and what became of them.
import type { JSX } from 'preact';
import type { CardNote } from '../page-state';

interface CardRowProps {
  note: CardNote | undefined;
  /** Off while a run is under way, or when the group has nowhere to save people yet. */
  canSave: boolean;
  isPracticeRun: boolean;
  onSave(): void;
}

function NoteLine({ note }: { note: CardNote }): JSX.Element {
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

export function CardRow({ note, canSave, isPracticeRun, onSave }: CardRowProps): JSX.Element {
  const isSettled = note?.kind === 'approved' || note?.kind === 'declined' || note?.kind === 'working';
  return (
    <div class="card-row">
      {isSettled ? null : (
        <button type="button" class="primary" disabled={!canSave} onClick={onSave}>
          {isPracticeRun ? 'Save (practice)' : 'Save & approve'}
        </button>
      )}
      {note ? <NoteLine note={note} /> : null}
    </div>
  );
}
