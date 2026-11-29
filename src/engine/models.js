import { THREE } from './three.js';
import { buildHuman, dress, SKINS } from './characters.js';
import { $, at, box, cyl, mat, mesh, PI, pick, PLANE, rbox, sph, textTex, time } from './core.js';
import { OUTFITS } from './data.js';
import { Producer } from './entities.js';
import { tick } from './game.js';
import { buildItem } from './stack.js';
/* =====================================================================
   MODELS
   ===================================================================== */
export const LEVEL_GOLD = '#c9a227';
export function progressBar(g, y, w = 1) {
  const bg = box(w + .06, .1, .1, '#2b2b2b'); bg.castShadow = false; at(bg, 0, y, 0); g.add(bg);
  const geo = new THREE.BoxGeometry(1, .07, .12); geo.translate(.5, 0, 0);
  const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#4cd964' })); fill.position.set(-w / 2, y, 0); fill.scale.x = .001; g.add(fill);
  return { bg, fill, w, set(k) { fill.scale.x = Math.max(.001, k * w); } };
}
// màu theo cấp: [gốc, tối hơn, tím, vàng] nếu theme không chỉ định
export function levelColors(c, list) { if (list) return list; const a = new THREE.Color(c), b = a.clone().multiplyScalar(.78); return [c, '#' + b.getHexString(), '#5e35b1', LEVEL_GOLD]; }
// gờ kim loại phía trước máy – nơi đặt chồng sản phẩm (Producer dùng toạ độ (0,.91,.92))
export function addLedge(g) { const ledge = rbox(1.3, .1, .56, .03, '#b8c4ca', { m: .4, r: .4 }); at(ledge, 0, .86, .92); g.add(ledge); return ledge; }

/* ---- Hợp đồng model của trạm (producer/converter) ----
   trả về { g: Group, bar: progressBar, setLevel(l), tick?(time, full), proc?: Object3D }
   Kích thước chuẩn: rộng 1.9, sâu ~1.4 (+ gờ phía trước), mặt trước hướng +z.            */

