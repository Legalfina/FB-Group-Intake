// Opens the toolbar popup when the tab arrives at a Facebook group, so the owner can add the group (or open its
// settings, when it is added already) without looking for the extension's button.
import { groupPageOf } from '../facebook/page-info';
import { sendMessage } from '../shared/messages';

/**
 * Told every address the tab shows (Facebook changes its address without reloading, so content-script.ts checks it
 * every second). Arriving at a group asks for the popup once; moving around inside the same group (a post, the
 * member requests) does not ask again, and coming back to it from elsewhere on Facebook does.
 */
export class GroupVisits {
  /** The group the tab was on at the last check, or null when it was not on a group. */
  private groupKeyBefore: string | null = null;
  /** Set while the popup waits for this tab to come to the front. */
  private stopWaitingForTab: (() => void) | undefined;

  follow(pageUrl: string): void {
    const groupKeyNow = groupPageOf(pageUrl)?.groupKey ?? null;
    const isSameGroupAsBefore = groupKeyNow === this.groupKeyBefore;
    if (isSameGroupAsBefore) {
      return;
    }

    // The tab left the group it was waiting to show the popup for: that popup is no longer wanted.
    this.stopWaitingForTab?.();
    this.stopWaitingForTab = undefined;
    this.groupKeyBefore = groupKeyNow;

    const hasArrivedAtGroup = groupKeyNow != null;
    if (hasArrivedAtGroup) {
      this.askForPopupOnceTabIsInFront();
    }
  }

  /** The popup shows over the window's front tab, so a group opened in a background tab waits until it is shown. */
  private askForPopupOnceTabIsInFront(): void {
    if (document.visibilityState === 'visible') {
      askForPopup();
      return;
    }

    const onVisibilityChange = (): void => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      stopWaiting();
      askForPopup();
    };
    const stopWaiting = (): void => document.removeEventListener('visibilitychange', onVisibilityChange);

    document.addEventListener('visibilitychange', onVisibilityChange);
    this.stopWaitingForTab = stopWaiting;
  }
}

function askForPopup(): void {
  try {
    sendMessage({ type: 'openPopup' }).catch(() => undefined);
  } catch {
    // The extension was updated or reloaded since this page loaded: this page script can no longer reach it, and
    // there is no popup to show until the page is reloaded.
  }
}
