/* =====================================================================
 THEME: PIZZA — "Slice Street"
 Toàn bộ nội dung riêng của chủ đề pizza nằm ở file này.
 Engine (js/engine/*) không chứa chữ "pizza" nào.
 ===================================================================== */
import { defineTheme, THREE, PI, TAU, RNG, mat, mesh, rbox, box, cyl, at, ctex, circ, stdMat, progressBar, addLedge } from '../../engine/api.js';

const TX = {};   // texture riêng của theme
const GEO = {};  // geometry/material dùng chung cho item

/* ---------- Model riêng: lò nướng pizza (có lửa trong miệng lò) ---------- */
const OVEN_LV_COLORS = ['#b5523b', '#8d6e63', '#607d8b', '#c9a227'];
function buildOven(def) {
  const g = new THREE.Group();
  const base = rbox(1.9, .9, 1.4, .08, mat(OVEN_LV_COLORS[0])); base.material = base.material.clone(); at(base, 0, .45, 0); g.add(base);
  const dome = mesh(new THREE.SphereGeometry(.85, 24, 14, 0, TAU, 0, PI / 2), mat(def.domeColor || '#d2734f')); dome.scale.set(1, .85, .78); at(dome, 0, .9, -.05); g.add(dome);
  const rim = mesh(new THREE.TorusGeometry(.37, .07, 8, 20, PI), mat('#7d3420')); at(rim, 0, .92, .56); g.add(rim);
  const mouthMat = new THREE.MeshBasicMaterial({ color: '#ff7a1a' });
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(.36, 20, 0, PI), mouthMat); at(mouth, 0, .92, .585); g.add(mouth);
  const ch = cyl(.13, .15, .8, '#6d6d6d'); at(ch, .42, 1.6, -.32); g.add(ch); g.add(at(cyl(.19, .19, .07, '#555'), .42, 2.02, -.32));
  addLedge(g);
  const bar = progressBar(g, 2.3, 1.0);
  return {
    g, base, bar,
    setLevel(l) { base.material.color.set(OVEN_LV_COLORS[l]); },
    tick(t, full) { mouthMat.color.setHSL(.07, 1, full ? .35 : .5 + Math.sin(t * 6) * .06); },   // lửa bập bùng
  };
}

