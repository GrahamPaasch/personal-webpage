import { PATTERN_EXCERPTS } from './excerpts';
import { PATTERN_LIBRARY } from './patterns';

export const OFFLINE_WORKER_URL = '/patternpals-sw.js';
export const OFFLINE_SCOPE = '/patternpals';
/** Keep in sync with DIAGRAM_CACHE in public/patternpals-sw.js. */
export const DIAGRAM_CACHE = 'patternpals-diagrams-v1';

/** Every diagram a pattern card can show, once each. */
export const getDiagramUrls = (): string[] =>
  Array.from(new Set(PATTERN_LIBRARY.flatMap((pattern) => PATTERN_EXCERPTS[pattern.id]?.image ?? [])));

export const getMissingDiagrams = async (cache: Cache): Promise<string[]> => {
  const saved = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
  return getDiagramUrls().filter((url) => !saved.has(url));
};

/** Written by scripts/patternpals/pack_diagrams.mjs: images are stored back to back in each file. */
export type DiagramPack = { file: string; images: [url: string, bytes: number][] };
export const PACK_INDEX_URL = '/patternpals/packs/index.json';

/** Download the packs that hold missing diagrams. Returns how many diagrams could not be saved. */
export const downloadDiagrams = async (
  cache: Cache,
  missing: string[],
  onSaved: (count: number) => void,
  signal: AbortSignal,
  concurrency = 3,
): Promise<number> => {
  const wanted = new Set(missing);
  const index = await fetch(PACK_INDEX_URL, { cache: 'no-cache', signal });
  if (!index.ok) throw new Error(`pack index ${index.status}`);
  const packs = ((await index.json()) as DiagramPack[]).filter((pack) => pack.images.some(([url]) => wanted.has(url)));
  let saved = 0;
  const worker = async () => {
    for (let pack = packs.shift(); pack && !signal.aborted; pack = packs.shift()) {
      try {
        const response = await fetch(pack.file, { signal });
        if (!response.ok) throw new Error(String(response.status));
        const data = await response.arrayBuffer();
        if (data.byteLength !== pack.images.reduce((sum, [, bytes]) => sum + bytes, 0)) throw new Error('incomplete pack');
        let offset = 0;
        let count = 0;
        for (const [url, bytes] of pack.images) {
          if (wanted.has(url)) {
            await cache.put(url, new Response(data.slice(offset, offset + bytes), { headers: { 'Content-Type': 'image/webp' } }));
            count += 1;
          }
          offset += bytes;
        }
        saved += count;
        onSaved(count);
      } catch {
        // Counted as not saved below; the next tap retries only what is missing.
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return missing.length - saved;
};
