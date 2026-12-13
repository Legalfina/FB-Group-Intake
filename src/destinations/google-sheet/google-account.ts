// "Sign in with Google" through Chrome's own sign-in for extensions (chrome.identity.getAuthToken). Chrome signs the
// person in with their browser profile's Google account and keeps the token fresh by itself. Nothing passes through
// any server of ours, and nothing secret is needed: the OAuth client named in the manifest has no secret, and its id
// is public by design.
//
// Which client: `oauth2` in the built manifest, made from extension.config.json (docs/forking.md). A copy built without
// a client id has no `oauth2` at all, and Sign in with Google is simply not offered in it.
//
// The permission asked of Google is the narrowest that can write a sheet ("drive.file"): the extension can only see
// and edit the spreadsheets it made itself, never the rest of the person's Drive.

/** Where the extension talks to Google once signed in: the Sheets API, who is signed in, and signing out. */
export const GOOGLE_SIGN_IN_SITES = ['https://sheets.googleapis.com/*', 'https://www.googleapis.com/*', 'https://oauth2.googleapis.com/*'];

const WHO_IS_SIGNED_IN = 'https://www.googleapis.com/oauth2/v3/userinfo';
const SIGN_OUT_AT_GOOGLE = 'https://oauth2.googleapis.com/revoke';

/**
 * Whether Sign in with Google can be offered here:
 *   ready           this copy names a Google client, and this is Google Chrome;
 *   notSetUp        this copy was built without a Google client (a fork that hasn't made one);
 *   notThisBrowser  Edge, Brave and other Chromium browsers don't have Chrome's extension sign-in.
 */
export type SignInAvailability = 'ready' | 'notSetUp' | 'notThisBrowser';

export function signInAvailability(): SignInAvailability {
  const clientId = chrome.runtime.getManifest().oauth2?.client_id ?? '';
  if (clientId.length === 0) {
    return 'notSetUp';
  }
  const hasChromeSignIn = typeof chrome.identity?.getAuthToken === 'function';
  return hasChromeSignIn && isGoogleChrome() ? 'ready' : 'notThisBrowser';
}

/** Google Chrome says so in its brand list; Edge, Brave and plain Chromium name themselves instead. */
function isGoogleChrome(): boolean {
  const browser = navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } };
  const brands = browser.userAgentData?.brands ?? [];
  return brands.some(entry => entry.brand === 'Google Chrome');
}

/** The scopes the manifest asks for: one list, kept in src/manifest.json. */
function scopes(): string[] {
  return chrome.runtime.getManifest().oauth2?.scopes ?? [];
}

/**
 * A token Google will take right now, or null when nobody is signed in. Without `interactive` it never shows
 * anything: it answers from Chrome's cache, renewing quietly when it can.
 */
export async function googleToken(interactive = false): Promise<string | null> {
  if (signInAvailability() !== 'ready') {
    return null;
  }
  try {
    const result = await chrome.identity.getAuthToken({ interactive, scopes: scopes() });
    return result?.token ?? null;
  } catch {
    return null;
  }
}

/**
 * A new token after Google refused `staleToken` (revoked, or expired before Chrome noticed): the stale one is taken
 * out of Chrome's cache, and a fresh one asked for without showing anything.
 */
export async function renewedGoogleToken(staleToken: string): Promise<string | null> {
  if (signInAvailability() !== 'ready') {
    return null;
  }
  await chrome.identity.removeCachedAuthToken({ token: staleToken }).catch(() => undefined);
  return googleToken(false);
}

/**
 * Shows Google's sign-in (Chrome's own window) and answers the signed-in address. Throws with a message for the
 * owner when the sign-in is closed or refused.
 */
export async function signInWithGoogle(): Promise<string> {
  const availability = signInAvailability();
  if (availability !== 'ready') {
    throw new Error(whySignInIsMissing(availability));
  }
  try {
    const result = await chrome.identity.getAuthToken({ interactive: true, scopes: scopes() });
    if (!result?.token) {
      throw new Error('The Google sign-in did not finish. Please try again.');
    }
    return (await emailFor(result.token)) ?? 'your Google account';
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`The Google sign-in did not finish (${reason}).`);
  }
}

/** The address signed in right now, or null when nobody is (checked quietly, never showing a window). */
export async function signedInEmail(): Promise<string | null> {
  const token = await googleToken(false);
  if (!token) {
    return null;
  }
  return (await emailFor(token)) ?? 'your Google account';
}

async function emailFor(token: string): Promise<string | null> {
  try {
    const response = await fetch(WHO_IS_SIGNED_IN, { headers: { Authorization: `Bearer ${token}` } });
    const answer = (await response.json()) as { email?: string };
    return response.ok ? answer.email ?? null : null;
  } catch {
    return null;
  }
}

/** Forgets the sign-in in Chrome and withdraws the extension's permission at Google, so nothing lingers. */
export async function signOutOfGoogle(): Promise<void> {
  // A copy built without a Google client has no `identity` permission, so `chrome.identity` isn't there at all.
  if (signInAvailability() !== 'ready') {
    return;
  }
  const token = await googleToken(false);
  if (token) {
    await fetch(`${SIGN_OUT_AT_GOOGLE}?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => undefined);
    await chrome.identity.removeCachedAuthToken({ token }).catch(() => undefined);
  }
  await chrome.identity.clearAllCachedAuthTokens().catch(() => undefined);
}

/** In the owner's words: why Sign in with Google isn't available here, and what to use instead. */
export function whySignInIsMissing(availability: SignInAvailability): string {
  switch (availability) {
    case 'notThisBrowser':
      return 'Sign in with Google works in Google Chrome only. In this browser, use "Your own sheet".';
    case 'notSetUp':
      return 'Sign in with Google isn\'t set up in this copy of the extension. Use "Your own sheet" (docs/forking.md says how to set it up).';
    case 'ready':
      return '';
  }
}
