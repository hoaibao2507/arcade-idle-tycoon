import { THREE } from './three.js';
import { $, time } from './core.js';
import { store, tick } from './game.js';
import { IG } from './stack.js';
import { Store } from './store.js';
import { BOOSTS } from './systems.js';
import { EVENTS } from './events.js';
/* =====================================================================
   ENGINE · DATA REGISTRY & THEME API
   ---------------------------------------------------------------------
   Engine không biết gì về "pizza". Mọi nội dung (vật phẩm, máy móc,
   cửa hàng, nhiệm vụ, chữ hiển thị, cân bằng) đến từ một THEME đăng ký
   bằng defineTheme({...}). Xem README.md để biết cách viết theme mới.
   ===================================================================== */
export let THEME = null;     // theme đang chạy
export let ITEM = {};        // id vật phẩm -> { h, price, icon, name, build() }
export let STATIONS = {};    // loại trạm  -> { role, name, icon, model, lv, ... }
export let LV = {};          // loại trạm  -> bảng chỉ số theo cấp (nếu nâng cấp được)
export let STORES = [];      // danh sách cửa hàng / màn chơi
export let QUESTS = [];      // nhiệm vụ theo từng cửa hàng
export let OUTFITS = {};     // trang phục nhân vật

export function defineTheme(t) { THEME = t; }

/* ---------- Cân bằng mặc định (theme có thể ghi đè qua theme.balance) ---------- */
export const BAL = {
  costScale: 1.5,                                  // nhân mọi giá mở khóa trong stores[].ents[].cost
  storeMult: 2.5,                                  // cửa hàng thứ S nhân giá/thu nhập 2.5^(S-1) (theo GDD)
  levelGrowth: 1.8,                                // giá nâng cấp máy: base * growth^level
  capTable: [3, 5, 7, 9, 11, 13, 16, 19, 22, 25],  // sức chứa người chơi theo cấp
  playerSpeed: [4.0, .3],                          // [gốc, + mỗi cấp]
  staffSpeed: [2.8, .28],
  staffCap: [3, 1],
  profitStep: .1,                                  // +10% giá bán mỗi cấp Lợi nhuận
  cashierBase: 150,                                // giá thuê thu ngân mặc định (trước hệ số)
  dineBonus: 1.5,                                  // khách ngồi ăn tại chỗ trả thêm
  seatPatience: 7,                                 // giây chờ ghế trước khi đổi sang mang về
  spawn: { walker: 4.6, car: 6.5, bike: 7 },       // giây giữa 2 khách
  boost: { dur: 30, life: 25, every: 75, first: 70 },
  offlineRate: .1, offlineCapMin: 120,
  // Danh tiếng: XP cần để đạt ★1..★5; mỗi sao +priceStep giá bán, khách đến nhanh hơn spawnStep
  rep: { stars: [40, 150, 380, 800, 1500], priceStep: .06, spawnStep: .04, reward: 60, quest: 3, happy: 2, ok: 1 },
  // Sự kiện ngẫu nhiên: lần đầu sau `first` giây, sau đó mỗi `every` giây (ngẫu nhiên trong khoảng)
  event: { first: 45, every: [70, 110], minUnlocked: 2 },
  staffReq: 2,                                     // số nhân viên phục vụ cần có để chi nhánh "tự động hoàn toàn" (store.staffReq ghi đè)
};
export const starOf = xp => { let s = 0; for (const t of BAL.rep.stars) if (xp >= t) s++; return s; };
export const repMul = s => 1 + BAL.rep.priceStep * s;
export const playerCapAt = l => BAL.capTable[Math.min(BAL.capTable.length, l) - 1];
export const playerSpeed = l => BAL.playerSpeed[0] + BAL.playerSpeed[1] * (l - 1);
export const profitMul = l => 1 + BAL.profitStep * (l - 1);
export const staffSpeed = l => BAL.staffSpeed[0] + BAL.staffSpeed[1] * (l - 1);
export const staffCap = l => BAL.staffCap[0] + BAL.staffCap[1] * (l - 1);
export const storeMult = i => Math.pow(BAL.storeMult, i);

