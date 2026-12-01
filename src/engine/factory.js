import { THREE } from './three.js';
import { at, box, cyl, mat, mesh, PI, PLANE, rbox, scene, Sfx, sph, textTex, time, V } from './core.js';
import { ITEM, LV, stationOf } from './data.js';
import { Label } from './labels.js';
import { P } from './player.js';
import { confetti, getItem, launch, popIn, pulse, releaseItem, Stack, tween } from './stack.js';
import { Ent, gridFor, MODEL_CLASS, ROLE_CLASS, Showroom } from './entities.js';
import { buildCounter, progressBar, tiers } from './models.js';
/* =====================================================================
   NHÀ MÁY (dùng cho theme sản xuất kiểu xưởng nội thất)
   - Receiver   (role 'receiver'): BẾN NHẬP HÀNG – xe tải chở nguyên liệu thô từ ngoài vào, dỡ lên pallet.
                 Người chơi / nhân viên bê từ pallet tới máy.
   - BigMachine (role 'machine') : MÁY LỚN nhiều dây chuyền (in -> out); dây chuyền cao cấp mở khi máy đủ cấp.
   - Spot       (role 'spot')    : BỤC NỘI THẤT – người chơi chọn một món trong catalog (theo phòng) rồi ráp ngay trên bục.
                 Nâng cấp bục giữ món đang chọn nhưng đổi sang nguyên liệu tốt hơn. Khách lấy món thì bục bẩn -> LAU DỌN.
                 Đứng ô tím bên phải để đổi món. station.catalog = [{ id, room, tiers: [{ item, recipe }], prices, time, minStage }].
   - Gallery    (model 'gallery'): quầy thu ngân của một nhóm bục (entity.spots = [id, …]).
   ===================================================================== */
const GOLD = { m: .7, r: .25 };

/* ---------- BẾN NHẬP HÀNG ----------
   station: { role: 'receiver', items: [raw1, raw2], unlock: [0, 2] (cấp mở từng pallet), truckColor, grid (cách xếp trên pallet),
              lv: { max, every: [giây giữa 2 chuyến], load: [số kiện / pallet / chuyến], cap: [sức chứa pallet], base } }
   entity:  { x, z sát tường sau, door: true -> tường sau mở cửa cuốn, xe tải lùi vào dỡ hàng } */
