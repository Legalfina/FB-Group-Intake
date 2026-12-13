// Types for scripts/next-version.mjs (a plain script, so the workflow can run it without compiling).
export const EXTENSION_FILES: string[];

export function versionParts(text: string): [number, number, number] | null;

export function compareVersions(a: string, b: string): number;

export function newestReleaseTag(tags: string[]): string | null;

export function nextVersion(newestTag: string | null, manifestVersion: string): string;
