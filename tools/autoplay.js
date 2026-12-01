/* =====================================================================
   BOT TỰ CHƠI – đo nhịp chơi của một theme (công cụ dev, không nằm trong game)
   Dùng: mở game (/?theme=<id>), mở Console rồi chạy
     const bot = await import('/tools/autoplay.js');
     bot.start({ minutes: 200 });      // chạy nền theo từng đợt, không treo trình duyệt
     bot.report();                     // xem kết quả (thời gian từng giai đoạn, từng bước plan)
   Bot chơi như người thật: đi bộ theo đường tìm được với tốc độ của người chơi, bê hàng, nạp máy,
   đứng máy, lau dọn, dọn bàn, đứng tính tiền, nhặt tiền, mua ô theo plan và nâng cấp ở phòng ban.
   Không dùng sự kiện, vật phẩm bổ trợ hay quà hằng ngày → thời gian đo được hơi dài hơn người chơi giỏi.
   ⚠️ Bot chơi trên save thật của theme: chạy bot.reset() trước để bắt đầu ván mới.
   ===================================================================== */
import { store, tick } from '../src/engine/game.js';
import { P } from '../src/engine/player.js';
import { save, SAVE_KEY } from '../src/engine/save.js';
import { isStaged, planSteps, playerSpeed, stepDone, STORES, UPG } from '../src/engine/data.js';
import { closeMsg, closePanel, emit, refreshLooks, upgCost, upgMax } from '../src/engine/systems.js';
import { Ev } from '../src/engine/events.js';
import { setResetting } from '../src/engine/systems.js';
import { releaseItem } from '../src/engine/stack.js';

const B = { t: 0, task: null, path: [], pi: 0, log: [], steps: [], stages: [], running: false, lastStage: -1, lastStepT: 0, idle: 0 };
const DT = 1 / 20;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/* ---------- di chuyển ---------- */
function goTo(x, z) { B.goal = { x, z }; B.path = store.nav.find(P.pos.x, P.pos.z, x, z); B.pi = 0; B.path.push({ x, z }); B.lastD = undefined; B.stuck = 0; }
function walk(dt) {
  const p = B.path[B.pi]; if (!p) return true;
  const spd = playerSpeed(store.st.upg.speed), dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz), step = spd * dt;
  // tới nơi, hoặc bị va chạm / tường giữ lại không tiến thêm được (điểm đường đi sát tường) -> sang điểm kế
  if (d <= Math.max(step, .2) || (B.lastD !== undefined && B.lastD - d < step * .2 && (B.stuck = (B.stuck || 0) + dt) > .35)) { B.stuck = 0; B.lastD = undefined; B.pi++; return B.pi >= B.path.length; }
  if (B.lastD === undefined || B.lastD - d >= step * .2) B.stuck = 0;
  B.lastD = d; P.pos.x += dx / d * step; P.pos.z += dz / d * step; return false;
}
// đứng trong một ô (zone) tới khi done() hoặc hết giờ
const at = (zone, done, max = 8, name = '') => ({ name, zone, done, max, t: 0, arrived: false });

/* ---------- nâng cấp ở phòng ban (giống bấm nút trong bảng) ---------- */
function buyUpg(k) {
  const st = store.st, u = UPG[k], cost = upgCost(k);
  if (st.upg[k] >= u.max || st.upg[k] >= upgMax(k) || save.cash < cost) return false;
  save.cash -= cost; st.upg[k]++;
  if (k === 'hire') store.addStaff(true);
  if (k === 'mgr') store.addCollector(true);
  emit('upgrade', { key: k }); store.refreshZones(); refreshLooks(false);
  return true;
}
const PAD_ORDER = { padHR: ['hire', 'mgr', 'scap', 'sspeed'], padP: ['cap', 'speed', 'profit'] };
function padWish() {   // nâng cấp phòng ban nên mua (rẻ hơn bước plan kế tiếp)
  const next = nextPlanCost();
  let best = null;
  for (const pk in PAD_ORDER) {
    const pad = store.ents[pk]; if (!pad) continue;
    for (const k of PAD_ORDER[pk]) {
      const u = UPG[k], l = store.st.upg[k]; if (l >= u.max || l >= upgMax(k)) continue;
      const c = upgCost(k), w = k === 'hire' || k === 'cap' ? .5 : k === 'mgr' ? .9 : 1;   // ưu tiên thuê người & sức chứa
      if (c * w < next * .6 && (!best || c * w < best.c)) best = { pk, k, c: c * w, cost: c };
    }
  }
  return best;
}
function nextPlanCost() { let m = Infinity; for (const k in store.uz) m = Math.min(m, store.uz[k].remain); return m; }

