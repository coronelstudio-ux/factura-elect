// Guarda la app para usarla sin internet. Primero intenta la red (para recibir actualizaciones) y si no hay, usa la copia.
const CACHE = "facturador-v15a";
const ASSETS = ["./", "./index.html", "./app.js", "./kude-pdf.js", "./xml-preview.js", "../shared/nota-pedido-pdf.js", "./manifest.webmanifest", "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png",
  "../shared/core.js", "../shared/padron.js", "../shared/tenant.js", "../shared/styles.css", "../vendor/lz-string.min.js", "../vendor/jsQR.js", "../vendor/qrcode.js", "../vendor/jspdf.umd.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.startsWith("facturador-")).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./index.html"))));
});