/* ---------- Nâng cấp người chơi / nhân sự ---------- */
export const UPG = {
  speed: { name: 'Tốc độ chạy', icon: '👟', max: 10, start: 1, base: 45, g: 1.5, desc: l => playerSpeed(l).toFixed(1) + ' m/s' },
  cap: { name: 'Sức chứa', icon: '🧺', max: 10, start: 1, base: 50, g: 1.55, desc: l => playerCapAt(l) + ' món' },
  profit: { name: 'Lợi nhuận', icon: '💰', max: 10, start: 1, base: 110, g: 1.6, desc: l => 'x' + profitMul(l).toFixed(1) + ' giá bán' },
  hire: { name: 'Nhân viên phục vụ', icon: '🧑‍🍳', max: 6, start: 0, base: 120, g: 1.65, desc: l => l + ' người (tiếp hàng, dọn bàn)' },
  sspeed: { name: 'Tốc độ nhân viên', icon: '⚡', max: 8, start: 1, base: 90, g: 1.5, desc: l => staffSpeed(l).toFixed(1) + ' m/s' },
  scap: { name: 'Sức chứa nhân viên', icon: '📦', max: 8, start: 1, base: 100, g: 1.55, desc: l => staffCap(l) + ' món' },
  mgr: { name: 'Quản lý thu tiền', icon: '🕴️', max: 1, start: 0, base: 650, g: 1, desc: l => l ? 'Tự gom tiền về két' : 'Chưa có' },
};
export const PAD_UPG = { padP: ['speed', 'cap', 'profit'], padHR: ['hire', 'sspeed', 'scap', 'mgr'] };

/* ---------- Vật phẩm có sẵn của engine ---------- */
export const BUILTIN_ITEMS = {
  trash: { h: .042, price: 0, icon: '🍽️', name: 'Đồ bẩn', build: () => new THREE.Mesh(IG.plateGeo, IG.plate) },
  bill: { h: .042, price: 0, icon: '💵', name: 'Tiền', build: () => new THREE.Mesh(IG.billGeo, IG.bill) },
};

/* ---------- Loại trạm có sẵn của engine ----------
   role:
     'producer'  – tự sinh item theo chu kỳ (cần: item ở entity, model)
     'converter' – nhận input -> xử lý -> output (cần: input, output, model)
     'consumer'  – quầy bán cho khách (model: 'counter' | 'booth'; client: 'walker' | 'car' | 'bike')
     'table' | 'trash' | 'pad'  – bàn ăn, thùng rác, ô nâng cấp
   model của producer/converter có thể là:
     - một hàm (def) => { g, bar, setLevel(l), tick?(time, full) }  (model riêng của theme)
     - { type:'machine', color, label }   máy dạng tủ (engine dựng sẵn)
     - { type:'display', color, item }     tủ trưng bày kính
     - { type:'workbench', color }          bàn chế biến (dùng cho converter)
*/
export const LV_CONSUMER = { max: 3, serve: [.5, .4, .32, .24], cap: [6, 10, 14, 18], spawn: [1, .85, .72, .6], base: 110 };
export const BUILTIN_STATIONS = {
  counter: { role: 'consumer', model: 'counter', client: 'walker', name: 'Quầy bán', icon: '🧾', vipName: 'Quầy VIP', vipIcon: '👑', lv: LV_CONSUMER },
  drive: { role: 'consumer', model: 'booth', client: 'car', sign: 'DRIVE-THRU', name: 'Làn Drive-Thru', icon: '🚗', lv: { ...LV_CONSUMER, serve: [.45, .36, .28, .2], base: 130 } },
  dock: { role: 'consumer', model: 'booth', client: 'bike', sign: 'SHIPPER', name: 'Khu Shipper', icon: '🛵', lv: { ...LV_CONSUMER, serve: [.38, .3, .24, .18], cap: [8, 12, 16, 20], base: 130 } },
  table: { role: 'table', name: 'Bàn ăn', icon: '🍽️', vipName: 'Bàn VIP', vipIcon: '🥂' },
  trash: { role: 'trash', name: 'Thùng rác', icon: '🗑️' },
  padP: { role: 'pad', name: 'Khu Nâng cấp', icon: '💪' },
  padHR: { role: 'pad', name: 'Phòng Nhân sự', icon: '👥' },
  // khu mở rộng mặt bằng: entity cần rect [x0,z0,x1,z1]; x,z là vị trí ô mua (đặt ở phần đã mở)
  area: { role: 'area', name: 'Mở rộng cửa hàng', icon: '🧱' },
};
export const stationOf = e => STATIONS[e.k] || {};
export const roleOf = e => stationOf(e).role;
export const lvKind = e => (STATIONS[e.k] && STATIONS[e.k].lv) ? e.k : undefined;
export const levelCost = (lk, lvl, si) => Math.round(LV[lk].base * Math.pow(BAL.levelGrowth, lvl) * storeMult(si));
export const cashierCost = (e, si) => Math.round((e.hireCost || BAL.cashierBase) * BAL.costScale * storeMult(si));
export const entIcon = e => e.icon || (e.vip && stationOf(e).vipIcon) || stationOf(e).icon || '❓';
export const entName = e => e.name || (e.vip && stationOf(e).vipName) || stationOf(e).name || e.k;

