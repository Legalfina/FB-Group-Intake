// The popup's reading of the tab under it: which group, and what to call it before it is added.
import { describe, expect, it } from 'vitest';
import { groupInTab } from '../../src/popup/group-in-tab';
import { addGroupIfNew, loadSettings } from '../../src/shared/storage';
import { installFakeChrome } from '../support/fake-chrome';

describe('the group in the tab', () => {
  it("names the group from the tab's title", () => {
    const tab = { url: 'https://www.facebook.com/groups/1234567890/', title: '(3) Sample Custody Support Group | Facebook' };
    expect(groupInTab(tab)).toEqual({ groupKey: '1234567890', name: 'Sample Custody Support Group' });
  });

  it('falls back to the key while the title is only "Facebook"', () => {
    const tab = { url: 'https://www.facebook.com/groups/my.group.name', title: '(12) Facebook' };
    expect(groupInTab(tab)).toEqual({ groupKey: 'my.group.name', name: 'my.group.name' });
  });

  it('finds no group on other pages, or on a tab the extension may not read', () => {
    expect(groupInTab({ url: 'https://www.facebook.com/groups/feed/', title: 'Groups | Facebook' })).toBeNull();
    expect(groupInTab({ url: undefined, title: undefined })).toBeNull();
  });
});

describe('"Add this group"', () => {
  it('adds the group once, however often it is pressed', async () => {
    installFakeChrome();
    await addGroupIfNew('1234567890', 'Sample Group');
    await addGroupIfNew('1234567890', 'Another name');

    const settings = await loadSettings();
    expect(settings.groups).toHaveLength(1);
    expect(settings.groups[0]).toMatchObject({ groupKey: '1234567890', groupName: 'Sample Group', isOn: true });
  });
});
