// Picking the next release's version (scripts/next-version.mjs): every release is one minor version after the newest
// tag, a version raised by hand in src/manifest.json wins, and the files that count as "the extension" all exist.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compareVersions, EXTENSION_FILES, newestReleaseTag, nextVersion, versionParts } from '../../scripts/next-version.mjs';

describe('reading versions', () => {
  it('reads plain three-part versions and release tags, and nothing else', () => {
    expect(versionParts('1.3.1')).toEqual([1, 3, 1]);
    expect(versionParts('v1.10.0')).toEqual([1, 10, 0]);
    expect(versionParts('1.4')).toBeNull();
    expect(versionParts('v1.4.0-beta')).toBeNull();
    expect(versionParts('release-1')).toBeNull();
  });

  it('compares them as numbers, not as text', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('v1.3.1', '1.4.0')).toBeLessThan(0);
    expect(compareVersions('2.0.0', 'v2.0.0')).toBe(0);
  });

  it('finds the newest release among the tags, skipping tags that are not releases', () => {
    expect(newestReleaseTag(['v1.0.0', 'v1.9.0', 'v1.10.0', 'v1.2.0'])).toBe('v1.10.0');
    expect(newestReleaseTag(['v1.3.1', 'v9-test', 'vacation', 'v1.3.0'])).toBe('v1.3.1');
    expect(newestReleaseTag([])).toBeNull();
  });
});

describe('the next version', () => {
  it('raises the minor version and starts the patch again at 0', () => {
    expect(nextVersion('v1.3.1', '1.3.1')).toBe('1.4.0');
    expect(nextVersion('v1.9.0', '1.3.1')).toBe('1.10.0');
  });

  it('takes the version in src/manifest.json when someone raised it past the newest release', () => {
    expect(nextVersion('v1.7.0', '2.0.0')).toBe('2.0.0');
    expect(nextVersion('v1.3.1', '1.4.0')).toBe('1.4.0');
  });

  it("goes on from the newest release when the manifest's version is the same or older", () => {
    expect(nextVersion('v2.0.0', '2.0.0')).toBe('2.1.0');
    expect(nextVersion('v1.7.0', '1.3.1')).toBe('1.8.0');
  });

  it("takes the manifest's version for the very first release", () => {
    expect(nextVersion(null, '1.0.0')).toBe('1.0.0');
  });

  it('refuses a manifest version that is not three numbers', () => {
    expect(() => nextVersion('v1.3.1', '1.4')).toThrow(/three numbers, like 1.4.0/);
  });
});

describe('what counts as the extension', () => {
  it('names only files and folders that exist, so a rename cannot quietly stop releases', () => {
    const repositoryFolder = join(__dirname, '..', '..');
    for (const path of EXTENSION_FILES) {
      expect(existsSync(join(repositoryFolder, path)), path).toBe(true);
    }
  });
});
