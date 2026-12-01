import { THREE } from './three.js';
import { animHuman, buildHuman, dress } from './characters.js';
import { $, at, clamp, cyl, easeOutBack, fmt, mat, mesh, PI, pick, PLANE, rand, randi, scene, Sfx, T, textTex, time, V } from './core.js';
import { BAL, ITEM, LV, lvKind, profitMul, repMul, stationOf, STATIONS } from './data.js';
import { floatText, Label } from './labels.js';
import { buildBooth, buildCounter, buildOrderBoard, buildPodium, buildRoom, buildTable, buildTrashCan, makeStationModel } from './models.js';
import { P } from './player.js';
import { confetti, getItem, launch, pulse, releaseItem, Stack, tween } from './stack.js';
import { Customer, Shopper, Vehicle } from './clients.js';
import { emit, toast } from './systems.js';
import { addRep } from './meta.js';
import { onClientPaid } from './events.js';
import { Cashier } from './workers.js';
import { Zone } from './zones.js';
/* =====================================================================
   ENTITIES
   ===================================================================== */
export class Ent {
  constructor(S, d) {
    this.S = S; this.def = d; this.rot = d.rot || 0; this.group = new THREE.Group(); this.group.position.set(d.x, 0, d.z); this.group.rotation.y = this.rot;
    S.group.add(this.group); this.lk = lvKind(d); this.level = S.st.levels[d.id] || 0;
  }
  w(lx, lz, out = V()) { const c = Math.cos(this.rot), s = Math.sin(this.rot); return out.set(this.def.x + lx * c + lz * s, 0, this.def.z - lx * s + lz * c); }
  rect(lx, lz, lw, ld) { const p = this.w(lx, lz), sw = Math.abs(Math.sin(this.rot)) > .5; return { x: p.x, z: p.z, w: sw ? ld : lw, d: sw ? lw : ld }; }
  addObstacle(lx, lz, lw, ld) { const r = this.rect(lx, lz, lw, ld); this.S.obstacles.push({ x0: r.x - r.w / 2, x1: r.x + r.w / 2, z0: r.z - r.d / 2, z1: r.z + r.d / 2 }); }
  addZone(kind, lx, lz, lw, ld, o = {}) { const r = this.rect(lx, lz, lw, ld); return new Zone(this.S, kind, r.x, r.z, r.w, r.d, Object.assign({ owner: this }, o)); }
  applyLevel() { }
  update(dt) { }
}
// cách xếp item trên kệ: item nhỏ/cao (khai báo ITEM[t].grid) xếp lưới, còn lại xếp cột
export function gridFor(t, cols) { const g = ITEM[t] && ITEM[t].grid; if (g) return Object.assign({ cols: 2, rows: 2, gx: .3, gz: .3 }, g); return { cols: cols || 1, rows: 1, gx: .72, gz: .72 }; }

