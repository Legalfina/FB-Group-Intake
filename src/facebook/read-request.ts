import type { MemberRequest, QuestionAnswer } from '../shared/types';
import { buttonsIn, labelOf, textPiecesIn, tidyText } from './dom-text';
import { personLinksIn } from './request-cards';

/**
 * Reads one member request card into plain data.
 *
 * @param card     the card element (see request-cards.ts)
 * @param pageUrl  the page's address, to turn the person's relative link into a full one
 */
export function readMemberRequest(card: Element, pageUrl: string): MemberRequest {
  const personLink = firstPersonLinkWithAName(card);
  const profileAddress = personLink?.getAttribute('href') ?? '';

  return {
    name: personLink ? labelOf(personLink) : '',
    userId: userIdIn(profileAddress),
    profileUrl: fullProfileUrl(profileAddress, pageUrl),
    answers: readAnswers(card),
    details: readDetails(card),
    requestedAgo: readRequestedAgo(card)
  };
}

function firstPersonLinkWithAName(card: Element): HTMLAnchorElement | null {
  const personLinks = personLinksIn(card);
  // The picture's link comes first and is named only through its label; the name's own link holds the name as text.
  const linkShowingTheName = personLinks.find(link => tidyText(link.textContent).length > 0);
  const linkNamedByLabel = personLinks.find(link => labelOf(link).length > 0);
  return linkShowingTheName ?? linkNamedByLabel ?? null;
}

function userIdIn(profileAddress: string): string {
  const idInGroupLink = /\/user\/(\d+)/.exec(profileAddress)?.[1];
  const idInProfileLink = /[?&]id=(\d+)/.exec(profileAddress)?.[1];
  const idInPeopleLink = /\/people\/[^/]+\/(\d+)/.exec(profileAddress)?.[1];
  return idInGroupLink ?? idInProfileLink ?? idInPeopleLink ?? '';
}

function fullProfileUrl(profileAddress: string, pageUrl: string): string {
  if (profileAddress.length === 0) {
    return '';
  }
  try {
    const url = new URL(profileAddress, pageUrl);
    const numericId = url.searchParams.get('id');
    // Facebook adds tracking to every link. Only profile.php needs its query (the id); everything else is dropped.
    url.search = numericId && url.pathname.includes('profile.php') ? `?id=${numericId}` : '';
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

// ---- Questions and answers ----------------------------------------------------------------------------------------

function readAnswers(card: Element): QuestionAnswer[] {
  const answersFromList = readAnswersFromListItems(card);
  if (answersFromList.length > 0) {
    return answersFromList;
  }
  return readAnswersFromQuestionMarks(card);
}

/** Today's layout: one <li> per question, the question first and the answer after it. */
function readAnswersFromListItems(card: Element): QuestionAnswer[] {
  const listItems = Array.from(card.querySelectorAll('ul > li, ol > li'));
  const answers: QuestionAnswer[] = [];

  for (const listItem of listItems) {
    const pieces = textPiecesIn(listItem);
    const question = pieces[0];
    if (!question) {
      continue;
    }
    const answer = pieces.slice(1).join('\n');
    answers.push({ question, answer });
  }
  return answers;
}

/**
 * A layout with no list: every piece of text that ends in a question mark is a question, and the text after it is
 * its answer (unless that is the next question, which means this one was skipped).
 */
function readAnswersFromQuestionMarks(card: Element): QuestionAnswer[] {
  const buttonLabels = new Set(buttonsIn(card).map(button => tidyText(button.textContent)));
  const pieces = textPiecesIn(card).filter(piece => !buttonLabels.has(piece));
  const answers: QuestionAnswer[] = [];

  for (let position = 0; position < pieces.length; position++) {
    const piece = pieces[position] ?? '';
    if (!endsWithQuestionMark(piece)) {
      continue;
    }
    const nextPiece = pieces[position + 1] ?? '';
    const nextIsAnotherQuestion = endsWithQuestionMark(nextPiece);
    answers.push({ question: piece, answer: nextIsAnotherQuestion ? '' : nextPiece });
  }
  return answers;
}

function endsWithQuestionMark(text: string): boolean {
  // The Latin, Arabic (U+061F), Greek (U+037E) and full-width (U+FF1F: Chinese, Japanese) question marks.
  return /[?؟;？]$/.test(text.trim());
}

// ---- The card's other facts ---------------------------------------------------------------------------------------

/** "12 groups", "Joined Facebook 4 years ago", "Lives in Fresno, California". */
function readDetails(card: Element): string[] {
  const detailItems = Array.from(card.querySelectorAll('[role="listitem"]'));
  return detailItems.map(item => tidyText(item.textContent)).filter(text => text.length > 0);
}

/** Facebook writes times as <abbr>: the first one outside the details list is when the person asked to join. */
function readRequestedAgo(card: Element): string {
  const times = Array.from(card.querySelectorAll('abbr'));
  const requestTime = times.find(time => time.closest('[role="listitem"]') == null);
  return requestTime ? labelOf(requestTime) : '';
}