function buildDock(n, color) {
  const g = new THREE.Group(), w = n * 1.45 + .2;
  g.add(at(box(w, .08, 1.5, '#9e9e9e'), 0, .04, -.05));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 1.45;
    for (const z of [-.5, 0, .5]) g.add(at(box(1.25, .05, .24, '#c49a6c'), x, .14, z - .05));
    for (const xx of [-.5, 0, .5]) g.add(at(box(.12, .08, 1.25, '#a1785a'), x + xx, .08, -.05));
  }
  for (const s of [-1, 1]) { g.add(at(box(.12, .5, .12, '#ffc400'), s * (w / 2 + .02), .25, .62)); g.add(at(box(.13, .08, .13, '#263238'), s * (w / 2 + .02), .3, .62)); }
  const sign = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex('NHẬP HÀNG', 256, 64, color, '#ffffff', 34) }), false); sign.scale.set(1.3, .32, 1); sign.rotation.x = -PI / 2; at(sign, 0, .09, .5); g.add(sign);
  const bar = progressBar(g, 1.5, Math.min(1.4, w - .4));
  return { g, bar, setLevel() { } };
}
// xe tải chở hàng: gốc toạ độ ở đuôi xe (phía +z), đầu xe hướng -z
export function buildTruck(color = '#e65100') {
  const g = new THREE.Group(), wheels = [];
  g.add(at(rbox(2.0, 2.0, 3.3, .08, '#eceff1'), 0, 1.4, -1.7));
  g.add(at(box(2.02, .35, 3.32, color), 0, 1.0, -1.7));
  g.add(at(rbox(1.9, 1.5, 1.3, .15, color), 0, 1.1, -4.1));
  g.add(at(box(1.6, .55, .05, '#9ad1f5'), 0, 1.45, -4.76));
  g.add(at(box(2.1, .25, .3, '#455a64'), 0, .4, -.05));
  for (const z of [-.8, -2.6, -4.1]) for (const x of [-.9, .9]) { const wh = cyl(.36, .36, .3, '#212121', 14); wh.rotation.z = PI / 2; at(wh, x, .36, z); g.add(wh); wheels.push(wh); }
  const doors = [];
  for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 1.0, 1.4, .02); const d = box(1.0, 1.95, .05, '#cfd8dc'); at(d, -s * .5, 0, 0); piv.add(d); piv.add(at(box(.05, 1.6, .06, '#90a4ae'), -s * .8, 0, .04)); g.add(piv); doors.push({ piv, s }); }
  return {
    g, wheels,
    open(on) { tween(.4, k => { for (const d of doors) d.piv.rotation.y = d.s * (on ? k : 1 - k) * 1.9; }); },
  };
}
export class Receiver extends Ent {
  constructor(S, d) {
    super(S, d); const st = this.st = stationOf(d); this.items = d.items || st.items; this.unl = st.unlock || []; this.isDock = true;
    const n = this.items.length; this.doorW = n * 1.45 + .5;
    this.m = buildDock(n, st.color || '#ef6c00'); this.group.add(this.m.g);
    this.addObstacle(0, -.05, n * 1.45 + .1, 1.3);
    this.pallets = this.items.map((t, i) => {
      const x = (i - (n - 1) / 2) * 1.45;
      const stack = new Stack(this.group, { type: t, pos: V(x, .17, -.1), cap: () => this.open(i) ? LV[this.lk].cap[this.level] : 0, grid: Object.assign({ cols: 2, rows: 2, gx: .6, gz: .5 }, st.grid) });
      const zone = this.addZone('pick', x, 1.2, 1.3, .9, { deco: 'pick' }); zone.src = stack;
      S.sources.push({ stack, zone, ent: this, type: t });
      const lock = new Label(`<div class="tag">🔒 ${ITEM[t].icon} Lv${(this.unl[i] || 0) + 1}</div>`, 'c', o => this.w(x, 0, o).setY(1.1), S);
      const idle = new Label(`<div class="tag">💤 ${ITEM[t].icon} chưa cần</div>`, 'c', o => this.w(x, 0, o).setY(1.1), S); idle.show(false);
      return { t, x, stack, zone, lock, idle };
    });
    this.zone = this.pallets[0].zone;
    this.truck = null; this.wait = 1.5 + Math.random() * 2.5; this.needT = 0;
    this.applyLevel();
  }
  open(i) { return this.level >= (this.unl[i] || 0); }
  // pallet đang cần hàng: đã mở và có máy đang nhận loại nguyên liệu này (máy chỉ nhận khi thành phẩm của nó có bục dùng)
  needed(i) { const t = this.items[i]; return this.open(i) && this.S.sinks.some(k => k.type === t && k.stack.cap > 0); }
  // mỗi chuyến chở load × (số pallet đã mở) kiện, chia đều cho các pallet đang cần:
  // nguyên liệu không còn món nào dùng (vd cuối game mọi bục đã lên cấp cao cấp) thì nhường chỗ trên xe cho loại khác
  share() {
    let open = 0, need = 0; this.items.forEach((_, i) => { if (this.open(i)) open++; if (this.needed(i)) need++; });
    return need ? LV[this.lk].load[this.level] * open / need : 0;
  }
  // năng suất cho Store.supplyRates: số kiện / giây của từng loại nguyên liệu
  rateOf(t) { const i = this.items.indexOf(t); return i < 0 || !this.needed(i) ? 0 : this.share() / LV[this.lk].every[this.level]; }
  applyLevel() { this.refreshNeed(); }
  refreshNeed() {
    this.pallets.forEach((p, i) => {
      const o = this.open(i), n = o && this.needed(i), v = o && (n || p.stack.n > 0);
      p.zone.active = v; p.zone.decoM.visible = v; p.lock.show(!o); p.idle.show(o && !n && p.stack.n === 0);
    });
  }
  stopZ() { return (this.S.B.z0 - .7) - this.def.z; }   // đuôi xe dừng sát mép ngoài tường sau
  update(dt) {
    const L = LV[this.lk];
    if ((this.needT -= dt) <= 0) { this.needT = 1; this.refreshNeed(); }
    if (!this.truck) {
      this.wait -= dt;
      if (this.wait <= 0 && this.pallets.some((p, i) => this.needed(i) && p.stack.free() > 0)) this.callTruck();
      this.m.bar.set(1 - Math.max(0, this.wait) / L.every[this.level]);
    } else this.updateTruck(dt, L);
  }
  callTruck() {
    const m = buildTruck(this.st.truckColor); m.g.rotation.y = this.rot; this.S.group.add(m.g);
    this.truck = { m, z: this.stopZ() - 6.5, state: 'in', t: 0, q: [] }; this.w(0, this.truck.z, m.g.position); popIn(m.g, .35);
  }
  updateTruck(dt, L) {
    const T = this.truck, stop = this.stopZ();
    if (T.state === 'in') {
      T.z = Math.min(stop, T.z + dt * Math.max(1.0, (stop - T.z) * 1.7));
      if (T.z >= stop - .01) {
        T.state = 'unload'; T.t = .5; T.m.open(true);
        if (P.pos.distanceToSquared(this.group.position) < 120) Sfx.play('honk');
        const room = this.pallets.map(p => p.stack.free()), n = Math.round(this.share());
        for (let k = 0; k < n; k++) this.pallets.forEach((p, i) => { if (this.needed(i) && room[i] > 0) { room[i]--; T.q.push(p); } });
      }
    } else if (T.state === 'unload') {
      T.t -= dt;
      if (T.t <= 0) {
        const p = T.q.shift();
        if (p) { const it = getItem(p.t); scene.add(it); this.w(p.x * .5, stop + .2, it.position).setY(1.2); launch(it, p.stack, { dur: .32, arc: .7 }); T.t = .11; if (P.pos.distanceToSquared(this.group.position) < 60) Sfx.play('drop', 1.2); }
        else { T.state = 'out'; T.t = .6; T.m.open(false); this.wait = L.every[this.level]; }
      }
    } else {
      if ((T.t -= dt) <= 0) T.z -= dt * 6.5;
      if (T.z < stop - 7) { this.S.group.remove(T.m.g); this.truck = null; return; }
    }
    this.w(0, T.z, T.m.g.position);
    const spin = T.state === 'in' ? 1 : T.state === 'out' && T.t <= 0 ? -1 : 0; for (const w of T.m.wheels) w.rotation.x += spin * dt * 5;
    this.m.bar.set(T.state === 'unload' ? 1 : 0);
  }
}

