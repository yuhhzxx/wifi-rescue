/* Service Worker：把網頁存進裝置，沒網路也能打開 */
const CACHE = "wifi-rescue-v6";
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

// 上網抓檔案，但最多等 4 秒（被登入頁擋住時，連線常常會一直卡著不回應）
function fetchWithLimit(request) {
  return Promise.race([
    fetch(request, { cache: "no-cache" }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("等太久")), 4000)),
  ]);
}

// 之後每次打開：先用存好的（秒開），同時在背景更新成最新版
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // API 不存
  if (url.pathname.endsWith("ping.txt")) return;                            // 測網路用的，絕對不能存

  // 打開網頁時，一律直接拿存好的 index.html，不用等網路
  const isPage = e.request.mode === "navigate";
  const key = isPage ? "index.html" : e.request;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key, { ignoreSearch: true, ignoreVary: true });
    const update = fetchWithLimit(isPage ? "index.html" : e.request).then(async (res) => {
      if (res.ok) await cache.put(isPage ? "index.html" : url.origin + url.pathname, res.clone());
      return res;
    });
    if (saved) {
      update.catch(() => {});   // 背景更新失敗沒關係，下次再更新
      return saved;
    }
    return update.catch(() => Response.error());
  })());
});
