/*
 * Offline and weak-signal support for /patternpals (registered by
 * components/PatternPalsOffline.tsx, scope /patternpals only).
 *
 * - Page: network first, but after NAV_TIMEOUT_MS the saved copy is used.
 * - Build files (/_next/static, content-hashed): saved copy first.
 * - Diagrams: saved copy first, refreshed in the background.
 * Everything else goes straight to the network.
 */
const SHELL_CACHE = 'patternpals-shell-v1';
const DIAGRAM_CACHE = 'patternpals-diagrams-v1'; // keep in sync with lib/patternpals/offline.ts
const SHELL_URL = '/patternpals';
const NAV_TIMEOUT_MS = 3000;
const MAX_BUILD_FILES = 200;
const DIAGRAM_PREFIX = '/patternpals/excerpts/';

const buildFilesIn = (text) =>
  Array.from(new Set(text.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || [])).map((url) => url.replace(/&amp;/g, '&'));

async function saveBuildFile(cache, url) {
  let response = await cache.match(url);
  if (!response) {
    response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    await cache.put(url, response.clone());
  }
  return response;
}

/** Store the page only once every file it needs is stored, so a saved page always works. */
async function saveShell(response) {
  const cache = await caches.open(SHELL_CACHE);
  const html = await response.clone().text();
  const files = buildFilesIn(html);
  const nested = await Promise.all(
    files.map(async (url) => {
      const file = await saveBuildFile(cache, url);
      if (!new URL(url, self.location.origin).pathname.endsWith('.css')) return [];
      const css = await file.clone().text();
      // Font URLs in the CSS are relative to the stylesheet.
      return Array.from(css.matchAll(/url\(["']?([^"')]+)["']?\)/g))
        .map((match) => new URL(match[1], new URL(url, self.location.origin)))
        .filter((u) => u.origin === self.location.origin && u.pathname.startsWith('/_next/static/'))
        .map((u) => u.pathname + u.search);
    }),
  );
  const fonts = Array.from(new Set(nested.flat()));
  await Promise.all(fonts.map((url) => saveBuildFile(cache, url)));
  await cache.put(SHELL_URL, response);

  const needed = new Set([SHELL_URL, ...files, ...fonts].map((url) => new URL(url, self.location.origin).href));
  const stale = (await cache.keys()).filter((request) => !needed.has(request.url));
  await Promise.all(stale.slice(0, Math.max(0, stale.length - MAX_BUILD_FILES)).map((request) => cache.delete(request)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch(SHELL_URL, { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`shell ${response.status}`);
        return saveShell(response);
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function savedPage(url) {
  const deepLink = url.pathname.match(/^\/patternpals\/patterns\/([^/]+)$/);
  if (deepLink) return Response.redirect(`${SHELL_URL}?pattern=${deepLink[1]}`, 302);
  return caches.match(SHELL_URL, { cacheName: SHELL_CACHE, ignoreSearch: true, ignoreVary: true });
}

function handleNavigation(event, url) {
  const fromNetwork = fetch(event.request);
  event.waitUntil(
    fromNetwork
      .then((response) => {
        if (url.pathname === SHELL_URL && response.ok && !response.redirected) return saveShell(response.clone());
      })
      .catch(() => {}),
  );
  const fallback = async () => (await savedPage(url)) || fromNetwork;
  const timeout = new Promise((resolve) => setTimeout(resolve, NAV_TIMEOUT_MS)).then(fallback);
  return Promise.race([fromNetwork.catch(fallback), timeout]);
}

async function handleBuildFile(request) {
  const cache = await caches.open(SHELL_CACHE);
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function handleDiagram(event) {
  const cache = await caches.open(DIAGRAM_CACHE);
  const path = new URL(event.request.url).pathname;
  const saved = await cache.match(path, { ignoreVary: true });
  const refresh = () =>
    fetch(path, { cache: 'no-cache' }).then(async (response) => {
      if (response.ok) await cache.put(path, response.clone());
      return response;
    });
  if (!saved) return refresh();
  const connection = self.navigator.connection;
  if (!connection || (!connection.saveData && connection.effectiveType === '4g')) event.waitUntil(refresh().catch(() => {}));
  return saved;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname === SHELL_URL || url.pathname.startsWith('/patternpals/patterns/')) event.respondWith(handleNavigation(event, url));
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(handleBuildFile(request));
  } else if (url.pathname.startsWith(DIAGRAM_PREFIX) && request.cache !== 'reload') {
    // 'reload' is the bulk download, which stores its own copies.
    event.respondWith(handleDiagram(event));
  }
});
