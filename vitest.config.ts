import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The page-reading code works on real DOM nodes, so every test gets a browser-like document.
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    restoreMocks: true
  }
});
