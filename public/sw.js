// Service worker: simpan file aplikasi agar bisa dipakai offline.
const VERSION = "v20";
const CACHE = "pajak-" + VERSION;
const ASSETS = ["/", "/index.html", "/style.css", "/data.js", "/calc.js", "/libur.js", "/xlsx.js", "/massal.js", "/app.js", "/tools.js", "/extra.js", "/manifest.webmanifest", "/template-pph21-massal.xlsx",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/icons/apple-touch-icon.png", "/fonts/jakarta.woff2", "/favicon.ico", "/icons/favicon-32.png", "/icons/logo-64.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Jaringan dulu (agar selalu versi terbaru), cache bila offline.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("/index.html")))
  );
});
