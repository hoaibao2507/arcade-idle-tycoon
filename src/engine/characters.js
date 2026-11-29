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
};
export function buildHuman() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const M = g => { const m = new THREE.Mesh(g, mat('#ffffff')); m.castShadow = true; return m; };
  const h = { root, body, legs: [], arms: [], hands: [], legM: [], shoeM: [], armM: [], phase: Math.random() * 6, carry: 0, sit: 0, seed: Math.random() * 10 };
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(.11 * s, .5, 0);
    const l = M(HG.leg); l.position.y = -.2; const sh = M(HG.shoe); sh.position.set(0, -.43, .04);
    p.add(l, sh); body.add(p); h.legs.push(p); h.legM.push(l); h.shoeM.push(sh);
  }
  h.torso = M(HG.torso); h.torso.position.y = .9; h.torso.scale.set(1, 1, .8); body.add(h.torso);
  h.apron = M(HG.apron); h.apron.position.set(0, .78, .185); body.add(h.apron);
  h.tie = M(HG.tie); h.tie.position.set(0, 1.0, .19); body.add(h.tie);
  const head = new THREE.Group(); head.position.y = 1.4; body.add(head); h.head = head;
  h.headM = M(HG.head); head.add(h.headM);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(HG.eye, mat('#222222')); e.position.set(.085 * s, .03, .215); head.add(e);
    const c = new THREE.Mesh(HG.cheek, mat('#ff9a9a', { op: .55 })); c.position.set(.14 * s, -.05, .18); head.add(c);
  }
  h.hair = M(HG.hair); h.hair.position.set(0, .02, -.01); h.hair.rotation.x = -.3; head.add(h.hair);
  h.cap = new THREE.Group(); const ct = M(HG.capTop); ct.position.y = .03; const br = M(HG.brim); br.position.set(0, .05, .17); br.scale.set(1, 1, 1.1); h.cap.add(ct, br); h.capParts = [ct, br]; head.add(h.cap);
  h.chef = new THREE.Group(); const cb = M(HG.chef); cb.position.y = .3; const cp = M(HG.puff); cp.position.y = .46; cp.scale.set(1, .7, 1); h.chef.add(cb, cp); h.chefParts = [cb, cp]; head.add(h.chef);
  h.topHat = new THREE.Group(); const tt = M(HG.top); tt.position.y = .36; const tb = M(HG.topBrim); tb.position.y = .2; h.topHat.add(tt, tb); h.topParts = [tt, tb]; head.add(h.topHat);
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(.3 * s, 1.1, 0);
    const a = M(HG.arm); a.position.y = -.19; const hd = M(HG.hand); hd.position.y = -.4;
    p.add(a, hd); body.add(p); h.arms.push(p); h.armM.push(a); h.hands.push(hd);
  }
  h.stack = new THREE.Group(); h.stack.position.set(0, .93, .4); body.add(h.stack);
  return h;
}
export function dress(h, o) {
  const skin = mat(o.skin), shirt = mat(o.shirt), pants = mat(o.pants);
  h.legM.forEach(m => m.material = pants); h.shoeM.forEach(m => m.material = mat(o.shoe || '#2b2b2b'));
  h.torso.material = shirt; h.armM.forEach(m => m.material = shirt); h.hands.forEach(m => m.material = skin); h.headM.material = skin;
  h.apron.visible = !!o.apron; h.apron.material = mat(o.apron || '#ffffff');
  h.tie.visible = !!o.tie; if (o.tie) h.tie.material = mat(o.tie);
  h.hair.visible = o.hat === 'hair'; h.hair.material = mat(o.hairColor || '#3b2416');
  h.cap.visible = o.hat === 'cap'; h.capParts.forEach(m => m.material = mat(o.hatColor || '#2980b9'));
  h.chef.visible = o.hat === 'chef'; h.chefParts.forEach(m => m.material = mat('#ffffff'));
  h.topHat.visible = o.hat === 'top'; h.topParts.forEach(m => m.material = mat(o.hatColor || '#222222'));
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
