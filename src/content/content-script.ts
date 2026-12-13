// The page script. Facebook is one long-lived page that changes its address without reloading, so this watches the
// address: on any page of a group it opens the toolbar popup when the tab arrives there (group-visits.ts), and it
// switches the saving and approving on only while the tab shows a group's member requests.
import { memberRequestsPageOf } from '../facebook/page-info';
import { GroupVisits } from './group-visits';
import { RequestsPage } from './requests-page';
import { PageUi } from './ui/mount';

const CHECK_ADDRESS_EVERY_MS = 1000;

const groupVisits = new GroupVisits();
let current: { groupKey: string; page: RequestsPage; ui: PageUi } | null = null;

function followMemberRequests(): void {
  const groupPage = memberRequestsPageOf(location.href);
  const groupKeyNow = groupPage?.groupKey ?? null;
  const isSamePage = (current?.groupKey ?? null) === groupKeyNow;
  if (isSamePage) {
    return;
  }

  if (current) {
    current.page.leave();
    current.ui.remove();
    current = null;
  }

  if (groupKeyNow) {
    const page = new RequestsPage(groupKeyNow);
    const ui = new PageUi(page);
    current = { groupKey: groupKeyNow, page, ui };
    void page.enter().then(() => ui.show());
  }
}

function followAddress(): void {
  followMemberRequests();
  groupVisits.follow(location.href);
}

followAddress();
window.setInterval(followAddress, CHECK_ADDRESS_EVERY_MS);