/* ---------- chọn việc ---------- */
function pickTask() {
  const S = store, carry = P.stack.n + P.stack.incoming;
  for (const e of S.entList) if (e.catalog && !e.skuId && e.bestSku) { const s = e.bestSku(); if (s) e.choose(s.id); }
  // 0. sự kiện sửa máy
  if (Ev.cur && Ev.cur.def.k === 'fix' && Ev.cur.m) return at(Ev.cur.m.zone, () => !Ev.cur || Ev.cur.def.k !== 'fix', 6, 'fix');
  // 1. đang cầm đồ -> đem đi giao / bỏ thùng rác
  if (carry > 0) {
    const t = P.stack.curType();
    if (t === 'trash') { const can = S.nearestTrash(P.pos.x, P.pos.z); if (can) return at(can.zone, () => P.stack.n === 0, 4, 'dump'); }
    const sk = S.bestSink(t);
    if (sk) return at(sk.zone, () => P.stack.n === 0 || sk.stack.free() <= 0, 4, 'deliver ' + t);
    while (P.stack.n) releaseItem(P.stack.pop());   // không ai nhận: bỏ
    return null;
  }
  // 2. mua ô theo plan (rẻ nhất trong các ô đang hiện, đủ tiền)
  let buy = null; for (const k in S.uz) { const z = S.uz[k]; if (k.startsWith('boost')) continue; if (z.remain <= save.cash && (!buy || z.remain < buy.remain)) buy = z; }
  if (buy) return at(buy, () => !Object.values(S.uz).includes(buy), 10, 'buy ' + buy.key);
  // 3. nâng cấp phòng ban
  const pw = padWish(); if (pw && save.cash >= pw.cost) { const pad = S.ents[pw.pk]; return { name: 'upg ' + pw.k, zone: pad.zone, t: 0, max: 3, arrived: false, done: () => true, onArrive: () => buyUpg(pw.k) }; }
  // 4. máy hết mẻ / cần người đứng
  let best = null, bd = 1e9;
  for (const e of S.entList) {
    if (!e.attend || e.isSpot) continue;
    let need = false, zone = null, done = null;
    if (e.workZone && e.hasWork() && !e.op) { need = true; zone = e.workZone; done = () => !e.hasWork(); }
    else if (!e.workZone && e.batch <= 0 && e.out && e.out.n + e.out.incoming < e.out.cap && !e.manned()) { need = true; zone = e.zone; done = () => e.batch > 0; }
    if (need) { const dd = d2(zone, P.pos); if (dd < bd) { bd = dd; best = at(zone, done, 10, 'operate ' + e.def.id); } }
  }
  if (best) return best;
  // 5. tính tiền ở quầy chưa có thu ngân mà khách đang chờ
  for (const c of S.consumers) if (!c.cashier && c.queue[0] && c.queue[0].ready()) return at(c.cashZone, () => !c.queue[0] || (c.queue.length === 0), 12, 'cash ' + c.def.id);
  // 6. lau bục bẩn / dọn bàn
  for (const e of S.entList) if (e.isSpot && e.dirty() && !e.op) return at(e.workZone, () => e.dirt <= 0, 6, 'wipe ' + e.def.id);
  for (const tb of S.tables) if (tb.trash.n > 0 && !tb.reserved) return at(tb.zone, () => tb.trash.n === 0 || P.stack.free() <= 0, 3, 'clean table');
  // 7. nhặt tiền khi đáng
  let pile = null; for (const p of S.piles) if (p.total > 0 && (!pile || p.total > pile.total)) pile = p;
  if (pile && (pile.total >= Math.min(nextPlanCost() - save.cash, 40 * S.mult) || pile.stack.n > 20)) return at(pile.zone, () => pile.stack.n === 0, 6, 'collect');
  // 8. bê hàng: chỗ nhận đang thiếu nhất có nguồn
  let job = null, bs = -1;
  for (const sk of S.sinks) {
    const st = sk.stack, need = st.cap - st.n - st.incoming - st.res; if (need <= 0 || !sk.zone) continue;
    let src = null, av = 0; for (const so of S.sources) { if (so.type !== sk.type || !so.zone || so.zone.kind !== 'pick' || so.zone.active === false) continue; const a = so.stack.n - so.stack.res; if (a > av) { av = a; src = so; } }
    if (!src) continue;
    let score = 1 - (st.n + st.incoming) / st.cap; if (st.n === 0) score += .5; score -= Math.sqrt(d2(src.zone, P.pos)) * .01;
    if (score > bs) { bs = score; job = src; }
  }
  if (job) return at(job.zone, () => P.stack.free() <= 0 || job.stack.n === 0, 3, 'pick ' + job.type);
  if (pile) return at(pile.zone, () => pile.stack.n === 0, 6, 'collect');
  return null;
}

