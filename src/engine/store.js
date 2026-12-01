import { THREE } from './three.js';
import { humanPool } from './characters.js';
import { CAR_COLORS } from './clients.js';
import { $, at, box, ctex, cyl, floorTex, fmt, mat, mesh, PI, pick, PLANE, rand, rbox, RNG, scene, Sfx, signTex, sph, T, time, V } from './core.js';
import { BAL, cashierCost, entIcon, entName, isStaged, ITEM, levelCost, LV, planSteps, roleOf, staffCap, stageLook, starOf, stationOf, stepDone, storeMult, STORES, STR, THEME } from './data.js';
import { MODEL_CLASS, MoneyPile, ROLE_CLASS } from './entities.js';
import { travel } from './game.js';
import { Label } from './labels.js';
import { buildCar, buildLamp, buildTree, buildVan } from './models.js';
import { Nav } from './nav.js';
import { P } from './player.js';
import { incomePerMin, save, storeProgress, storeState, writeSave } from './save.js';
import { confetti, flights, itemPool, parts, popIn, pulse, releaseItem, tween, tweens } from './stack.js';
import './factory.js';   // bến nhập hàng, máy nhiều dây chuyền, bục nội thất (tự đăng ký vào ROLE_CLASS / MODEL_CLASS)
import { closeMsg, emit, removeBoost, showMsg, toast } from './systems.js';
import { clearEvent } from './events.js';
import { Collector, Staff } from './workers.js';
import { FloorTile, UnlockZone } from './zones.js';
import { buildAreaBlock } from './areas.js';
import { markConquered, nextTheme } from '../journey.js';
import { disposeMerged, freeze, mergeStatic } from './optimize.js';
/* =====================================================================
   STORE (world container)
   ===================================================================== */
