// The group's own picture, for the options page: found on its member requests page (the small square at the top left,
// beside the group's name) and kept as a data: address. Facebook's picture addresses are signed and stop working
// after a few weeks, so the picture itself is kept, not its address.
import { groupNameFromTitle, groupPageOf } from './page-info';

/** A group picture is a small thumbnail (about 3 KB). Anything far bigger is not the thumbnail, and is not kept. */
const LARGEST_PICTURE_BYTES = 100_000;

/** Links on the page are read as Facebook's own: the page script only ever runs there. */
const FACEBOOK_HOME = 'https://www.facebook.com/';

/**
 * The group a link goes to, when it goes to a group's front page ("/groups/my.group/"). Null for every other link,
 * including a group's inner pages and the people in it ("/groups/123/user/456/").
 */
function groupKeyOfFrontPageLink(link: HTMLAnchorElement): string | null {
  let url: URL;
  try {
    url = new URL(link.getAttribute('href') ?? '', FACEBOOK_HOME);
  } catch {
    return null;
  }
  const pathParts = url.pathname.split('/').filter(part => part.length > 0);
  const isFrontPage = pathParts.length === 2;
  return isFrontPage ? (groupPageOf(url.href)?.groupKey ?? null) : null;
}

/** The address of the first picture inside an element: Facebook draws group pictures as an SVG <image>, or an <img>. */
function pictureAddressInside(element: Element): string | null {
  const svgImage = element.querySelector('image');
  const svgImageAddress = svgImage?.getAttribute('xlink:href') ?? svgImage?.getAttribute('href');
  if (svgImageAddress) {
    return svgImageAddress;
  }
  return element.querySelector('img')?.getAttribute('src') || null;
}

/**
 * The address of the group's picture on this page, or null when the page does not show it (yet). The picture is a
 * link to the group's front page, labeled with the group's name. The page may name the group by its number while the
 * link uses its short name (or the other way around), so the label is checked as well as the address.
 */
export function groupPictureAddress(page: Document, groupKey: string): string | null {
  const groupName = groupNameFromTitle(page.title).toLowerCase();

  for (const link of Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
    const linkedGroupKey = groupKeyOfFrontPageLink(link);
    if (linkedGroupKey == null) {
      continue;
    }
    const isSameKey = linkedGroupKey.toLowerCase() === groupKey.toLowerCase();
    const label = (link.getAttribute('aria-label') ?? '').trim().toLowerCase();
    const isSameName = groupName.length > 0 && label === groupName;
    if (!isSameKey && !isSameName) {
      continue;
    }

    const address = pictureAddressInside(link);
    if (address) {
      return address;
    }
  }
  return null;
}

/** Reads a picture into a data: address. */
function asDataAddress(picture: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(picture);
  });
}

/**
 * Downloads the picture at this address and returns it as a data: address, or null when that did not work (or it is
 * not a small picture). Facebook's picture server allows this from Facebook's own pages, where the page script runs.
 */
export async function downloadPicture(address: string): Promise<string | null> {
  try {
    const response = await fetch(address, { credentials: 'omit' });
    if (!response.ok) {
      return null;
    }
    const picture = await response.blob();
    const isPicture = picture.type.startsWith('image/');
    const isSmallEnough = picture.size > 0 && picture.size <= LARGEST_PICTURE_BYTES;
    if (!isPicture || !isSmallEnough) {
      return null;
    }
    return await asDataAddress(picture);
  } catch {
    // Offline, or Facebook's picture server said no: the options page keeps showing the name's first letter.
    return null;
  }
}