export class Producer extends Ent {
  constructor(S, d) {
    super(S, d); const st = stationOf(d); this.item = d.item || st.item;
    this.m = makeStationModel(st, d); this.group.add(this.m.g);
    this.addObstacle(0, .215, 1.9, 1.87);
    this.out = new Stack(this.group, { type: this.item, pos: V(0, .91, .92), cap: () => LV[this.lk].cap[this.level], grid: gridFor(this.item) });
    this.zone = this.addZone('pick', 0, 1.75, 1.7, .9, { deco: 'pick' }); this.zone.src = this.out;
    S.sources.push({ stack: this.out, zone: this.zone, ent: this, type: this.item });
    this.p = Math.random() * .5;
    this.fullTag = new Label('<div class="tag">ĐẦY</div>', 'c', o => this.w(0, .3, o).setY(2.75), S); this.fullTag.show(false);
    // station.attend: máy chạy theo MẺ – người chơi / nhân viên đứng ở ô lấy hàng ~0.5s để nạp mẻ mới (lv.batch món / mẻ)
    this.attend = !!st.attend; this.batch = 0; this.loadT = 0; this.op = null;
    if (this.attend) { this.needTag = new Label('<div class="tag need">🙋 CẦN NGƯỜI NẠP</div>', 'c', o => this.w(0, .3, o).setY(2.75), S); this.needTag.show(false); }
    this.applyLevel();
  }
  applyLevel() { this.m.setLevel(this.level); }
  batchSize() { const b = LV[this.lk].batch; return b ? b[this.level] : 4; }
  // có người (người chơi hoặc nhân viên) đứng ở ô của máy
  manned() { return this.zone.contains(P.pos) || this.S.staff.some(s => s.atZone === this.zone); }
  update(dt) {
    if (this.broken) {   // sự kiện "máy hỏng": ngừng sản xuất tới khi người chơi sửa
      this.m.bar.set(1); this.m.bar.fill.material.color.set('#ff3b30'); this.fullTag.show(false);
      this.group.rotation.z = Math.sin(time * 38) * .012; if (this.m.tick) this.m.tick(time + this.def.x, true); return;
    }
    const cap = this.out.cap, full = this.out.n + this.out.incoming >= cap;
    if (this.attend) {   // nạp mẻ
      if (this.batch < this.batchSize() && this.manned()) { this.loadT += dt; if (this.loadT >= .5) { this.batch = this.batchSize(); this.loadT = 0; pulse(this.m.g, .06, .2); if (P.pos.distanceToSquared(this.group.position) < 40) Sfx.play('drop', .8); } }
      else this.loadT = 0;
    }
    const starved = this.attend && this.batch <= 0;
    if (this.needTag) this.needTag.show(starved && !full);
    if (!full && !starved) {
      this.p += dt / LV[this.lk].iv[this.level] * (P.boost.turbo > 0 ? 2 : 1);
      if (this.p >= 1) {
        this.p = 0; if (this.attend) this.batch--; const it = getItem(this.item); scene.add(it); this.w(0, .45, it.position).setY(1.05);
        launch(it, this.out, { dur: .3, arc: .35, spin: 0 });
        if (P.pos.distanceToSquared(this.group.position) < 40) Sfx.play('pop', .7);
      }
    }
    this.m.bar.set(full ? 1 : starved ? this.loadT / .5 : this.p); this.m.bar.fill.material.color.set(full ? '#ff9f1a' : starved ? '#4c9bff' : '#4cd964');
    this.fullTag.show(full);
    if (this.m.tick) this.m.tick(time + this.def.x, full);   // hiệu ứng riêng của model (vd: lửa trong lò)
  }
}
export class Converter extends Ent {
  constructor(S, d) {
    super(S, d); const st = stationOf(d); this.input = d.input || st.input; this.output = d.output || st.output;
    this.m = makeStationModel(st, d); this.group.add(this.m.g); this.addObstacle(0, 0, 2.2, 1.0);
    this.inp = new Stack(this.group, { type: this.input, pos: V(-.72, .9, .1), cap: st.inCap || 8, grid: gridFor(this.input) });
    this.out = new Stack(this.group, { type: this.output, pos: V(.72, .9, .1), cap: () => LV[this.lk].cap[this.level], grid: gridFor(this.output) });
    this.inZone = this.addZone('drop', -1.65, 0, 1.0, 1.4, { deco: 'drop' }); this.inZone.sinkFor = t => t === this.input ? this.inp : null;
    this.outZone = this.addZone('pick', 1.65, 0, 1.0, 1.4, { deco: 'pick' }); this.outZone.src = this.out;
    S.sinks.push({ stack: this.inp, zone: this.inZone, ent: this, type: this.input });
    S.sources.push({ stack: this.out, zone: this.outZone, ent: this, type: this.output });
    this.proc = false; this.p = 0; this.applyLevel();
    this.fullTag = new Label('<div class="tag">ĐẦY</div>', 'c', o => this.w(0, 0, o).setY(2.2), S); this.fullTag.show(false);
    initAttend(this, st);
  }
  applyLevel() { this.m.setLevel(this.level); }
  hasWork() { return (this.inp.n > 0 || this.proc) && this.out.n + this.out.incoming < this.out.cap; }
  update(dt) {
    const iv = LV[this.lk].iv[this.level] / (P.boost.turbo > 0 ? 2 : 1), pb = this.m.proc;
    if (!attended(this)) { this.m.bar.set(this.proc ? this.p : 0); this.fullTag.show(this.out.n >= this.out.cap); if (this.m.tick) this.m.tick(time, false); return; }
    if (!this.proc) {
      if (this.inp.n > 0 && this.out.n + this.out.incoming < this.out.cap) {
        const m = this.inp.pop(); launch(m, { pos: o => this.w(0, .12, o).setY(.92) }, { dur: .18, arc: .25, done: releaseItem });
        this.proc = true; this.p = 0;
      }
    } else {
      this.p += dt / iv; pb.visible = this.p > .15;
      const k = clamp((this.p - .15) / .7, 0, 1); pb.scale.set(1, Math.max(.05, easeOutBack(k)), 1); pb.rotation.y = (1 - k) * 1.2;
      if (this.p >= 1) {
        this.proc = false; pb.visible = false; const b = getItem(this.output); scene.add(b); this.w(0, .12, b.position).setY(.92);
        launch(b, this.out, { dur: .22, arc: .4 });
        if (P.pos.distanceToSquared(this.group.position) < 40) Sfx.play('pop', 1.2);
      }
    }
    this.m.bar.set(this.proc ? this.p : 0);
    this.fullTag.show(this.out.n >= this.out.cap);
    if (this.m.tick) this.m.tick(time, this.proc);   // hiệu ứng riêng của model (vd: lưỡi cưa quay khi đang chạy)
  }
}
/* Máy chế biến / bàn lắp ráp có station.attend: chỉ chạy khi có người đứng ở Ô LÀM VIỆC (màu xanh, phía trước máy).
   Nhân viên tự tới đứng máy khi máy có việc (store.findTask). */
