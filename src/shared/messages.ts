// What the page script asks of the background worker. The worker is the only part that may talk to other sites
// (a page script is bound by Facebook's own rules), so saving a person always goes through it.
import type { DestinationResult, MemberRequest } from './types';

export interface SavePersonMessage {
  type: 'savePerson';
  groupKey: string;
  request: MemberRequest;
}

export interface OpenOptionsMessage {
  type: 'openOptions';
  /** Opens the options page on this group. */
  groupKey?: string;
}

/**
 * The tab the owner is looking at just arrived at a Facebook group: open the toolbar popup over it, which offers to
 * add the group, or to open its settings when it is added already.
 */
export interface OpenPopupMessage {
  type: 'openPopup';
}

/** The person behind a history entry was approved on Facebook. */
export interface MarkApprovedMessage {
  type: 'markApproved';
  historyId: string;
}

/** History's "Send again": saves a person whose save failed to the destinations that didn't take them. */
export interface ResendEntryMessage {
  type: 'resendEntry';
  historyId: string;
}

/** What "Send again" came to: saved everywhere now, or the first refusal again. */
export type ResendAnswer = { status: 'saved' } | { status: 'failed'; message: string };

export type Message = SavePersonMessage | OpenOptionsMessage | OpenPopupMessage | MarkApprovedMessage | ResendEntryMessage;

/** What became of one person. */
export type SavePersonAnswer =
  /** Every destination took the person (or already had them). */
  | { status: 'saved'; historyId: string; results: DestinationResult[] }
  /** This browser saved the same person to the same destinations before: nothing was sent again. */
  | { status: 'savedBefore'; historyId: string }
  /** The duplicate check's column is empty for this person (usually: no email address). Nothing was sent. */
  | { status: 'missingValue'; columnName: string }
  /** A destination refused, or the setup is not finished. Nothing after the failure was sent. */
  | { status: 'failed'; message: string; results: DestinationResult[] };

export function sendMessage(message: SavePersonMessage): Promise<SavePersonAnswer>;
export function sendMessage(message: ResendEntryMessage): Promise<ResendAnswer>;
export function sendMessage(message: OpenOptionsMessage | OpenPopupMessage | MarkApprovedMessage): Promise<void>;
export function sendMessage(message: Message): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}
