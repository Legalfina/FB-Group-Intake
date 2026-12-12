// Reading Facebook's member requests page. These tests are the safety net for Facebook redesigns: when the page
// changes, add the new layout to test/fixtures (made-up people only) and make it pass here.
import { describe, expect, it } from 'vitest';
import { findActionButtons } from '../../src/facebook/action-buttons';
import { facebookIsDark, groupNameFromTitle, memberRequestsPageOf } from '../../src/facebook/page-info';
import { pressAndConfirm } from '../../src/facebook/press-button';
import { readMemberRequest } from '../../src/facebook/read-request';
import { findRequestCards } from '../../src/facebook/request-cards';
import { GROUP_PAGE_URL, loadPage } from '../support/fixtures';

const Q_CASE = 'Do you have a divorce/custody/support case in California?';
const Q_EMAIL = 'What is your email address?';
const Q_CITY = 'What City and State are you in?';

describe('the 2026 desktop layout', () => {
  it('finds one card per person and leaves "Approve all" alone', () => {
    loadPage('member-requests-2026.html');
    const cards = findRequestCards(document);
    expect(cards).toHaveLength(3);
    expect(cards.every(card => card.getAttribute('role') === 'article')).toBe(true);
  });

  it('reads a person: name, id, profile link, answers, details, when they asked', () => {
    loadPage('member-requests-2026.html');
    const [firstCard] = findRequestCards(document);
    const request = readMemberRequest(firstCard!, GROUP_PAGE_URL);

    expect(request).toEqual({
      name: 'Jordan Sample',
      userId: '100000000000001',
      profileUrl: 'https://www.facebook.com/groups/1234567890/user/100000000000001/',
      answers: [
        { question: Q_CASE, answer: 'Child Custody' },
        { question: Q_EMAIL, answer: 'jordan.sample@example.com' },
        { question: Q_CITY, answer: 'springfield ca' }
      ],
      details: ['6 friends', '23 groups', 'Joined Facebook a year ago'],
      requestedAgo: '3 weeks ago'
    });
  });

  it('lists only the questions a person answered', () => {
    loadPage('member-requests-2026.html');
    const secondCard = findRequestCards(document)[1]!;
    const request = readMemberRequest(secondCard, GROUP_PAGE_URL);
    expect(request.answers).toEqual([{ question: Q_CASE, answer: 'No' }]);
  });

  it('keeps names with apostrophes and hyphens whole', () => {
    loadPage('member-requests-2026.html');
    const thirdCard = findRequestCards(document)[2]!;
    expect(readMemberRequest(thirdCard, GROUP_PAGE_URL).name).toBe("Riley O'Example-Tester");
  });

  it("finds each card's own Approve and Decline buttons", () => {
    loadPage('member-requests-2026.html');
    const [firstCard] = findRequestCards(document);
    const buttons = findActionButtons(firstCard!);
    expect(buttons?.approve.getAttribute('aria-label')).toBe('Approve Jordan Sample');
    expect(buttons?.decline?.getAttribute('aria-label')).toBe('Decline Jordan Sample');
  });
});

describe('a name that contains a button word', () => {
  it('never takes the Approve button for Decline', () => {
    loadPage('member-requests-2026.html');
    // "Tolak" is Indonesian for "decline": the Approve button's label now ends in a decline word.
    const card = findRequestCards(document)[0]!;
    for (const element of Array.from(card.querySelectorAll('[aria-label]'))) {
      element.setAttribute('aria-label', (element.getAttribute('aria-label') ?? '').replace('Jordan Sample', 'Rafael Tolak'));
    }
    const buttons = findActionButtons(card);
    expect(buttons?.approve.getAttribute('aria-label')).toBe('Approve Rafael Tolak');
    expect(buttons?.decline?.getAttribute('aria-label')).toBe('Decline Rafael Tolak');
  });
});

describe('pressing a button', () => {
  // jsdom has no layout, so it has no scrolling either.
  Element.prototype.scrollIntoView = () => undefined;

  it('still sees a done approval when the first look comes after the deadline (a hidden tab holds timers back)', async () => {
    const button = document.createElement('button');
    document.body.append(button);
    let isPending = true;
    button.addEventListener('click', () => {
      isPending = false;
      button.remove();
    });
    // A deadline of 0: the only look happens after it, as in a throttled background tab.
    expect(await pressAndConfirm(button, 0, () => isPending)).toBe(true);
  });

  it('refuses to press a button that is no longer on the page', async () => {
    const detached = document.createElement('button');
    expect(await pressAndConfirm(detached, 0, () => true)).toBe(false);
  });
});

