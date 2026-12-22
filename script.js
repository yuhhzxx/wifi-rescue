/* ============================================================
   Wi-Fi Rescue
   1. 設定   2. 偵測裝置   3. 急救按鈕和步驟   4. 紅綠燈
   5. 附近 Wi-Fi（★ API，簡報講這段）   6. 離線
   ============================================================ */

/* ---------- 1. 設定 ---------- */

// 開放資料 API：OpenStreetMap 的搜尋服務，免費、不用申請金鑰
const API_URL = "https://nominatim.openstreetmap.org/search";

// 要找哪些地方（左邊是給 API 的關鍵字，右邊是顯示的中文）
const PLACE_TYPES = { library: "圖書館", cafe: "咖啡廳", fast_food: "速食店" };

const $ = (id) => document.getElementById(id);

// 急救網址：一定要是 http:// 開頭（沒加密），Wi-Fi 才有機會把你轉到登入頁
const LINKS = {
  apple:   { name: "Apple 檢測頁",  url: "http://captive.apple.com", note: "出現 Success 但還是不能上網，就重新整理那一頁" },
  never:   { name: "NeverSSL",      url: "http://neverssl.com", note: "看到 NeverSSL 的英文頁面代表已經連上了" },
  google:  { name: "Android 檢測頁", url: "http://connectivitycheck.gstatic.com/generate_204", note: "一片空白是正常的，代表已經連上了" },
  forever: { name: "HTTP Forever",  url: "http://httpforever.com", note: "備用，前面沒反應再試" },
};

// 每種裝置：best 是最推薦的黃色大按鈕，others 是備用網址，steps 是排障步驟
const DEVICES = {
  iphone: {
    label: "iPhone / iPad", best: "apple", others: ["never", "forever"],
    steps: [
      ["關閉 iCloud 私密轉送", "設定 → 最上面你的名字 → iCloud → 私密轉送"],
      ["關閉 VPN", "設定 → 一般 → VPN 與裝置管理"],
      ["忘記此網路，再重連", "設定 → Wi-Fi → 網路旁的 ⓘ → 忘記此網路設定"],
    ],
  },
  mac: {
    label: "Mac", best: "apple", others: ["never", "forever"],
    steps: [
      ["關閉私密轉送和 VPN", "系統設定 → 你的名字 → iCloud → 私密轉送；VPN 從它的 App 關閉"],
      ["開無痕視窗再按一次", "Safari 按 ⇧⌘N，Chrome 也是 ⇧⌘N"],
      ["重開 Wi-Fi", "點右上角 Wi-Fi 圖示，關掉等 3 秒再打開"],
    ],
  },
  android: {
    label: "Android", best: "google", others: ["never", "forever"],
    steps: [
      ["暫時關閉行動數據", "從螢幕上方往下滑，關掉行動數據"],
      ["關閉私人 DNS", "在設定裡搜尋「私人 DNS」，改成關閉"],
      ["重新連線 Wi-Fi", "設定 → Wi-Fi → 忘記這個網路，再連一次"],
    ],
  },
  windows: {
    label: "Windows", best: "never", others: ["forever", "apple"],
    steps: [
      ["暫時關閉 VPN 或防毒的網頁防護", "只關一下下，登入後馬上開回來"],
      ["開無痕視窗再按一次", "Chrome、Edge 按 Ctrl + Shift + N"],
      ["用系統內建的網路診斷", "在開始選單搜尋「疑難排解」→ 其他疑難排解員 → 網際網路連線"],
    ],
  },
};

/* ---------- 2. 偵測裝置 ---------- */

function detectDevice() {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return { key: "iphone", name: "iPhone" };
  // iPad 會假裝自己是 Mac，但 Mac 沒有觸控螢幕，所以用觸控點數分辨
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return { key: "iphone", name: "iPad" };
  if (/Android/.test(ua)) return { key: "android", name: "Android" };
  if (/Macintosh/.test(ua)) return { key: "mac", name: "macOS" };
  if (/Windows/.test(ua)) return { key: "windows", name: "Windows" };
  return { key: "windows", name: "其他裝置" };
}

