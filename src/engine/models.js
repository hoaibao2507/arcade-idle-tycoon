import { THREE } from './three.js';
import { buildHuman, dress, SKINS } from './characters.js';
import { $, at, box, cyl, mat, mesh, PI, pick, PLANE, rbox, sph, textTex, time } from './core.js';
import { OUTFITS } from './data.js';
import { Producer } from './entities.js';
import { tick } from './game.js';
import { buildItem } from './stack.js';
import { mergeStatic } from './optimize.js';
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

/* ---- Diện mạo theo cấp ----
   tiers(g, [f1, f2, f3]): f_l(group) dựng thêm chi tiết của cấp l (cộng dồn: cấp 3 có cả chi tiết cấp 1, 2).
   Trả về hàm set(l) để bật/tắt. Dùng trong setLevel của model để nâng cấp THAY ĐỔI HÌNH DÁNG chứ không chỉ màu. */
export function tiers(g, builders) {
  const groups = [null, ...builders].map(b => { if (!b) return null; const t = new THREE.Group(); b(t); mergeStatic(t); t.visible = false; g.add(t); return t; });
  return l => groups.forEach((t, i) => { if (t) t.visible = i <= l; });
}
const GOLD = { m: .7, r: .25 }, CHROME = { m: .8, r: .2 };
// bộ chi tiết chung cho máy dạng hộp (rộng w, cao h, mặt trước ở z = fz, tâm thân máy ở z = cz)
export function boxTiers(g, w, h, fz, cz, accent = '#ffffff') {
  return tiers(g, [
    t => { t.add(at(box(w + .06, .12, .9, '#37474f'), 0, .06, cz)); for (const s of [-1, 1]) t.add(at(box(.05, h * .7, .5, accent), s * (w / 2 + .02), h * .5, cz)); t.add(at(box(w * .5, .16, .12, '#fff8e1', { e: '#ffe082', ei: .7 }), 0, h + .1, fz - .12)); },
    t => { t.add(at(rbox(w + .1, .1, 1.04, .03, '#cfd8dc', CHROME), 0, h + .02, cz)); t.add(at(box(w * .86, .05, .03, '#4dd0e1', { e: '#4dd0e1', ei: 1 }), 0, h * .32, fz + .01)); for (const s of [-1, 1]) t.add(at(cyl(.07, .07, .35, '#b0bec5', 10, CHROME), s * (w / 2 - .12), h + .22, cz - .2)); },
    t => { t.add(at(box(w + .14, .07, 1.08, '#d4af37', GOLD), 0, h + .1, cz)); for (const s of [-1, 1]) for (const z of [-1, 1]) t.add(at(box(.07, h, .07, '#d4af37', GOLD), s * (w / 2 + .02), h / 2, cz + z * .5)); t.add(at(mesh(new THREE.OctahedronGeometry(.16, 0), mat('#ffd23f', { e: '#ffb300', ei: .6 })), 0, h + .42, cz)); },
  ]);
}

