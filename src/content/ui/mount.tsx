// Puts the banner and the per-card rows on the page and keeps them there. Facebook redraws its page whenever it
// likes and may throw our pieces away; `refresh` is called after every change and puts back whatever is missing.
import { render } from 'preact';
import { isReadyToSave } from '../../destinations/readiness';
import { sendMessage } from '../../shared/messages';
import type { RequestsPage } from '../requests-page';
import { Banner, type BannerActions } from './banner';
import { CardRow } from './card-row';
import { PAGE_STYLES } from './styles';

const BANNER_TAG = 'fb-group-intake-banner';
const CARD_ROW_TAG = 'fb-group-intake-row';

/** A host element with a shadow root that carries our styles. Returns the box inside it to draw into. */
function makeShadowHost(tagName: string): { host: HTMLElement; drawInto: HTMLElement } {
  const host = document.createElement(tagName);
  const shadow = host.attachShadow({ mode: 'open' });
  const styles = document.createElement('style');
  styles.textContent = PAGE_STYLES;
  const drawInto = document.createElement('div');
  shadow.append(styles, drawInto);
  return { host, drawInto };
}

export class PageUi {
  private readonly banner = makeShadowHost(BANNER_TAG);
  private readonly cardRows = new WeakMap<HTMLElement, { host: HTMLElement; drawInto: HTMLElement }>();
  private readonly markAddress = chrome.runtime.getURL('icons/icon-128.png');
  private stopFollowing: (() => void) | undefined;

  constructor(private readonly page: RequestsPage) {}

  show(): void {
    document.documentElement.append(this.banner.host);
    this.stopFollowing = this.page.store.subscribe(() => this.refresh());
    this.refresh();
  }

  remove(): void {
    this.stopFollowing?.();
    this.banner.host.remove();
    for (const row of Array.from(document.querySelectorAll(CARD_ROW_TAG))) {
      row.remove();
    }
  }

  private refresh(): void {
    const state = this.page.store.get();
    this.banner.host.toggleAttribute('data-dark', state.isDark);

    const actions: BannerActions = {
      saveAndApproveAll: () => void this.page.run({ isByItself: false }),
      stop: () => this.page.stop(),
      dismissResult: () => this.page.dismissResult(),
      openSettings: () => void sendMessage({ type: 'openOptions', groupKey: state.group?.groupKey })
    };
    render(<Banner state={state} actions={actions} markAddress={this.markAddress} />, this.banner.drawInto);

    this.refreshCardRows();
  }

  private refreshCardRows(): void {
    const state = this.page.store.get();
    const group = state.group;
    const showsRows = group != null && group.isOn;
    const isRunning = state.run.kind === 'running';
    const canSave = showsRows && !isRunning && isReadyToSave(group);

    for (const { card, personKey } of this.page.cardsOnPage()) {
      const row = this.rowFor(card);
      row.host.toggleAttribute('data-dark', state.isDark);
      row.host.style.display = showsRows ? 'block' : 'none';

      // Facebook may have redrawn the card and dropped our row: put it back at the card's end.
      const isStillOnCard = row.host.parentElement === card;
      if (!isStillOnCard) {
        card.append(row.host);
      }

      render(
        <CardRow
          note={state.cardNotes.get(personKey)}
          canSave={canSave}
          isPracticeRun={group?.isPracticeRun ?? false}
          onSave={() => void this.page.handleOne(personKey)}
        />,
        row.drawInto
      );
    }
  }

  private rowFor(card: HTMLElement): { host: HTMLElement; drawInto: HTMLElement } {
    const existing = this.cardRows.get(card);
    if (existing) {
      return existing;
    }
    const made = makeShadowHost(CARD_ROW_TAG);
    this.cardRows.set(card, made);
    return made;
  }
}
