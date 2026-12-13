// Publishing to the Chrome Web Store (scripts/publish-to-store.mjs): the parts that need no network. The sign-in
// token is signed correctly, a first setup hears everything it is missing at once, the key never shows up in a
// message, a re-run never uploads a version the store already has, and nothing is uploaded while an earlier version
// is still in review.
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  readPublishSettings,
  refusalMessage,
  serviceAccountFrom,
  signedJwt,
  storeAddresses,
  storeAlreadyHas,
  uploadProgress,
  versionStillInReview
} from '../../scripts/publish-to-store.mjs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const keyFile = JSON.stringify({ type: 'service_account', client_email: 'publisher@example-project.iam.gserviceaccount.com', private_key: privateKeyPem });

const completeEnvironment = {
  CWS_SERVICE_ACCOUNT_JSON: keyFile,
  CWS_PUBLISHER_ID: 'publisher-123',
  CWS_EXTENSION_ID: 'olcbjhbjkllgjpeiblicogkgphjdoank'
};

function decodedPart(part: string | undefined): Record<string, unknown> {
  return JSON.parse(Buffer.from(part ?? '', 'base64url').toString('utf8'));
}

describe('signing in as the service account', () => {
  it('signs a token Google can check, asking for the store scope for one hour', () => {
    const serviceAccount = serviceAccountFrom(keyFile);
    const token = signedJwt(serviceAccount, 1_800_000_000);
    const [header, claims, signature] = token.split('.');

    expect(decodedPart(header)).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(decodedPart(claims)).toEqual({
      iss: 'publisher@example-project.iam.gserviceaccount.com',
      scope: 'https://www.googleapis.com/auth/chromewebstore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: 1_800_000_000,
      exp: 1_800_003_600
    });
    const isSignedByTheKey = createVerify('RSA-SHA256')
      .update(`${header}.${claims}`)
      .verify(publicKey, Buffer.from(signature ?? '', 'base64url'));
    expect(isSignedByTheKey).toBe(true);
  });

  it('refuses a key that is not a service account key, without repeating what was pasted', () => {
    expect(() => serviceAccountFrom('not json {secret-ish}')).toThrow(/not valid JSON/);
    expect(() => serviceAccountFrom('not json {secret-ish}')).not.toThrow(/secret-ish/);
    expect(() => serviceAccountFrom(JSON.stringify({ client_email: 'a@b.c' }))).toThrow(/private_key/);
  });
});

describe('the settings one run needs', () => {
  it('names everything that is missing at once', () => {
    expect(() => readPublishSettings([], {})).toThrow(
      'Missing: the zip to upload (first argument), the version inside the zip (second argument), CWS_SERVICE_ACCOUNT_JSON (or CWS_ACCESS_TOKEN), CWS_PUBLISHER_ID, CWS_EXTENSION_ID. See docs/publishing.md.'
    );
  });

  it('publishes as soon as review passes unless staged publishing is asked for', () => {
    const settings = readPublishSettings(['fb-group-intake-1.4.0.zip', '1.4.0'], completeEnvironment);
    expect(settings.publishType).toBe('DEFAULT_PUBLISH');
    expect(settings.serviceAccount?.clientEmail).toBe('publisher@example-project.iam.gserviceaccount.com');

    const staged = readPublishSettings(['x.zip', '1.4.0'], { ...completeEnvironment, CWS_PUBLISH_TYPE: 'STAGED_PUBLISH' });
    expect(staged.publishType).toBe('STAGED_PUBLISH');
    expect(() => readPublishSettings(['x.zip', '1.4.0'], { ...completeEnvironment, CWS_PUBLISH_TYPE: 'SOON' })).toThrow(/DEFAULT_PUBLISH or STAGED_PUBLISH/);
  });

  it('needs no key file when an access token is given', () => {
    const environment = { CWS_ACCESS_TOKEN: 'ya29.example', CWS_PUBLISHER_ID: 'p', CWS_EXTENSION_ID: 'e' };
    const settings = readPublishSettings(['x.zip', '1.4.0'], environment);
    expect(settings.serviceAccount).toBeNull();
    expect(settings.accessToken).toBe('ya29.example');
  });
});

