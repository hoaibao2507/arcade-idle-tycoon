/* =====================================================================
 THEME: NỘI THẤT — "Woody Home"
 Đặc thù: chuỗi sản xuất nhiều tầng.
   Bãi gỗ (gỗ tròn) → Máy cưa (tấm ván) / Máy tiện (chân gỗ) / Buồng sơn (ván sơn)
   → Bàn lắp ráp (ghép NHIỀU loại linh kiện theo công thức) → thành phẩm
   → bày lên bục ở Phòng trưng bày → khách đi xem, tự lấy món ưng ý, ra quầy trả tiền.
 Mỗi chi nhánh mở thêm linh kiện & món nội thất mới.
 ===================================================================== */
import { defineTheme, THREE, PI, TAU, RNG, mat, mesh, rbox, box, cyl, at, ctex, stdMat, progressBar, addLedge, buildWorkbench, buildMachine, levelColors } from '../../engine/api.js';

const TX = {}, GEO = {};

/* ---------- Model riêng ---------- */
// Bãi gỗ: đống gỗ tròn phía sau + gờ đặt hàng phía trước
function buildLogYard() {
  const g = new THREE.Group(), cols = ['#8d6e63', '#6d4c41', '#546e7a', '#c9a227'];
  const base = rbox(1.9, .14, 1.5, .04, mat(cols[0])); base.material = base.material.clone(); at(base, 0, .07, -.15); g.add(base);
  const bark = mat('#7b5233'), end = stdMat(TX.logEnd);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
    const l = new THREE.Mesh(GEO.bigLog, [bark, end, end]); l.rotation.z = PI / 2;
    at(l, 0, .36 + row * .4, -.6 + (i - (3 - row) / 2) * .42 + .2); l.rotation.y = 0; l.castShadow = true; g.add(l);
  }
  for (const x of [-.85, .85]) g.add(at(box(.1, 1.5, .1, '#5d4037'), x, .75, -.55));
  g.add(at(rbox(.6, .32, .05, .02, '#ffd23f'), 0, 1.55, -.45));
  addLedge(g);
  const bar = progressBar(g, 2.0, 1.0);
  return { g, base, bar, setLevel(l) { base.material.color.set(cols[l]); } };
}
// Máy cưa: bàn chế biến + lưỡi cưa tròn quay khi đang cưa
function buildSaw(def, st) {
  const m = buildWorkbench({ output: def.output || st.output, color: '#b0bec5', levelColors: ['#b0bec5', '#90a4ae', '#7e57c2', '#c9a227'], decor: false });
  const hood = rbox(.5, .32, .7, .05, '#f9a825'); at(hood, 0, 1.1, -.1); m.g.add(hood);
  const blade = mesh(new THREE.CylinderGeometry(.3, .3, .03, 20), mat('#cfd8dc', { m: .7, r: .25 })); blade.rotation.x = PI / 2; at(blade, 0, 1.0, .05);
  const teeth = mesh(new THREE.TorusGeometry(.3, .025, 4, 20), mat('#78909c', { m: .6 })); blade.add(teeth); teeth.rotation.x = PI / 2;
  m.g.add(blade);
  m.tick = (t, on) => { blade.rotation.y += on ? .5 : .02; };
  return m;
}
// Máy tiện: thân máy nằm ngang có trục quay
function buildLathe(def, st) {
  const m = buildWorkbench({ output: def.output || st.output, color: '#90caf9', levelColors: ['#90caf9', '#64b5f6', '#7e57c2', '#c9a227'], decor: false });
  m.g.add(at(rbox(.42, .45, .5, .05, '#1e88e5'), -.7, 1.12, -.2));
  m.g.add(at(rbox(.3, .3, .4, .05, '#1e88e5'), .7, 1.05, -.2));
  const spin = cyl(.07, .07, 1.0, '#d7a86e', 10); spin.rotation.z = PI / 2; at(spin, 0, 1.12, -.2); m.g.add(spin);
  m.tick = (t, on) => { spin.rotation.x += on ? .6 : 0; };
  return m;
}
// Buồng sơn: khung buồng + bình phun
function buildPaintBooth(def, st) {
  const m = buildWorkbench({ output: def.output || st.output, color: '#e1bee7', levelColors: ['#e1bee7', '#ce93d8', '#7e57c2', '#c9a227'], decor: false });
  for (const x of [-.95, .95]) m.g.add(at(box(.08, 1.3, .08, '#78909c'), x, 1.5, -.45));
  m.g.add(at(box(2.0, .12, .7, '#ab47bc'), 0, 2.15, -.2));
  const can = new THREE.Group(); can.add(at(cyl(.08, .08, .25, '#ff7043', 10), 0, 0, 0)); can.add(at(cyl(.03, .03, .08, '#424242', 6), 0, .16, 0));
  at(can, 0, 1.75, .1); can.rotation.x = .9; m.g.add(can);
  m.tick = (t, on) => { can.position.x = on ? Math.sin(t * 7) * .45 : 0; };
  return m;
}

