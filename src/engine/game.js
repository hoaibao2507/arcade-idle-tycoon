import { $, advanceTime, camera, clamp, damp, fmt, H, makeTextures, PI, renderer, scene, Sfx, sun, time, V, W } from './core.js';
import { BAL, prepareTheme, STORES, STR, THEME } from './data.js';
import { GAME_CONFIG } from '../config.js';
import { conquered, isUnlocked, prevTheme } from '../journey.js';
import { updateLabels } from './labels.js';
import { initPlayer, P, playerInteract, updatePlayer } from './player.js';
import { incomePerMin, loadSave, save, SAVE_KEY, writeSave } from './save.js';
import { initItems, updateFlights, updateParts, updateTweens } from './stack.js';
import { Store } from './store.js';
import { clearEvent, Ev, resetEvents, updateEvents } from './events.js';
import { dailyBadge, ensureDaily } from './meta.js';
import { Boost, bumpCash, closeMsg, closePanel, initGuide, keys, refreshLooks, removeBoost, resetLooks, resetQuestUI, resetting, setResetting, setSound, showMsg, toast, updateBoosts, updateGuide, updateHUD, updateQuest } from './systems.js';

/* =====================================================================
   STORE SWITCHING / CAMERA / MAIN LOOP
   ===================================================================== */
export let store = null;
export const camT = V();
export function loadStore(i) {
  closePanel(); removeBoost(); if (store) clearEvent(); if (store) store.dispose();
  save.cur = i; store = new Store(i); Boost.t = BAL.boost.first; resetEvents();
  P.pos.set(store.def.door, 0, 4.5); P.vel.set(0, 0, 0); P.facing = PI; scene.add(P.h.root);
  camT.copy(P.pos); resetQuestUI(); updateQuest(); resetLooks(); refreshLooks(false); writeSave();
}
export function travel(i) {
  const ld = $('loading'); $('loadmsg').textContent = 'Đang di chuyển tới ' + STORES[i].name + '…'; ld.style.display = 'flex'; ld.style.opacity = 1;
  setTimeout(() => { loadStore(i); toast(STORES[i].icon + ' ' + STORES[i].name); setTimeout(() => { ld.style.opacity = 0; setTimeout(() => ld.style.display = 'none', 500); }, 250); }, 350);
}
export function updateCamera(dt) {
  camT.x = damp(camT.x, clamp(P.pos.x + P.vel.x * .18, store.B.x0 + 1, store.B.x1 - 1), 5, dt); camT.z = damp(camT.z, clamp(P.pos.z + P.vel.z * .18, store.B.z0, 7), 5, dt);
  const portrait = W / H < 1, k = portrait ? 1.55 : W / H < 1.4 ? 1.2 : 1;
  camera.position.set(camT.x, 14.5 * k, camT.z + 11.8 * k);
  camera.lookAt(camT.x, .4, camT.z - .4);
  // mặt trời đi theo camera: vùng đổ bóng (±21m) luôn phủ chỗ người chơi đứng, kể cả cửa hàng rất rộng / sâu
  sun.position.set(camT.x - 9, 22, camT.z + 12); sun.target.position.set(camT.x, 0, camT.z); sun.target.updateMatrixWorld();
}
export let lastT = performance.now(), saveT = 0;
// Giới hạn 60 khung hình/giây: màn hình 90/120/144Hz không vẽ gấp đôi -> đỡ nóng máy, đỡ tốn pin
const FRAME_MS = 1000 / 60; let nextT = 0;
export function frame(now) {
  requestAnimationFrame(frame);
  if (now < nextT - 1) return;
  nextT = Math.max(nextT + FRAME_MS, now - FRAME_MS);
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  tick(dt);
  renderer.render(scene, camera); updateLabels();
}
export function tick(dt) {
  advanceTime(dt);
  updatePlayer(dt); store.update(dt); playerInteract(dt); updateBoosts(dt); updateEvents(dt);
  updateFlights(dt); updateTweens(dt); updateParts(dt); updateQuest(dt); updateGuide(dt); updateCamera(dt); updateHUD(dt);
  save.playSec = (save.playSec || 0) + dt;   // thời gian chơi (thống kê khi chinh phục)
  saveT += dt; if (saveT > 5) { saveT = 0; writeSave(); }
}
addEventListener('visibilitychange', () => { if (document.hidden && !resetting) writeSave(); });
addEventListener('beforeunload', () => { if (!resetting) writeSave(); });

