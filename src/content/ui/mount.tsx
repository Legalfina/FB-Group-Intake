// Puts the banner and our pieces of each card on the page and keeps them there. Facebook redraws its page whenever
// it likes and may throw our pieces away; `refresh` is called after every change and puts back whatever is missing.
//
// Each card gets two pieces: our Save & approve button, first in Facebook's action bar (left of Approve), and a row
// at the card's end for the note about what became of the person. A card with no action bar we recognize gets the
// button in that row instead.
import { render } from 'preact';
import { isReadyToSave } from '../../destinations/readiness';
import { findActionButtons } from '../../facebook/action-buttons';
import { findActionBar, fitActionButtonsToWords, unfitActionButtons, type ActionBar } from '../../facebook/action-bar';
import { sendMessage } from '../../shared/messages';
import type { GroupSetup } from '../../shared/types';
import type { PageState } from '../page-state';
import type { RequestsPage } from '../requests-page';
import { Banner, type BannerActions } from './banner';
import { CardRow, SaveButton, showsSaveButtonFor } from './card-row';
import { applyButtonLook, readButtonLook, type PageButtonLook } from './page-look';
import { PAGE_STYLES } from './styles';

export const BANNER_TAG = 'fb-group-intake-banner';
export const CARD_ROW_TAG = 'fb-group-intake-row';
export const CARD_BUTTON_TAG = 'fb-group-intake-button';

interface ShadowHost {
  host: HTMLElement;
  drawInto: HTMLElement;
}

/** What we add to one card. */
interface CardPieces {
  /** Our button, in Facebook's action bar. */
  button: ShadowHost;
  /** The note row at the card's end (and the button too, when the card has no action bar). */
  row: ShadowHost;
}

/** A host element with a shadow root that carries our styles. Returns the box inside it to draw into. */
function makeShadowHost(tagName: string): ShadowHost {
  const host = document.createElement(tagName);
  const shadow = host.attachShadow({ mode: 'open' });
  const styles = document.createElement('style');
  styles.textContent = PAGE_STYLES;
  const drawInto = document.createElement('div');
  shadow.append(styles, drawInto);
  return { host, drawInto };
}

/** Why a card's button is off, in the owner's words. */
function whyTheButtonIsOff(group: GroupSetup, isBusy: boolean): string {
  if (!isReadyToSave(group)) {
    return 'Choose where to save people first: open the settings from the bar at the bottom.';
  }
  return isBusy ? 'Someone else is being saved right now.' : '';
}

