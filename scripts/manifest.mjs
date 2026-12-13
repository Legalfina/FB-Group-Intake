// Makes the manifest the browser loads (dist/manifest.json) from src/manifest.json and the copy's own settings.
//
// The settings come from extension.config.json (committed, empty: a fork's starting point), then
// extension.config.local.json (git-ignored: a publisher's own values, never in the repository), then environment
// variables (a build server's):
//   googleClientId  GOOGLE_CLIENT_ID  the Google OAuth client ("Chrome extension" type) Sign in with Google uses.
//                                     Empty = the copy has no Sign in with Google at all: the manifest gets no oauth2
//                                     and no `identity` permission.
//   manifestKey     MANIFEST_KEY      the extension's public key, so an unpacked copy gets the same id as the published
//                                     one (Google's client is tied to that id). Empty = Chrome picks an id.
// Neither is secret. docs/forking.md says where each comes from.
//
// And one that only a build server gives:
//   version         EXTENSION_VERSION the version the publish workflow picked for this release
//                                     (scripts/next-version.mjs). Empty = the one in src/manifest.json.

/** The copy's settings: the committed file's, the local file's on top, the environment's on top of both. */
export function copySettings(fileSettings, localSettings, environment) {
  const committed = fileSettings ?? {};
  const local = localSettings ?? {};
  const pick = (name, environmentName) => (environment[environmentName] || local[name] || committed[name] || '').trim();
  return {
    googleClientId: pick('googleClientId', 'GOOGLE_CLIENT_ID'),
    manifestKey: pick('manifestKey', 'MANIFEST_KEY'),
    // Not from the settings files: a release's version is picked when it is published, never kept in a file.
    version: (environment.EXTENSION_VERSION ?? '').trim()
  };
}

/** The manifest to ship: the template with the copy's Google client and key filled in, or left out when empty. */
export function manifestFor(template, settings) {
  const manifest = structuredClone(template);

  if (settings.googleClientId.length > 0) {
    manifest.oauth2 = { ...manifest.oauth2, client_id: settings.googleClientId };
  } else {
    // An empty client id would make the browser refuse to load the extension: without one, no oauth2 at all.
    delete manifest.oauth2;
    // And no `identity` either: nothing else uses it, and the Chrome Web Store rejects a permission a copy can't use.
    manifest.permissions = manifest.permissions.filter(permission => permission !== 'identity');
  }

  if (settings.manifestKey.length > 0) {
    manifest.key = settings.manifestKey;
  }

  if (settings.version.length > 0) {
    manifest.version = settings.version;
  }
  return manifest;
}
