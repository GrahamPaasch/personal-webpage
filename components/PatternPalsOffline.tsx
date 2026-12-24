'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DIAGRAM_CACHE,
  OFFLINE_SCOPE,
  OFFLINE_WORKER_URL,
  downloadDiagrams,
  getDiagramUrls,
  getMissingDiagrams,
} from '@/lib/patternpals/offline';

const TOTAL = getDiagramUrls().length;

/** Registers the offline worker and offers the one-time diagram download. */
export default function PatternPalsOffline() {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [problem, setProblem] = useState('');
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator) || !('caches' in window)) return;
    let cancelled = false;
    const setup = async () => {
      const cache = await caches.open(DIAGRAM_CACHE);
      const missing = await getMissingDiagrams(cache);
      if (!cancelled) setSaved(TOTAL - missing.length);
      const registration = await navigator.serviceWorker.register(OFFLINE_WORKER_URL, { scope: OFFLINE_SCOPE });
      const worker = registration.active ?? registration.waiting ?? registration.installing;
      const check = () => {
        if (!cancelled && registration.active?.state === 'activated') setReady(true);
      };
      check();
      worker?.addEventListener('statechange', check);
    };
    setup().catch(() => {});
    return () => {
      cancelled = true;
      abort.current?.abort();
    };
  }, []);

  const download = useCallback(async () => {
    const controller = new AbortController();
    abort.current = controller;
    setDownloading(true);
    setProblem('');
    try {
      await navigator.storage?.persist?.().catch(() => false);
      const cache = await caches.open(DIAGRAM_CACHE);
      const missing = await getMissingDiagrams(cache);
      setSaved(TOTAL - missing.length);
      const failed = await downloadDiagrams(cache, missing, (more) => setSaved((count) => (count ?? 0) + more), controller.signal);
      if (failed > 0 && !controller.signal.aborted) setProblem(`${failed} didn’t download. Tap to try those again.`);
    } catch {
      if (!controller.signal.aborted) setProblem('The download didn’t start. Check your connection and try again.');
    }
    setDownloading(false);
  }, []);

  if (saved === null) return null;
  const complete = saved >= TOTAL;

  return (
    <div className="patternpals-offline" aria-live="polite">
      {downloading ? (
        <>
          <span>Saving diagrams: {saved} of {TOTAL}. Keep this page open.</span>
          <progress value={saved} max={TOTAL} aria-label="Diagrams saved" />
          <button type="button" className="patternpals-link-button" onClick={() => abort.current?.abort()}>Stop</button>
        </>
      ) : complete ? (
        <span>{ready ? '✅ Saved on this device. PatternPals works offline.' : 'Diagrams saved. Finishing setup…'}</span>
      ) : (
        <>
          <button type="button" className="patternpals-chip" onClick={download}>
            {saved > 0 ? `📥 Save the other ${TOTAL - saved} diagrams for offline` : '📥 Save for offline (about 70 MB)'}
          </button>
          {problem ? <span>{problem}</span> : null}
        </>
      )}
    </div>
  );
}
