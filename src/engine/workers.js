import { getHuman, HAIRS, SKINS, Walker } from './characters.js';
import { pick, rand, T, time } from './core.js';
import { OUTFITS, staffCap, staffLook, staffSpeed } from './data.js';
import { save } from './save.js';
import { confetti, launch, popIn, releaseItem, Stack, transfer } from './stack.js';
import { bumpCash } from './systems.js';

/* =====================================================================
   STAFF AI + TASK MANAGER
   ===================================================================== */
export class Staff {
  constructor(S, idx, anim) {
    this.S = S; this.idx = idx;
    this.look = { skin: pick(SKINS), hairColor: pick(HAIRS) };
    this.h = getHuman(Object.assign({}, this.look, staffLook(S.st.upg)));
    S.group.add(this.h.root); this.h.root.position.set(S.def.door + rand(-.6, .6), 0, 6.1);
    this.w = new Walker(S, this.h, 3.2); this.stack = new Stack(this.h.stack, { cap: () => staffCap(S.st.upg.scap), sway: true });
    this.state = 'idle'; this.task = null; this.t = 0; this.xfer = 0; this.think = .2;
    if (anim) { popIn(this.h.root); confetti(this.h.root.position.x, 1.2, this.h.root.position.z, 24); }
  }
  zonePt(z) { return { x: z.x + rand(-.25, .25) * Math.min(1, z.w), z: z.z + rand(-.2, .2) * Math.min(1, z.d) }; }
  begin(T) {
    this.task = T;
    if (T.src) { this.state = 'toSrc'; const p = this.zonePt(T.srcZone); this.w.goTo(p.x, p.z); }
    else this.goDst();
  }
  goDst() { this.state = 'toDst'; const p = this.zonePt(this.task.dstZone); this.w.goTo(p.x, p.z); this.t = 0; }
  end() {
    const T = this.task;
    if (T) { if (T.dst) T.dst.res = Math.max(0, T.dst.res - T.dstRes); if (T.src) T.src.res = Math.max(0, T.src.res - T.srcRes); if (T.table) T.table.reserved = false; if (T.ent && T.ent.op === this) T.ent.op = null; }
    this.task = null; this.state = 'idle'; this.think = 0;
  }
  update(dt) {
    const S = this.S, st = this.stack; this.w.speed = staffSpeed(S.st.upg.sspeed);
    this.w.update(dt, st.n > 0 || st.incoming > 0); this.xfer -= dt;
    const T = this.task;
    switch (this.state) {
      case 'idle': case 'rest':
        this.think -= dt;
        if (this.think <= 0) {
          this.think = .35; const nt = S.findTask(this);
          if (nt) this.begin(nt);
          else if (this.state === 'idle') { this.state = 'rest'; const r = S.restPoint(this.idx); this.w.goTo(r.x, r.z); }
        }
        break;
      case 'toSrc': if (this.w.arrived) { this.state = 'pick'; this.t = 0; } break;
      case 'pick': {
        const src = T.src, held = st.n + st.incoming;
        if (held >= T.want || st.free() <= 0) { if (T.table) T.table.reserved = false; this.goDst(); break; }
        if (src.n > 0) {
          if (this.xfer <= 0 && st.canTake(src.items[src.n - 1].userData.type)) {
            transfer(src, st, { dur: .24 }); this.xfer = .13; this.t = 0;
            if (T.srcRes > 0) { T.srcRes--; src.res = Math.max(0, src.res - 1); }
          }
        } else {
          this.t += dt;
          if (this.t > (T.table ? .05 : 2.2)) { if (T.table) T.table.reserved = false; if (held > 0) this.goDst(); else this.end(); }
        }
        break;
      }
      case 'toDst': if (this.w.arrived) { this.state = T.kind === 'operate' || T.kind === 'load' ? 'operate' : 'drop'; this.t = 0; } break;
      case 'operate': {   // đứng máy (máy chế biến) hoặc nạp mẻ (máy sản xuất)
        this.t += dt; const e = T.ent, p = this.h.root.position, g = e.group.position;
        this.w.faceTo(Math.atan2(g.x - p.x, g.z - p.z), dt);
        this.h.arms[0].rotation.x = -1.1 + Math.sin(time * 12) * .2; this.h.arms[1].rotation.x = -1.1 + Math.cos(time * 12) * .2;
        const done = T.kind === 'load' ? e.batch > 0 || this.t > 4 : !e.hasWork() || this.t > 18;
        if (done) this.end();
        break;
      }
      case 'drop': {
        if (st.incoming > 0) break;
        if (st.n === 0) { this.end(); break; }
        if (this.xfer > 0) break;
        if (T.kind === 'clean' || T.kind === 'dump') { const m = st.pop(); (T.can || S.trashCan).dump(m); this.xfer = .08; }
        else if (T.dst.canTake(st.curType())) {
          transfer(st, T.dst, { dur: .24 }); this.xfer = .13; this.t = 0;
          if (T.dstRes > 0) { T.dstRes--; T.dst.res = Math.max(0, T.dst.res - 1); }
        } else { this.t += dt; if (this.t > 1.2) this.end(); }
        break;
      }
    }
    st.updateSway(dt, this.w.cur * this.w.speed, 0);
    // đang đứng ở ô nào (để máy biết có người nạp mẻ / đứng máy)
    this.atZone = this.state === 'pick' ? this.task && this.task.srcZone : (this.state === 'operate' || this.state === 'drop') ? this.task && this.task.dstZone : null;
  }
}

