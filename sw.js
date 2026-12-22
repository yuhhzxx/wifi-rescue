/* Service Worker：把網頁存進裝置，沒網路也能打開 */
const CACHE = "wifi-rescue-v5";
const FILES = ["./", "index.html", "style.css", "script.js", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png"];

// 第一次打開：把檔案全部存起來
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

// 刪掉這個網站自己的舊版本
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("wifi-rescue-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 之後每次打開：先用存好的（秒開），同時在背景更新成最新版
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // API 不存
  if (url.pathname.endsWith("ping.txt")) return;                            // 測網路用的，絕對不能存

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const update = fetch(e.request, { cache: "no-cache" }).then(async (res) => {
      if (res.ok && !url.search) await cache.put(e.request, res.clone());
      return res;
    });
    if (saved) {
      e.waitUntil(update.catch(() => {}));
      return saved;
    }
    return update.catch(() => e.request.mode === "navigate" ? cache.match("index.html") : Response.error());
  })());
});
