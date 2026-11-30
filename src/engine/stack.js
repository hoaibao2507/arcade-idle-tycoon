import { THREE } from './three.js';
import { clamp, damp, easeInOut, easeOutBack, mat, PI, pick, rand, scene, T, V } from './core.js';
import { ITEM } from './data.js';
import { compactGroups, mergeStatic } from './optimize.js';
/* =====================================================================
   ITEMS + POOL
   ===================================================================== */
export const IG = {};                                   // geometry/material dùng chung cho item có sẵn của engine
export const stdMat = map => new THREE.MeshStandardMaterial({ map, roughness: .72 });
export function initItems() {
  IG.plateGeo = new THREE.CylinderGeometry(.22, .18, .04, 18); IG.plateGeo.translate(0, .02, 0);
  IG.plate = [mat('#f2f2f2'), stdMat(T.plate), mat('#e0e0e0')];
  IG.billGeo = new THREE.BoxGeometry(.42, .04, .22); IG.billGeo.translate(0, .02, 0);
  const bg = mat('#2fa65a'); IG.bill = [bg, bg, stdMat(T.bill), bg, bg, bg];
}
// Mesh của item do theme (hoặc engine) cung cấp qua ITEM[t].build(). Gốc toạ độ ở ĐÁY item, cao ITEM[t].h.
export function buildItem(t) {
  const def = ITEM[t]; if (!def || !def.build) throw new Error('Item chưa khai báo hoặc thiếu build(): ' + t);
  const m = def.build(); m.userData.type = t;
  m.traverse(o => { if (o.isMesh) compactGroups(o); }); if (m.children.length) mergeStatic(m);   // vẽ ít lần hơn, hình ảnh y hệt
  return m;
}
export const itemPool = {};
export function getItem(t) { const p = itemPool[t] || (itemPool[t] = []); const m = p.pop() || buildItem(t); m.visible = true; m.scale.setScalar(1); m.rotation.set(0, 0, 0); m.userData.value = 0; return m; }
export function releaseItem(m) { if (m.parent) m.parent.remove(m); (itemPool[m.userData.type] || (itemPool[m.userData.type] = [])).push(m); }

/* =====================================================================
   TWEENS / PARTICLES
   ===================================================================== */
export const tweens = [];
export function tween(d, fn, done, delay = 0) { tweens.push({ t: -delay, d, fn, done }); }
export function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; if (tw.t < 0) continue;
    const k = Math.min(1, tw.t / tw.d); tw.fn(k);
    if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}
export function pulse(o, a = .28, d = .2) { tween(d, k => o.scale.setScalar(1 + Math.sin(k * PI) * a)); }
export function popIn(o, d = .5) { o.scale.setScalar(.01); tween(d, k => o.scale.setScalar(Math.max(.01, easeOutBack(k)))); }
export const parts = [], partPool = [];
export const partGeo = new THREE.PlaneGeometry(.13, .2);
export const partMats = ['#ff5252', '#ffd23f', '#4cd964', '#4c9bff', '#c56cf0', '#ff9f43'].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
export function confetti(x, y, z, n = 36, spd = 1) {
  for (let i = 0; i < n; i++) {
    const m = partPool.pop() || new THREE.Mesh(partGeo, pick(partMats)); m.position.set(x, y, z); m.visible = true; scene.add(m);
    parts.push({ m, vx: rand(-3.5, 3.5) * spd, vy: rand(4, 8.5) * spd, vz: rand(-3.5, 3.5) * spd, rx: rand(-12, 12), ry: rand(-12, 12), life: rand(1.1, 1.7) });
  }
}
export const ringGeo = new THREE.RingGeometry(.6, .8, 40);
export function ringBurst(x, z, color = '#ffffff', s = 3) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -PI / 2; m.position.set(x, .08, z); scene.add(m);
  tween(.55, k => { m.scale.setScalar(.5 + k * s); m.material.opacity = .9 * (1 - k); }, () => { scene.remove(m); m.material.dispose(); });
}
export function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i], m = p.m; p.vy -= 16 * dt;
    m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z += p.vz * dt;
    if (m.position.y < .05) { m.position.y = .05; p.vx *= .85; p.vz *= .85; p.vy = 0; p.rx *= .8; p.ry *= .8; }
    m.rotation.x += p.rx * dt; m.rotation.y += p.ry * dt; p.life -= dt;
    if (p.life <= 0) { scene.remove(m); partPool.push(m); parts.splice(i, 1); }
  }
}

