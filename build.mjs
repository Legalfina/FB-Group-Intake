// Builds the extension into dist/: bundles each entry point with esbuild and copies the static files beside them.
// `node build.mjs --watch` rebuilds on every change (reload the extension in chrome://extensions to see it).
import { build, context } from 'esbuild';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { copySettings, manifestFor } from './scripts/manifest.mjs';

const isWatching = process.argv.includes('--watch');
const outputFolder = 'dist';

/** Each of these becomes one file the manifest (or an HTML page) names. */
const entryPoints = {
  'service-worker': 'src/background/service-worker.ts',
  'content-script': 'src/content/content-script.ts',
  'options': 'src/options/options.tsx',
  'popup': 'src/popup/popup.tsx'
};

/** Files that ship as they are. (The manifest is made, not copied: see writeManifest.) */
const staticFiles = [
  ['src/options/options.html', 'options.html'],
  ['src/options/options.css', 'options.css'],
  ['src/popup/popup.html', 'popup.html'],
  ['src/popup/popup.css', 'popup.css'],
  ['src/icons', 'icons'],
  ['src/images', 'images'],
  ['src/fonts', 'fonts']
];

const buildOptions = {
  entryPoints,
  outdir: outputFolder,
  bundle: true,
  // A content script cannot be an ES module, so everything is bundled as a plain script.
  format: 'iife',
  target: 'chrome120',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  // The Google Apps Script file is bundled as text: the options page shows it with a Copy button.
  loader: { '.gs': 'text' },
  // The Chrome Web Store reviews readable code faster, and this is an open source project: nothing is minified.
  minify: false,
  sourcemap: false,
  logLevel: 'info'
};

async function copyStaticFiles() {
  for (const [from, to] of staticFiles) {
    await cp(from, `${outputFolder}/${to}`, { recursive: true });
  }
}

/** dist/manifest.json: the template with this copy's Google client (scripts/manifest.mjs). */
async function writeManifest() {
  const template = JSON.parse(await readFile('src/manifest.json', 'utf8'));
  const fileSettings = JSON.parse(await readFile('extension.config.json', 'utf8'));
  // A publisher's own Google client and key (git-ignored), so the repository stays a clean starting point for forks.
  const hasLocalSettings = existsSync('extension.config.local.json');
  const localSettings = hasLocalSettings ? JSON.parse(await readFile('extension.config.local.json', 'utf8')) : undefined;
  const settings = copySettings(fileSettings, localSettings, process.env);
  await writeFile(`${outputFolder}/manifest.json`, JSON.stringify(manifestFor(template, settings), null, 2) + '\n');
  const signIn = settings.googleClientId
    ? 'with Sign in with Google'
    : 'without Sign in with Google (no googleClientId in extension.config.local.json, and no GOOGLE_CLIENT_ID)';
  console.log(`Manifest written ${signIn}.`);
}

await rm(outputFolder, { recursive: true, force: true });
await mkdir(outputFolder, { recursive: true });
await copyStaticFiles();
await writeManifest();

if (isWatching) {
  const watcher = await context(buildOptions);
  await watcher.watch();
  console.log('Watching for changes. Static files (manifest, HTML, CSS, icons) are copied once: restart to pick those up.');
} else {
  await build(buildOptions);
}
