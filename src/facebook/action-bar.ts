// A request card's action bar: the row that holds its Approve and Decline buttons (and usually "More options").
// Our own Save & approve button goes in it, first, and Facebook's two buttons are made only as wide as their words
// so all of them fit.
//
// Like the rest of this folder, nothing here looks at class names: the bar is found from the buttons
// findActionButtons finds, and the only thing changed on Facebook's elements is a handful of inline width styles,
// which can be taken off again.
import { findActionButtons } from './action-buttons';
import { personLinksIn } from './request-cards';

export interface ActionBar {
  /** The smallest element that holds both Approve and Decline. */
  bar: HTMLElement;
  /** The bar's own child that holds Approve: our button goes right before it. */
  approveSlot: HTMLElement;
  approve: HTMLElement;
  decline: HTMLElement;
}

/**
 * The card's action bar, or null when the card has no recognizable one: no Decline button, or Approve and Decline
 * so far apart that the only box holding both is the card itself (or a box that also names the person).
 */
export function findActionBar(card: HTMLElement): ActionBar | null {
  const buttons = findActionButtons(card);
  const decline = buttons?.decline;
  if (!buttons || !decline) {
    return null;
  }

  const bar = smallestBoxHoldingBoth(buttons.approve, decline);
  if (!bar) {
    return null;
  }
  const isInsideTheCard = bar !== card && card.contains(bar);
  // A box that also holds the person's name is the card's header or the card itself, not a row of buttons.
  const holdsOnlyActions = personLinksIn(bar).length === 0;
  if (!isInsideTheCard || !holdsOnlyActions) {
    return null;
  }

  const approveSlot = childOfBoxHolding(bar, buttons.approve);
  return { bar, approveSlot, approve: buttons.approve, decline };
}

function smallestBoxHoldingBoth(first: HTMLElement, second: HTMLElement): HTMLElement | null {
  let box = first.parentElement;
  while (box && !box.contains(second)) {
    box = box.parentElement;
  }
  return box;
}

/** The direct child of `box` that `element` sits in (the element itself when it is a direct child). */
function childOfBoxHolding(box: HTMLElement, element: HTMLElement): HTMLElement {
  let child = element;
  while (child.parentElement && child.parentElement !== box) {
    child = child.parentElement;
  }
  return child;
}

// ---- Making Approve and Decline only as wide as their words ---------------------------------------------------------

/** Marks the elements whose styles we changed, so they can be put back. */
const FITTED_MARK = 'data-fb-group-intake-fitted';

/**
 * Facebook stretches Approve and Decline to a fixed width (by a minimum width, or by letting them grow to fill the
 * bar). These take that away from the buttons and from every box between a button and the bar.
 */
const FIT_TO_WORDS: Record<string, string> = {
  'min-width': '0px',
  'width': 'auto',
  'flex-grow': '0',
  'flex-shrink': '0',
  'flex-basis': 'auto'
};

/**
 * The bar itself keeps its place but may grow to hold our button too, and keeps the buttons at its far end, where
 * Facebook draws them.
 */
const BAR_STYLES: Record<string, string> = {
  'width': 'auto',
  'flex-basis': 'auto',
  'justify-content': 'flex-end'
};

/** Makes Approve and Decline only as wide as their words. Safe to call on every redraw: it changes nothing twice. */
export function fitActionButtonsToWords(actionBar: ActionBar): void {
  setImportantStyles(actionBar.bar, BAR_STYLES);
  for (const button of [actionBar.approve, actionBar.decline]) {
    for (const box of boxesFromButtonToBar(button, actionBar.bar)) {
      setImportantStyles(box, FIT_TO_WORDS);
    }
  }
}

/** Takes our width styles off every element of the card they were put on: Facebook's own look again. */
export function unfitActionButtons(card: HTMLElement): void {
  const fittedElements = Array.from(card.querySelectorAll<HTMLElement>(`[${FITTED_MARK}]`));
  const propertiesWeSet = new Set([...Object.keys(FIT_TO_WORDS), ...Object.keys(BAR_STYLES)]);
  for (const element of fittedElements) {
    for (const property of propertiesWeSet) {
      element.style.removeProperty(property);
    }
    element.removeAttribute(FITTED_MARK);
  }
}

/** The button and each box around it, up to (not including) the bar. */
function boxesFromButtonToBar(button: HTMLElement, bar: HTMLElement): HTMLElement[] {
  const boxes: HTMLElement[] = [];
  let box: HTMLElement | null = button;
  while (box && box !== bar) {
    boxes.push(box);
    box = box.parentElement;
  }
  return boxes;
}

function setImportantStyles(element: HTMLElement, styles: Record<string, string>): void {
  for (const [property, value] of Object.entries(styles)) {
    const isAlreadySet = element.style.getPropertyValue(property) === value && element.style.getPropertyPriority(property) === 'important';
    if (!isAlreadySet) {
      element.style.setProperty(property, value, 'important');
    }
  }
  if (!element.hasAttribute(FITTED_MARK)) {
    element.setAttribute(FITTED_MARK, '');
  }
}