/* =====================================================================
   STACK (visual stacking, no physics)
   ===================================================================== */
export class Stack {
  constructor(parent, o = {}) {
    this.anchor = new THREE.Group(); if (o.pos) this.anchor.position.copy(o.pos); parent.add(this.anchor);
    this.items = []; this.incoming = 0; this.res = 0; this.type = o.type || null; this.capF = o.cap ?? 99;
    const gr = o.grid || {}; this.cols = gr.cols || 1; this.rows = gr.rows || 1; this.gx = gr.gx || .7; this.gz = gr.gz || .7;
    this.sway = !!o.sway; this.lx = 0; this.lz = 0; this.pendingType = null;
  }
  get cap() { return typeof this.capF === 'function' ? this.capF() : this.capF; }
  get n() { return this.items.length; }
  curType() { return this.type || (this.items.length ? this.items[0].userData.type : (this.incoming > 0 ? this.pendingType : null)); }
  free() { return this.cap - this.items.length - this.incoming; }
  canTake(t) { if (this.free() <= 0) return false; if (this.type) return this.type === t; const c = this.curType(); return !c || c === t; }
  slot(i, t, out) {
    const per = this.cols * this.rows, L = Math.floor(i / per), r = i % per, cx = r % this.cols, cz = Math.floor(r / this.cols);
    return out.set((cx - (this.cols - 1) / 2) * this.gx, L * ITEM[t].h, (cz - (this.rows - 1) / 2) * this.gz);
  }
  worldSlot(i, t, out) { this.slot(i, t, out); return this.anchor.localToWorld(out); }
  place(m, doPulse = true) {
    const t = m.userData.type; this.anchor.add(m); this.slot(this.items.length, t, m.position);
    m.rotation.set(0, (Math.random() - .5) * .35, 0); m.scale.setScalar(1); this.items.push(m);
    if (!this.incoming) this.pendingType = null;
    if (doPulse) pulse(m, .22, .16);
  }
  pop() { const m = this.items.pop(); if (!m) return null; m.updateWorldMatrix(true, false); scene.attach(m); if (!this.items.length && !this.incoming) this.pendingType = null; return m; }
  top(out) { if (this.items.length) return this.items[this.items.length - 1].getWorldPosition(out); return this.anchor.getWorldPosition(out); }
  clear() { for (const m of this.items) releaseItem(m); this.items.length = 0; }
  height() { const t = this.curType(); return t ? this.items.length * ITEM[t].h : 0; }
  updateSway(dt, fwd, turn) {
    this.lx = damp(this.lx, clamp(-turn * .0045, -.05, .05), 7, dt);
    this.lz = damp(this.lz, clamp(-fwd * .0085, -.06, .06), 7, dt);
    for (let i = 0; i < this.items.length; i++) {
      const m = this.items[i], rate = Math.max(4.5, 22 - i * .9);
      m.position.x = damp(m.position.x, this.lx * i, rate, dt);
      m.position.z = damp(m.position.z, this.lz * i, rate, dt);
    }
  }
}
// flights: item arcs from one place to a stack / point
export const flights = [];
export const _fv = V();
export function launch(m, target, o = {}) {
  const f = { m, target, t: 0, dur: o.dur || .3, arc: o.arc ?? .8, from: m.position.clone(), k: 0, done: o.done, ry: m.rotation.y, delay: o.delay || 0, spin: o.spin ?? 1 };
  if (target instanceof Stack) { f.k = target.incoming; target.incoming++; if (!target.items.length) target.pendingType = m.userData.type; }
  flights.push(f); return f;
}
export function transfer(from, to, o = {}) { const m = from.pop(); if (!m) return null; launch(m, to, Object.assign({ dur: .26, arc: .7 }, o)); return m; }
export function updateFlights(dt) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.t = Math.min(1, f.t + dt / f.dur); const t = f.t;
    if (f.target instanceof Stack) f.target.worldSlot(f.target.items.length + f.k, f.m.userData.type, _fv); else f.target.pos(_fv);
    f.m.position.lerpVectors(f.from, _fv, easeInOut(t)); f.m.position.y += Math.sin(PI * t) * f.arc;
    f.m.rotation.y = f.ry + t * PI * f.spin;
    if (t >= 1) {
      flights.splice(i, 1);
      if (f.target instanceof Stack) {
        const s = f.target; s.incoming--;
        for (const g of flights) if (g.target === s && g.k > f.k) g.k--;
        s.place(f.m);
      }
      f.done && f.done(f.m);
    }
  }
}