function initAttend(e, st) {
  e.attend = !!st.attend; e.op = null;
  if (!e.attend) return;
  e.workZone = e.addZone('work', 0, st.workZ ?? 1.1, 1.0, .8, { deco: 'work' });
  e.needTag = new Label('<div class="tag need">🙋 CẦN NGƯỜI ĐỨNG MÁY</div>', 'c', o => e.w(0, 0, o).setY(2.6), e.S); e.needTag.show(false);
}
function attended(e) {
  if (!e.attend) return true;
  const ok = e.workZone.contains(P.pos) || (e.op && e.op.state === 'operate' && e.op.task && e.op.task.ent === e);
  e.needTag.show(!ok && e.hasWork());
  return ok;
}
// Lắp ráp: nhận NHIỀU loại nguyên liệu theo công thức (recipe: { ván: 2, chân: 1 }) -> 1 sản phẩm
export class Assembler extends Ent {
  constructor(S, d) {
    super(S, d); const st = stationOf(d); this.recipe = d.recipe || st.recipe; this.output = d.output || st.output;
    const types = Object.keys(this.recipe);
    this.m = makeStationModel(st, d, { inputs: types }); this.group.add(this.m.g);
    const W = this.m.W || 2.4; this.addObstacle(0, 0, W, 1.0);
    this.ins = {};
    types.forEach((t, i) => {
      const sp = this.m.slots[i];
      this.ins[t] = new Stack(this.group, { type: t, pos: V(sp.x, .9, sp.z), cap: Math.max(st.inCap || 4, this.recipe[t] * 3), grid: gridFor(t) });
    });
    this.out = new Stack(this.group, { type: this.output, pos: V(this.m.outX, .9, .1), cap: () => LV[this.lk].cap[this.level], grid: gridFor(this.output) });
    this.inZone = this.addZone('drop', -(W / 2 + .5), 0, 1.0, 1.4, { deco: 'drop' }); this.inZone.sinkFor = t => this.ins[t] || null;
    this.outZone = this.addZone('pick', W / 2 + .5, 0, 1.0, 1.4, { deco: 'pick' }); this.outZone.src = this.out;
    for (const t of types) S.sinks.push({ stack: this.ins[t], zone: this.inZone, ent: this, type: t });
    S.sources.push({ stack: this.out, zone: this.outZone, ent: this, type: this.output });
    this.proc = false; this.p = 0; this.applyLevel();
    this.fullTag = new Label('<div class="tag">ĐẦY</div>', 'c', o => this.w(this.m.outX, 0, o).setY(2.2), S); this.fullTag.show(false);
    // công thức nổi phía trên bàn: món nào còn thiếu thì mờ đi
    this.recLbl = new Label('', 'c', o => this.w(0, 0, o).setY(2.35), S);
    initAttend(this, st);
  }
  hasWork() { return (this.ready() || this.proc) && this.out.n + this.out.incoming < this.out.cap; }
  applyLevel() { this.m.setLevel(this.level); }
  ready() { for (const t in this.recipe) if (this.ins[t].n < this.recipe[t]) return false; return true; }
  update(dt) {
    const iv = LV[this.lk].iv[this.level] / (P.boost.turbo > 0 ? 2 : 1), pb = this.m.proc;
    if (!attended(this)) { this.m.bar.set(this.proc ? this.p : 0); this.fullTag.show(this.out.n >= this.out.cap); return; }
    if (!this.proc) {
      if (this.ready() && this.out.n + this.out.incoming < this.out.cap) {
        for (const t in this.recipe) for (let i = 0; i < this.recipe[t]; i++) {
          const m = this.ins[t].pop(); launch(m, { pos: o => this.w(this.m.procX, .12, o).setY(.92) }, { dur: .2 + i * .05, arc: .3, done: releaseItem });
        }
        this.proc = true; this.p = 0;
      }
    } else {
      this.p += dt / iv; pb.visible = this.p > .15;
      const k = clamp((this.p - .15) / .7, 0, 1); pb.scale.set(1, Math.max(.05, easeOutBack(k)), 1); pb.rotation.y = (1 - k) * 1.2;
      if (this.m.tick) this.m.tick(time, true);
      if (this.p >= 1) {
        this.proc = false; pb.visible = false; const b = getItem(this.output); scene.add(b); this.w(this.m.procX, .12, b.position).setY(.92);
        launch(b, this.out, { dur: .22, arc: .4 });
        if (P.pos.distanceToSquared(this.group.position) < 40) Sfx.play('pop', 1.2);
      }
    }
    this.m.bar.set(this.proc ? this.p : 0);
    this.fullTag.show(this.out.n >= this.out.cap);
    const near = P.pos.distanceToSquared(this.group.position) < 42;
    this.recLbl.show(near);
    if (near) {
      let s = '';
      for (const t in this.recipe) { const have = Math.min(this.ins[t].n, this.recipe[t]), ok = have >= this.recipe[t]; s += `<span class="it ${ok ? 'ok' : ''}">${ITEM[t].icon}<b>${have}/${this.recipe[t]}</b></span>`; }
      this.recLbl.set(`<div class="bub rec">${s}<span class="arr">➜</span><span class="it">${ITEM[this.output].icon}</span></div>`);
    }
  }
}

