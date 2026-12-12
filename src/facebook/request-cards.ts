import { findActionButtons, saysApprove } from './action-buttons';
import { buttonsIn } from './dom-text';

/** Links that lead to a person: /groups/123/user/456/, /profile.php?id=456, /people/Name/456. */
const PERSON_LINK_SELECTOR = 'a[href*="/user/"], a[href*="profile.php"], a[href*="/people/"]';

export function personLinksIn(root: ParentNode): HTMLAnchorElement[] {
  return Array.from(root.querySelectorAll<HTMLAnchorElement>(PERSON_LINK_SELECTOR));
}

/**
 * Every member request card on the page, top to bottom.
 *
 * Facebook marks each request as an "article" for screen readers, which is the steadiest thing about the page, so
 * that is tried first. If a redesign drops it, the cards are found from their Approve buttons instead.
 */
export function findRequestCards(root: ParentNode): HTMLElement[] {
  const cardsByRole = findCardsByArticleRole(root);
  if (cardsByRole.length > 0) {
    return cardsByRole;
  }
  return findCardsFromApproveButtons(root);
}

function findCardsByArticleRole(root: ParentNode): HTMLElement[] {
  const articles = Array.from(root.querySelectorAll<HTMLElement>('[role="article"]'));
  return articles.filter(article => {
    const isOutermostArticle = article.parentElement?.closest('[role="article"]') == null;
    return isOutermostArticle && looksLikeRequestCard(article);
  });
}

/** A request card names a person and offers Approve and Decline. A post or a comment (also "articles") does not. */
function looksLikeRequestCard(element: Element): boolean {
  const namesAPerson = personLinksIn(element).length > 0;
  const actionButtons = findActionButtons(element);
  const offersApproveAndDecline = actionButtons != null && actionButtons.decline != null;
  return namesAPerson && offersApproveAndDecline;
}

/**
 * Layouts without articles: start at each Approve button and climb to the biggest box that still holds only that
 * one Approve button. That box is the person's card. "Approve all" climbs to a box with no person in it, so it is
 * dropped.
 */
function findCardsFromApproveButtons(root: ParentNode): HTMLElement[] {
  const approveButtons = buttonsIn(root).filter(saysApprove);
  const cards: HTMLElement[] = [];

  for (const approveButton of approveButtons) {
    const card = biggestBoxWithOnlyThisApproveButton(approveButton);
    const isNewCard = !cards.includes(card);
    if (isNewCard && looksLikeRequestCard(card)) {
      cards.push(card);
    }
  }
  return cards;
}

function biggestBoxWithOnlyThisApproveButton(approveButton: HTMLElement): HTMLElement {
  let box = approveButton;
  while (box.parentElement && isStillOneCard(box.parentElement)) {
    box = box.parentElement;
  }
  return box;
}

/**
 * Whether a box is still inside one person's card. With a single request on the page there is no second Approve
 * button to stop the climb, so it also stops at the page's own landmarks and as soon as a second person shows up.
 */
function isStillOneCard(box: Element): boolean {
  const isPageLandmark = box.matches('body, html, [role="main"], [role="feed"]');
  const holdsOneApproveButton = countApproveButtons(box) === 1;
  const peopleNamed = new Set(personLinksIn(box).map(link => personKeyOf(link.getAttribute('href') ?? '')));
  const namesAtMostOnePerson = peopleNamed.size <= 1;
  return !isPageLandmark && holdsOneApproveButton && namesAtMostOnePerson;
}

/** What tells two people's links apart: the address without its tracking query ("/groups/1/user/2"). */
function personKeyOf(href: string): string {
  const numericId = /[?&]id=(\d+)/.exec(href)?.[1];
  if (numericId) {
    return numericId;
  }
  const addressWithoutQuery = href.split('?')[0] ?? href;
  return addressWithoutQuery.replace(/\/+$/, '');
}

function countApproveButtons(element: Element): number {
  return buttonsIn(element).filter(saysApprove).length;
}
