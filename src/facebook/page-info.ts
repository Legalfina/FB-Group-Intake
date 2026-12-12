import { tidyText } from './dom-text';

/**
 * The address endings Facebook has used for a group's member requests page. If Facebook moves the page again, add
 * the new ending here.
 */
const MEMBER_REQUEST_PAGE_NAMES = ['member-requests', 'member_requests', 'participant_requests', 'membership_requests', 'requests'];

export interface GroupPage {
  /** The group's number or short name, as written in the address. */
  groupKey: string;
}

/** The group whose member requests page this address is, or null for every other Facebook page. */
export function memberRequestsPageOf(pageUrl: string): GroupPage | null {
  let url: URL;
  try {
    url = new URL(pageUrl);
  } catch {
    return null;
  }

  const isFacebook = url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com');
  const pathParts = url.pathname.split('/').filter(part => part.length > 0);
  const [section, groupKey, pageName] = pathParts;
  const isGroupPage = section === 'groups' && groupKey != null && groupKey.length > 0;
  const isMemberRequestsPage = pageName != null && MEMBER_REQUEST_PAGE_NAMES.includes(pageName);

  if (!isFacebook || !isGroupPage || !isMemberRequestsPage) {
    return null;
  }
  return { groupKey: decodeURIComponent(groupKey) };
}

/** The group's name, read from the tab's title: "(3) My Group Name | Facebook". */
export function groupNameFromTitle(pageTitle: string): string {
  const withoutUnreadCount = pageTitle.replace(/^\(\d+\+?\)\s*/, '');
  const withoutSiteName = withoutUnreadCount.replace(/\s*[|\-–]\s*Facebook\s*$/i, '');
  return tidyText(withoutSiteName);
}

/** Whether Facebook itself is in dark mode (its own switch, which may differ from the computer's). */
export function facebookIsDark(page: Document): boolean {
  const root = page.documentElement;
  if (root.classList.contains('__fb-dark-mode')) {
    return true;
  }
  if (root.classList.contains('__fb-light-mode')) {
    return false;
  }
  return isDarkColor(pageBackgroundColor(page));
}

/** Falls back to looking at the page's own background when Facebook's mode classes are gone. */
function pageBackgroundColor(page: Document): string {
  const view = page.defaultView;
  if (!view || !page.body) {
    return '';
  }
  return view.getComputedStyle(page.body).backgroundColor;
}

function isDarkColor(cssColor: string): boolean {
  const channels = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(cssColor);
  if (!channels) {
    return false;
  }
  const red = Number(channels[1]);
  const green = Number(channels[2]);
  const blue = Number(channels[3]);
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
  return brightness < 128;
}
