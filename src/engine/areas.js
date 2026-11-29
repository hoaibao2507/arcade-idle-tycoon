import { THREE } from './three.js';
import { at, ctex, cyl, PI, PLANE, textTex } from './core.js';
/* =====================================================================
   KHU MỞ RỘNG (expansion area)
   Một entity có role 'area' khai báo rect [x0, z0, x1, z1]. Khi chưa mua,
   cả khu bị rào lại (công trường) và là vật cản; mua xong thì rào biến mất,
   người chơi / khách / nhân viên đi vào được và các ô mua bên trong xuất hiện.
   ===================================================================== */
let HAZARD = null;
function hazardTex() {
  if (!HAZARD) HAZARD = ctex(128, 32, g => {
    g.fillStyle = '#ffcc00'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#222';
    for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.closePath(); g.fill(); }
  });
  return HAZARD;
}
export function buildAreaBlock(S, e) {
  const [x0, z0, x1, z1] = e.rect, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const group = new THREE.Group(), mats = [];
  // nền công trường tối màu
  const floorM = new THREE.MeshBasicMaterial({ color: '#2f2a24', transparent: true, opacity: .55, depthWrite: false }); mats.push(floorM);
  const floor = new THREE.Mesh(PLANE, floorM); floor.rotation.x = -PI / 2; floor.scale.set(w, d, 1); floor.position.set(cx, .03, cz); floor.renderOrder = 1; group.add(floor);
  // rào: cột + băng sọc vàng đen chạy quanh mép khu
  const edges = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  for (const [ax, az, bx, bz] of edges) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) { const t = i / n, p = cyl(.06, .07, .95, i % 2 ? '#ffffff' : '#ff7a1a', 8); p.material = p.material.clone(); at(p, ax + (bx - ax) * t, .48, az + (bz - az) * t); group.add(p); mats.push(p.material); }
    const tex = hazardTex().clone(); tex.needsUpdate = true; tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(len / .8, 1);
    const tapeM = new THREE.MeshStandardMaterial({ map: tex, roughness: .6, transparent: true }); mats.push(tapeM);
    for (const y of [.55, .85]) {
      const tape = new THREE.Mesh(new THREE.BoxGeometry(len, .12, .03), tapeM);
      tape.position.set((ax + bx) / 2, y, (az + bz) / 2); tape.rotation.y = -Math.atan2(bz - az, bx - ax); tape.castShadow = true; group.add(tape);
    }
  }
  // biển chữ nằm trên nền
  const signM = new THREE.MeshBasicMaterial({ map: textTex('🚧 ' + (e.name || 'KHU MỞ RỘNG'), 512, 112, 'rgba(0,0,0,.55)', '#ffd23f', 44), transparent: true, depthWrite: false }); mats.push(signM);
  const sign = new THREE.Mesh(PLANE, signM); sign.rotation.x = -PI / 2; sign.scale.set(Math.min(w - .6, 5), Math.min(w - .6, 5) * 112 / 512, 1); sign.position.set(cx, .05, cz); sign.renderOrder = 2; group.add(sign);
  S.group.add(group);
  // vật cản = cả khu (Store.collide & A* đều dùng obstacles)
  const rect = { x0, x1, z0, z1, area: e.id }; S.obstacles.push(rect);
  const base = mats.map(m => m.opacity ?? 1);
  return { group, rect, fade(k) { mats.forEach((m, i) => { m.transparent = true; m.opacity = base[i] * k; }); } };
}