/* ---------- Trang phục mặc định ---------- */
export const DEFAULT_OUTFITS = {
  player: { skin: '#f6c9a0', shirt: '#e8453c', pants: '#2c3e50', hat: 'cap', hatColor: '#e8453c', apron: '#ffffff', scale: 1.06 },
  staff: { shirt: '#2d8cf0', pants: '#2c3e50', hat: 'cap', hatColor: '#1e5fb4', apron: '#ffffff' },
  cashier: { shirt: '#1fa04a', pants: '#2c3e50', hat: 'hair', tie: '#ffd23f' },
  collector: { shirt: '#5b2c83', pants: '#1e1e24', hat: 'top', hatColor: '#1e1e24', tie: '#ffd23f' },
  rider: { shirt: '#27ae60', pants: '#2c3e50', hat: 'cap', hatColor: '#27ae60' },
};

/* ---------- Chữ hiển thị mặc định ---------- */
export const DEFAULT_STRINGS = {
  title: 'Arcade Idle', pageTitle: 'Arcade Idle Tycoon', loadingIcon: '🏪', loading: 'Đang mở cửa hàng…',
  chainTitle: 'Chuỗi cửa hàng', finalGoal: 'Xây dựng đế chế kinh doanh',
  winTitle: 'Đế chế hoàn thành!', winText: 'Bạn đã xây dựng thành công cả chuỗi cửa hàng tự động. Cảm ơn bạn đã chơi!',
};
export const STR = k => (THEME && THEME.strings && THEME.strings[k] != null) ? THEME.strings[k] : DEFAULT_STRINGS[k];

