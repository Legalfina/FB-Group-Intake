// A stand-in for the browser's extension API: storage kept in memory, and hooks the tests set.
import { vi } from 'vitest';

export interface FakeChrome {
  /** What chrome.storage.local holds. */
  stored: Record<string, unknown>;
  /** Answers chrome.runtime.sendMessage. Tests replace it. */
  onMessage: (message: unknown) => Promise<unknown>;
  /** What chrome.runtime.getManifest() answers. */
  manifest: chrome.runtime.Manifest;
  /** The tokens Chrome's sign-in hands out, in order (the last one again once they run out); [] = nobody signed in. */
  googleTokens: string[];
  /** Tokens taken out of Chrome's cache by the code under test. */
  removedTokens: string[];
}

export function installFakeChrome(): FakeChrome {
  const fake: FakeChrome = {
    stored: {},
    onMessage: async () => undefined,
    manifest: {
      manifest_version: 3,
      name: 'FB Group Intake',
      version: '0.0.0',
      oauth2: { client_id: 'test-client.apps.googleusercontent.com', scopes: ['https://www.googleapis.com/auth/drive.file'] }
    } as chrome.runtime.Manifest,
    googleTokens: [],
    removedTokens: []
  };
  let tokensHandedOut = 0;
  const storageListeners = new Set<(changes: unknown, areaName: string) => void>();

  const local = {
    async get(key: string): Promise<Record<string, unknown>> {
      // structuredClone: like the real storage, callers get a copy, never the stored object itself.
      return key in fake.stored ? { [key]: structuredClone(fake.stored[key]) } : {};
    },
    async set(items: Record<string, unknown>): Promise<void> {
      Object.assign(fake.stored, structuredClone(items));
      storageListeners.forEach(listener => listener({}, 'local'));
    },
    async remove(key: string): Promise<void> {
      delete fake.stored[key];
      storageListeners.forEach(listener => listener({}, 'local'));
    }
  };

  vi.stubGlobal('chrome', {
    storage: {
      local,
      onChanged: {
        addListener: (listener: (changes: unknown, areaName: string) => void) => storageListeners.add(listener),
        removeListener: (listener: (changes: unknown, areaName: string) => void) => storageListeners.delete(listener)
      }
    },
    runtime: {
      sendMessage: (message: unknown) => fake.onMessage(message),
      getURL: (path: string) => `chrome-extension://test/${path}`,
      getManifest: () => fake.manifest
    },
    identity: {
      getAuthToken: async () => {
        if (fake.googleTokens.length === 0) {
          throw new Error('The user is not signed in.');
        }
        const token = fake.googleTokens[Math.min(tokensHandedOut, fake.googleTokens.length - 1)]!;
        tokensHandedOut++;
        return { token };
      },
      removeCachedAuthToken: async ({ token }: { token: string }) => void fake.removedTokens.push(token),
      clearAllCachedAuthTokens: async () => undefined
    },
    permissions: {
      contains: async () => true
    }
  });
  return fake;
}
