// Uploads a packed extension to the Chrome Web Store and submits it for review, with the Chrome Web Store API v2.
// The workflow in .github/workflows/check-and-publish.yml runs it; docs/publishing.md says how to set it up.
//
//   node scripts/publish-to-store.mjs fb-group-intake-1.4.0.zip 1.4.0
//
// The second argument is the version inside the zip. If the store already has that version (published, or
// submitted and waiting for review), nothing is uploaded again, so a workflow run that failed later on can be re-run.
// If the store is still busy with an earlier version (in review, or staged and waiting for you to press Publish), it
// takes no new upload: nothing is uploaded, and the workflow tries again later.
//
// In GitHub Actions the step gets an output, result: "uploaded", "already-there" or "waiting".
//
// It reads, from the environment:
//   CWS_SERVICE_ACCOUNT_JSON  the JSON key of a Google Cloud service account that was added in the Chrome Web Store
//                             Developer Dashboard (Account section). Or, instead:
//   CWS_ACCESS_TOKEN          an access token for that service account, obtained some other way (for example with
//                             Workload Identity Federation, when your organization does not allow key files)
//   CWS_PUBLISHER_ID          the publisher's id (Developer Dashboard → Publisher → Settings)
//   CWS_EXTENSION_ID          the item's 32-letter id (FB Group Intake's is olcbjhbjkllgjpeiblicogkgphjdoank)
//   CWS_PUBLISH_TYPE          optional: DEFAULT_PUBLISH (live as soon as it passes review, the default) or
//                             STAGED_PUBLISH (after review it waits until you press Publish in the dashboard)
//
// It never prints the key or the token. No packages needed: Node 20 or newer has everything used here.
import { createSign } from 'node:crypto';
import { appendFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const STORE_SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
const TOKEN_ADDRESS = 'https://oauth2.googleapis.com/token';
const STORE_API_ADDRESS = 'https://chromewebstore.googleapis.com';

export const PUBLISH_TYPES = ['DEFAULT_PUBLISH', 'STAGED_PUBLISH'];

/** A Google access token lives an hour at most; one run needs a few minutes. */
const TOKEN_LIFETIME_SECONDS = 60 * 60;

/** How long the store may take to process an upload before we give up, and how often we ask how it is going. */
const UPLOAD_WAIT_LIMIT_MS = 5 * 60 * 1000;
const UPLOAD_CHECK_EVERY_MS = 5 * 1000;

/** Store states that mean a version is already with the store: uploading it again would only be refused. */
const STATES_THAT_KEEP_A_VERSION = ['PENDING_REVIEW', 'STAGED', 'PUBLISHED', 'PUBLISHED_TO_TESTERS'];

/**
 * Store states in which a submitted version is not finished yet: in review, or reviewed and waiting for someone to
 * press Publish (staged publishing). The store takes no new upload until then.
 */
const STATES_THAT_BLOCK_AN_UPLOAD = ['PENDING_REVIEW', 'STAGED'];

// ---- Reading the settings --------------------------------------------------------------------------------------

/**
 * Everything one run needs, from the command line and the environment. Throws an error naming every missing piece
 * at once, so a first setup does not take one failed run per missing value.
 */
export function readPublishSettings(commandLineArguments, environment) {
  const [zipPath = '', version = ''] = commandLineArguments;
  const serviceAccountJson = (environment.CWS_SERVICE_ACCOUNT_JSON ?? '').trim();
  const accessToken = (environment.CWS_ACCESS_TOKEN ?? '').trim();
  const publisherId = (environment.CWS_PUBLISHER_ID ?? '').trim();
  const extensionId = (environment.CWS_EXTENSION_ID ?? '').trim();
  const publishType = (environment.CWS_PUBLISH_TYPE ?? '').trim() || 'DEFAULT_PUBLISH';

  const problems = [];
  if (zipPath === '') problems.push('the zip to upload (first argument)');
  if (version === '') problems.push('the version inside the zip (second argument)');
  if (serviceAccountJson === '' && accessToken === '') problems.push('CWS_SERVICE_ACCOUNT_JSON (or CWS_ACCESS_TOKEN)');
  if (publisherId === '') problems.push('CWS_PUBLISHER_ID');
  if (extensionId === '') problems.push('CWS_EXTENSION_ID');
  if (problems.length > 0) {
    throw new Error(`Missing: ${problems.join(', ')}. See docs/publishing.md.`);
  }

  if (!PUBLISH_TYPES.includes(publishType)) {
    throw new Error(`CWS_PUBLISH_TYPE must be ${PUBLISH_TYPES.join(' or ')}, not "${publishType}".`);
  }

  // A token given directly wins: then no key file is needed at all.
  const serviceAccount = accessToken === '' ? serviceAccountFrom(serviceAccountJson) : null;
  return { zipPath, version, publisherId, extensionId, publishType, serviceAccount, accessToken };
}

/** The two parts of a service account's JSON key that signing in needs. The key's text is never put in a message. */
export function serviceAccountFrom(json) {
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('CWS_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file Google Cloud gave you.');
  }
  const hasEmail = typeof parsed?.client_email === 'string' && parsed.client_email.length > 0;
  const hasPrivateKey = typeof parsed?.private_key === 'string' && parsed.private_key.includes('PRIVATE KEY');
  if (!hasEmail || !hasPrivateKey) {
    throw new Error('CWS_SERVICE_ACCOUNT_JSON has no client_email or private_key. Use a service account JSON key file.');
  }
  return { clientEmail: parsed.client_email, privateKey: parsed.private_key };
}

