/* =====================================================================
 THEME: NỘI THẤT — "Woody Home"
 Một xưởng nội thất lớn dần qua 5 giai đoạn. Ít máy, nhưng mỗi máy là một MÁY LỚN; độ khó nằm ở
 việc gom đủ NHIỀU LOẠI NGUYÊN LIỆU cho từng món, và nguyên liệu phải tốt dần khi nâng cấp nội thất.

 Vòng chơi:
   Người chơi đứng ô tím cạnh bục, chọn món trong catalog của phòng (khách, ngủ, bếp, làm việc, tắm…),
   rồi mới lắp. Mỗi phòng có nhiều món, giá khác nhau. Nâng cấp bục giữ món đang chọn nhưng đổi nguyên liệu tốt hơn.
   🚚 Xe tải chở nguyên liệu thô vào BẾN NHẬP HÀNG (cửa cuốn trên tường sau)
   → người chơi / thợ phụ bê tới MÁY LỚN:
        (máy chạy theo mẻ: đứng ô xanh ~0.6s để nạp, máy tự xử lý vài kiện)
        Máy cưa xẻ gỗ : gỗ thông → ván gỗ        · gỗ sồi → ván sồi bóng   (dây chuyền cao cấp, máy Lv3)
        Máy cán thép  : thép cuộn → khung thép    · inox    → khung inox
        Máy dệt       : bông      → vải bông      · kén tơ  → vải nhung
   → bê thành phẩm tới BỤC NỘI THẤT: đủ công thức thì thợ ráp món ngay trên bục
   → khách đi xem, lấy món, ra quầy trả tiền; mỗi món bán làm bục bẩn → LAU DỌN (ô xanh bên trái bục)
   → NÂNG CẤP NỘI THẤT (ô ⬆️ trước bục): món đẹp hơn, giá cao hơn, nhưng công thức cần nguyên liệu tốt hơn
      (cấp 1-2: nguyên liệu thường · cấp 3-4: nguyên liệu cao cấp – phải nâng cấp bến nhập & máy trước).

 Mặt bằng: tường sau ở z -13 (xưởng sâu 20m). Khu xưởng phía sau (sàn bê tông), phòng trưng bày phía trước (sàn gỗ).
 ===================================================================== */
import { defineTheme, ITEM, THREE, PI, TAU, RNG, mat, mesh, rbox, box, cyl, sph, at, ctex, stdMat, progressBar, tiers } from '../../engine/api.js';

const TX = {}, GEO = {}, M = {};

/* =====================================================================
   MÁY LỚN (W 3.6 × D 1.8): thân máy ở giữa, băng tải vào bên trái, băng tải ra bên phải
   ===================================================================== */
function bigMachine(colors, build) {
  const g = new THREE.Group(), W = 3.6, D = 1.8;
  const body = rbox(2.1, 1.45, 1.6, .08, mat(colors[0])); body.material = body.material.clone(); at(body, 0, .73, -.05); g.add(body);
  g.add(at(box(2.12, .16, 1.62, '#263238'), 0, .08, -.05));
  for (const s of [-1, 1]) {   // băng tải 2 bên
    const cx = s * 1.42;
    g.add(at(box(.74, .08, 1.75, '#37474f'), cx, .86, 0)); g.add(at(box(.7, .02, 1.7, '#212121'), cx, .91, 0));
    for (let i = 0; i < 4; i++) g.add(at(cyl(.035, .035, 1.7, '#90a4ae', 6).rotateX(PI / 2), cx - .27 + i * .18, .88, 0));
    for (const z of [-.75, .75]) g.add(at(box(.06, .82, .06, '#455a64'), cx + s * .3, .41, z));
  }
  const panel = new THREE.Group(); panel.add(at(box(.55, .4, .1, '#eceff1'), 0, 0, 0));
  for (let i = 0; i < 3; i++) panel.add(at(cyl(.04, .04, .05, ['#e53935', '#43a047', '#ffb300'][i], 8).rotateX(PI / 2), -.16 + i * .16, -.05, .06));
  panel.add(at(box(.4, .1, .02, '#4dd0e1', { e: '#4dd0e1', ei: .5 }), 0, .1, .06)); at(panel, .55, 1.0, .77); g.add(panel);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.0, .14), new THREE.MeshStandardMaterial({ map: TX.hazard })); at(stripe, 0, .24, .755); g.add(stripe);
  const extra = build(g);
  const tier = tiers(g, [
    t => { for (const x of [-.9, .9]) { t.add(at(cyl(.05, .05, .5, '#78909c', 6), x, 1.7, -.7)); t.add(at(sph(.09, '#ff7043', 8, 6, { e: '#ff7043', ei: .8 }), x, 1.98, -.7)); } },
    t => { t.add(at(rbox(.5, 1.1, .5, .08, '#eceff1', { m: .5, r: .3 }), -.8, 2.0, -.55)); t.add(at(box(.52, .06, .52, '#ffc400'), -.8, 2.0, -.55)); t.add(at(cyl(.05, .05, .6, '#90a4ae', 6), -.8, 2.8, -.55)); },
    t => { t.add(at(box(2.16, .06, .06, '#d4af37', { m: .7, r: .25 }), 0, 1.47, .77)); t.add(at(box(2.16, .06, .06, '#d4af37', { m: .7, r: .25 }), 0, .17, .77)); t.add(at(mesh(new THREE.OctahedronGeometry(.14, 0), mat('#ffd23f', { e: '#ffb300', ei: .6 })), .9, 2.0, .3)); },
  ]);
  const bar = progressBar(g, 2.55, 1.4);
  return { g, bar, W, D, y: .95, h: 2.7, setLevel(l) { body.material.color.set(colors[l] || colors[0]); tier(l); }, tick: extra.tick };
}
// Máy cưa xẻ gỗ: chụp lưỡi cưa vàng + lưỡi cưa tròn lớn, mùn cưa bay khi chạy
function buildSawmill() {
  return bigMachine(['#8d6e63', '#795548', '#5e35b1', '#c9a227'], g => {
    g.add(at(rbox(1.3, .5, 1.1, .08, '#f9a825'), -.2, 1.65, -.1));
    const blade = mesh(new THREE.CylinderGeometry(.55, .55, .04, 28), mat('#cfd8dc', { m: .75, r: .2 })); blade.rotation.x = PI / 2; at(blade, -.2, 1.55, .5); g.add(blade);
    const teeth = mesh(new THREE.TorusGeometry(.55, .035, 4, 28), mat('#78909c', { m: .6 })); blade.add(teeth); teeth.rotation.x = PI / 2;
    g.add(at(cyl(.07, .07, .2, '#455a64', 8).rotateX(PI / 2), -.2, 1.55, .42));
    const dust = new THREE.Group(); for (let i = 0; i < 6; i++) dust.add(box(.05, .05, .05, '#e8c48a')); at(dust, -.2, 1.1, .6); g.add(dust);
    return { tick(t, on) { blade.rotation.y += on ? .45 : .02; dust.visible = on; if (on) dust.children.forEach((p, i) => { const k = (t * 2.3 + i / 6) % 1; p.position.set(Math.sin(i * 2.1) * .5 * k, k * .5, k * .45); }); } };
  });
}
// Máy cán thép: 2 trục cán lớn quay, lò nung đỏ, tia lửa
function buildSteelmill() {
  return bigMachine(['#546e7a', '#455a64', '#5e35b1', '#c9a227'], g => {
    const rollers = [];
    for (const y of [1.55, 1.95]) { const r = cyl(.22, .22, 1.5, '#b0bec5', 18, { m: .8, r: .25 }); r.rotation.z = PI / 2; at(r, 0, y, .2); g.add(r); rollers.push(r); }
    for (const x of [-.85, .85]) g.add(at(box(.18, 1.0, .5, '#37474f'), x, 1.75, .2));
    const glow = box(.9, .25, .5, '#ff6d00', { e: '#ff3d00', ei: .2 }); glow.material = glow.material.clone(); at(glow, 0, 1.55, -.45); g.add(glow);
    const sparks = new THREE.Group(); for (let i = 0; i < 6; i++) sparks.add(sph(.03, '#ffd54f', 4, 3, { e: '#ffab00', ei: 1 })); at(sparks, 0, 1.5, .5); g.add(sparks);
    return { tick(t, on) { for (const r of rollers) r.rotation.x += on ? .25 : .01; glow.material.emissiveIntensity = on ? .7 + Math.sin(t * 9) * .2 : .15; sparks.visible = on; if (on) sparks.children.forEach((p, i) => { const k = (t * 3 + i / 6) % 1; p.position.set((i - 2.5) * .12 * k * 3, -k * .6 + k * k * .2, k * .5); }); } };
  });
}
// Máy dệt: khung dệt, hàng ống chỉ trên nóc, con thoi chạy qua lại
function buildLoom() {
  return bigMachine(['#26a69a', '#00897b', '#5e35b1', '#c9a227'], g => {
    for (const x of [-.95, .95]) g.add(at(box(.1, 1.0, .1, '#5d4037'), x, 1.95, .3));
    g.add(at(box(2.0, .1, .12, '#5d4037'), 0, 2.45, .3));
    for (let i = 0; i < 14; i++) g.add(at(box(.015, .95, .015, '#fafafa'), -.85 + i * .13, 1.95, .3));
    const cols = ['#e53935', '#fdd835', '#1e88e5', '#ffffff', '#8e24aa', '#43a047'];
    for (let i = 0; i < 6; i++) g.add(at(cyl(.08, .08, .22, cols[i], 10), -.75 + i * .3, 1.6, -.45));
    const shuttle = rbox(.3, .08, .1, .03, '#ffb300'); at(shuttle, 0, 1.6, .32); g.add(shuttle);
    const cloth = box(1.8, .03, .5, '#80cbc4'); at(cloth, 0, 1.47, .35); g.add(cloth);
    return { tick(t, on) { if (on) shuttle.position.x = Math.sin(t * 6) * .8; } };
  });
}

/* =====================================================================
   NỘI THẤT: 7 dòng, mỗi dòng 4 cấp (món khác nhau, đẹp & đắt dần)
   cấp 1 gỗ thông · cấp 2 thêm khung thép · cấp 3 gỗ sồi + vải nhung · cấp 4 gỗ óc chó + inox/vàng (hoàng gia)
   ===================================================================== */
