import { $ } from './core.js';
import { BAL, isStaged, LV, lvKind, planSteps, profitMul, repMul, starOf, stepDone, storeMult, STORES, THEME, UPG } from './data.js';
import { store } from './game.js';

/* =====================================================================
   SAVE
   ===================================================================== */
// Mỗi theme lưu riêng một khóa localStorage (theme.saveKey hoặc "arcade-idle-<id>-v1")
export let SAVE_KEY = 'arcade-idle-save-v1';
export function defaultSave() { return { v: 1, cash: 0, cur: 0, unlockedStores: [0], stores: {}, sound: true, last: Date.now(), tut: false, done: false, daily: null }; }
export let save = defaultSave();
export function loadSave() {
  SAVE_KEY = THEME.saveKey || `arcade-idle-${THEME.id}-v1`;
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) save = Object.assign(defaultSave(), s); } catch (e) { }
  save.unlockedStores = save.unlockedStores.filter(i => i < STORES.length);
}
export function storeState(i) {
  const s = save.stores[i] || (save.stores[i] = { unlocked: {}, paid: {}, levels: {}, upg: {}, q: 0, qp: 0, sold: 0, done: false, rep: 0, evDone: 0 });
  s.upg = Object.assign({ speed: 1, cap: 1, profit: 1, hire: 0, sspeed: 1, scap: 1, mgr: 0 }, s.upg); s.cashiers = s.cashiers || {}; s.rep = s.rep || 0; s.evDone = s.evDone || 0; s.stage = s.stage || 0;
  return s;
}
export function writeSave() { save.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } }
/* ---------- MỤC TIÊU CHI NHÁNH ----------
   Mỗi chi nhánh có một vạch đích cố định: xây xong mọi thứ + tự động hóa hoàn toàn
   (thu ngân mọi quầy, đủ nhân viên, có quản lý gom tiền) + đủ sao danh tiếng (starReq).
   Đạt hết thì mở chi nhánh mới; chi nhánh cũ tự chạy, không cần thao tác nữa. */
export const staffReq = si => Math.min(UPG.hire.max, STORES[si].staffReq ?? BAL.staffReq);
export function goalParts(si) {
  const d = STORES[si], st = storeState(si);
  if (isStaged(d)) {   // cửa hàng theo giai đoạn: tiến độ = số bước của plan đã xong (+ nhân viên, quản lý)
    const steps = planSteps(d).filter(x => x.kind !== 'finish');
    return { build: [steps.filter(x => stepDone(x, st)).length, steps.length], staff: [Math.min(staffReq(si), st.upg.hire), staffReq(si)], mgr: [st.upg.mgr ? 1 : 0, 1] };
  }
  const p = { build: [0, 0], level: [0, 0], cashier: [0, 0] };
  for (const e of d.ents) {
    const u = e.cost === 0 || st.unlocked[e.id]; p.build[1]++; if (u) p.build[0]++;
    const lk = lvKind(e); if (lk && e.up) { p.level[1] += LV[lk].max; if (u) p.level[0] += st.levels[e.id] || 0; }
    if (e.hire) { p.cashier[1]++; if (st.cashiers[e.id]) p.cashier[0]++; }
  }
  const sr = staffReq(si); p.staff = [Math.min(sr, st.upg.hire), sr];
  p.mgr = [st.upg.mgr ? 1 : 0, 1];
  return p;
}
export function storeProgress(si) {
  let tot = 0, got = 0; for (const [a, b] of Object.values(goalParts(si))) { got += a; tot += b; }
  return got / tot;
}
// estimated passive income ($/min) of a store, used for cross-store vans & offline earnings
export const incomePerMin = si => Math.round(25 * storeMult(si) * (.2 + storeProgress(si) * 1.2) * profitMul(storeState(si).upg.profit) * repMul(starOf(storeState(si).rep)));