export class Consumer extends Ent {
  constructor(S, d) {
    super(S, d); const st = stationOf(d); this.kind = d.client || st.client || 'walker';
    this.stocks = {}; this.queue = []; this.browsing = [];
    this.build(st);
    this.cashZone.cons = this; this.cashier = null;
    this.cashLbl = new Label('<div class="tag cash">💁 Đứng đây để tính tiền</div>', 'c', o => o.set(this.cashZone.x, .9, this.cashZone.z), S); this.cashLbl.show(false);
    this.money = new MoneyPile(S, d.money[0], d.money[1]);
    this.spawnT = 1.2; this.serveT = 0; S.consumers.push(this);
    this.applyLevel();
    if (S.st.cashiers[d.id]) this.addCashier(false);
  }
  // model + ô đặt hàng + chỗ chứa hàng của quầy (Showroom ghi đè)
  build(st) {
    const S = this.S, d = this.def, isCounter = st.model !== 'booth';
    this.m = isCounter ? buildCounter(d.acc.length, !!d.vip, S.def.trim) : buildBooth(d.sign || st.sign, S.def.trim, d.acc.length);
    this.group.add(this.m.g);
    if (isCounter) {
      this.addObstacle(0, 0, 3.6, .9); this.dropZone = this.addZone('drop', -.55, -1.15, 2.1, .9, { deco: 'drop' });
      this.cashZone = this.addZone('cashier', 1.3, -1.15, 1.1, .9, { deco: 'cash' });
    } else {
      this.addObstacle(0, 0, 1.4, 1.0); this.dropZone = this.addZone('drop', 0, -1.15, 1.6, .9, { deco: 'drop' });
      this.cashZone = this.addZone('cashier', d.cashX ?? 1.3, -.95, 1.0, 1.0, { deco: 'cash' });
    }
    d.acc.forEach((t, i) => {
      const sp = this.m.slots[i];
      this.stocks[t] = new Stack(this.group, { type: t, pos: V(sp.x, sp.y, sp.z), cap: () => LV[this.lk].cap[this.level], grid: gridFor(t, sp.cols) });
      S.sinks.push({ stack: this.stocks[t], zone: this.dropZone, ent: this, type: t });
    });
    this.dropZone.sinkFor = t => this.stocks[t] || null;
  }
  newClient(types) { return this.kind === 'walker' ? new Customer(this.S, this, types) : new Vehicle(this.S, this, types, this.kind); }
  addCashier(anim) { this.cashier = new Cashier(this.S, this, anim); this.S.workers.push(this.cashier); this.cashZone.decoM.visible = false; }
  manned() { return (this.cashier && this.cashier.atPost) || this.cashZone.contains(P.pos); }
  applyLevel() { this.m.setLevel(this.level); }
  tables() { return (this.def.tables || []).map(id => this.S.ents[id]).filter(Boolean); }
  maxQ() { return this.kind === 'walker' ? 6 : this.kind === 'car' ? 4 : 5; }
  crowd() { return this.queue.length + this.browsing.length; }
  availTypes() { return this.def.acc.filter(t => this.S.hasSource(t)); }
  // mọi món quầy này bán (sự kiện dùng để chọn món); quầy của bục nội thất ghi đè
  soldTypes() { return this.def.acc; }
  faceAngle() { return this.rot + PI; }
  queuePos(i, out) {
    if (this.kind === 'walker') return this.w(0, 1.25 + i * .95, out);
    const L = this.def.lane; return out.set(L.x, 0, L.stop + i * (this.kind === 'car' ? 3.4 : 2.3));
  }
  canSpawn() {
    if (this.kind === 'walker') return true;
    const last = this.queue[this.queue.length - 1]; return !last || last.z < 21 - last.spacing;
  }
  // đơn hàng: món chính = acc[0]; khách VIP / orderAll mua đủ mọi món; xe máy mua sỉ món đầu tiên
  makeOrder(types) {
    const p = this.S.progress(), need = {}, main = this.soldTypes()[0], all = this.def.vip || this.def.orderAll || stationOf(this.def).orderAll;
    if (all) { for (const t of types) need[t] = t === main ? randi(1, 2) : 1; }
    else if (this.kind === 'bike') { need[types[0]] = randi(2, 3 + Math.floor(p * 3)); }
    else if (types.length === 1) need[types[0]] = randi(1, 2 + Math.floor(p * 2.6));
    else {
      // tổng số món như cũ, nhưng chia theo NĂNG SUẤT từng món: tiệm làm nhiều pizza mà ít nước thì khách gọi nhiều pizza hơn
      let n = 0;
      if (this.kind === 'car') { n = randi(1, 2 + Math.floor(p * 2)); for (let i = 1; i < types.length; i++) n += randi(1, 2); }
      else { for (let i = 0; i < types.length; i++) if (Math.random() < .7) n += randi(1, 2); }
      const sp = this.S.special, tr = this.S.trend, w = types.map(t => (this.S.typeSupply(t) + .02) * (sp && sp.type === t ? BAL.special.weight : 1) * (tr && tr.room && ITEM[t] && ITEM[t].room === tr.room ? 1.8 : 1)), W = w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < n; i++) { let r = Math.random() * W, k = 0; while (r > w[k] && k < w.length - 1) r -= w[k++]; need[types[k]] = (need[types[k]] || 0) + 1; }
    }
    if (!Object.keys(need).length) need[types[0]] = 1;
    if (this.bulk > 1) for (const t in need) need[t] = Math.max(1, Math.round(need[t] * this.bulk));   // quầy ứ hàng -> khách mua sỉ
    return need;
  }
  nextNeed(c) { for (const t in c.need) if (c.need[t] > 0 && this.stocks[t] && this.stocks[t].n > 0) return t; return null; }
  // Khoảng cách giữa 2 khách: lấy nhịp nhanh hơn giữa
  //  - nhịp gốc (BAL.spawn × cấp quầy × sao danh tiếng)
  //  - nhịp theo CUNG: số món quầy này có thể bán mỗi giây (từ năng suất cả chuỗi sản xuất) ÷ số món trung bình một khách mua
  // → nâng cấp lò / thêm máy / thêm bàn thì khách đông lên tương ứng, hàng không bị ế.
  spawnInterval() {
    const D = BAL.demand, base = (BAL.spawn[this.kind] || 5) * LV[this.lk].spawn[this.level] * (1 - BAL.rep.spawnStep * this.S.star());
    const rate = this.S.supplyFor(this); if (!(rate > 0)) return base;
    const seats = this.tables().reduce((n, t) => n + t.seats.length, 0);
    const byDemand = this.avgOrder() / (rate * D.util * (1 + D.perSeat * seats));
    return Math.max(D.min[this.kind] ?? 1.2, Math.min(base, byDemand));
  }
  // số món trung bình một khách mua (lấy mẫu makeOrder – đúng cả khi theme tự viết cách gọi món)
  avgOrder() {
    const types = this.availTypes(), key = types.join() + '|' + Math.round(this.S.progress() * 10);
    if (this._ao && this._ao.key === key) return this._ao.v;
    const b = this.bulk; this.bulk = 1; let n = 0; for (let i = 0; i < 40; i++) for (const v of Object.values(this.makeOrder(types))) n += v; this.bulk = b;
    this._ao = { key, v: Math.max(1, n / 40) }; return this._ao.v;
  }
  spawnTick(dt) {
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = this.spawnInterval() * rand(.8, 1.25) * this.S.spawnMul;
      const types = this.availTypes();
      // hàng chờ đã kín mà quầy vẫn ứ hàng: khách tới sau mua nhiều hơn (mua sỉ) để quầy tiêu thụ kịp năng suất
      const full = this.crowd() >= this.maxQ(), stocked = types.some(t => this.stocks[t].n >= this.stocks[t].cap * .6);
      this.bulk = full && stocked ? Math.min(BAL.demand.bulkMax, (this.bulk || 1) + .2) : Math.max(1, (this.bulk || 1) - .1);
      if (types.length && !full && this.canSpawn()) this.S.spawnClient(this, types);
    }
  }
  update(dt) {
    this.spawnTick(dt);
    const c = this.queue[0], ready = c && c.ready(), manned = this.manned();
    this.cashLbl.show(!!ready && !manned && !this.cashier);
    if (this.cashier) this.cashier.busy = !!ready;
    if (ready && manned) {
      this.serveT -= dt;
      if (this.serveT <= 0) {
        const t = this.nextNeed(c);
        if (t) { const m = this.stocks[t].pop(); c.receive(m, t); this.serveT = LV[this.lk].serve[this.level]; if (P.pos.distanceToSquared(this.group.position) < 60) Sfx.play('serve'); }
        // món khách gọi đang hết hàng: chờ một lúc rồi trả tiền phần đã nhận, không chặn cả hàng phía sau
        else if (c.pending === 0 && Object.values(c.need).some(v => v > 0) && (c.stall = (c.stall || 0) + dt) > BAL.demand.stall && Object.keys(c.order).some(k => c.order[k] > c.need[k])) {
          for (const k in c.need) { c.order[k] -= Math.max(0, c.need[k]); c.need[k] = 0; if (c.order[k] <= 0) delete c.order[k]; }
          floatText('😕', c.payPos(V()).setY(2.3), 'e');
        }
      }
      if (!c.paid && c.pending === 0 && Object.values(c.need).every(v => v <= 0)) {
        c.paid = true; this.pay(c); this.queue.shift(); c.onPaid();
      }
    } else this.serveT = Math.min(this.serveT, .15);
  }
  pay(c) {
    let items = 0, value = 0;
    for (const t in c.order) { items += c.order[t]; value += c.order[t] * this.S.priceOf(t); }   // món đặc biệt bán giá cao hơn
    value = Math.max(1, Math.round(value * this.S.mult * profitMul(this.S.st.upg.profit) * (this.def.mult || 1) * (c.dine && c.seat ? 1.5 : 1) * (P.boost.profit > 0 ? 2 : 1) * repMul(this.S.star()) * this.S.titleMul() * (c.critic ? 3 : 1)));
    const n = clamp(Math.ceil(value / (6 * this.S.mult)), 1, 6), each = Math.floor(value / n);
    const from = c.payPos(V());
    for (let i = 0; i < n; i++) this.money.add(i === n - 1 ? value - each * (n - 1) : each, from, i * .06);
    this.S.st.sold += items; emit('sell', { n: items, order: c.order }); emit('earn', { n: value });
    if (P.pos.distanceToSquared(this.group.position) < 80) Sfx.play('pay');
    // khách hài lòng (phục vụ nhanh) -> tăng danh tiếng cửa hàng
    const happy = c.wait < BAL.rep.happyWait, ok = c.wait < BAL.rep.okWait, e = happy ? '😍' : ok ? '🙂' : '😤';
    floatText(e, from.clone().setY(2.3), 'e');
    const xp = (happy ? BAL.rep.happy : ok ? BAL.rep.ok : 0) * (this.def.vip ? 2 : 1);
    if (xp && addRep(xp)) floatText(`+${xp}⭐`, from.clone().setY(1.7), 'y');
    if (happy) emit('happy', { n: 1 });
    if (c.critic) onClientPaid(c);
  }
}
/* ---------------------------------------------------------------------
   PHÒNG TRƯNG BÀY: hàng bày trên các bục (displays), khách đi xem từng bục,
   tự lấy món mình thích rồi mang ra quầy thu ngân tính tiền.
   entity: { k: 'showroom', acc: [t1, t2], displays: [[x, z, 'back'|'front'|'left'|'right'], ...] }
   (hướng = phía đặt ô bỏ hàng của người chơi; khách đứng xem ở các phía còn lại)
   --------------------------------------------------------------------- */
