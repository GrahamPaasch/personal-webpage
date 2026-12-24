import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIAGRAM_CACHE, OFFLINE_WORKER_URL, downloadDiagrams, getDiagramUrls, getMissingDiagrams } from '@/lib/patternpals/offline';

const publicDir = path.join(process.cwd(), 'public');
const fakeCache = (saved: string[] = []) => {
  const store = new Map(saved.map((url) => [url, new Response('x')]));
  return {
    store,
    cache: {
      keys: async () => Array.from(store.keys()).map((url) => ({ url: `https://example.com${url}` })),
      put: async (url: string, response: Response) => void store.set(url, response),
    } as unknown as Cache,
  };
};

afterEach(() => vi.unstubAllGlobals());

describe('patternpals offline', () => {
  it('lists each diagram once and every file exists', () => {
    const urls = getDiagramUrls();
    expect(urls.length).toBeGreaterThan(900);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.filter((url) => !existsSync(path.join(publicDir, url)))).toEqual([]);
  });

  it('uses the same diagram cache as the service worker', () => {
    const worker = readFileSync(path.join(publicDir, OFFLINE_WORKER_URL), 'utf8');
    expect(worker).toContain(`const DIAGRAM_CACHE = '${DIAGRAM_CACHE}'`);
  });

  it('downloads only what is missing and counts failures', async () => {
    const [first, second, third] = getDiagramUrls();
    const { store, cache } = fakeCache([first]);
    expect(await getMissingDiagrams(cache)).not.toContain(first);
    vi.stubGlobal('fetch', async (url: string) => new Response('x', { status: url === third ? 500 : 200 }));
    const onSaved = vi.fn();
    expect(await downloadDiagrams(cache, [second, third], onSaved, new AbortController().signal)).toBe(1);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(store.has(second)).toBe(true);
    expect(store.has(third)).toBe(false);
  });
});