// Máy dạng tủ đứng (máy nước, máy cà phê, máy kem…)
export function buildMachine(o = {}) {
  const g = new THREE.Group(), cols = levelColors(o.color || '#e53935', o.levelColors);
  const body = rbox(1.4, 1.75, 1.0, .1, mat(cols[0])); body.material = body.material.clone(); at(body, 0, .875, -.2); g.add(body);
  if (o.label) { const panel = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex(o.label, 256, 128, o.panel || '#ffffff', o.labelColor || cols[0], o.labelSize || 70) })); panel.scale.set(1.05, .5, 1); at(panel, 0, 1.4, .305); g.add(panel); }
  for (const x of [-.35, 0, .35]) g.add(at(cyl(.05, .04, .16, '#9e9e9e'), x, 1.0, .25));
  addLedge(g); g.add(at(box(1.2, .06, .3, '#424242'), 0, .5, .32));
  const tier = boxTiers(g, 1.4, 1.75, .3, -.2, o.accent || '#ffffff');
  const bar = progressBar(g, 2.15, 1.0);
  return { g, base: body, bar, setLevel(l) { body.material.color.set(cols[l]); tier(l); } };
}
// Tủ kính trưng bày (bánh ngọt, kem…): 2 kệ, trang trí bằng chính item
export function buildDisplayCase(o = {}) {
  const g = new THREE.Group(), cols = levelColors(o.color || '#f8a5c2', o.levelColors);
  const body = rbox(1.4, 1.6, 1.0, .1, mat(cols[0])); body.material = body.material.clone(); at(body, 0, .8, -.2); g.add(body);
  const glass = mesh(PLANE, new THREE.MeshStandardMaterial({ color: '#d6f3ff', transparent: true, opacity: .55, roughness: .1 }), false); glass.scale.set(1.1, 1.0, 1); at(glass, 0, 1.0, .305); g.add(glass);
  for (const y of [.65, 1.05]) { g.add(at(box(1.1, .04, .6, '#ffffff'), 0, y, -.05)); if (o.item) for (const x of [-.32, 0, .32]) { const it = buildItem(o.item); at(it, x, y + .02, 0); it.scale.setScalar(.8); g.add(it); } }
  addLedge(g);
  const tier = boxTiers(g, 1.4, 1.6, .3, -.2, o.accent || '#ffffff');
  const bar = progressBar(g, 2.05, 1.0);
  return { g, base: body, bar, setLevel(l) { body.material.color.set(cols[l]); tier(l); } };
}
// Bàn chế biến cho converter: input bên trái, output bên phải, item đang làm ở giữa (proc)
export function buildWorkbench(o = {}) {
  const g = new THREE.Group(), cols = levelColors(o.color || '#deb887', o.levelColors);
  const top = rbox(2.2, .12, 1.0, .04, mat(cols[0])); top.material = top.material.clone(); at(top, 0, .84, 0); g.add(top);
  for (const x of [-1, 1]) for (const z of [-.4, .4]) g.add(at(box(.08, .8, .08, '#8d6e63'), x, .4, z));
  if (o.decor !== false) { g.add(at(box(.6, .07, .42, o.decorColor || '#c99556'), 0, .93, -.28)); g.add(at(box(.6, .07, .42, o.decorColor2 || '#d9a766'), 0, .99, -.28)); }
  const proc = buildItem(o.output); at(proc, 0, .9, .12); proc.visible = false; g.add(proc);
  const tier = tiers(g, [
    t => { t.add(at(box(2.0, .05, .8, '#8d6e63'), 0, .3, 0)); for (const x of [-.6, -.2, .2, .6]) t.add(at(box(.3, .18, .3, '#d7a86e'), x, .42, 0)); },   // kệ dưới chứa đồ
    t => { t.add(at(box(2.0, .7, .05, '#eceff1'), 0, 1.25, -.48)); t.add(at(cyl(.02, .02, .6, '#78909c', 6), 0, 1.6, -.2)); t.add(at(cyl(.18, .1, .14, '#455a64', 12), 0, 1.3, -.05)); t.add(at(sph(.07, '#fff8e1', 8, 6, { e: '#ffe082', ei: 1 }), 0, 1.22, -.05)); },   // vách sau + đèn
    t => { t.add(at(rbox(2.3, .1, 1.08, .03, '#cfd8dc', CHROME), 0, .93, 0)); t.add(at(box(2.34, .05, .05, '#d4af37', GOLD), 0, .99, .53)); },   // mặt inox viền vàng
  ]);
  const bar = progressBar(g, 1.75, 1.2);
  return { g, base: top, proc, bar, setLevel(l) { top.material.color.set(cols[l]); tier(l); } };
}
// Bàn lắp ráp (assembler): khay nguyên liệu bên trái (2 hàng), sản phẩm đang ráp ở giữa, thành phẩm bên phải.
// Trả thêm: slots[] (chỗ từng loại nguyên liệu), procX, outX, W (bề rộng – để đặt ô bỏ/lấy hàng hai bên)
export function buildAssembly(o = {}) {
  const n = (o.inputs || []).length || 1, cols = Math.ceil(n / 2), W = 1.65 + cols * .75;
  const g = new THREE.Group(), lc = levelColors(o.color || '#c8a27a', o.levelColors);
  const top = rbox(W, .12, 1.0, .04, mat(lc[0])); top.material = top.material.clone(); at(top, 0, .84, 0); g.add(top);
  for (const x of [-W / 2 + .1, W / 2 - .1]) for (const z of [-.4, .4]) g.add(at(box(.09, .8, .09, o.legColor || '#6d4c41'), x, .4, z));
  g.add(at(box(W - .2, .06, .8, o.legColor || '#6d4c41'), 0, .2, 0));   // kệ dưới
  // giá treo dụng cụ phía sau
  g.add(at(box(W - .3, .7, .05, o.boardColor || '#e9d8bf'), 0, 1.25, -.48));
  for (let i = 0; i < 3; i++) { const x = -W / 2 + .5 + i * (W - 1) / 2; g.add(at(box(.06, .3, .03, '#455a64'), x, 1.3, -.44)); g.add(at(box(.2, .08, .05, o.toolColor || '#e53935'), x, 1.45, -.43)); }
  const slots = []; for (let i = 0; i < n; i++) slots.push({ x: -W / 2 + .45 + Math.floor(i / 2) * .75, z: i % 2 ? .28 : -.2 });
  const procX = -W / 2 + .45 + cols * .75 + .1, outX = W / 2 - .42;
  const proc = buildItem(o.output); at(proc, procX, .9, .12); proc.visible = false; g.add(proc);
  const tier = tiers(g, [
    t => { for (const x of [-W / 2 + .25, W / 2 - .25]) { t.add(at(box(.16, .14, .22, '#455a64'), x, .97, .38)); t.add(at(cyl(.02, .02, .3, '#90a4ae', 6), x, .97, .52)); } },   // ê-tô kẹp
    t => { t.add(at(cyl(.025, .025, .9, '#78909c', 6), W / 2 - .2, 1.3, -.4)); t.add(at(box(.5, .06, .06, '#78909c'), W / 2 - .42, 1.74, -.4)); t.add(at(cyl(.16, .08, .14, '#ffb300', 12), W / 2 - .65, 1.66, -.4)); },   // đèn kẹp bàn
    t => { t.add(at(box(W + .06, .05, .05, '#d4af37', GOLD), 0, .92, .52)); t.add(at(box(W + .06, .05, .05, '#d4af37', GOLD), 0, .92, -.52)); t.add(at(box(W - .3, .08, .06, '#d4af37', GOLD), 0, 1.62, -.47)); },   // viền vàng
  ]);
  const bar = progressBar(g, 1.85, 1.2);
  return { g, base: top, proc, bar, slots, procX, outX, W, setLevel(l) { top.material.color.set(lc[l]); tier(l); } };
}
// Bảng đơn đặt tiệc: bảng ghim đơn trên 2 cột + pallet phía trước để xếp hàng giao
export function buildOrderBoard(trim, n, title = 'ĐƠN ĐẶT TIỆC') {
  const g = new THREE.Group(), cols = ['#a1785a', '#8d6e63', '#607d8b', '#5d4037'];
  for (const x of [-1.0, 1.0]) g.add(at(box(.09, 2.1, .09, '#5d4037'), x, 1.05, -.45));
  const board = rbox(2.1, 1.1, .08, .03, mat(cols[0])); board.material = board.material.clone(); at(board, 0, 1.55, -.45); g.add(board);
  g.add(at(box(1.9, .9, .02, '#f5e6c8'), 0, 1.55, -.4));
  const notes = ['#ffffff', '#fff59d', '#b3e5fc', '#ffccbc', '#c8e6c9'];
  for (let i = 0; i < 6; i++) { const p = box(.34, .26, .015, notes[i % 5]); at(p, -.62 + (i % 3) * .62, 1.75 - Math.floor(i / 3) * .4, -.385); p.rotation.z = (i % 2 ? .08 : -.06); g.add(p); g.add(at(sph(.03, '#e53935', 6, 4), -.62 + (i % 3) * .62, 1.86 - Math.floor(i / 3) * .4, -.37)); }
  const sign = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex(title, 320, 72, trim, '#ffffff', 40) }), false); sign.scale.set(1.5, .34, 1); at(sign, 0, 2.27, -.4); g.add(sign);
  for (const z of [-.1, .35, .8]) g.add(at(box(1.7, .06, .3, '#c49a6c'), 0, .2, z));   // pallet gỗ
  for (const x of [-.7, 0, .7]) g.add(at(box(.14, .17, 1.2, '#a1785a'), x, .085, .35));
  const slots = []; for (let i = 0; i < n; i++) slots.push({ x: i % 2 ? .38 : -.38, z: Math.floor(i / 2) ? .62 : .1 });
  const tier = tiers(g, [
    t => { t.add(at(cyl(.02, .02, .5, '#455a64', 6), .85, 2.35, -.3)); t.add(at(cyl(.15, .07, .14, '#ffb300', 12), .85, 2.1, -.15)); t.add(at(sph(.06, '#fff8e1', 8, 6, { e: '#ffe082', ei: 1 }), .85, 2.02, -.15)); },
    t => { for (let i = 0; i < 3; i++) t.add(at(rbox(.42, .3, .42, .03, '#d9a766'), 1.35, .15 + i * .31, -.1 + (i % 2) * .05)); },
    t => { t.add(at(box(2.2, .06, .1, '#d4af37', GOLD), 0, 2.13, -.45)); t.add(at(box(2.2, .06, .1, '#d4af37', GOLD), 0, .97, -.45)); },
  ]);
  return { g, slots, setLevel(l) { board.material.color.set(cols[l]); tier(l); } };
}
/* Phòng ban (Phòng Tập & Thay Đồ / Phòng Nhân Sự): tường thấp có cửa ở phía +z, biển tên, đồ đạc bên trong.
   Trả về g + walls: [[cx, cz, w, d], ...] (toạ độ cục bộ) để làm vật cản. */