export class Store {
  constructor(si) {
    this.si = si; this.def = STORES[si]; this.st = storeState(si); this.mult = storeMult(si);
    this.group = new THREE.Group(); scene.add(this.group);
    this.ents = {}; this.entList = []; this.zones = []; this.obstacles = []; this.walls = []; this.clients = []; this.staff = []; this.workers = []; this.tables = [];
    this.consumers = []; this.sinks = []; this.sources = []; this.piles = []; this.labels = []; this.uz = {}; this.lockTiles = {}; this.spawnMul = 1; this.trashCan = null; this.trashCans = []; this.traffic = []; this.trafficT = 1;
    this.Bmax = storeBounds(this.def);       // mặt bằng tối đa (gồm cả khu mở rộng)
    const lanes = this.def.ents.filter(e => e.lane).map(e => Math.abs(e.lane.x) + 2);
    const nx = Math.max(20, -this.Bmax.x0 + 3, this.Bmax.x1 + 3, ...lanes);   // lưới tìm đường phủ cả khu mở rộng xa nhất
    this.nav = new Nav(-nx, Math.min(-11, this.Bmax.z0 - 3), nx, 15, .5);
    this.B = this.curBounds();               // mặt bằng đang mở (tường/sàn dựng theo đây)
    this.blocks = {};                        // khu mở rộng chưa mua: id -> { group, rect }
    buildOutside(this);
    for (const e of this.def.ents) if (roleOf(e) === 'area' && !this.st.unlocked[e.id]) this.blocks[e.id] = buildAreaBlock(this, e);
    this.booting = true;
    for (const e of this.def.ents) if (e.cost === 0 || this.st.unlocked[e.id]) this.spawnEntity(e, false);
    this.booting = false;
    this.B = this.curBounds(); buildShell(this);
    this.vanPile = STORES.length > 1 ? new MoneyPile(this, this.def.van[0], this.def.van[1]) : null; this.van = null; this.vanT = 50;   // xe chở tiền chỉ có khi nhiều chi nhánh
    this.rebuildNav(); this.refreshZones();
    for (let i = 0; i < this.st.upg.hire; i++) this.addStaff(false);
    if (this.st.upg.mgr) this.addCollector(false);
    this.group.updateMatrixWorld(true);
  }
  // mặt bằng đang mở: base + các khu mở rộng đã mua (nối dài theo trục x; rect có z0 < -8 thì lùi tường sau ra phía sau)
  curBounds() {
    const d = this.def, [x0, x1] = d.base || [-10, 10], B = { x0, z0: d.zBack ?? -8, x1, z1: 7 };
    for (const e of d.ents) if (e.rect && (this.st.unlocked[e.id] || e.cost === 0)) { B.x0 = Math.min(B.x0, e.rect[0]); B.x1 = Math.max(B.x1, e.rect[2]); B.z0 = Math.min(B.z0, e.rect[1]); }
    return B;
  }
  stage() { return this.st.stage || 0; }
  // thùng rác gần (x, z) nhất – tiệm lớn có nhiều thùng
  nearestTrash(x, z) { let b = null, bd = 1e9; for (const t of this.trashCans) { const d = (t.def.x - x) ** 2 + (t.def.z - z) ** 2; if (d < bd) { bd = d; b = t; } } return b; }
  // phòng ban gắn sau tường sau (đã mua): [x0, x1, zBack]
  backRooms() { return this.def.ents.filter(e => isBackRoom(e, this.B.z0) && (this.st.unlocked[e.id] || e.cost === 0)).map(e => [e.x - e.room.w / 2, e.x + e.room.w / 2, e.z - e.room.d / 2]); }
  // giới hạn z phía sau của người chơi tại x (vào được trong phòng ban sau tường)
  zMinAt(x) { if (!this._br) this._br = this.backRooms(); for (const [a, b, z] of this._br) if (x > a && x < b) return z + .12; return this.B.z0 + .05; }
  // chi nhánh cũ đã "về đích" (theme nhiều chi nhánh): tự chạy, không còn nhiệm vụ/sự kiện. Cửa hàng theo giai đoạn thì chơi tiếp mãi.
  retired() { return !!this.st.done && !isStaged(this.def); }
  // hệ số thu nhập vĩnh viễn từ danh hiệu
  titleMul() { return 1 + BAL.titleStep * (this.st.title || 0); }
  // món đặc biệt đang áp dụng (null nếu chưa tới giai đoạn / chưa đủ món)
  updateSpecial(dt) {
    const sp = this.special;
    if (isStaged(this.def) && this.stage() < BAL.special.fromStage) { this.special = null; return; }
    if (sp && (sp.t -= dt) > 0 && this.hasSource(sp.type)) return;
    const sold = [...new Set(this.consumers.flatMap(c => c.availTypes()))].filter(t => !sp || t !== sp.type);
    if (sold.length < 1 || (!sp && [...new Set(this.consumers.flatMap(c => c.availTypes()))].length < 2)) { this.special = null; return; }
    this.special = { type: pick(sold), t: BAL.special.every };
    toast(`⭐ Món đặc biệt: <b>${ITEM[this.special.type].icon} ${ITEM[this.special.type].name}</b> giá x${BAL.special.mul}!`);
  }
  priceOf(t) {
    let p = ITEM[t].price * (this.special && this.special.type === t ? BAL.special.mul : 1);
    if (THEME.priceMul) p *= THEME.priceMul(t, this) || 1;
    return p;
  }
  /* ---------- năng suất (cung) ----------
     Món/giây thực sự làm ra được của từng loại item, đi theo cả chuỗi: máy chế biến / bàn lắp ráp bị giới hạn bởi
     nguyên liệu đầu vào (chia đều cho các nơi cùng nhận nguyên liệu đó). Tính lại mỗi 2 giây. */
  supplyRates() {
    if (this._sup && time - this._supT < 2) return this._sup;
    const sinks = {}; for (const sk of this.sinks) if (sk.stack.cap > 0) sinks[sk.type] = (sinks[sk.type] || 0) + 1;   // chỗ nhận đang đóng (cap 0) không tính
    const memo = {}, busy = new Set();
    const eff = t => {
      if (t in memo) return memo[t]; if (busy.has(t)) return 0; busy.add(t); let r = 0;
      for (const so of this.sources) {
        const e = so.ent; if (so.type !== t) continue;
        if (e.rateOf) { r += e.rateOf(t, eff, sinks); continue; }   // bến nhập hàng, máy nhiều dây chuyền tự tính
        if (!e.lk || !LV[e.lk].iv) continue;
        let x = 1 / (LV[e.lk].iv[e.level] * (e.pace || 1));
        if (e.input) x = Math.min(x, eff(e.input) / (sinks[e.input] || 1));
        if (e.recipe) for (const k in e.recipe) x = Math.min(x, eff(k) / (sinks[k] || 1) / e.recipe[k]);
        r += x;
      }
      busy.delete(t); return (memo[t] = r);
    };
    this._sup = { eff, sinks }; this._supT = time; return this._sup;
  }
  // món/giây mà một quầy có thể bán (phần của nó trong tổng năng suất mỗi loại món)
  // phần năng suất của một loại món dành cho mỗi nơi nhận nó (món/giây)
  typeSupply(t) { const { eff, sinks } = this.supplyRates(); return eff(t) / (sinks[t] || 1); }
  supplyFor(cons) { const { eff, sinks } = this.supplyRates(); let r = 0; for (const t of cons.availTypes()) r += eff(t) / (sinks[t] || 1); return r; }
  tableTier() { return isStaged(this.def) ? (stageLook(this.def, this.stage()).table ?? 0) : (this.def.table ?? 0); }
  label(html, cls, fn) { return new Label(html, cls, fn, this); }
  isUnlocked(id) { return !!this.ents[id]; }
  hasSource(t) { return this.sources.some(s => s.type === t); }
  progress() { return storeProgress(this.si); }
  star() { return starOf(this.st.rep); }
  // ô "bị khóa" hiển thị trước trên sàn (cần đủ sao danh tiếng) – không trả tiền được
  setLockTile(key, on, x, z, icon, title, text) {
    const t = this.lockTiles[key];
    if (!on) { if (t) { t.remove(); delete this.lockTiles[key]; } return; }
    if (!t) { const n = new FloorTile(this.group, x, z, 2.1, { style: 'star', icon, title }); n.drawLock(text); this.lockTiles[key] = n; }
  }
  spawnEntity(e, anim) {
    let ent;
    const m = stationOf(e).model, Cls = (typeof m === 'string' && MODEL_CLASS[m]) || ROLE_CLASS[roleOf(e)];   // hành vi do "role" (hoặc model đặc biệt) của loại trạm quyết định
    if (!Cls) throw new Error(`Loại trạm "${e.k}" có role không hợp lệ`);
    ent = new Cls(this, e);
    this.ents[e.id] = ent; this.entList.push(ent);
    if (anim) { popIn(ent.group, .55); this.group.updateMatrixWorld(true); }
    return ent;
  }
  rebuildNav() {
    const n = this.nav; n.reset();
    for (const o of this.walls) n.addRect(o.x0, o.z0, o.x1, o.z1, .3);
    for (const o of this.obstacles) n.addRect(o.x0, o.z0, o.x1, o.z1, .32);
    for (const c of this.clients) c.w && c.w.repath();
    for (const s of this.staff) s.w.repath();
    for (const s of this.workers) s.w.repath();
  }
  // khu mở rộng chứa điểm (x,z) – null nếu nằm ở mặt bằng gốc
  areaOf(e) { return this.def.ents.find(a => a !== e && roleOf(a) === 'area' && a.rect[0] <= e.x && e.x <= a.rect[2] && a.rect[1] <= e.z && e.z <= a.rect[3]) || null; }
  // mở khu mở rộng: bỏ rào chắn + vật cản, cho người & AI đi vào
  openArea(e, anim) {
    const b = this.blocks[e.id]; if (!b) return; delete this.blocks[e.id];
    const i = this.obstacles.indexOf(b.rect); if (i >= 0) this.obstacles.splice(i, 1);
    if (anim) { confetti((e.rect[0] + e.rect[2]) / 2, 1, (e.rect[1] + e.rect[3]) / 2, 60); tween(.7, k => { b.group.position.y = -k * 1.2; b.fade(1 - k); }, () => this.group.remove(b.group)); }
    else this.group.remove(b.group);
    if (!this.booting) { this.B = this.curBounds(); buildShell(this); }   // tường dời ra, sàn nới rộng
    this.rebuildNav();
  }
  refreshZones() {
    if (isStaged(this.def)) return this.refreshPlan();
    // hiện 2 ô mua kế tiếp theo thứ tự trong ents (bỏ qua thứ nằm trong khu mở rộng chưa mua)
    const star = this.star(), areaOpen = e => { const a = this.areaOf(e); return !a || this.ents[a.id]; };
    const locked = this.def.ents.filter(e => !this.ents[e.id] && !e.star && areaOpen(e)).slice(0, 2);
    // thứ cần sao danh tiếng (e.star): chưa đủ sao -> ô khóa "Cần ★N" làm mục tiêu; đủ sao -> mua được ngay (phần thưởng tức thì)
    const starLocked = this.def.ents.filter(e => !this.ents[e.id] && e.star > star && areaOpen(e));
    for (const e of this.def.ents) if (e.star) this.setLockTile('star:' + e.id, starLocked.includes(e) && !this.uz[e.id], e.x, e.z, entIcon(e), entName(e), `Cần ★${e.star}`);
    locked.push(...this.def.ents.filter(e => !this.ents[e.id] && e.star && e.star <= star && areaOpen(e)));
    for (const e of locked) if (!this.uz[e.id]) {
      const isArea = roleOf(e) === 'area';
      this.uz[e.id] = new UnlockZone(this, e.id, ...tileXZ(e), e.cost * BAL.costScale * this.mult, entIcon(e), isArea ? 'area' : 'n', () => this.unlockEnt(e), entName(e));
    }
    const lvOpen = Object.keys(this.st.unlocked).length >= 1;
    // cashier hire zones (automation step): appear once the shop has grown a bit
    const hireOpen = Object.keys(this.st.unlocked).length >= 2;
    for (const e of this.def.ents) {
      const key = 'cash:' + e.id;
      if (!hireOpen || !e.hire || !this.ents[e.id] || this.st.cashiers[e.id] || this.uz[key]) continue;
      this.uz[key] = new UnlockZone(this, key, e.hire[0], e.hire[1], cashierCost(e, this.si), '💁', 'lv', () => this.hireCashier(this.ents[e.id]), 'Thu ngân');
    }
    for (const e of this.def.ents) {
      const ent = this.ents[e.id]; if (!lvOpen || !ent || !e.up || !ent.lk) continue;
      const key = 'lv:' + e.id;
      if (ent.level < LV[ent.lk].max && !this.uz[key]) this.uz[key] = new UnlockZone(this, key, e.up[0], e.up[1], levelCost(ent.lk, ent.level, this.si), '⬆️', 'lv', () => this.levelUp(ent), 'Lv' + (ent.level + 2));
    }
    const needStar = (this.def.starReq || 0) > star, last = this.si === STORES.length - 1;
    this.setLockTile('expand', !this.st.done && this.progress() >= 1 && needStar && !this.uz.expand, this.def.expand[0], this.def.expand[1], last ? '🏆' : '🔑', last ? 'Hoàn thành' : 'Chi nhánh mới', `Cần ★${this.def.starReq}`);
    if (!this.uz.expand && !this.st.done && this.progress() >= 1 && !needStar) {
      this.uz.expand = new UnlockZone(this, 'expand', this.def.expand[0], this.def.expand[1], this.def.expandCost * BAL.costScale * this.mult, last ? '🏆' : '🔑', 'gold', () => this.expand(), last ? 'Hoàn thành' : 'Chi nhánh mới');
      toast(last ? '🏆 Ô cuối cùng đã xuất hiện!' : '🔑 Ô mở chi nhánh mới đã xuất hiện!');
    }
  }
  /* ---------- CỬA HÀNG THEO GIAI ĐOẠN ----------
     Chỉ hiện ô của 2 bước kế tiếp trong plan; gặp bước 'stage' / 'finish' thì phải xong hết các bước trước nó. */
  refreshPlan() {
    const d = this.def, st = this.st, star = this.star(), want = new Map(), locks = new Map(), E = id => d.ents.find(e => e.id === id);
    let shown = 0;
    for (const x of planSteps(d)) {
      if (stepDone(x, st)) continue;
      if (x.kind === 'stage' || x.kind === 'finish') {
        if (shown) break;
        const pos = x.kind === 'stage' ? (d.stages[x.n].at || d.expand) : d.expand;
        if (x.kind === 'stage') {
          const sg = d.stages[x.n];
          if ((sg.star || 0) > star) locks.set('lock:stage', [pos, sg.icon || '🏗️', sg.name, `Cần ★${sg.star}`]); else want.set('stage', x);
        } else if (this.progress() < 1) locks.set('lock:finish', [pos, '🏆', 'Chinh phục', '👥 Đủ nhân sự']);
        else if ((d.starReq || 0) > star) locks.set('lock:finish', [pos, '🏆', 'Chinh phục', `Cần ★${d.starReq}`]);
        else want.set('finish', x);
        break;
      }
      if (shown >= 2 || want.has(x.key)) break;
      const e = E(x.id);
      // bục lắp ráp chỉ hiện sau khi quầy của nó đã dựng — tránh mua bục khi chưa có khách
      if (x.kind === 'ent' && e && roleOf(e) === 'spot') {
        const g = d.ents.find(c => c.spots && c.spots.includes(e.id));
        if (g && !this.ents[g.id]) continue;
      }
      if (x.kind !== 'ent' && !this.ents[x.id]) break;
      if (x.kind === 'ent' && e.star > star) locks.set('star:' + e.id, [tileXZ(e), entIcon(e), entName(e), `Cần ★${e.star}`]);
      else want.set(x.key, x);
      shown++;
    }
    for (const k in this.uz) if (!want.has(k)) { this.uz[k].remove(); delete this.uz[k]; }
    for (const k in this.lockTiles) if (!locks.has(k)) this.setLockTile(k, false);
    for (const [k, [p, icon, title, text]] of locks) this.setLockTile(k, true, p[0], p[1], icon, title, text);
    for (const [k, x] of want) {
      if (this.uz[k]) continue;
      // stageCost[seg]: hệ số giá theo giai đoạn – giai đoạn sau thu nhập cao hơn nên mọi thứ mua ở đó đắt hơn tương ứng
      const e = E(x.id), ent = this.ents[x.id], sm = (d.stageCost && d.stageCost[x.seg]) || 1, m = this.mult * sm;
      if (x.kind === 'ent') this.uz[k] = new UnlockZone(this, k, ...tileXZ(e), e.cost * BAL.costScale * m, entIcon(e), roleOf(e) === 'area' ? 'area' : 'n', () => this.unlockEnt(e), entName(e));
      else if (x.kind === 'lv') this.uz[k] = new UnlockZone(this, k, e.up[0], e.up[1], levelCost(ent.lk, ent.level, this.si) * sm * (d.lvMul || 1), '⬆️', 'lv', () => this.levelUp(ent), 'Lv' + (ent.level + 2));
      else if (x.kind === 'cash') this.uz[k] = new UnlockZone(this, k, e.hire[0], e.hire[1], cashierCost(e, this.si) * sm, '💁', 'lv', () => this.hireCashier(ent), 'Thu ngân');
      else if (x.kind === 'stage') { const sg = d.stages[x.n], p = sg.at || d.expand; this.uz[k] = new UnlockZone(this, k, p[0], p[1], sg.cost * BAL.costScale * this.mult, sg.icon || '🏗️', 'gold', () => this.stageUp(), 'Nâng cấp: ' + sg.name); toast(`${sg.icon || '🏗️'} Có thể nâng cấp cửa hàng thành <b>${sg.name}</b>!`); }
      else { this.uz[k] = new UnlockZone(this, k, d.expand[0], d.expand[1], d.expandCost * BAL.costScale * m, '🏆', 'gold', () => this.finish(), 'Chinh phục'); toast('🏆 Ô CHINH PHỤC đã xuất hiện – đích cuối cùng!'); }
    }
  }
  // lên giai đoạn mới: mở khu mở rộng của giai đoạn, dựng lại vỏ cửa hàng với diện mạo mới
  stageUp() {
    const d = this.def, st = this.st, n = (st.stage || 0) + 1, sg = d.stages[n]; if (!sg) return;
    st.stage = n;
    for (const id of sg.areas || []) { const e = d.ents.find(x => x.id === id); if (e && !this.ents[id]) { st.unlocked[id] = true; this.spawnEntity(e, true); } }
    this.B = this.curBounds(); buildShell(this); this.applyStageLook(); this.rebuildNav();
    confetti((this.B.x0 + this.B.x1) / 2, 3, 0, 120); Sfx.play('unlock');
    emit('stage', { n }); writeSave();
    showMsg(sg.icon || '🏗️', sg.name + '!', (sg.text || 'Cửa hàng đã được nâng cấp!') + `<br><br><small>Giai đoạn ${n + 1}/${d.stages.length}</small>`, [{ t: 'Tuyệt vời!', c: 'btn', f: closeMsg }]);
  }
  // diện mạo theo giai đoạn của các vật thể không có cấp (bàn ăn…)
  applyStageLook() {
    const look = isStaged(this.def) ? stageLook(this.def, this.stage()) : this.def;
    for (const t of this.tables) if (t.setTier) t.setTier(this.tableTier());
  }
  finish() {
    this.st.done = true; save.done = true; conquer(this);
    emit('expand', {}); writeSave();
  }
  unlockEnt(e) {
    this.st.unlocked[e.id] = true; this.spawnEntity(e, true);
    if (isBackRoom(e, this.B.z0) || e.door) buildShell(this);   // phòng ban sau tường / bến nhập hàng: mở lối trên tường sau
    this.rebuildNav();
    emit('unlock', { id: e.id }); toast(entIcon(e) + ' Đã mở khóa ' + entName(e) + '!');
  }
  levelUp(ent) {
    ent.level++; this.st.levels[ent.def.id] = ent.level; ent.applyLevel(); pulse(ent.group, .12, .35);
    confetti(ent.def.x, 2, ent.def.z, 30); emit('level', { id: ent.def.id }); toast('⬆️ ' + entName(ent.def) + ' đạt Lv' + (ent.level + 1));
  }
  hireCashier(ent) {
    this.st.cashiers[ent.def.id] = true; ent.addCashier(true); this.rebuildNav();
    emit('unlock', { id: 'cash:' + ent.def.id }); Sfx.play('hire'); toast('💁 Đã thuê thu ngân cho ' + entName(ent.def) + '!');
  }
  expand() {
    this.st.done = true; const next = this.si + 1;
    clearEvent(); removeBoost();   // chi nhánh về đích: dọn mọi thứ đang chờ người chơi
    if (next < STORES.length) {
      if (!save.unlockedStores.includes(next)) save.unlockedStores.push(next);
      showMsg('🏁', 'Chi nhánh về đích!', `<b>${this.def.name}</b> giờ <b>tự vận hành hoàn toàn</b> – thu ngân bán hàng, nhân viên tiếp hàng & dọn bàn, quản lý gom tiền. Tiền sẽ tự gửi về cho bạn (cả khi offline), không cần quay lại đây nữa.<br><br>🔑 Đã mở khóa chi nhánh mới: <b>${STORES[next].icon} ${STORES[next].name}</b>`, [{ t: 'Đi tới chi nhánh mới', c: 'btn', f: () => { closeMsg(); travel(next); } }, { t: 'Ở lại đây', c: 'btn b', f: closeMsg }]);
    } else {
      save.done = true; conquer(this);
    }
    emit('expand', {}); writeSave();
  }
  addStaff(anim) { const s = new Staff(this, this.staff.length, anim); this.staff.push(s); return s; }
  addCollector(anim) { const c = new Collector(this, anim); this.workers.push(c); return c; }
  restPoint(i) { const r = this.def.rest; return { x: r[0] + (i % 4) * .9 - 1.35, z: r[1] + Math.floor(i / 4) * .9 }; }
  reserveSeat(cons, cust) {
    for (const tb of cons.tables()) {
      if (tb.trash.n > 0) continue;
      for (const s of tb.seats) if (!s.by) { s.by = cust; s.owner = tb; return s; }
    }
    return null;
  }
  spawnClient(cons, types) { const c = cons.newClient(types); this.clients.push(c); return c; }
  bestSink(t) {
    let best = null, bf = 2;
    for (const sk of this.sinks) { if (sk.type !== t) continue; const s = sk.stack; if (s.free() - s.res <= 0) continue; const f = (s.n + s.incoming + s.res) / s.cap; if (f < bf) { bf = f; best = sk; } }
    return best;
  }
  findTask(s) {
    const held = s.stack.n + s.stack.incoming;
    if (held > 0) {
      const t = s.stack.curType();
      if (t === 'trash') { const can = this.nearestTrash(s.w.pos.x, s.w.pos.z); return can ? { kind: 'dump', can, dstZone: can.zone, srcRes: 0, dstRes: 0 } : null; }
      const sk = this.bestSink(t);
      if (sk) { const want = Math.min(held, sk.stack.free() - sk.stack.res); sk.stack.res += want; return { kind: 'deliver', dst: sk.stack, dstZone: sk.zone, dstRes: want, srcRes: 0 }; }
      // không còn nơi nào dùng món đang cầm (vd bục vừa nâng cấp đổi công thức): bỏ đi để nhân viên không bị kẹt
      if (!s.stack.incoming && !this.sinks.some(k => k.type === t && k.stack.cap > 0)) while (s.stack.n) releaseItem(s.stack.pop());
      return null;
    }
    // Priority 1 — clean tables
    if (this.trashCan) for (const tb of this.tables) {
      if (tb.trash.n > 0 && !tb.reserved) { tb.reserved = true; const can = this.nearestTrash(tb.def.x, tb.def.z); return { kind: 'clean', src: tb.trash, srcZone: tb.zone, table: tb, want: 99, can, dstZone: can.zone, srcRes: 0, dstRes: 0 }; }
    }
    // Priority 2 — đứng máy: máy chế biến có việc mà chưa ai đứng / máy sản xuất hết mẻ cần nạp
    // (tối đa ~60% số nhân viên đứng máy cùng lúc để vẫn còn người bê hàng)
    const ops = this.staff.filter(x => x.task && (x.task.kind === 'operate' || x.task.kind === 'load')).length;
    if (ops < Math.max(1, Math.floor(this.staff.length * .6))) {
      let bestE = null, bd = 1e9;
      for (const e of this.entList) {
        if (!e.attend || e.op) continue;
        const need = e.workZone ? e.hasWork() : (e.batch <= 0 && e.out.n + e.out.incoming < e.out.cap && !e.manned());
        if (!need) continue;
        const d = (e.def.x - s.w.pos.x) ** 2 + (e.def.z - s.w.pos.z) ** 2; if (d < bd) { bd = d; bestE = e; }
      }
      if (bestE) { bestE.op = s; return bestE.workZone ? { kind: 'operate', ent: bestE, dstZone: bestE.workZone, srcRes: 0, dstRes: 0 } : { kind: 'load', ent: bestE, dstZone: bestE.zone, srcRes: 0, dstRes: 0 }; }
    }
    // Priority 3 & 4 — restock sinks from sources (prefer empty sinks and near-full producers)
    let best = null, bs = -1;
    for (const sk of this.sinks) {
      const st = sk.stack, cap = st.cap, need = cap - st.n - st.incoming - st.res; if (need <= 0) continue;
      let src = null, av = 0;
      for (const so of this.sources) { if (so.type !== sk.type) continue; const a = so.stack.n - so.stack.res; if (a > av) { av = a; src = so; } }
      if (!src) continue;
      let score = 1 - (st.n + st.incoming + st.res) / cap; if (st.n === 0) score += .5; if (src.stack.n >= src.stack.cap * .8) score += .3;
      if (sk.ent.isOrderBoard) score += .6;   // đơn đặt tiệc có hạn giờ: nhân viên ưu tiên
      if (score > bs) { bs = score; best = { sk, src, need, av }; }
    }
    if (best) {
      const want = Math.min(staffCap(this.st.upg.scap), best.need), sres = Math.min(want, best.av);
      best.sk.stack.res += want; best.src.stack.res += sres;
      return { kind: 'restock', src: best.src.stack, srcZone: best.src.zone, dst: best.sk.stack, dstZone: best.sk.zone, want, srcRes: sres, dstRes: want };
    }
    return null; // Priority 4 — rest
  }
  maxZoneCost() { let m = 0; for (const k in this.uz) m = Math.max(m, this.uz[k].remain); return m; }
  update(dt) {
    this.updateSpecial(dt);
    if (THEME.tick) { const msg = THEME.tick(this, dt); if (msg) toast(msg); }
    for (const e of this.entList) e.update(dt);
    for (let i = this.clients.length - 1; i >= 0; i--) this.clients[i] && this.clients[i].update(dt);
    for (const s of this.staff) s.update(dt);
    for (const s of this.workers) s.update(dt);
    for (const p of this.piles) p.update();
    for (const k in this.uz) this.uz[k].refresh();   // vẽ lại ô mua (chỉ khi giá / trạng thái đổi)
    this.updateVan(dt); this.updateTraffic(dt);
  }
  updateVan(dt) {
    if (save.unlockedStores.length < 2 && !this.van) return;
    if (!this.van) {
      this.vanT -= dt;
      if (this.vanT <= 0) {
        this.vanT = 60; let amt = 0;
        for (const si of save.unlockedStores) if (si !== this.si) amt += incomePerMin(si);
        if (amt > 0) { const m = buildVan(); m.g.position.set(-30, 0, 10.6); m.g.rotation.y = PI / 2; this.group.add(m.g); this.van = { m, x: -30, spd: 10, state: 'in', amt, t: 0 }; }
      }
      return;
    }
    const v = this.van, tx = this.def.van[0];
    if (v.state === 'in') { const d = tx - v.x; v.spd = Math.min(11, Math.max(.5, d * 1.6)); v.x += v.spd * dt; if (d < .05) { v.state = 'drop'; v.t = 0; Sfx.play('honk'); } }
    else if (v.state === 'drop') {
      v.t += dt;
      if (!v.dropped) {
        v.dropped = true; const n = 10, each = Math.floor(v.amt / n);
        for (let i = 0; i < n; i++) this.vanPile.add(i === n - 1 ? v.amt - each * (n - 1) : each, V(v.x, 1.6, 10.6), i * .08);
        toast(`🚚 Xe chở tiền từ chi nhánh khác: +$${fmt(v.amt)}`);
      }
      if (v.t > 1.4) v.state = 'out';
    } else { v.spd = Math.min(14, v.spd + 8 * dt); v.x += v.spd * dt; if (v.x > 32) { this.group.remove(v.m.g); this.van = null; return; } }
    v.m.g.position.x = v.x; for (const w of v.m.wheels) w.rotation.x += v.spd * dt / .34;
  }
  updateTraffic(dt) {
    this.trafficT -= dt;
    if (this.trafficT <= 0) {
      this.trafficT = rand(2.5, 6); const dir = Math.random() < .5 ? 1 : -1; const m = buildCar(pick(CAR_COLORS));
      const z = dir > 0 ? 10.6 : 12.6; m.g.position.set(-32 * dir, 0, z); m.g.rotation.y = dir * PI / 2; this.group.add(m.g);
      this.traffic.push({ m, dir, spd: rand(6, 9) });
    }
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const c = this.traffic[i]; c.m.g.position.x += c.dir * c.spd * dt; for (const w of c.m.wheels) w.rotation.x += c.spd * dt / .31;
      if (Math.abs(c.m.g.position.x) > 33) { this.group.remove(c.m.g); this.traffic.splice(i, 1); }
    }
  }
  dispose() {
    for (const f of flights) if (f.m.parent) f.m.parent.remove(f.m);
    flights.length = 0; tweens.length = 0;
    for (const l of this.labels) l.remove(); this.labels.length = 0;
    scene.remove(this.group);
    for (const p of parts) scene.remove(p.m); parts.length = 0;
    P.stack.clear(); P.stack.incoming = 0;
    for (const k in itemPool) itemPool[k].length = 0; humanPool.length = 0;
  }
}

