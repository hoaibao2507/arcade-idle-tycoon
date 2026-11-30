import { THREE } from './three.js';
import { angDamp, damp, lerp, mat, PI, pick, TAU, time, V } from './core.js';
/* =====================================================================
   CHARACTERS
   ===================================================================== */
export const HG = {
  leg: new THREE.CapsuleGeometry(.085, .26, 4, 8), shoe: new THREE.BoxGeometry(.15, .08, .24),
  torso: new THREE.CapsuleGeometry(.23, .3, 4, 12), head: new THREE.SphereGeometry(.24, 18, 14), eye: new THREE.SphereGeometry(.036, 8, 6),
  arm: new THREE.CapsuleGeometry(.065, .28, 4, 8), hand: new THREE.SphereGeometry(.075, 10, 8),
  hair: new THREE.SphereGeometry(.255, 16, 10, 0, TAU, 0, PI * .55), capTop: new THREE.SphereGeometry(.255, 16, 8, 0, TAU, 0, PI / 2),
  brim: new THREE.CylinderGeometry(.2, .2, .03, 16), chef: new THREE.CylinderGeometry(.2, .17, .26, 14), puff: new THREE.SphereGeometry(.24, 14, 10),
  top: new THREE.CylinderGeometry(.19, .19, .34, 16), topBrim: new THREE.CylinderGeometry(.3, .3, .03, 16),
  apron: new THREE.BoxGeometry(.36, .42, .04), tie: new THREE.BoxGeometry(.07, .28, .03), cheek: new THREE.SphereGeometry(.04, 8, 6),
  pack: new THREE.BoxGeometry(.36, .42, .2), strap: new THREE.BoxGeometry(.05, .4, .02), badge: new THREE.CylinderGeometry(.045, .045, .02, 10),
};
/* Mỗi bộ phận cử động cùng nhau (chân+giày, thân+tạp dề+cà vạt, đầu+mắt+tóc/mũ) là MỘT mesh tô màu theo đỉnh
   (vertex color) -> mỗi nhân vật vẽ ~10 lần thay vì ~17, hình dáng & màu y hệt bản ghép từng khối. */
const HMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
const _M4 = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _S = new THREE.Vector3(), _T = new THREE.Vector3();
// p: [geometry, x, y, z, rx, sx, sy, sz] -> geometry không index đã đặt đúng vị trí
function placed([g, x = 0, y = 0, z = 0, rx = 0, sx = 1, sy = 1, sz = 1]) {
  const o = g.index ? g.toNonIndexed() : g.clone(); o.deleteAttribute('uv');
  _M4.compose(_T.set(x, y, z), _Q.setFromEuler(_E.set(rx, 0, 0)), _S.set(sx, sy, sz)); o.applyMatrix4(_M4); return o;
}
// khuôn: gộp các phần, nhớ số đỉnh từng phần để tô màu
function tpl(parts) {
  const gs = parts.map(placed), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), counts = [];
  let k = 0; for (const g of gs) { const c = g.attributes.position.count; P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); counts.push(c); k += c; g.dispose(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.computeBoundingSphere();
  return { geo, counts, n };
}
let TPL = null;
function templates() {
  if (TPL) return TPL;
  const eyes = [[HG.eye, -.085, .03, .215], [HG.eye, .085, .03, .215]];
  const hats = {
    hair: [[HG.hair, 0, .02, -.01, -.3]],
    cap: [[HG.capTop, 0, .03, 0], [HG.brim, 0, .05, .17, 0, 1, 1, 1.1]],
    chef: [[HG.chef, 0, .3, 0], [HG.puff, 0, .46, 0, 0, 1, .7, 1]],
    chef2: [[HG.chef, 0, .38, 0, 0, 1.08, 1.6, 1.08], [HG.puff, 0, .62, 0, 0, 1.15, .85, 1.15]],   // mũ bếp trưởng cao
    top: [[HG.top, 0, .36, 0], [HG.topBrim, 0, .2, 0]],
    none: [],
  };
  TPL = { leg: tpl([[HG.leg, 0, -.2, 0], [HG.shoe, 0, -.43, .04]]), body: {}, head: {} };
  TPL.packs = [null, [HG.pack, 0, .95, -.27, 0, .85, .85, .8], [HG.pack, 0, .98, -.3], [HG.pack, 0, 1.0, -.31, 0, 1.08, 1.08, 1.08]];
  for (const k in hats) TPL.head[k] = tpl([[HG.head], ...eyes, ...hats[k]]);
  return TPL;
}
const _C = new THREE.Color();
// gán khuôn + màu cho 1 mesh (dùng lại mảng màu nếu cùng khuôn)
function paint(m, t, colors) {
  let g = m.geometry;
  if (!g || g.userData.tpl !== t) {
    if (g && g.userData.tpl) g.dispose();
    g = new THREE.BufferGeometry(); g.setAttribute('position', t.geo.attributes.position); g.setAttribute('normal', t.geo.attributes.normal);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(t.n * 3), 3)); g.boundingSphere = t.geo.boundingSphere; g.userData.tpl = t; m.geometry = g;
  }
  const a = g.attributes.color.array; let k = 0;
  t.counts.forEach((c, i) => { _C.set(colors[i]); for (let j = 0; j < c; j++, k++) { a[k * 3] = _C.r; a[k * 3 + 1] = _C.g; a[k * 3 + 2] = _C.b; } });
  g.attributes.color.needsUpdate = true;
}
export function buildHuman() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const VM = () => { const m = new THREE.Mesh(undefined, HMAT); m.castShadow = true; m.receiveShadow = false; return m; };
  const h = { root, body, legs: [], arms: [], hands: [], legM: [], armM: [], phase: Math.random() * 6, carry: 0, sit: 0, seed: Math.random() * 10 };
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(.11 * s, .5, 0);
    const l = VM(); p.add(l); body.add(p); h.legs.push(p); h.legM.push(l);
  }
  h.bodyM = VM(); body.add(h.bodyM);
  const head = new THREE.Group(); head.position.y = 1.4; body.add(head); h.head = head;
  h.headM = VM(); head.add(h.headM);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(HG.cheek, mat('#ff9a9a', { op: .55 })); c.position.set(.14 * s, -.05, .18); head.add(c); }
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(.3 * s, 1.1, 0);
    const a = new THREE.Mesh(HG.arm, mat('#ffffff')); a.castShadow = true; a.position.y = -.19;
    const hd = new THREE.Mesh(HG.hand, mat('#ffffff')); hd.castShadow = true; hd.position.y = -.4;
    p.add(a, hd); body.add(p); h.arms.push(p); h.armM.push(a); h.hands.push(hd);
  }
  h.stack = new THREE.Group(); h.stack.position.set(0, .93, .4); body.add(h.stack);
  return h;
}
// thân: áo (+ tạp dề, cà vạt/khăn cổ, huy hiệu, balo) – khuôn tạo khi cần theo tổ hợp
function bodyTpl(ap, ti, ba, pk) {
  const T = templates(), key = `${ap}${ti}${ba}${pk}`;
  return T.body[key] || (T.body[key] = tpl([[HG.torso, 0, .9, 0, 0, 1, 1, .8], ...(ap ? [[HG.apron, 0, .78, .185]] : []), ...(ti ? [[HG.tie, 0, 1.0, .19]] : []),
    ...(ba ? [[HG.badge, -.11, 1.07, .2, PI / 2]] : []), ...(pk ? [T.packs[pk], [HG.strap, -.12, 1.0, .175], [HG.strap, .12, 1.0, .175]] : [])]));
}
const PACK_COL = [null, '#8d6e63', '#1e88e5', '#ffc400'];
export function dress(h, o) {
  const T = templates(), shirt = o.shirt, skin = o.skin;
  h.legM.forEach(m => paint(m, T.leg, [o.pants, o.shoe || '#2b2b2b']));
  const ap = o.apron ? 1 : 0, ti = o.tie ? 1 : 0, ba = o.badge ? 1 : 0, pk = Math.min(3, o.pack | 0), bc = [shirt];
  if (ap) bc.push(o.apron === true ? '#ffffff' : (o.apron || '#ffffff')); if (ti) bc.push(o.tie); if (ba) bc.push('#ffc400');
  if (pk) bc.push(PACK_COL[pk], '#4e342e', '#4e342e');
  paint(h.bodyM, bodyTpl(ap, ti, ba, pk), bc);
  const hat = ['hair', 'cap', 'chef', 'chef2', 'top'].includes(o.hat) ? o.hat : 'none';
  const hc = hat === 'hair' ? [o.hairColor || '#3b2416'] : hat === 'cap' ? [o.hatColor || '#2980b9', o.hatColor || '#2980b9'] : hat === 'chef' || hat === 'chef2' ? ['#ffffff', '#ffffff'] : hat === 'top' ? [o.hatColor || '#222222', o.hatColor || '#222222'] : [];
  paint(h.headM, T.head[hat], [skin, '#222222', '#222222', ...hc]);
  const sm = mat(shirt), km = mat(skin); h.armM.forEach(m => m.material = sm); h.hands.forEach(m => m.material = km);
  h.hands.forEach(m => m.scale.setScalar(1)); h.root.scale.setScalar(o.scale || 1); h.root.rotation.set(0, 0, 0); h.sit = 0; h.carry = 0;
}
export function animHuman(h, dt, spd, carry, mode = 'walk') {
  const amp = Math.min(1, spd);
  h.sit = damp(h.sit, mode === 'sit' ? 1 : 0, 10, dt);
  if (amp > .03 && mode !== 'board') h.phase += dt * (5 + 7 * amp);
  const s = Math.sin(h.phase);
  h.carry = damp(h.carry, carry ? 1 : 0, 12, dt);
  const board = mode === 'board';
  const legSw = board ? 0 : s * .8 * amp;
  h.legs[0].rotation.x = lerp(legSw, -1.5, h.sit); h.legs[1].rotation.x = lerp(-legSw, -1.5, h.sit);
  h.legs[0].rotation.z = board ? -.16 : 0; h.legs[1].rotation.z = board ? .16 : 0;
  const bob = board ? .13 + Math.sin(time * 9) * .01 : Math.abs(Math.cos(h.phase)) * .06 * amp + Math.sin(time * 2.2 + h.seed) * .008;
  h.body.position.y = lerp(bob, -.07, h.sit);
  const armSw = -s * .6 * amp * (board ? .2 : 1);
  for (let i = 0; i < 2; i++) {
    const a = h.arms[i], sw = i ? armSw : -armSw;
    a.rotation.x = lerp(lerp(sw, -.9, h.sit), -1.32 + s * .04 * amp, h.carry);
    a.rotation.z = lerp(i ? .07 : -.07, i ? -.16 : .16, h.carry) + (board ? (i ? .5 : -.5) * (1 - h.carry) : 0);
  }
  h.body.rotation.x = board ? -.04 : .07 * amp;
  h.head.rotation.z = Math.sin(time * 1.3 + h.seed) * .03;
}
export const humanPool = [];
export function getHuman(o) { const h = humanPool.pop() || buildHuman(); dress(h, o); return h; }
export function freeHuman(h) { if (h.root.parent) h.root.parent.remove(h.root); h.stack.clear?.(); humanPool.push(h); }
export const SKINS = ['#f6d0b1', '#eab38f', '#c98e62', '#a0694a', '#f3c7a5', '#7d4e35'];
export const SHIRTS = ['#3498db', '#9b59b6', '#1abc9c', '#f39c12', '#e67e22', '#16a085', '#8e44ad', '#d35400', '#27ae60', '#f1c40f', '#e84393', '#00b894', '#6c5ce7', '#fd79a8'];
export const HAIRS = ['#2d1b0e', '#5a3a1e', '#1b1b1b', '#b5651d', '#e3b04b', '#7a2e1a', '#9a9a9a'];
export const PANTS = ['#2c3e50', '#34495e', '#3d3d5c', '#5d4037', '#455a64', '#1e3a5f', '#6d4c41'];
export function randomOutfit(vip) {
  if (vip) return { skin: pick(SKINS), shirt: pick(['#2d3436', '#4b2d5e', '#1f2b48', '#5b1f2b']), pants: '#1e1e24', hat: Math.random() < .6 ? 'top' : 'hair', hatColor: '#1e1e24', hairColor: pick(HAIRS), tie: '#d4af37', shoe: '#111' };
  return { skin: pick(SKINS), shirt: pick(SHIRTS), pants: pick(PANTS), hat: Math.random() < .3 ? 'cap' : 'hair', hatColor: pick(SHIRTS), hairColor: pick(HAIRS) };
}

