/* CareerForge AI service worker — plain JS, no build step (PROJECT_SPEC §27).
 *
 * Purpose: make saved materials (resumes, answer bank cards, assessments,
 * study materials) readable offline after their first visit.
 *
 * Strategy: stale-while-revalidate for same-origin GET requests — page
 * navigations, /_next/static/* assets and /api/* GET responses are served
 * from cache immediately when available and refreshed in the background.
 *
 * Never cached:
 *   - non-GET requests (mutations must always reach the server)
 *   - /api/data (the backup export contains the most sensitive data)
 *   - cross-origin requests (passed through untouched)
 *
 * Next.js chunks are content-hashed and cannot be enumerated ahead of time,
 * so only the "/" app shell is precached; everything else is filled in as it
 * is visited.
 */

const CACHE_NAME = "careerforge-v1";
const APP_SHELL = "/";

// Precache the app shell and take over immediately.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.add(new Request(APP_SHELL, { cache: "reload" })))
  );
  self.skipWaiting();
});

// Delete old cache versions (anything that is not the current CACHE_NAME).
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

/**
 * Only same-origin GET requests are handled; everything else passes through
 * to the network untouched (never cached).
 */
function shouldHandle(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  // The backup export holds the most sensitive data - never write it to cache.
  if (url.pathname === "/api/data" || url.pathname.startsWith("/api/data/")) {
    return false;
  }
  // File downloads (resume PDF/DOCX/TXT/JSON, CSV exports) pass through
  // untouched: responses routed through a service worker lose their download
  // filename semantics in Chromium, and export files contain personal data
  // that must never be cached.
  if (url.pathname.includes("/export")) {
    return false;
  }
  return true;
}

/**
 * Stale-while-revalidate: respond from the cache immediately when a copy
 * exists, and refresh that copy from the network in the background.
 * Returns null only when neither the cache nor the network could answer.
 */
async function staleWhileRevalidate(event) {
  const request = event.request;
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  // Network fetch that refreshes the cached copy in the background.
  const refresh = fetch(request).then(
    (response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    },
    () => null // offline / network error: the cached copy stands
  );

  if (cached) {
    event.waitUntil(refresh); // revalidate behind the cached response
    return cached;
  }
  return (await refresh) || null;
}

/**
 * Navigations use the same stale-while-revalidate strategy, but when the page
 * itself is not cached and the network is down we fall back to the cached "/"
 * app shell so the app still opens offline.
 */
async function handleNavigation(event) {
  const response = await staleWhileRevalidate(event);
  if (response) return response;
  const cache = await caches.open(CACHE_NAME);
  const shell = await cache.match(APP_SHELL);
  return shell || Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (!shouldHandle(request)) return; // pass through to the network

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }
  // /_next/static/* assets and /api/* GET responses (saved materials).
  event.respondWith(staleWhileRevalidate(event).then((r) => r || Response.error()));
});