/* =====================================================================
   ENVIRONMENT
   - buildOutside: đường, vỉa hè, cây, nhà cao tầng… (dựng 1 lần)
   - buildShell:   VỎ CỬA HÀNG (sàn, tường, cửa, biển hiệu, trang trí) theo mặt bằng
                   đang mở (S.B) và diện mạo của giai đoạn hiện tại – dựng lại khi mở
                   rộng hoặc lên giai đoạn mới.
   ===================================================================== */
// mặt bằng tối đa: base [x0, x1] (mặc định -10..10) gộp với rect của mọi khu mở rộng
/* ---------- CHINH PHỤC THEME: đích cuối cùng ----------
   Ghi nhận vào hành trình, mở theme tiếp theo, hiện màn hình tổng kết + nút sang theme mới. */
export function conquer(S) {
  markConquered(THEME.id); writeSave();
  const nx = nextTheme(THEME.id), mins = Math.round((save.playSec || 0) / 60), h = Math.floor(mins / 60);
  const stats = `<div class="win-stats"><div>⏱️ <b>${h ? h + ' giờ ' : ''}${mins % 60} phút</b> chơi</div><div>🛒 <b>${fmt(S.st.sold)}</b> món đã bán</div><div>💰 <b>$${fmt(save.earned || 0)}</b> doanh thu</div><div>⭐ <b>★${S.star()}</b> danh tiếng</div></div>`;
  const stay = '🏅 Ở lại tiếp tục kinh doanh: chinh phục <b>danh hiệu</b> mới, mỗi danh hiệu <b>+' + Math.round(BAL.titleStep * 100) + '% thu nhập</b>.';
  const btns = nx ? [{ t: `➡️ Chơi tiếp: ${nx.icon} ${nx.name}`, c: 'btn', f: () => { writeSave(); location.search = '?theme=' + nx.id; } }, { t: 'Ở lại kinh doanh', c: 'btn b', f: closeMsg }]
    : [{ t: 'Tiếp tục kinh doanh', c: 'btn', f: closeMsg }];
  showMsg('🏆', STR('winTitle'), `${STR('winText')}${stats}${nx ? `🔓 Đã mở khóa chủ đề mới: <b>${nx.icon} ${nx.name}</b>!<br><br>` : '🌟 Bạn đã chinh phục <b>mọi chủ đề</b> của trò chơi!<br><br>'}<small>${stay}</small>`, btns);
  confetti(P.pos.x, 3, P.pos.z, 150); Sfx.play('quest');
}
// phòng ban gắn phía sau tường sau (z0 = vị trí tường sau hiện tại): người chơi đi qua lối mở trên tường để vào
export const isBackRoom = (e, z0 = -8) => !!(e.room && e.z + e.room.d / 2 <= z0 + .1);
// vị trí ô mua của entity: e.tile nếu có (vd phòng sau tường -> ô ở lối đi trước cửa)
export const tileXZ = e => e.tile || [e.x, e.z];
export function storeBounds(def) {
  const [bx0, bx1] = def.base || [-10, 10], B = { x0: bx0, z0: def.zBack ?? -8, x1: bx1, z1: 7 };
  for (const e of def.ents) if (e.rect) { B.x0 = Math.min(B.x0, e.rect[0]); B.x1 = Math.max(B.x1, e.rect[2]); B.z0 = Math.min(B.z0, e.rect[1]); }
  return B;
}
export function plane(parent, w, d, x, y, z, m, rotY = 0) { const p = new THREE.Mesh(PLANE, m); p.rotation.set(-PI / 2, 0, rotY); p.scale.set(w, d, 1); p.position.set(x, y, z); p.receiveShadow = true; parent.add(p); return p; }
const laneOf = (d, side) => { const e = d.ents.find(e => e.lane && Math.sign(e.lane.x) === side); return e ? e.lane : null; };
export function buildOutside(S) {
  const d = S.def, g = new THREE.Group(), r = RNG(S.si * 31 + 7), M = S.Bmax;
  const gt = T.grass.clone(); gt.needsUpdate = true; gt.repeat.set(40, 40);
  plane(g, 160, 160, 0, 0, 0, new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
  const wt = T.walk.clone(); wt.needsUpdate = true; wt.repeat.set(30, 1.3);
  plane(g, 70, 2.6, 0, .01, 8.4, new THREE.MeshStandardMaterial({ map: wt, roughness: .95 }));
  const rt = T.road.clone(); rt.needsUpdate = true; rt.repeat.set(14, 1);
  plane(g, 70, 4, 0, .015, 11.6, new THREE.MeshStandardMaterial({ map: rt, roughness: .9 }));
  g.add(at(box(70, .12, .2, '#bdb6aa'), 0, .06, 9.65));
  const lanes = [];
  for (const [on, sx] of [[d.laneR, 1], [d.laneL, -1]]) {
    if (!on) continue; const L = laneOf(d, sx), lx = L ? L.x : 12.4 * sx; lanes.push(lx);
    const lt = T.road.clone(); lt.needsUpdate = true; lt.repeat.set(9, 1);
    plane(g, 46, 2.9, lx, .017, -1, new THREE.MeshStandardMaterial({ map: lt, roughness: .9 }), PI / 2);
    g.add(at(box(.15, .14, 46, '#bdb6aa'), lx - 1.5, .07, -1)); g.add(at(box(.15, .14, 46, '#bdb6aa'), lx + 1.5, .07, -1));
    for (let z = -14; z < 8; z += 4) { const a = mesh(new THREE.ConeGeometry(.3, .7, 3), new THREE.MeshBasicMaterial({ color: '#ffffff' }), false); a.rotation.set(-PI / 2, 0, 0); a.scale.set(1, 1, .02); at(a, lx, .03, z); g.add(a); }
    if (L) g.add(at(box(2.6, .02, .25, '#ffffff'), lx, .025, L.stop - .5));
  }
  const nearLane = (x, m) => lanes.some(lx => Math.abs(x - lx) < m);
  const avoid = (x, z) => (Math.abs(z - 11.6) < 3.4 && Math.abs(x) < 40) || (x > M.x0 - 1.2 && x < M.x1 + 1.2 && z < 9.8 && z > M.z0 - 3.8) || nearLane(x, 2.4);
  for (let i = 0; i < 70; i++) { const x = (r() - .5) * 60, z = (r() - .5) * 50 - 2; if (avoid(x, z) || (Math.abs(z - 8.4) < 1.6)) continue; const t = buildTree(r, .8 + r() * .6); at(t, x, 0, z); t.rotation.y = r() * 6; g.add(t); }
  for (const x of [-16, -7.5, 7.5, 16]) { if (nearLane(x, 4)) continue; const l = buildLamp(); at(l, x, 0, 9.4); l.rotation.y = PI / 2; g.add(l); }
  const bcols = ['#f6b26b', '#9fc5e8', '#b6d7a8', '#ea9999', '#d5a6bd', '#ffe599'];
  for (let i = 0; i < 9; i++) { const w = 4 + r() * 3, h = 3 + r() * 6, x = -26 + i * 6.5, z = Math.min(-16, M.z0 - 8) - r() * 4; const b = rbox(w, h, 4, .1, pick(bcols)); at(b, x, h / 2, z); g.add(b); for (let k = 0; k < Math.floor(h / 1.6); k++) g.add(at(box(w * .7, .5, .05, '#dff3ff', { r: .2 }), x, 1 + k * 1.5, z + 2.02)); }
  S.group.add(g);
  for (let i = 0; i < 5; i++) { const bx = [-20, -14, 18, 24, 21][i]; if (nearLane(bx, 3)) continue; const bench = new THREE.Group(); bench.add(at(rbox(1.4, .1, .45, .03, '#a0522d'), 0, .45, 0)); bench.add(at(rbox(1.4, .4, .08, .03, '#a0522d'), 0, .7, -.2)); bench.add(at(box(.08, .45, .4, '#555'), -.6, .22, 0)); bench.add(at(box(.08, .45, .4, '#555'), .6, .22, 0)); at(bench, bx, 0, 14.6); bench.rotation.y = PI; g.add(bench); }
  mergeStatic(g, 16); freeze(g);   // cảnh bên ngoài đứng yên: gộp & đóng băng ma trận
}

/* ---------- vật liệu sàn theo phong cách ---------- */
const _floorCache = new Map();
function floorStyleTex(style, c1, c2) {
  const key = style + c1 + c2; if (_floorCache.has(key)) return _floorCache.get(key);
  let t;
  if (style === 'wood') t = ctex(128, 128, g => {   // ván gỗ so le
    g.fillStyle = c1; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 32) {
      const off = (y / 32) % 2 ? 64 : 0; g.fillStyle = c2; for (let x = -64 + off; x < 128; x += 128) g.fillRect(x + 2, y + 2, 60, 28);
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.strokeRect(0, y, 128, 32);
      for (let x = off; x < 128; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
    }
  });
  else if (style === 'marble') t = ctex(256, 256, g => {   // đá cẩm thạch + viền vàng
    g.fillStyle = c1; g.fillRect(0, 0, 256, 256); const r = RNG(9);
    g.strokeStyle = c2; g.globalAlpha = .45;
    for (let i = 0; i < 9; i++) { g.lineWidth = 1 + r() * 2; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 90; y += (r() - .3) * 60; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = .55; g.strokeStyle = '#d4af37'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253); g.globalAlpha = 1;
  });
  else if (style === 'check') t = ctex(128, 128, g => {   // ca-rô lớn kiểu pizzeria
    g.fillStyle = c1; g.fillRect(0, 0, 128, 128); g.fillStyle = c2; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  });
  else if (style === 'concrete') t = ctex(256, 256, g => {   // bê tông mài nhà xưởng: vân loang, hạt đá, khe co giãn
    g.fillStyle = c1; g.fillRect(0, 0, 256, 256); const r = RNG(21);
    for (let i = 0; i < 26; i++) { g.globalAlpha = .05 + r() * .07; g.fillStyle = r() < .5 ? c2 : '#ffffff'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 20 + r() * 50, 12 + r() * 30, r() * PI, 0, PI * 2); g.fill(); }
    g.globalAlpha = .35; g.fillStyle = c2; for (let i = 0; i < 420; i++) g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
    g.globalAlpha = .45; g.strokeStyle = c2; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253); g.globalAlpha = 1;
  });
  else if (style === 'parquet') t = ctex(256, 256, g => {   // sàn gỗ ô đan (parquet): mỗi ô 4 thanh, ô kề nhau xoay 90°
    g.fillStyle = '#' + new THREE.Color(c2).multiplyScalar(.55).getHexString(); g.fillRect(0, 0, 256, 256); const r = RNG(5), C = 64, n = 4, sw = C / n;
    const mix = k => '#' + new THREE.Color(c1).lerp(new THREE.Color(c2), k).getHexString();
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) for (let i = 0; i < n; i++) {
      g.fillStyle = mix(r()); const hor = (cx + cy) % 2;
      if (hor) g.fillRect(cx * C + 1, cy * C + i * sw + 1, C - 2, sw - 2); else g.fillRect(cx * C + i * sw + 1, cy * C + 1, sw - 2, C - 2);
      g.globalAlpha = .12; g.fillStyle = '#000'; if (hor) g.fillRect(cx * C + 1 + r() * 40, cy * C + i * sw + sw / 2, 18, 1); else g.fillRect(cx * C + i * sw + sw / 2, cy * C + 1 + r() * 40, 1, 18); g.globalAlpha = 1;   // vân gỗ
    }
  });
  else t = floorTex(c1, c2);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; _floorCache.set(key, t); return t;
}
/* ---------- vật liệu tường theo phong cách (look.wallStyle) ----------
   'brick' gạch trần · 'metal' tôn sóng · 'timber' ván gỗ ghép ngang · mặc định: sơn trơn.
   Texture lặp theo mét (UV của từng khối tường được nhân theo kích thước) nên mọi tường dùng chung 1 vật liệu và gộp được. */