defineTheme({
  id: 'furniture',
  strings: {
    title: 'Woody Home', pageTitle: 'Woody Home – Furniture Tycoon 3D', loadingIcon: '🪑', loading: 'Đang bào gỗ…',
    chainTitle: 'Chuỗi xưởng nội thất', finalGoal: 'Xây dựng Đế chế Nội thất',
    winTitle: 'Đế chế Nội thất!', winText: 'Mọi xưởng nội thất của bạn đã tự vận hành: thợ phụ bê gỗ, máy chạy liên tục, khách tự chọn đồ. Cảm ơn bạn đã chơi!',
  },
  outfits: {
    player: { skin: '#f3c7a5', shirt: '#3d6b99', pants: '#4e342e', hat: 'cap', hatColor: '#f9a825', apron: '#a1887f', scale: 1.06 },
    staff: { shirt: '#8d6e63', hatColor: '#f9a825', apron: '#d7ccc8' },
    cashier: { shirt: '#00897b' },
  },
  upgrades: {
    hire: { name: 'Thợ phụ', icon: '👷', desc: l => l + ' người (bê linh kiện, bày hàng)' },
    scap: { name: 'Sức chứa thợ phụ' }, sspeed: { name: 'Tốc độ thợ phụ' },
  },
  boosters: [{ k: 'turbo', name: 'Máy móc siêu tốc', desc: 'Máy cưa & bàn ráp làm nhanh x2' }],
  // đồ nội thất làm lâu hơn đồ ăn → khách đến thưa hơn, sự kiện vừa sức hơn
  balance: { spawn: { walker: 6.5, car: 8, bike: 8 } },
  events: {
    rush: { name: 'Mùa sale nội thất', icon: '🏷️', goalMul: .22 },
    party: {
      name: 'Đơn hàng văn phòng', icon: '🏢', goalMul: .6, desc: (n, it) => `Mang ${n} ${it} lên pallet giao cho công ty`,
      model: () => {   // pallet gỗ + biển "ĐƠN HÀNG"
        const g = new THREE.Group();
        for (const z of [-.45, 0, .45]) g.add(at(box(1.3, .06, .3, '#c49a6c'), 0, .2, z));
        for (const x of [-.55, 0, .55]) g.add(at(box(.14, .17, 1.3, '#a1785a'), x, .085, 0));
        g.add(at(box(.08, 1.2, .08, '#6d4c41'), -.7, .6, -.7));
        const sign = mesh(new THREE.PlaneGeometry(.9, .32), new THREE.MeshStandardMaterial({ map: TX.order }), false); at(sign, -.25, 1.1, -.69); g.add(sign);
        return { g, top: .23 };
      },
    },
    fix: { name: 'Sự cố kho hàng', icon: '🔧' },
    critic: { name: 'Nhà thiết kế nội thất', icon: '🧐', desc: () => 'Phục vụ nhà thiết kế trước khi hết giờ (trả x3)' },
  },

  init() {
    TX.logEnd = ctex(128, 128, g => {
      g.fillStyle = '#e8c48a'; g.fillRect(0, 0, 128, 128);
      for (let r = 58; r > 4; r -= 9) { g.strokeStyle = r % 2 ? '#c99a5b' : '#d8ae72'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.stroke(); }
      g.strokeStyle = '#7b5233'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 61, 0, TAU); g.stroke();
    });
    const grain = (base, line, seed) => ctex(256, 64, g => {
      g.fillStyle = base; g.fillRect(0, 0, 256, 64); const r = RNG(seed);
      for (let i = 0; i < 14; i++) { g.strokeStyle = line; g.globalAlpha = .35 + r() * .3; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * 64; g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x / 40 + i) * 3); g.stroke(); }
      g.globalAlpha = 1;
    });
    TX.wood = grain('#d7a86e', '#a87543', 3);
    TX.woodDark = grain('#8d5a3b', '#5d3a22', 5);
    TX.fabric = ctex(128, 128, g => { g.fillStyle = '#26a69a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#80cbc4'; g.lineWidth = 6; for (let i = -128; i < 256; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); } });
    TX.order = ctex(256, 96, g => { g.fillStyle = '#1e88e5'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#fff'; g.font = 'bold 44px "Baloo 2",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ĐƠN HÀNG', 128, 52); });
    GEO.bigLog = new THREE.CylinderGeometry(.2, .2, 1.5, 12);
    GEO.log = new THREE.CylinderGeometry(.13, .13, .62, 12); GEO.log.rotateZ(PI / 2); GEO.log.translate(0, .13, 0);
    GEO.logMat = [mat('#7b5233'), stdMat(TX.logEnd), stdMat(TX.logEnd)];
    GEO.plank = new THREE.BoxGeometry(.66, .07, .3); GEO.plank.translate(0, .035, 0);
    const w = stdMat(TX.wood); GEO.plankMat = [w, w, w, w, w, w];
    GEO.roll = new THREE.CylinderGeometry(.12, .12, .52, 16); GEO.roll.rotateZ(PI / 2); GEO.roll.translate(0, .12, 0);
    GEO.rollMat = [stdMat(TX.fabric), mat('#e0f2f1'), mat('#e0f2f1')];
    GEO.wood = stdMat(TX.wood); GEO.woodDark = stdMat(TX.woodDark);
  },

  /* ---------- Vật phẩm. h = chiều cao khi xếp chồng ---------- */
  items: {
    log: { h: .26, price: 1, icon: '🌲', name: 'Gỗ tròn', grid: { cols: 1, rows: 2, gz: .28 }, build: () => new THREE.Mesh(GEO.log, GEO.logMat) },
    plank: { h: .075, price: 2, icon: '🟫', name: 'Tấm ván', build: () => new THREE.Mesh(GEO.plank, GEO.plankMat) },
    leg: {
      h: .1, price: 2, icon: '🥢', name: 'Chân gỗ', grid: { cols: 1, rows: 2, gz: .2 },
      build: () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = cyl(.035, .03, .5, GEO.woodDark, 8); c.rotation.z = PI / 2; at(c, 0, .04 + (i > 1 ? .055 : 0), (i % 2 - .5) * .08); g.add(c); } g.add(at(box(.06, .13, .2, '#e53935'), 0, .06, 0)); return g; },
    },
    fabric: { h: .24, price: 2, icon: '🧵', name: 'Cuộn vải', grid: { cols: 1, rows: 2, gz: .26 }, build: () => new THREE.Mesh(GEO.roll, GEO.rollMat) },
    paint: {
      h: .075, price: 3, icon: '🎨', name: 'Ván sơn',
      build: () => { const m = new THREE.Mesh(GEO.plank, mat('#4fc3f7')); m.add(at(box(.67, .02, .1, '#ffffff'), 0, .07, 0)); return m; },
    },
    chair: {
      h: .44, price: 9, icon: '🪑', name: 'Ghế gỗ', grid: { cols: 2, rows: 2, gx: .44, gz: .44 },
      build: () => {
        const g = new THREE.Group(), w = GEO.wood;
        g.add(at(box(.36, .05, .36, w), 0, .22, 0));
        for (const x of [-.15, .15]) for (const z of [-.15, .15]) g.add(at(box(.045, .22, .045, GEO.woodDark), x, .11, z));
        for (const x of [-.15, .15]) g.add(at(box(.045, .25, .045, GEO.woodDark), x, .37, -.15));
        g.add(at(box(.36, .1, .04, w), 0, .44, -.15));
        return g;
      },
    },
    shelf: {
      h: .58, price: 15, icon: '📚', name: 'Kệ sách', grid: { cols: 2, rows: 1, gx: .52 },
      build: () => {
        const g = new THREE.Group(), w = GEO.woodDark, bc = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'];
        for (const x of [-.22, .22]) g.add(at(box(.04, .58, .26, w), x, .29, 0));
        for (const y of [.02, .29, .56]) g.add(at(box(.48, .04, .26, w), 0, y, 0));
        g.add(at(box(.48, .58, .02, GEO.wood), 0, .29, -.12));
        for (const y of [.04, .31]) for (let i = 0; i < 5; i++) g.add(at(box(.065, .2 - (i % 3) * .03, .18, bc[(i + (y > .1 ? 2 : 0)) % 5]), -.16 + i * .08, y + .1 - (i % 3) * .015, .02));
        return g;
      },
    },
    sofa: {
      h: .4, price: 22, icon: '🛋️', name: 'Sofa',
      build: () => {
        const g = new THREE.Group(), f = mat('#26a69a'), f2 = mat('#4db6ac');
        g.add(at(rbox(.66, .16, .34, .04, f), 0, .12, 0));
        g.add(at(rbox(.6, .08, .28, .04, f2), 0, .24, .02));
        g.add(at(rbox(.66, .2, .1, .04, f), 0, .3, -.13));
        for (const x of [-.3, .3]) g.add(at(rbox(.08, .22, .34, .03, f), x, .2, 0));
        for (const x of [-.27, .27]) for (const z of [-.12, .12]) g.add(at(box(.05, .05, .05, GEO.woodDark), x, .02, z));
        return g;
      },
    },
    bed: {
      h: .32, price: 28, icon: '🛏️', name: 'Giường',
      build: () => {
        const g = new THREE.Group();
        g.add(at(box(.5, .1, .7, GEO.wood), 0, .1, 0));
        g.add(at(rbox(.46, .08, .64, .03, '#fafafa'), 0, .19, .02));
        g.add(at(rbox(.44, .03, .4, .02, '#ef9a9a'), 0, .235, .14));
        g.add(at(rbox(.3, .06, .12, .03, '#ffffff'), 0, .26, -.22));
        g.add(at(box(.52, .32, .05, GEO.woodDark), 0, .2, -.35));
        for (const x of [-.22, .22]) for (const z of [-.3, .3]) g.add(at(box(.05, .06, .05, GEO.woodDark), x, .03, z));
        return g;
      },
    },
    cabinet: {
      h: .62, price: 32, icon: '🗄️', name: 'Tủ gỗ', grid: { cols: 2, rows: 1, gx: .5 },
      build: () => {
        const g = new THREE.Group();
        g.add(at(box(.44, .6, .28, '#4fc3f7'), 0, .31, 0));
        g.add(at(box(.46, .04, .3, '#ffffff'), 0, .62, 0));
        g.add(at(box(.012, .5, .01, '#0277bd'), 0, .33, .142));
        for (const x of [-.04, .04]) g.add(at(box(.025, .08, .02, '#ffd54f'), x, .36, .15));
        for (const x of [-.18, .18]) g.add(at(box(.05, .04, .05, GEO.woodDark), x, .01, .1));
        return g;
      },
    },
    trash: { name: 'Mùn cưa' },
  },

  /* ---------- Loại trạm ---------- */
  stations: {
    logyard: { role: 'producer', name: 'Bãi gỗ', icon: '🌲', item: 'log', model: buildLogYard, lv: { max: 3, iv: [2.2, 1.8, 1.45, 1.15], cap: [6, 9, 12, 16], base: 100 } },
    fabricshelf: { role: 'producer', name: 'Kho vải', icon: '🧵', item: 'fabric', model: { type: 'display', color: '#b2dfdb', item: 'fabric', levelColors: ['#b2dfdb', '#80cbc4', '#9575cd', '#c9a227'] }, lv: { max: 3, iv: [2.6, 2.1, 1.7, 1.35], cap: [6, 9, 12, 16], base: 130 } },
    saw: { role: 'converter', name: 'Máy cưa', icon: '🪓', input: 'log', output: 'plank', model: buildSaw, inCap: 6, lv: { max: 3, iv: [1.3, 1.05, .85, .65], cap: [8, 12, 16, 20], base: 110 } },
    lathe: { role: 'converter', name: 'Máy tiện', icon: '🥢', input: 'log', output: 'leg', model: buildLathe, inCap: 6, lv: { max: 3, iv: [1.5, 1.2, .95, .75], cap: [8, 12, 16, 20], base: 120 } },
    paintbooth: { role: 'converter', name: 'Buồng sơn', icon: '🎨', input: 'plank', output: 'paint', model: buildPaintBooth, inCap: 8, lv: { max: 3, iv: [1.4, 1.1, .9, .7], cap: [8, 12, 16, 20], base: 140 } },
    chairbench: { role: 'assembler', name: 'Bàn ráp ghế', icon: '🪑', recipe: { plank: 2 }, output: 'chair', model: { type: 'assembly', color: '#d7b98e', toolColor: '#e53935' }, lv: { max: 3, iv: [2.6, 2.1, 1.7, 1.35], cap: [4, 6, 8, 10], base: 130 } },
    shelfbench: { role: 'assembler', name: 'Bàn ráp kệ sách', icon: '📚', recipe: { plank: 3 }, output: 'shelf', model: { type: 'assembly', color: '#c5a3ff', toolColor: '#1e88e5' }, lv: { max: 3, iv: [3.2, 2.6, 2.1, 1.7], cap: [4, 6, 8, 10], base: 150 } },
    sofabench: { role: 'assembler', name: 'Bàn ráp sofa', icon: '🛋️', recipe: { plank: 1, fabric: 2 }, output: 'sofa', model: { type: 'assembly', color: '#a5d6a7', toolColor: '#26a69a' }, lv: { max: 3, iv: [3.4, 2.8, 2.2, 1.8], cap: [3, 5, 7, 9], base: 170 } },
    bedbench: { role: 'assembler', name: 'Bàn ráp giường', icon: '🛏️', recipe: { plank: 2, fabric: 1, leg: 1 }, output: 'bed', model: { type: 'assembly', color: '#ffccbc', toolColor: '#ef6c00' }, lv: { max: 3, iv: [3.8, 3.1, 2.5, 2.0], cap: [3, 5, 7, 9], base: 190 } },
    cabinetbench: { role: 'assembler', name: 'Bàn ráp tủ', icon: '🗄️', recipe: { paint: 2, leg: 1 }, output: 'cabinet', model: { type: 'assembly', color: '#b3e5fc', toolColor: '#0277bd' }, lv: { max: 3, iv: [3.8, 3.1, 2.5, 2.0], cap: [3, 5, 7, 9], base: 190 } },
    showroom: { name: 'Phòng trưng bày' },
    drive: { sign: 'NHẬN HÀNG', name: 'Bãi nhận hàng', icon: '🚙' },
    trash: { name: 'Thùng mùn cưa' },
  },

  stores: [
    /* ===== 1. Xưởng đầu tiên: gỗ → ván → ghế; ★1 mở kệ sách ===== */
    {
      name: 'Xưởng Mộc Đầu Tiên', icon: '🪓', sign: 'WOODY HOME', floor: ['#ead9bf', '#dec9a8'], wall: '#fbf5ec', trim: '#8d5a3b',
      door: 1.5, sides: [-1, 1], rest: [-1.2, -3.0], expand: [2.6, 2.8], van: [-1.6, 5.6], expandCost: 1000, starReq: 2,
      ents: [
        { id: 'logs1', k: 'logyard', x: -8.2, z: -6.7, cost: 0, up: [-8.2, -3.75] },
        { id: 'saw1', k: 'saw', x: -3.6, z: -6.9, cost: 0, up: [-3.6, -5.2] },
        { id: 'chairs1', k: 'chairbench', x: 1.6, z: -6.9, cost: 0, up: [1.6, -5.2] },
        { id: 'show', k: 'showroom', acc: ['chair', 'shelf'], displays: [[-6.4, 2.8], [-3.0, 2.8]], x: 6, z: -.6, cost: 0, money: [8.9, -.6], up: [3.2, -2.0], hire: [3.2, -.3], hireCost: 150 },
        { id: 'padP', k: 'padP', x: -8.4, z: 5.4, cost: 60 },
        { id: 'logs2', k: 'logyard', x: -8.9, z: -1.6, rot: PI / 2, cost: 130, up: [-8.7, .4] },
        { id: 'padHR', k: 'padHR', x: -4.9, z: 5.4, cost: 190 },
        { id: 'shelf1', k: 'shelfbench', x: 6.6, z: -6.9, cost: 280, up: [6.6, -5.2], star: 1 },
        { id: 'shop2', k: 'area', name: 'Xưởng phụ', icon: '🏗️', rect: [-16.5, -8, -10, 7], x: -8.6, z: 3.0, cost: 600 },
        { id: 'logs3', k: 'logyard', x: -13.2, z: -6.7, cost: 260, up: [-10.9, -6.6] },
        { id: 'saw2', k: 'saw', x: -13.2, z: -2.9, cost: 300, up: [-13.2, -1.3] },
        { id: 'chairs2', k: 'chairbench', x: -13.2, z: 2.0, cost: 360, up: [-13.2, 3.8] },
      ],
      quests: [
        { type: 'deliver', item: 'log', n: 3, icon: '🌲', text: 'Lấy gỗ tròn ở bãi gỗ, bỏ vào Máy cưa', r: 6 },
        { type: 'deliver', item: 'plank', n: 4, icon: '🟫', text: 'Mang tấm ván tới Bàn ráp ghế', r: 6 },
        { type: 'deliver', item: 'chair', n: 2, icon: '🪑', text: 'Bày ghế lên bục trưng bày', r: 8 },
        { type: 'sell', n: 3, icon: '💁', text: 'Khách tự lấy ghế – đứng ở ô TÍNH TIỀN để bán', r: 8 },
        { type: 'collect', n: 30, icon: '💵', text: 'Thu tiền khách để lại ở quầy', r: 8 },
        { type: 'unlock', id: 'padP', icon: '💪', text: 'Mở khóa Khu Nâng cấp', r: 10 },
        { type: 'upgrade', key: 'cap', n: 2, icon: '🧺', text: 'Nâng Sức chứa lên Lv2 (bê nhiều gỗ hơn)', r: 12 },
        { type: 'unlock', id: 'cash:show', icon: '💁', text: 'Thuê Thu ngân cho phòng trưng bày', r: 15 },
        { type: 'unlock', id: 'logs2', icon: '🌲', text: 'Mở thêm Bãi gỗ thứ 2', r: 15 },
        { type: 'level', id: 'chairs1', n: 1, icon: '⬆️', text: 'Nâng cấp Bàn ráp ghế', r: 20 },
        { type: 'unlock', id: 'padHR', icon: '👥', text: 'Mở khóa Phòng Nhân sự', r: 20 },
        { type: 'upgrade', key: 'hire', n: 1, icon: '👷', text: 'Thuê thợ phụ đầu tiên (tự bê linh kiện)', r: 25 },
        { type: 'event', n: 1, icon: '🎉', text: 'Hoàn thành 1 sự kiện (khung cam ở giữa)', r: 25 },
        { type: 'happy', n: 10, icon: '😍', text: 'Phục vụ nhanh 10 khách hài lòng', r: 30 },
        { type: 'star', n: 1, icon: '⭐', text: 'Đạt ★1 danh tiếng để mở Kệ sách', r: 30 },
        { type: 'unlock', id: 'shelf1', icon: '📚', text: 'Mở Bàn ráp kệ sách – món mới!', r: 35 },
        { type: 'deliver', item: 'shelf', n: 2, icon: '📚', text: 'Bày kệ sách lên bục trưng bày', r: 35 },
        { type: 'level', id: 'show', n: 1, icon: '🛋️', text: 'Nâng cấp Phòng trưng bày', r: 40 },
        { type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền', r: 40 },
        { type: 'unlock', id: 'shop2', icon: '🏗️', text: 'Mở rộng Xưởng phụ', r: 50 },
        { type: 'unlock', id: 'chairs2', icon: '🪑', text: 'Xây Bàn ráp ghế thứ 2 trong xưởng phụ', r: 50 },
        { type: 'upgrade', key: 'hire', n: 2, icon: '👷', text: 'Thuê thợ phụ thứ 2', r: 50 },
        { type: 'star', n: 2, icon: '⭐', text: 'Đạt ★2 danh tiếng', r: 60 },
        { type: 'complete', icon: '🏁', text: 'Tự động hóa 100% (bấm thanh % xem còn thiếu gì)', r: 60 },
        { type: 'expand', icon: '🔑', text: 'Về đích: mở chi nhánh mới', r: 0 },
      ],
    },
    /* ===== 2. Nội thất phòng khách: thêm Máy tiện (chân gỗ), Kho vải, Sofa ===== */
    {
      name: 'Nội Thất Phòng Khách', icon: '🛋️', sign: 'WOODY LIVING', floor: ['#eef0f6', '#dfe3ee'], wall: '#fffaf3', trim: '#26a69a',
      door: 1.5, sides: [-1, 1], rest: [-1.0, -3.4], expand: [2.8, 3.3], van: [-1.4, 5.6], expandCost: 1300, starReq: 3,
      ents: [
        { id: 'logs1', k: 'logyard', x: -8.2, z: -6.7, cost: 0, up: [-6.5, -4.3] },
        { id: 'saw1', k: 'saw', x: -3.6, z: -6.9, cost: 0, up: [-3.6, -5.2] },
        { id: 'lathe1', k: 'lathe', x: 1.0, z: -6.9, cost: 0, up: [1.0, -5.2] },
        { id: 'chairs1', k: 'chairbench', name: 'Bàn ráp ghế (có chân tiện)', recipe: { plank: 1, leg: 1 }, x: 5.6, z: -6.9, cost: 0, up: [5.6, -5.2] },
        { id: 'show', k: 'showroom', acc: ['chair', 'sofa', 'shelf'], displays: [[-7.0, 3.0], [-3.8, 3.0], [-.6, 3.0]], x: 6, z: -.4, cost: 0, money: [8.9, -.4], up: [5.7, -2.6], hire: [3.2, -.4], hireCost: 160 },
        { id: 'padP', k: 'padP', x: -8.4, z: 5.6, cost: 80 },
        { id: 'fabric1', k: 'fabricshelf', x: 8.8, z: -3.4, rot: -PI / 2, cost: 160, up: [8.8, -5.6] },
        { id: 'padHR', k: 'padHR', x: -4.8, z: 5.6, cost: 220 },
        { id: 'sofa1', k: 'sofabench', x: 2.4, z: -2.9, cost: 320, up: [2.9, -4.6], star: 1 },
        { id: 'logs2', k: 'logyard', x: -8.9, z: -2.2, rot: PI / 2, cost: 280, up: [-8.7, -.1] },
        { id: 'annex', k: 'area', name: 'Xưởng kệ sách', icon: '🏗️', rect: [10, -8, 16.5, 7], x: 8.9, z: 2.6, cost: 700 },
        { id: 'logs3', k: 'logyard', x: 13.2, z: -6.7, cost: 300, up: [13.2, -3.75] },
        { id: 'saw2', k: 'saw', x: 13.2, z: -1.4, cost: 360, up: [13.2, .4] },
        { id: 'shelf1', k: 'shelfbench', x: 13.2, z: 3.4, cost: 450, up: [13.2, 5.3], star: 2 },
      ],
      quests: [
        { type: 'deliver', item: 'log', n: 3, icon: '🥢', text: 'Bỏ gỗ tròn vào Máy tiện để làm chân gỗ', r: 6 },
        { type: 'deliver', item: 'leg', n: 3, icon: '🪑', text: 'Ghế mới cần 1 ván + 1 chân gỗ: mang chân tới bàn ráp', r: 8 },
        { type: 'sell', n: 5, icon: '💁', text: 'Bán 5 món cho khách', r: 8 },
        { type: 'unlock', id: 'padP', icon: '💪', text: 'Mở khóa Khu Nâng cấp', r: 10 },
        { type: 'unlock', id: 'cash:show', icon: '💁', text: 'Thuê Thu ngân cho phòng trưng bày', r: 15 },
        { type: 'unlock', id: 'fabric1', icon: '🧵', text: 'Mở Kho vải', r: 15 },
        { type: 'unlock', id: 'padHR', icon: '👥', text: 'Mở khóa Phòng Nhân sự', r: 20 },
        { type: 'upgrade', key: 'hire', n: 1, icon: '👷', text: 'Thuê thợ phụ đầu tiên', r: 20 },
        { type: 'event', n: 1, icon: '🎉', text: 'Hoàn thành 1 sự kiện', r: 25 },
        { type: 'star', n: 1, icon: '⭐', text: 'Đạt ★1 để mở Bàn ráp sofa', r: 30 },
        { type: 'unlock', id: 'sofa1', icon: '🛋️', text: 'Mở Bàn ráp sofa (1 ván + 2 cuộn vải)', r: 35 },
        { type: 'deliver', item: 'sofa', n: 2, icon: '🛋️', text: 'Bày sofa lên bục trưng bày', r: 35 },
        { type: 'unlock', id: 'logs2', icon: '🌲', text: 'Mở thêm Bãi gỗ thứ 2', r: 40 },
        { type: 'level', id: 'lathe1', n: 1, icon: '⬆️', text: 'Nâng cấp Máy tiện', r: 40 },
        { type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền', r: 45 },
        { type: 'unlock', id: 'annex', icon: '🏗️', text: 'Mở rộng Xưởng kệ sách', r: 50 },
        { type: 'unlock', id: 'saw2', icon: '🪓', text: 'Lắp Máy cưa thứ 2', r: 50 },
        { type: 'star', n: 2, icon: '⭐', text: 'Đạt ★2 để mở Kệ sách', r: 55 },
        { type: 'unlock', id: 'shelf1', icon: '📚', text: 'Mở Bàn ráp kệ sách', r: 55 },
        { type: 'happy', n: 25, icon: '😍', text: 'Phục vụ nhanh 25 khách hài lòng', r: 60 },
        { type: 'upgrade', key: 'hire', n: 2, icon: '👷', text: 'Thuê thợ phụ thứ 2', r: 60 },
        { type: 'star', n: 3, icon: '⭐', text: 'Đạt ★3 danh tiếng', r: 70 },
        { type: 'complete', icon: '🏁', text: 'Tự động hóa 100% (bấm thanh % xem còn thiếu gì)', r: 70 },
        { type: 'expand', icon: '🔑', text: 'Về đích: mở chi nhánh mới', r: 0 },
      ],
    },
    /* ===== 3. Siêu thị nội thất: Buồng sơn, Tủ gỗ, Giường (3 linh kiện) + bãi nhận hàng bằng ô tô ===== */
    {
      name: 'Siêu Thị Nội Thất', icon: '🏬', sign: 'WOODY MEGASTORE', floor: ['#f4efe6', '#e6ddd0'], wall: '#f7f3ee', trim: '#ef6c00',
      door: -1.4, sides: [-1], rest: [-1.0, -3.6], expand: [-1.4, 5.4], van: [2.0, 5.6], expandCost: 1600, laneR: true, starReq: 4, staffReq: 3,
      ents: [
        { id: 'logs1', k: 'logyard', x: -8.2, z: -6.7, cost: 0, up: [-5.9, -4.6] },
        { id: 'saw1', k: 'saw', x: -3.6, z: -6.9, cost: 0, up: [-3.6, -5.2] },
        { id: 'paint1', k: 'paintbooth', x: 1.0, z: -6.9, cost: 0, up: [1.0, -5.2] },
        { id: 'lathe1', k: 'lathe', x: 2.6, z: -2.9, cost: 0, up: [2.6, -4.6] },
        { id: 'cab1', k: 'cabinetbench', x: 5.6, z: -6.9, cost: 0, up: [5.0, -5.2] },
        { id: 'show', k: 'showroom', acc: ['cabinet', 'bed', 'sofa'], displays: [[.6, 3.0], [3.8, 3.0], [7.0, 3.0]], x: -5.6, z: -.4, cost: 0, money: [-8.7, .8], up: [-2.6, -1.9], hire: [-2.6, -.2], hireCost: 180 },
        { id: 'padP', k: 'padP', x: -8.4, z: 5.6, cost: 90 },
        { id: 'logs2', k: 'logyard', x: -8.9, z: -3.0, rot: PI / 2, cost: 160, up: [-8.7, -1.0] },
        { id: 'padHR', k: 'padHR', x: -4.8, z: 5.6, cost: 240 },
        { id: 'drive', k: 'drive', acc: ['cabinet', 'bed'], x: 9.3, z: -2.4, rot: PI / 2, cost: 320, money: [8.2, -.1], up: [6.9, -4.4], hire: [6.6, -2.4], hireCost: 220, lane: { x: 12.4, stop: -2.4 } },
        { id: 'room2', k: 'area', name: 'Xưởng giường & sofa', icon: '🏗️', rect: [-16.5, -8, -10, 7], x: -8.3, z: 3.1, cost: 800 },
        { id: 'fabric1', k: 'fabricshelf', x: -13.2, z: -6.8, cost: 300, up: [-11.0, -6.6] },
        { id: 'bed1', k: 'bedbench', x: -13.2, z: -2.6, cost: 420, up: [-14.2, -.9], star: 1 },
        { id: 'logs3', k: 'logyard', x: -15.4, z: 2.6, rot: PI / 2, cost: 360, up: [-15.3, 5.4] },
        { id: 'sofa1', k: 'sofabench', x: -12.0, z: 4.8, cost: 500, up: [-12.0, 2.9], star: 2 },
        { id: 'cab2', k: 'cabinetbench', x: -12.0, z: .9, cost: 600, up: [-15.5, .7], star: 3 },
      ],
      quests: [
        { type: 'deliver', item: 'plank', n: 3, icon: '🎨', text: 'Bỏ tấm ván vào Buồng sơn để có ván sơn', r: 6 },
        { type: 'deliver', item: 'paint', n: 4, icon: '🗄️', text: 'Tủ gỗ cần 2 ván sơn + 1 chân gỗ: mang tới Bàn ráp tủ', r: 8 },
        { type: 'deliver', item: 'cabinet', n: 2, icon: '🗄️', text: 'Bày tủ gỗ lên bục trưng bày', r: 8 },
        { type: 'sell', n: 4, icon: '💁', text: 'Bán 4 món cho khách', r: 10 },
        { type: 'unlock', id: 'padP', icon: '💪', text: 'Mở khóa Khu Nâng cấp', r: 10 },
        { type: 'unlock', id: 'cash:show', icon: '💁', text: 'Thuê Thu ngân cho phòng trưng bày', r: 15 },
        { type: 'unlock', id: 'logs2', icon: '🌲', text: 'Mở thêm Bãi gỗ thứ 2', r: 15 },
        { type: 'unlock', id: 'padHR', icon: '👥', text: 'Mở khóa Phòng Nhân sự', r: 20 },
        { type: 'upgrade', key: 'hire', n: 2, icon: '👷', text: 'Thuê 2 thợ phụ', r: 25 },
        { type: 'unlock', id: 'drive', icon: '🚙', text: 'Mở Bãi nhận hàng cho khách đi ô tô', r: 30 },
        { type: 'sell', n: 30, icon: '🚙', text: 'Bán 30 món (cả khách ô tô)', r: 35 },
        { type: 'unlock', id: 'cash:drive', icon: '💁', text: 'Thuê thu ngân cho Bãi nhận hàng', r: 35 },
        { type: 'unlock', id: 'room2', icon: '🏗️', text: 'Mở rộng Xưởng giường & sofa', r: 40 },
        { type: 'unlock', id: 'fabric1', icon: '🧵', text: 'Mở Kho vải', r: 40 },
        { type: 'star', n: 1, icon: '⭐', text: 'Đạt ★1 để mở Bàn ráp giường', r: 45 },
        { type: 'unlock', id: 'bed1', icon: '🛏️', text: 'Mở Bàn ráp giường (ván + vải + chân gỗ)', r: 45 },
        { type: 'deliver', item: 'bed', n: 2, icon: '🛏️', text: 'Bày giường lên bục trưng bày', r: 50 },
        { type: 'event', n: 2, icon: '🎉', text: 'Hoàn thành 2 sự kiện', r: 50 },
        { type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền', r: 55 },
        { type: 'star', n: 2, icon: '⭐', text: 'Đạt ★2 để mở Bàn ráp sofa', r: 60 },
        { type: 'unlock', id: 'sofa1', icon: '🛋️', text: 'Mở Bàn ráp sofa', r: 60 },
        { type: 'star', n: 3, icon: '⭐', text: 'Đạt ★3 để mở Bàn ráp tủ thứ 2', r: 70 },
        { type: 'unlock', id: 'cab2', icon: '🗄️', text: 'Mở Bàn ráp tủ thứ 2', r: 70 },
        { type: 'upgrade', key: 'hire', n: 3, icon: '👷', text: 'Thuê thợ phụ thứ 3', r: 70 },
        { type: 'star', n: 4, icon: '⭐', text: 'Đạt ★4 danh tiếng', r: 80 },
        { type: 'complete', icon: '🏁', text: 'Tự động hóa 100% (bấm thanh % xem còn thiếu gì)', r: 80 },
        { type: 'expand', icon: '🏆', text: 'Xây dựng Đế chế Nội thất', r: 0 },
      ],
    },
  ],
});
