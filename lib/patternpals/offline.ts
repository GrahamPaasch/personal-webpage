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

/** Download diagrams a few at a time. Returns how many could not be saved. */
export const downloadDiagrams = async (
  cache: Cache,
  urls: string[],
  onSaved: () => void,
  signal: AbortSignal,
  concurrency = 6,
): Promise<number> => {
  const queue = urls.slice();
  let failed = 0;
  const worker = async () => {
    for (let url = queue.shift(); url && !signal.aborted; url = queue.shift()) {
      try {
        const response = await fetch(url, { cache: 'reload', signal });
        if (!response.ok) throw new Error(String(response.status));
        await cache.put(url, response);
        onSaved();
      } catch {
        failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return failed;
};
