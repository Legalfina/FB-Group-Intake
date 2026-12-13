// Which Facebook group the tab under the popup shows, read from the tab's address and title. The extension may read
// those only for Facebook's own tabs (its one host permission): for any other tab both are blank, and the popup
// shows just the owner's groups.
import { useEffect, useState } from 'preact/hooks';
import { groupNameFromTitle, groupPageOf } from '../facebook/page-info';

export interface GroupInTab {
  groupKey: string;
  /** The group's name as the tab's title gives it, or its key while the title does not name it yet. */
  name: string;
}

export function groupInTab(tab: Pick<chrome.tabs.Tab, 'url' | 'title'>): GroupInTab | null {
  const groupPage = groupPageOf(tab.url ?? '');
  if (!groupPage) {
    return null;
  }

  const nameFromTitle = groupNameFromTitle(tab.title ?? '');
  // While Facebook is still drawing the page, its title is only "Facebook".
  const titleNamesTheGroup = nameFromTitle.length > 0 && nameFromTitle.toLowerCase() !== 'facebook';
  return { groupKey: groupPage.groupKey, name: titleNamesTheGroup ? nameFromTitle : groupPage.groupKey };
}

export interface TabLookup {
  /** The group in the window's front tab, or null when that tab is not a Facebook group. */
  group: GroupInTab | null;
  /** False until the browser has said which tab is in front. */
  isLoaded: boolean;
}

/**
 * The group in the window's front tab. Followed while the popup is open: Facebook names the group in the title a
 * moment after the address changes, and the popup may open in between.
 */
export function useGroupInTab(): TabLookup {
  const [lookup, setLookup] = useState<TabLookup>({ group: null, isLoaded: false });

  useEffect(() => {
    let frontTabId: number | undefined;

    const followTab = (changedTabId: number, _change: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab): void => {
      if (changedTabId === frontTabId) {
        setLookup({ group: groupInTab(tab), isLoaded: true });
      }
    };
    chrome.tabs.onUpdated.addListener(followTab);

    void chrome.tabs.query({ active: true, currentWindow: true }).then(([frontTab]) => {
      frontTabId = frontTab?.id;
      setLookup({ group: frontTab ? groupInTab(frontTab) : null, isLoaded: true });
    });

    return () => chrome.tabs.onUpdated.removeListener(followTab);
  }, []);

  return lookup;
}