const W_ = t => [M.pine, M.pine, M.oak, M.walnut][t], LEG = t => [M.pineDark, M.steel, M.steel, M.gold][t], FAB = t => [M.teal, M.teal, M.velvet, M.royal][t];
const FAMILY = {
  chair: {
    icon: '🪑', h: .52, grid: { cols: 2, rows: 2, gx: .44, gz: .44 },
    names: ['Ghế đẩu gỗ', 'Ghế gỗ chân sắt', 'Ghế bành bọc nệm', 'Ghế hoàng gia'], prices: [9, 15, 26, 42],
    build(t) {
      const g = new THREE.Group();
      g.add(at(box(.36, .05, .36, W_(t)), 0, .22, 0));
      for (const x of [-.15, .15]) for (const z of [-.15, .15]) g.add(at(t === 1 ? cyl(.018, .018, .22, LEG(t), 6) : box(.045, .22, .045, LEG(t)), x, .11, z));
      if (t === 0) return g;
      for (const x of [-.15, .15]) g.add(at(box(.04, .26, .04, t === 1 ? LEG(t) : W_(t)), x, .37, -.15));
      if (t === 1) { g.add(at(box(.36, .1, .04, W_(t)), 0, .44, -.15)); return g; }
      g.add(at(rbox(.34, .05, .32, .02, FAB(t)), 0, .27, .01));
      g.add(at(rbox(.34, t === 3 ? .34 : .26, .06, .03, FAB(t)), 0, t === 3 ? .45 : .4, -.14));
      for (const x of [-.19, .19]) g.add(at(box(.04, .05, .32, W_(t)), x, .33, 0));
      if (t === 3) { g.add(at(box(.4, .04, .08, M.gold), 0, .64, -.15)); g.add(at(sph(.04, M.gold, 8, 6), 0, .68, -.15)); }
      return g;
    },
  },
  table: {
    icon: '☕', h: .32, grid: { cols: 1, rows: 1 },
    names: ['Bàn trà gỗ', 'Bàn trà chân sắt', 'Bàn trà gỗ sồi', 'Bàn trà sồi chân inox'], prices: [13, 20, 34, 52],
    build(t) {
      const g = new THREE.Group();
      g.add(at(rbox(.62, .05, .42, .02, W_(t)), 0, .275, 0));
      for (const x of [-.26, .26]) for (const z of [-.16, .16]) g.add(at(t ? cyl(.02, .02, .25, t === 3 ? M.chrome : LEG(t), 6) : box(.05, .25, .05, M.pineDark), x, .125, z));
      g.add(at(box(.52, .03, .32, t ? (t === 3 ? M.chrome : M.steel) : M.pineDark), 0, .08, 0));
      if (t >= 2) { g.add(at(cyl(.05, .04, .08, M.white, 10), .14, .34, .04)); g.add(at(cyl(.04, .04, .02, '#6d4c41', 10), .14, .37, .04)); }
      if (t === 3) g.add(at(box(.64, .015, .44, M.gold), 0, .25, 0));
      return g;
    },
  },
  shelf: {
    icon: '📚', h: .6, grid: { cols: 2, rows: 1, gx: .52 },
    names: ['Kệ gỗ', 'Kệ khung thép', 'Kệ sách gỗ sồi', 'Kệ sồi viền inox'], prices: [14, 22, 36, 55],
    build(t) {
      const g = new THREE.Group(), side = t === 1 ? M.steel : W_(t);
      for (const x of [-.22, .22]) g.add(at(box(.04, .58, .26, side), x, .29, 0));
      for (const y of [.02, .29, .56]) g.add(at(box(.48, .04, .26, W_(t)), 0, y, 0));
      if (t !== 1) g.add(at(box(.48, .58, .02, t ? W_(t) : M.pineDark), 0, .29, -.12));
      if (t >= 1) { const bc = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa']; for (const y of [.04, .31]) for (let i = 0; i < (t === 1 ? 3 : 5); i++) g.add(at(box(.065, .2 - (i % 3) * .03, .18, bc[(i + (y > .1 ? 2 : 0)) % 5]), -.16 + i * .08, y + .1 - (i % 3) * .015, .02)); }
      if (t === 3) for (const x of [-.24, .24]) g.add(at(box(.02, .6, .28, M.chrome), x, .3, 0));
      return g;
    },
  },
  desk: {
    icon: '🖥️', h: .44, grid: { cols: 1, rows: 1 },
    names: ['Bàn làm việc', 'Bàn làm việc khung thép', 'Bàn giám đốc', 'Bàn chủ tịch'], prices: [18, 28, 44, 66],
    build(t) {
      const g = new THREE.Group();
      g.add(at(rbox(.68, .04, .38, .015, W_(t === 1 ? 0 : t)), 0, .4, 0));
      if (t === 3) g.add(at(box(.4, .005, .22, '#1b5e20'), -.05, .422, .02));
      for (const x of [-.31, .31]) g.add(at(box(t === 0 ? .05 : .03, .38, .34, t === 0 ? M.pineDark : LEG(t === 3 ? 3 : 1)), x, .19, 0));
      if (t >= 2) { g.add(at(box(.24, .3, .32, W_(t)), .18, .2, 0)); for (const y of [.12, .28]) g.add(at(box(.06, .02, .01, t === 3 ? M.gold : M.chrome), .18, y, .165)); }
      if (t >= 1) { g.add(at(box(.24, .16, .02, '#263238'), -.12, .52, -.12)); g.add(at(box(.2, .12, .005, '#4dd0e1', { e: '#4dd0e1', ei: .4 }), -.12, .52, -.108)); }
      return g;
    },
  },
  sofa: {
    icon: '🛋️', h: .42, grid: { cols: 1, rows: 1 },
    names: ['Sofa vải', 'Sofa khung thép', 'Sofa nhung', 'Sofa hoàng gia'], prices: [22, 32, 50, 75],
    build(t) {
      const g = new THREE.Group(), f = FAB(t), f2 = [M.teal2, M.teal2, M.velvet2, M.royal2][t];
      g.add(at(rbox(.66, .16, .34, .04, f), 0, .12, 0));
      g.add(at(rbox(.6, .08, .28, .04, f2), 0, .24, .02));
      g.add(at(rbox(.66, .22, .1, .04, f), 0, .31, -.13));
      for (const x of [-.3, .3]) g.add(at(rbox(.08, .22, .34, .03, t === 1 ? M.steel : f), x, .2, 0));
      for (const x of [-.27, .27]) for (const z of [-.12, .12]) g.add(at(box(.05, .05, .05, LEG(t)), x, .02, z));
      if (t >= 2) for (let i = 0; i < 3; i++) g.add(at(sph(.015, t === 3 ? M.gold : M.white, 6, 4), -.18 + i * .18, .34, -.075));
      if (t === 3) { for (const x of [-.18, .18]) g.add(at(rbox(.16, .14, .05, .03, M.gold), x, .33, -.05)); }
      return g;
    },
  },
  bed: {
    icon: '🛏️', h: .34, grid: { cols: 1, rows: 1 },
    names: ['Giường gỗ', 'Giường khung thép', 'Giường sồi nệm nhung', 'Giường hoàng gia'], prices: [26, 38, 58, 88],
    build(t) {
      const g = new THREE.Group();
      g.add(at(box(.5, .1, .7, t === 1 ? M.steel : W_(t)), 0, .1, 0));
      g.add(at(rbox(.46, .08, .64, .03, M.white), 0, .19, .02));
      g.add(at(rbox(.44, .03, .4, .02, t ? FAB(t) : M.blanket), 0, .235, .14));
      g.add(at(rbox(.3, .06, .12, .03, M.white), 0, .26, -.22));
      if (t === 1) { for (let i = 0; i < 5; i++) g.add(at(cyl(.012, .012, .3, M.steel, 6), -.2 + i * .1, .27, -.35)); g.add(at(box(.52, .03, .03, M.steel), 0, .42, -.35)); }
      else g.add(at(box(.52, t >= 2 ? .38 : .32, .05, t >= 2 ? FAB(t) : M.pineDark), 0, .22, -.35));
      if (t === 3) { for (const x of [-.25, .25]) g.add(at(cyl(.02, .02, .5, M.gold, 6), x, .3, -.35)); g.add(at(sph(.05, M.gold, 8, 6), 0, .44, -.35)); }
      for (const x of [-.22, .22]) for (const z of [-.3, .3]) g.add(at(box(.05, .06, .05, LEG(t)), x, .03, z));
      return g;
    },
  },
  cabinet: {
    icon: '🗄️', h: .64, grid: { cols: 2, rows: 1, gx: .5 },
    names: ['Tủ gỗ', 'Tủ gỗ sồi', 'Tủ sồi viền inox', 'Tủ hoàng gia'], prices: [30, 44, 64, 95],
    build(t) {
      const g = new THREE.Group(), w = [M.pine, M.oak, M.oak, M.walnut][t], h = [M.steel, M.chrome, M.chrome, M.gold][t];
      g.add(at(box(.44, .6, .28, w), 0, .31, 0));
      g.add(at(box(.46, .04, .3, t === 3 ? M.gold : w), 0, .62, 0));
      g.add(at(box(.012, .5, .01, '#3e2723'), 0, .33, .142));
      for (const x of [-.04, .04]) g.add(at(box(.025, .08, .02, h), x, .36, .15));
      if (t >= 2) for (const x of [-.225, .225]) g.add(at(box(.015, .6, .29, h), x, .31, 0));
      for (const x of [-.18, .18]) g.add(at(box(.05, .04, .05, t === 3 ? M.gold : M.pineDark), x, .01, .1));
      return g;
    },
  },
};
/* ---------- Catalog theo phòng. Mỗi bục chọn 1 món; nâng cấp bục = cùng món, nguyên liệu tốt hơn ---------- */
const ROOMS = {
  living: { id: 'living', name: 'Phòng khách', icon: '🛋️' },
  office: { id: 'office', name: 'Phòng làm việc', icon: '🖥️' },
  bedroom: { id: 'bedroom', name: 'Phòng ngủ', icon: '🛏️' },
  kitchen: { id: 'kitchen', name: 'Nhà bếp', icon: '🍳' },
  bath: { id: 'bath', name: 'Phòng tắm', icon: '🛁' },
  kids: { id: 'kids', name: 'Phòng trẻ em', icon: '🧸' },
  outdoor: { id: 'outdoor', name: 'Ban công', icon: '🌿' },
};
const dressTv = g => { g.add(at(box(.34, .2, .03, '#263238'), 0, .72, 0)); g.add(at(box(.3, .16, .012, '#4fc3f7', { e: '#4fc3f7', ei: .35 }), 0, .72, .02)); };
const dressLamp = g => { g.add(at(cyl(.02, .02, .16, '#5d4037', 6), .16, .38, -.04)); g.add(at(cyl(.07, .09, .08, '#fff8e1', 8), .16, .5, -.04)); };
const dressCushion = g => { g.add(at(rbox(.3, .05, .28, .02, '#26a69a'), 0, .27, .02)); };
const dressWheels = g => { for (const x of [-.16, .16]) for (const z of [-.16, .16]) g.add(at(cyl(.035, .035, .025, '#212121', 8), x, .02, z)); };
const dressFolders = g => { const cs = ['#e53935', '#1e88e5', '#fdd835', '#43a047']; for (let i = 0; i < 4; i++) g.add(at(box(.05, .16, .12, cs[i]), -.12 + i * .08, .18, .05)); };
const dressPlates = g => { for (const x of [-.16, .16]) g.add(at(cyl(.07, .07, .015, '#fafafa', 10), x, .32, 0)); };
const dressStove = g => { g.add(at(box(.22, .02, .16, '#263238'), -.06, .65, .02)); g.add(at(cyl(.035, .035, .02, '#ff7043', 8), -.12, .67, .04)); g.add(at(cyl(.035, .035, .02, '#ff7043', 8), -.02, .67, .04)); };
const dressIsland = g => { g.add(at(box(.3, .08, .2, '#eceff1'), -.08, .36, 0)); g.add(at(cyl(.05, .04, .07, '#90a4ae', 8), .18, .38, 0)); };
const dressSink = g => { g.add(at(cyl(.1, .08, .05, '#eceff1', 12), 0, .66, .02)); g.add(at(box(.18, .24, .02, '#90caf9'), 0, .92, -.12)); };
const dressMirror = g => { g.add(at(box(.26, .32, .02, '#e3f2fd'), 0, .82, -.08)); };
const dressTowel = g => { g.add(at(box(.22, .04, .14, '#fafafa'), 0, .36, .04)); };
const dressToy = g => { g.add(at(box(.08, .08, .08, '#e53935'), -.12, .32, .16)); g.add(at(box(.07, .07, .07, '#1e88e5'), .1, .3, .18)); };
const dressToys = g => { g.add(at(sph(.055, '#fdd835', 8, 6), -.08, .22, .06)); g.add(at(box(.08, .08, .08, '#e53935'), .1, .18, .05)); };
const dressBooks = g => { g.add(at(box(.16, .03, .1, '#1e88e5'), -.12, .44, .02)); g.add(at(box(.14, .03, .09, '#e53935'), -.08, .47, .04)); };
const dressPlant = g => { g.add(at(cyl(.05, .04, .06, '#8d6e63', 8), .16, .34, 0)); g.add(at(sph(.07, '#43a047', 8, 6), .16, .44, 0)); };
const dressPot = g => { g.add(at(cyl(.06, .05, .08, '#a1887f', 8), 0, .22, .05)); g.add(at(sph(.08, '#2e7d32', 8, 6), 0, .34, .05)); };
function sku(room, o) {
  const R = ROOMS[room];
  const tiers = o.recipes.map((recipe, t) => ({ item: t ? o.id + (t + 1) : o.id, recipe }));
  return { id: o.id, room, roomName: R.name, roomIcon: R.icon, icon: o.icon, fam: o.fam, names: o.names, prices: o.prices, time: o.time || 1, minStage: o.minStage || 0, dress: o.dress || null, tiers };
}
const R2 = (a, b, c, d) => [a, b, c, d];
const SKUS = [
  // Phòng khách — có sẵn từ xưởng mộc. Món cần thép / vải hiện khóa cho tới khi mở xưởng đó.
  sku('living', { id: 'stool', icon: '🪑', fam: 'chair', time: .85, names: ['Ghế đẩu gỗ', 'Ghế đẩu chân sắt', 'Ghế đẩu nệm', 'Ghế đẩu hoàng gia'], prices: [8, 13, 22, 34], recipes: R2({ plank: 2 }, { plank: 2, frame: 1 }, { plank2: 1, fabric: 1 }, { plank2: 1, fabric2: 1, frame2: 1 }) }),
  sku('living', { id: 'coffee', icon: '☕', fam: 'table', time: 1.05, names: ['Bàn trà gỗ', 'Bàn trà chân sắt', 'Bàn trà gỗ sồi', 'Bàn trà sồi inox'], prices: [12, 19, 32, 48], recipes: R2({ plank: 3 }, { plank: 2, frame: 1 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('living', { id: 'book', icon: '📚', fam: 'shelf', time: 1.15, names: ['Kệ sách gỗ', 'Kệ sách khung thép', 'Kệ sách sồi', 'Kệ sồi viền inox'], prices: [14, 22, 36, 54], recipes: R2({ plank: 3 }, { plank: 2, frame: 1 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('living', { id: 'tv', icon: '📺', fam: 'shelf', time: 1.25, minStage: 1, dress: dressTv, names: ['Kệ tivi', 'Kệ tivi khung thép', 'Kệ tivi sồi', 'Kệ tivi hoàng gia'], prices: [18, 28, 44, 66], recipes: R2({ plank: 2, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('living', { id: 'armchair', icon: '🪑', fam: 'chair', time: 1.35, minStage: 2, dress: dressCushion, names: ['Ghế bành', 'Ghế bành khung thép', 'Ghế bành nhung', 'Ghế bành hoàng gia'], prices: [24, 36, 54, 78], recipes: R2({ plank: 1, fabric: 2 }, { frame: 1, fabric: 2 }, { plank2: 1, fabric2: 2 }, { frame2: 1, fabric2: 2 }) }),
  sku('living', { id: 'sofa', icon: '🛋️', fam: 'sofa', time: 1.65, minStage: 2, names: ['Sofa vải', 'Sofa khung thép', 'Sofa nhung', 'Sofa hoàng gia'], prices: [32, 48, 72, 105], recipes: R2({ plank: 1, fabric: 2 }, { frame: 1, fabric: 2 }, { frame: 1, fabric2: 2 }, { frame2: 1, fabric2: 2 }) }),
  // Phòng làm việc — cánh phải, sau khi có thép
  sku('office', { id: 'desk', icon: '🖥️', fam: 'desk', time: 1.2, names: ['Bàn làm việc', 'Bàn khung thép', 'Bàn giám đốc', 'Bàn chủ tịch'], prices: [18, 28, 44, 66], recipes: R2({ plank: 2, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame: 1 }, { plank2: 1, frame2: 1, fabric2: 1 }) }),
  sku('office', { id: 'ochair', icon: '💺', fam: 'chair', time: .9, dress: dressWheels, names: ['Ghế văn phòng', 'Ghế lưới chân sắt', 'Ghế giám đốc', 'Ghế chủ tịch'], prices: [11, 18, 30, 46], recipes: R2({ plank: 1, frame: 1 }, { plank: 1, frame: 2 }, { plank2: 1, frame: 1, fabric: 1 }, { plank2: 1, frame2: 1, fabric2: 1 }) }),
  sku('office', { id: 'files', icon: '🗂️', fam: 'shelf', time: 1.1, dress: dressFolders, names: ['Kệ hồ sơ', 'Kệ hồ sơ thép', 'Tủ hồ sơ sồi', 'Tủ hồ sơ hoàng gia'], prices: [16, 25, 40, 60], recipes: R2({ plank: 2, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('office', { id: 'meet', icon: '🪵', fam: 'table', time: 1.55, minStage: 3, names: ['Bàn họp', 'Bàn họp chân sắt', 'Bàn họp sồi', 'Bàn họp hoàng gia'], prices: [30, 46, 70, 102], recipes: R2({ plank: 3, frame: 2 }, { plank: 2, frame: 2 }, { plank2: 3, frame2: 1 }, { plank2: 2, frame2: 2 }) }),
  // Phòng ngủ — cánh trái, sau khi có vải
  sku('bedroom', { id: 'bed', icon: '🛏️', fam: 'bed', time: 1.55, names: ['Giường gỗ', 'Giường khung thép', 'Giường sồi nhung', 'Giường hoàng gia'], prices: [26, 40, 60, 90], recipes: R2({ plank: 2, fabric: 1 }, { plank: 2, frame: 1, fabric: 1 }, { plank2: 1, frame: 1, fabric2: 1 }, { plank2: 2, frame2: 1, fabric2: 1 }) }),
  sku('bedroom', { id: 'night', icon: '🪔', fam: 'table', time: .8, dress: dressLamp, names: ['Tab đầu giường', 'Tab chân sắt', 'Tab sồi có đèn', 'Tab hoàng gia'], prices: [10, 16, 26, 40], recipes: R2({ plank: 2 }, { plank: 1, frame: 1 }, { plank2: 1, fabric: 1 }, { plank2: 1, fabric2: 1 }) }),
  sku('bedroom', { id: 'wardrobe', icon: '👗', fam: 'cabinet', time: 1.5, names: ['Tủ áo gỗ', 'Tủ áo khung thép', 'Tủ áo viền inox', 'Tủ áo hoàng gia'], prices: [30, 46, 68, 98], recipes: R2({ plank: 3, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame2: 1 }, { plank2: 3, frame2: 1 }) }),
  sku('bedroom', { id: 'vanity', icon: '💄', fam: 'desk', time: 1.25, dress: dressMirror, names: ['Bàn trang điểm', 'Bàn trang điểm thép', 'Bàn trang điểm nhung', 'Bàn trang điểm hoàng gia'], prices: [22, 34, 52, 76], recipes: R2({ plank: 2, fabric: 1 }, { plank: 1, frame: 1, fabric: 1 }, { plank2: 1, fabric2: 1 }, { plank2: 1, frame2: 1, fabric2: 1 }) }),
  // Nhà bếp — showroom cao cấp
  sku('kitchen', { id: 'dtable', icon: '🍽️', fam: 'table', time: 1.3, dress: dressPlates, names: ['Bàn ăn gỗ', 'Bàn ăn chân sắt', 'Bàn ăn sồi', 'Bàn ăn hoàng gia'], prices: [22, 34, 52, 78], recipes: R2({ plank: 3 }, { plank: 2, frame: 1 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('kitchen', { id: 'dchair', icon: '🪑', fam: 'chair', time: .8, names: ['Ghế ăn', 'Ghế ăn chân sắt', 'Ghế ăn nệm', 'Ghế ăn hoàng gia'], prices: [9, 15, 24, 38], recipes: R2({ plank: 2 }, { plank: 1, frame: 1 }, { plank2: 1, fabric: 1 }, { plank2: 1, fabric2: 1, frame2: 1 }) }),
  sku('kitchen', { id: 'kcab', icon: '🗄️', fam: 'cabinet', time: 1.45, dress: dressStove, names: ['Tủ bếp', 'Tủ bếp chân sắt', 'Tủ bếp sồi', 'Tủ bếp hoàng gia'], prices: [28, 42, 64, 94], recipes: R2({ plank: 3, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame2: 1 }, { plank2: 3, frame2: 1 }) }),
  sku('kitchen', { id: 'island', icon: '🍳', fam: 'table', time: 1.7, dress: dressIsland, names: ['Đảo bếp', 'Đảo bếp khung thép', 'Đảo bếp sồi', 'Đảo bếp hoàng gia'], prices: [36, 54, 80, 118], recipes: R2({ plank: 2, frame: 2 }, { plank: 3, frame: 2 }, { plank2: 2, frame2: 1 }, { plank2: 2, frame2: 2 }) }),
  // Phòng tắm
  sku('bath', { id: 'sink', icon: '🚰', fam: 'cabinet', time: 1.3, dress: dressSink, names: ['Tủ lavabo', 'Tủ lavabo inox', 'Tủ lavabo sồi', 'Tủ lavabo hoàng gia'], prices: [24, 38, 56, 84], recipes: R2({ plank: 2, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('bath', { id: 'mirror', icon: '🪞', fam: 'shelf', time: 1.05, dress: dressMirror, names: ['Kệ gương', 'Kệ gương inox', 'Kệ gương sồi', 'Kệ gương hoàng gia'], prices: [16, 26, 40, 60], recipes: R2({ plank: 2, frame: 1 }, { plank: 1, frame: 2 }, { plank2: 2, frame: 1 }, { plank2: 1, frame2: 1 }) }),
  sku('bath', { id: 'bench', icon: '🛁', fam: 'sofa', time: 1, dress: dressTowel, names: ['Ghế băng', 'Ghế băng chân sắt', 'Ghế băng nệm', 'Ghế băng hoàng gia'], prices: [14, 22, 34, 52], recipes: R2({ plank: 2, fabric: 1 }, { frame: 1, fabric: 1 }, { plank2: 1, fabric2: 1 }, { frame2: 1, fabric2: 1 }) }),
  // Phòng trẻ — mở ở giai đoạn cuối, trên bục phòng ngủ
  sku('kids', { id: 'kbed', icon: '🛏️', fam: 'bed', time: 1.2, minStage: 4, dress: dressToy, names: ['Giường trẻ em', 'Giường trẻ chân sắt', 'Giường trẻ sồi', 'Giường trẻ hoàng gia'], prices: [20, 32, 48, 72], recipes: R2({ plank: 2, fabric: 1 }, { plank: 1, frame: 1, fabric: 1 }, { plank2: 1, fabric2: 1 }, { plank2: 1, frame2: 1, fabric2: 1 }) }),
  sku('kids', { id: 'toys', icon: '🧸', fam: 'shelf', time: 1, minStage: 4, dress: dressToys, names: ['Kệ đồ chơi', 'Kệ đồ chơi thép', 'Kệ đồ chơi sồi', 'Kệ đồ chơi hoàng gia'], prices: [15, 24, 38, 56], recipes: R2({ plank: 3 }, { plank: 2, frame: 1 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('kids', { id: 'study', icon: '✏️', fam: 'desk', time: 1.1, minStage: 4, dress: dressBooks, names: ['Bàn học', 'Bàn học chân sắt', 'Bàn học sồi', 'Bàn học hoàng gia'], prices: [17, 26, 42, 62], recipes: R2({ plank: 2, frame: 1 }, { plank: 2, frame: 2 }, { plank2: 2, frame: 1 }, { plank2: 1, frame2: 1 }) }),
  // Ban công — mở ở giai đoạn cuối, trên bục phòng khách
  sku('outdoor', { id: 'patio', icon: '☀️', fam: 'table', time: 1.05, minStage: 4, dress: dressPlant, names: ['Bàn sân vườn', 'Bàn sân chân sắt', 'Bàn sân sồi', 'Bàn sân hoàng gia'], prices: [16, 26, 40, 60], recipes: R2({ plank: 3 }, { plank: 2, frame: 1 }, { plank2: 2, frame: 1 }, { plank2: 2, frame2: 1 }) }),
  sku('outdoor', { id: 'lounge', icon: '🛋️', fam: 'sofa', time: 1.4, minStage: 4, names: ['Ghế thư giãn', 'Ghế thư giãn thép', 'Ghế thư giãn nhung', 'Ghế thư giãn hoàng gia'], prices: [28, 42, 64, 92], recipes: R2({ plank: 1, fabric: 2 }, { frame: 1, fabric: 2 }, { frame: 1, fabric2: 2 }, { frame2: 1, fabric2: 2 }) }),
  sku('outdoor', { id: 'pstand', icon: '🪴', fam: 'shelf', time: .95, minStage: 4, dress: dressPot, names: ['Kệ cây cảnh', 'Kệ cây khung thép', 'Kệ cây sồi', 'Kệ cây hoàng gia'], prices: [13, 20, 32, 48], recipes: R2({ plank: 2 }, { plank: 2, frame: 1 }, { plank2: 2, frame: 1 }, { plank2: 1, frame2: 1 }) }),
];
function catalogItems() {
  const out = {};
  for (const s of SKUS) for (let t = 0; t < 4; t++) {
    const id = s.tiers[t].item, fam = FAMILY[s.fam];
    out[id] = { h: fam.h, price: s.prices[t], icon: s.icon, name: s.names[t], grid: fam.grid, room: s.room, sku: s.id, build: () => { const g = fam.build(t); if (s.dress) s.dress(g, t); return g; } };
  }
  return out;
}
const SPOT_LV = { max: 3, iv: [3.2, 2.8, 2.4, 2.0], cap: [3, 4, 5, 6], base: 150 };

/* =====================================================================
   TRANG TRÍ NHÀ XƯỞNG (store.decor – engine gọi mỗi lần dựng lại vỏ xưởng)
   ===================================================================== */
let DM = null;
const dm = () => DM || (DM = {
  board: mat('#d7b98e'), peg: mat('#455a64'), red: mat('#d32f2f'), steel: mat('#90a4ae', { m: .5, r: .35 }), dark: mat('#37474f', { m: .4, r: .5 }),
  woods: ['#d7a86e', '#c4925a', '#a87543', '#e3be8b', '#8d5a3b'].map(c => mat(c)), pallet: mat('#c49a6c'), palletD: mat('#a1785a'), carton: mat('#c99556'), tape: mat('#e8c48a'),
  frame: mat('#3e2723'), duct: mat('#b0bec5', { m: .6, r: .3 }), bark: mat('#7b5233'),
  poster: new THREE.MeshStandardMaterial({ map: TX.safety }), fire: new THREE.MeshStandardMaterial({ map: TX.fire }),
  art: TX.art.map(t => new THREE.MeshStandardMaterial({ map: t })),
});
function pegboard(o) {
  const D = dm(); o.add(at(box(1.5, 1.0, .04, D.board), 0, 1.5, .03));
  for (let i = 0; i < 4; i++) o.add(at(box(.04, .04, .1, D.peg), -.52 + i * .35, 1.78, .08));
  o.add(at(box(.05, .4, .04, D.woods[4]), -.52, 1.5, .1)); o.add(at(box(.18, .08, .06, D.peg), -.52, 1.72, .1));
  o.add(at(box(.36, .16, .02, D.steel), -.12, 1.5, .1)); o.add(at(box(.12, .14, .04, D.red), .1, 1.5, .1));
  o.add(at(box(.05, .38, .03, D.steel), .23, 1.48, .1)); o.add(at(box(.13, .07, .03, D.steel), .23, 1.68, .1));
  for (let i = 0; i < 3; i++) o.add(at(cyl(.035, .035, .22, ['#e53935', '#1e88e5', '#ffb300'][i], 8), .42 + i * .1, 1.32, .1));
}
function leanPlanks(o) {
  const D = dm();
  for (let i = 0; i < 6; i++) { const p = box(.16, 2.0 - (i % 3) * .2, .04, D.woods[i % 5]); p.rotation.x = -.12; at(p, -.5 + i * .2, 1.0 - (i % 3) * .1, .2); o.add(p); }
  o.add(at(box(1.3, .08, .3, D.dark), 0, .04, .17));
}
function fireCorner(o) {
  const D = dm(); o.add(at(cyl(.1, .1, .5, D.red, 12), -.3, .25, .15)); o.add(at(cyl(.03, .03, .1, D.dark, 6), -.3, .55, .15));
  const s = mesh(new THREE.PlaneGeometry(.42, .42), D.fire, false); at(s, -.3, 1.2, .03); o.add(s);
  const p = mesh(new THREE.PlaneGeometry(.9, 1.2), D.poster, false); at(p, .45, 1.55, .03); o.add(p);
}
function toolShelf(o) {
  const D = dm();
  for (const x of [-.7, .7]) o.add(at(box(.05, 1.8, .3, D.dark), x, .9, .16));
  for (const y of [.3, .9, 1.5]) { o.add(at(box(1.45, .04, .3, D.board), 0, y, .16)); for (let i = 0; i < 3; i++) o.add(at(box(.3, .22, .22, D.carton), -.45 + i * .45, y + .13, .16)); }
}
function lumberStack(o, r) {
  const D = dm();
  for (let y = 0; y < 5; y++) for (let i = 0; i < 4; i++) o.add(at(box(.18, .1, 1.8, D.woods[(y + i) % 5]), -.3 + i * .2, .08 + y * .11, (r() - .5) * .1));
  for (const z of [-.7, 0, .7]) o.add(at(box(.9, .05, .1, D.dark), 0, .02, z));
}
function palletBoxes(o, r) {
  const D = dm();
  for (const z of [-.35, 0, .35]) o.add(at(box(.9, .05, .22, D.pallet), 0, .14, z));
  for (const x of [-.38, 0, .38]) o.add(at(box(.12, .12, .9, D.palletD), x, .06, 0));
  const n = 2 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const b = box(.4, .32, .4, D.carton); at(b, (i % 2 - .5) * .42, .33 + (i > 1 ? .33 : 0), (i % 2 ? .2 : -.2)); b.rotation.y = (r() - .5) * .3; o.add(b); o.add(at(box(.42, .05, .1, D.tape), b.position.x, b.position.y + .15, b.position.z)); }
}
function logPile(o) {
  const D = dm(), end = stdMat(TX.logEnd);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) { const l = new THREE.Mesh(GEO.bigLog, [D.bark, end, end]); l.rotation.x = PI / 2; at(l, -.4 + i * .42 + row * .21, .2 + row * .36, 0); l.castShadow = true; o.add(l); }
}
function wallArt(o, i, side) {
  const D = dm(), w = .9 + (i % 2) * .3, h = .7;
  o.add(at(box(.05, h + .1, w + .1, D.frame), 0, 1.55, 0));
  const p = mesh(new THREE.PlaneGeometry(w, h), D.art[i % D.art.length], false); p.rotation.y = side > 0 ? -PI / 2 : PI / 2; at(p, side > 0 ? -.03 : .03, 1.55, 0); o.add(p);
}
function wallShelf(o, side) {
  const D = dm(); o.add(at(box(.28, .04, 1.4, D.woods[4]), 0, 1.05, 0));
  for (let i = 0; i < 3; i++) o.add(at(cyl(.07, .05, .22 + i * .05, ['#4db6ac', '#ffffff', '#ef9a9a'][i], 10), -side * .02, 1.18 + i * .025, -.45 + i * .45));
  o.add(at(box(.2, .3, .2, '#fff3e0'), 0, .8, .55));
}
function storeDecor(g, c) {
  const { B, Bmax, H, stage, free, solid, onWall, look } = c, Z0 = B.z0, WZ = look.workFloor ? look.workFloor.z : -3, r = RNG(41 + stage);
  let k = 0;   // tường sau: bảng dụng cụ · giá ván dựng · góc PCCC · kệ thùng (mỏng, sát tường)
  for (let x = B.x0 + 1.6; x < B.x1 - 1.4; x += 2.4) {
    if (!onWall(x, .85) || !free(x, Z0 + .45, .2)) continue;
    const o = new THREE.Group(); [pegboard, leanPlanks, fireCorner, toolShelf][k++ % 4](o); at(o, x, 0, Z0); g.add(o);
  }
  if (stage >= 2) {   // ống thông gió dọc đỉnh tường sau
    const D = dm(), d = cyl(.22, .22, B.x1 - B.x0 - 1, D.duct, 14); d.rotation.z = PI / 2; at(d, (B.x0 + B.x1) / 2, H + .55, Z0 + .3); g.add(d);
    for (let x = B.x0 + 1; x < B.x1 - .5; x += 3) g.add(at(box(.06, .45, .06, D.dark), x, H + .3, Z0 + .3));
  }
  for (const side of [-1, 1]) {
    const x = side < 0 ? B.x0 + .55 : B.x1 - .55;   // dọc tường bên khu xưởng: chồng ván / pallet hàng (vật cản)
    for (let z = Z0 + 1.6; z < WZ - 1.3; z += 2.6) {
      if (!free(x, z, 1.05)) continue;
      const o = new THREE.Group(); (r() < .55 ? lumberStack : palletBoxes)(o, r); at(o, x, 0, z); g.add(o);
      solid(x - .5, z - .95, x + .5, z + .95);
    }
    let j = 0;   // phòng trưng bày: tranh treo tường xen kệ trang trí
    for (let z = WZ + 1.4; z < 6.2; z += 2.3) {
      if (!free(side < 0 ? B.x0 + .4 : B.x1 - .4, z, .5)) continue;
      const o = new THREE.Group(), shelf = j % 2 === 1, inset = shelf ? .17 : .03;
      if (shelf) wallShelf(o, side); else wallArt(o, j + (side > 0 ? 1 : 0), side);
      at(o, side < 0 ? B.x0 + inset : B.x1 - inset, 0, z); g.add(o); j++;
    }
  }
  // dải khu xưởng không có máy nào (vd phía sau showroom cao cấp): pallet hàng chờ xuất
  const busyCol = x => STORE.ents.some(e => e.k !== 'area' && e.z < WZ && Math.abs(e.x - x) < 4.2);
  for (let x = B.x0 + 3; x < B.x1 - 2.5; x += 3.2) for (const z of [Z0 + 5.4, WZ - 2.2]) {
    if (busyCol(x) || !free(x, z, 1.6)) continue;
    const o = new THREE.Group(); palletBoxes(o, r); o.rotation.y = r() * .4; at(o, x, 0, z); g.add(o); solid(x - .55, z - .55, x + .55, z + .55);
  }
  // bãi gỗ phía sau xưởng (ngoài tường), tránh chỗ xe tải lùi vào
  for (let x = Bmax.x0 + 2.5, i = 0; x < Bmax.x1 - 2; x += 5.5, i++) {
    if (c.docks && c.docks.some(([a, b]) => x > a - 2.5 && x < b + 2.5)) continue;
    const o = new THREE.Group(); (i % 2 ? lumberStack : logPile)(o, r); if (i % 2) o.rotation.y = PI / 2; at(o, x, 0, Bmax.z0 - 2.4); g.add(o);
  }
}

/* =====================================================================
   CỬA HÀNG
   ===================================================================== */
const work = (c1, c2) => ({ z: -3, style: 'concrete', floor: [c1, c2] });
const STORE = {
  name: 'Woody Home', icon: '🪑', sign: 'XƯỞNG MỘC WOODY', floor: ['#d9b48a', '#c99f72'], wall: '#b07a4f', trim: '#5d4037',
  base: [-8, 8], zBack: -13, door: 1.6, sides: [-1, 1], rest: [-1.2, -4.4], expand: [1.6, 3.0], van: [1.6, 5.8], expandCost: 1200,
  starReq: 5, staffReq: 6,
  // hệ số giá theo giai đoạn – chỉnh bằng bot tự chơi (tools/autoplay.js) cho nhịp tăng dần giống pizza
  stageCost: [.8, 1.3, 1.7, 3.3, 5.2], lvMul: 1.6,
  decor: storeDecor,
  stages: [
    { name: 'Xưởng Mộc Nhỏ', icon: '🪚',
      look: { floor: ['#d9b48a', '#c99f72'], floorStyle: 'wood', workFloor: work('#bdb8b0', '#8f8a82'), wall: '#b07a4f', wallStyle: 'timber', trim: '#5d4037',
        sign: 'XƯỞNG MỘC WOODY', signStyle: 'wood', signColor: '#8d5a3b', windows: 1, windowStyle: 'factory', plants: 2, wallH: 2.8 } },
    { name: 'Xưởng Thép & Phòng Làm Việc', icon: '⚙️', cost: 250, areas: ['wingR'],
      text: 'Mở <b>cánh phải</b>: bến nhập <b>thép cuộn</b> và <b>máy cán thép</b>.<br>🖥️ Bục mới thuộc <b>phòng làm việc</b> — chọn bàn, ghế hay kệ hồ sơ. Nâng bục lên cấp 2 để món đang làm dùng <b>khung thép</b> và bán đắt hơn.<br>🔥 Từ giờ có <b>phong cách hot</b>: một phòng được giá +30% trong vài phút.',
      look: { floor: ['#d9b48a', '#c99f72'], floorStyle: 'wood', workFloor: work('#b8b3ab', '#878279'), wall: '#a65a3f', wallStyle: 'brick', trim: '#3e2723', beams: '#37474f',
        sign: 'WOODY WORKSHOP', signStyle: 'wood', signColor: '#6d4c41', windows: 1, windowStyle: 'factory', plants: 4, wallH: 3.0 } },
    { name: 'Xưởng Dệt & Phòng Khách', icon: '🧵', star: 2, cost: 420, areas: ['wingL'],
      text: 'Mở <b>cánh trái</b>: bến nhập <b>bông</b> và <b>máy dệt</b>.<br>🛏️ Bục <b>phòng ngủ</b>: giường, tủ áo, tab đầu giường, bàn trang điểm. Phòng khách mở thêm <b>sofa</b> và <b>ghế bành</b>.<br>🛋️ Hai món cùng một phòng đang bán được <b>+10% giá</b> (bộ phòng).',
      look: { floor: ['#c8915a', '#a8743f'], floorStyle: 'parquet', workFloor: work('#b5b1aa', '#84807a'), wall: '#a65a3f', wallStyle: 'brick', trim: '#00897b', beams: '#263238',
        sign: 'WOODY HOME', signStyle: 'steel', signColor: '#00897b', windows: 2, windowStyle: 'factory', lights: true, plants: 6, wallH: 3.2 } },
    { name: 'Nguyên Liệu Cao Cấp', icon: '💎', star: 3, cost: 1900, areas: ['hallR'],
      text: 'Nhà cung cấp mới: <b>gỗ sồi, inox, kén tơ</b>. Nâng bến và máy lên <b>Lv3</b> để mở dây chuyền cao cấp.<br>🍳 Sảnh mới là <b>nhà bếp</b> và <b>phòng tắm</b> — chọn món rồi lắp. Nâng bục lên cấp 3 để dùng nguyên liệu xịn, giá tăng mạnh. Quầy này bán <b>giá x2</b>.',
      look: { floor: ['#c8915a', '#a8743f'], floorStyle: 'parquet', workFloor: work('#b2b6b8', '#7f8588'), wall: '#5f7d8c', wallStyle: 'metal', trim: '#ef6c00', beams: '#263238',
        sign: 'WOODY HOME · CAO CẤP', signStyle: 'steel', signColor: '#ef6c00', windows: 2, windowStyle: 'factory', lights: true, plants: 8, wallH: 3.3 } },
    { name: 'Đế Chế Nội Thất', icon: '👑', star: 4, cost: 4200, areas: [],
      text: 'Nâng mọi bục lên <b>cấp 4 – nội thất hoàng gia</b>.<br>🧸 Trên bục phòng ngủ mở thêm <b>phòng trẻ em</b>. 🌿 Trên bục phòng khách mở thêm <b>ban công</b>. Đứng ô tím để đổi dòng — cấp bục được giữ.<br>🏅 Càng bán một dòng, tay nghề càng cộng giá (tối đa +12%).',
      look: { floor: ['#9c6b3f', '#7b4f2a'], floorStyle: 'parquet', workFloor: work('#aeb0ad', '#7b7d7a'), wall: '#7b3f2e', wallStyle: 'brick', trim: '#d4af37', beams: '#1c1c1c',
        sign: 'WOODY HOME PREMIUM', signStyle: 'steel', signColor: '#3e2723', windows: 2, windowStyle: 'factory', lights: true, plants: 10, bigPlants: true, wallH: 3.4 } },
  ],
  ents: [
    // ===== Xưởng mộc nhỏ: 2 bục phòng khách, người chơi tự chọn món =====
    { id: 'dockW', k: 'dockwood', x: -4.2, z: -11.9, door: true, cost: 0, up: [-4.2, -9.0] },
    { id: 'sawmill', k: 'sawmill', x: 2.2, z: -8.0, cost: 0, up: [2.2, -5.0] },
    { id: 'bayL1', k: 'bay', name: 'Bục phòng khách', icon: '🛋️', rooms: ['living', 'outdoor'], x: -4.6, z: 2.6, cost: 0, up: [-4.6, 5.6] },
    { id: 'bayL2', k: 'bay', name: 'Bục phòng khách', icon: '🛋️', rooms: ['living', 'outdoor'], x: -.6, z: 2.6, cost: 0, up: [-.6, 5.6] },
    { id: 'show', k: 'gallery', spots: ['bayL1', 'bayL2'], x: 5.0, z: .2, cost: 0, money: [2.6, -1.0], up: [6.9, 3.2], hire: [6.9, 5.6], hireCost: 80 },
    // phòng nhân viên gắn sau tường sau, cửa mở vào xưởng
    { id: 'padP', k: 'padP', x: 4.1, z: -14.3, room: { w: 2.4, d: 2.6 }, tile: [4.1, -11.6], cost: 40 },
    { id: 'padHR', k: 'padHR', x: 6.7, z: -14.3, room: { w: 2.4, d: 2.6 }, tile: [6.7, -11.6], cost: 140 },
    // ===== Xưởng thép & phòng làm việc: cánh phải (x 8..17) =====
    { id: 'wingR', k: 'area', name: 'Cánh phải', rect: [8, -13, 17, 7], x: 6.5, z: -2.0 },
    { id: 'dockS', k: 'dockiron', x: 12.5, z: -11.9, door: true, cost: 90, up: [12.5, -9.0] },
    { id: 'steelmill', k: 'steelmill', x: 12.5, z: -8.0, cost: 120, up: [12.5, -5.0] },
    { id: 'show2', k: 'gallery', name: 'Quầy Phòng Làm Việc', spots: ['bayO1', 'bayO2'], x: 12.5, z: -.4, cost: 170, money: [9.5, -.4], up: [16.0, -1.6], hire: [16.0, .6], hireCost: 150 },
    { id: 'bayO1', k: 'bay', name: 'Bục phòng làm việc', icon: '🖥️', rooms: ['office'], x: 10.0, z: 3.0, cost: 200, up: [10.0, 5.9] },
    { id: 'bayO2', k: 'bay', name: 'Bục phòng làm việc', icon: '🖥️', rooms: ['office'], x: 15.0, z: 3.0, cost: 240, up: [15.0, 5.9] },
    // ===== Xưởng dệt & phòng khách: cánh trái (x -17..-8) =====
    { id: 'wingL', k: 'area', name: 'Cánh trái', rect: [-17, -13, -8, 7], x: -6.5, z: -2.0 },
    { id: 'dockF', k: 'dockfabric', x: -12.5, z: -11.9, door: true, cost: 300, up: [-12.5, -9.0] },
    { id: 'loom', k: 'loom', x: -12.5, z: -8.0, cost: 400, up: [-12.5, -5.0] },
    { id: 'show3', k: 'gallery', name: 'Quầy Phòng Ngủ', spots: ['bayB1', 'bayB2'], x: -12.5, z: -.4, cost: 350, money: [-15.6, -.4], up: [-9.4, -1.6], hire: [-9.4, .6], hireCost: 200 },
    { id: 'bayB1', k: 'bay', name: 'Bục phòng ngủ', icon: '🛏️', rooms: ['bedroom', 'kids'], x: -15.0, z: 3.0, cost: 380, up: [-15.0, 5.9] },
    { id: 'bayB2', k: 'bay', name: 'Bục phòng ngủ', icon: '🛏️', rooms: ['bedroom', 'kids'], x: -10.0, z: 3.0, cost: 450, up: [-10.0, 5.9] },
    // ===== Showroom cao cấp: sảnh phải (x 17..26) =====
    { id: 'hallR', k: 'area', name: 'Sảnh bếp & phòng tắm', icon: '🍳', rect: [17, -13, 26, 7], x: 15.5, z: -2.0 },
    { id: 'show4', k: 'gallery', name: 'Quầy Bếp & Phòng Tắm', icon: '🍳', vip: true, mult: 2, spots: ['bayK1', 'bayH1'], x: 21.5, z: -.4, cost: 360, money: [18.5, -.4], up: [25.0, -1.6], hire: [25.0, .6], hireCost: 220 },
    { id: 'bayK1', k: 'bay', name: 'Bục nhà bếp', icon: '🍳', rooms: ['kitchen'], x: 19.0, z: 3.0, cost: 460, up: [19.0, 5.9] },
    { id: 'bayH1', k: 'bay', name: 'Bục phòng tắm', icon: '🛁', rooms: ['bath'], x: 24.0, z: 3.0, cost: 540, up: [24.0, 5.9] },
  ],
  plan: [
    // 0. Xưởng mộc: chọn món phòng khách, gỗ → ván → lắp
    'padP', 'lv:dockW', 'cash:show', 'lv:sawmill', 'lv:show', 'stage',
    // 1. Xưởng thép: phòng làm việc + nâng bục lên nguyên liệu thép
    'padHR', 'dockS', 'steelmill', 'show2', 'bayO1', 'bayO2', 'cash:show2', 'lv:bayL1', 'lv:bayL2', 'lv:bayO1', 'stage',
    // 2. Xưởng dệt: phòng ngủ
    'dockF', 'loom', 'show3', 'bayB1', 'lv:dockW', 'lv:sawmill', 'bayB2', 'cash:show3', 'lv:loom', 'lv:dockF', 'lv:bayO2', 'lv:steelmill', 'lv:dockS', 'lv:show2', 'lv:bayB1', 'lv:bayB2', 'lv:show', 'stage',
    // 3. Bếp & phòng tắm trước, rồi mới nâng dây chuyền cao cấp (quầy phải có trước bục)
    'show4', 'bayK1', 'bayH1', 'cash:show4', 'lv:dockS', 'lv:steelmill', 'lv:dockF', 'lv:loom', 'lv:bayL1', 'lv:bayL2', 'lv:bayO1', 'lv:bayK1', 'stage',
    // 4. Hoàng gia + dòng phòng trẻ / ban công
    'lv:bayB1', 'lv:bayB2', 'lv:bayO2', 'lv:bayH1', 'lv:bayH1', 'lv:bayK1', 'lv:dockW', 'lv:sawmill', 'lv:dockS', 'lv:steelmill', 'lv:dockF', 'lv:loom',
    'lv:bayL1', 'lv:bayL2', 'lv:bayO1', 'lv:bayO2', 'lv:bayB1', 'lv:bayB2', 'lv:bayK1', 'lv:bayH1', 'lv:show2', 'lv:show3', 'lv:show4', 'finish',
  ],
  quests: [
    // --- Xưởng mộc nhỏ ---
    { type: 'pick', id: 'bayL1', icon: '📋', text: 'Đứng ô tím bên phải bục phòng khách, chọn món để bắt đầu lắp', r: 6 },
    { type: 'deliver', item: 'log', n: 4, icon: '🚚', text: 'Lấy gỗ xe tải vừa dỡ ở bến nhập, bỏ vào Máy cưa xẻ', r: 6 },
    { type: 'deliver', item: 'plank', n: 4, icon: '🟫', text: 'Nạp mẻ máy cưa (ô xanh), mang ván tới bục món bạn đã chọn', r: 6 },
    { type: 'pick', id: 'bayL2', icon: '📋', text: 'Chọn món thứ hai cho bục kia — khác món đang làm, bán bộ được cộng giá', r: 8 },
    { type: 'sell', n: 3, icon: '💁', text: 'Món ráp xong trên bục – khách tự lấy, đứng ô TÍNH TIỀN để bán', r: 8 },
    { type: 'collect', n: 30, icon: '💵', text: 'Thu tiền khách để lại ở quầy', r: 8 },
    { type: 'unlock', id: 'padP', icon: '💪', text: 'Mở Phòng Tập & Thay Đồ (sau tường xưởng)', r: 10 },
    { type: 'upgrade', key: 'cap', n: 2, icon: '🧺', text: 'Nâng Sức chứa lên Lv2 (bê nhiều nguyên liệu hơn)', r: 12 },
    { type: 'unlock', id: 'cash:show', icon: '💁', text: 'Thuê Thu ngân cho quầy', r: 15 },
    { type: 'level', id: 'dockW', n: 1, icon: '🚚', text: 'Nâng cấp Bến nhập gỗ (xe tải chở nhiều hơn)', r: 15 },
    { type: 'stage', n: 1, icon: '⚙️', text: 'Mở Xưởng Thép & Phòng Làm Việc', r: 30 },
    // --- Xưởng thép ---
    { type: 'unlock', id: 'padHR', icon: '👥', text: 'Mở Phòng Nhân Sự', r: 30 },
    { type: 'upgrade', key: 'hire', n: 1, icon: '👷', text: 'Thuê thợ phụ đầu tiên (bê nguyên liệu, đứng máy, lau dọn)', r: 30 },
    { type: 'unlock', id: 'steelmill', icon: '⚙️', text: 'Lắp Máy cán thép (thép cuộn → khung thép)', r: 35 },
    { type: 'pick', id: 'bayO1', icon: '🖥️', text: 'Chọn món phòng làm việc: bàn, ghế văn phòng hoặc kệ hồ sơ', r: 35 },
    { type: 'level', id: 'bayL1', n: 1, icon: '⬆️', text: 'Nâng bục phòng khách lên Lv2 — món đang chọn thêm khung thép, bán đắt hơn', r: 40 },
    { type: 'happy', n: 15, icon: '😍', text: 'Phục vụ nhanh 15 khách hài lòng', r: 40 },
    { type: 'event', n: 1, icon: '🎉', text: 'Hoàn thành 1 sự kiện (khung cam ở giữa)', r: 40 },
    { type: 'stage', n: 2, icon: '🧵', text: 'Mở Xưởng Dệt & Phòng Khách (cần ★2)', r: 60 },
    // --- Xưởng dệt ---
    { type: 'unlock', id: 'loom', icon: '🧵', text: 'Lắp Máy dệt (bông → vải)', r: 60 },
    { type: 'level', id: 'sawmill', n: 2, icon: '🪚', text: 'Nâng Máy cưa lên Lv3 — nhiều bục đang tranh từng tấm ván', r: 65 },
    { type: 'unlock', id: 'bayB1', icon: '🛏️', text: 'Dựng bục phòng ngủ', r: 60 },
    { type: 'pick', id: 'bayB1', icon: '📋', text: 'Chọn món phòng ngủ: giường, tủ áo, tab đầu giường hoặc bàn trang điểm', r: 65 },
    { type: 'unlock', id: 'bayB2', icon: '🛏️', text: 'Dựng bục phòng ngủ thứ hai (chọn món khác để thành bộ)', r: 70 },
    { type: 'happy', n: 40, icon: '🧹', text: 'Giữ bục sạch sẽ: phục vụ 40 khách hài lòng', r: 70 },
    { type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền', r: 70 },
    { type: 'upgrade', key: 'hire', n: 3, icon: '👷', text: 'Thuê đủ 3 thợ phụ (nhiều bục cần lau dọn)', r: 80 },
    { type: 'stage', n: 3, icon: '💎', text: 'Mở Nguyên Liệu Cao Cấp (cần ★3)', r: 100 },
    // --- Nguyên liệu cao cấp ---
    { type: 'level', id: 'steelmill', n: 2, icon: '✨', text: 'Máy cán thép Lv3: mở dây chuyền khung inox', r: 100 },
    { type: 'level', id: 'loom', n: 2, icon: '🎀', text: 'Máy dệt Lv3: mở dây chuyền vải nhung', r: 110 },
    { type: 'unlock', id: 'show4', icon: '🍳', text: 'Mở quầy Bếp & Phòng tắm (giá gấp đôi)', r: 120 },
    { type: 'pick', id: 'bayK1', icon: '🍳', text: 'Chọn món nhà bếp: bàn ăn, ghế ăn, tủ bếp hoặc đảo bếp', r: 125 },
    { type: 'level', id: 'bayL1', n: 2, icon: '💎', text: 'Nâng bục phòng khách lên Lv3 — nguyên liệu cao cấp, giá cao hơn', r: 130 },
    { type: 'upgrade', key: 'hire', n: 5, icon: '👷', text: 'Thuê đủ 5 thợ phụ', r: 150 },
    { type: 'stage', n: 4, icon: '👑', text: 'Mở Đế Chế Nội Thất (cần ★4)', r: 180 },
    // --- Đế chế ---
    { type: 'level', id: 'bayH1', n: 3, icon: '👑', text: 'Nâng bục phòng tắm lên cấp hoàng gia', r: 200 },
    { type: 'level', id: 'bayL1', n: 3, icon: '👑', text: 'Nâng bục phòng khách lên cấp hoàng gia', r: 220 },
    { type: 'upgrade', key: 'hire', n: 6, icon: '👷', text: 'Thuê đủ 6 thợ phụ', r: 250 },
    { type: 'star', n: 5, icon: '⭐', text: 'Đạt ★5 danh tiếng', r: 300 },
    { type: 'complete', icon: '🏁', text: 'Hoàn tất mọi hạng mục (bấm thanh tiến độ để xem)', r: 200 },
    { type: 'expand', icon: '🏆', text: 'CHINH PHỤC Đế chế Nội thất – đích cuối cùng!', r: 0 },
  ],
};

/* =====================================================================
   THEME
   ===================================================================== */
// bến nhập: mỗi chuyến chở load kiện / pallet đã mở (dồn cho loại đang cần) · máy lớn: 1 lần nạp chạy được batch kiện
const DOCK_LV = { max: 3, every: [10, 8.5, 7, 6], load: [6, 8, 10, 12], cap: [12, 16, 20, 26], base: 120 };
const MACHINE_LV = { max: 3, iv: [1.3, 1.05, .62, .45], cap: [8, 12, 16, 20], batch: [8, 12, 16, 24], base: 160 };
defineTheme({
  id: 'furniture',
  saveKey: 'woody-home-save-v4',   // v4: chọn món theo phòng, nâng cấp đổi nguyên liệu
  strings: {
    title: 'Woody Home', pageTitle: 'Woody Home – Furniture Tycoon 3D', loadingIcon: '🪑', loading: 'Đang bào gỗ…',
    chainTitle: 'Xưởng nội thất', finalGoal: 'Chinh phục Đế chế Nội thất',
    winTitle: 'Chinh phục Đế chế Nội thất!', winText: 'Từ một xưởng mộc nhỏ, bạn đã dựng nên cả một tổ hợp nội thất hoàng gia tự vận hành: xe tải chở nguyên liệu, thợ phụ đứng máy và lau dọn, khách tự chọn đồ. Cảm ơn bạn đã chơi!',
  },
  outfits: {
    player: { skin: '#f3c7a5', shirt: '#3d6b99', pants: '#4e342e', hat: 'cap', hatColor: '#f9a825', apron: '#a1887f', scale: 1.06 },
    playerTiers: [
      {},
      { shirt: '#c62828', apron: '#6d4c41', tie: '#ffd54f' },
      { shirt: '#263238', apron: '#ff8f00', tie: '#ff8f00', badge: true, hatColor: '#ff8f00' },
      { shirt: '#1a237e', apron: '#d4af37', tie: '#ffd23f', badge: true, hatColor: '#ffd23f', pants: '#1a1a2e' },
    ],
    staff: { shirt: '#8d6e63', hatColor: '#f9a825', apron: '#d7ccc8' },
    staffTiers: [
      {},
      { shirt: '#ef6c00', hatColor: '#ffffff', tie: '#ffeb3b' },
      { shirt: '#2e7d32', hatColor: '#ffd23f', apron: '#c8e6c9', tie: '#ffffff' },
      { shirt: '#1a1a2e', hatColor: '#ffc400', apron: '#ffc400', tie: '#ffc400', badge: true, pants: '#1a1a2e' },
    ],
    cashier: { shirt: '#00897b' },
  },
  upgrades: {
    hire: { name: 'Thợ phụ', icon: '👷', max: 7, desc: l => l + ' người (bê nguyên liệu, đứng máy, lau dọn)' },
    scap: { name: 'Sức chứa thợ phụ' }, sspeed: { name: 'Tốc độ thợ phụ' },
  },
  boosters: [{ k: 'turbo', name: 'Máy móc siêu tốc', desc: 'Máy lớn & thợ ráp làm nhanh x2' }],
  balance: { spawn: { walker: 6.5 } },
  events: {
    rush: { name: 'Mùa sale nội thất', icon: '🏷️', goalMul: .3 },
    party: { star: 99 },   // bục nội thất không cho bê món đi nơi khác -> tắt sự kiện giao tiệc
    fix: { name: 'Máy kẹt nguyên liệu', icon: '🔧' },
    critic: { name: 'Nhà thiết kế nội thất', icon: '🧐', desc: () => 'Phục vụ nhà thiết kế trước khi hết giờ (trả x3)' },
    brief: { name: 'Đơn thiết kế nội thất', icon: '📐', desc: (n, it) => `Bán ${n} ${it} — món khách vừa đặt` },
  },

  init() {
    TX.logEnd = ctex(128, 128, g => {
      g.fillStyle = '#e8c48a'; g.fillRect(0, 0, 128, 128);
      for (let r = 58; r > 4; r -= 9) { g.strokeStyle = r % 2 ? '#c99a5b' : '#d8ae72'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.stroke(); }
      g.strokeStyle = '#7b5233'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 61, 0, TAU); g.stroke();
    });
    TX.oakEnd = ctex(128, 128, g => {
      g.fillStyle = '#b07040'; g.fillRect(0, 0, 128, 128);
      for (let r = 58; r > 4; r -= 7) { g.strokeStyle = r % 2 ? '#8d5a2b' : '#a0663a'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.stroke(); }
      g.strokeStyle = '#4e342e'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 61, 0, TAU); g.stroke();
    });
    const grain = (base, line, seed) => ctex(256, 64, g => {
      g.fillStyle = base; g.fillRect(0, 0, 256, 64); const r = RNG(seed);
      for (let i = 0; i < 14; i++) { g.strokeStyle = line; g.globalAlpha = .35 + r() * .3; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * 64; g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x / 40 + i) * 3); g.stroke(); }
      g.globalAlpha = 1;
    });
    TX.wood = grain('#d7a86e', '#a87543', 3); TX.woodDark = grain('#8d5a3b', '#5d3a22', 5);
    TX.oak = grain('#a8693a', '#7a4522', 7); TX.walnut = grain('#5d3a22', '#3b2314', 9);
    TX.fabric = ctex(128, 128, g => { g.fillStyle = '#26a69a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#80cbc4'; g.lineWidth = 6; for (let i = -128; i < 256; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); } });
    TX.velvet = ctex(128, 128, g => { g.fillStyle = '#8e1b3a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d4af37'; g.fillRect(0, 56, 128, 16); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 128; i += 8) g.fillRect(i, 0, 3, 128); });
    TX.hazard = ctex(128, 16, g => { g.fillStyle = '#ffc400'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#263238'; for (let x = -16; x < 144; x += 16) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 8, 16); g.lineTo(x + 16, 0); g.lineTo(x + 8, 0); g.fill(); } });
    TX.cotton = ctex(64, 64, g => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e0e0e0'; const r = RNG(2); for (let i = 0; i < 30; i++) g.fillRect(r() * 64, r() * 64, 3, 2); });
    TX.safety = ctex(128, 170, g => {
      g.fillStyle = '#ffc400'; g.fillRect(0, 0, 128, 170); g.fillStyle = '#263238'; g.fillRect(0, 0, 128, 26); g.fillRect(0, 144, 128, 26);
      g.fillStyle = '#ffc400'; g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; g.fillText('AN TOÀN', 64, 19); g.fillText('LAO ĐỘNG', 64, 163);
      g.fillStyle = '#263238'; g.beginPath(); g.moveTo(64, 38); g.lineTo(108, 124); g.lineTo(20, 124); g.closePath(); g.fill();
      g.fillStyle = '#ffc400'; g.font = 'bold 54px sans-serif'; g.fillText('!', 64, 116);
    });
    TX.fire = ctex(64, 64, g => { g.fillStyle = '#d32f2f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('PCCC', 32, 28); g.fillRect(26, 36, 12, 20); });
    TX.art = [
      ctex(128, 96, g => { g.fillStyle = '#f5ebe0'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#e07a5f'; g.beginPath(); g.arc(44, 50, 26, 0, TAU); g.fill(); g.fillStyle = '#3d405b'; g.fillRect(70, 20, 34, 56); g.fillStyle = '#81b29a'; g.fillRect(20, 70, 90, 10); }),
      ctex(128, 96, g => { const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#ffcc80'); gr.addColorStop(1, '#ff7043'); g.fillStyle = gr; g.fillRect(0, 0, 128, 96); g.fillStyle = '#4e342e'; g.beginPath(); g.moveTo(0, 96); g.lineTo(40, 50); g.lineTo(70, 75); g.lineTo(100, 40); g.lineTo(128, 70); g.lineTo(128, 96); g.fill(); }),
      ctex(128, 96, g => { g.fillStyle = '#263238'; g.fillRect(0, 0, 128, 96); g.strokeStyle = '#ffd54f'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(64, 48, 8 + i * 7, 0, PI * (1 + i * .15)); g.stroke(); } }),
    ];
    // vật liệu dùng chung cho nội thất (gộp được khi vẽ)
    Object.assign(M, {
      pine: stdMat(TX.wood), pineDark: stdMat(TX.woodDark), oak: stdMat(TX.oak), walnut: stdMat(TX.walnut),
      steel: mat('#78909c', { m: .6, r: .35 }), chrome: mat('#e0e0e0', { m: .9, r: .15 }), gold: mat('#d4af37', { m: .7, r: .25 }),
      teal: mat('#26a69a'), teal2: mat('#4db6ac'), velvet: mat('#8e1b3a'), velvet2: mat('#b0284f'), royal: mat('#4a148c'), royal2: mat('#6a1b9a'),
      white: mat('#fafafa'), blanket: mat('#ef9a9a'),
    });
    M.oakGloss = new THREE.MeshStandardMaterial({ map: TX.oak, roughness: .25, metalness: .1 });
    GEO.bigLog = new THREE.CylinderGeometry(.2, .2, 1.5, 12);
    GEO.log = new THREE.CylinderGeometry(.13, .13, .62, 12); GEO.log.rotateZ(PI / 2); GEO.log.translate(0, .13, 0);
    GEO.logMat = [mat('#7b5233'), stdMat(TX.logEnd), stdMat(TX.logEnd)];
    GEO.oakMat = [mat('#4e342e'), stdMat(TX.oakEnd), stdMat(TX.oakEnd)];
    GEO.plank = new THREE.BoxGeometry(.66, .07, .3); GEO.plank.translate(0, .035, 0);
    GEO.roll = new THREE.CylinderGeometry(.12, .12, .52, 16); GEO.roll.rotateZ(PI / 2); GEO.roll.translate(0, .12, 0);
    GEO.rollMat = [stdMat(TX.fabric), mat('#e0f2f1'), mat('#e0f2f1')];
    GEO.velvetMat = [stdMat(TX.velvet), mat('#f8bbd0'), mat('#f8bbd0')];
    GEO.bale = new THREE.BoxGeometry(.5, .3, .36); GEO.bale.translate(0, .15, 0);
  },

  /* ---------- Vật phẩm. h = chiều cao khi xếp chồng ---------- */
  items: {
    // nguyên liệu thô (xe tải chở tới)
    log: { h: .26, price: 1, icon: '🌲', name: 'Gỗ thông', grid: { cols: 1, rows: 2, gz: .28 }, build: () => new THREE.Mesh(GEO.log, GEO.logMat) },
    oak: { h: .26, price: 2, icon: '🌳', name: 'Gỗ sồi', grid: { cols: 1, rows: 2, gz: .28 }, build: () => new THREE.Mesh(GEO.log, GEO.oakMat) },
    steel: {
      h: .16, price: 1, icon: '⚙️', name: 'Thép cuộn', grid: { cols: 2, rows: 1, gx: .36 },
      build: () => { const m = mesh(new THREE.TorusGeometry(.13, .06, 8, 16), M.steel); m.rotation.x = PI / 2; m.position.y = .06; const g = new THREE.Group(); g.add(m); return g; },
    },
    inox: {
      h: .12, price: 2, icon: '🥈', name: 'Thanh inox',
      build: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) g.add(at(box(.6, .1, .08, M.chrome), 0, .05, (i - 1) * .09)); return g; },
    },
    cotton: { h: .3, price: 1, icon: '☁️', name: 'Kiện bông', build: () => { const m = new THREE.Mesh(GEO.bale, stdMat(TX.cotton)); for (const x of [-.15, .15]) m.add(at(box(.03, .31, .37, '#8d6e63'), x, .15, 0)); return m; } },
    silk: {
      h: .22, price: 2, icon: '🐛', name: 'Kén tơ tằm',
      build: () => { const g = new THREE.Group(); g.add(at(box(.46, .12, .32, '#c49a6c'), 0, .06, 0)); for (let i = 0; i < 6; i++) { const c = sph(.06, '#fff8e1', 8, 6); c.scale.set(1, .7, 1.4); at(c, -.15 + (i % 3) * .15, .16, i < 3 ? -.07 : .07); g.add(c); } return g; },
    },
    // nguyên liệu đã chế biến (ra từ máy lớn)
    plank: { h: .075, price: 2, icon: '🟫', name: 'Ván gỗ', build: () => new THREE.Mesh(GEO.plank, M.pine) },
    plank2: { h: .075, price: 4, icon: '🟤', name: 'Ván sồi bóng', build: () => new THREE.Mesh(GEO.plank, M.oakGloss) },
    frame: {
      h: .1, price: 2, icon: '🔩', name: 'Khung thép',
      build: () => { const g = new THREE.Group(); for (const z of [-.13, .13]) g.add(at(box(.62, .05, .05, M.steel), 0, .025, z)); for (const x of [-.28, .28]) g.add(at(box(.05, .05, .3, M.steel), x, .075, 0)); return g; },
    },
    frame2: {
      h: .1, price: 4, icon: '✨', name: 'Khung inox',
      build: () => { const g = new THREE.Group(); for (const z of [-.13, .13]) g.add(at(box(.62, .05, .05, M.chrome), 0, .025, z)); for (const x of [-.28, .28]) g.add(at(box(.05, .05, .3, M.chrome), x, .075, 0)); g.add(at(box(.1, .04, .1, M.gold), 0, .05, 0)); return g; },
    },
    fabric: { h: .24, price: 2, icon: '🧵', name: 'Vải bông', grid: { cols: 1, rows: 2, gz: .26 }, build: () => new THREE.Mesh(GEO.roll, GEO.rollMat) },
    fabric2: { h: .24, price: 4, icon: '🎀', name: 'Vải nhung', grid: { cols: 1, rows: 2, gz: .26 }, build: () => new THREE.Mesh(GEO.roll, GEO.velvetMat) },
    // nội thất theo phòng × 4 cấp nguyên liệu – xem SKUS
    ...catalogItems(),
    trash: { name: 'Mùn cưa' },
  },

  /* ---------- Loại trạm ---------- */
  stations: {
    // bến nhập hàng: pallet thứ 2 (nguyên liệu cao cấp) mở ở Lv3
    dockwood: { role: 'receiver', name: 'Bến nhập gỗ', icon: '🚚', items: ['log', 'oak'], unlock: [0, 2], color: '#8d5a3b', truckColor: '#6d4c41', grid: { cols: 2, rows: 3, gx: .64, gz: .3 }, lv: DOCK_LV },
    dockiron: { role: 'receiver', name: 'Bến nhập thép', icon: '🚛', items: ['steel', 'inox'], unlock: [0, 2], color: '#455a64', truckColor: '#1565c0', lv: DOCK_LV },
    dockfabric: { role: 'receiver', name: 'Bến nhập bông & tơ', icon: '🚐', items: ['cotton', 'silk'], unlock: [0, 2], color: '#00897b', truckColor: '#00897b', lv: DOCK_LV },
    // máy lớn: dây chuyền cao cấp mở ở Lv3
    sawmill: { role: 'machine', name: 'Máy cưa xẻ gỗ', icon: '🪚', model: buildSawmill, lines: [{ in: 'log', out: 'plank' }, { in: 'oak', out: 'plank2', lv: 2 }], lv: MACHINE_LV },
    steelmill: { role: 'machine', name: 'Máy cán thép', icon: '⚙️', model: buildSteelmill, lines: [{ in: 'steel', out: 'frame' }, { in: 'inox', out: 'frame2', lv: 2 }], lv: MACHINE_LV },
    loom: { role: 'machine', name: 'Máy dệt', icon: '🧵', model: buildLoom, lines: [{ in: 'cotton', out: 'fabric' }, { in: 'silk', out: 'fabric2', lv: 2 }], lv: MACHINE_LV },
    // bục lắp ráp: chọn món trong catalog theo phòng (entity.rooms)
    bay: { role: 'spot', name: 'Bục lắp ráp', icon: '🛠️', catalog: SKUS, lv: SPOT_LV },
    gallery: { name: 'Quầy thu ngân' },
    padP: { name: 'Phòng Tập & Thay Đồ' },
    padHR: { name: 'Phòng Nhân Sự' },
  },

  stores: [STORE],
  // giá: phong cách hot +30%, tay nghề tối đa +12%, bộ 2 món cùng phòng +10%
  priceMul(t, S) {
    const it = ITEM[t]; if (!it || !it.room) return 1;
    let m = 1;
    if (S.trend && S.trend.room === it.room) m *= 1.3;
    const made = (S.st.mastery && S.st.mastery[it.sku]) || 0;
    m *= 1 + Math.min(6, Math.floor(made / 8)) * .02;
    let n = 0; for (const e of S.entList) { const s = e.isSpot && e.sku && e.sku(); if (s && s.room === it.room) n++; }
    if (n >= 2) m *= 1 + .1 * (n - 1);
    return m;
  },
  tick(S, dt) {
    if (S.stage() < 1) { S.trend = null; return; }
    if (!S.trend) S.trend = { t: 45 };
    if ((S.trend.t -= dt) > 0) return;
    const rooms = [];
    for (const e of S.entList) {
      const s = e.isSpot && e.sku && e.sku();
      if (s && !rooms.some(r => r.id === s.room)) rooms.push(ROOMS[s.room]);
    }
    if (!rooms.length) { S.trend = { t: 20 }; return; }
    const R = rooms[Math.floor(Math.random() * rooms.length)];
    S.trend = { room: R.id, name: R.name, icon: R.icon, t: 140 };
    return `🔥 Phong cách hot: ${R.icon} <b>${R.name}</b> — giá +30% trong 2 phút`;
  },
  onEmit(type, data, S) {
    if (type !== 'sell' || !data.order) return;
    const st = S.st; st.mastery = st.mastery || {};
    let msg = '';
    for (const id in data.order) {
      const it = ITEM[id]; if (!it || !it.sku) continue;
      const before = Math.floor((st.mastery[it.sku] || 0) / 8);
      st.mastery[it.sku] = (st.mastery[it.sku] || 0) + (data.order[id] || 1);
      const after = Math.floor(st.mastery[it.sku] / 8);
      if (after > before && after <= 6) msg = `🏅 Tay nghề ${it.icon} ${it.name}: giá dòng này +${after * 2}%`;
    }
    return msg;
  },
});