// ---- Signing in as the service account ---------------------------------------------------------------------------

/** Text in the URL-safe base64 that JSON Web Tokens use. */
function base64Url(textOrBytes) {
  return Buffer.from(textOrBytes).toString('base64url');
}

/**
 * A JSON Web Token signed with the service account's private key: Google's token address trades it for an access
 * token (https://developers.google.com/identity/protocols/oauth2/service-account#httprest).
 */
export function signedJwt(serviceAccount, nowSeconds) {
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: serviceAccount.clientEmail,
    scope: STORE_SCOPE,
    aud: TOKEN_ADDRESS,
    iat: nowSeconds,
    exp: nowSeconds + TOKEN_LIFETIME_SECONDS
  };
  const unsignedToken = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claims))}`;
  const signature = createSign('RSA-SHA256').update(unsignedToken).sign(serviceAccount.privateKey);
  return `${unsignedToken}.${base64Url(signature)}`;
}

async function accessTokenFor(serviceAccount) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const form = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: signedJwt(serviceAccount, nowSeconds)
  });
  const response = await fetch(TOKEN_ADDRESS, { method: 'POST', body: form });
  const answer = await readAnswer(response);
  const token = answer.json?.access_token;
  if (!response.ok || typeof token !== 'string') {
    throw new Error(`Google did not give an access token (HTTP ${response.status}): ${answer.text}`);
  }
  return token;
}

/** In GitHub Actions, hides a value in every later line of the log, in case anything ever prints it. */
function hideInLog(value) {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.log(`::add-mask::${value}`);
  }
}

// ---- Talking to the store ----------------------------------------------------------------------------------------

/** The API's addresses for one item. */
export function storeAddresses(publisherId, extensionId) {
  const itemName = `publishers/${encodeURIComponent(publisherId)}/items/${encodeURIComponent(extensionId)}`;
  return {
    // Uploading goes to the /upload/ address with the zip as the whole body (the API's own advice).
    upload: `${STORE_API_ADDRESS}/upload/v2/${itemName}:upload`,
    fetchStatus: `${STORE_API_ADDRESS}/v2/${itemName}:fetchStatus`,
    publish: `${STORE_API_ADDRESS}/v2/${itemName}:publish`
  };
}

/** A response's body as text, and as JSON when it is JSON. Never throws. */
async function readAnswer(response) {
  const text = await response.text();
  try {
    return { text, json: JSON.parse(text) };
  } catch {
    return { text, json: null };
  }
}

/**
 * What to check when the store says this account may not touch the item. The sign-in itself worked by then (the key
 * is good), so it is the link between the service account and the publisher, or one of the two ids.
 */
const PERMISSION_DENIED_ADVICE = [
  'The key works, but the store does not let this service account manage this item. Check, in the Chrome Web Store Developer Dashboard:',
  "  1. Account: the service account's email (client_email in the key file) is added there, exactly.",
  '  2. CWS_PUBLISHER_ID is the ID under Publisher > Settings of the publisher that owns this item. If you belong to several publishers, switch to that one first, and add the service account there.',
  '  3. CWS_EXTENSION_ID is the 32-letter ID of this item.',
  'See docs/publishing.md, steps 1 and 2.'
].join('\n');

/** What to do when the store takes the upload but will not put it up for review. */
const SUBMISSION_ADVICE = [
  'The upload is in the store as a draft, but the store wants something more before review. Open the item in the',
  'Chrome Web Store Developer Dashboard: it lists what is missing (often the Privacy practices tab, or a store listing',
  'field). Fix it there and press Submit for review there, then re-run this job: it sees the version waiting for',
  'review and goes straight on to the GitHub release.'
].join('\n');

/**
 * The readable parts of the details Google's APIs add to an error: the reason, the fields or rules it broke, other
 * messages and help links. Nested objects are flattened into plain lines, so the log has no braces to mask.
 */
export function errorDetailLines(details) {
  const lines = [];
  for (const detail of Array.isArray(details) ? details : []) {
    if (typeof detail?.reason === 'string') {
      lines.push(`Reason: ${detail.reason}`);
    }
    for (const violation of detail?.fieldViolations ?? []) {
      lines.push(`${violation.field}: ${violation.description}`);
    }
    for (const violation of detail?.violations ?? []) {
      const subject = [violation.type, violation.subject].filter(Boolean).join(' ');
      lines.push(subject ? `${subject}: ${violation.description}` : String(violation.description));
    }
    if (typeof detail?.message === 'string') {
      lines.push(detail.message);
    }
    for (const link of detail?.links ?? []) {
      lines.push(`${link.description}: ${link.url}`);
    }
  }
  return lines;
}

/**
 * The store's explanation of a refusal: its own message and details when it sent them, the whole answer otherwise.
 * Not the raw JSON: GitHub hides every line of a multi-line secret in the log, and a JSON key file has lines that are
 * just "{" or "}", so the raw answer would come out with *** for every brace.
 */
export function refusalMessage(status, answer) {
  const storeMessage = answer.json?.error?.message;
  if (typeof storeMessage !== 'string') {
    return answer.text;
  }
  // A detail that only repeats the message adds nothing.
  const detailLines = errorDetailLines(answer.json.error.details).filter(line => line !== storeMessage);
  const explanation = [storeMessage, ...detailLines.map(line => `  ${line}`)].join('\n');
  if (status === 403) {
    return `${explanation}\n${PERMISSION_DENIED_ADVICE}`;
  }
  return explanation;
}

/** Calls the store and returns its JSON answer. A refusal becomes an error carrying the store's own explanation. */
async function callStore(what, address, accessToken, init = {}) {
  const headers = { Authorization: `Bearer ${accessToken}`, ...init.headers };
  const response = await fetch(address, { ...init, headers });
  const answer = await readAnswer(response);
  if (!response.ok) {
    throw new Error(`The store refused to ${what} (HTTP ${response.status}): ${refusalMessage(response.status, answer)}`);
  }
  return answer.json ?? {};
}

/**
 * Whether the store already holds this version: published, or submitted and not turned down. Re-running a
 * workflow after a later step failed must not try to upload the same version again.
 */
export function storeAlreadyHas(itemStatus, version) {
  const revisions = [itemStatus?.publishedItemRevisionStatus, itemStatus?.submittedItemRevisionStatus];
  return revisions.some(revision => {
    const isKept = STATES_THAT_KEEP_A_VERSION.includes(revision?.state);
    const channels = revision?.distributionChannels ?? [];
    const holdsThisVersion = channels.some(channel => channel?.crxVersion === version);
    return isKept && holdsThisVersion;
  });
}

/**
 * The version the store is still busy with (in review, or staged and waiting for Publish), or null when it is free
 * to take a new upload. Asked only after storeAlreadyHas, so a busy version is always an earlier one.
 */
export function versionStillInReview(itemStatus) {
  const submitted = itemStatus?.submittedItemRevisionStatus;
  const isUnfinished = STATES_THAT_BLOCK_AN_UPLOAD.includes(submitted?.state);
  if (!isUnfinished) {
    return null;
  }
  const channels = submitted?.distributionChannels ?? [];
  return channels[0]?.crxVersion ?? 'an earlier version';
}

/** What an upload state means for us: finished, still being processed, or failed. */
export function uploadProgress(uploadState) {
  if (uploadState === 'SUCCEEDED') return 'finished';
  if (uploadState === 'IN_PROGRESS') return 'processing';
  return 'failed';
}

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

/** The store may take a while to unpack a large zip: ask how it is going until it is done or too long has passed. */
async function waitForUploadToFinish(addresses, accessToken) {
  const giveUpAt = Date.now() + UPLOAD_WAIT_LIMIT_MS;
  while (Date.now() < giveUpAt) {
    await wait(UPLOAD_CHECK_EVERY_MS);
    const status = await callStore('say how the upload is going', addresses.fetchStatus, accessToken);
    const progress = uploadProgress(status.lastAsyncUploadState);
    if (progress !== 'processing') {
      return { progress, details: status };
    }
    console.log('  …still being processed.');
  }
  throw new Error(`The store was still processing the upload after ${UPLOAD_WAIT_LIMIT_MS / 60000} minutes. Look in the Developer Dashboard.`);
}

async function uploadZip(settings, addresses, accessToken) {
  const zipBytes = await readFile(settings.zipPath);
  console.log(`Uploading ${settings.zipPath} (${Math.round(zipBytes.length / 1024)} KB)…`);
  const answer = await callStore('take the upload', addresses.upload, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/zip' },
    body: zipBytes
  });

  let progress = uploadProgress(answer.uploadState);
  let details = answer;
  if (progress === 'processing') {
    console.log('The store is processing the upload…');
    ({ progress, details } = await waitForUploadToFinish(addresses, accessToken));
  }
  if (progress === 'failed') {
    throw new Error(`The upload failed: ${JSON.stringify(details)}`);
  }
  console.log(`Uploaded version ${answer.crxVersion ?? settings.version}.`);
}

async function submitForReview(settings, addresses, accessToken) {
  console.log(`Submitting for review (${settings.publishType})…`);
  let answer;
  try {
    answer = await callStore('submit it for review', addresses.publish, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publishType: settings.publishType })
    });
  } catch (error) {
    throw new Error(`${error.message}\n${SUBMISSION_ADVICE}`);
  }
  console.log(`Submitted. The store says: ${answer.state ?? 'no state given'}.`);
  const warnings = answer.warningInfo?.warnings ?? [];
  for (const warning of warnings) {
    console.log(`Warning from the store: ${JSON.stringify(warning)}`);
  }
}

// ---- The run -----------------------------------------------------------------------------------------------------

/** A line that GitHub Actions also shows on the run's summary page. */
function notice(message) {
  const prefix = process.env.GITHUB_ACTIONS === 'true' ? '::notice::' : '';
  console.log(`${prefix}${message}`);
}

/** In GitHub Actions, tells the workflow's later steps how it went (steps.<id>.outputs.result). */
async function giveResult(result) {
  const outputFile = process.env.GITHUB_OUTPUT;
  if (outputFile) {
    await appendFile(outputFile, `result=${result}\n`);
  }
}

/** Returns "already-there", "waiting" or "uploaded". */
async function publish(settings) {
  const addresses = storeAddresses(settings.publisherId, settings.extensionId);

  console.log('Signing in to the Chrome Web Store API…');
  const accessToken = settings.accessToken || (await accessTokenFor(settings.serviceAccount));
  hideInLog(accessToken);

  const status = await callStore('say what it has', addresses.fetchStatus, accessToken);
  if (storeAlreadyHas(status, settings.version)) {
    console.log(`The store already has version ${settings.version} (published or waiting for review). Nothing to upload.`);
    return 'already-there';
  }

  const versionInReview = versionStillInReview(status);
  if (versionInReview !== null) {
    notice(
      `The store is still busy with ${versionInReview} (in review, or waiting for you to press Publish) and takes no new ` +
        `upload until that is over. ${settings.version} was not sent: the daily run sends it once the store is free.`
    );
    return 'waiting';
  }

  await uploadZip(settings, addresses, accessToken);
  await submitForReview(settings, addresses, accessToken);
  console.log('Done. Review usually takes a few days; the Developer Dashboard shows how it is going.');
  return 'uploaded';
}

async function main() {
  try {
    const settings = readPublishSettings(process.argv.slice(2), process.env);
    const result = await publish(settings);
    await giveResult(result);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// Run only when started as a script, not when a test imports the helpers above.
const isRunAsScript = process.argv[1] != null && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isRunAsScript) {
  await main();
}
