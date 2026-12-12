// The page script. Facebook is one long-lived page that changes its address without reloading, so this watches the
// address and switches itself on only while the tab shows a group's member requests.
import { memberRequestsPageOf } from '../facebook/page-info';
import { RequestsPage } from './requests-page';
import { PageUi } from './ui/mount';

const CHECK_ADDRESS_EVERY_MS = 1000;

let current: { groupKey: string; page: RequestsPage; ui: PageUi } | null = null;

function followAddress(): void {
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

followAddress();
window.setInterval(followAddress, CHECK_ADDRESS_EVERY_MS);