export class Walker {
  constructor(S, h, speed) { this.S = S; this.h = h; this.pos = h.root.position; this.speed = speed; this.path = []; this.pi = 0; this.arrived = true; this.dest = V(); this.facing = h.root.rotation.y; this.cur = 0; this.mode = 'walk'; }
  goTo(x, z) { this.dest.set(x, 0, z); this.path = this.S.nav.find(this.pos.x, this.pos.z, x, z); this.pi = 0; this.arrived = this.path.length === 0; }
  repath() { if (!this.arrived) this.goTo(this.dest.x, this.dest.z); }
  faceTo(a, dt) { this.facing = angDamp(this.facing, a, 8, dt); }
  update(dt, carrying) {
    let moving = false;
    if (!this.arrived) {
      const p = this.path[this.pi];
      if (!p) this.arrived = true;
      else {
        const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), step = this.speed * dt;
        if (d <= step) { this.pos.x = p.x; this.pos.z = p.z; this.pi++; if (this.pi >= this.path.length) this.arrived = true; }
        else { this.pos.x += dx / d * step; this.pos.z += dz / d * step; }
        if (d > .02) this.facing = angDamp(this.facing, Math.atan2(dx, dz), 12, dt);
        moving = true;
      }
    }
    this.cur = damp(this.cur, moving ? 1 : 0, 10, dt);
    this.h.root.rotation.y = this.facing;
    animHuman(this.h, dt, this.cur * Math.min(1.1, this.speed / 3.6), carrying, this.mode);
  }
}
