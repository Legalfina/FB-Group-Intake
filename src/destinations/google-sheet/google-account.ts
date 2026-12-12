// "Sign in with Google" for the Google Sheet destination.
//
// The sign-in itself is done by a helper on Legalfina's site, because trading Google's sign-in code for a token
// needs a client secret, and a secret cannot live in an open source extension. The helper hands the tokens to this
// extension and keeps nothing. They are stored in this browser only, and the extension then talks to Google Sheets
// directly: the people you save never pass through Legalfina this way.
//
// The permission asked of Google is the narrowest one that can write a sheet ("drive.file"): the extension can
// only see and edit the spreadsheets it made itself, never the rest of the owner's Drive.
import { readJson, sitePattern } from '../destination';
import type { Settings } from '../../shared/types';

const ACCOUNT_KEY = 'googleAccount';

/** Refresh a token this long before Google would stop taking it, so a save never starts with a dying token. */
const REFRESH_EARLY_MS = 60_000;

export const GOOGLE_SHEETS_SITE = 'https://sheets.googleapis.com/*';

export interface GoogleAccount {
  email: string;
  accessToken: string;
  refreshToken: string;
  /** When the access token stops working (milliseconds since 1970). */
  expiresAt: number;
}

function helperAddress(settings: Settings, path: string): string {
  const site = settings.helperSiteAddress.trim().replace(/\/+$/, '');
  return `${site}/api/group-intake/google/${path}`;
}

export function googleSignInSites(settings: Settings): string[] {
  const helperSite = sitePattern(settings.helperSiteAddress);
  return helperSite ? [helperSite, GOOGLE_SHEETS_SITE] : [GOOGLE_SHEETS_SITE];
}

export async function loadGoogleAccount(): Promise<GoogleAccount | null> {
  const stored = await chrome.storage.local.get(ACCOUNT_KEY);
  return (stored[ACCOUNT_KEY] as GoogleAccount | undefined) ?? null;
}

export async function signOutOfGoogle(): Promise<void> {
  await chrome.storage.local.remove(ACCOUNT_KEY);
}

/**
 * Opens Google's sign-in window and stores the account it returns. Throws with a message for the owner when the
 * sign-in is closed or refused.
 */
export async function signInWithGoogle(settings: Settings): Promise<GoogleAccount> {
  // A fresh random value ties the answer to this one attempt: an answer carrying any other value is not ours.
  const attempt = crypto.randomUUID();
  const returnTo = chrome.identity.getRedirectURL('google');
  const startAddress = `${helperAddress(settings, 'start')}?state=${encodeURIComponent(attempt)}&return_to=${encodeURIComponent(returnTo)}`;

  const answerAddress = await chrome.identity.launchWebAuthFlow({ url: startAddress, interactive: true });
  if (!answerAddress) {
    throw new Error('The Google sign-in was closed before it finished.');
  }

  // The helper answers in the address's fragment (after #), which browsers never send to any server.
  const answer = new URLSearchParams(new URL(answerAddress).hash.replace(/^#/, ''));
  const problem = answer.get('error');
  if (problem) {
    throw new Error(problem);
  }
  const isOurAttempt = answer.get('state') === attempt;
  const accessToken = answer.get('access_token') ?? '';
  const refreshToken = answer.get('refresh_token') ?? '';
  if (!isOurAttempt || accessToken.length === 0) {
    throw new Error('The Google sign-in did not finish. Please try again.');
  }

  const secondsValid = Number(answer.get('expires_in') ?? '3600');
  const account: GoogleAccount = {
    email: answer.get('email') ?? '',
    accessToken,
    refreshToken,
    expiresAt: Date.now() + secondsValid * 1000
  };
  await chrome.storage.local.set({ [ACCOUNT_KEY]: account });
  return account;
}

/** A token Google will take right now, renewed through the helper when the stored one is about to run out. */
export async function freshAccessToken(settings: Settings): Promise<string | null> {
  const account = await loadGoogleAccount();
  if (!account) {
    return null;
  }
  const isStillGood = Date.now() < account.expiresAt - REFRESH_EARLY_MS;
  if (isStillGood) {
    return account.accessToken;
  }
  if (account.refreshToken.length === 0) {
    return null;
  }

  try {
    const response = await fetch(helperAddress(settings, 'refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: account.refreshToken })
    });
    const answer = await readJson<{ accessToken?: string; expiresIn?: number }>(response);
    if (!response.ok || !answer?.accessToken) {
      return null;
    }
    const renewed: GoogleAccount = {
      ...account,
      accessToken: answer.accessToken,
      expiresAt: Date.now() + (answer.expiresIn ?? 3600) * 1000
    };
    await chrome.storage.local.set({ [ACCOUNT_KEY]: renewed });
    return renewed.accessToken;
  } catch {
    return null;
  }
}
