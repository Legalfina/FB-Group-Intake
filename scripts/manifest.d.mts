// Types for scripts/manifest.mjs (a plain script, so build.mjs can run it without compiling).
export interface CopySettings {
  googleClientId: string;
  manifestKey: string;
  /** Empty = the template's own version. */
  version: string;
}

/** What extension.config.json and extension.config.local.json may hold. */
export interface FileSettings {
  googleClientId?: string;
  manifestKey?: string;
}

export function copySettings(
  fileSettings: FileSettings | undefined,
  localSettings: FileSettings | undefined,
  environment: Record<string, string | undefined>
): CopySettings;

/** The manifest is a plain JSON object here: its shape is the browser's, checked by the browser when it loads it. */
export function manifestFor(template: Record<string, any>, settings: CopySettings): Record<string, any>;