defineTheme({
  id: 'pizza',
  saveKey: 'slice-street-save-v1',          // giữ khóa cũ để không mất tiến trình đã chơi
  strings: {
    title: 'Slice Street', pageTitle: 'Slice Street – Pizza Tycoon 3D', loadingIcon: '🍕', loading: 'Đang nhóm lò…',
    chainTitle: 'Chuỗi cửa hàng pizza', finalGoal: 'Xây dựng Đế chế Pizza',
    winTitle: 'Đế chế Pizza!', winText: 'Bạn đã xây dựng thành công cả chuỗi cửa hàng pizza tự động. Cảm ơn bạn đã chơi!',
  },
  outfits: {
    player: { skin: '#f6c9a0', shirt: '#e8453c', pants: '#2c3e50', hat: 'chef', apron: '#ffffff', scale: 1.06 },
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
    oven: { role: 'producer', name: 'Lò nướng', icon: '🍕', model: buildOven, lv: { max: 3, iv: [3.0, 2.4, 1.85, 1.4], cap: [5, 8, 11, 14], base: 100 } },
    soda: { role: 'producer', name: 'Máy nước ngọt', icon: '🥤', item: 'soda', model: { type: 'machine', color: '#e53935', label: 'SODA', levelColors: ['#e53935', '#d81b60', '#5e35b1', '#c9a227'] }, lv: { max: 3, iv: [2.6, 2.1, 1.7, 1.3], cap: [6, 10, 14, 18], base: 110 } },
    dessert: { role: 'producer', name: 'Tủ bánh ngọt', icon: '🧁', item: 'dessert', model: { type: 'display', color: '#f8a5c2', levelColors: ['#f8a5c2', '#f783ac', '#cc5de8', '#c9a227'] }, lv: { max: 3, iv: [2.8, 2.3, 1.8, 1.4], cap: [6, 10, 14, 18], base: 120 } },
    pack: { role: 'converter', name: 'Bàn đóng hộp', icon: '📦', input: 'pizza', output: 'box', model: { type: 'workbench', color: '#deb887', levelColors: ['#deb887', '#c8a06a', '#90a4ae', '#d4af37'] }, lv: { max: 3, iv: [1.8, 1.4, 1.1, .8], cap: [5, 8, 11, 14], base: 120 } },
  },

  /* ---------- Cửa hàng (màn chơi). Toạ độ: x trái→phải (-10..10), z trong→ngoài (-8..7) ----------
     ents xếp theo THỨ TỰ MỞ KHÓA; cost = 0 là có sẵn. Xem README.md để biết ý nghĩa từng trường. */
  stores: [
    {
      name: 'Tiệm Nhỏ Ven Đường', icon: '🏠', sign: 'PIZZA VEN ĐƯỜNG', floor: ['#f4dcb4', '#ebcf9f'], wall: '#fbf3e4', trim: '#e0533d',
      door: -4.4, sides: [-1, 1], rest: [-4.8, -1.4], expand: [-1.8, 5.4], van: [-7, 5.8], expandCost: 1000, starReq: 2,
      ents: [
        { id: 'oven1', k: 'oven', item: 'pizza', x: -6.5, z: -6.7, cost: 0, up: [-6.5, -3.75] },
        { id: 'counter', k: 'counter', acc: ['pizza', 'soda', 'pizza3'], x: 1.5, z: -1.6, cost: 0, money: [4.5, -1.6], up: [-1.7, -2.9], hire: [-1.7, -1.1], hireCost: 150, tables: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'], dine: .5 },
        { id: 'trash', k: 'trash', x: 8.9, z: -4.6, cost: 0 },
        { id: 't1', k: 'table', x: 5.3, z: 1.5, cost: 30 },
        { id: 'padP', k: 'padP', x: -8.2, z: 1.3, cost: 60 },
        { id: 't2', k: 'table', x: 8.3, z: 1.5, cost: 110 },
        { id: 'padHR', k: 'padHR', x: -8.2, z: 4.4, cost: 180 },
        { id: 'oven2', k: 'oven', item: 'pizza', x: -3.3, z: -6.7, cost: 260, up: [-3.3, -3.75] },
        { id: 't3', k: 'table', x: 5.3, z: 4.7, cost: 380 },
        { id: 't4', k: 'table', x: 8.3, z: 4.7, cost: 520 },
        // khu mở rộng: phòng ăn bên phải (rect = [x0, z0, x1, z1]); ô mua đặt ở (x, z) bên trong phần đã mở
        { id: 'room2', k: 'area', name: 'Phòng ăn mở rộng', rect: [10, -8, 16.5, 7], x: 8.6, z: -2.3, cost: 600 },
        { id: 't5', k: 'table', x: 12.2, z: 1.5, cost: 250 },
        { id: 't6', k: 'table', x: 15.2, z: 1.5, cost: 320 },
        { id: 't7', k: 'table', x: 12.2, z: 4.7, cost: 400 },
        { id: 't8', k: 'table', x: 15.2, z: 4.7, cost: 480 },
        // mở bằng sao danh tiếng (star): hiện ô khóa "Cần ★N" cho tới khi đạt
        { id: 'soda', k: 'soda', x: 12.2, z: -6.8, cost: 300, up: [12.2, -3.75], star: 1 },
        { id: 'oven3', k: 'oven', item: 'pizza3', name: 'Lò Pizza phô mai', icon: '🧀', domeColor: '#e0a526', x: 15.2, z: -6.7, cost: 450, up: [15.2, -3.75], star: 2 },
      ],
      quests: [
        { type: 'deliver', item: 'pizza', n: 4, icon: '🍕', text: 'Lấy bánh ở lò, mang ra quầy', r: 6 },
        { type: 'sell', n: 3, icon: '💁', text: 'Đứng ở ô TÍNH TIỀN để bán cho khách', r: 6 },
        { type: 'collect', n: 15, icon: '💵', text: 'Thu tiền khách để lại ở quầy', r: 6 },
        { type: 'unlock', id: 't1', icon: '🍽️', text: 'Mở khóa Bàn ăn đầu tiên', r: 8 },
        { type: 'clean', n: 1, icon: '🧽', text: 'Dọn đĩa bẩn vào thùng rác', r: 8 },
        { type: 'unlock', id: 'padP', icon: '💪', text: 'Mở khóa Khu Nâng cấp', r: 10 },
        { type: 'upgrade', key: 'cap', n: 2, icon: '🧺', text: 'Nâng Sức chứa lên Lv2', r: 12 },
        { type: 'unlock', id: 'cash:counter', icon: '💁', text: 'Thuê Thu ngân để quầy tự bán', r: 15 },
        { type: 'unlock', id: 't2', icon: '🍽️', text: 'Mở khóa Bàn ăn số 2', r: 15 },
        { type: 'level', id: 'oven1', n: 1, icon: '🔥', text: 'Nâng cấp Lò nướng', r: 20 },
        { type: 'unlock', id: 'padHR', icon: '👥', text: 'Mở khóa Phòng Nhân sự', r: 20 },
        { type: 'upgrade', key: 'hire', n: 1, icon: '🧑‍🍳', text: 'Thuê nhân viên phục vụ đầu tiên', r: 25 },
        { type: 'event', n: 1, icon: '🎉', text: 'Hoàn thành 1 sự kiện (khung cam ở giữa)', r: 25 },
        { type: 'unlock', id: 'oven2', icon: '🍕', text: 'Mở thêm Lò nướng thứ 2', r: 25 },
        { type: 'happy', n: 15, icon: '😍', text: 'Phục vụ nhanh 15 khách hài lòng', r: 30 },
        { type: 'star', n: 1, icon: '⭐', text: 'Đạt ★1 danh tiếng (bấm thanh sao để xem)', r: 30 },
        { type: 'unlock', id: 't3', icon: '🍽️', text: 'Mở khóa Bàn ăn số 3', r: 30 },
        { type: 'level', id: 'counter', n: 1, icon: '🧾', text: 'Nâng cấp Quầy bán', r: 35 },
        { type: 'upgrade', key: 'mgr', n: 1, icon: '🕴️', text: 'Thuê Quản lý tự gom tiền', r: 40 },
        { type: 'unlock', id: 't4', icon: '🍽️', text: 'Mở khóa Bàn ăn số 4', r: 40 },
        { type: 'unlock', id: 'room2', icon: '🧱', text: 'Mở rộng thêm Phòng ăn', r: 50 },
        { type: 'unlock', id: 'soda', icon: '🥤', text: 'Mở Máy nước ngọt – món mới!', r: 50 },
        { type: 'event', n: 2, icon: '🎂', text: 'Hoàn thành 2 sự kiện nữa', r: 50 },
        { type: 'unlock', id: 't8', icon: '🍽️', text: 'Lấp đầy phòng ăn mới (4 bàn)', r: 50 },
        { type: 'upgrade', key: 'hire', n: 2, icon: '🧑‍🍳', text: 'Thuê nhân viên phục vụ thứ 2', r: 50 },
        { type: 'star', n: 2, icon: '⭐', text: 'Đạt ★2 để mở Pizza phô mai', r: 60 },
        { type: 'unlock', id: 'oven3', icon: '🧀', text: 'Mở Lò Pizza phô mai', r: 60 },
        { type: 'complete', icon: '🏁', text: 'Tự động hóa 100% (bấm thanh % xem còn thiếu gì)', r: 60 },
        { type: 'expand', icon: '🔑', text: 'Về đích: mở chi nhánh mới', r: 0 },
      ],
    },
    {
      name: 'Cửa Hàng Drive-Thru', icon: '🚗', sign: 'HIGHWAY PIZZA', floor: ['#dcebf2', '#c8dde8'], wall: '#fff8ea', trim: '#2f80ed',
      door: -4.4, sides: [-1], rest: [-4.5, -1.6], expand: [1.2, 6], van: [-7, 5.8], expandCost: 1300, laneR: true, starReq: 3,
      ents: [
        { id: 'oven1', k: 'oven', item: 'pizza', x: -6.5, z: -6.7, cost: 0, up: [-6.5, -3.75] },
        { id: 'counter', k: 'counter', acc: ['pizza', 'dessert', 'pizza3'], x: -1, z: -1.6, cost: 0, money: [2, -1.6], up: [-4.6, -1.6], hire: [-4.6, .1], hireCost: 140, tables: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'], dine: .45 },
        { id: 'trash', k: 'trash', x: 9.1, z: .9, cost: 0 },
        { id: 't1', k: 'table', x: 3.9, z: 2.3, cost: 40 },
        { id: 'padP', k: 'padP', x: -8.2, z: 1.3, cost: 70 },
        { id: 'soda', k: 'soda', x: .6, z: -6.8, cost: 110, up: [2.2, -3.75] },
        { id: 'drive', k: 'drive', acc: ['pizza', 'soda'], x: 9.3, z: -3.2, rot: PI / 2, cost: 170, money: [8.2, -.9], up: [6.3, -3.2], hire: [6.3, -5.2], hireCost: 200, lane: { x: 12.4, stop: -3.2 } },
        { id: 'padHR', k: 'padHR', x: -8.2, z: 4.4, cost: 230 },
        { id: 'oven2', k: 'oven', item: 'pizza', x: -3.4, z: -6.7, cost: 300, up: [-3.4, -3.75] },
        { id: 't2', k: 'table', x: 6.7, z: 2.3, cost: 400 },
        { id: 't3', k: 'table', x: 3.9, z: 5.3, cost: 520 },
        { id: 't4', k: 'table', x: 6.7, z: 5.3, cost: 650 },
        // làn xe ở bên phải nên mở rộng sang trái
        { id: 'room2', k: 'area', name: 'Sảnh ăn bên trái', rect: [-16.5, -8, -10, 7], x: -8.7, z: -1.5, cost: 700 },
        { id: 't5', k: 'table', x: -12.2, z: 1.5, cost: 300 },
        { id: 't6', k: 'table', x: -15.2, z: 1.5, cost: 380 },
        { id: 't7', k: 'table', x: -12.2, z: 4.7, cost: 460 },
        { id: 't8', k: 'table', x: -15.2, z: 4.7, cost: 540 },
        { id: 'dessert', k: 'dessert', x: -13.7, z: -6.8, cost: 400, up: [-13.7, -3.75], star: 2 },
        { id: 'oven3', k: 'oven', item: 'pizza3', name: 'Lò Pizza phô mai', icon: '🧀', domeColor: '#e0a526', x: 4.2, z: -6.7, cost: 500, up: [4.4, -3.75], star: 3 },
      ]
    },
    {
      name: 'Trung Tâm Giao Hàng', icon: '🛵', sign: 'PIZZA DELIVERY HUB', floor: ['#ebe6f5', '#dad2ec'], wall: '#f6f3ec', trim: '#27ae60',
      door: 3.2, sides: [1], rest: [1.8, -3.2], expand: [6.8, 5.0], van: [.8, 6.0], expandCost: 1400, laneL: true, starReq: 3,
      ents: [
        { id: 'oven1', k: 'oven', item: 'pizza', x: -7, z: -6.7, cost: 0, up: [-7, -3.75] },
        { id: 'pack1', k: 'pack', x: 5.5, z: -6.3, cost: 0, up: [8.9, -6.3] },
        { id: 'counter', k: 'counter', acc: ['box', 'soda', 'dessert'], x: -1.5, z: .6, cost: 0, money: [1.4, .6], up: [-4.6, .6], hire: [-4.6, 2.3], hireCost: 140, dine: 0 },
        { id: 'trash', k: 'trash', x: 8.9, z: 1.8, cost: 0 },
        { id: 'padP', k: 'padP', x: -7.6, z: -1.6, cost: 70 },
        { id: 'dock', k: 'dock', acc: ['box'], x: -9.3, z: 3, rot: -PI / 2, cost: 130, money: [-8.2, 5.4], up: [-6.2, 3], hire: [-6.2, 5.0], hireCost: 200, cashX: -1.3, lane: { x: -12.4, stop: 3 } },
        { id: 'padHR', k: 'padHR', x: 4.6, z: 3.2, cost: 200 },
        { id: 'oven2', k: 'oven', item: 'pizza', x: -4, z: -6.7, cost: 300, up: [-4, -3.75] },
        { id: 'pack2', k: 'pack', x: 5.5, z: -3.6, cost: 380, up: [8.9, -3.6] },
        { id: 'oven3', k: 'oven', item: 'pizza', x: -1, z: -6.7, cost: 480, up: [-1, -3.75] },
        { id: 'pack3', k: 'pack', x: 5.5, z: -.9, cost: 600, up: [8.9, -.9] },
        // xưởng mở rộng bên phải: thêm 1 lò + 1 bàn đóng hộp
        { id: 'room2', k: 'area', name: 'Xưởng mở rộng', rect: [10, -8, 16.5, 7], x: 9.0, z: 4.6, cost: 700 },
        { id: 'oven4', k: 'oven', item: 'pizza', x: 13.2, z: -6.7, cost: 500, up: [15.4, -4.2] },
        { id: 'pack4', k: 'pack', x: 13.2, z: -1.5, cost: 650, up: [13.2, 1.0] },
        { id: 'soda', k: 'soda', x: 2, z: -6.8, cost: 350, up: [2, -3.75], star: 2 },
        { id: 'dessert', k: 'dessert', x: 13.2, z: 4.5, rot: PI, cost: 500, up: [15.4, 4.5], star: 3 },
      ]
    },
    {
      name: 'Nhà Hàng Cao Cấp VIP', icon: '👑', sign: 'LA PIZZA VIP', floor: ['#f3efe8', '#e2dbcf'], wall: '#43345a', trim: '#d4af37',
      door: -.6, sides: [-1, 1], rest: [.3, -2.4], expand: [-2.6, 5.4], van: [2.2, 5.8], expandCost: 1600, starReq: 4,
      ents: [
        { id: 'oven1', k: 'oven', item: 'pizza', x: -7, z: -6.7, cost: 0, up: [-7, -3.75] },
        { id: 'counter', k: 'counter', acc: ['pizza', 'pizza3'], x: -5, z: -1.2, cost: 0, money: [-8.3, -1.2], up: [-2.3, -1.0], hire: [-2.3, .6], hireCost: 140, tables: ['t1', 't2'], dine: .5 },
        { id: 'trash', k: 'trash', x: 8.9, z: -6.6, cost: 0 },
        { id: 't1', k: 'table', x: -8.3, z: 2.0, cost: 40 },
        { id: 'padP', k: 'padP', x: -2.4, z: 2.4, cost: 70 },
        { id: 'oven2', k: 'oven', item: 'pizza2', name: 'Lò Pizza hải sản', icon: '🦐', domeColor: '#3a86b5', x: -4, z: -6.7, cost: 120, up: [-4, -3.75] },
        { id: 'vip', k: 'counter', vip: true, acc: ['pizza2', 'soda', 'dessert'], x: 4, z: -1.2, cost: 180, money: [7.3, -1.2], up: [1.2, -1.0], hire: [1.2, .6], hireCost: 220, tables: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'], dine: .7, mult: 3 },
        { id: 'v1', k: 'table', vip: true, x: 7.4, z: 2.0, cost: 250 },
        { id: 'soda', k: 'soda', x: -1, z: -6.8, cost: 320, up: [-1, -3.75] },
        { id: 'padHR', k: 'padHR', x: .8, z: 2.4, cost: 380 },
        { id: 'dessert', k: 'dessert', x: 2, z: -6.8, cost: 450, up: [2, -3.75] },
        { id: 'oven3', k: 'oven', item: 'pizza', x: 5, z: -6.7, cost: 560, up: [5, -3.75] },
        { id: 't2', k: 'table', x: -8.3, z: 5, cost: 650 },
        { id: 'v2', k: 'table', vip: true, x: 7.4, z: 5, cost: 780 },
        { id: 'lounge', k: 'area', name: 'Phòng VIP mở rộng', icon: '👑', rect: [10, -8, 16.5, 7], x: 8.8, z: -3.6, cost: 850 },
        { id: 'v3', k: 'table', vip: true, x: 12.2, z: 2, cost: 420 },
        { id: 'v4', k: 'table', vip: true, x: 15.2, z: 2, cost: 500 },
        { id: 'v5', k: 'table', vip: true, x: 12.2, z: 5, cost: 580 },
        { id: 'v6', k: 'table', vip: true, x: 15.2, z: 5, cost: 660 },
        { id: 'oven4', k: 'oven', item: 'pizza3', name: 'Lò Pizza phô mai', icon: '🧀', domeColor: '#e0a526', x: 13.2, z: -6.7, cost: 700, up: [13.2, -3.75], star: 3 },
      ]
    },
  ],
});
