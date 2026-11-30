/* =====================================================================
 THEME: PIZZA — "Slice Street"
 Toàn bộ nội dung riêng của chủ đề pizza nằm ở file này.
 Engine (js/engine/*) không chứa chữ "pizza" nào.
 ===================================================================== */
import { defineTheme, THREE, PI, TAU, RNG, mat, mesh, rbox, box, cyl, at, ctex, circ, stdMat, progressBar, addLedge } from '../../engine/api.js';

const TX = {};   // texture riêng của theme
const GEO = {};  // geometry/material dùng chung cho item

/* ---------- Model riêng: lò nướng pizza – mỗi cấp một kiểu lò ----------
   Lv1 lò gạch nhỏ · Lv2 lò vòm · Lv3 lò vòm khảm gạch men + củi + ống khói lớn · Lv4 lò vòm đồng viền vàng */
const OVEN_LV_COLORS = ['#b5523b', '#8d6e63', '#607d8b', '#5d4037'];
function buildOven(def) {
  const g = new THREE.Group(), dc = def.domeColor || '#d2734f';
  const base = rbox(1.9, .9, 1.4, .08, mat(OVEN_LV_COLORS[0])); base.material = base.material.clone(); at(base, 0, .45, 0); g.add(base);
  const mouthMat = new THREE.MeshBasicMaterial({ color: '#ff7a1a' });
  const mouth = (r, y, z) => at(new THREE.Mesh(new THREE.CircleGeometry(r, 20, 0, PI), mouthMat), 0, y, z);
  const dome = (color, o) => { const d = mesh(new THREE.SphereGeometry(.85, 24, 14, 0, TAU, 0, PI / 2), mat(color, o)); d.scale.set(1, .85, .78); return at(d, 0, .9, -.05); };
  const chimney = (x, h, c = '#6d6d6d') => { const t = new THREE.Group(); t.add(at(cyl(.13, .15, h, c), 0, h / 2, 0)); t.add(at(cyl(.19, .19, .07, '#555'), 0, h, 0)); return at(t, x, 1.2, -.32); };
  const V = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
  // Lv1: lò gạch hình hộp, ống khói nhỏ
  V[0].add(at(rbox(1.3, .72, 1.0, .06, '#c0583f'), 0, 1.26, -.12));
  for (const y of [1.05, 1.3, 1.55]) V[0].add(at(box(1.31, .025, 1.01, '#8e3b28'), 0, y, -.12));
  V[0].add(mouth(.3, .92, .385));
  V[0].add(at(cyl(.07, .07, .55, '#6d6d6d', 10), .42, 1.88, -.3));
  // Lv2: lò vòm cổ điển
  V[1].add(dome(dc)); V[1].add(at(mesh(new THREE.TorusGeometry(.37, .07, 8, 20, PI), mat('#7d3420')), 0, .92, .56)); V[1].add(mouth(.36, .92, .585)); V[1].add(chimney(.42, .8));
  // Lv3: vòm khảm gạch men, đống củi, ống khói lớn
  V[2].add(dome(dc)); V[2].add(at(mesh(new THREE.TorusGeometry(.4, .08, 8, 20, PI), mat('#2e7d32')), 0, .92, .56)); V[2].add(mouth(.36, .92, .585)); V[2].add(chimney(.42, 1.1, '#5d4037'));
  for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; const t = box(.14, .1, .05, ['#1e88e5', '#ffffff', '#fdd835'][i % 3]); at(t, Math.cos(a) * .8, 1.15, -.05 + Math.sin(a) * .62); t.rotation.y = -a + PI / 2; V[2].add(t); }
  for (let i = 0; i < 3; i++) { const l = cyl(.07, .07, .5, '#8d6e63', 8); l.rotation.x = PI / 2; at(l, -.78 + (i % 2) * .14, .97 + Math.floor(i / 2) * .13, .3); V[2].add(l); }
  // Lv4: vòm đồng, viền vàng, 2 ống khói, huy hiệu
  V[3].add(dome('#b87333', { m: .75, r: .3 })); V[3].add(at(mesh(new THREE.TorusGeometry(.4, .08, 8, 20, PI), mat('#d4af37', { m: .7, r: .25 })), 0, .92, .56)); V[3].add(mouth(.36, .92, .585));
  const ring = mesh(new THREE.TorusGeometry(.86, .04, 6, 32), mat('#d4af37', { m: .7, r: .25 })); ring.rotation.x = PI / 2; ring.scale.set(1, .78, 1); V[3].add(at(ring, 0, .93, -.05));
  V[3].add(chimney(.45, 1.1, '#b87333')); V[3].add(chimney(-.45, .9, '#b87333'));
  V[3].add(at(mesh(new THREE.OctahedronGeometry(.15, 0), mat('#ffd23f', { e: '#ffb300', ei: .6 })), 0, 1.78, -.05));
  for (const v of V) g.add(v);
  addLedge(g);
  const bar = progressBar(g, 2.45, 1.0);
  return {
    g, base, bar,
    setLevel(l) { base.material.color.set(OVEN_LV_COLORS[l]); V.forEach((v, i) => v.visible = i === l); },
    tick(t, full) { mouthMat.color.setHSL(.07, 1, full ? .35 : .5 + Math.sin(t * 6) * .06); },   // lửa bập bùng
  };
}

