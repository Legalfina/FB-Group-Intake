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
 * Three ways, each a safety net for the one before:
 *   1. the words ON the button, exactly ("Approve"): a button's visible words carry no name;
 *   2. its accessible label ("Approve Jordan Sample"), in any language we know (action-words.ts);
 *   3. position: Facebook has always put Approve first and Decline second among the card's worded buttons.
 * The visible words come first because the label holds the person's name too, and a name can contain one of the
 * words ("Rafael Tolak" ends in the Indonesian for "decline"). Approve and Decline are never the same button.
 */
export function findActionButtons(card: Element): ActionButtons | null {
  const buttons = outermostButtons(buttonsIn(card));

  const approve = buttons.find(button => showsExactly(button, APPROVE_WORDS)) ?? buttons.find(button => labelSaysOneOf(labelOf(button), APPROVE_WORDS));
  if (approve) {
    const others = buttons.filter(button => button !== approve);
    const decline =
      others.find(button => showsExactly(button, DECLINE_WORDS)) ??
      others.find(button => labelSaysOneOf(labelOf(button), DECLINE_WORDS) && !labelSaysOneOf(labelOf(button), APPROVE_WORDS)) ??
      buttonAfter(buttons, approve);
    return { approve, decline };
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

/** Whether the words on a button are exactly one of the given words (any capitals). */
function showsExactly(button: Element, words: readonly string[]): boolean {
  const shown = tidyText(button.textContent).toLowerCase();
  return shown.length > 0 && words.includes(shown);
}

/** A button nested inside another counts as that one button. */
function outermostButtons(buttons: HTMLElement[]): HTMLElement[] {
  return buttons.filter(button => !buttons.some(other => other !== button && other.contains(button)));
}

/** The next worded button after the given one, taken as Decline when no word matched. */
function buttonAfter(buttons: HTMLElement[], button: HTMLElement): HTMLElement | null {
  const position = buttons.indexOf(button);
  const laterButtons = buttons.slice(position + 1);
  return laterButtons.find(later => tidyText(later.textContent).length > 0) ?? null;
}

/** Whether this button approves a request, going by its words alone. Used to find cards on an unfamiliar layout. */
export function saysApprove(button: Element): boolean {
  return showsExactly(button, APPROVE_WORDS) || labelSaysOneOf(labelOf(button), APPROVE_WORDS);
}
