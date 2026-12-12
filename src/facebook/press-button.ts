const CHECK_EVERY_MS = 250;

/**
 * Presses a card's Approve or Decline button and waits until Facebook has acted on it.
 *
 * Done means the person no longer has a request card with Approve and Decline on the page (`isStillPending` says
 * so): Facebook takes the card away, or swaps its buttons for a note. The button leaving the page is NOT enough on
 * its own, because Facebook also redraws a card that is still pending (after an error, or for no reason at all).
 *
 * @param timeoutMs       how long Facebook gets to act on the press
 * @param isStillPending  asks the live page whether the person is still waiting to be approved
 */
export async function pressAndConfirm(button: HTMLElement, timeoutMs: number, isStillPending: () => boolean): Promise<boolean> {
  // A button no longer on the page belongs to a card Facebook has redrawn: pressing it would do nothing.
  if (!button.isConnected) {
    return false;
  }
  button.scrollIntoView({ block: 'center', behavior: 'auto' });
  button.click();

  // Looked at once more after the deadline, because a hidden tab's timers can be held back far longer than asked:
  // the first look may come after the deadline has passed.
  const giveUpAt = Date.now() + timeoutMs;
  do {
    await wait(Math.min(CHECK_EVERY_MS, timeoutMs));
    if (!isStillPending()) {
      return true;
    }
  } while (Date.now() < giveUpAt);
  return !isStillPending();
}

export function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}