function detectBrowser() {
  const ua = navigator.userAgent;
  // 順序很重要：很多瀏覽器的名稱裡都同時寫了 Chrome 和 Safari
  if (/Line\//.test(ua)) return "LINE 內建瀏覽器";
  if (/Edg|EdgiOS/.test(ua)) return "Edge";
  if (/SamsungBrowser/.test(ua)) return "Samsung 瀏覽器";
  if (/Firefox|FxiOS/.test(ua)) return "Firefox";
  if (/Chrome|CriOS/.test(ua)) return "Chrome";
  if (/Safari/.test(ua)) return "Safari";
  return "瀏覽器";
}

/* ---------- 3. 急救按鈕和步驟 ---------- */

function showDevice(key) {
  const device = DEVICES[key];

  $("deviceTabs").querySelectorAll("button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.device === key));

  // 主畫面只放一顆最推薦的按鈕
  const best = LINKS[device.best];
  $("mainButton").innerHTML = `<a class="rescue best" href="${best.url}" target="_blank" rel="noopener noreferrer">
    <strong>叫出登入頁</strong><code>${best.url}</code></a>
    <small>${best.note}。瀏覽器跳警告就按繼續。</small>`;

  // 其他備用網址收在下面
  $("otherButtons").innerHTML = device.others.map((id) =>
    `<a class="rescue" href="${LINKS[id].url}" target="_blank" rel="noopener noreferrer">${LINKS[id].name}</a>`).join("");

  $("steps").innerHTML = device.steps.map(([title, how]) =>
    `<li><label><input type="checkbox"><span><strong>${title}</strong><span>${how}</span></span></label></li>`).join("");
}

$("deviceTabs").addEventListener("click", (e) => {
  const key = e.target.dataset.device;
  if (key) showDevice(key);
});

// 點右上角的裝置標籤，展開或收起裝置選單
$("deviceTag").addEventListener("click", () => {
  const tabs = $("deviceTabs");
  tabs.hidden = !tabs.hidden;
  $("deviceTag").setAttribute("aria-expanded", !tabs.hidden);
});

/* ---------- 4. 紅綠燈 ---------- */

let triedRescue = false;  // 是否按過急救按鈕（用來判斷「救援成功」）
let isChecking = false;
let forced = false;       // 綠燈時，使用者自己打開急救功能

function setStatus(type, title, text) {
  $("status").className = "status " + type;
  if (type === "bad") document.body.classList.add("need-help");      // 紅燈：急救按鈕和步驟才出現
  if (type === "good" && !forced) document.body.classList.remove("need-help");  // 綠燈：收起來
  $("statusTitle").textContent = title;
  $("statusText").textContent = text;
}

// 測試 1：抓自己網站上的小檔案，回傳花了幾毫秒
async function pingSite() {
  const start = performance.now();
  const res = await fetch("ping.txt?t=" + Date.now(), { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if ((await res.text()).trim() !== "ok") throw new Error("內容不對");
  return Math.round(performance.now() - start);
}

// 測試 2：連 Google 的檢測網址（https 加密，登入頁沒辦法假冒）
async function pingGoogle() {
  const start = performance.now();
  await fetch("https://www.gstatic.com/generate_204?t=" + Date.now(), { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(6000) });
  return Math.round(performance.now() - start);
}

async function checkNetwork() {
  if (isChecking) return;

  // 第一關：連 Wi-Fi 或行動數據都沒開
  if (!navigator.onLine) {
    setStatus("bad", "沒有連上網路", "先到設定連上 Wi-Fi，再回來按黃色按鈕");
    return;
  }

  // 第二關：真的連出去抓東西，抓得到才算有網路
  isChecking = true;
  try {
    const ms = await Promise.any([pingSite(), pingGoogle()]);   // 兩個有一個成功就算
    setStatus("good", triedRescue ? "救援成功，連上了" : "網路正常", `延遲 ${ms} ms`);
    triedRescue = false;
  } catch {
    setStatus("bad", "可能被登入頁擋住", "有連線，但上不了網。按黃色按鈕");
    if (triedRescue) $("stepsBox").open = true;   // 按過還是沒好，才自動打開步驟
  } finally {
    isChecking = false;
  }
}

$("recheckBtn").addEventListener("click", () => {
  setStatus("checking", "檢查中…", "正在測試你的網路");
  checkNetwork();
});
// 綠燈但 Wi-Fi 還是不能用（例如手機其實在用行動數據）：自己打開急救功能
$("forceBtn").addEventListener("click", () => {
  document.body.classList.add("need-help");
  forced = true;
});
window.addEventListener("online", checkNetwork);
window.addEventListener("offline", checkNetwork);
// 從登入頁切回來時，馬上重新檢查
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkNetwork(); });
setInterval(() => { if (!document.hidden) checkNetwork(); }, 15000);

document.addEventListener("click", (e) => {
  const link = e.target.closest("a.rescue");
  if (!link) return;
  // 網址後面加上現在的時間，瀏覽器才不會拿以前存的舊畫面來用
  link.href = link.href.split("?")[0] + "?t=" + Date.now();
  if ($("status").classList.contains("bad")) {
    triedRescue = true;
  }
});

/* ---------- 5. 附近 Wi-Fi ---------- */

/* ★★★ 簡報講這一段：動作 → 數值 → API → 改變畫面 ★★★ */

// 【Event】使用者按下「用我的位置找」
$("nearBtn").addEventListener("click", async () => {
  try {
    // 【抓取數值】手機現在的緯度和經度
    showMessage("正在抓你的位置…");
    const { latitude, longitude } = await getPosition();

    // 【API 串接】把位置傳給 OpenStreetMap，拿回附近的地點
    const places = await findPlaces(latitude, longitude);

    // 【改變網頁物件】把結果變成清單，放進 <ul id="nearList">
    showPlaces(places);
    savePlaces(places);   // 存進手機，斷網也看得到
  } catch (error) {
    showMessage(error.message);
  }
});

/* ★★★ 到這裡 ★★★ */

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("這個瀏覽器不能抓位置，請在下面輸入地點。"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      () => reject(new Error("抓不到位置，請允許定位，或在下面輸入地點。")),
      { timeout: 10000, maximumAge: 60000 });
  });
}