// Thu ngân: đứng cố định ở máy tính tiền của 1 quầy -> quầy tự bán hàng
export class Cashier {
  constructor(S, cons, anim) {
    this.S = S; this.c = cons;
    this.h = getHuman(Object.assign({ skin: pick(SKINS), hairColor: pick(HAIRS) }, OUTFITS.cashier));
    S.group.add(this.h.root); const z = cons.cashZone; this.post = { x: z.x, z: z.z };
    if (anim) { this.h.root.position.set(S.def.door + rand(-.5, .5), 0, 6.1); popIn(this.h.root); confetti(S.def.door, 1.2, 6.1, 24); }
    else this.h.root.position.set(z.x, 0, z.z);
    this.w = new Walker(S, this.h, 3.2); this.atPost = false; this.busy = false; this.w.goTo(z.x, z.z);
  }
  update(dt) {
    this.w.update(dt, false);
    if (this.w.arrived) {
      this.atPost = Math.hypot(this.w.pos.x - this.post.x, this.w.pos.z - this.post.z) < .35;
      if (!this.atPost) { this.w.goTo(this.post.x, this.post.z); return; }
      this.w.faceTo(this.c.rot, dt);
      if (this.busy) { this.h.arms[0].rotation.x = -1.0 + Math.sin(time * 14) * .18; this.h.arms[1].rotation.x = -1.0 + Math.cos(time * 14) * .18; }
    }
  }
}
// Quản lý thu tiền: đi gom các cọc tiền và chuyển thẳng vào két
export class Collector {
  constructor(S, anim) {
    this.S = S; this.h = getHuman(Object.assign({ skin: pick(SKINS), hairColor: pick(HAIRS) }, OUTFITS.collector));
    S.group.add(this.h.root); this.h.root.position.set(S.def.door, 0, 6.1); if (anim) { popIn(this.h.root); confetti(S.def.door, 1.2, 6.1, 24); }
    this.w = new Walker(S, this.h, 3.4); this.target = null; this.t = 0; this.ct = 0; this.resting = false;
  }
  update(dt) {
    const S = this.S; this.w.speed = staffSpeed(S.st.upg.sspeed) + .5; this.w.update(dt, false); this.t -= dt;
    if (!this.target) {
      if (this.t > 0) return; this.t = .5; let best = null;
      for (const p of S.piles) if (p.stack.n > 0 && (!best || p.total > best.total)) best = p;
      if (best) { this.target = best; this.resting = false; this.w.goTo(best.zone.x + rand(-.3, .3), best.zone.z + rand(-.3, .3)); }
      else if (!this.resting) { this.resting = true; const r = S.def.rest; this.w.goTo(r[0] + 1.5, r[1] + 1.2); }
      return;
    }
    if (!this.w.arrived) return;
    const p = this.target; this.ct -= dt;
    if (p.stack.n > 0) {
      if (this.ct <= 0) {
        this.ct = .06; const b = p.stack.pop(), val = b.userData.value || 0; p.total = Math.max(0, p.total - val);
        launch(b, { pos: o => o.copy(this.w.pos).setY(1.2) }, { dur: .22, arc: .8, done: m => { releaseItem(m); save.cash += val; bumpCash(); } });
      }
    } else { this.target = null; this.t = .2; }
  }
}
