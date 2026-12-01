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
  // happyWait/okWait: khách chờ dưới bấy nhiêu giây thì 😍 (+happy XP) / 🙂 (+ok XP) – hàng chờ luôn có người vì khách tới theo năng suất
  rep: { stars: [30, 120, 320, 700, 1300], priceStep: .06, spawnStep: .04, reward: 60, quest: 3, happy: 2, ok: 1, happyWait: 15, okWait: 35, order: 6 },
  // Sự kiện ngẫu nhiên: lần đầu sau `first` giây, sau đó mỗi `every` giây (ngẫu nhiên trong khoảng)
  event: { first: 120, every: [160, 260], minUnlocked: 2 },
  // CẦU THEO CUNG: khách đến nhanh dần theo năng suất máy móc (món/giây quầy có thể bán) và số bàn ăn,
  // để cửa hàng nâng cấp lên thì lượng khách cũng tăng tương xứng (xem Consumer.spawnInterval).
  //   util: số món khách muốn mua / số món làm ra (1.1 = khách hơi nhiều hơn hàng, luôn có người chờ)
  //   perSeat: mỗi ghế ăn tại chỗ làm khách tới thêm 1.5%   min: khoảng cách tối thiểu giữa 2 khách (giây)
  //   bulkMax: khi hàng chờ đã kín mà quầy còn ứ hàng, khách mua nhiều hơn tối đa ×bulkMax
  demand: { util: 1.1, perSeat: .015, min: { walker: 1.1, car: 2.4, bike: 2.0 }, bulkMax: 2.5, stall: 5 },   // stall: giây chờ món hết hàng trước khi trả phần đã nhận
  // MÓN ĐẶC BIỆT: cứ `every` giây đổi một món bán giá ×mul, khách gọi món đó nhiều hơn ×weight (từ giai đoạn `fromStage`)
  special: { every: 180, mul: 1.5, weight: 2, fromStage: 1 },
  // DANH HIỆU (sau khi hoàn thành cửa hàng theo giai đoạn): mỗi danh hiệu +titleStep thu nhập vĩnh viễn
  titleStep: .05,
  staffReq: 2,                                     // số nhân viên phục vụ cần có để chi nhánh "tự động hoàn toàn" (store.staffReq ghi đè)
};
/* ---------- Cửa hàng theo GIAI ĐOẠN (store.stages + store.plan) ----------
   Một cửa hàng duy nhất lớn dần: plan là danh sách bước theo đúng thứ tự, chỉ vài bước kế tiếp hiện ô trên sàn.
     'id'        mở khóa entity           'lv:id'   nâng entity lên 1 cấp (ghi nhiều lần = nhiều cấp)
     'cash:id'   thuê thu ngân cho quầy    'stage'   sửa sang cửa hàng lên giai đoạn kế tiếp (mở khu mở rộng + đổi diện mạo)
     'finish'    hoàn thành (cần đủ nhân viên, quản lý, sao)                                                   */