/* ---------- MÁY LỚN nhiều dây chuyền ----------
   station: { role: 'machine', lines: [{ in, out, lv }], attend (mặc định true), inCap,
              model: (def, st) => { g, bar, setLevel(l), tick?(t, on), W, D, y (độ cao băng tải), h (độ cao nhãn) },
              lv: { max, iv[], cap[], base } }
   Dây chuyền i: ô bỏ nguyên liệu bên trái, ô lấy thành phẩm bên phải (cùng hàng z). Dây chuyền có lv chỉ chạy khi máy đạt cấp đó.
   Mọi dây chuyền chạy song song. Máy chạy theo MẺ (attend): người chơi / thợ phụ đứng ở ô xanh ~0.6s để nạp mẻ, máy tự xử lý
   lv.batch[cấp] kiện rồi dừng chờ nạp tiếp (đứng yên ở ô xanh thì máy chạy liên tục).
   Dây chuyền mà thành phẩm không còn bục nào dùng thì "💤 chưa cần": không nhận nguyên liệu (bến nhập cũng thôi chở loại đó). */
export class BigMachine extends Ent {
  constructor(S, d) {
    super(S, d); const st = stationOf(d); this.breakable = true;
    this.lines = (d.lines || st.lines).map(l => Object.assign({}, l));
    this.m = st.model(d, st); this.group.add(this.m.g); this.barCol = this.m.bar.fill.material.color.getHex();
    const W = this.m.W || 3.6, D = this.m.D || 1.8, y = this.m.y ?? .95, n = this.lines.length;
    this.addObstacle(0, 0, W, D);
    this.lines.forEach((l, i) => {
      const z = (i - (n - 1) / 2) * 1.0, zd = n > 1 ? .92 : 1.4; l.z = z; l.p = 0; l.proc = false; l.need = true;
      l.sIn = new Stack(this.group, { type: l.in, pos: V(-W / 2 + .42, y, z), cap: () => this.open(l) && l.need ? (st.inCap || 8) : 0, grid: { cols: 1, rows: 1 } });
      l.sOut = new Stack(this.group, { type: l.out, pos: V(W / 2 - .42, y, z), cap: () => this.open(l) ? LV[this.lk].cap[this.level] : 0, grid: { cols: 1, rows: 1 } });
      l.inZone = this.addZone('drop', -(W / 2 + .55), z, 1.0, zd, { deco: 'drop' }); l.inZone.sinkFor = t => t === l.in ? l.sIn : null;
      l.outZone = this.addZone('pick', W / 2 + .55, z, 1.0, zd, { deco: 'pick' }); l.outZone.src = l.sOut;
      S.sinks.push({ stack: l.sIn, zone: l.inZone, ent: this, type: l.in });
      S.sources.push({ stack: l.sOut, zone: l.outZone, ent: this, type: l.out });
      l.lock = new Label(`<div class="tag">🔒 ${ITEM[l.out].icon} Lv${(l.lv || 0) + 1}</div>`, 'c', o => this.w(W / 2 + .55, z, o).setY(.9), S);
    });
    this.attend = st.attend !== false; this.op = null; this.charge = 0; this.loadT = 0; this.needT = 0;
    if (this.attend) {
      this.workZone = this.addZone('work', 0, D / 2 + .65, 1.3, .8, { deco: 'work' });
      this.needTag = new Label('<div class="tag need">🙋 CẦN NGƯỜI NẠP MÁY</div>', 'c', o => this.w(0, 0, o).setY((this.m.h || 2.6) + .3), S); this.needTag.show(false);
      this.chargeLbl = new Label('', 'c', o => this.w(0, D / 2 + .65, o).setY(.9), S); this.chargeLbl.show(false);
    }
    this.zone = this.workZone || this.lines[0].outZone;   // sự kiện "máy hỏng": đứng gần ô này để sửa
    this.fullTag = new Label('<div class="tag">ĐẦY</div>', 'c', o => this.w(W / 2 - .42, 0, o).setY(2.1), S); this.fullTag.show(false);
    this.applyLevel();
  }
  open(l) { return this.level >= (l.lv || 0); }
  batchSize() { const b = LV[this.lk].batch; return b ? b[this.level] : 8; }
  // còn việc mà máy hết mẻ -> cần người nạp (thợ phụ tự tới: Store.findTask, kind 'operate')
  hasWork() { return this.attend && this.charge <= 0 && this.lines.some(l => this.open(l) && l.sIn.n > 0 && !l.proc && l.sOut.n + l.sOut.incoming < l.sOut.cap); }
  rateOf(t, eff, sinks) { let r = 0; for (const l of this.lines) if (l.out === t && this.open(l)) r += Math.min(1 / LV[this.lk].iv[this.level], eff(l.in) / (sinks[l.in] || 1)); return r; }
  // dây chuyền cần chạy: thành phẩm còn bục (hoặc nơi khác) đang nhận
  refreshNeed() {
    for (const l of this.lines) {
      const o = this.open(l); l.need = o && this.S.sinks.some(k => k.type === l.out && k.ent !== this && k.stack.cap > 0);
      const show = o && (l.need || l.sIn.n > 0 || l.sOut.n > 0);
      l.inZone.active = l.outZone.active = show; l.inZone.decoM.visible = l.outZone.decoM.visible = show;
      l.lock.set(o ? `<div class="tag">💤 ${ITEM[l.out].icon} chưa cần</div>` : `<div class="tag">🔒 ${ITEM[l.out].icon} Lv${(l.lv || 0) + 1}</div>`);
      l.lock.show(!o || (!l.need && l.sOut.n === 0));
    }
  }
  applyLevel() { this.m.setLevel(this.level); this.refreshNeed(); }
  manned() { return this.workZone.contains(P.pos) || (this.op && this.op.state === 'operate' && this.op.task && this.op.task.ent === this); }
  update(dt) {
    const bar = this.m.bar;
    if ((this.needT -= dt) <= 0) { this.needT = 1; this.refreshNeed(); }
    if (this.broken) { bar.set(1); bar.fill.material.color.set('#ff3b30'); this.group.rotation.z = Math.sin(time * 38) * .01; if (this.m.tick) this.m.tick(time, true); return; }
    bar.fill.material.color.setHex(this.barCol);
    const iv = LV[this.lk].iv[this.level] / (P.boost.turbo > 0 ? 2 : 1), y = this.m.y ?? .95;
    if (this.attend) {   // nạp mẻ
      if (this.charge < this.batchSize() && this.manned()) {
        if ((this.loadT += dt) >= .6) { this.charge = this.batchSize(); this.loadT = 0; pulse(this.m.g, .04, .2); if (P.pos.distanceToSquared(this.group.position) < 50) Sfx.play('drop', .8); }
      } else this.loadT = 0;
      this.needTag.show(this.hasWork());
      const near = P.pos.distanceToSquared(this.group.position) < 49; this.chargeLbl.show(near);
      if (near) this.chargeLbl.set(`<div class="tag ${this.charge > 0 ? '' : 'need'}">⚡ ${this.charge}/${this.batchSize()}</div>`);
    }
    let k = 0, full = false, run = false;
    for (const l of this.lines) {
      if (!this.open(l)) continue;
      if (l.sOut.n >= l.sOut.cap) full = true;
      if (!l.proc && l.sIn.n > 0 && l.sOut.n + l.sOut.incoming < l.sOut.cap && (!this.attend || this.charge > 0)) {
        const m = l.sIn.pop(); launch(m, { pos: o => this.w(0, l.z, o).setY(y + .1) }, { dur: .2, arc: .3, done: releaseItem }); l.proc = true; l.p = 0;
        if (this.attend) this.charge--;
      }
      if (l.proc) {
        run = true; l.p += dt / iv;
        if (l.p >= 1) {
          l.proc = false; const b = getItem(l.out); scene.add(b); this.w(0, l.z, b.position).setY(y + .1); launch(b, l.sOut, { dur: .24, arc: .4 });
          if (P.pos.distanceToSquared(this.group.position) < 50) Sfx.play('pop', 1.1);
        }
        k = Math.max(k, l.proc ? l.p : 0);
      }
    }
    bar.set(k); this.fullTag.show(full);
    if (this.m.tick) this.m.tick(time, run);
  }
}