describe('Facebook in another language', () => {
  it('finds the card and its buttons in Spanish', () => {
    loadPage('member-requests-spanish.html');
    const cards = findRequestCards(document);
    expect(cards).toHaveLength(1);

    const buttons = findActionButtons(cards[0]!);
    expect(buttons?.approve.getAttribute('aria-label')).toBe('Aprobar Alex Ejemplo');
    expect(buttons?.decline?.getAttribute('aria-label')).toBe('Rechazar Alex Ejemplo');

    const request = readMemberRequest(cards[0]!, GROUP_PAGE_URL);
    expect(request.name).toBe('Alex Ejemplo');
    expect(request.answers).toEqual([{ question: '¿Cuál es tu correo electrónico?', answer: 'alex.ejemplo@example.com' }]);
  });

  it('falls back to button order in a language it has no words for', () => {
    loadPage('member-requests-spanish.html');
    // Rewrite the buttons into a made-up language: only their position can identify them now.
    for (const button of Array.from(document.querySelectorAll('[role="button"]'))) {
      const label = button.getAttribute('aria-label') ?? '';
      button.setAttribute('aria-label', label.replace('Aprobar', 'Zorp').replace('Rechazar', 'Blip'));
      const words = button.querySelector('span span');
      if (words) {
        words.textContent = (words.textContent ?? '').replace('Aprobar', 'Zorp').replace('Rechazar', 'Blip');
      }
    }
    const cards = findRequestCards(document);
    expect(cards).toHaveLength(1);
    const buttons = findActionButtons(cards[0]!);
    expect(buttons?.approve.textContent).toContain('Zorp');
    expect(buttons?.decline?.textContent).toContain('Blip');
  });
});

describe('a redesign with no articles and no lists', () => {
  it('finds the cards from their Approve buttons', () => {
    loadPage('member-requests-no-articles.html');
    const cards = findRequestCards(document);
    expect(cards).toHaveLength(2);
    expect(cards.every(card => card.tagName === 'SECTION')).toBe(true);
  });

  it('reads answers from question marks, and a skipped question as empty', () => {
    loadPage('member-requests-no-articles.html');
    const [first, second] = findRequestCards(document);

    const firstRequest = readMemberRequest(first!, GROUP_PAGE_URL);
    expect(firstRequest.name).toBe('Jordan Sample');
    expect(firstRequest.userId).toBe('100000000000001');
    expect(firstRequest.profileUrl).toBe('https://www.facebook.com/profile.php?id=100000000000001');
    expect(firstRequest.answers).toEqual([
      { question: Q_CASE, answer: 'Child Custody' },
      { question: Q_EMAIL, answer: 'jordan.sample@example.com' },
      { question: Q_CITY, answer: 'springfield ca' }
    ]);

    const secondRequest = readMemberRequest(second!, GROUP_PAGE_URL);
    expect(secondRequest.answers).toEqual([
      { question: Q_CASE, answer: 'Divorce & Support' },
      { question: Q_EMAIL, answer: '' },
      { question: Q_CITY, answer: 'Fresno, CA' }
    ]);
  });

  it('still finds a lone request when there is no second card to compare with', () => {
    loadPage('member-requests-no-articles.html');
    document.querySelectorAll('section.request')[1]!.remove();
    document.querySelector('.bulk')!.remove();
    const cards = findRequestCards(document);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.tagName).not.toBe('BODY');
  });
});

describe('knowing which page this is', () => {
  it('recognizes member requests pages only', () => {
    expect(memberRequestsPageOf('https://www.facebook.com/groups/my.group.name/member-requests')).toEqual({ groupKey: 'my.group.name' });
    expect(memberRequestsPageOf('https://www.facebook.com/groups/1234567890/member-requests/?ref=x')).toEqual({ groupKey: '1234567890' });
    expect(memberRequestsPageOf('https://m.facebook.com/groups/1234567890/participant_requests')).toEqual({ groupKey: '1234567890' });
    // Pending posts also have Approve buttons, and must never be touched.
    expect(memberRequestsPageOf('https://www.facebook.com/groups/1234567890/pending_posts')).toBeNull();
    expect(memberRequestsPageOf('https://www.facebook.com/groups/1234567890')).toBeNull();
    expect(memberRequestsPageOf('https://example.com/groups/1234567890/member-requests')).toBeNull();
  });

  it("reads the group's name from the tab title", () => {
    expect(groupNameFromTitle('(1) Sample Custody Support Group - California only | Facebook')).toBe('Sample Custody Support Group - California only');
    expect(groupNameFromTitle('Grupo de Muestra | Facebook')).toBe('Grupo de Muestra');
  });

  it("follows Facebook's own dark mode switch", () => {
    loadPage('member-requests-2026.html');
    expect(facebookIsDark(document)).toBe(true);
    loadPage('member-requests-no-articles.html');
    expect(facebookIsDark(document)).toBe(false);
  });
});
