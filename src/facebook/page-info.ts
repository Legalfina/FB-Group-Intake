import { tidyText } from './dom-text';

/**
 * The address endings Facebook has used for a group's member requests page. If Facebook moves the page again, add
 * the new ending here.
 */
const MEMBER_REQUEST_PAGE_NAMES = ['member-requests', 'member_requests', 'participant_requests', 'membership_requests', 'requests'];

/**
 * The names after /groups/ that are Facebook's pages about groups in general (your feed of groups, the ones to
 * discover, a new group...), not one group. If Facebook adds another, add it here.
 */
const FACEBOOK_GROUPS_SECTIONS = ['feed', 'discover', 'joins', 'create', 'notifications', 'search', 'browse', 'your_groups', 'category', 'invites'];

export interface GroupPage {
  /** The group's number or short name, as written in the address. */
  groupKey: string;
}

/** The parts of a Facebook address's path ("/groups/123/member-requests" gives three), or null for other sites. */
function facebookPathParts(pageUrl: string): string[] | null {
  let url: URL;
  try {
    url = new URL(pageUrl);
  } catch {
    return null;
  }

  const isFacebook = url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com');
  if (!isFacebook) {
    return null;
  }
  return url.pathname.split('/').filter(part => part.length > 0);
}

/** The group this address is a page of (its front page, a post, its member requests...), or null for any other page. */
export function groupPageOf(pageUrl: string): GroupPage | null {
  const pathParts = facebookPathParts(pageUrl) ?? [];
  const [section, groupKey] = pathParts;
  const isUnderGroups = section === 'groups' && groupKey != null && groupKey.length > 0;
  if (!isUnderGroups) {
    return null;
  }

  const isFacebooksOwnSection = FACEBOOK_GROUPS_SECTIONS.includes(groupKey.toLowerCase());
  if (isFacebooksOwnSection) {
    return null;
  }
  return { groupKey: decodeURIComponent(groupKey) };
}

/** The group whose member requests page this address is, or null for every other Facebook page. */
export function memberRequestsPageOf(pageUrl: string): GroupPage | null {
  const groupPage = groupPageOf(pageUrl);
  const pageName = facebookPathParts(pageUrl)?.[2];
  const isMemberRequestsPage = pageName != null && MEMBER_REQUEST_PAGE_NAMES.includes(pageName);

  if (!groupPage || !isMemberRequestsPage) {
    return null;
  }
  return groupPage;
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
