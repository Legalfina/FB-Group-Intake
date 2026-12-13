// The manifest each copy ships (scripts/manifest.mjs): a fork without a Google client still builds and loads, just
// without Sign in with Google; a copy with one gets it, and can pin its id.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { copySettings, manifestFor } from '../../scripts/manifest.mjs';

const TEMPLATE = JSON.parse(readFileSync(join(__dirname, '..', '..', 'src', 'manifest.json'), 'utf8'));

describe('the manifest a copy ships', () => {
  it('has no oauth2 at all without a Google client (an empty one would stop the browser loading it)', () => {
    const manifest = manifestFor(TEMPLATE, copySettings({ googleClientId: '', manifestKey: '' }, undefined, {}));
    expect(manifest.oauth2).toBeUndefined();
    expect(manifest.key).toBeUndefined();
  });

  it('asks for the identity permission only when it has a Google client (the store rejects an unused permission)', () => {
    const withoutClient = manifestFor(TEMPLATE, copySettings({ googleClientId: '' }, undefined, {}));
    expect(withoutClient.permissions).not.toContain('identity');
    expect(withoutClient.permissions).toContain('storage');

    const withClient = manifestFor(TEMPLATE, copySettings({ googleClientId: 'abc.apps.googleusercontent.com' }, undefined, {}));
    expect(withClient.permissions).toContain('identity');
  });

  it("names the copy's Google client, keeping the template's scopes", () => {
    const manifest = manifestFor(TEMPLATE, copySettings({ googleClientId: ' abc.apps.googleusercontent.com ' }, undefined, {}));
    expect(manifest.oauth2.client_id).toBe('abc.apps.googleusercontent.com');
    expect(manifest.oauth2.scopes).toContain('https://www.googleapis.com/auth/drive.file');
  });

  it("takes the local file's settings over the committed file's, and the build server's over both", () => {
    expect(copySettings({ googleClientId: 'committed' }, { googleClientId: 'local' }, {}).googleClientId).toBe('local');
    expect(copySettings({ googleClientId: 'committed' }, { googleClientId: '' }, {}).googleClientId).toBe('committed');

    const settings = copySettings({ googleClientId: 'committed' }, { googleClientId: 'local' }, { GOOGLE_CLIENT_ID: 'from-environment', MANIFEST_KEY: 'MIIBIjAN' });
    const manifest = manifestFor(TEMPLATE, settings);
    expect(manifest.oauth2.client_id).toBe('from-environment');
    expect(manifest.key).toBe('MIIBIjAN');
  });

  it("takes a release's version from the publish workflow, and keeps the template's otherwise", () => {
    const release = manifestFor(TEMPLATE, copySettings({}, undefined, { EXTENSION_VERSION: ' 1.4.0 ' }));
    expect(release.version).toBe('1.4.0');

    const everyDayBuild = manifestFor(TEMPLATE, copySettings({}, undefined, {}));
    expect(everyDayBuild.version).toBe(TEMPLATE.version);
  });

  it('asks Google only for the narrow permission: files the extension made, and who is signed in', () => {
    expect(TEMPLATE.oauth2.scopes).toEqual(['https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/userinfo.email']);
  });

  it('is committed empty, so a fork starts with no Google client of ours (and a clear "not set up")', () => {
    const committed = JSON.parse(readFileSync(join(__dirname, '..', '..', 'extension.config.json'), 'utf8'));
    expect(committed).toEqual({ googleClientId: '', manifestKey: '' });
  });
});
