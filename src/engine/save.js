import { $ } from './core.js';
import { LV, lvKind, profitMul, storeMult, STORES, THEME } from './data.js';
import { store } from './game.js';

/* =====================================================================
   SAVE
   ===================================================================== */
// Mỗi theme lưu riêng một khóa localStorage (theme.saveKey hoặc "arcade-idle-<id>-v1")
export let SAVE_KEY = 'arcade-idle-save-v1';
export function defaultSave() { return { v: 1, cash: 0, cur: 0, unlockedStores: [0], stores: {}, sound: true, last: Date.now(), tut: false, done: false }; }
export let save = defaultSave();
export function loadSave() {
  SAVE_KEY = THEME.saveKey || `arcade-idle-${THEME.id}-v1`;
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) save = Object.assign(defaultSave(), s); } catch (e) { }
  save.unlockedStores = save.unlockedStores.filter(i => i < STORES.length);
}
export function storeState(i) {
  const s = save.stores[i] || (save.stores[i] = { unlocked: {}, paid: {}, levels: {}, upg: {}, q: 0, qp: 0, sold: 0, done: false });
  s.upg = Object.assign({ speed: 1, cap: 1, profit: 1, hire: 0, sspeed: 1, scap: 1, mgr: 0 }, s.upg); s.cashiers = s.cashiers || {};
  return s;
}
export function writeSave() { save.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } }
export function storeProgress(si) {
  const d = STORES[si], st = storeState(si); let tot = 0, got = 0;
  for (const e of d.ents) {
    tot++; const u = e.cost === 0 || st.unlocked[e.id]; if (u) got++;
    const lk = lvKind(e); if (lk && e.up) { tot += LV[lk].max; if (u) got += st.levels[e.id] || 0; }
    if (e.hire) { tot++; if (st.cashiers[e.id]) got++; }
  }
  return got / tot;
}
// estimated passive income ($/min) of a store, used for cross-store vans & offline earnings
export const incomePerMin = si => Math.round(25 * storeMult(si) * (.2 + storeProgress(si) * 1.2) * profitMul(storeState(si).upg.profit));