/* ---------- BỤC NỘI THẤT ----------
   station: { role: 'spot', tiers: [{ item, recipe: { nguyên liệu: số lượng } }, …] (cấp 1..4), lv: { max, iv[], cap[], base } }
   entity:  { x, z, rot, up } – quầy thu ngân (k có model 'gallery') liệt kê bục của mình trong spots: [id…]
   - Bỏ nguyên liệu ở ô vàng phía sau bục; đủ công thức thì thợ ráp ngay trên bục (không cần máy).
   - Mỗi món khách lấy làm bục bẩn thêm; bẩn quá thì khách không chọn bục đó (🧹). Đứng ở ô xanh bên trái để lau.
   - Nâng cấp bục: đổi sang món cấp cao hơn (giá cao hơn), công thức cần nguyên liệu tốt hơn; món đang bày được nâng cấp luôn. */
export const DIRT = { per: 1, dirty: 3, max: 5, dust: 120, clean: 2.4 };
function buildSpotBase(trim) {
  const g = new THREE.Group(), cols = ['#efe6d8', '#e3f2fd', '#ede7f6', '#fff3c4'];
  const base = rbox(1.9, .2, 1.9, .05, mat(cols[0])); base.material = base.material.clone(); at(base, 0, .1, 0); g.add(base);
  g.add(at(box(1.98, .05, 1.98, trim), 0, .025, 0));
  g.add(at(box(1.5, .02, 1.0, '#ffffff'), 0, .21, .25));
  g.add(at(box(1.7, .04, .42, '#78909c'), 0, .22, -.65));   // khay nguyên liệu phía sau
  const plateM = new THREE.MeshStandardMaterial({ map: textTex('', 256, 64, trim, '#ffffff', 30) });
  const plate = mesh(PLANE, plateM, false); plate.scale.set(1.15, .28, 1); plate.rotation.x = -.5; at(plate, 0, .26, .99); g.add(plate);
  const dust = []; const dm = new THREE.MeshBasicMaterial({ color: '#8d7b68', transparent: true, opacity: .55, depthWrite: false });
  for (let i = 0; i < 6; i++) { const d = mesh(new THREE.CircleGeometry(.12 + (i % 3) * .05, 10), dm, false); d.rotation.x = -PI / 2; at(d, -.6 + (i * .53) % 1.2, .235, -.25 + ((i * .37) % .9)); d.visible = false; g.add(d); dust.push(d); }
  const tier = tiers(g, [
    t => { for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; t.add(at(sph(.04, '#fff8e1', 6, 4, { e: '#ffe082', ei: 1 }), Math.cos(a) * .92, .2, Math.sin(a) * .92)); } },
    t => { t.add(at(cyl(.03, .03, 1.9, '#455a64', 6), .9, .95, -.9)); const hd = cyl(.14, .07, .22, '#263238', 10); hd.rotation.x = .9; at(hd, .78, 1.85, -.78); t.add(hd); },
    t => { t.add(at(box(2.02, .06, 2.02, '#d4af37', GOLD), 0, .06, 0)); for (const x of [-.92, .92]) for (const z of [-.92, .92]) t.add(at(sph(.07, '#d4af37', 8, 6, GOLD), x, .26, z)); },
  ]);
  return {
    g, top: .23,
    setLevel(l) { base.material.color.set(cols[l] || cols[0]); tier(l); },
    setName(s) { const old = plateM.map; plateM.map = textTex(s, 256, 64, trim, '#ffffff', s.length > 14 ? 24 : 30); plateM.needsUpdate = true; old.dispose(); },
    setDirt(k) { dust.forEach((d, i) => d.visible = i < Math.round(k * dust.length)); },
  };
}
const VIEW = [[0, 1.3], [1.3, 0], [-1.3, 0]];   // khách đứng xem ở phía trước / phải / trái của bục (cục bộ)
// máy lớn đã mở dây chuyền ra loại nguyên liệu này chưa
export function lineReady(S, item) {
  for (const e of S.entList) if (e.lines) for (const l of e.lines) if (l.out === item && e.level >= (l.lv || 0)) return true;
  return false;
}
export class Spot extends Ent {
  constructor(S, d) {
    super(S, d); const st = stationOf(d); this.isSpot = true;
    this.catalog = st.catalog || null;
    this.skuId = this.catalog ? ((S.st.picks && S.st.picks[d.id]) || null) : null;
    this.tiers = this.catalog ? (this.sku() ? this.sku().tiers : []) : st.tiers;
    this.m = buildSpotBase(S.def.trim); this.group.add(this.m.g);
    this.addObstacle(0, 0, 1.75, 1.75);
    this.stack = new Stack(this.group, { pos: V(0, this.m.top, .25), cap: () => LV[this.lk].cap[this.level] });
    this.dropZone = this.addZone('drop', 0, -1.45, 1.8, .9, { deco: 'drop' }); this.dropZone.sinkFor = t => this.recipe[t] ? this.mats[t] : null;
    this.mats = {};   // mỗi loại nguyên liệu từng xuất hiện ở mọi món / mọi cấp: một chồng; loại không dùng ở món hiện tại có sức chứa 0
    const all = this.catalog ? this.catalog.flatMap(s => s.tiers) : this.tiers;
    for (const tr of all) for (const t in tr.recipe) if (!this.mats[t]) {
      const s = this.mats[t] = new Stack(this.group, { type: t, pos: V(0, this.m.top + .02, -.65), cap: () => this.recipe[t] ? Math.max(6, this.recipe[t] * 4) : 0 });   // khay rộng: thợ phụ mỗi chuyến bê được nhiều
      S.sinks.push({ stack: s, zone: this.dropZone, ent: this, type: t });
    }
    this.src = { stack: this.stack, zone: this.dropZone, ent: this, type: this.type }; S.sources.push(this.src);
    if (this.catalog) {
      this.catZone = this.addZone('catalog', 1.55, .35, 1.05, 1.15, { deco: 'catalog' });
      this.pickTag = new Label('<div class="tag need">📋 CHỌN MÓN</div>', 'c', o => this.w(1.15, .55, o).setY(1.15), S);
    }
    // lau dọn: dùng cơ chế "đứng máy" của nhân viên (attend + workZone + hasWork)
    this.attend = true; this.op = null; this.workZone = this.addZone('work', -1.45, .15, .9, 1.4, { deco: 'work' });
    this.dirt = 0; this.prevN = 0; this.proc = false; this.p = 0;
    this.bar = progressBar(this.m.g, 1.55, .9); this.bar.bg.visible = false;
    this.dirtTag = new Label('<div class="tag need">🧹 CẦN LAU DỌN</div>', 'c', o => this.w(0, 0, o).setY(2.0), S); this.dirtTag.show(false);
    this.emptyTag = new Label('<div class="tag">HẾT HÀNG</div>', 'c', o => this.w(0, 0, o).setY(1.6), S); this.emptyTag.show(false);
    this.recLbl = new Label('', 'c', o => this.w(0, 0, o).setY(2.45), S);
    this.applyLevel(true);
  }
  sku() { return this.catalog ? this.catalog.find(s => s.id === this.skuId) || null : null; }
  get pace() { const s = this.sku(); return (s && s.time) || 1; }
  options() { const rooms = this.def.rooms; return (this.catalog || []).filter(s => !rooms || rooms.includes(s.room)); }
  shown(sku) { const stage = this.S.stage ? this.S.stage() : 0, need = sku.minStage || 0; return stage >= need || stage + 1 === need; }
  taken(sku) { return this.S.entList.some(e => e !== this && e.skuId === sku.id); }
  // chuỗi rỗng = chọn được. Khóa vì bục khác đang làm, chưa tới giai đoạn, hoặc chưa sản xuất được nguyên liệu của cấp bục hiện tại.
  openReason(sku) {
    if (this.skuId === sku.id) return '';
    if (this.taken(sku)) return 'Bục khác đang lắp món này';
    const stage = this.S.stage ? this.S.stage() : 0;
    if (stage < (sku.minStage || 0)) { const sg = this.S.def.stages && this.S.def.stages[sku.minStage]; return 'Mở khi tới ' + (sg ? sg.name : 'giai đoạn sau'); }
    const recipe = sku.tiers[Math.min(this.level, sku.tiers.length - 1)].recipe;
    for (const t in recipe) if (!lineReady(this.S, t)) return 'Cần ' + ITEM[t].icon + ' ' + ITEM[t].name;
    return '';
  }
  bestSku() {
    let best = null, p = -1;
    for (const s of this.options()) {
      if (!this.shown(s) || this.openReason(s)) continue;
      const price = s.prices[Math.min(this.level, s.prices.length - 1)];
      if (price > p) { p = price; best = s; }
    }
    return best;
  }
  // đổi món lắp trên bục này. Giữ cấp bục (nguyên liệu của cấp đó). Trả về các câu thông báo.
  choose(skuId) {
    const sku = (this.catalog || []).find(s => s.id === skuId);
    if (!sku || skuId === this.skuId || this.openReason(sku)) return [];
    const prev = this.sku();
    this.skuId = skuId; const picks = this.S.st.picks || (this.S.st.picks = {}); picks[this.def.id] = skuId;
    this.tiers = sku.tiers; this.applyLevel(false); this.retarget(); this.S._supT = 0;
    for (const e of this.S.entList) if (e.refreshNeed) e.refreshNeed();
    const it = ITEM[this.type], notes = [`${sku.icon} Lắp <b>${it.name}</b> · bán $${it.price}`];
    if (!prev || prev.room !== sku.room) {
      let n = 0; for (const e of this.S.entList) { const s = e.sku && e.sku(); if (s && s.room === sku.room) n++; }
      if (n === 2) notes.push(`${sku.roomIcon} Bộ ${sku.roomName}: 2 món cùng phòng, giá +10%`);
    }
    return notes;
  }
  retarget() {
    const g = this.gallery(); if (!g || !g.browsing) return;
    const disp = g.displays;
    for (const c of [...g.browsing]) {
      if (!c.todo || !c.todo.some(t => !disp[t])) continue;
      if (c.stack.n + c.stack.incoming > 0) {
        const order = {}; for (const m of c.stack.items) { const ty = m.userData.type; if (ty) order[ty] = (order[ty] || 0) + 1; }
        c.order = order; c.need = {}; c.todo = []; c.joinQueue();
      } else c.despawn();
    }
  }
  tier() {
    if (this.catalog) { const s = this.sku(); if (!s) return { item: null, recipe: {} }; return s.tiers[Math.min(this.level, s.tiers.length - 1)]; }
    return this.tiers[Math.min(this.level, this.tiers.length - 1)];
  }
  get recipe() { return this.tier().recipe; }
  get type() { return this.tier().item; }
  get zone() { return this.dropZone; }   // chỉ đường (sự kiện / hướng dẫn): ô bỏ nguyên liệu của bục
  get x() { return this.def.x; }
  get z() { return this.def.z; }
  gallery() { return this.S.consumers.find(c => c.def.spots && c.def.spots.includes(this.def.id)); }
  hasWork() { return this.dirt >= 1.5; }
  dirty() { return this.dirt >= DIRT.dirty; }
  ready() { const keys = Object.keys(this.recipe); if (!this.type || !keys.length) return false; for (const t of keys) if (this.mats[t].n < this.recipe[t]) return false; return true; }
  viewPoint() {
    const nav = this.S.nav, o = V();
    for (let i = 0; i < 12; i++) { const [a, b] = VIEW[i % 3], j = (Math.random() - .5) * .8; this.w(a + b * j / 1.3, b + a * j / 1.3, o); if (nav.okW(o.x, o.z)) return { x: o.x, z: o.z }; }
    this.w(0, 1.3, o); return { x: o.x, z: o.z };
  }
  applyLevel(first) {
    const t = this.type; this.m.setLevel(this.level); if (this.pickTag) this.pickTag.show(!t);
    if (!t) {
      this.m.setName('CHỌN MÓN'); this.src.type = null; if (this.stack.n) this.stack.clear();
      for (const k in this.mats) this.mats[k].anchor.visible = false; return;
    }
    const gr = gridFor(t, 2); this.m.setName(ITEM[t].name);
    Object.assign(this.stack, { cols: gr.cols, rows: gr.rows, gx: gr.gx, gz: gr.gz }); this.src.type = t;
    // nguyên liệu: xếp các loại đang dùng thành hàng trên khay; loại không còn dùng (vừa nâng cấp) thì không mất:
    // bay sang bục / máy khác đang nhận loại đó, không còn nơi nào nhận thì quy ra tiền ở quầy
    const used = Object.keys(this.recipe); let refund = 0;
    for (const k in this.mats) {
      const s = this.mats[k], i = used.indexOf(k);
      if (i < 0) {
        while (s.n) { const m = s.pop(), sk = this.S.bestSink(k); if (sk) launch(m, sk.stack, { dur: .7, arc: 2.2 }); else { refund += ITEM[k].price; releaseItem(m); } }
        s.anchor.visible = false;
      } else { s.anchor.visible = true; s.anchor.position.x = (i - (used.length - 1) / 2) * Math.min(.62, 1.5 / used.length); }
    }
    const g = this.gallery(); if (refund && g) g.money.add(Math.round(refund * this.S.mult), this.w(0, -.6, V()).setY(1));
    if (!first) {   // món đang bày được nâng cấp luôn
      const n = this.stack.n; this.stack.clear(); for (let i = 0; i < n; i++) this.stack.place(getItem(t), false);
      this.prevN = this.stack.n; pulse(this.group, .1, .35); confetti(this.def.x, 1.5, this.def.z, 40);
    }
  }
  update(dt) {
    const S = this.S, st = this.stack, L = LV[this.lk];
    // bẩn: mỗi món khách lấy đi + bụi bám dần theo thời gian
    if (st.n < this.prevN) this.dirt += (this.prevN - st.n) * DIRT.per;
    if (st.n > 0) this.dirt += dt / DIRT.dust;
    const wiping = this.workZone.contains(P.pos) || (this.op && this.op.state === 'operate' && this.op.task && this.op.task.ent === this);
    if (wiping && this.dirt > 0) {
      const was = this.dirt; this.dirt = Math.max(0, this.dirt - dt * DIRT.clean);
      if (was > 0 && this.dirt === 0) { confetti(this.def.x, 1.2, this.def.z, 18); if (P.pos.distanceToSquared(this.group.position) < 40) Sfx.play('pop', 1.5); }
    }
    this.dirt = Math.min(DIRT.max, this.dirt); this.m.setDirt(this.dirt / DIRT.max); this.dirtTag.show(this.dirty());
    // ráp món ngay trên bục
    if (!this.proc && this.ready() && st.n + st.incoming < st.cap) {
      for (const t in this.recipe) for (let i = 0; i < this.recipe[t]; i++) { const m = this.mats[t].pop(); launch(m, { pos: o => this.w(0, .2, o).setY(.6) }, { dur: .2 + i * .05, arc: .3, done: releaseItem }); }
      this.proc = true; this.p = 0; this.bar.bg.visible = true;
    }
    if (this.proc) {
      this.p += dt / (L.iv[this.level] * (this.pace || 1) / (P.boost.turbo > 0 ? 2 : 1));
      if (this.p >= 1) {
        this.proc = false; this.bar.bg.visible = false; const b = getItem(this.type); scene.add(b); this.w(0, .25, b.position).setY(.6);
        launch(b, st, { dur: .25, arc: .5 }); if (P.pos.distanceToSquared(this.group.position) < 50) Sfx.play('pop', 1.2);
      }
    }
    this.bar.set(this.proc ? this.p : 0);
    this.prevN = st.n;
    const g = this.gallery();
    this.emptyTag.show(st.n === 0 && !!g && g.browsing.some(c => c.want && g.displays[c.want] === this));
    const near = P.pos.distanceToSquared(this.group.position) < 30; this.recLbl.show(near);
    if (near) {
      if (!this.type) this.recLbl.set('<div class="bub rec">📋 Đứng ô tím để chọn món</div>');
      else {
        let s = ''; for (const t in this.recipe) { const have = Math.min(this.mats[t].n, this.recipe[t]), ok = have >= this.recipe[t]; s += `<span class="it ${ok ? 'ok' : ''}">${ITEM[t].icon}<b>${have}/${this.recipe[t]}</b></span>`; }
        this.recLbl.set(`<div class="bub rec">${s}<span class="arr">➜</span><span class="it">${ITEM[this.type].icon}</span></div>`);
      }
    }
  }
}