const DIR = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };
export class Display {
  constructor(cons, t, spec) {
    const S = cons.S, [x, z, dir = 'back'] = spec; this.cons = cons; this.t = t; this.x = x; this.z = z;
    this.m = buildPodium(S.def.trim, ITEM[t].name); this.m.g.position.set(x, 0, z); S.group.add(this.m.g);
    this.stack = new Stack(this.m.g, { type: t, pos: V(0, this.m.top, 0), cap: () => LV[cons.lk].cap[cons.level], grid: gridFor(t) });
    S.obstacles.push({ x0: x - .72, x1: x + .72, z0: z - .72, z1: z + .72 });
    const [dx, dz] = DIR[dir] || DIR.back;
    this.zone = new Zone(S, 'drop', x + dx * 1.25, z + dz * 1.25, dx ? 1.0 : 1.6, dx ? 1.6 : 1.0, { deco: 'drop', owner: cons });
    this.zone.sinkFor = tt => tt === t ? this.stack : null;
    S.sinks.push({ stack: this.stack, zone: this.zone, ent: cons, type: t });
    this.views = Object.entries(DIR).filter(([k]) => k !== dir).map(([, [a, b]]) => [a, b]);   // các phía khách đứng xem
    this.empty = new Label('<div class="tag">HẾT HÀNG</div>', 'c', o => o.set(x, 1.6, z), S); this.empty.show(false);
  }
  viewPoint() {
    const S = this.cons.S;
    for (let i = 0; i < 12; i++) {
      const [a, b] = pick(this.views), j = rand(-.4, .4), px = this.x + a * 1.2 + b * j, pz = this.z + b * 1.2 + a * j;
      if (S.nav.okW(px, pz)) return { x: px, z: pz };
    }
    return { x: this.x, z: this.z + 1.2 };
  }
  update() { this.empty.show(this.stack.n === 0 && this.cons.S.hasSource(this.t) && this.cons.browsing.some(c => c.want === this.t)); }
}
export class Showroom extends Consumer {
  build() {
    const S = this.S, d = this.def;
    this.m = buildCounter(1, false, S.def.trim); this.group.add(this.m.g);
    this.addObstacle(0, 0, 3.6, .9);
    this.cashZone = this.addZone('cashier', 1.3, -1.15, 1.1, .9, { deco: 'cash' });
    this.displays = {};
    d.acc.forEach((t, i) => { const ds = new Display(this, t, d.displays[i]); this.displays[t] = ds; this.stocks[t] = ds.stack; });
  }
  newClient(types) { return new Shopper(this.S, this, types); }
  // khách chỉ vào xem khi trên bục đang có hàng (đồ nội thất làm lâu – không để khách đứng chờ bục trống)
  availTypes() { return this.def.acc.filter(t => this.S.hasSource(t) && this.displays[t].stack.n > 0); }
  applyLevel() { this.m.setLevel(this.level); for (const t in this.displays) this.displays[t].m.setLevel(this.level); }
  update(dt) {
    this.spawnTick(dt);
    for (const t in this.displays) this.displays[t].update();
    const c = this.queue[0], ready = c && c.ready(), manned = this.manned();
    this.cashLbl.show(!!ready && !manned && !this.cashier);
    if (this.cashier) this.cashier.busy = !!ready;
    if (ready && manned) {
      // quét từng món khách mang tới rồi tính tiền
      this.serveT -= dt;
      if (this.serveT <= 0) {
        if (c.scanned < c.stack.n) {
          const m = c.stack.items[c.scanned++]; pulse(m, .35, .2); this.serveT = LV[this.lk].serve[this.level] * 1.5;
          if (P.pos.distanceToSquared(this.group.position) < 60) Sfx.play('serve');
        } else if (!c.paid && c.pending === 0) { c.paid = true; this.pay(c); this.queue.shift(); c.onPaid(); }
      }
    } else this.serveT = Math.min(this.serveT, .15);
  }
}

