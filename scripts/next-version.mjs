// Picks the version the next release gets, for the workflow in .github/workflows/check-and-publish.yml.
//
// Every push to main that changes the extension is released as the next minor version: the newest release tag with
// its middle number raised by one (v1.3.1 → 1.4.0, then 1.5.0, …), so nobody raises the version by hand. Nothing is
// committed back to main: the release tags on GitHub record what was released, and the workflow builds with the
// version picked here (EXTENSION_VERSION, read by scripts/manifest.mjs).
//
// The version in src/manifest.json is the smallest the next release may have. It only needs changing to jump, for
// example to 2.0.0: when it is ahead of the newest release, the next release takes it as it is.
//
//   node scripts/next-version.mjs
//
// prints what it found. In GitHub Actions it also gives the step three outputs: version, previous_tag (empty before
// the first release) and has_changes ("true" or "false").
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * What goes into the packed extension. A push that changes none of these (only docs, say) is not released: users
 * would download an update with nothing new in it, and the store would review it all the same.
 */
export const EXTENSION_FILES = [
  'src',
  'build.mjs',
  'scripts/manifest.mjs',
  'package.json',
  'package-lock.json',
  'extension.config.json'
];

// ---- Versions ----------------------------------------------------------------------------------------------------

/** A plain three-part version ("1.3.1", or a tag like "v1.3.1") as three numbers, or null for anything else. */
export function versionParts(text) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  if (match === null) {
    return null;
  }
  return match.slice(1).map(Number);
}

/** Below zero when a is older than b, above zero when it is newer, zero when they are the same. */
export function compareVersions(a, b) {
  const partsOfA = versionParts(a);
  const partsOfB = versionParts(b);
  for (let index = 0; index < 3; index += 1) {
    const difference = partsOfA[index] - partsOfB[index];
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

/** The newest release among the repository's tags (v1.3.1, v1.4.0, …), or null before the first release. */
export function newestReleaseTag(tags) {
  const releaseTags = tags.filter(tag => tag.startsWith('v') && versionParts(tag) !== null);
  let newest = null;
  for (const tag of releaseTags) {
    // Compared as numbers, so v1.10.0 is newer than v1.9.0.
    const isNewer = newest === null || compareVersions(tag, newest) > 0;
    if (isNewer) {
      newest = tag;
    }
  }
  return newest;
}

/**
 * The next release's version: one minor version after the newest release (1.3.1 → 1.4.0), or src/manifest.json's
 * version when someone raised it past that by hand (to 2.0.0, say). The very first release takes the manifest's.
 */
export function nextVersion(newestTag, manifestVersion) {
  if (versionParts(manifestVersion) === null) {
    throw new Error(`The version in src/manifest.json must be three numbers, like 1.4.0, not "${manifestVersion}".`);
  }
  if (newestTag === null) {
    return manifestVersion;
  }

  const manifestIsAhead = compareVersions(manifestVersion, newestTag) > 0;
  if (manifestIsAhead) {
    return manifestVersion;
  }

  const [major, minor] = versionParts(newestTag);
  return `${major}.${minor + 1}.0`;
}

// ---- Asking git --------------------------------------------------------------------------------------------------

function releaseTags() {
  const run = spawnSync('git', ['tag', '--list', 'v*'], { encoding: 'utf8' });
  if (run.status !== 0) {
    throw new Error(`git could not list the tags: ${run.stderr}`);
  }
  return run.stdout.split('\n').filter(line => line.trim() !== '');
}

/** Whether anything that goes into the extension changed between that release and this commit. */
function extensionChangedSince(tag) {
  const run = spawnSync('git', ['diff', '--quiet', tag, 'HEAD', '--', ...EXTENSION_FILES], { encoding: 'utf8' });
  // `git diff --quiet` exits with 0 when nothing differs and 1 when something does; anything else is a failure.
  if (run.status === 0) {
    return false;
  }
  if (run.status === 1) {
    return true;
  }
  throw new Error(`git could not compare ${tag} with this commit: ${run.stderr}`);
}

// ---- The run -----------------------------------------------------------------------------------------------------

/** In GitHub Actions, makes the values this step's outputs (steps.<id>.outputs.<name>). */
function giveStepOutputs(outputs) {
  const outputFile = process.env.GITHUB_OUTPUT;
  if (!outputFile) {
    return;
  }
  const lines = Object.entries(outputs).map(([name, value]) => `${name}=${value}\n`);
  appendFileSync(outputFile, lines.join(''));
}

/** A line that GitHub Actions also shows on the run's summary page. */
function notice(message) {
  const prefix = process.env.GITHUB_ACTIONS === 'true' ? '::notice::' : '';
  console.log(`${prefix}${message}`);
}

function main() {
  const manifestVersion = JSON.parse(readFileSync('src/manifest.json', 'utf8')).version;
  const previousTag = newestReleaseTag(releaseTags());
  const version = nextVersion(previousTag, manifestVersion);
  const isFirstRelease = previousTag === null;
  const hasChanges = isFirstRelease || extensionChangedSince(previousTag);

  if (isFirstRelease) {
    console.log(`No release yet: the first one will be ${version}.`);
  } else if (hasChanges) {
    console.log(`The extension changed since ${previousTag}: the next release is ${version}.`);
  } else {
    notice(`Nothing in the extension changed since ${previousTag} (only docs or other files), so there is no new version to publish.`);
  }

  giveStepOutputs({ version, previous_tag: previousTag ?? '', has_changes: String(hasChanges) });
}

// Run only when started as a script, not when a test imports the helpers above.
const isRunAsScript = process.argv[1] != null && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isRunAsScript) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