/* =====================================================================
   BOOT
   ===================================================================== */
export function boot() {
  makeTextures(); initItems();   // tài nguyên dùng chung của engine
  prepareTheme();                // nạp theme: item, trạm, cửa hàng, nhiệm vụ, chữ, cân bằng
  loadSave();                    // mỗi theme một khóa lưu riêng
  initPlayer(); initGuide(); setSound(save.sound !== false); applyThemeUI();
  const away = (Date.now() - (save.last || Date.now())) / 60000;
  loadStore(clamp(save.cur || 0, 0, STORES.length - 1));
  ensureDaily(); dailyBadge();
  if (save.tut) $('tut').classList.add('off');
  if (matchMedia('(pointer: coarse)').matches) $('tut').innerHTML = '<div style="font-size:52px;animation:swipe 1.6s ease-in-out infinite">👆</div><div>Chạm và kéo để di chuyển</div>';
  if (away > 2) {
    const mins = Math.min(BAL.offlineCapMin, away); let amt = 0; for (const si of save.unlockedStores) amt += incomePerMin(si) * mins * BAL.offlineRate; amt = Math.round(amt);
    if (amt > 0) showMsg('💤', 'Chào mừng trở lại!', `Trong lúc bạn vắng mặt (${Math.floor(mins)} phút), chuỗi cửa hàng đã kiếm được <b>$${fmt(amt)}</b>.`, [{ t: 'Nhận tiền', c: 'btn', f: () => { save.cash += amt; bumpCash(); Sfx.init(); Sfx.play('pay'); closeMsg(); writeSave(); } }]);
  }
  window.__ok = true;
  const ld = $('loading'); ld.style.opacity = 0; setTimeout(() => ld.style.display = 'none', 500);
  requestAnimationFrame(t => { lastT = t; frame(t); });
}
// chữ/biểu tượng của theme lên giao diện HTML
export function applyThemeUI() {
  document.querySelector('#loading .lp').textContent = STR('loadingIcon');
  document.querySelector('#loading h1').textContent = STR('title');
  document.querySelector('#mMap h2').textContent = '🗺️ ' + STR('chainTitle');
  $('bMap').style.display = STORES.length > 1 ? '' : 'none';   // một cửa hàng duy nhất: không có bản đồ chi nhánh
  renderThemePicker();
}
// danh sách theme trong Cài đặt (lấy từ src/config.js)
export function renderThemePicker() {
  const box = $('themeList'); if (!box) return; box.innerHTML = '';
  for (const t of GAME_CONFIG.themes) {
    const open = isUnlocked(t.id), pv = prevTheme(t.id), b = document.createElement('button');
    b.className = 'btn ' + (t.id === THEME.id ? '' : 'b') + (open ? '' : ' lock');
    b.textContent = (open ? t.icon : '🔒') + ' ' + t.name + (conquered(t.id) ? ' 🏆' : '') + (t.id === THEME.id ? ' ✓' : '') + (open ? '' : ` – chinh phục ${pv.name} để mở`);
    b.onclick = () => { if (t.id === THEME.id || !open) return; writeSave(); location.search = '?theme=' + t.id; }; box.appendChild(b);
  }
}
// Khởi động game (gọi từ src/main.js sau khi theme đã defineTheme)
export async function startGame() {
  // đợi font hiển thị sẵn sàng trước khi vẽ chữ lên texture (biển hiệu, ô mua trên sàn)
  if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('bold 40px "Baloo 2"'), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
  boot();
}
// debug hook for testing in console
window.__game = { get store() { return store; }, get save() { return save; }, P, Ev, get STORES() { return STORES; }, keys, step(n, dt = 1 / 30) { for (let i = 0; i < n; i++) tick(dt); }, render() { renderer.render(scene, camera); updateLabels(); }, reset() { setResetting(true); localStorage.removeItem(SAVE_KEY); location.reload(); } };
