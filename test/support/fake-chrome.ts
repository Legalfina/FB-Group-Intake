// A stand-in for the browser's extension API: storage kept in memory, and hooks the tests set.
import { vi } from 'vitest';

export interface FakeChrome {
  /** What chrome.storage.local holds. */
  stored: Record<string, unknown>;
  /** Answers chrome.runtime.sendMessage. Tests replace it. */
  onMessage: (message: unknown) => Promise<unknown>;
}

export function installFakeChrome(): FakeChrome {
  const fake: FakeChrome = { stored: {}, onMessage: async () => undefined };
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
      getURL: (path: string) => `chrome-extension://test/${path}`
    },
    permissions: {
      contains: async () => true
    }
  });
  return fake;
}