/* ---------- QUẦY THU NGÂN của nhóm bục nội thất ----------
   entity: { k: (station có model 'gallery'), spots: [id bục…], money, up, hire } */
export class Gallery extends Showroom {
  build() {
    const S = this.S, d = this.def;
    this.m = buildCounter(Math.max(1, (d.spots || []).length), !!d.vip, S.def.trim); this.group.add(this.m.g);
    this.addObstacle(0, 0, 3.6, .9);
    this.cashZone = this.addZone('cashier', 1.3, -1.15, 1.1, .9, { deco: 'cash' });
  }
  spotList() { return (this.def.spots || []).map(id => this.S.ents[id]).filter(Boolean); }
  // món -> bục (gồm cả món của các cấp cũ: khách đang đi xem lúc bục vừa nâng cấp vẫn tìm được bục)
  get displays() { const o = {}; for (const s of this.spotList()) { for (const tr of s.tiers) if (tr.item) o[tr.item] = s; if (s.type) o[s.type] = s; } return o; }
  set displays(v) { }
  get stocks() { const o = {}; for (const s of this.spotList()) if (s.type) o[s.type] = s.stack; return o; }
  set stocks(v) { }
  soldTypes() { return this.spotList().map(s => s.type).filter(Boolean); }
  availTypes() { return this.spotList().filter(s => s.type && s.stack.n > 0 && !s.dirty()).map(s => s.type); }
  applyLevel() { this.m.setLevel(this.level); }
  update(dt) {
    this.spawnTick(dt);
    const c = this.queue[0], ready = c && c.ready(), manned = this.manned();
    this.cashLbl.show(!!ready && !manned && !this.cashier);
    if (this.cashier) this.cashier.busy = !!ready;
    if (ready && manned) {
      this.serveT -= dt;
      if (this.serveT <= 0) {
        if (c.scanned < c.stack.n) { const m = c.stack.items[c.scanned++]; pulse(m, .35, .2); this.serveT = LV[this.lk].serve[this.level] * 1.5; if (P.pos.distanceToSquared(this.group.position) < 60) Sfx.play('serve'); }
        else if (!c.paid && c.pending === 0) { c.paid = true; this.pay(c); this.queue.shift(); c.onPaid(); }
      }
    } else this.serveT = Math.min(this.serveT, .15);
  }
}

ROLE_CLASS.receiver = Receiver; ROLE_CLASS.machine = BigMachine; ROLE_CLASS.spot = Spot;
MODEL_CLASS.gallery = Gallery;
