import { THREE } from './three.js';
import { humanPool } from './characters.js';
import { CAR_COLORS, Customer, Vehicle } from './clients.js';
import { $, at, box, cyl, floorTex, fmt, mat, mesh, PI, pick, PLANE, rand, rbox, RNG, scene, Sfx, signTex, sph, T, time, V } from './core.js';
import { BAL, cashierCost, entIcon, entName, levelCost, LV, roleOf, staffCap, starOf, storeMult, STORES, STR } from './data.js';
import { MoneyPile, ROLE_CLASS } from './entities.js';
import { travel } from './game.js';
import { Label } from './labels.js';
import { buildCar, buildLamp, buildTree, buildVan } from './models.js';
import { Nav } from './nav.js';
import { P } from './player.js';
import { incomePerMin, save, storeProgress, storeState, writeSave } from './save.js';
import { confetti, flights, itemPool, parts, popIn, pulse, tween, tweens } from './stack.js';
import { closeMsg, emit, removeBoost, showMsg, toast } from './systems.js';
import { clearEvent } from './events.js';
import { Collector, Staff } from './workers.js';
import { FloorTile, UnlockZone } from './zones.js';
import { buildAreaBlock } from './areas.js';
/* =====================================================================
   STORE (world container)
   ===================================================================== */
