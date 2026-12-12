// Builds the extension into dist/: bundles each entry point with esbuild and copies the static files beside them.
// `node build.mjs --watch` rebuilds on every change (reload the extension in chrome://extensions to see it).
import { build, context } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const isWatching = process.argv.includes('--watch');
const outputFolder = 'dist';

/** Each of these becomes one file the manifest (or an HTML page) names. */
const entryPoints = {
  'service-worker': 'src/background/service-worker.ts',
  'content-script': 'src/content/content-script.ts',
  'options': 'src/options/options.tsx',
  'popup': 'src/popup/popup.tsx'
};

/** Files that ship as they are. */
const staticFiles = [
  ['src/manifest.json', 'manifest.json'],
  ['src/options/options.html', 'options.html'],
  ['src/options/options.css', 'options.css'],
  ['src/popup/popup.html', 'popup.html'],
  ['src/popup/popup.css', 'popup.css'],
  ['src/icons', 'icons'],
  ['src/images', 'images']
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

await rm(outputFolder, { recursive: true, force: true });
await mkdir(outputFolder, { recursive: true });
await copyStaticFiles();

if (isWatching) {
  const watcher = await context(buildOptions);
  await watcher.watch();
  console.log('Watching for changes. Static files (manifest, HTML, CSS, icons) are copied once: restart to pick those up.');
} else {
  await build(buildOptions);
}