export function buildRoom(kind, w, d, trim, title, rot = 0) {
  const g = new THREE.Group(), H = 1.45, T = .12, DW = 1.35, walls = [], wm = mat('#f7f1e6'), tm = mat(trim);
  const seg = (x0, x1, z0, z1) => { const cw = x1 - x0, cd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; g.add(at(box(cw, H, cd, wm), cx, H / 2, cz)); g.add(at(box(cw + .02, .08, cd + .02, tm), cx, H + .04, cz)); walls.push([cx, cz, cw, cd]); };
  seg(-w / 2, w / 2, -d / 2, -d / 2 + T); seg(-w / 2, -w / 2 + T, -d / 2 + T, d / 2); seg(w / 2 - T, w / 2, -d / 2 + T, d / 2);
  seg(-w / 2 + T, -DW / 2, d / 2 - T, d / 2); seg(DW / 2, w / 2 - T, d / 2 - T, d / 2);
  const rug = mesh(PLANE, mat(kind === 'padP' ? '#b0bec5' : '#ffe0b2'), false); rug.rotation.x = -PI / 2; rug.scale.set(w - T * 2, d - T * 2, 1); at(rug, 0, .025, 0); g.add(rug);
  // biển tên luôn quay về phía camera (hướng +z của thế giới) dù phòng xoay hướng nào
  const sg = new THREE.Group(), sw = Math.min(Math.max(w, d), 2.6);
  const sign = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex(title, 448, 72, trim, '#ffffff', 34) }), false); sign.scale.set(sw, .42, 1); at(sign, 0, 0, .03); sg.add(sign);
  sg.add(at(box(sw + .1, .52, .05, '#455a64'), 0, 0, 0)); for (const x of [-sw / 2 + .1, sw / 2 - .1]) sg.add(at(box(.05, .5, .05, '#455a64'), x, -.45, 0));
  sg.rotation.y = -rot; at(sg, 0, H + .72, 0); g.add(sg);
  const bx = -w / 2 + T, ex = w / 2 - T, bz = -d / 2 + T;
  if (kind === 'padP') {
    for (let i = 0; i < 3; i++) { const x = bx + .3 + i * .46; g.add(at(box(.42, 1.15, .34, ['#5c6bc0', '#26a69a', '#ef5350'][i]), x, .575, bz + .18)); g.add(at(box(.3, .02, .01, '#263238'), x, .95, bz + .355)); g.add(at(box(.3, .02, .01, '#263238'), x, .9, bz + .355)); g.add(at(box(.04, .12, .02, '#cfd8dc'), x + .14, .6, bz + .36)); }
    g.add(at(box(.04, .85, .7, '#b3e5fc', { r: .1, m: .4 }), bx + .03, .95, .1));   // gương
    g.add(at(rbox(.36, .08, 1.0, .02, '#8d6e63'), ex - .25, .38, .2)); for (const z of [-.2, .6]) g.add(at(box(.3, .34, .06, '#5d4037'), ex - .25, .17, z));   // ghế dài
    for (const z of [-.45, -.2]) { const db = new THREE.Group(); db.add(at(cyl(.025, .025, .34, '#90a4ae', 6), 0, 0, 0)); db.children[0].rotation.z = PI / 2; db.add(at(cyl(.08, .08, .07, '#37474f', 10), -.17, 0, 0)); db.children[1].rotation.z = PI / 2; db.add(at(cyl(.08, .08, .07, '#37474f', 10), .17, 0, 0)); db.children[2].rotation.z = PI / 2; at(db, ex - .3, .1, z); g.add(db); }
  } else {
    g.add(at(box(1.0, .06, .55, '#8d6e63'), bx + .6, .74, bz + .35)); for (const x of [bx + .15, bx + 1.05]) for (const z of [bz + .12, bz + .58]) g.add(at(box(.05, .72, .05, '#5d4037'), x, .36, z));   // bàn
    g.add(at(box(.46, .3, .03, '#263238'), bx + .6, 1.0, bz + .2)); g.add(at(box(.4, .24, .01, '#4dd0e1', { e: '#4dd0e1', ei: .5 }), bx + .6, 1.0, bz + .22)); g.add(at(box(.06, .12, .06, '#455a64'), bx + .6, .82, bz + .2));
    g.add(at(rbox(.42, .08, .42, .03, '#37474f'), bx + .6, .46, bz + .85)); g.add(at(rbox(.42, .45, .07, .03, '#37474f'), bx + .6, .7, bz + 1.04)); g.add(at(cyl(.04, .04, .4, '#78909c', 6), bx + .6, .22, bz + .85));   // ghế
    g.add(at(box(.45, 1.0, .4, '#90a4ae'), ex - .3, .5, bz + .24)); for (const y of [.25, .55, .85]) g.add(at(box(.2, .03, .01, '#455a64'), ex - .3, y, bz + .445));   // tủ hồ sơ
    g.add(at(box(.9, .55, .03, '#a1785a'), (bx + ex) / 2 + .35, 1.15, bz + .02)); for (let i = 0; i < 4; i++) g.add(at(box(.18, .14, .01, ['#fff59d', '#ffffff', '#b3e5fc', '#ffccbc'][i]), (bx + ex) / 2 + .1 + (i % 2) * .4, 1.24 - Math.floor(i / 2) * .2, bz + .04));
  }
  mergeStatic(g);
  return { g, walls };
}
// Bục trưng bày (phòng trưng bày): đế tròn + biển tên món
export function buildPodium(trim, name) {
  const g = new THREE.Group(), cols = ['#f3ece2', '#e3f2fd', '#ede7f6', '#fff3c4'];
  const base = cyl(.72, .78, .2, cols[0], 28); base.material = base.material.clone(); at(base, 0, .1, 0); g.add(base);
  g.add(at(cyl(.8, .8, .05, trim, 28), 0, .025, 0));
  const rug = cyl(.6, .6, .02, '#ffffff', 28); at(rug, 0, .21, 0); g.add(rug);
  const plate = mesh(PLANE, new THREE.MeshStandardMaterial({ map: textTex(name || '', 256, 64, trim, '#ffffff', 34) }), false);
  plate.scale.set(.9, .22, 1); plate.rotation.x = -.5; at(plate, 0, .25, .78); g.add(plate);
  const tier = tiers(g, [
    t => { for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; t.add(at(sph(.04, '#fff8e1', 6, 4, { e: '#ffe082', ei: 1 }), Math.cos(a) * .76, .2, Math.sin(a) * .76)); } },
    t => { t.add(at(cyl(.03, .03, 1.6, '#455a64', 6), -.85, .8, -.6)); t.add(at(cyl(.12, .06, .2, '#263238', 10), -.75, 1.6, -.5)); },
    t => { t.add(at(cyl(.82, .82, .06, '#d4af37', 28, GOLD), 0, .06, 0)); },
  ]);
  return { g, top: .22, setLevel(l) { base.material.color.set(cols[l] || cols[0]); tier(l); } };
}
// Chọn model cho trạm từ khai báo của theme (extra: dữ liệu thêm, vd danh sách nguyên liệu của bàn lắp ráp)
export function makeStationModel(st, def, extra = {}) {
  const m = st.model;
  if (typeof m === 'function') return m(def, st, extra);
  const o = Object.assign({}, m, extra, { item: def.item || st.item, output: def.output || st.output });
  if (o.type === 'display') return buildDisplayCase(o);
  if (o.type === 'workbench') return buildWorkbench(o);
  if (o.type === 'assembly' || st.role === 'assembler') return buildAssembly(o);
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
  // quầy lớn dần theo cấp: kính chắn + bảng menu đứng → mặt đá + đèn thả → bảng menu LED + viền vàng
  const tier = tiers(g, [
    t => { t.add(at(box(Wd - .7, .38, .03, '#d6f3ff', { op: .45 }), -.2, 1.25, .38)); const st = new THREE.Group(); st.add(at(box(.05, .5, .05, '#5d4037'), 0, .25, 0)); st.add(at(box(.5, .4, .04, '#263238'), 0, .62, 0)); st.add(at(box(.42, .04, .045, '#ffd23f'), 0, .72, 0)); st.add(at(box(.42, .04, .045, '#ffffff'), 0, .6, 0)); at(st, -Wd / 2 - .35, 0, .3); t.add(st); },
    t => { t.add(at(rbox(Wd + .2, .06, 1.08, .03, vip ? '#f5f0e6' : '#eceff1', { r: .3 }), 0, 1.05, 0)); for (const x of [-Wd / 3, Wd / 3]) { t.add(at(cyl(.012, .012, 1.3, '#424242', 4), x, 2.2, 0)); t.add(at(cyl(.2, .08, .2, trim, 14), x, 1.5, 0)); t.add(at(sph(.07, '#fff8e1', 8, 6, { e: '#ffe082', ei: 1 }), x, 1.4, 0)); } },
    t => { t.add(at(box(Wd + .22, .05, .05, '#d4af37', GOLD), 0, .99, .52)); t.add(at(box(Wd + .22, .05, .05, '#d4af37', GOLD), 0, .2, .47)); const mb = new THREE.Group(); for (const x of [-1.1, 1.1]) mb.add(at(box(.06, 1.9, .06, '#37474f'), x, .95, 0)); mb.add(at(box(2.4, .75, .06, '#1a1a2e'), 0, 1.75, 0)); for (let i = 0; i < 3; i++) mb.add(at(box(.6, .5, .065, ['#ff7043', '#ffd23f', '#4dd0e1'][i], { e: ['#ff7043', '#ffd23f', '#4dd0e1'][i], ei: .5 }), -.75 + i * .75, 1.75, 0)); at(mb, 0, 0, -.75); t.add(mb); },
  ]);
  return { g, slots, base, setLevel(l) { if (!vip) base.material.color.set(['#b5713f', '#8d5a3b', '#546e7a', '#b8902c'][l]); tier(l); } };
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
  const tier = tiers(g, [
    t => { const mb = new THREE.Group(); mb.add(at(box(.06, 1.3, .06, '#37474f'), 0, .65, 0)); mb.add(at(box(.9, .6, .05, '#263238'), 0, 1.45, 0)); for (let i = 0; i < 3; i++) mb.add(at(box(.7, .08, .055, '#ffd23f'), 0, 1.3 + i * .14, 0)); at(mb, -1.1, 0, 1.0); t.add(mb); },
    t => { for (let i = 0; i < 6; i++) t.add(at(sph(.05, '#fff8e1', 6, 4, { e: '#ffe082', ei: 1 }), -.8 + i * .32, 2.38, .95)); t.add(at(rbox(1.9, .08, 1.6, .03, trim), 0, 2.62, .2)); },
    t => { t.add(at(box(1.84, .06, .06, '#d4af37', GOLD), 0, 2.55, .95)); t.add(at(box(1.6, .5, .04, '#ff4fa3', { e: '#ff4fa3', ei: .6 }), 0, 3.15, .18)); },
  ]);
  return { g, slots, base, setLevel(l) { base.material.color.set(['#eceff1', '#b3e5fc', '#c5e1a5', '#ffe082'][l]); tier(l); } };
}
// tier: 0 bàn nhựa tròn · 1 bàn gỗ vuông · 2 khăn trải ca-rô + lọ hoa · 3 khăn trắng, viền vàng, nến, ghế bọc nệm
export function buildTable(vip, tier = 0) {
  if (vip || tier > 0) return buildTableTier(vip ? 3 : tier, vip);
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
function buildTableTier(t, vip) {
  const g = new THREE.Group();
  const top = t === 1 ? rbox(1.1, .07, 1.1, .02, '#a1785a') : rbox(1.15, .07, 1.15, .02, '#ffffff'); at(top, 0, .74, 0); g.add(top);
  if (t === 2) { g.add(at(box(1.22, .02, 1.22, '#e53935'), 0, .785, 0)); for (let i = 0; i < 3; i++) { g.add(at(box(1.23, .021, .14, '#ffffff'), 0, .787, -.4 + i * .4)); g.add(at(box(.14, .022, 1.23, '#ffffff'), -.4 + i * .4, .788, 0)); } }
  if (t >= 3) { g.add(at(box(1.24, .2, 1.24, '#fafafa'), 0, .68, 0)); g.add(at(box(1.26, .03, 1.26, '#d4af37', GOLD), 0, .6, 0)); }
  for (const x of [-.45, .45]) for (const z of [-.45, .45]) g.add(at(box(.07, .72, .07, t === 1 ? '#6d4c41' : '#3e2723'), x, .36, z));
  if (t === 2) { g.add(at(cyl(.06, .05, .16, '#4fc3f7', 10), .3, .86, .3)); g.add(at(sph(.07, '#ff5252', 8, 6), .3, .97, .3)); }
  if (t >= 3) { g.add(at(cyl(.05, .07, .05, '#d4af37', 10, GOLD), .32, .8, .32)); g.add(at(cyl(.025, .025, .18, '#fffde7', 8), .32, .9, .32)); g.add(at(sph(.04, '#ffcc80', 8, 6, { e: '#ffb300', ei: 1 }), .32, 1.01, .32)); }
  const seatC = vip ? '#8e2443' : t === 1 ? '#8d6e63' : t === 2 ? '#c62828' : '#5d4037', backH = t >= 3 ? .8 : .55;
  for (const s of [-1, 1]) {
    const c = new THREE.Group(); at(c, .95 * s, 0, 0); g.add(c);
    c.add(at(rbox(.5, .1, .5, .03, seatC), 0, .46, 0));
    c.add(at(rbox(.08, backH, .5, .03, seatC), .22 * s, .46 + backH / 2, 0));
    for (const x of [-.18, .18]) for (const z of [-.18, .18]) c.add(at(box(.05, .42, .05, '#3e2723'), x, .21, z));
    if (t >= 3) c.add(at(box(.09, .04, .52, '#d4af37', GOLD), .22 * s, .46 + backH, 0));
  }
  mergeStatic(g);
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
const FOLIAGE = {};
export function buildTree(r, s = 1) {
  const g = new THREE.Group();
  g.add(at(cyl(.12 * s, .16 * s, 1.1 * s, '#8d5a3b', 7), 0, .55 * s, 0));
  const c = pick(['#5fbf4f', '#4caf50', '#6cc35a', '#3e9f45']);
  const m = FOLIAGE[c] || (FOLIAGE[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true }));   // dùng chung vật liệu -> gộp được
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