export const isStaged = d => !!(d && d.stages && d.plan);
export function planSteps(d) {
  if (d._steps) return d._steps;
  const lv = {}; let seg = 0; const out = [];
  for (const raw of d.plan) {
    let kind = 'ent', id = raw, n = 0;
    if (raw === 'stage') { kind = 'stage'; n = ++seg; id = 'stage'; }
    else if (raw === 'finish') { kind = 'finish'; id = 'finish'; }
    else if (raw.startsWith('lv:')) { kind = 'lv'; id = raw.slice(3); n = lv[id] = (lv[id] || 0) + 1; }
    else if (raw.startsWith('cash:')) { kind = 'cash'; id = raw.slice(5); }
    out.push({ kind, id, n, seg: kind === 'stage' ? n - 1 : seg, key: kind === 'ent' ? id : kind === 'lv' ? 'lv:' + id : kind === 'cash' ? 'cash:' + id : kind });
  }
  return (d._steps = out);
}
export function stepDone(s, st) {
  switch (s.kind) {
    case 'ent': return !!st.unlocked[s.id];
    case 'lv': return (st.levels[s.id] || 0) >= s.n;
    case 'cash': return !!st.cashiers[s.id];
    case 'stage': return (st.stage || 0) >= s.n;
    case 'finish': return !!st.done;
  }
  return false;
}
export const stageLook = (d, s) => Object.assign({ floor: d.floor, wall: d.wall, trim: d.trim, sign: d.sign }, (d.stages && d.stages[s] && d.stages[s].look) || {});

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
     'assembler' – lắp ráp nhiều nguyên liệu theo công thức (cần: recipe { item: số lượng }, output)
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
  // phòng trưng bày: hàng bày trên bục (entity.displays), khách tự đi xem, lấy hàng rồi ra quầy trả tiền
  showroom: { role: 'consumer', model: 'showroom', client: 'walker', name: 'Phòng trưng bày', icon: '🛋️', lv: { ...LV_CONSUMER, serve: [.42, .34, .27, .2], cap: [4, 6, 8, 10], base: 120 } },
  // quầy thu ngân của một nhóm bục nội thất (entity.spots = [id bục]) – xem engine/factory.js
  gallery: { role: 'consumer', model: 'gallery', client: 'walker', name: 'Quầy thu ngân', icon: '🧾', lv: { ...LV_CONSUMER, serve: [.42, .34, .27, .2], base: 120 } },
  table: { role: 'table', name: 'Bàn ăn', icon: '🍽️', vipName: 'Bàn VIP', vipIcon: '🥂' },
  trash: { role: 'trash', name: 'Thùng rác', icon: '🗑️' },
  padP: { role: 'pad', name: 'Khu Nâng cấp', icon: '💪' },
  padHR: { role: 'pad', name: 'Phòng Nhân sự', icon: '👥' },
  // bảng đơn đặt tiệc: entity cần acc (món nhận) + money; mỗi cấp: đơn tới dày hơn (every), thưởng cao hơn (bonus), đơn to hơn (size)
  orderboard: { role: 'orders', name: 'Bảng đơn đặt tiệc', icon: '📋', lv: { max: 3, every: [70, 58, 46, 36], dur: [160, 150, 140, 130], bonus: [1.8, 2.0, 2.3, 2.6], size: [1, 1.1, 1.2, 1.35], max: [20, 26, 32, 38], base: 160 } },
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

/* ---------- Diện mạo theo cấp nâng cấp ----------
   Người chơi: giày theo Tốc độ, balo theo Sức chứa, đồng phục theo Lợi nhuận (theme.outfits.playerTiers[0..3]).
   Nhân viên: đồng phục theo (Tốc độ + Sức chứa nhân viên) (theme.outfits.staffTiers[0..3]), giày & balo như trên. */
export const DEFAULT_TIERS = {
  player: [{}, { tie: '#e53935' }, { tie: '#ffc400', badge: true }, { tie: '#ffc400', badge: true, apron: '#ffc400' }],
  staff: [{}, { tie: '#ffffff' }, { tie: '#ffc400', badge: true }, { tie: '#ffc400', badge: true, apron: '#ffc400' }],
};
const SHOE_COL = ['#2b2b2b', '#e53935', '#00c853', '#ffc400'];
const tier10 = l => l >= 10 ? 3 : l >= 7 ? 2 : l >= 4 ? 1 : 0;   // cấp 1..10 -> bậc 0..3
const tier8 = l => l >= 7 ? 3 : l >= 5 ? 2 : l >= 3 ? 1 : 0;     // cấp 1..8  -> bậc 0..3
const pack10 = l => l >= 9 ? 3 : l >= 6 ? 2 : l >= 3 ? 1 : 0;
export function playerLook(u) {
  return Object.assign({}, OUTFITS.player, OUTFITS.playerTiers[tier10(u.profit)] || {}, { shoe: SHOE_COL[tier10(u.speed)], pack: pack10(u.cap) });
}
export function staffLook(u) {
  const t = Math.min(3, Math.floor((u.sspeed + u.scap - 2) / 4));
  return Object.assign({}, OUTFITS.staff, OUTFITS.staffTiers[t] || {}, { shoe: SHOE_COL[tier8(u.sspeed)], pack: tier8(u.scap) });
}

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

