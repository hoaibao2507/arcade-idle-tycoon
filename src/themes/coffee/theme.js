/* =====================================================================
 THEME: CÀ PHÊ — "Brew Street"
 Ví dụ theme thứ hai: KHÔNG viết dòng 3D nào cho máy móc, chỉ dùng
 model dựng sẵn của engine (machine / display / workbench) + item tự vẽ.
 ===================================================================== */
import { defineTheme, THREE, PI, TAU, RNG, mat, mesh, rbox, box, cyl, at, ctex, circ, stdMat, progressBar, addLedge } from '../../engine/api.js';

const GEO = {};

defineTheme({
  id: 'coffee',
  strings: {
    title: 'Brew Street', pageTitle: 'Brew Street – Coffee Tycoon 3D', loadingIcon: '☕', loading: 'Đang rang cà phê…',
    chainTitle: 'Chuỗi quán cà phê', finalGoal: 'Xây dựng Đế chế Cà phê',
    winTitle: 'Đế chế Cà phê!', winText: 'Chuỗi quán cà phê của bạn đã tự động vận hành hoàn toàn. Cảm ơn bạn đã chơi!',
  },
  outfits: {
    player: { skin: '#f3c7a5', shirt: '#6f4e37', pants: '#2b2b2b', hat: 'cap', hatColor: '#3e2723', apron: '#d7ccc8', scale: 1.06 },
    staff: { shirt: '#8d6e63', hatColor: '#4e342e', apron: '#efebe9' },
    cashier: { shirt: '#00897b' },
  },
  boosters: [{ k: 'turbo', name: 'Máy pha siêu tốc' }],
  balance: { spawn: { walker: 4.2, car: 6, bike: 7 } },   // khách cà phê đến dày hơn một chút

  init() {
    GEO.cup = new THREE.CylinderGeometry(.13, .1, .22, 16); GEO.cup.translate(0, .11, 0);
    GEO.cupMat = [mat('#f5f0e6'), mat('#6f4e37'), mat('#e8e0d0')];
    GEO.sleeve = new THREE.CylinderGeometry(.125, .115, .08, 16);
    GEO.cake = new THREE.CylinderGeometry(.22, .22, .14, 20); GEO.cake.translate(0, .07, 0);
    GEO.cakeMat = [mat('#f8c8dc'), mat('#fff5f8'), mat('#c48b5c')];
    GEO.berry = new THREE.SphereGeometry(.045, 8, 6);
    GEO.box = new THREE.BoxGeometry(.5, .18, .5); GEO.box.translate(0, .09, 0);
    GEO.ribbonX = new THREE.BoxGeometry(.52, .19, .07); GEO.ribbonX.translate(0, .09, 0);
    GEO.ribbonZ = new THREE.BoxGeometry(.07, .19, .52); GEO.ribbonZ.translate(0, .09, 0);
  },

  items: {
    coffee: {
      h: .23, price: 4, icon: '☕', name: 'Cà phê', grid: { cols: 2, rows: 2 },
      build: () => { const m = new THREE.Mesh(GEO.cup, GEO.cupMat); const s = new THREE.Mesh(GEO.sleeve, mat('#a1887f')); s.position.y = .1; m.add(s); return m; },
    },
    cake: {
      h: .15, price: 6, icon: '🍰', name: 'Bánh kem', grid: { cols: 2, rows: 1, gx: .48 },
      build: () => { const m = new THREE.Mesh(GEO.cake, GEO.cakeMat); const b = new THREE.Mesh(GEO.berry, mat('#d6336c')); b.position.y = .17; m.add(b); return m; },
    },
    cakebox: {
      h: .19, price: 10, icon: '🎁', name: 'Hộp bánh', grid: { cols: 2, rows: 1, gx: .55 },
      build: () => { const m = new THREE.Mesh(GEO.box, mat('#fcc2d7')); m.add(new THREE.Mesh(GEO.ribbonX, mat('#e64980')), new THREE.Mesh(GEO.ribbonZ, mat('#e64980'))); return m; },
    },
    trash: { name: 'Ly bẩn' },
  },

  stations: {
    espresso: { role: 'producer', name: 'Máy pha cà phê', icon: '☕', item: 'coffee', model: { type: 'machine', color: '#5d4037', label: 'CAFÉ', labelColor: '#5d4037' }, lv: { max: 3, iv: [2.8, 2.2, 1.7, 1.3], cap: [6, 9, 12, 16], base: 100 } },
    cakecase: { role: 'producer', name: 'Tủ bánh kem', icon: '🍰', item: 'cake', model: { type: 'display', color: '#ffd8a8', item: 'cake' }, lv: { max: 3, iv: [3.2, 2.6, 2.0, 1.5], cap: [4, 6, 8, 10], base: 120 } },
    wrap: { role: 'converter', name: 'Bàn gói quà', icon: '🎁', input: 'cake', output: 'cakebox', model: { type: 'workbench', color: '#f3d9fa', decorColor: '#fcc2d7', decorColor2: '#e64980' }, lv: { max: 3, iv: [1.6, 1.25, .95, .7], cap: [4, 6, 8, 10], base: 120 } },
    drive: { sign: 'CAFÉ DRIVE' },   // chỉ đổi biển hiệu của làn drive-thru có sẵn
  },

  stores: [
    {
      name: 'Góc Cà Phê Nhỏ', icon: '☕', sign: 'BREW STREET', floor: ['#efe3d3', '#e2d2bd'], wall: '#fffaf2', trim: '#6f4e37',
      door: -4.4, sides: [-1, 1], rest: [-4.8, -1.4], expand: [-1.8, 5.4], van: [-7, 5.8], expandCost: 900,
      ents: [
        { id: 'machine1', k: 'espresso', x: -6.5, z: -6.7, cost: 0, up: [-6.5, -3.75] },
        { id: 'counter', k: 'counter', acc: ['coffee'], x: 1.5, z: -1.6, cost: 0, money: [4.5, -1.6], up: [-1.7, -2.9], hire: [-1.7, -1.1], hireCost: 140, tables: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'], dine: .6 },
        { id: 'trash', k: 'trash', x: 8.9, z: -4.6, cost: 0 },
        { id: 't1', k: 'table', x: 5.3, z: 1.5, cost: 30 },
        { id: 'padP', k: 'padP', x: -8.2, z: 1.3, cost: 60 },
        { id: 't2', k: 'table', x: 8.3, z: 1.5, cost: 110 },
        { id: 'padHR', k: 'padHR', x: -8.2, z: 4.4, cost: 180 },
        { id: 'machine2', k: 'espresso', x: -3.3, z: -6.7, cost: 260, up: [-3.3, -3.75] },
        { id: 't3', k: 'table', x: 5.3, z: 4.7, cost: 380 },
        { id: 't4', k: 'table', x: 8.3, z: 4.7, cost: 520 },
        { id: 'garden', k: 'area', name: 'Sân vườn', icon: '🌿', rect: [10, -8, 16.5, 7], x: 8.6, z: -2.3, cost: 550 },
        { id: 't5', k: 'table', x: 12.2, z: 1.5, cost: 240 },
        { id: 't6', k: 'table', x: 15.2, z: 1.5, cost: 300 },
        { id: 't7', k: 'table', x: 12.2, z: 4.7, cost: 360 },
        { id: 't8', k: 'table', x: 15.2, z: 4.7, cost: 420 },
      ],
      // không khai báo quests -> engine tự sinh chuỗi nhiệm vụ theo thứ tự mở khóa
    },
    {
      name: 'Cà Phê & Bánh Ngọt', icon: '🍰', sign: 'BREW & BAKE', floor: ['#f8f0fa', '#ecdff0'], wall: '#fffaf2', trim: '#d6336c',
      door: -4.4, sides: [-1], rest: [-4.5, -1.6], expand: [1.2, 6], van: [-7, 5.8], expandCost: 1200, laneR: true,
      ents: [
        { id: 'machine1', k: 'espresso', x: -6.5, z: -6.7, cost: 0, up: [-6.5, -3.75] },
        { id: 'counter', k: 'counter', acc: ['coffee', 'cake'], x: -1, z: -1.6, cost: 0, money: [2, -1.6], up: [-4.6, -1.6], hire: [-4.6, .1], hireCost: 140, tables: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'], dine: .5 },
        { id: 'trash', k: 'trash', x: 9.1, z: .9, cost: 0 },
        { id: 't1', k: 'table', x: 3.9, z: 2.3, cost: 40 },
        { id: 'padP', k: 'padP', x: -8.2, z: 1.3, cost: 70 },
        { id: 'cakes', k: 'cakecase', x: .6, z: -6.8, cost: 110, up: [2.2, -3.75] },
        { id: 'wrap1', k: 'wrap', x: 5.2, z: -6.9, cost: 150, up: [8.9, -6.6] },
        { id: 'drive', k: 'drive', acc: ['coffee', 'cakebox'], x: 9.3, z: -3.2, rot: PI / 2, cost: 200, money: [8.2, -.9], up: [6.3, -3.2], hire: [6.3, -5.2], hireCost: 200, lane: { x: 12.4, stop: -3.2 } },
        { id: 'padHR', k: 'padHR', x: -8.2, z: 4.4, cost: 240 },
        { id: 'machine2', k: 'espresso', x: -3.4, z: -6.7, cost: 300, up: [-3.4, -3.75] },
        { id: 't2', k: 'table', x: 6.7, z: 2.3, cost: 400 },
        { id: 't3', k: 'table', x: 3.9, z: 5.3, cost: 520 },
        { id: 't4', k: 'table', x: 6.7, z: 5.3, cost: 650 },
        { id: 'loft', k: 'area', name: 'Góc đọc sách', icon: '📚', rect: [-16.5, -8, -10, 7], x: -8.7, z: -1.5, cost: 700 },
        { id: 't5', k: 'table', x: -12.2, z: 1.5, cost: 300 },
        { id: 't6', k: 'table', x: -15.2, z: 1.5, cost: 380 },
        { id: 't7', k: 'table', x: -12.2, z: 4.7, cost: 460 },
        { id: 't8', k: 'table', x: -15.2, z: 4.7, cost: 540 },
      ],
    },
  ],
});
