/* =====================================================================
   SERVICE WORKER – cho phép chơi offline
   - Lần đầu mở game (có mạng): lưu sẵn mọi file vào Cache Storage.
   - File của game (cùng domain): ưu tiên mạng để luôn lấy bản mới nhất,
     mất mạng thì lấy bản đã lưu.
   - Three.js (CDN, có số phiên bản) và font: lấy bản đã lưu trước, đỡ tốn mạng.
   Thêm file mới vào src/ thì nên thêm vào PRECACHE (không bắt buộc: file nào
   đã được tải lúc online cũng tự được lưu lại).
   ===================================================================== */
const CACHE = 'arcade-idle-v5';
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';

const PRECACHE = [
  './',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'src/main.js',
  'src/config.js',
  'src/journey.js',
  'src/styles/main.css',
  ...['api', 'areas', 'characters', 'clients', 'core', 'data', 'entities', 'events', 'factory', 'game', 'labels',
    'meta', 'models', 'nav', 'optimize', 'player', 'save', 'stack', 'store', 'systems', 'three', 'workers', 'zones']
    .map(f => `src/engine/${f}.js`),
  'src/themes/pizza/theme.js',
  'src/themes/furniture/theme.js',
  THREE + 'build/three.module.js',
  THREE + 'examples/jsm/geometries/RoundedBoxGeometry.js',
];

// host bên ngoài: lấy cache trước (file không đổi theo thời gian)
const CACHE_FIRST = ['cdn.jsdelivr.net', 'fonts.gstatic.com'];
// host bên ngoài: trả cache ngay, cập nhật ngầm
const STALE_OK = ['fonts.googleapis.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // từng file riêng lẻ: một file lỗi không làm hỏng cả lần cài
    await Promise.all(PRECACHE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Response bị redirect không dùng được cho điều hướng trang → chép lại thành response thường
async function clean(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function put(req, res) {
  if (!res || !(res.ok || res.type === 'opaque')) return;
  const c = await caches.open(CACHE);
  await c.put(req, await clean(res));
}

async function fromCache(req) {
  const c = await caches.open(CACHE);
  let hit = await c.match(req);
  if (!hit && req.mode === 'navigate') hit = await c.match(req, { ignoreSearch: true }) || await c.match('./');
  return hit;
}

// Tải từ mạng, đồng thời lưu một bản vào cache (giữ service worker sống tới khi lưu xong)
// revalidate: hỏi lại server (bỏ qua bộ nhớ đệm HTTP của trình duyệt – GitHub Pages để max-age 10 phút),
// file không đổi thì server chỉ trả 304 rất nhẹ -> bản mới hiện ra ngay khi vừa deploy
function fetchAndSave(e, revalidate) {
  const r = e.request;
  const req = !revalidate ? r : r.mode === 'navigate' ? new Request(r.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(r, { cache: 'no-cache' });
  const net = fetch(req).then(res => [res, res.clone()]);
  e.waitUntil(net.then(([, copy]) => put(e.request, copy)).catch(() => {}));
  return net.then(([res]) => res);
}

// Mạng trước; mạng chậm quá 4s mà đã có bản lưu thì dùng bản lưu
async function networkFirst(e) {
  const req = e.request;
  const net = fetchAndSave(e, true);
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 4000)).then(() => fromCache(req));
  try {
    const res = await Promise.race([net, slow.then(hit => hit || net)]);
    return res.redirected && req.mode === 'navigate' ? clean(res) : res;
  } catch {
    const hit = await fromCache(req);
    if (hit) return hit;
    throw new Error('offline');
  }
}

async function cacheFirst(e) {
  return await fromCache(e.request) || fetchAndSave(e);
}

async function staleWhileRevalidate(e) {
  const net = fetchAndSave(e);
  net.catch(() => {});
  return await fromCache(e.request) || net;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) e.respondWith(networkFirst(e));
  else if (CACHE_FIRST.includes(url.hostname)) e.respondWith(cacheFirst(e));
  else if (STALE_OK.includes(url.hostname)) e.respondWith(staleWhileRevalidate(e));
});
