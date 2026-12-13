// The background worker: answers the page script's requests. It holds no state of its own (the browser may stop
// and restart it at any time); everything it needs is read from storage per request.
import type { Message } from '../shared/messages';
import { markApproved, resendHistoryEntry, savePerson } from './save-person';

chrome.runtime.onMessage.addListener((message: Message, sender, sendAnswer) => {
  answer(message, sender).then(sendAnswer);
  // Returning true tells the browser the answer comes later, once the promise above settles.
  return true;
});

/**
 * Whatever reads and writes the history goes through here, one at a time, even when two tabs ask at once: two saves
 * of the same person side by side would each find no earlier save and both send them; two history writes side by
 * side would each drop the other's entry.
 */
let lastInLine: Promise<unknown> = Promise.resolve();

function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const result = lastInLine.then(work, work);
  lastInLine = result.catch(() => undefined);
  return result;
}

async function answer(message: Message, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (message.type) {
    case 'savePerson':
      return oneAtATime(() => savePerson(message.groupKey, message.request));
    case 'markApproved':
      return oneAtATime(() => markApproved(message.historyId));
    case 'resendEntry':
      return oneAtATime(() => resendHistoryEntry(message.historyId));
    case 'openOptions':
      return openOptions(message.groupKey);
    case 'openPopup':
      return openPopupOver(sender.tab);
  }
}

/**
 * Opens the toolbar popup over the tab that asked. The popup shows the group in the window's active tab, so a tab in
 * the background (a group opened with a middle click) gets nothing: it asks again once the owner switches to it.
 */
async function openPopupOver(tab: chrome.tabs.Tab | undefined): Promise<void> {
  const isTabInFront = tab?.active === true;
  if (!tab || !isTabInFront) {
    return;
  }
  try {
    await chrome.action.openPopup({ windowId: tab.windowId });
  } catch {
    // Chrome before 127 does not let an extension open its popup, and no Chrome opens one over a minimized window.
    // Nothing is lost: the toolbar button opens the same popup.
  }
}

async function openOptions(groupKey: string | undefined): Promise<void> {
  const optionsPage = chrome.runtime.getURL('options.html');
  const address = groupKey ? `${optionsPage}#group=${encodeURIComponent(groupKey)}` : optionsPage;
  await chrome.tabs.create({ url: address });
}

// A first install opens the settings, which explain the one thing to do next: visit a group's member requests.
chrome.runtime.onInstalled.addListener(details => {
  if (details.reason === chrome.runtime.OnInstalledReason.INSTALL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
  }
});
