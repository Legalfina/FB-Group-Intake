import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Loads one of the made-up Facebook pages in test/fixtures into the test's document. */
export function loadPage(fileName: string): void {
  const html = readFileSync(join(__dirname, '..', 'fixtures', fileName), 'utf8');
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  document.documentElement.className = parsed.documentElement.className;
  document.title = parsed.title;
  document.body.innerHTML = parsed.body.innerHTML;
}

export const GROUP_PAGE_URL = 'https://www.facebook.com/groups/1234567890/member-requests';
