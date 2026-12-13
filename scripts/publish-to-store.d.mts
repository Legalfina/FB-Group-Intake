// Types for scripts/publish-to-store.mjs (a plain script, so the workflow can run it without compiling).
export interface ServiceAccount {
  clientEmail: string;
  privateKey: string;
}

export interface PublishSettings {
  zipPath: string;
  version: string;
  publisherId: string;
  extensionId: string;
  publishType: 'DEFAULT_PUBLISH' | 'STAGED_PUBLISH';
  /** Null when an access token was given directly. */
  serviceAccount: ServiceAccount | null;
  accessToken: string;
}

export const PUBLISH_TYPES: string[];

export function readPublishSettings(commandLineArguments: string[], environment: Record<string, string | undefined>): PublishSettings;

export function serviceAccountFrom(json: string): ServiceAccount;

export function signedJwt(serviceAccount: ServiceAccount, nowSeconds: number): string;

export function storeAddresses(publisherId: string, extensionId: string): { upload: string; fetchStatus: string; publish: string };

/** The store's fetchStatus answer is a plain JSON object here: its shape is the API's. */
export function storeAlreadyHas(itemStatus: Record<string, any> | null | undefined, version: string): boolean;

/** The earlier version the store is still reviewing (or holding for Publish), or null when it takes a new upload. */
export function versionStillInReview(itemStatus: Record<string, any> | null | undefined): string | null;

/** The readable lines in the details Google's APIs add to an error (reasons, broken fields or rules, help links). */
export function errorDetailLines(details: unknown): string[];

/** The store's explanation of a refused call, with what to check when it is a permission refusal (HTTP 403). */
export function refusalMessage(status: number, answer: { text: string; json: Record<string, any> | null }): string;

export function uploadProgress(uploadState: string | undefined): 'finished' | 'processing' | 'failed';