// Máy dạng tủ đứng (máy nước, máy cà phê, máy kem…)
export function buildMachine(o = {}) {
  const g = new THREE.Group(), cols = levelColors(o.color || '#e53935', o.levelColors);
  const body = rbox(1.4, 1.75, 1.0, .1, mat(cols[0])); body.material = body.material.clone(); at(body, 0, .875, -.2); g.add(body);
  if (o.label) { const panel = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex(o.label, 256, 128, o.panel || '#ffffff', o.labelColor || cols[0], o.labelSize || 70) })); panel.scale.set(1.05, .5, 1); at(panel, 0, 1.4, .305); g.add(panel); }
  for (const x of [-.35, 0, .35]) g.add(at(cyl(.05, .04, .16, '#9e9e9e'), x, 1.0, .25));
  addLedge(g); g.add(at(box(1.2, .06, .3, '#424242'), 0, .5, .32));
  const bar = progressBar(g, 2.15, 1.0);
  return { g, base: body, bar, setLevel(l) { body.material.color.set(cols[l]); } };
}
// Tủ kính trưng bày (bánh ngọt, kem…): 2 kệ, trang trí bằng chính item
export function buildDisplayCase(o = {}) {
  const g = new THREE.Group(), cols = levelColors(o.color || '#f8a5c2', o.levelColors);
  const body = rbox(1.4, 1.6, 1.0, .1, mat(cols[0])); body.material = body.material.clone(); at(body, 0, .8, -.2); g.add(body);
  const glass = mesh(PLANE, new THREE.MeshStandardMaterial({ color: '#d6f3ff', transparent: true, opacity: .55, roughness: .1 }), false); glass.scale.set(1.1, 1.0, 1); at(glass, 0, 1.0, .305); g.add(glass);
  for (const y of [.65, 1.05]) { g.add(at(box(1.1, .04, .6, '#ffffff'), 0, y, -.05)); if (o.item) for (const x of [-.32, 0, .32]) { const it = buildItem(o.item); at(it, x, y + .02, 0); it.scale.setScalar(.8); g.add(it); } }
  addLedge(g);
  const bar = progressBar(g, 2.05, 1.0);
  return { g, base: body, bar, setLevel(l) { body.material.color.set(cols[l]); } };
}
// Bàn chế biến cho converter: input bên trái, output bên phải, item đang làm ở giữa (proc)
export function buildWorkbench(o = {}) {
  const g = new THREE.Group(), cols = levelColors(o.color || '#deb887', o.levelColors);
  const top = rbox(2.2, .12, 1.0, .04, mat(cols[0])); top.material = top.material.clone(); at(top, 0, .84, 0); g.add(top);
  for (const x of [-1, 1]) for (const z of [-.4, .4]) g.add(at(box(.08, .8, .08, '#8d6e63'), x, .4, z));
  if (o.decor !== false) { g.add(at(box(.6, .07, .42, o.decorColor || '#c99556'), 0, .93, -.28)); g.add(at(box(.6, .07, .42, o.decorColor2 || '#d9a766'), 0, .99, -.28)); }
  const proc = buildItem(o.output); at(proc, 0, .9, .12); proc.visible = false; g.add(proc);
  const bar = progressBar(g, 1.75, 1.2);
  return { g, base: top, proc, bar, setLevel(l) { top.material.color.set(cols[l]); } };
}
// Chọn model cho trạm từ khai báo của theme
export function makeStationModel(st, def) {
  const m = st.model;
  if (typeof m === 'function') return m(def, st);
  const o = Object.assign({}, m, { item: def.item || st.item, output: def.output || st.output });
  if (o.type === 'display') return buildDisplayCase(o);
  if (o.type === 'workbench') return buildWorkbench(o);
  return buildMachine(o);
}
export function buildCounter(n, vip, trim) {
  const g = new THREE.Group(), Wd = 3.6;
  const base = rbox(Wd, .95, .9, .06, mat(vip ? '#4a3b5c' : '#b5713f')); base.material = base.material.clone(); at(base, 0, .475, 0); g.add(base);
  g.add(at(box(Wd - .1, .22, .03, vip ? '#d4af37' : trim), 0, .62, .46));
  g.add(at(rbox(Wd + .16, .08, 1.04, .03, vip ? '#f3ede2' : '#f6e3bf'), 0, .99, 0));
  const reg = new THREE.Group(); at(reg, Wd / 2 - .42, 1.03, -.05);
  reg.add(at(rbox(.52, .22, .42, .04, '#37474f'), 0, .11, 0));
  const scr = box(.4, .24, .04, '#263238'); at(scr, 0, .34, -.1); scr.rotation.x = .4; reg.add(scr);
  const glow = box(.34, .17, .01, '#4dd0e1', { e: '#4dd0e1', ei: .9 }); at(glow, 0, .345, -.125); glow.rotation.x = .4; reg.add(glow);
  g.add(reg);
  const slots = [];
  if (n === 1) slots.push({ x: -.45, y: 1.03, z: 0, cols: 2 }); else for (let i = 0; i < n; i++) slots.push({ x: -1.25 + i * .78, y: 1.03, z: 0, cols: 1 });
  return { g, slots, base, setLevel(l) { if (!vip) base.material.color.set(['#b5713f', '#8d5a3b', '#546e7a', '#b8902c'][l]); } };
}
export function buildBooth(signText, trim, n) {
  const g = new THREE.Group();
  const base = rbox(1.4, 1.0, 1.0, .05, mat('#eceff1')); base.material = base.material.clone(); at(base, 0, .5, 0); g.add(base);
  g.add(at(rbox(1.5, .08, 1.1, .03, '#cfd8dc'), 0, 1.04, 0));
  for (const x of [-.7, .7]) g.add(at(box(.09, 1.4, .09, '#90a4ae'), x, 1.75, .45));
  g.add(at(rbox(1.8, .12, 1.5, .04, trim), 0, 2.48, .2));
  const aw = box(1.8, .05, .9, '#ffffff'); at(aw, 0, 2.28, 1.05); aw.rotation.x = .35; g.add(aw);
  for (let i = 0; i < 4; i++) { const s = box(.22, .055, .9, trim); at(s, -.675 + i * .45, 2.285, 1.05); s.rotation.x = .35; g.add(s); }
  const sign = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex(signText || 'SHOP', 320, 96, '#ffffff', trim, 50), transparent: true }), false);
  sign.scale.set(1.5, .45, 1); sign.rotation.y = 0; at(sign, 0, 2.8, .2); g.add(sign);
  const slots = n === 1 ? [{ x: 0, y: 1.08, z: 0, cols: 2 }] : [{ x: -.35, y: 1.08, z: 0, cols: 1 }, { x: .35, y: 1.08, z: 0, cols: 1 }];
  return { g, slots, base, setLevel(l) { base.material.color.set(['#eceff1', '#b3e5fc', '#c5e1a5', '#ffe082'][l]); } };
}
export function buildTable(vip) {
  const g = new THREE.Group();
  g.add(at(cyl(.55, .55, .07, vip ? '#f5f0e6' : '#ffffff', 26), 0, .74, 0));
  if (vip) g.add(at(cyl(.57, .57, .03, '#8e2443', 26), 0, .72, 0));
  g.add(at(cyl(.06, .06, .7, '#555555', 8), 0, .37, 0)); g.add(at(cyl(.3, .3, .04, '#555555', 16), 0, .02, 0));
  for (const s of [-1, 1]) {
    const c = new THREE.Group(); at(c, .95 * s, 0, 0); g.add(c);
    c.add(at(rbox(.5, .08, .5, .03, vip ? '#8e2443' : '#e67e22'), 0, .45, 0));
    c.add(at(rbox(.08, .55, .5, .03, vip ? '#8e2443' : '#e67e22'), .22 * s, .72, 0));
    c.add(at(cyl(.04, .04, .42, '#444444', 6), 0, .21, 0));
  }
  return { g };
}
export function buildTrashCan() {
  const g = new THREE.Group();
  g.add(at(cyl(.36, .3, .8, '#2e9e57', 18), 0, .4, 0)); g.add(at(cyl(.37, .37, .06, '#1e6e3c', 18), 0, .62, 0));
  const lid = new THREE.Group(); at(lid, 0, .82, -.36); g.add(lid);
  lid.add(at(cyl(.39, .39, .07, '#1e6e3c', 18), 0, 0, .36)); lid.add(at(box(.2, .06, .06, '#145a30'), 0, .06, .36));
  return { g, lid };
}
export function buildCar(color) {
  const g = new THREE.Group(), w = [];
  g.add(at(rbox(1.55, .55, 2.8, .16, color, { r: .35, m: .2 }), 0, .55, 0));
  g.add(at(rbox(1.35, .5, 1.45, .14, '#cfe8f7', { r: .1, m: .3 }), 0, 1.02, -.15));
  g.add(at(rbox(1.38, .07, 1.2, .03, color, { r: .35, m: .2 }), 0, 1.29, -.15));
  for (const x of [-.75, .75]) for (const z of [-.9, .9]) { const wh = cyl(.31, .31, .24, '#222222', 14); wh.rotation.z = PI / 2; at(wh, x, .31, z); g.add(wh); w.push(wh); }
  for (const x of [-.5, .5]) { g.add(at(box(.28, .12, .04, '#fff7cc', { e: '#fff3a0', ei: .7 }), x, .62, 1.41)); g.add(at(box(.26, .1, .04, '#ff3b3b', { e: '#ff2020', ei: .5 }), x, .62, -1.41)); }
  return { g, wheels: w };
}
export function buildBike() {
  const g = new THREE.Group(), w = [];
  g.add(at(rbox(.42, .38, 1.25, .1, '#2ecc71', { r: .4 }), 0, .52, 0));
  g.add(at(rbox(.36, .1, .5, .04, '#333'), 0, .76, -.18));
  g.add(at(box(.06, .55, .06, '#777'), 0, .9, .52)); g.add(at(box(.6, .05, .05, '#333'), 0, 1.16, .52));
  for (const z of [-.5, .55]) { const wh = cyl(.26, .26, .12, '#222222', 14); wh.rotation.z = PI / 2; at(wh, 0, .26, z); g.add(wh); w.push(wh); }
  g.add(at(rbox(.62, .55, .55, .06, '#e03131'), 0, 1.15, -.55));
  const rider = buildHuman(); dress(rider, Object.assign({ skin: pick(SKINS) }, OUTFITS.rider));
  rider.legs.forEach(l => l.rotation.x = -1.35); rider.arms.forEach(a => a.rotation.x = -1.2); at(rider.root, 0, .3, -.12); g.add(rider.root);
  return { g, wheels: w };
}
export function buildVan() {
  const g = new THREE.Group(), w = [];
  g.add(at(rbox(1.7, 1.4, 3.3, .18, '#ffffff', { r: .4 }), 0, 1.0, 0));
  g.add(at(box(1.72, .3, 3.0, '#27ae60'), 0, .95, -.1));
  g.add(at(rbox(1.5, .55, .1, .04, '#9ad1f5'), 0, 1.35, 1.63));
  const sign = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex('$ CASH', 256, 96, '#ffd23f', '#1f8a43', 56) }), false); sign.scale.set(1.6, .6, 1); sign.rotation.y = -PI / 2; at(sign, -.87, 1.35, -.2); g.add(sign);
  const sign2 = sign.clone(); sign2.rotation.y = PI / 2; sign2.position.x = .87; g.add(sign2);
  for (const x of [-.8, .8]) for (const z of [-1.05, 1.05]) { const wh = cyl(.34, .34, .26, '#222222', 14); wh.rotation.z = PI / 2; at(wh, x, .34, z); g.add(wh); w.push(wh); }
  return { g, wheels: w };
}
export function buildTree(r, s = 1) {
  const g = new THREE.Group();
  g.add(at(cyl(.12 * s, .16 * s, 1.1 * s, '#8d5a3b', 7), 0, .55 * s, 0));
  const c = pick(['#5fbf4f', '#4caf50', '#6cc35a', '#3e9f45']);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true });
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.IcosahedronGeometry((.75 - i * .15) * s, 0), m); at(b, (r() - .5) * .3, (1.3 + i * .55) * s, (r() - .5) * .3); b.rotation.set(r() * 3, r() * 3, 0); g.add(b); }
  return g;
}
export function buildLamp() {
  const g = new THREE.Group(); g.add(at(cyl(.06, .08, 3, '#455a64', 8), 0, 1.5, 0)); g.add(at(box(.5, .08, .12, '#455a64'), .2, 2.98, 0));
  g.add(at(sph(.14, '#fff6c8', 10, 8, { e: '#ffe9a0', ei: .6 }), .4, 2.88, 0)); return g;
}
export function buildSkateboard() {
  const g = new THREE.Group(); g.add(at(rbox(.38, .06, 1.1, .03, '#ff7043'), 0, .12, 0));
  g.add(at(box(.3, .01, .9, '#263238'), 0, .156, 0));
  for (const x of [-.14, .14]) for (const z of [-.36, .36]) { const w = cyl(.065, .065, .06, '#ffd23f', 10); w.rotation.z = PI / 2; at(w, x, .065, z); g.add(w); }
  return g;
}
export function buildGlove() {
  const g = new THREE.Group(); g.add(at(rbox(.5, .5, .24, .1, '#ffd23f'), 0, .45, 0));
  for (let i = 0; i < 3; i++) g.add(at(rbox(.13, .3, .17, .06, '#ffd23f'), -.15 + i * .15, .8, 0));
  const th = rbox(.13, .26, .17, .06, '#ffd23f'); at(th, .3, .5, 0); th.rotation.z = -.6; g.add(th);
  g.add(at(rbox(.56, .17, .3, .05, '#ff5252'), 0, .18, 0)); return g;
}
export function buildFlame() {
  const g = new THREE.Group();
  g.add(at(mesh(new THREE.ConeGeometry(.36, .9, 12), mat('#ff6b1a', { e: '#ff4500', ei: .8 })), 0, .45, 0));
  g.add(at(mesh(new THREE.ConeGeometry(.22, .6, 10), mat('#ffd23f', { e: '#ffc400', ei: 1 })), 0, .36, .1));
  g.add(at(rbox(.7, .14, .5, .05, '#555'), 0, .02, 0)); return g;
}
export function buildGem() {
  const g = new THREE.Group(); const m = mesh(new THREE.OctahedronGeometry(.42, 0), new THREE.MeshStandardMaterial({ color: '#4dd0e1', metalness: .4, roughness: .15, emissive: '#1fa3b5', emissiveIntensity: .5, flatShading: true }));
  m.scale.set(1, 1.3, 1); at(m, 0, .55, 0); g.add(m); return g;
}