const _wallCache = new Map(), WALL_TILE = { brick: 1.6, metal: 1.2, timber: 2.0 };
function wallStyleMat(style, c) {
  const key = style + c; if (_wallCache.has(key)) return _wallCache.get(key);
  const dark = '#' + new THREE.Color(c).multiplyScalar(.72).getHexString(), lite = '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), .25).getHexString();
  let t;
  if (style === 'brick') t = ctex(128, 128, g => {
    g.fillStyle = '#d8cfc4'; g.fillRect(0, 0, 128, 128); const r = RNG(13);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const ox = (y % 2) * 16; g.fillStyle = r() < .3 ? dark : r() < .3 ? lite : c; g.fillRect(x * 32 + ox + 1.5, y * 16 + 1.5, 29, 13); }
  });
  else if (style === 'metal') t = ctex(128, 128, g => {
    const gr = g.createLinearGradient(0, 0, 16, 0); gr.addColorStop(0, dark); gr.addColorStop(.35, lite); gr.addColorStop(.6, c); gr.addColorStop(1, dark);
    g.fillStyle = gr; for (let x = 0; x < 128; x += 16) { g.save(); g.translate(x, 0); g.fillRect(0, 0, 16, 128); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 124, 128, 4);
  });
  else t = ctex(128, 128, g => {   // timber
    const r = RNG(17); for (let y = 0; y < 128; y += 16) { g.fillStyle = r() < .35 ? dark : r() < .4 ? lite : c; g.fillRect(0, y, 128, 16); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 14, 128, 2); const k = r() * 128; g.fillRect(k, y, 2, 14); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: style === 'metal' ? .45 : .85, metalness: style === 'metal' ? .35 : 0 });
  _wallCache.set(key, m); return m;
}
// khối tường có UV lặp theo mét (dùng với wallStyleMat)
function texBox(w, h, d, m, tile) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, su = Math.max(w, d) / tile, sv = h / tile;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  const b = new THREE.Mesh(geo, m); b.castShadow = b.receiveShadow = true; return b;
}
let HAZ = null;
const hazardStripe = () => HAZ || (HAZ = (() => { const t = ctex(128, 32, g => { g.fillStyle = '#ffc400'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#263238'; for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; })());
let PLANT_MAT = null;
function buildPlant(r, big) {
  const pot = new THREE.Group(); pot.add(at(cyl(.28, .22, .45, big ? '#8d6e63' : '#c46a3a', 12), 0, .22, 0));
  const lm = PLANT_MAT || (PLANT_MAT = new THREE.MeshStandardMaterial({ color: '#3fa34d', flatShading: true }));
  for (let i = 0; i < (big ? 5 : 3); i++) pot.add(at(mesh(new THREE.IcosahedronGeometry(.32 - i * .04, 0), lm), (r() - .5) * .2, .62 + i * .22, (r() - .5) * .2));
  return pot;
}
export function buildShell(S) {
  const d = S.def, B = S.B, look = isStaged(d) ? stageLook(d, S.st.stage) : d, r = RNG(S.si * 17 + 3 + (S.st.stage || 0));
  if (S.shell) { S.group.remove(S.shell); disposeMerged(S.shell); }   // giải phóng bản cũ
  const g = S.shell = new THREE.Group(); S.group.add(g); S.walls = [];
  for (let i = S.obstacles.length - 1; i >= 0; i--) if (S.obstacles[i].decor) S.obstacles.splice(i, 1);   // vật cản của đồ trang trí cũ
  const cx = (B.x0 + B.x1) / 2, fw = B.x1 - B.x0 + .4, Z0 = B.z0, FD = 7.4 - Z0, fz = (Z0 + 7) / 2;   // Z0: tường sau (mặc định -8, lùi ra khi mở khu phía sau)
  // sàn
  const fs = look.floorStyle || 'tile', ft = floorStyleTex(fs, look.floor[0], look.floor[1]).clone(); ft.needsUpdate = true;
  const tileOf = s => s === 'marble' || s === 'concrete' ? 4 : s === 'parquet' ? 3 : 2, tile = tileOf(fs); ft.repeat.set(fw / tile, FD / tile);
  plane(g, fw, FD, cx, .02, fz, new THREE.MeshStandardMaterial({ map: ft, roughness: fs === 'marble' ? .3 : .65 })).userData.ownMap = true;
  // sàn khu sản xuất (look.workFloor: { z, style, floor: [c1, c2] }): phần phía sau z được lát kiểu khác + vạch an toàn ở ranh giới
  const WF = look.workFloor;
  if (WF && WF.z > Z0) {
    const ws = WF.style || 'concrete', wt = floorStyleTex(ws, WF.floor[0], WF.floor[1]).clone(), wd = WF.z - Z0 + .2, wtile = tileOf(ws); wt.needsUpdate = true; wt.repeat.set(fw / wtile, wd / wtile);
    plane(g, fw, wd, cx, .024, Z0 - .2 + wd / 2, new THREE.MeshStandardMaterial({ map: wt, roughness: .7 })).userData.ownMap = true;
    const ht = hazardStripe().clone(); ht.needsUpdate = true; ht.repeat.set(fw / .9, 1);
    plane(g, fw, .26, cx, .028, WF.z, new THREE.MeshStandardMaterial({ map: ht, roughness: .6 })).userData.ownMap = true;
    if (WF.lanes) for (const lx of WF.lanes) { if (lx < B.x0 + .3 || lx > B.x1 - .3) continue; plane(g, .12, WF.z - Z0 - .4, lx, .027, (Z0 + WF.z) / 2, mat(WF.laneColor || '#ffc400')); }   // vạch lối đi xe nâng
  }
  // tường
  const H = look.wallH || 2.6, ws = look.wallStyle, wallM = ws ? wallStyleMat(ws, look.wall) : mat(look.wall), trimM = mat(look.trim);
  const addWall = (x0, x1, z0, z1, h, m = wallM) => {
    const w = x1 - x0, dd = z1 - z0; const b = ws && m === wallM ? texBox(w, h, dd, m, WALL_TILE[ws] || 1.6) : rbox(w, h, dd, .05, m); at(b, (x0 + x1) / 2, h / 2, (z0 + z1) / 2); g.add(b);
    const cap = box(w + .02, .16, dd + .02, trimM); at(cap, (x0 + x1) / 2, h + .08, (z0 + z1) / 2); g.add(cap);
    S.walls.push({ x0, x1, z0, z1 });
  };
  // tường sau, chừa chỗ cho phòng ban gắn phía sau (vách riêng của khu nhân viên)
  // + cửa cuốn của bến nhập hàng (entity door: true): xe tải lùi vào dỡ hàng; lối này chỉ chặn bằng vách vô hình (người không đi ra ngoài)
  const docks = S.entList.filter(e => e.def.door && e.doorW).map(e => [e.def.x - e.doorW / 2, e.def.x + e.doorW / 2]);
  const holes = [...S.backRooms().map(([a, b]) => [a, b]), ...docks].sort((p, q) => p[0] - q[0]); S._br = null;
  const segs = []; let sx0 = B.x0 - .4; for (const [a, b] of holes) { if (a > sx0) segs.push([sx0, a]); sx0 = Math.max(sx0, b); } if (B.x1 + .4 > sx0) segs.push([sx0, B.x1 + .4]);
  for (const [a, b] of segs) { addWall(a, b, Z0 - .6, Z0, H); if (look.wainscot) g.add(at(box(b - a, 1.0, .04, look.wainscot), (a + b) / 2, .5, Z0 + .03)); }   // + ốp chân tường
  const onWall = (x, half) => segs.some(([a, b]) => x - half >= a && x + half <= b);
  for (const [a, b] of docks) {   // khung cửa cuốn: 2 cột sọc vàng đen, dầm trên, cuộn cửa đã kéo lên, sàn dốc
    const hm = new THREE.MeshStandardMaterial({ map: hazardStripe(), roughness: .6 }), w = b - a, c = (a + b) / 2;
    for (const x of [a + .12, b - .12]) { const p = box(.24, H, .64, hm); p.material = hm; at(p, x, H / 2, Z0 - .3); g.add(p); }
    g.add(at(box(w, Math.max(.4, H - 2.6), .64, wallM), c, H - Math.max(.4, H - 2.6) / 2, Z0 - .3)); g.add(at(box(w + .02, .16, .66, trimM), c, H + .08, Z0 - .3));
    const roll = cyl(.2, .2, w - .4, '#90a4ae', 12, { m: .5, r: .4 }); roll.rotation.z = PI / 2; at(roll, c, Math.min(2.45, H - .3), Z0 - .15); g.add(roll);
    g.add(at(box(w - .4, .06, 1.0, '#757575'), c, .03, Z0 - .5));
    S.walls.push({ x0: a, x1: b, z0: Z0 - .6, z1: Z0 });   // vách vô hình cho tìm đường
  }
  for (const sx of [-1, 1]) {
    const lane = ((sx > 0 && d.laneR) || (sx < 0 && d.laneL)) && (sx > 0 ? B.x1 >= S.Bmax.x1 : B.x0 <= S.Bmax.x0);
    const xa = sx > 0 ? B.x1 : B.x0 - .4, xb = sx > 0 ? B.x1 + .4 : B.x0;
    if (lane) {
      const zc = d.ents.find(e => e.lane && Math.sign(e.lane.x) === sx).z;
      addWall(xa, xb, Z0, zc - 1.0, H); addWall(xa, xb, zc + 1.0, 7.2, H);
      const lin = box(.4, .5, 2.0, mat(look.wall)); at(lin, (xa + xb) / 2, H - .25, zc); g.add(lin);
      S.walls.push({ x0: xa, x1: xb, z0: zc - 1, z1: zc + 1 });
    } else addWall(xa, xb, Z0, 7.2, H);
    if (look.wainscot) g.add(at(box(.04, 1.0, 7 - Z0, look.wainscot), sx > 0 ? B.x1 - .02 : B.x0 + .02, .5, fz));
  }
  // khung cột thép nhà xưởng (look.beams = màu): cột chữ I áp tường sau & tường bên + xà ngang trên đỉnh tường sau
  const blocked = (x, z, m = .45) => S.obstacles.some(o => !o.area && x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m);
  if (look.beams) {
    const bm = mat(look.beams, { m: .5, r: .45 }), col = (x, z) => { g.add(at(box(.3, H + .5, .1, bm), x, (H + .5) / 2, z)); g.add(at(box(.1, H + .5, .26, bm), x, (H + .5) / 2, z)); };
    for (let x = B.x0 + 2.2; x <= B.x1 - 2; x += 4.4) if (onWall(x, .2)) col(x, Z0 + .06);
    for (const [a, b] of segs) g.add(at(box(b - a, .26, .32, bm), (a + b) / 2, H + .38, Z0 - .3));
    for (const sx of [-1, 1]) for (let z = Z0 + 2.2; z < 5; z += 4.4) { const x = sx > 0 ? B.x1 - .06 : B.x0 + .06; if (!S.walls.some(w => x > w.x0 - .2 && x < w.x1 + .2 && z > w.z0 && z < w.z1)) continue; const c = new THREE.Group(); c.add(at(box(.1, H + .5, .3, bm), 0, (H + .5) / 2, 0)); c.add(at(box(.26, H + .5, .1, bm), 0, (H + .5) / 2, 0)); at(c, x, 0, z); g.add(c); }
  }
  const dx = d.door, dw = look.doorW || 1.3;
  addWall(B.x0 - .4, dx - dw, 6.95, 7.35, .7); addWall(dx + dw, B.x1 + .4, 6.95, 7.35, .7);
  const postH = look.grandDoor ? 2.0 : 1.05;
  for (const s of [-1, 1]) { g.add(at(rbox(.34, postH, .45, .06, trimM), dx + s * (dw + .05), postH / 2, 7.15)); g.add(at(sph(.2, '#ffd23f', 12, 10, look.grandDoor ? { e: '#ffd23f', ei: .6 } : undefined), dx + s * (dw + .05), postH + .15, 7.15)); }
  const mat2 = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ color: look.carpet ? '#c62828' : look.trim, roughness: .9 })); mat2.rotation.x = -PI / 2; mat2.scale.set(dw * 1.8, look.carpet ? 2.6 : 1.2, 1); at(mat2, dx, .03, look.carpet ? 8.3 : 7.6); g.add(mat2);
  if (look.carpet) for (const s of [-1, 1]) for (const z of [7.6, 9.3]) { g.add(at(cyl(.05, .07, .85, '#d4af37', 10), dx + s * (dw + .35), .42, z)); g.add(at(sph(.08, '#d4af37', 10, 8), dx + s * (dw + .35), .88, z)); }
  // cửa sổ tường sau
  const nWin = look.windows ?? 1;
  if (nWin > 0 && look.windowStyle === 'factory') {   // cửa sổ nhà xưởng: dải kính cao, khung thép chia ô
    const fm = mat(look.beams || '#37474f', { m: .4, r: .5 }), ww = nWin > 1 ? 3.6 : 2.6, wh = nWin > 1 ? 1.1 : .85, wy = H - wh / 2 - .3;
    for (let x = B.x0 + 3.3; x <= B.x1 - 3; x += 4.4) {
      if (!onWall(x, ww / 2 + .1)) continue;
      g.add(at(box(ww, wh, .06, '#cfe8f5', { r: .12, m: .25 }), x, wy, Z0 + .03));
      for (const y of [wy - wh / 2, wy, wy + wh / 2]) g.add(at(box(ww + .1, .07, .09, fm), x, y, Z0 + .06));
      for (let i = 0; i <= 4; i++) g.add(at(box(.06, wh, .09, fm), x - ww / 2 + ww * i / 4, wy, Z0 + .06));
    }
  } else if (nWin > 0) for (let x = B.x0 + 2.5; x <= B.x1 - 2.4; x += 7.5) {
    if (!onWall(x, nWin > 1 ? 1.7 : 1.2)) continue;
    const big = nWin > 1, ww = big ? 3.2 : 2.2, wh = big ? 1.4 : 1.0, wy = Math.min(H * .62, H - wh / 2 - .25);
    g.add(at(box(ww, wh, .06, '#bfe6ff', { r: .15, m: .2 }), x, wy, Z0 + .03));
    g.add(at(box(ww + .2, .12, .12, trimM), x, wy - wh / 2 - .06, Z0 + .05));
    if (big) { g.add(at(box(ww + .2, .12, .12, trimM), x, wy + wh / 2 + .06, Z0 + .05)); g.add(at(box(.08, wh, .08, trimM), x, wy, Z0 + .06)); }
  }
  // đèn tường
  if (look.lights) for (let x = B.x0 + 1.2; x <= B.x1 - 1.2; x += 3.75) if (onWall(x, .2)) { g.add(at(box(.1, .3, .1, '#8d6e63'), x, H - .45, Z0 + .05)); g.add(at(sph(.14, '#fff3c4', 10, 8, { e: '#ffe082', ei: .8 }), x, H - .25, Z0 + .15)); }
  // biển hiệu trên tường sau ('wood': bảng gỗ khung đậm treo trên 2 cột · 'steel': giàn thép + đèn rọi)
  const style = look.signStyle || 'board', glow = style === 'neon' || style === 'grand';
  let sxc = cx, sw = Math.min(fw * .55, style === 'grand' ? 13 : style === 'plain' ? 6 : style === 'steel' ? 12 : 10);
  if (!onWall(cx, sw / 2)) { const best = segs.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p)); sxc = (best[0] + best[1]) / 2; sw = Math.min(sw, best[1] - best[0] - .2); }
  const sh = sw * .16;
  const stex = signTex(look.sign, look.signColor || look.trim, look.signText || '#fff');
  const sign = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: stex, transparent: true, emissive: glow ? '#ffffff' : '#000000', emissiveMap: glow ? stex : null, emissiveIntensity: glow ? .35 : 0 }));
  const sy = H + .95 + (style === 'grand' ? .3 : style === 'steel' ? .35 : 0); sign.scale.set(sw, sh, 1); at(sign, sxc, sy, Z0 - .25); g.add(sign);
  if (style === 'wood') {
    const fr = mat(look.signFrame || '#4e342e');
    g.add(at(box(sw + .3, sh + .3, .1, fr), sxc, sy, Z0 - .32));
    for (const s of [-1, 1]) g.add(at(box(.18, sy - H, .18, fr), sxc + s * (sw / 2 - .4), (sy + H) / 2 - sh / 2, Z0 - .35));
  } else if (style === 'steel') {
    const st = mat(look.beams || '#455a64', { m: .5, r: .4 }), by = sy - sh / 2 - .25;
    for (const y of [by, sy + sh / 2 + .12]) g.add(at(box(sw + .4, .1, .1, st), sxc, y, Z0 - .32));
    for (let i = 0; i <= 8; i++) { const x = sxc - sw / 2 + sw * i / 8; g.add(at(box(.08, by - H + .05, .08, st), x, (by + H) / 2, Z0 - .32)); const dg = box(.05, .5, .05, st); dg.rotation.z = (i % 2 ? 1 : -1) * .7; at(dg, x + sw / 16, (by + H) / 2, Z0 - .32); if (i < 8) g.add(dg); }
    for (let i = 0; i < 4; i++) { const x = sxc - sw * .375 + sw * i / 4; const l = new THREE.Group(); l.add(at(box(.05, .35, .05, st), 0, .17, 0)); const hd = cyl(.13, .08, .22, '#263238', 10); hd.rotation.x = -1.1; at(hd, 0, .38, .12); l.add(hd); l.add(at(sph(.08, '#fffde7', 8, 6, { e: '#fff59d', ei: 1 }), 0, .34, .2)); at(l, x, sy + sh / 2 + .15, Z0 - .3); g.add(l); }
  } else g.add(at(box(sw + .2, .2, .2, style === 'grand' ? '#d4af37' : '#555'), sxc, sy - sh / 2 - .15, Z0 - .3));
  if (style === 'grand') { g.add(at(box(sw + .4, .14, .1, '#d4af37'), sxc, sy + sh / 2 + .1, Z0 - .28)); for (let i = 0; i <= 12; i++) g.add(at(sph(.08, '#fff8e1', 8, 6, { e: '#ffe082', ei: 1 }), sxc - sw / 2 + sw * i / 12, sy + sh / 2 + .22, Z0 - .24)); }
  if (style === 'neon') g.add(at(box(sw + .14, sh + .14, .04, look.neon || '#ff4fa3', { e: look.neon || '#ff4fa3', ei: .9 }), sxc, sy, Z0 - .31));
  // mái hiên sọc trước cửa
  if (look.awning) {
    const aw = new THREE.Group(), w = dw * 2 + 1.6;
    for (const s of [-1, 1]) aw.add(at(cyl(.05, .05, 2.3, '#6d4c41', 8), s * (w / 2 - .1), 1.15, .8));
    const n = 8; for (let i = 0; i < n; i++) { const p = box(w / n, .05, 1.3, i % 2 ? '#ffffff' : look.awning); at(p, -w / 2 + w / n * (i + .5), 2.3, .35); p.rotation.x = .3; aw.add(p); }
    at(aw, dx, 0, 7.15); g.add(aw);
  }
  // cột trang trí mặt tiền
  if (look.pillars) for (const x of [B.x0 - .2, dx - dw - .6, dx + dw + .6, B.x1 + .2]) { g.add(at(cyl(.22, .26, 2.4, look.pillars, 14), x, 1.2, 7.15)); g.add(at(box(.6, .18, .6, '#d4af37'), x, 2.45, 7.15)); }
  // cờ hai bên ngoài cửa
  if (look.flags) for (const s of [-1, 1]) { const x = dx + s * (dw + 2.6); g.add(at(cyl(.04, .04, 3.4, '#cfd8dc', 8), x, 1.7, 7.9)); g.add(at(box(.02, .55, .85, look.flags), x, 3.05, 8.35)); }
  // đèn đường riêng của tiệm
  if (look.lamps) for (const s of [-1, 1]) { const l = buildLamp(); at(l, dx + s * (dw + 1.6), 0, 7.75); l.rotation.y = s > 0 ? PI : 0; g.add(l); }
  // chậu cây
  const nPl = look.plants ?? 4, spots = [[B.x0 + .6, Z0 + .6], [B.x1 - .6, Z0 + .6], [B.x0 + .6, 6.4], [B.x1 - .6, 6.4]];
  for (let x = B.x0 + 4; x < B.x1 - 3; x += 4) if (Math.abs(x - dx) > dw + 1.2) spots.push([x, 6.55]);
  // (blocked: không đặt chậu cây / đồ trang trí đè lên thùng rác, máy… – khai báo ở trên)
  for (const [x, z] of spots.filter(([x, z]) => !blocked(x, z)).slice(0, nPl)) { const p = buildPlant(r, look.bigPlants); at(p, x, 0, z); g.add(p); }
  // bồn hoa ngoài mặt tiền
  if (look.planters) for (const s of [-1, 1]) { const x = dx + s * (dw + 3.4); g.add(at(rbox(2.2, .4, .5, .05, look.trim), x, .2, 7.55)); for (let i = 0; i < 5; i++) g.add(at(sph(.14, ['#ff5252', '#ffd23f', '#ff80ab', '#ffffff', '#ff5252'][i], 8, 6), x - .8 + i * .4, .48, 7.55)); }
  // trang trí riêng của theme: store.decor(g, ctx) – vd kệ gỗ, pallet, bảng dụng cụ trong xưởng nội thất
  //   ctx.free(x, z, m): chỗ (x, z) không vướng vật cản / ô tương tác hiện có, và không vướng chỗ của entity CHƯA mở (cả ô nâng cấp, thu ngân, tiền)
  //   ctx.solid(x0, z0, x1, z1): biến đồ trang trí thành vật cản (người & AI không đi xuyên qua)
  if (typeof d.decor === 'function') {
    const spots = []; for (const e of d.ents) { if (roleOf(e) === 'area' || S.ents[e.id]) continue; spots.push([e.x, e.z, e.room ? Math.max(e.room.w, e.room.d) / 2 + .6 : 2.3]); for (const k of ['up', 'hire', 'money', 'tile']) if (e[k]) spots.push([e[k][0], e[k][1], 1.3]); for (const p of e.displays || []) spots.push([p[0], p[1], 2.2]); }
    const nearEnt = (x, z, m) => spots.some(([a, b, rr]) => Math.abs(a - x) < rr + m && Math.abs(b - z) < rr + m);
    const free = (x, z, m = .45) => !blocked(x, z, m) && !nearEnt(x, z, m) && !S.zones.some(zz => zz.active !== false && Math.abs(zz.x - x) < zz.w / 2 + m && Math.abs(zz.z - z) < zz.d / 2 + m);
    const solid = (x0, z0, x1, z1) => S.obstacles.push({ x0, z0, x1, z1, decor: true });
    d.decor(g, { B, Bmax: S.Bmax, look, stage: S.st.stage || 0, H, door: dx, doorW: dw, rng: r, onWall, blocked, free, solid, docks });
  }
  mergeStatic(g, 12); freeze(g);   // vỏ cửa hàng đứng yên: gộp theo vật liệu & ô lưới
}