export class PageUi {
  private readonly banner = makeShadowHost(BANNER_TAG);
  private readonly cardPieces = new WeakMap<HTMLElement, CardPieces>();
  private readonly markAddress = chrome.runtime.getURL('icons/icon-128.png');
  /** Facebook's button look, read once per light or dark mode (every button on the page looks the same). */
  private pageLook: { isDark: boolean; look: PageButtonLook } | null = null;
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
    for (const piece of Array.from(document.querySelectorAll(`${CARD_ROW_TAG}, ${CARD_BUTTON_TAG}`))) {
      piece.remove();
    }
    for (const { card } of this.page.cardsOnPage()) {
      unfitActionButtons(card);
    }
  }

  private refresh(): void {
    const state = this.page.store.get();
    this.banner.host.toggleAttribute('data-dark', state.isDark);

    const actions: BannerActions = {
      saveAndApproveAll: () => void this.page.run({ isByItself: false }),
      stop: () => this.page.stop(),
      dismissResult: () => this.page.dismissResult(),
      collapse: () => this.page.collapseBanner(),
      expand: () => this.page.expandBanner(),
      openSettings: () => void sendMessage({ type: 'openOptions', groupKey: state.group?.groupKey })
    };
    render(<Banner state={state} actions={actions} markAddress={this.markAddress} />, this.banner.drawInto);

    this.refreshCards(state);
  }

  private refreshCards(state: PageState): void {
    const group = state.group;
    const isGroupOn = group != null && group.isOn;

    for (const { card, personKey } of this.page.cardsOnPage()) {
      const pieces = this.piecesFor(card);
      if (!isGroupOn) {
        // Off = the extension leaves this group's page alone: our pieces hidden, Facebook's buttons as they were.
        this.hidePieces(pieces);
        unfitActionButtons(card);
        continue;
      }

      const note = state.cardNotes.get(personKey);
      const buttonProps = {
        canSave: !state.isBusy && isReadyToSave(group),
        whyNot: whyTheButtonIsOff(group, state.isBusy),
        isPracticeRun: group.isPracticeRun,
        markAddress: this.markAddress,
        onSave: () => void this.page.handleOne(personKey)
      };
      this.lendFacebooksLook(card, pieces, state.isDark);

      const actionBar = findActionBar(card);
      pieces.button.host.toggleAttribute('data-dark', state.isDark);
      if (actionBar) {
        this.putButtonInBar(pieces.button, actionBar);
        fitActionButtonsToWords(actionBar);
        const showsButton = showsSaveButtonFor(note);
        pieces.button.host.style.display = showsButton ? '' : 'none';
        render(showsButton ? <SaveButton {...buttonProps} /> : null, pieces.button.drawInto);
      } else {
        // No bar we recognize: the button goes back to the row at the card's end.
        pieces.button.host.remove();
      }

      const rowHoldsTheButton = actionBar == null;
      const rowHasSomethingToShow = note != null || rowHoldsTheButton;
      this.putRowAtCardEnd(pieces.row, card);
      pieces.row.host.toggleAttribute('data-dark', state.isDark);
      pieces.row.host.style.display = rowHasSomethingToShow ? 'block' : 'none';
      render(<CardRow note={note} button={rowHoldsTheButton ? buttonProps : null} />, pieces.row.drawInto);
    }
  }

  /** Our button goes right before the bar's child that holds Approve, unless it is already there. */
  private putButtonInBar(button: ShadowHost, actionBar: ActionBar): void {
    const isInPlace = button.host.parentElement === actionBar.bar && button.host.nextElementSibling === actionBar.approveSlot;
    if (!isInPlace) {
      actionBar.bar.insertBefore(button.host, actionBar.approveSlot);
    }
  }

  /** Facebook may have redrawn the card and dropped our row: put it back at the card's end. */
  private putRowAtCardEnd(row: ShadowHost, card: HTMLElement): void {
    const isStillOnCard = row.host.parentElement === card;
    if (!isStillOnCard) {
      card.append(row.host);
    }
  }

  private hidePieces(pieces: CardPieces): void {
    pieces.button.host.style.display = 'none';
    pieces.row.host.style.display = 'none';
  }

  /** Our buttons borrow the font, text color, height and corners of Facebook's Approve button. */
  private lendFacebooksLook(card: HTMLElement, pieces: CardPieces, isDark: boolean): void {
    const look = this.pageLookFor(card, isDark);
    if (look) {
      applyButtonLook(pieces.button.host, look);
      applyButtonLook(pieces.row.host, look);
    }
  }

  /** Facebook's look, read again only when the page switches between light and dark. */
  private pageLookFor(card: HTMLElement, isDark: boolean): PageButtonLook | null {
    const remembered = this.pageLook;
    if (remembered && remembered.isDark === isDark) {
      return remembered.look;
    }
    const approveButton = findActionButtons(card)?.approve;
    if (!approveButton) {
      return null;
    }
    const look = readButtonLook(approveButton);
    this.pageLook = { isDark, look };
    return look;
  }

  private piecesFor(card: HTMLElement): CardPieces {
    const existing = this.cardPieces.get(card);
    if (existing) {
      return existing;
    }
    const made = { button: makeShadowHost(CARD_BUTTON_TAG), row: makeShadowHost(CARD_ROW_TAG) };
    this.cardPieces.set(card, made);
    return made;
  }
}