/* ---------- Nhiệm vụ tự sinh (khi store không khai báo quests) ---------- */
export function genQuests(si) {
  const d = STORES[si], q = [], last = si === STORES.length - 1;
  const firstCons = d.ents.find(e => e.cost === 0 && roleOf(e) === 'consumer');
  if (si === 0 && firstCons) { const it = ITEM[firstCons.acc[0]]; q.push({ type: 'deliver', item: firstCons.acc[0], n: 4, icon: it.icon, text: `Lấy ${it.name} mang ra quầy` }); }
  q.push({ type: 'sell', n: 10, icon: '💁', text: 'Đứng ở ô TÍNH TIỀN, bán 10 món' });
  const locked = d.ents.filter(e => e.cost > 0);
  const firstProd = d.ents.find(e => roleOf(e) === 'producer');
  let starQ = 0;
  locked.forEach((e, i) => {
    if (e.star > starQ) { starQ = e.star; q.push({ type: 'star', n: e.star, icon: '⭐', text: `Đạt ★${e.star} danh tiếng để mở ${entName(e)}` }); }
    q.push({ type: 'unlock', id: e.id, icon: entIcon(e), text: 'Mở khóa ' + entName(e) });
    if (e.k === 'padHR') q.push({ type: 'event', n: 1, icon: '🎉', text: 'Hoàn thành 1 sự kiện đặc biệt' });
    if (i === 1) for (const c of d.ents.filter(c => c.hire && c.cost === 0)) q.push({ type: 'unlock', id: 'cash:' + c.id, icon: '💁', text: 'Thuê Thu ngân cho ' + entName(c) });
    if (e.hire) q.push({ type: 'unlock', id: 'cash:' + e.id, icon: '💁', text: 'Thuê Thu ngân cho ' + entName(e) });
    if (e.k === 'padP') q.push({ type: 'upgrade', key: 'speed', n: 3, icon: '👟', text: 'Nâng Tốc độ chạy lên Lv3' });
    if (e.k === 'padHR') { const sr = d.staffReq ?? BAL.staffReq; q.push({ type: 'upgrade', key: 'hire', n: sr, icon: '🧑‍🍳', text: `Thuê ${sr} nhân viên phục vụ` }); q.push({ type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền' }); }
    const cl = roleOf(e) === 'consumer' ? (e.client || stationOf(e).client) : null;
    if (cl === 'car') q.push({ type: 'sell', n: 40, icon: entIcon(e), text: 'Phục vụ khách bán 40 món' });
    if (cl === 'bike' && e.acc) q.push({ type: 'deliver', item: e.acc[0], n: 10, icon: ITEM[e.acc[0]].icon, text: `Mang 10 ${ITEM[e.acc[0]].name} ra quầy/kệ` });
    if (i === 2 && firstProd) q.push({ type: 'level', id: firstProd.id, n: 1, icon: '⬆️', text: 'Nâng cấp ' + entName(firstProd) });
    if (e.vip) q.push({ type: 'sell', n: 30, icon: '👑', text: 'Bán 30 món' });
  });
  if ((d.starReq || 0) > starQ) q.push({ type: 'star', n: d.starReq, icon: '⭐', text: `Đạt ★${d.starReq} danh tiếng` });
  q.push({ type: 'complete', icon: '🏁', text: 'Tự động hóa 100% (bấm thanh % xem còn thiếu gì)' });
  q.push({ type: 'expand', icon: last ? '🏆' : '🔑', text: last ? STR('finalGoal') : 'Về đích: mở chi nhánh mới', r: 0 });
  return q;
}

/* ---------- Kích hoạt theme: gộp dữ liệu theme với mặc định của engine ---------- */
export function prepareTheme() {
  if (!THEME) throw new Error('Chưa có theme nào gọi defineTheme()');
  for (const [k, v] of Object.entries(THEME.balance || {}))   // gộp sâu 1 cấp cho các nhóm (rep, event, boost, spawn)
    BAL[k] = (v && typeof v === 'object' && !Array.isArray(v) && BAL[k] && typeof BAL[k] === 'object' && !Array.isArray(BAL[k])) ? Object.assign({}, BAL[k], v) : v;
  for (const k in (THEME.upgrades || {})) UPG[k] = Object.assign({}, UPG[k], THEME.upgrades[k]);
  OUTFITS = {}; for (const k in DEFAULT_OUTFITS) OUTFITS[k] = Object.assign({}, DEFAULT_OUTFITS[k], (THEME.outfits || {})[k]);
  if (THEME.init) THEME.init();                       // theme tạo texture / geometry riêng
  ITEM = {}; // gộp từng item: theme có thể chỉ ghi đè vài trường của item có sẵn (vd: đổi tên "trash")
  for (const k of new Set([...Object.keys(BUILTIN_ITEMS), ...Object.keys(THEME.items || {})]))
    ITEM[k] = Object.assign({}, BUILTIN_ITEMS[k], (THEME.items || {})[k]);
  STATIONS = {};
  for (const k of new Set([...Object.keys(BUILTIN_STATIONS), ...Object.keys(THEME.stations || {})]))
    STATIONS[k] = Object.assign({}, BUILTIN_STATIONS[k], (THEME.stations || {})[k]);
  LV = {}; for (const k in STATIONS) if (STATIONS[k].lv) LV[k] = STATIONS[k].lv;
  STORES = THEME.stores;
  QUESTS = STORES.map((s, i) => (s.quests || genQuests(i)).map((q, j) => ({ ...q, r: q.r ?? Math.round(8 + j * 4) })));
  for (const b of (THEME.boosters || [])) { const o = BOOSTS.find(x => x.k === b.k); if (o) Object.assign(o, b); }
  for (const k in (THEME.events || {})) { const o = EVENTS.find(x => x.k === k); if (o) Object.assign(o, THEME.events[k]); }
  document.title = STR('pageTitle');
  validateTheme();
}
// kiểm tra lỗi khai báo thường gặp để người viết theme biết ngay
export function validateTheme() {
  const err = [];
  STORES.forEach((s, si) => s.ents.forEach(e => {
    const st = STATIONS[e.k]; if (!st) { err.push(`Store ${si}: entity "${e.id}" có k="${e.k}" chưa khai báo trong stations`); return; }
    if (st.role === 'producer' && !ITEM[e.item || st.item]) err.push(`Store ${si}: producer "${e.id}" thiếu item hợp lệ`);
    if (st.role === 'consumer') for (const t of (e.acc || [])) if (!ITEM[t]) err.push(`Store ${si}: "${e.id}" nhận item "${t}" chưa khai báo`);
    if (st.role === 'consumer' && !e.money) err.push(`Store ${si}: "${e.id}" thiếu vị trí money`);
    if (st.role === 'area' && (!Array.isArray(e.rect) || e.rect.length !== 4 || !(e.cost > 0))) err.push(`Store ${si}: khu mở rộng "${e.id}" cần rect [x0,z0,x1,z1] và cost > 0`);
    if (st.role === 'area' && e.rect && e.rect[0] <= e.x && e.x <= e.rect[2] && e.rect[1] <= e.z && e.z <= e.rect[3]) err.push(`Store ${si}: ô mua của khu "${e.id}" (x,z) phải nằm NGOÀI rect của khu`);
    if (e.star != null && !(e.star >= 1 && e.star <= BAL.rep.stars.length)) err.push(`Store ${si}: "${e.id}" có star=${e.star} – phải từ 1 tới ${BAL.rep.stars.length}`);
    if ((s.laneR && e.rect && e.rect[2] > 10) || (s.laneL && e.rect && e.rect[0] < -10)) err.push(`Store ${si}: khu "${e.id}" chồng lên làn xe – hãy mở rộng về phía không có làn`);
  }));
  if (err.length) { console.error('[THEME]', err.join('\n')); throw new Error('Theme lỗi:\n' + err.join('\n')); }
}