defineTheme({
  id: 'pizza',
  saveKey: 'slice-street-save-v2',          // v2: một nhà hàng lớn dần theo giai đoạn (không còn chi nhánh)
  strings: {
    title: 'Slice Street', pageTitle: 'Slice Street – Pizza Tycoon 3D', loadingIcon: '🍕', loading: 'Đang nhóm lò…',
    chainTitle: 'Nhà hàng pizza', finalGoal: 'Chinh phục Đế chế Pizza',
    winTitle: 'Chinh phục Đế chế Pizza!', winText: 'Từ một tiệm pizza nhỏ ven đường, bạn đã xây nên một đại nhà hàng tự vận hành hoàn toàn. Cảm ơn bạn đã chơi!',
  },
  outfits: {
    player: { skin: '#f6c9a0', shirt: '#e8453c', pants: '#2c3e50', hat: 'chef', apron: '#ffffff', scale: 1.06 },
    // đồng phục theo cấp Lợi nhuận (Lv1-3, 4-6, 7-9, 10): đầu bếp tập sự -> áo bếp trắng -> áo bếp đen -> bếp trưởng mũ cao
    playerTiers: [
      {},
      { shirt: '#fafafa', apron: '#e53935', tie: '#e53935' },
      { shirt: '#263238', apron: '#ffffff', tie: '#ffc400', badge: true },
      { shirt: '#1a1a2e', apron: '#ffc400', tie: '#ffc400', badge: true, hat: 'chef2', pants: '#1a1a2e' },
    ],
    // nhân viên theo (Tốc độ + Sức chứa nhân viên): phục vụ -> áo polo xanh lá -> đồng phục đỏ đô mũ bếp -> đen viền vàng
    staffTiers: [
      {},
      { shirt: '#2e7d32', hatColor: '#1b5e20', tie: '#ffffff' },
      { shirt: '#8e2443', hat: 'chef', apron: '#ffffff', tie: '#ffffff' },
      { shirt: '#1a1a2e', hat: 'chef', apron: '#ffc400', tie: '#ffc400', badge: true, pants: '#1a1a2e' },
    ],
  },
  boosters: [{ k: 'turbo', name: 'Lò siêu tốc' }],
  // tên riêng cho sự kiện ngẫu nhiên của engine (xem src/engine/events.js)
  events: {
    rush: { name: 'Giờ ăn trưa', icon: '⏰' },
    party: { name: 'Tiệc sinh nhật', icon: '🎂' },
    fix: { name: 'Lò quá nhiệt', icon: '🔥' },
    critic: { name: 'Nhà phê bình ẩm thực', icon: '🧐' },
  },
  // balance: { costScale: 1.5 },          // có thể ghi đè bất kỳ giá trị nào trong BAL của engine

  /* ---------- Texture & geometry (chạy 1 lần khi khởi động) ---------- */
  init() {
    TX.pizza = ctex(256, 256, g => {
      circ(g, 128, 128, 128, '#e5a957'); circ(g, 128, 128, 114, '#cf8f42'); circ(g, 128, 128, 106, '#d8402a');
      const r = RNG(7);
      for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 86; circ(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 9 + r() * 16, '#ffd76e'); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(), d = 28 + r() * 58, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; circ(g, x, y, 15, '#a92519'); circ(g, x - 5, y - 3, 3, '#7d1610'); circ(g, x + 5, y + 4, 2.5, '#7d1610'); }
      g.fillStyle = '#2f9e44'; for (let i = 0; i < 7; i++) { const a = r() * TAU, d = r() * 80; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 8, 4, r() * PI, 0, TAU); g.fill(); }
    });
    TX.pizza2 = ctex(256, 256, g => {
      circ(g, 128, 128, 128, '#e5a957'); circ(g, 128, 128, 114, '#cf8f42'); circ(g, 128, 128, 106, '#f5e6bd');
      const r = RNG(11);
      for (let i = 0; i < 20; i++) { const a = r() * TAU, d = r() * 86; circ(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 8 + r() * 12, '#fff6d6'); }
      g.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r() * .4, d = 30 + r() * 55, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; g.strokeStyle = '#ff7f50'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 11, r() * PI, r() * PI + PI * 1.3); g.stroke(); g.strokeStyle = '#ffb38a'; g.lineWidth = 3; g.stroke(); }
      for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * 85; const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; circ(g, x, y, 6, '#2b2b2b'); circ(g, x, y, 2.5, '#f5e6bd'); }
      g.fillStyle = '#37b24d'; for (let i = 0; i < 10; i++) { const a = r() * TAU, d = r() * 86; g.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5, 5); }
    });
    TX.pizza3 = ctex(256, 256, g => {   // pizza 4 loại phô mai: nền vàng, phô mai chảy, lá húng
      circ(g, 128, 128, 128, '#e5a957'); circ(g, 128, 128, 114, '#cf8f42'); circ(g, 128, 128, 106, '#f7c948');
      const r = RNG(23);
      for (let i = 0; i < 34; i++) { const a = r() * TAU, d = r() * 90; circ(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 7 + r() * 15, ['#ffe27a', '#fff3c4', '#f2b33d', '#ffd84d'][i % 4]); }
      for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * 84; circ(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + r() * 3, '#d9822b'); }
      g.fillStyle = '#2b8a3e'; for (let i = 0; i < 5; i++) { const a = r() * TAU, d = 20 + r() * 60; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 13, 7, r() * PI, 0, TAU); g.fill(); }
    });
    TX.boxTop = ctex(256, 256, g => {
      g.fillStyle = '#d9a766'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b98544'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 236);
      circ(g, 128, 128, 74, '#e03131'); circ(g, 128, 128, 64, '#fff'); circ(g, 128, 128, 58, '#e03131');
      g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PIZZA', 128, 130);
    });
    TX.boxSide = ctex(64, 64, g => { g.fillStyle = '#c99556'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e03131'; g.fillRect(0, 26, 64, 10); });
    TX.soda = ctex(256, 128, g => {
      g.fillStyle = '#e8352f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(0, 70); for (let x = 0; x <= 256; x += 8) g.lineTo(x, 66 + Math.sin(x / 256 * TAU * 2) * 10); g.lineTo(256, 84); for (let x = 256; x >= 0; x -= 8) g.lineTo(x, 80 + Math.sin(x / 256 * TAU * 2) * 10); g.fill();
      g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('SODA', 64, 48); g.fillText('SODA', 192, 48);
    });
    GEO.pizza = new THREE.CylinderGeometry(.34, .34, .07, 22); GEO.pizza.translate(0, .035, 0);
    GEO.pizzaMat = [mat('#d99a47'), stdMat(TX.pizza), mat('#c98b3e')];
    GEO.pizza2Mat = [mat('#d99a47'), stdMat(TX.pizza2), mat('#c98b3e')];
    GEO.pizza3Mat = [mat('#d99a47'), stdMat(TX.pizza3), mat('#c98b3e')];
    GEO.box = new THREE.BoxGeometry(.66, .13, .66); GEO.box.translate(0, .065, 0);
    const bs = stdMat(TX.boxSide), bt = stdMat(TX.boxTop); GEO.boxMat = [bs, bs, bt, bs, bs, bs];
    GEO.soda = new THREE.CylinderGeometry(.13, .1, .24, 16); GEO.soda.translate(0, .12, 0);
    GEO.sodaMat = [stdMat(TX.soda), mat('#fafafa'), mat('#eeeeee')];
    GEO.straw = new THREE.CylinderGeometry(.016, .016, .16, 6);
    GEO.cup = new THREE.CylinderGeometry(.12, .09, .11, 14); GEO.cup.translate(0, .055, 0);
    GEO.cream = new THREE.SphereGeometry(.125, 14, 10); GEO.cherry = new THREE.SphereGeometry(.035, 8, 6);
  },

  /* ---------- Vật phẩm: h = chiều cao khi xếp chồng, price = giá bán gốc ---------- */
  items: {
    pizza: { h: .072, price: 5, icon: '🍕', name: 'Pizza', build: () => new THREE.Mesh(GEO.pizza, GEO.pizzaMat) },
    pizza2: { h: .072, price: 9, icon: '🦐', name: 'Pizza hải sản', build: () => new THREE.Mesh(GEO.pizza, GEO.pizza2Mat) },
    pizza3: { h: .072, price: 7, icon: '🧀', name: 'Pizza phô mai', build: () => new THREE.Mesh(GEO.pizza, GEO.pizza3Mat) },
    box: { h: .132, price: 7, icon: '📦', name: 'Hộp pizza', build: () => new THREE.Mesh(GEO.box, GEO.boxMat) },
    soda: {
      h: .245, price: 2, icon: '🥤', name: 'Nước ngọt', grid: { cols: 2, rows: 2 },
      build: () => { const m = new THREE.Mesh(GEO.soda, GEO.sodaMat); const s = new THREE.Mesh(GEO.straw, mat('#ff5252')); s.position.set(.04, .29, 0); s.rotation.z = -.22; m.add(s); return m; },
    },
    dessert: {
      h: .25, price: 4, icon: '🧁', name: 'Bánh ngọt', grid: { cols: 2, rows: 2 },
      build: () => { const m = new THREE.Group(); const c = new THREE.Mesh(GEO.cup, mat('#f78fb3')); const cr = new THREE.Mesh(GEO.cream, mat('#fff1e6')); cr.position.y = .14; cr.scale.set(1, .75, 1); const ch = new THREE.Mesh(GEO.cherry, mat('#e03131')); ch.position.y = .235; m.add(c, cr, ch); return m; },
    },
    trash: { name: 'Đĩa bẩn' },   // ghi đè tên item "rác" có sẵn của engine (giữ mesh đĩa)
  },

  /* ---------- Loại trạm (station). counter/drive/dock/table/trash/pad là có sẵn trong engine ---------- */
  stations: {
    oven: { role: 'producer', name: 'Lò nướng', icon: '🍕', model: buildOven, attend: true, lv: { max: 3, iv: [2.6, 2.1, 1.7, 1.35], cap: [5, 8, 11, 14], batch: [3, 4, 5, 6], base: 100 } },
    soda: { role: 'producer', attend: true, name: 'Máy nước ngọt', icon: '🥤', item: 'soda', model: { type: 'machine', color: '#e53935', label: 'SODA', levelColors: ['#e53935', '#d81b60', '#5e35b1', '#c9a227'] }, lv: { max: 3, iv: [2.6, 2.1, 1.7, 1.3], cap: [6, 10, 14, 18], batch: [4, 5, 6, 8], base: 110 } },
    dessert: { role: 'producer', attend: true, name: 'Tủ bánh ngọt', icon: '🧁', item: 'dessert', model: { type: 'display', color: '#f8a5c2', levelColors: ['#f8a5c2', '#f783ac', '#cc5de8', '#c9a227'] }, lv: { max: 3, iv: [2.8, 2.3, 1.8, 1.4], cap: [6, 10, 14, 18], batch: [4, 5, 6, 8], base: 120 } },
    pack: { role: 'converter', attend: true, name: 'Bàn đóng hộp', icon: '📦', input: 'pizza', output: 'box', model: { type: 'workbench', color: '#deb887', levelColors: ['#deb887', '#c8a06a', '#90a4ae', '#d4af37'] }, lv: { max: 3, iv: [1.8, 1.4, 1.1, .8], cap: [5, 8, 11, 14], base: 120 } },
  },

  /* ---------- MỘT cửa hàng duy nhất lớn dần qua 5 giai đoạn ----------
     Mặt bằng gốc x -5..5; mỗi giai đoạn mở thêm một khu (rect) và đổi diện mạo (look).
     plan: thứ tự mua / nâng cấp – trên sàn chỉ hiện ô của 2 bước kế tiếp. Xem README.md. */
  stores: [
    {
      name: 'Slice Street', icon: '🍕', sign: 'PIZZA', floor: ['#f4dcb4', '#ebcf9f'], wall: '#fbf3e4', trim: '#e0533d',
      base: [-5, 5], door: 0, sides: [-1, 1], rest: [-1.2, -3.2], expand: [-.6, 3.0], van: [-1.6, 5.8], expandCost: 2000,
      laneR: true, laneL: true, starReq: 5, staffReq: 6,
      stageCost: [.8, .7, 1.5, 1.8, 3.0, 9.0], lvMul: 2.2,   // lvMul: nâng cấp máy đắt hơn mở máy mới   // hệ số giá mọi thứ mua ở từng giai đoạn (theo thu nhập)   // nhà hàng lớn cần đủ người bưng hàng cho ~9 máy
      stages: [
        { name: 'Tiệm Pizza Nhỏ', icon: '🏠',
          look: { sign: 'PIZZA NHỎ', signStyle: 'plain', windows: 0, plants: 2, table: 0, wallH: 2.2 } },
        { name: 'Tiệm Pizza', icon: '🍕', cost: 200, areas: ['wingR'],
          text: 'Tiệm được nới rộng sang phải, sơn lại tường, lắp cửa sổ và mái hiên sọc đỏ. Bàn nhựa đổi thành <b>bàn gỗ</b>.<br>🥤 Sắp có máy nước ngọt và lò nướng thứ 2!',
          look: { floor: ['#f6e3c3', '#e9cfa3'], wall: '#fff6e8', sign: 'SLICE STREET', signStyle: 'board', windows: 1, awning: '#e0533d', plants: 4, table: 1, wallH: 2.4, planters: true } },
        { name: 'Pizzeria', icon: '🍝', star: 2, cost: 500, areas: ['wingL'],
          text: 'Mở rộng sang trái thành <b>Pizzeria kiểu Ý</b>: sàn gỗ, biển hiệu neon, đèn tường, khăn trải bàn ca-rô.<br>🧁 Sắp có tủ bánh ngọt và lò thứ 3!',
          look: { floor: ['#c8956a', '#b98257'], floorStyle: 'wood', wall: '#fff3e0', trim: '#2e7d32', wainscot: '#c62828', sign: 'PIZZERIA SLICE', signStyle: 'neon', neon: '#ff5252',
            windows: 1, awning: '#2e7d32', lights: true, plants: 6, table: 2, lamps: true, planters: true, wallH: 2.6 } },
        { name: 'Nhà Hàng Pizza', icon: '🍷', star: 3, cost: 2500, areas: ['hallR'],
          text: 'Thành <b>nhà hàng</b>: sảnh mới bên phải có <b>làn Drive-Thru</b>, sàn đá cẩm thạch, cửa sổ lớn, thảm đỏ, bàn trải khăn trắng có nến.',
          look: { floor: ['#f5f1ea', '#b0a89c'], floorStyle: 'marble', wall: '#fdf8f0', trim: '#8e2443', wainscot: '#5d4037', sign: 'SLICE STREET RISTORANTE', signStyle: 'neon', neon: '#ffd23f',
            windows: 2, lights: true, plants: 8, bigPlants: true, table: 3, lamps: true, carpet: true, flags: '#8e2443', wallH: 2.8 } },
        { name: 'Đại Nhà Hàng', icon: '👑', star: 3, cost: 5000, areas: ['vipL'],
          text: 'Giai đoạn cuối: <b>phòng VIP</b> sang trọng với pizza hải sản & phô mai, mặt tiền cột trắng, biển hiệu đèn vàng, cửa lớn.',
          look: { floor: ['#f7f3ea', '#c9a227'], floorStyle: 'marble', wall: '#43345a', trim: '#d4af37', wainscot: '#2b2140', sign: 'LA PIZZA GRANDE', signStyle: 'grand', signColor: '#2b2140',
            windows: 2, lights: true, plants: 10, bigPlants: true, table: 3, lamps: true, carpet: true, pillars: '#f5f0e6', flags: '#d4af37', grandDoor: true, doorW: 1.6, wallH: 3.0 } },
        { name: 'Trung Tâm Tiệc & Giao Hàng', icon: '🛵', star: 4, cost: 7000, areas: ['hub'],
          text: 'Mở <b>Trung tâm tiệc & giao hàng</b> bên trái: <b>📋 Bảng đơn đặt tiệc</b> (đơn lớn có hạn giờ, trả gấp đôi), <b>🛵 Khu Shipper</b> giao pizza hộp tận nơi và bàn đóng hộp thứ 2.',
          look: { floor: ['#f7f3ea', '#c9a227'], floorStyle: 'marble', wall: '#43345a', trim: '#d4af37', wainscot: '#2b2140', sign: 'LA PIZZA GRANDE · CATERING', signStyle: 'grand', signColor: '#2b2140',
            windows: 2, lights: true, plants: 12, bigPlants: true, table: 3, lamps: true, carpet: true, pillars: '#f5f0e6', flags: '#d4af37', grandDoor: true, doorW: 1.6, wallH: 3.0, planters: true } },
      ],
      ents: [
        // --- Tiệm nhỏ (x -5..5) ---
        { id: 'oven1', k: 'oven', item: 'pizza', x: 1.4, z: -6.7, cost: 0, up: [1.4, -3.75] },
        { id: 'counter', k: 'counter', acc: ['pizza', 'soda', 'dessert'], x: 1.2, z: -1.0, cost: 0, money: [-2.0, -1.0], up: [4.2, -.2], hire: [4.2, 1.6], hireCost: 80, tables: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'], dine: .5 },
        { id: 'trash', k: 'trash', x: 4.4, z: 6.3, cost: 0 },   // góc trước bên phải, sát tường – ngoài mọi lối đi
        { id: 't1', k: 'table', x: -3.4, z: 1.6, cost: 20 },
        // khu nhân viên: 2 phòng gắn phía sau tường sau (vách riêng), cửa mở vào bếp; ô mua đặt ở lối đi trước cửa
        { id: 'padP', k: 'padP', name: 'Phòng Tập & Thay Đồ', x: -3.4, z: -9.3, room: { w: 2.4, d: 2.6 }, tile: [-3.4, -6.6], cost: 40 },
        { id: 't2', k: 'table', x: -3.4, z: 4.8, cost: 60 },
        // --- Tiệm Pizza: cánh phải (x 5..10) ---
        { id: 'wingR', k: 'area', name: 'Cánh phải', rect: [5, -8, 10, 7], x: 3.6, z: 2.6 },
        { id: 'soda', k: 'soda', x: 7.4, z: -6.8, cost: 160, up: [9.1, -4.6] },
        { id: 'padHR', k: 'padHR', name: 'Phòng Nhân Sự', x: -1.0, z: -9.3, room: { w: 2.4, d: 2.6 }, tile: [-1.0, -6.6], cost: 180 },
        { id: 't3', k: 'table', x: 7.6, z: 1.6, cost: 150 },
        { id: 'oven2', k: 'oven', item: 'pizza', x: 3.9, z: -6.7, cost: 120, up: [3.9, -3.75] },
        { id: 't4', k: 'table', x: 7.6, z: 4.8, cost: 170 },
        // --- Pizzeria: cánh trái (x -10..-5) ---
        { id: 'wingL', k: 'area', name: 'Cánh trái', rect: [-10, -8, -5, 7], x: -3.4, z: -1.2 },
        { id: 'dessert', k: 'dessert', x: -6.3, z: -6.8, cost: 380, up: [-6.3, -3.75] },
        { id: 'soda2', k: 'soda', name: 'Máy nước ngọt 2', x: -8.7, z: -6.8, cost: 420, up: [-8.7, -3.75] },
        { id: 't5', k: 'table', x: -7.4, z: 1.6, cost: 400 },
        { id: 'oven3', k: 'oven', item: 'pizza', x: 9.1, z: -2.6, rot: -PI / 2, cost: 480, up: [9.0, -.4] },
        { id: 't6', k: 'table', x: -7.4, z: 4.8, cost: 520 },
        { id: 'trash2', k: 'trash', name: 'Thùng rác cánh trái', x: -5.4, z: 6.5, cost: 60 },
        // --- Nhà hàng: sảnh phải (x 10..16) + làn Drive-Thru ---
        { id: 'hallR', k: 'area', name: 'Sảnh phải', rect: [10, -8, 16, 7], x: 8.0, z: 3.2 },
        { id: 'pack1', k: 'pack', x: 12.6, z: -6.9, cost: 600, up: [12.6, -4.4] },
        { id: 'drive', k: 'drive', acc: ['box', 'soda'], x: 15.3, z: -2.4, rot: PI / 2, cost: 750, money: [13.2, .2], up: [11.0, -3.0], hire: [11.4, -1.2], hireCost: 200, lane: { x: 18.4, stop: -2.4 } },
        { id: 't7', k: 'table', x: 12.6, z: 2.4, cost: 650 },
        { id: 't8', k: 'table', x: 12.6, z: 5.2, cost: 800 },
        { id: 'trash3', k: 'trash', name: 'Thùng rác sảnh phải', x: 15.4, z: 6.4, cost: 80 },
        // --- Đại nhà hàng: phòng VIP (x -16.5..-10) ---
        { id: 'vipL', k: 'area', name: 'Phòng VIP', icon: '👑', rect: [-16.5, -8, -10, 7], x: -8.0, z: -1.0 },
        { id: 'oven5', k: 'oven', item: 'pizza2', name: 'Lò Pizza hải sản', icon: '🦐', domeColor: '#3a86b5', x: -13.2, z: -6.7, cost: 900, up: [-15.6, -6.4] },
        { id: 'vip', k: 'counter', vip: true, acc: ['pizza2', 'pizza3', 'dessert'], x: -12.6, z: -1.4, cost: 1000, money: [-15.5, -2.6], up: [-11.2, -4.4], hire: [-15.5, -.2], hireCost: 260, tables: ['v1', 'v2', 'v3', 'v4'], dine: .7, mult: 3 },
        { id: 'v1', k: 'table', vip: true, x: -15.2, z: 1.9, cost: 700 },
        { id: 'cheese', k: 'oven', item: 'pizza3', name: 'Lò Pizza phô mai', icon: '🧀', domeColor: '#e0a526', x: -9.1, z: -1.4, rot: PI / 2, cost: 1100, up: [-5.9, -1.4], star: 4 },
        { id: 'v2', k: 'table', vip: true, x: -10.3, z: 1.9, cost: 800 },
        { id: 'v3', k: 'table', vip: true, x: -15.2, z: 5.0, cost: 900 },
        { id: 'v4', k: 'table', vip: true, x: -10.3, z: 5.0, cost: 1000 },
        { id: 'trash4', k: 'trash', name: 'Thùng rác phòng VIP', x: -12.75, z: 6.45, cost: 100 },
        // --- Trung tâm tiệc & giao hàng (x -22.5..-16.5) + làn shipper bên trái ---
        { id: 'hub', k: 'area', name: 'Tiệc & giao hàng', icon: '🛵', rect: [-22.5, -8, -16.5, 7], x: -14, z: 0 },
        { id: 'orders', k: 'orderboard', acc: ['pizza', 'soda', 'dessert', 'box'], x: -19.5, z: -1.8, cost: 1200, money: [-17.6, 1.0], up: [-17.4, -3.6] },
        { id: 'pack2', k: 'pack', x: -19.5, z: -6.9, cost: 1000, up: [-19.5, -4.4] },
        { id: 'dock', k: 'dock', acc: ['box'], x: -21.8, z: 3.6, rot: -PI / 2, cost: 1400, money: [-21.0, 5.9], up: [-18.6, 3.4], hire: [-18.6, 5.4], hireCost: 260, cashX: -1.3, lane: { x: -24.9, stop: 3.6 } },
      ],
      plan: [
        // 1. Tiệm nhỏ
        't1', 'padP', 'lv:oven1', 'cash:counter', 't2', 'lv:counter', 'stage',
        // 2. Tiệm Pizza
        'padHR', 'oven2', 'soda', 't3', 'lv:soda', 't4', 'lv:oven1', 'lv:oven2', 'stage',
        // 3. Pizzeria
        't5', 'dessert', 'soda2', 'lv:soda', 'oven3', 'lv:dessert', 't6', 'trash2', 'lv:soda2', 'lv:counter', 'lv:oven3', 'stage',
        // 4. Nhà hàng
        't7', 'pack1', 'drive', 'cash:drive', 'lv:pack1', 'lv:soda2', 't8', 'trash3', 'lv:drive', 'lv:dessert', 'lv:oven1', 'lv:oven2', 'lv:counter', 'stage',
        // 5. Đại nhà hàng
        'vip', 'v1', 'oven5', 'cash:vip', 'v2', 'lv:oven5', 'v3', 'lv:vip', 'v4', 'trash4', 'cheese', 'lv:dessert', 'lv:oven3', 'lv:pack1', 'lv:drive', 'lv:soda', 'lv:soda2', 'lv:vip', 'lv:oven5', 'lv:cheese', 'stage',
        // 6. Trung tâm tiệc & giao hàng
        'orders', 'pack2', 'dock', 'cash:dock', 'lv:orders', 'lv:pack2', 'lv:dock', 'lv:orders', 'lv:dock', 'lv:pack2', 'lv:orders', 'finish',
      ],
      quests: [
        // --- Tiệm nhỏ ---
        { type: 'deliver', item: 'pizza', n: 4, icon: '🍕', text: 'Lấy bánh ở lò, mang ra quầy', r: 6 },
        { type: 'sell', n: 3, icon: '💁', text: 'Đứng ở ô TÍNH TIỀN để bán cho khách', r: 6 },
        { type: 'collect', n: 15, icon: '💵', text: 'Thu tiền khách để lại ở quầy', r: 6 },
        { type: 'unlock', id: 't1', icon: '🍽️', text: 'Kê bàn ăn đầu tiên', r: 8 },
        { type: 'clean', n: 1, icon: '🧽', text: 'Dọn đĩa bẩn vào thùng rác', r: 8 },
        { type: 'unlock', id: 'padP', icon: '💪', text: 'Mở Phòng Tập & Thay Đồ (khu nhân viên sau bếp)', r: 10 },
        { type: 'upgrade', key: 'cap', n: 2, icon: '🧺', text: 'Nâng Sức chứa lên Lv2', r: 12 },
        { type: 'level', id: 'oven1', n: 1, icon: '🔥', text: 'Nâng cấp lò: từ lò gạch thành lò vòm', r: 15 },
        { type: 'unlock', id: 'cash:counter', icon: '💁', text: 'Thuê Thu ngân để quầy tự bán', r: 15 },
        { type: 'level', id: 'counter', n: 1, icon: '🧾', text: 'Nâng cấp Quầy bán (thêm kính & bảng menu)', r: 20 },
        { type: 'stage', n: 1, icon: '🍕', text: 'Nâng cấp thành Tiệm Pizza (mở rộng cánh phải)', r: 30 },
        // --- Tiệm Pizza ---
        { type: 'unlock', id: 'padHR', icon: '👥', text: 'Mở Phòng Nhân Sự (khu nhân viên sau bếp)', r: 30 },
        { type: 'upgrade', key: 'hire', n: 1, icon: '🧑‍🍳', text: 'Thuê nhân viên phục vụ đầu tiên', r: 35 },
        { type: 'unlock', id: 'soda', icon: '🥤', text: 'Lắp Máy nước ngọt – món mới!', r: 30 },
        { type: 'unlock', id: 'oven2', icon: '🍕', text: 'Thêm Lò nướng thứ 2', r: 35 },
        { type: 'event', n: 1, icon: '🎉', text: 'Hoàn thành 1 sự kiện (khung cam ở giữa)', r: 40 },
        { type: 'happy', n: 20, icon: '😍', text: 'Phục vụ nhanh 20 khách hài lòng', r: 40 },
        { type: 'stage', n: 2, icon: '🍝', text: 'Nâng cấp thành Pizzeria (cần ★2)', r: 60 },
        // --- Pizzeria ---
        { type: 'unlock', id: 'dessert', icon: '🧁', text: 'Lắp Tủ bánh ngọt – món mới!', r: 60 },
        { type: 'unlock', id: 'soda2', icon: '🥤', text: 'Lắp Máy nước ngọt thứ 2 (khách khát nước!)', r: 60 },
        { type: 'unlock', id: 'oven3', icon: '🍕', text: 'Thêm Lò nướng thứ 3', r: 60 },
        { type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền', r: 70 },
        { type: 'upgrade', key: 'hire', n: 2, icon: '🧑‍🍳', text: 'Thuê nhân viên thứ 2', r: 70 },
        { type: 'event', n: 2, icon: '🎂', text: 'Hoàn thành thêm 2 sự kiện', r: 80 },
        { type: 'stage', n: 3, icon: '🍷', text: 'Nâng cấp thành Nhà Hàng (cần ★3)', r: 100 },
        // --- Nhà hàng ---
        { type: 'unlock', id: 'pack1', icon: '📦', text: 'Lắp Bàn đóng hộp mang đi', r: 100 },
        { type: 'unlock', id: 'drive', icon: '🚗', text: 'Mở làn Drive-Thru', r: 100 },
        { type: 'sell', n: 60, icon: '🚗', text: 'Bán 60 món (cả khách ô tô)', r: 110 },
        { type: 'unlock', id: 'cash:drive', icon: '💁', text: 'Thuê thu ngân cho Drive-Thru', r: 110 },
        { type: 'level', id: 'counter', n: 3, icon: '🧾', text: 'Quầy bán Lv4: bảng menu LED, viền vàng', r: 120 },
        { type: 'stage', n: 4, icon: '👑', text: 'Nâng cấp thành Đại Nhà Hàng', r: 150 },
        // --- Đại nhà hàng ---
        { type: 'unlock', id: 'oven5', icon: '🦐', text: 'Lắp Lò Pizza hải sản', r: 150 },
        { type: 'unlock', id: 'vip', icon: '👑', text: 'Mở Quầy VIP', r: 150 },
        { type: 'unlock', id: 'cash:vip', icon: '💁', text: 'Thuê thu ngân cho Quầy VIP', r: 160 },
        { type: 'upgrade', key: 'hire', n: 3, icon: '🧑‍🍳', text: 'Thuê nhân viên thứ 3', r: 160 },
        { type: 'upgrade', key: 'hire', n: 5, icon: '🧑‍🍳', text: 'Thuê đủ 5 nhân viên (nhà hàng lớn cần nhiều người bưng hàng)', r: 180 },
        { type: 'star', n: 4, icon: '⭐', text: 'Đạt ★4 để mở Lò Pizza phô mai', r: 180 },
        { type: 'unlock', id: 'cheese', icon: '🧀', text: 'Lắp Lò Pizza phô mai', r: 180 },
        { type: 'stage', n: 5, icon: '🛵', text: 'Mở Trung Tâm Tiệc & Giao Hàng (cần ★4)', r: 180 },
        { type: 'unlock', id: 'orders', icon: '📋', text: 'Dựng Bảng đơn đặt tiệc', r: 180 },
        { type: 'order', n: 1, icon: '📋', text: 'Giao trọn 1 đơn đặt tiệc (xếp đủ hàng lên pallet)', r: 200 },
        { type: 'unlock', id: 'dock', icon: '🛵', text: 'Mở Khu Shipper – giao pizza hộp tận nơi', r: 200 },
        { type: 'unlock', id: 'cash:dock', icon: '💁', text: 'Thuê thu ngân cho Khu Shipper', r: 200 },
        { type: 'order', n: 4, icon: '📋', text: 'Giao trọn thêm 4 đơn đặt tiệc', r: 250 },
        { type: 'upgrade', key: 'hire', n: 6, icon: '🧑‍🍳', text: 'Thuê đủ 6 nhân viên', r: 250 },
        { type: 'star', n: 5, icon: '⭐', text: 'Đạt ★5 danh tiếng', r: 300 },
        { type: 'complete', icon: '🏁', text: 'Hoàn tất mọi hạng mục (bấm thanh tiến độ để xem)', r: 200 },
        { type: 'expand', icon: '🏆', text: 'CHINH PHỤC Đế chế Pizza – đích cuối cùng!', r: 0 },
      ],
    },
  ],
});