export class MoneyPile {
  constructor(S, x, z) {
    this.S = S; this.g = new THREE.Group(); this.g.position.set(x, .02, z); S.group.add(this.g);
    this.stack = new Stack(this.g, { type: 'bill', cap: 1e9, grid: { cols: 2, rows: 3, gx: .46, gz: .26 } });
    this.zone = new Zone(S, 'money', x, z, 1.9, 1.9, { pile: this }); this.total = 0; S.piles.push(this);
    this.label = new Label('', 'c', o => o.set(x, .55 + Math.ceil(this.stack.n / 6) * .042, z), S); this.label.show(false);
  }
  add(value, from, delay = 0) {
    this.total += value; const b = getItem('bill'); scene.add(b); b.position.copy(from);
    if (this.stack.n + this.stack.incoming >= 72) {
      const tgt = this.stack.items[this.stack.items.length - 1 - randi(0, 5)];
      if (tgt) { tgt.userData.value += value; launch(b, { pos: o => tgt.getWorldPosition(o) }, { dur: .38, arc: 1.1, delay, done: releaseItem }); return; }
    }
    b.userData.value = value; launch(b, this.stack, { dur: .4, arc: 1.2, delay });
  }
  update() {
    const show = this.stack.n > 0 && this.total > 0; this.label.show(show);
    if (show) this.label.set(`<div class="mtag"><span class="coin s">$</span>${fmt(this.total)}</div>`);
  }
}
export class Table extends Ent {
  constructor(S, d) {
    super(S, d); this.tier = S.tableTier ? S.tableTier() : 0; this.m = buildTable(!!d.vip, this.tier); this.group.add(this.m.g); this.addObstacle(0, 0, .95, .95);
    this.trash = new Stack(this.group, { type: 'trash', pos: V(0, .78, 0), cap: 99 });
    const c = this.w(0, 0);
    this.seats = [-1, 1].map(s => { const p = this.w(.95 * s, 0); return { x: p.x, z: p.z, face: Math.atan2(c.x - p.x, c.z - p.z), food: new Stack(this.group, { pos: V(.3 * s, .78, 0), cap: 9 }), by: null }; });
    this.zone = this.addZone('table', 0, 0, 2.8, 2.1); this.zone.table = this; this.reserved = false; S.tables.push(this);
    this.tag = new Label('<div class="emo">🧽</div>', '', o => o.set(d.x, 1.75 + this.trash.height(), d.z), S); this.tag.show(false);
  }
  addTrash(n) { for (let i = 0; i < n; i++) { const m = getItem('trash'); this.trash.place(m); } }
  setTier(t) { if (t === this.tier || this.def.vip) return; this.tier = t; this.group.remove(this.m.g); this.m = buildTable(false, t); this.group.add(this.m.g); pulse(this.group, .15, .3); }
  update() { this.tag.show(this.trash.n > 0); if (this.trash.n === 0) this.reserved = false; }
}
export class TrashCan extends Ent {
  constructor(S, d) { super(S, d); this.m = buildTrashCan(); this.group.add(this.m.g); this.addObstacle(0, 0, .8, .8); this.zone = this.addZone('trash', 0, 0, 1.8, 1.8, { deco: 'drop' }); S.trashCans.push(this); if (!S.trashCan) S.trashCan = this; }
  dump(m) {
    launch(m, { pos: o => o.set(this.def.x, 1.0, this.def.z) }, { dur: .24, arc: .7, done: mm => { releaseItem(mm); this.bounce(); } });
  }
  bounce() { if (this.b) return; this.b = true; tween(.28, k => { this.m.lid.rotation.x = -Math.sin(k * PI) * .9; }, () => { this.b = false; }); Sfx.play('trash'); }
}
/* ---------------------------------------------------------------------
   BẢNG ĐƠN ĐẶT TIỆC: định kỳ có đơn lớn (nhiều món, có hạn giờ). Người chơi / nhân viên
   xếp hàng lên pallet; đủ đơn thì được trả ×bonus giá bán, hết hạn chỉ nhận 60% phần đã giao.
   entity: { k: 'orderboard', acc: [món nhận], money: [x, z] }
   --------------------------------------------------------------------- */