// 呼叫 API。官方規定每秒最多 1 次，所以太快時先等一下
let lastCall = 0;
async function callApi(params) {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const query = new URLSearchParams({ format: "jsonv2", "accept-language": "zh-TW", ...params });
  try {
    const res = await fetch(`${API_URL}?${query}`, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    throw new Error("現在查不到，可能沒有網路。如果之前查過，下面會顯示上次的結果。");
  }
}

async function findPlaces(lat, lon) {
  $("nearBtn").disabled = true;
  try {
    // 先找方圓約 1 公里，太少再放大到 5 公里
    for (const km of [1, 5]) {
      const found = [];
      const dLat = km / 111;
      const dLon = km / (111 * Math.cos(lat * Math.PI / 180));
      for (const type in PLACE_TYPES) {
        showMessage(`正在找${PLACE_TYPES[type]}…`);
        const data = await callApi({
          q: `[${type}]`, limit: 40, bounded: 1, extratags: 1,
          viewbox: [lon - dLon, lat + dLat, lon + dLon, lat - dLat].join(","),
        });
        for (const item of data) {
          const wifi = item.extratags?.internet_access;
          if (!item.name || wifi === "no") continue;
          found.push({
            name: item.name, type: PLACE_TYPES[type], lat: +item.lat, lon: +item.lon,
            sure: wifi === "wlan" || wifi === "yes",
            meters: distance(lat, lon, +item.lat, +item.lon),
          });
        }
      }
      if (found.length >= 3 || km === 5) {
        // 確定有 Wi-Fi 的排前面，再依距離由近到遠，最多 10 個
        return found.sort((a, b) => b.sure - a.sure || a.meters - b.meters).slice(0, 10);
      }
    }
  } finally {
    $("nearBtn").disabled = false;
  }
}

// 兩個經緯度之間的直線距離（公尺）
function distance(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const x = (lon2 - lon1) * rad * Math.cos((lat1 + lat2) / 2 * rad);
  const y = (lat2 - lat1) * rad;
  return Math.round(Math.hypot(x, y) * 6371000);
}

function showMessage(text) { $("nearMsg").textContent = text; }

function showPlaces(places, savedTime) {
  $("nearList").replaceChildren(...places.map((p) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;
    a.target = "_blank";
    a.rel = "noopener";
    const name = document.createElement("strong");
    name.textContent = p.name;   // 用 textContent，外部資料才不會被當成程式執行
    const dist = document.createElement("span");
    dist.className = "dist";
    dist.textContent = p.meters < 1000 ? `${p.meters} m` : `${(p.meters / 1000).toFixed(1)} km`;
    const info = document.createElement("small");
    info.textContent = p.type + (p.sure ? "・地圖標示有 Wi-Fi" : "・不確定有沒有，先問店家");
    if (p.sure) info.className = "sure";
    a.append(name, dist, info);
    li.append(a);
    return li;
  }));
  if (!places.length) showMessage("附近沒找到，換個地點試試。");
  else if (savedTime) showMessage(`上次查的結果（${savedTime}），距離是當時的位置`);
  else showMessage(`找到 ${places.length} 個，距離是直線距離`);
}

