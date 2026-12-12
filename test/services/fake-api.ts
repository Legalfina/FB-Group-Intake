// A stand-in for a tool's API: answers by method + address, and records every call, so a test can say exactly what
// was (and was NOT) asked of the tool.
import { vi } from 'vitest';

export interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

/** "POST /contacts" → [status, body]. The first route whose method matches and whose text is in the address wins. */
export type Routes = Record<string, [number, unknown]>;

export function fakeApi(routes: Routes): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({
      method,
      url,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined
    });
    const match = Object.entries(routes).find(([route]) => {
      const [routeMethod, ...pathParts] = route.split(' ');
      return routeMethod === method && url.includes(pathParts.join(' '));
    });
    if (!match) return new Response(JSON.stringify({ message: `No fake route for ${method} ${url}` }), { status: 599 });
    const [status, body] = match[1];
    return new Response(body === null ? null : JSON.stringify(body), { status });
  });
  return calls;
}

/** The calls that write: what a "never overwrite" test checks. */
export function writes(calls: Call[]): Call[] {
  return calls.filter(call => call.method !== 'GET');
}
