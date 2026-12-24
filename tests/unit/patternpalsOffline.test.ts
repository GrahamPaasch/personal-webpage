import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiagramPack } from '@/lib/patternpals/offline';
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

  it('unpacks every diagram byte for byte, and reports a failed pack', async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), 'packs-'));
    try {
      execFileSync('node', ['scripts/patternpals/pack_diagrams.mjs', outDir]);
      const packs = JSON.parse(readFileSync(path.join(outDir, 'index.json'), 'utf8')) as DiagramPack[];
      expect(packs.length).toBeLessThan(60);
      let broken = '';
      vi.stubGlobal('fetch', async (url: string) =>
        url === broken ? new Response('', { status: 503 }) : new Response(readFileSync(path.join(outDir, path.basename(url)))),
      );
      const { store, cache } = fakeCache();
      const missing = await getMissingDiagrams(cache);
      broken = packs[1].file;
      expect(await downloadDiagrams(cache, missing, () => {}, new AbortController().signal)).toBe(packs[1].images.length);
      broken = '';
      const rest = await getMissingDiagrams(cache);
      expect(rest.length).toBe(packs[1].images.length);
      expect(await downloadDiagrams(cache, rest, () => {}, new AbortController().signal)).toBe(0);
      for (const url of missing) {
        const saved = Buffer.from(await store.get(url)!.arrayBuffer());
        expect(saved.equals(readFileSync(path.join(publicDir, url)))).toBe(true);
      }
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