// nhiệm vụ tự sinh cho cửa hàng theo giai đoạn: đi theo từng bước của plan
export function genPlanQuests(si) {
  const d = STORES[si], E = id => d.ents.find(e => e.id === id), q = [];
  for (const x of planSteps(d)) {
    const e = E(x.id);
    if (x.kind === 'ent') q.push({ type: 'unlock', id: x.id, icon: entIcon(e), text: 'Mở khóa ' + entName(e) });
    else if (x.kind === 'lv') q.push({ type: 'level', id: x.id, n: x.n, icon: '⬆️', text: `Nâng ${entName(e)} lên Lv${x.n + 1}` });
    else if (x.kind === 'cash') q.push({ type: 'unlock', id: 'cash:' + x.id, icon: '💁', text: 'Thuê thu ngân cho ' + entName(e) });
    else if (x.kind === 'stage') q.push({ type: 'stage', n: x.n, icon: d.stages[x.n].icon || '🏗️', text: 'Nâng cấp cửa hàng: ' + d.stages[x.n].name });
    else q.push({ type: 'expand', icon: '🏆', text: STR('finalGoal'), r: 0 });
  }
  return q;
}

/* ---------- Kích hoạt theme: gộp dữ liệu theme với mặc định của engine ---------- */
export function prepareTheme() {
  if (!THEME) throw new Error('Chưa có theme nào gọi defineTheme()');
  for (const [k, v] of Object.entries(THEME.balance || {}))   // gộp sâu 1 cấp cho các nhóm (rep, event, boost, spawn)
    BAL[k] = (v && typeof v === 'object' && !Array.isArray(v) && BAL[k] && typeof BAL[k] === 'object' && !Array.isArray(BAL[k])) ? Object.assign({}, BAL[k], v) : v;
  for (const k in (THEME.upgrades || {})) UPG[k] = Object.assign({}, UPG[k], THEME.upgrades[k]);
  OUTFITS = {}; for (const k in DEFAULT_OUTFITS) OUTFITS[k] = Object.assign({}, DEFAULT_OUTFITS[k], (THEME.outfits || {})[k]);
  OUTFITS.playerTiers = (THEME.outfits || {}).playerTiers || DEFAULT_TIERS.player; OUTFITS.staffTiers = (THEME.outfits || {}).staffTiers || DEFAULT_TIERS.staff;
  if (THEME.init) THEME.init();                       // theme tạo texture / geometry riêng
  ITEM = {}; // gộp từng item: theme có thể chỉ ghi đè vài trường của item có sẵn (vd: đổi tên "trash")
  for (const k of new Set([...Object.keys(BUILTIN_ITEMS), ...Object.keys(THEME.items || {})]))
    ITEM[k] = Object.assign({}, BUILTIN_ITEMS[k], (THEME.items || {})[k]);
  STATIONS = {};
  for (const k of new Set([...Object.keys(BUILTIN_STATIONS), ...Object.keys(THEME.stations || {})]))
    STATIONS[k] = Object.assign({}, BUILTIN_STATIONS[k], (THEME.stations || {})[k]);
  LV = {}; for (const k in STATIONS) if (STATIONS[k].lv) LV[k] = STATIONS[k].lv;
  STORES = THEME.stores;
  QUESTS = STORES.map((s, i) => (s.quests || (isStaged(s) ? genPlanQuests(i) : genQuests(i))).map((q, j) => ({ ...q, r: q.r ?? Math.round(8 + j * 4) })));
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
    if ((st.role === 'consumer' || st.role === 'orders') && !e.money) err.push(`Store ${si}: "${e.id}" thiếu vị trí money`);
    if (st.role === 'orders') for (const t of (e.acc || [])) if (!ITEM[t]) err.push(`Store ${si}: "${e.id}" nhận item "${t}" chưa khai báo`);
    if (st.role === 'assembler') { const r = e.recipe || st.recipe, o = e.output || st.output; if (!r || !Object.keys(r).length) err.push(`Store ${si}: bàn lắp ráp "${e.id}" thiếu recipe`); else for (const t in r) if (!ITEM[t]) err.push(`Store ${si}: "${e.id}" cần nguyên liệu "${t}" chưa khai báo`); if (!ITEM[o]) err.push(`Store ${si}: "${e.id}" có output "${o}" chưa khai báo`); }
    if (st.model === 'showroom' && (!Array.isArray(e.displays) || e.displays.length !== (e.acc || []).length)) err.push(`Store ${si}: phòng trưng bày "${e.id}" cần displays – mỗi món trong acc một bục [x, z]`);
    if (st.role === 'converter') for (const t of [e.input || st.input, e.output || st.output]) if (!ITEM[t]) err.push(`Store ${si}: "${e.id}" dùng item "${t}" chưa khai báo`);
    if (st.role === 'receiver') for (const t of (e.items || st.items || [])) if (!ITEM[t]) err.push(`Store ${si}: bến nhập "${e.id}" nhận item "${t}" chưa khai báo`);
    if (st.role === 'machine') { if (typeof st.model !== 'function') err.push(`Store ${si}: máy "${e.id}" cần model là hàm`); for (const l of (e.lines || st.lines || [])) for (const t of [l.in, l.out]) if (!ITEM[t]) err.push(`Store ${si}: máy "${e.id}" dùng item "${t}" chưa khai báo`); }
    if (st.role === 'spot') {
      const groups = st.catalog ? st.catalog.map(s => s.tiers || []) : [st.tiers || []];
      if (!groups.some(g => g.length)) err.push(`Store ${si}: bục "${e.id}" thiếu tiers hoặc catalog`);
      for (const tiers of groups) {
        for (const tr of tiers) { if (!ITEM[tr.item]) err.push(`Store ${si}: bục "${e.id}" có món "${tr.item}" chưa khai báo`); for (const t in tr.recipe || {}) if (!ITEM[t]) err.push(`Store ${si}: bục "${e.id}" cần nguyên liệu "${t}" chưa khai báo`); }
        if (st.lv && tiers.length && tiers.length < st.lv.max + 1) err.push(`Store ${si}: bục "${e.id}" mỗi món cần ${st.lv.max + 1} cấp nguyên liệu`);
      }
    }
    if (st.model === 'gallery') for (const id of (e.spots || [])) if (!s.ents.some(x => x.id === id)) err.push(`Store ${si}: quầy "${e.id}" có bục "${id}" chưa khai báo`);
    if (st.role === 'area' && (!Array.isArray(e.rect) || e.rect.length !== 4 || !(e.cost > 0 || isStaged(s)))) err.push(`Store ${si}: khu mở rộng "${e.id}" cần rect [x0,z0,x1,z1] và cost > 0`);
    if (st.role === 'area' && e.rect && e.rect[0] <= e.x && e.x <= e.rect[2] && e.rect[1] <= e.z && e.z <= e.rect[3]) err.push(`Store ${si}: ô mua của khu "${e.id}" (x,z) phải nằm NGOÀI rect của khu`);
    if (e.star != null && !(e.star >= 1 && e.star <= BAL.rep.stars.length)) err.push(`Store ${si}: "${e.id}" có star=${e.star} – phải từ 1 tới ${BAL.rep.stars.length}`);
    const lx = sx => { const l = s.ents.find(x => x.lane && Math.sign(x.lane.x) === sx); return l ? Math.abs(l.lane.x) - 1.6 : 10.8; };
    if ((s.laneR && e.rect && e.rect[2] > lx(1)) || (s.laneL && e.rect && e.rect[0] < -lx(-1))) err.push(`Store ${si}: khu "${e.id}" chồng lên làn xe – hãy mở rộng về phía không có làn`);
  }));
  STORES.forEach((s, si) => {
    if (!isStaged(s)) return;
    const ids = new Set(s.ents.map(e => e.id)), nStage = planSteps(s).filter(x => x.kind === 'stage').length;
    for (const x of planSteps(s)) if (['ent', 'lv', 'cash'].includes(x.kind) && !ids.has(x.id)) err.push(`Store ${si}: plan có bước "${x.key}" nhưng không có entity "${x.id}"`);
    if (nStage !== s.stages.length - 1) err.push(`Store ${si}: có ${s.stages.length} giai đoạn thì plan cần đúng ${s.stages.length - 1} bước 'stage'`);
    for (const g of s.stages) for (const a of (g.areas || [])) if (!ids.has(a)) err.push(`Store ${si}: giai đoạn "${g.name}" mở khu "${a}" chưa khai báo`);
  });
  if (err.length) { console.error('[THEME]', err.join('\n')); throw new Error('Theme lỗi:\n' + err.join('\n')); }
}