function savePlaces(places) {
  if (!places.length) return;
  const time = new Date().toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  try { localStorage.setItem("nearby", JSON.stringify({ time, places })); } catch { /* 存不了也不影響使用 */ }
}

function loadSavedPlaces() {
  try {
    const saved = JSON.parse(localStorage.getItem("nearby"));
    if (saved) showPlaces(saved.places, saved.time);
  } catch { /* 沒有存過 */ }
}

// 不想給定位的人：輸入地點，先用 API 查出經緯度，再找附近
$("placeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("placeInput").value.trim();
  if (!text || $("nearBtn").disabled) return;
  $("nearBtn").disabled = true;
  try {
    showMessage(`正在找「${text}」…`);
    const [place] = await callApi({ q: text, limit: 1, countrycodes: "tw" });
    if (!place) throw new Error(`找不到「${text}」，換個寫法試試。`);
    const places = await findPlaces(+place.lat, +place.lon);
    showPlaces(places);
    savePlaces(places);
  } catch (error) {
    showMessage(error.message);
  } finally {
    $("nearBtn").disabled = false;
  }
});

/* ---------- 6. 離線使用 ---------- */

async function setupOffline() {
  const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (location.protocol === "file:") {
    $("offlineMsg").textContent = "這是電腦裡的預覽，上架後才能離線使用。";
    return;
  }
  if (!("serviceWorker" in navigator)) {
    $("offlineMsg").textContent = "這個瀏覽器不支援離線，請改用 Safari 或 Chrome 開啟。";
    return;
  }
  try {
    await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
    let text = "沒網路也能打開。";
    if (!installed && detectDevice().key === "iphone") text += "記得按「分享 → 加入主畫面」，才不會被 Safari 清掉。";
    $("offlineMsg").textContent = text;
  } catch {
    $("offlineMsg").textContent = "離線版還沒準備好，有網路時重新整理一次。";
  }
}

// Chrome / Edge 可以直接安裝時，才顯示安裝按鈕
let installEvent = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  $("installBtn").hidden = false;
});
$("installBtn").addEventListener("click", () => {
  installEvent?.prompt();
  $("installBtn").hidden = true;
});

/* ---------- 開始執行 ---------- */

const device = detectDevice();
$("deviceTag").textContent = `已偵測裝置：${device.name} / ${detectBrowser()}`;
showDevice(device.key);
loadSavedPlaces();
checkNetwork();
setupOffline();
