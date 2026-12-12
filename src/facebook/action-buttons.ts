import { APPROVE_WORDS, DECLINE_WORDS, labelSaysOneOf } from './action-words';
import { buttonsIn, labelOf, tidyText } from './dom-text';

export interface ActionButtons {
  approve: HTMLElement;
  /** Missing on a layout that only offers Approve; declining is then simply not offered. */
  decline: HTMLElement | null;
}

/**
 * Finds a member request card's Approve and Decline buttons.
 *
 * Two ways, the second a safety net for the first:
 *   1. by the words on them, in any language we know (action-words.ts);
 *   2. by position: Facebook has always put Approve first and Decline second among the card's worded buttons.
 */
export function findActionButtons(card: Element): ActionButtons | null {
  const buttons = buttonsIn(card);

  const approveByWord = buttons.find(button => labelSaysOneOf(labelOf(button), APPROVE_WORDS));
  if (approveByWord) {
    const declineByWord = buttons.find(button => labelSaysOneOf(labelOf(button), DECLINE_WORDS));
    return { approve: approveByWord, decline: declineByWord ?? buttonAfter(buttons, approveByWord) };
  }

  // Position: the icon-only "more options" button has no words on it, so it never counts.
  const wordedButtons = buttons.filter(button => tidyText(button.textContent).length > 0);
  const firstWorded = wordedButtons[0];
  const secondWorded = wordedButtons[1];
  if (firstWorded && secondWorded) {
    return { approve: firstWorded, decline: secondWorded };
  }
  return null;
}

/** The next worded button after the given one, taken as Decline when no word matched. */
function buttonAfter(buttons: HTMLElement[], button: HTMLElement): HTMLElement | null {
  const position = buttons.indexOf(button);
  const laterButtons = buttons.slice(position + 1);
  return laterButtons.find(later => tidyText(later.textContent).length > 0) ?? null;
}

/** Whether this button approves a request, going by its words alone. Used to find cards on an unfamiliar layout. */
export function saysApprove(button: Element): boolean {
  return labelSaysOneOf(labelOf(button), APPROVE_WORDS);
}
