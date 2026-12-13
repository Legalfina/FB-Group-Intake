// Telling a group's pages from the rest of Facebook, by address alone: the popup opens itself on a group's pages, and
// the saving and approving switch on only on its member requests.
import { describe, expect, it } from 'vitest';
import { groupPageOf, memberRequestsPageOf } from '../../src/facebook/page-info';

describe("a group's pages", () => {
  it('finds the group on any of its pages', () => {
    expect(groupPageOf('https://www.facebook.com/groups/1234567890')).toEqual({ groupKey: '1234567890' });
    expect(groupPageOf('https://www.facebook.com/groups/my.group.name/')).toEqual({ groupKey: 'my.group.name' });
    expect(groupPageOf('https://www.facebook.com/groups/1234567890/posts/555/?ref=x')).toEqual({ groupKey: '1234567890' });
    expect(groupPageOf('https://www.facebook.com/groups/1234567890/member-requests')).toEqual({ groupKey: '1234567890' });
    expect(groupPageOf('https://m.facebook.com/groups/1234567890/pending_posts')).toEqual({ groupKey: '1234567890' });
  });

  it("leaves out Facebook's pages about groups in general, and every other page", () => {
    expect(groupPageOf('https://www.facebook.com/groups/feed/')).toBeNull();
    expect(groupPageOf('https://www.facebook.com/groups/discover')).toBeNull();
    expect(groupPageOf('https://www.facebook.com/groups/joins/?nav_source=tab')).toBeNull();
    expect(groupPageOf('https://www.facebook.com/groups/create/')).toBeNull();
    expect(groupPageOf('https://www.facebook.com/groups/')).toBeNull();
    expect(groupPageOf('https://www.facebook.com/')).toBeNull();
    expect(groupPageOf('https://www.facebook.com/someone.else')).toBeNull();
    expect(groupPageOf('https://example.com/groups/1234567890')).toBeNull();
    expect(groupPageOf('not an address')).toBeNull();
  });

  it('still finds member requests only on the member requests page', () => {
    expect(memberRequestsPageOf('https://www.facebook.com/groups/1234567890/member-requests')).toEqual({ groupKey: '1234567890' });
    expect(memberRequestsPageOf('https://www.facebook.com/groups/1234567890')).toBeNull();
    expect(memberRequestsPageOf('https://www.facebook.com/groups/feed/requests')).toBeNull();
  });
});