export class OrderBoard extends Ent {
  constructor(S, d) {
    super(S, d); this.isOrderBoard = true;
    this.m = buildOrderBoard(S.def.trim, d.acc.length, stationOf(d).orderWord ? stationOf(d).orderWord.toUpperCase() : undefined); this.group.add(this.m.g); this.addObstacle(0, .05, 2.2, 1.3);
    this.stocks = {}; this.order = null; this.wait = 25;
    d.acc.forEach((t, i) => { const sp = this.m.slots[i]; this.stocks[t] = new Stack(this.group, { type: t, pos: V(sp.x, .24, sp.z), cap: () => (this.order && this.order.need[t]) || 0, grid: gridFor(t) }); });
    this.zone = this.addZone('drop', 0, 1.35, 2.0, 1.0, { deco: 'drop' }); this.zone.sinkFor = t => this.stocks[t] && this.stocks[t].free() > 0 ? this.stocks[t] : null;
    for (const t of d.acc) S.sinks.push({ stack: this.stocks[t], zone: this.zone, ent: this, type: t });
    this.money = new MoneyPile(S, d.money[0], d.money[1]);
    this.lbl = new Label('', 'c', o => this.w(0, -.4, o).setY(2.95), S);
    this.applyLevel();
  }
  // tên loại đơn (station.orderWord) – vd "Đơn đặt tiệc", "Đơn dự án"
  word() { return stationOf(this.def).orderWord || 'Đơn đặt tiệc'; }
  applyLevel() { this.m.setLevel(this.level); }
  newOrder() {
    const S = this.S, types = this.def.acc.filter(t => S.hasSource(t)); if (!types.length) { this.wait = 10; return; }
    const L = LV[this.lk], dur = L.dur[this.level], { eff } = S.supplyRates(); let rate = 0;
    const w = types.map(t => { const r = eff(t); rate += r; return r + .02; }), W = w.reduce((a, b) => a + b, 0);
    // cỡ đơn theo năng suất hiện tại (~20% số món cả tiệm làm ra trong thời hạn), nhưng không quá sức bưng hàng của 1 cấp bảng (L.max)
    const total = clamp(Math.round(rate * dur * .2 * L.size[this.level]), 6, L.max[this.level]), need = {};
    for (let i = 0; i < total; i++) { let r = Math.random() * W, k = 0; while (r > w[k] && k < w.length - 1) r -= w[k++]; need[types[k]] = (need[types[k]] || 0) + 1; }
    this.order = { need, t: dur }; pulse(this.group, .08, .3); Sfx.play('quest');
    toast(`📋 ${this.word()} mới: ${Object.entries(need).map(([t, n]) => n + ITEM[t].icon).join(' ')} – giao trong ${dur}s`);
  }
  complete() { for (const t in this.order.need) if (this.stocks[t].n < this.order.need[t] || this.stocks[t].incoming) return false; return true; }
  finishOrder(ok) {
    const S = this.S, L = LV[this.lk]; let items = 0, value = 0;
    for (const t in this.order.need) { const k = Math.min(this.stocks[t].n, this.order.need[t]); items += k; value += k * S.priceOf(t); }
    value = Math.round(value * (ok ? L.bonus[this.level] : .6) * S.mult * profitMul(S.st.upg.profit) * repMul(S.star()) * S.titleMul() * (P.boost.profit > 0 ? 2 : 1));
    for (const t in this.stocks) { const st = this.stocks[t]; let i = 0; while (st.n) { const m = st.pop(); launch(m, { pos: o => this.w(0, -3, o).setY(4) }, { dur: .6, arc: 1.5, delay: i++ * .03, done: releaseItem }); } }
    if (value > 0) { const n = clamp(Math.ceil(value / (8 * S.mult)), 1, 10), each = Math.floor(value / n), from = this.w(0, .5, V()).setY(1.2); for (let i = 0; i < n; i++) this.money.add(i === n - 1 ? value - each * (n - 1) : each, from, i * .06); }
    if (items) { S.st.sold += items; emit('sell', { n: items }); emit('earn', { n: value }); }
    if (ok) {
      S.st.orders = (S.st.orders || 0) + 1; emit('order', { n: 1 }); confetti(this.def.x, 2, this.def.z, 50); Sfx.play('pay');
      if (addRep(BAL.rep.order)) floatText(`+${BAL.rep.order}⭐`, this.w(0, 0, V()).setY(2.4), 'y');
      toast(`📋 Giao trọn ${this.word().toLowerCase()}! +$${fmt(value)}`);
    } else toast(value > 0 ? `⌛ ${this.word()} hết hạn – chỉ nhận $${fmt(value)} cho phần đã giao` : `⌛ ${this.word()} hết hạn`);
    this.order = null; this.wait = L.every[this.level];
  }
  update(dt) {
    const o = this.order;
    if (!o) { this.wait -= dt; if (this.wait <= 0) this.newOrder(); else this.lbl.set(`<div class="tag ord">📋 Đơn mới sau ${Math.ceil(this.wait)}s</div>`); return; }
    o.t -= dt;
    if (this.complete()) return this.finishOrder(true);
    if (o.t <= 0) return this.finishOrder(false);
    let s = ''; for (const t in o.need) { const have = Math.min(this.stocks[t].n, o.need[t]); s += `<span class="it ${have >= o.need[t] ? 'ok' : ''}">${ITEM[t].icon}<b>${have}/${o.need[t]}</b></span>`; }
    this.lbl.set(`<div class="bub ord">${s}<span class="tm ${o.t < 20 ? 'hurry' : ''}">⏱${Math.ceil(o.t)}s</span></div>`);
  }
}
export class Pad extends Ent {
  constructor(S, d) {
    super(S, d); this.kind = d.k; const col = d.k === 'padP' ? '#ffb400' : '#4c9bff';
    // phòng ban: entity có room: { w, d } -> tường + cửa (phía +z cục bộ) + đồ đạc; đi vào trong phòng là mở menu
    this.room = d.room || null; const R = this.room ? Math.min(this.room.w, this.room.d) - .7 : 2.1;
    if (this.room) { const m = buildRoom(d.k, this.room.w, this.room.d, S.def.trim, (d.name || stationOf(d).name || '').toUpperCase(), this.rot); this.group.add(m.g); for (const [x, z, w, dd] of m.walls) this.addObstacle(x, z, w, dd); }
    const ring = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: T.ring, color: col, transparent: true, depthWrite: false })); ring.rotation.x = -PI / 2; ring.scale.setScalar(R); at(ring, 0, .04, 0); this.group.add(ring); this.ring = ring;
    const disc = mesh(new THREE.CircleGeometry(R * .4, 32), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: .35 }), false); disc.rotation.x = -PI / 2; at(disc, 0, .035, 0); this.group.add(disc);
    this.icon = new THREE.Group(); at(this.icon, 0, 1.25, 0); this.group.add(this.icon);
    if (d.k === 'padP') {
      const a = new THREE.Group(); a.add(at(cyl(.12, .12, .5, '#ffcf3f', 12, { m: .5, r: .3 }), 0, -.1, 0)); a.add(at(mesh(new THREE.ConeGeometry(.3, .4, 16), mat('#ffcf3f', { m: .5, r: .3 })), 0, .35, 0)); this.icon.add(a);
    } else {
      const h = buildHuman(); dress(h, { skin: '#f3c7a5', shirt: '#2d8cf0', pants: '#2c3e50', hat: 'cap', hatColor: '#1e5fb4', apron: true }); h.root.scale.setScalar(.55); at(h.root, 0, -.6, 0); this.icon.add(h.root); this.mini = h;
    }
    this.zone = this.room ? this.addZone('pad', 0, 0, this.room.w - .45, this.room.d - .45, { pad: this }) : this.addZone('pad', 0, 0, 1.9, 1.9, { pad: this });
    if (this.room) return;
    // chữ vẽ thẳng trên sàn, phía trước ô
    const txt = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: textTex(d.k === 'padP' ? 'NÂNG CẤP' : 'NHÂN SỰ', 256, 72, 'rgba(0,0,0,.5)', '#ffffff', 40), transparent: true, depthWrite: false }));
    txt.rotation.x = -PI / 2; txt.scale.set(1.6, .45, 1); at(txt, 0, .045, 1.3); this.group.add(txt);
  }
  update(dt) {
    this.icon.rotation.y += dt * 1.5; this.icon.position.y = 1.25 + Math.sin(time * 2.5) * .1;
    this.ring.material.opacity = .6 + Math.sin(time * 3) * .3;
    if (this.mini) animHuman(this.mini, dt, .6, false);
  }
}


// Khu mở rộng: khi entity này được "mở khóa" thì rào công trường biến mất (xem areas.js)
export class AreaEnt extends Ent {
  constructor(S, d) { super(S, d); S.openArea(d, !S.booting); }
}

// role (khai báo trong STATIONS) -> lớp hành vi
export const ROLE_CLASS = { producer: Producer, converter: Converter, assembler: Assembler, consumer: Consumer, orders: OrderBoard, table: Table, trash: TrashCan, pad: Pad, area: AreaEnt };
// một số model quầy có lớp hành vi riêng
export const MODEL_CLASS = { showroom: Showroom };
