// The popup opens itself when a tab arrives at a group: once per arrival, and only over the tab the owner looks at.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GroupVisits } from '../../src/content/group-visits';
import { installFakeChrome, type FakeChrome } from '../support/fake-chrome';

const GROUP = 'https://www.facebook.com/groups/1234567890';
const OTHER_GROUP = 'https://www.facebook.com/groups/9876543210';
const HOME = 'https://www.facebook.com/';

let fake: FakeChrome;
let popupAsks: number;
let tabVisibility: DocumentVisibilityState;

function setTabVisibility(visibility: DocumentVisibilityState): void {
  tabVisibility = visibility;
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  fake = installFakeChrome();
  popupAsks = 0;
  fake.onMessage = async message => {
    const isPopupAsk = (message as { type: string }).type === 'openPopup';
    if (isPopupAsk) {
      popupAsks++;
    }
  };
  tabVisibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => tabVisibility });
});

afterEach(() => {
  delete (document as { visibilityState?: unknown }).visibilityState;
});

describe('opening the popup on a group', () => {
  it('asks once on arrival, not again while moving around inside the same group', () => {
    const visits = new GroupVisits();
    visits.follow(GROUP);
    visits.follow(GROUP);
    visits.follow(`${GROUP}/posts/555`);
    visits.follow(`${GROUP}/member-requests`);
    expect(popupAsks).toBe(1);
  });

  it('asks again on arriving at another group, or coming back from elsewhere on Facebook', () => {
    const visits = new GroupVisits();
    visits.follow(GROUP);
    visits.follow(OTHER_GROUP);
    visits.follow(HOME);
    visits.follow(OTHER_GROUP);
    expect(popupAsks).toBe(3);
  });

  it('never asks off a group', () => {
    const visits = new GroupVisits();
    visits.follow(HOME);
    visits.follow('https://www.facebook.com/groups/feed/');
    expect(popupAsks).toBe(0);
  });

  it('waits for a background tab to come to the front', () => {
    tabVisibility = 'hidden';
    const visits = new GroupVisits();
    visits.follow(GROUP);
    expect(popupAsks).toBe(0);

    setTabVisibility('visible');
    expect(popupAsks).toBe(1);

    // Coming back to the tab later is not a new arrival.
    setTabVisibility('hidden');
    setTabVisibility('visible');
    expect(popupAsks).toBe(1);
  });

  it('forgets the wait when a background tab leaves the group before it is shown', () => {
    tabVisibility = 'hidden';
    const visits = new GroupVisits();
    visits.follow(GROUP);
    visits.follow(HOME);

    setTabVisibility('visible');
    expect(popupAsks).toBe(0);
  });
});