/* ---------- vòng lặp ---------- */
function frame() {
  const S = store;
  closeMsg(); closePanel();
  if (!B.task || B.task.t > B.task.max) { B.task = pickTask(); if (B.task) goTo(B.task.zone.x, B.task.zone.z); }
  const T = B.task;
  if (T) {
    if (!T.arrived) { if (walk(DT)) { T.arrived = true; if (T.onArrive) T.onArrive(); } }
    else { T.t += DT; P.pos.x = T.zone.x; P.pos.z = T.zone.z; if (T.done()) B.task = null; }
  } else B.idle += DT;
  P.vel.set(0, 0, 0);
  tick(DT); B.t += DT;
  // ghi nhận tiến độ
  if (isStaged(S.def)) {
    const steps = planSteps(S.def);
    for (const x of steps) if (stepDone(x, S.st) && !B.steps.some(s => s.key === x.key && s.n === x.n)) {
      const wait = B.t - B.lastStepT;
      if (wait > 200) {
        B.notes = B.notes || [];
        B.notes.push({
          t: Math.round(B.t), key: x.key, cash: Math.round(save.cash), rep: S.st.rep, star: S.star(),
          bays: S.entList.filter(e => e.isSpot && e.type).map(e => e.def.id + ':' + e.type + ' L' + e.level + ' x' + e.stack.n + ' ' + Object.keys(e.recipe).map(t => t + e.mats[t].n + '/' + e.recipe[t]).join('+')).join(' | '),
        });
      }
      B.steps.push({ key: x.key, n: x.n, seg: x.seg, t: B.t, wait }); B.lastStepT = B.t;
    }
    if (S.stage() !== B.lastStage) { B.stages.push({ stage: S.stage(), t: B.t, star: S.star(), staff: S.st.upg.hire }); B.lastStage = S.stage(); }
  }
}
// chạy một mạch (không setTimeout) tới khi hết giờ thực hoặc xong game — dùng khi tab bị làm chậm setTimeout
export function runFor(ms = 8000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    frame();
    if (store.st.done) { B.running = false; B.finished = true; break; }
  }
  return report();
}
export function start({ minutes = 200, chunk = 2400 } = {}) {
  if (B.running) return 'đang chạy';
  B.running = true; B.end = B.t + minutes * 60; B.lastStage = -1;
  const run = () => {
    if (!B.running) return;
    for (let i = 0; i < chunk; i++) { frame(); if (store.st.done || B.t >= B.end) { B.running = false; B.finished = store.st.done; break; } }
    if (B.running) setTimeout(run, 0);
  };
  run(); return 'bắt đầu';
}
export function stop() { B.running = false; }
export function reset() { setResetting(true); localStorage.removeItem(SAVE_KEY); location.reload(); }
const mm = s => (s / 60).toFixed(1) + 'p';
export function report() {
  const S = store, st = S.st;
  const stages = B.stages.map((s, i) => `GĐ${s.stage} bắt đầu ${mm(s.t)} (★${s.star}, ${s.staff} NV)` + (B.stages[i + 1] ? ` – dài ${mm(B.stages[i + 1].t - s.t)}` : ''));
  const waits = B.steps.map(s => s.wait), avg = waits.reduce((a, b) => a + b, 0) / Math.max(1, waits.length);
  const slow = [...B.steps].sort((a, b) => b.wait - a.wait).slice(0, 8).map(s => `${s.key}${s.n ? '#' + s.n : ''} chờ ${mm(s.wait)} (GĐ${s.seg})`);
  return {
    time: mm(B.t), running: B.running, finished: !!st.done, stage: S.stage(), star: S.star(), cash: Math.round(save.cash), sold: st.sold,
    upg: { ...st.upg }, stages, steps: B.steps.length + '/' + (isStaged(S.def) ? planSteps(S.def).length : 0), avgWait: mm(avg), slowest: slow,
  };
}
export const state = B;
window.__bot = { start, stop, report, reset, runFor, state: B };
