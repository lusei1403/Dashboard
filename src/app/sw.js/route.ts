/**
 * Service Worker der PWA. Wird pro Deployment mit neuer Versionsnummer
 * ausgeliefert – so erkennt das Handy, dass es ein Update gibt.
 */
const VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";

const PAGES = ["/", "/todos", "/woche", "/morgen", "/gesundheit", "/review", "/rueckblick", "/einstellungen"];

const script = `
const VERSION = ${JSON.stringify(VERSION)};
const CACHE = "dashboard-" + VERSION;
const STATIC_CACHE = "dashboard-static";
const PAGES = ${JSON.stringify(PAGES)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(PAGES.map((p) => c.add(p).catch(() => {}))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Unveränderliche Build-Dateien: aus dem Speicher, sonst laden und merken
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // Seiten: zuerst Netz (immer aktuell), offline aus dem Speicher
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => {
          const c = await caches.open(CACHE);
          return (await c.match(url.pathname)) || (await c.match("/")) || Response.error();
        })
    );
    return;
  }

  // Icons & Manifest: Netz, sonst Speicher
  if (/\\.(png|svg|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || Response.error()))
    );
  }
});
`;

export function GET() {
  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}