describe('talking to the store', () => {
  it('uses the v2 addresses: the upload one under /upload/', () => {
    expect(storeAddresses('publisher-123', 'olcbjhbjkllgjpeiblicogkgphjdoank')).toEqual({
      upload: 'https://chromewebstore.googleapis.com/upload/v2/publishers/publisher-123/items/olcbjhbjkllgjpeiblicogkgphjdoank:upload',
      fetchStatus: 'https://chromewebstore.googleapis.com/v2/publishers/publisher-123/items/olcbjhbjkllgjpeiblicogkgphjdoank:fetchStatus',
      publish: 'https://chromewebstore.googleapis.com/v2/publishers/publisher-123/items/olcbjhbjkllgjpeiblicogkgphjdoank:publish'
    });
  });

  it('does not upload a version the store already has, published or waiting for review', () => {
    const published = { publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '1.4.0', deployPercentage: 100 }] } };
    const inReview = { submittedItemRevisionStatus: { state: 'PENDING_REVIEW', distributionChannels: [{ crxVersion: '1.4.0' }] } };
    const rejected = { submittedItemRevisionStatus: { state: 'REJECTED', distributionChannels: [{ crxVersion: '1.4.0' }] } };
    const olderOnly = { publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '1.3.1' }] } };

    expect(storeAlreadyHas(published, '1.4.0')).toBe(true);
    expect(storeAlreadyHas(inReview, '1.4.0')).toBe(true);
    expect(storeAlreadyHas(rejected, '1.4.0')).toBe(false);
    expect(storeAlreadyHas(olderOnly, '1.4.0')).toBe(false);
    expect(storeAlreadyHas({}, '1.4.0')).toBe(false);
  });

  it('does not upload while the store is still busy with an earlier version, so the newer one waits its turn', () => {
    const inReview = { submittedItemRevisionStatus: { state: 'PENDING_REVIEW', distributionChannels: [{ crxVersion: '1.4.0' }] } };
    const stagedForPublish = { submittedItemRevisionStatus: { state: 'STAGED', distributionChannels: [{ crxVersion: '1.4.0' }] } };
    const rejected = { submittedItemRevisionStatus: { state: 'REJECTED', distributionChannels: [{ crxVersion: '1.4.0' }] } };
    const live = { publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '1.4.0' }] } };

    expect(versionStillInReview(inReview)).toBe('1.4.0');
    expect(versionStillInReview(stagedForPublish)).toBe('1.4.0');
    expect(versionStillInReview(rejected)).toBeNull();
    expect(versionStillInReview(live)).toBeNull();
    expect(versionStillInReview({ submittedItemRevisionStatus: { state: 'PENDING_REVIEW' } })).toBe('an earlier version');
  });

  it("explains a refusal with the store's own message, and says what to check when permission is denied", () => {
    const denied = {
      error: { code: 403, message: "Permission denied on resource 'publishers/p/items/e' (or it might not exist).", status: 'PERMISSION_DENIED' }
    };
    const deniedMessage = refusalMessage(403, { text: JSON.stringify(denied), json: denied });
    expect(deniedMessage).toMatch(/^Permission denied on resource 'publishers\/p\/items\/e'/);
    expect(deniedMessage).toContain('Publisher > Settings');
    expect(deniedMessage).not.toContain('{');

    const notJson = refusalMessage(502, { text: 'Bad gateway', json: null });
    expect(notJson).toBe('Bad gateway');
  });

  it("keeps the store's details (reason, broken rules, help links) as plain lines, without repeating the message", () => {
    const refused = {
      error: {
        code: 400,
        message: 'Your submission does not meet the requirements to be published in the store.',
        details: [
          { '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'PUBLISH_CONDITION_NOT_MET', metadata: { item: 'e' } },
          { '@type': 'type.googleapis.com/google.rpc.PreconditionFailure', violations: [{ type: 'PRIVACY', subject: 'item', description: 'Certify the data use.' }] },
          { '@type': 'type.googleapis.com/google.rpc.LocalizedMessage', message: 'Your submission does not meet the requirements to be published in the store.' },
          { '@type': 'type.googleapis.com/google.rpc.Help', links: [{ description: 'Program policies', url: 'https://example.com/policies' }] }
        ]
      }
    };
    const message = refusalMessage(400, { text: JSON.stringify(refused), json: refused });
    expect(message.split('\n')).toEqual([
      'Your submission does not meet the requirements to be published in the store.',
      '  Reason: PUBLISH_CONDITION_NOT_MET',
      '  PRIVACY item: Certify the data use.',
      '  Program policies: https://example.com/policies'
    ]);
  });

  it('waits while an upload is processed, and treats anything but success as a failure', () => {
    expect(uploadProgress('SUCCEEDED')).toBe('finished');
    expect(uploadProgress('IN_PROGRESS')).toBe('processing');
    expect(uploadProgress('FAILED')).toBe('failed');
    expect(uploadProgress('NOT_FOUND')).toBe('failed');
    expect(uploadProgress(undefined)).toBe('failed');
  });
});
