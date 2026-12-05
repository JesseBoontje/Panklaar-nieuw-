// Panklaar service worker (P0): bewaart de app zelf, zodat hij ook zonder bereik opent.
// De API gaat altijd naar de server; recepten zonder bereik komen in P3.
const CACHE = "panklaar-app-v2";
const VAST = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(VAST)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  // Alleen eigen, oude caches van Panklaar weg.
  event.waitUntil(
    caches
      .keys()
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith("panklaar-app-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // Eerst het net (altijd de nieuwste app), zonder bereik de bewaarde versie.
  event.respondWith(
    fetch(event.request)
      .then((antwoord) => {
        if (antwoord.ok && (url.pathname === "/" || url.pathname.startsWith("/assets/"))) {
          const kopie = antwoord.clone();
          void caches.open(CACHE).then((c) => c.put(event.request, kopie));
        }
        return antwoord;
      })
      .catch(() => caches.match(event.request).then((r) => r ?? caches.match("/")).then((r) => r ?? Response.error())),
  );
});

// Meldingen (B3b): een timer die klaar is, ook als de telefoon op slot is.
self.addEventListener("push", (event) => {
  let data = { titel: "Panklaar", tekst: "" };
  try {
    data = event.data ? event.data.json() : data;
  } catch {
    // geen leesbare inhoud
  }
  event.waitUntil(
    self.registration.showNotification(String(data.titel || "Panklaar").slice(0, 60), {
      body: String(data.tekst || "").slice(0, 160),
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "panklaar-timer",
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ramen) => {
      for (const r of ramen) if ("focus" in r) return r.focus();
      return self.clients.openWindow("/");
    }),
  );
});
