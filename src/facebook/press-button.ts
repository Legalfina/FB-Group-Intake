const CHECK_EVERY_MS = 250;

/**
 * Presses a card's Approve or Decline button and waits until Facebook has acted on it.
 *
 * Facebook answers a press by removing the card, or by swapping its buttons for a note ("Approved"). Either way
 * the pressed button leaves the page, and that is what counts as done. A button that is still there after the
 * wait means the press did not go through (Facebook showed an error, or asked something first).
 *
 * @param timeoutMs  how long Facebook gets to take the person off the list
 */
export async function pressAndConfirm(button: HTMLElement, timeoutMs: number): Promise<boolean> {
  button.scrollIntoView({ block: 'center', behavior: 'auto' });
  button.click();

  const giveUpAt = Date.now() + timeoutMs;
  while (Date.now() < giveUpAt) {
    await wait(Math.min(CHECK_EVERY_MS, timeoutMs));
    const isGone = !button.isConnected;
    if (isGone) {
      return true;
    }
  }

  // Still on the page after the whole wait. A button Facebook switched off was taken (the card is only slow to
  // leave); one that can still be pressed was not.
  return isSwitchedOff(button);
}

function isSwitchedOff(button: HTMLElement): boolean {
  return button.getAttribute('aria-disabled') === 'true' || button.hasAttribute('disabled');
}

export function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}