export class Store {
  constructor(si) {
    this.si = si; this.def = STORES[si]; this.st = storeState(si); this.mult = storeMult(si);
    this.group = new THREE.Group(); scene.add(this.group);
    this.ents = {}; this.entList = []; this.zones = []; this.obstacles = []; this.walls = []; this.clients = []; this.staff = []; this.workers = []; this.tables = [];
    this.consumers = []; this.sinks = []; this.sources = []; this.piles = []; this.labels = []; this.uz = {}; this.lockTiles = {}; this.spawnMul = 1; this.trashCan = null; this.traffic = []; this.trafficT = 1;
    this.nav = new Nav(-20, -11, 20, 15, .5);
    this.B = storeBounds(this.def);          // mặt bằng tối đa (gồm cả khu mở rộng)
    this.blocks = {};                        // khu mở rộng chưa mua: id -> { group, rect }
    buildEnvironment(this);
    for (const e of this.def.ents) if (roleOf(e) === 'area' && !this.st.unlocked[e.id]) this.blocks[e.id] = buildAreaBlock(this, e);
    this.booting = true;
    for (const e of this.def.ents) if (e.cost === 0 || this.st.unlocked[e.id]) this.spawnEntity(e, false);
    this.booting = false;
    this.vanPile = new MoneyPile(this, this.def.van[0], this.def.van[1]); this.van = null; this.vanT = 50;
    this.rebuildNav(); this.refreshZones();
    for (let i = 0; i < this.st.upg.hire; i++) this.addStaff(false);
    if (this.st.upg.mgr) this.addCollector(false);
    this.group.updateMatrixWorld(true);
  }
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
    const Cls = ROLE_CLASS[roleOf(e)];   // hành vi do "role" của loại trạm quyết định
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
    this.rebuildNav();
  }
  refreshZones() {
    // hiện 2 ô mua kế tiếp theo thứ tự trong ents (bỏ qua thứ nằm trong khu mở rộng chưa mua)
    const star = this.star(), areaOpen = e => { const a = this.areaOf(e); return !a || this.ents[a.id]; };
    const locked = this.def.ents.filter(e => !this.ents[e.id] && !e.star && areaOpen(e)).slice(0, 2);
    // thứ cần sao danh tiếng (e.star): chưa đủ sao -> ô khóa "Cần ★N" làm mục tiêu; đủ sao -> mua được ngay (phần thưởng tức thì)
    const starLocked = this.def.ents.filter(e => !this.ents[e.id] && e.star > star && areaOpen(e));
    for (const e of this.def.ents) if (e.star) this.setLockTile('star:' + e.id, starLocked.includes(e) && !this.uz[e.id], e.x, e.z, entIcon(e), entName(e), `Cần ★${e.star}`);
    locked.push(...this.def.ents.filter(e => !this.ents[e.id] && e.star && e.star <= star && areaOpen(e)));
    for (const e of locked) if (!this.uz[e.id]) {
      const isArea = roleOf(e) === 'area';
      this.uz[e.id] = new UnlockZone(this, e.id, e.x, e.z, e.cost * BAL.costScale * this.mult, entIcon(e), isArea ? 'area' : 'n', () => this.unlockEnt(e), entName(e));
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
  unlockEnt(e) {
    this.st.unlocked[e.id] = true; this.spawnEntity(e, true); this.rebuildNav();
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
      save.done = true;
      showMsg('🏆', STR('winTitle'), STR('winText'), [{ t: 'Tiếp tục kinh doanh', c: 'btn', f: closeMsg }]);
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
  spawnClient(cons, types) { const c = cons.kind === 'walker' ? new Customer(this, cons, types) : new Vehicle(this, cons, types, cons.kind); this.clients.push(c); }
  bestSink(t) {
    let best = null, bf = 2;
    for (const sk of this.sinks) { if (sk.type !== t) continue; const s = sk.stack; if (s.free() - s.res <= 0) continue; const f = (s.n + s.incoming + s.res) / s.cap; if (f < bf) { bf = f; best = sk; } }
    return best;
  }
  findTask(s) {
    const held = s.stack.n + s.stack.incoming;
    if (held > 0) {
      const t = s.stack.curType();
      if (t === 'trash') return this.trashCan ? { kind: 'dump', dstZone: this.trashCan.zone, srcRes: 0, dstRes: 0 } : null;
      const sk = this.bestSink(t);
      if (sk) { const want = Math.min(held, sk.stack.free() - sk.stack.res); sk.stack.res += want; return { kind: 'deliver', dst: sk.stack, dstZone: sk.zone, dstRes: want, srcRes: 0 }; }
      return null;
    }
    // Priority 1 — clean tables
    if (this.trashCan) for (const tb of this.tables) {
      if (tb.trash.n > 0 && !tb.reserved) { tb.reserved = true; return { kind: 'clean', src: tb.trash, srcZone: tb.zone, table: tb, want: 99, dstZone: this.trashCan.zone, srcRes: 0, dstRes: 0 }; }
    }
    // Priority 2 & 3 — restock sinks from sources (prefer empty sinks and near-full producers)
    let best = null, bs = -1;
    for (const sk of this.sinks) {
      const st = sk.stack, cap = st.cap, need = cap - st.n - st.incoming - st.res; if (need <= 0) continue;
      let src = null, av = 0;
      for (const so of this.sources) { if (so.type !== sk.type) continue; const a = so.stack.n - so.stack.res; if (a > av) { av = a; src = so; } }
      if (!src) continue;
      let score = 1 - (st.n + st.incoming + st.res) / cap; if (st.n === 0) score += .5; if (src.stack.n >= src.stack.cap * .8) score += .3;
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
   ===================================================================== */
// mặt bằng: gốc [-10,-8]..[10,7] gộp với rect của mọi khu mở rộng (role 'area')
export function storeBounds(def) {
  const B = { x0: -10, z0: -8, x1: 10, z1: 7 };
  for (const e of def.ents) if (e.rect) { B.x0 = Math.min(B.x0, e.rect[0]); B.x1 = Math.max(B.x1, e.rect[2]); }
  return B;
}
export function plane(S, w, d, x, y, z, m, rotY = 0) { const p = new THREE.Mesh(PLANE, m); p.rotation.set(-PI / 2, 0, rotY); p.scale.set(w, d, 1); p.position.set(x, y, z); p.receiveShadow = true; S.group.add(p); return p; }
export function buildEnvironment(S) {
  const d = S.def, g = S.group, r = RNG(S.si * 31 + 7);
  const gt = T.grass.clone(); gt.needsUpdate = true; gt.repeat.set(40, 40);
  plane(S, 160, 160, 0, 0, 0, new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
  const wt = T.walk.clone(); wt.needsUpdate = true; wt.repeat.set(30, 1.3);
  plane(S, 70, 2.6, 0, .01, 8.4, new THREE.MeshStandardMaterial({ map: wt, roughness: .95 }));
  const rt = T.road.clone(); rt.needsUpdate = true; rt.repeat.set(14, 1);
  plane(S, 70, 4, 0, .015, 11.6, new THREE.MeshStandardMaterial({ map: rt, roughness: .9 }));
  g.add(at(box(70, .12, .2, '#bdb6aa'), 0, .06, 9.65));
  for (const [on, sx] of [[d.laneR, 1], [d.laneL, -1]]) {
    if (!on) continue;
    const lt = T.road.clone(); lt.needsUpdate = true; lt.repeat.set(9, 1);
    plane(S, 46, 2.9, 12.4 * sx, .017, -1, new THREE.MeshStandardMaterial({ map: lt, roughness: .9 }), PI / 2);
    g.add(at(box(.15, .14, 46, '#bdb6aa'), 10.9 * sx, .07, -1)); g.add(at(box(.15, .14, 46, '#bdb6aa'), 13.9 * sx, .07, -1));
    for (let z = -14; z < 8; z += 4) { const a = mesh(new THREE.ConeGeometry(.3, .7, 3), new THREE.MeshBasicMaterial({ color: '#ffffff' }), false); a.rotation.set(-PI / 2, 0, 0); a.scale.set(1, 1, .02); at(a, 12.4 * sx, .03, z); g.add(a); }
    const stop = d.ents.find(e => e.lane).lane.stop; g.add(at(box(2.6, .02, .25, '#ffffff'), 12.4 * sx, .025, stop - .5));
  }
  // interior floor (phủ cả khu mở rộng)
  const B = S.B, cx = (B.x0 + B.x1) / 2, fw = B.x1 - B.x0 + .4;
  const ft = floorTex(d.floor[0], d.floor[1]); ft.repeat.set(fw / 2, 7.6);
  plane(S, fw, 15.4, cx, .02, -.5, new THREE.MeshStandardMaterial({ map: ft, roughness: .65 }));
  // walls
  const wallM = mat(d.wall), trimM = mat(d.trim);
  const addWall = (x0, x1, z0, z1, h, m = wallM) => {
    const w = x1 - x0, dd = z1 - z0; const b = rbox(w, h, dd, .05, m); at(b, (x0 + x1) / 2, h / 2, (z0 + z1) / 2); g.add(b);
    const cap = box(w + .02, .16, dd + .02, trimM); at(cap, (x0 + x1) / 2, h + .08, (z0 + z1) / 2); g.add(cap);
    S.walls.push({ x0, x1, z0, z1 });
  };
  addWall(B.x0 - .4, B.x1 + .4, -8.6, -8.0, 2.6);
  for (const sx of [-1, 1]) {
    const lane = (sx > 0 && d.laneR) || (sx < 0 && d.laneL);
    const xa = sx > 0 ? B.x1 : B.x0 - .4, xb = sx > 0 ? B.x1 + .4 : B.x0;
    if (lane) {
      const zc = d.ents.find(e => e.lane).z;
      addWall(xa, xb, -8.0, zc - 1.0, 2.6); addWall(xa, xb, zc + 1.0, 7.2, 2.6);
      const lin = box(.4, .5, 2.0, wallM); at(lin, (xa + xb) / 2, 2.35, zc); g.add(lin);
      S.walls.push({ x0: xa, x1: xb, z0: zc - 1, z1: zc + 1 });
    } else addWall(xa, xb, -8.0, 7.2, 2.6);
  }
  const dx = d.door;
  addWall(B.x0 - .4, dx - 1.3, 6.95, 7.35, .7); addWall(dx + 1.3, B.x1 + .4, 6.95, 7.35, .7);
  for (const s of [-1, 1]) { g.add(at(rbox(.34, 1.05, .45, .06, trimM), dx + s * 1.35, .525, 7.15)); g.add(at(sph(.2, '#ffd23f', 12, 10), dx + s * 1.35, 1.2, 7.15)); }
  const mat2 = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ color: d.trim, roughness: .9 })); mat2.rotation.x = -PI / 2; mat2.scale.set(2.3, 1.2, 1); at(mat2, dx, .03, 7.6); g.add(mat2);
  // windows on back wall
  for (let x = B.x0 + 2.5; x <= B.x1 - 2.4; x += 7.5) { const wdw = box(2.2, 1.0, .06, '#bfe6ff', { r: .15, m: .2 }); at(wdw, x, 1.75, -7.97); g.add(wdw); g.add(at(box(2.4, .12, .12, trimM), x, 1.2, -7.95)); }
  // roof sign
  const sign = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: signTex(d.sign, d.trim), transparent: true }));
  sign.scale.set(9, 1.4, 1); at(sign, cx, 3.55, -8.25); g.add(sign);
  g.add(at(box(9.2, .2, .2, '#555'), cx, 2.75, -8.3));
  // plants
  for (const [x, z] of [[B.x0 + .6, -7.4], [B.x1 - .6, -7.4], [B.x0 + .6, 6.4], [B.x1 - .6, 6.4]]) {
    const pot = new THREE.Group(); pot.add(at(cyl(.28, .22, .45, '#c46a3a', 12), 0, .22, 0));
    const lm = new THREE.MeshStandardMaterial({ color: '#3fa34d', flatShading: true });
    for (let i = 0; i < 3; i++) pot.add(at(mesh(new THREE.IcosahedronGeometry(.32 - i * .05, 0), lm), (r() - .5) * .2, .62 + i * .22, (r() - .5) * .2));
    at(pot, x, 0, z); g.add(pot);
  }
  // outside trees, lamps, buildings
  const avoid = (x, z) => (Math.abs(z - 11.6) < 3.4 && Math.abs(x) < 40) || (x > B.x0 - 1.2 && x < B.x1 + 1.2 && z < 9.8 && z > -9.2) || (d.laneR && Math.abs(x - 12.4) < 2.4) || (d.laneL && Math.abs(x + 12.4) < 2.4);
  for (let i = 0; i < 70; i++) { const x = (r() - .5) * 60, z = (r() - .5) * 50 - 2; if (avoid(x, z) || (Math.abs(z - 8.4) < 1.6)) continue; const t = buildTree(r, .8 + r() * .6); at(t, x, 0, z); t.rotation.y = r() * 6; g.add(t); }
  for (const x of [-16, -7.5, 7.5, 16]) { if ((d.laneR && Math.abs(x - 12.4) < 4) || (d.laneL && Math.abs(x + 12.4) < 4)) continue; const l = buildLamp(); at(l, x, 0, 9.4); l.rotation.y = PI / 2; g.add(l); }
  const bcols = ['#f6b26b', '#9fc5e8', '#b6d7a8', '#ea9999', '#d5a6bd', '#ffe599'];
  for (let i = 0; i < 9; i++) { const w = 4 + r() * 3, h = 3 + r() * 6, x = -26 + i * 6.5, z = -16 - r() * 4; const b = rbox(w, h, 4, .1, pick(bcols)); at(b, x, h / 2, z); g.add(b); for (let k = 0; k < Math.floor(h / 1.6); k++) g.add(at(box(w * .7, .5, .05, '#dff3ff', { r: .2 }), x, 1 + k * 1.5, z + 2.02)); }
  for (let i = 0; i < 5; i++) { const bench = new THREE.Group(); bench.add(at(rbox(1.4, .1, .45, .03, '#a0522d'), 0, .45, 0)); bench.add(at(rbox(1.4, .4, .08, .03, '#a0522d'), 0, .7, -.2)); bench.add(at(box(.08, .45, .4, '#555'), -.6, .22, 0)); bench.add(at(box(.08, .45, .4, '#555'), .6, .22, 0)); const bx = [-20, -14, 18, 24, 21][i]; if ((d.laneL && Math.abs(bx + 12.4) < 3) || (d.laneR && Math.abs(bx - 12.4) < 3)) continue; at(bench, bx, 0, 14.6); bench.rotation.y = PI; g.add(bench); }
}
