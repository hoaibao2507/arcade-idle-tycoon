import { $, fmt, RNG, Sfx } from './core.js';
import { BAL, entIcon, entName, isStaged, repMul, starOf, stepDone, storeMult, STORES } from './data.js';
import { EVENTS } from './events.js';
import { store } from './game.js';
import { P } from './player.js';
import { goalParts, save, storeState, writeSave } from './save.js';
import { confetti } from './stack.js';
import { floatText } from './labels.js';
import { bumpCash, closeMsg, showModal, showMsg, stageInfo, toast } from './systems.js';
/* =====================================================================
   META: DANH TIẾNG ⭐ · THỬ THÁCH HẰNG NGÀY · NHIỆM VỤ VÔ TẬN
   ---------------------------------------------------------------------
   Mục tiêu dài hạn cho mỗi cửa hàng, để không chỉ lặp lại "mua ô kế tiếp":
   - Danh tiếng (★1..★5): tăng khi phục vụ nhanh, xong sự kiện, xong nhiệm vụ.
     Mỗi sao: +giá bán, khách đến nhanh hơn, mở máy/món mới (entity có `star`),
     mở sự kiện mới (EVENTS[].star). Chi nhánh mới cần `starReq` sao.
   - Thử thách hằng ngày: 3 mục tiêu đổi mỗi ngày + rương thưởng khi xong cả 3.
   - Nhiệm vụ vô tận: khi hết danh sách nhiệm vụ, engine tự sinh mục tiêu mới.
   ===================================================================== */
export const MAX_STAR = () => BAL.rep.stars.length;
// sao "đích" của chi nhánh: starReq, hoặc sao cao nhất mà máy móc cần; không khai báo thì tối đa
export const goalStar = si => { const d = STORES[si]; return Math.min(MAX_STAR(), Math.max(d.starReq || 0, ...d.ents.map(e => e.star || 0), ...(d.stages || []).map(g => g.star || 0)) || MAX_STAR()); };
export const starXP = s => s <= 0 ? 0 : BAL.rep.stars[Math.min(s, MAX_STAR()) - 1];

/* ---------- Danh tiếng ---------- */
export function addRep(n) {
  if (!store || n <= 0 || store.retired()) return false;   // chi nhánh đã về đích: danh tiếng không còn là mục tiêu
  addRepTo(n); return true;
}
function addRepTo(n) {
  const st = store.st, before = starOf(st.rep); st.rep += n; const after = starOf(st.rep);
  repBumpT = .25;
  if (after > before) starUp(after);
}
// những thứ mở khóa khi đạt sao s ở cửa hàng si
export function starPerks(si, s) {
  const d = STORES[si], out = [];
  for (const e of d.ents) if (e.star === s) out.push(`${entIcon(e)} Mở khóa <b>${entName(e)}</b>`);
  for (const ev of EVENTS) if (ev.star === s) out.push(`${ev.icon} Sự kiện mới: <b>${ev.name}</b>`);
  for (const g of (d.stages || [])) if (g.star === s) out.push(`${g.icon || '🏗️'} Đủ điều kiện nâng cấp thành <b>${g.name}</b>`);
  if (d.starReq === s) out.push(isStaged(d) ? '🏆 Đủ điều kiện hoàn thành' : si === STORES.length - 1 ? '🏆 Đủ điều kiện hoàn thành chuỗi' : '🔑 Đủ điều kiện mở chi nhánh mới');
  out.push(`💰 Giá bán x${repMul(s).toFixed(2)} · khách tới nhanh hơn`);
  return out;
}
function starUp(s) {
  const S = store, reward = Math.round(BAL.rep.reward * s * S.mult);
  save.cash += reward; bumpCash(); Sfx.play('quest'); confetti(P.pos.x, 2.2, P.pos.z, 50);
  floatText(`★${s}`, P.pos.clone().setY(3), 'y');
  S.refreshZones(); writeSave();
  showMsg('⭐', `Cửa hàng đạt ${'★'.repeat(s)}`, `Danh tiếng tăng! Thưởng <b>$${fmt(reward)}</b>.<br><br>${starPerks(S.si, s).join('<br>')}`,
    [{ t: 'Tuyệt vời!', c: 'btn', f: closeMsg }]);
}
let repBumpT = 0, repKey = '';
export function updateRepHUD(dt) {
  repBumpT -= dt; const el = $('rep'); el.classList.toggle('bump', repBumpT > 0);
  const xp = store.st.rep, mx = goalStar(store.si), s = Math.min(mx, starOf(xp));
  const key = store.si + ':' + xp; if (key === repKey) return; repKey = key;
  let stars = ''; for (let i = 1; i <= mx; i++) stars += `<i class="${i <= s ? 'on' : ''}">★</i>`;
  $('rstars').innerHTML = stars;
  if (s >= mx) { $("rbar").style.width = "100%"; $("rnum").textContent = "✓ Đủ"; }
  else { const a = starXP(s), b = starXP(s + 1); $('rbar').style.width = ((xp - a) / (b - a) * 100) + '%'; $('rnum').textContent = `${Math.floor(xp)}/${b}`; }
}
export function openStarInfo() {
  const S = store, mx = goalStar(S.si), s = Math.min(mx, S.star());
  let html = '';
  for (let i = 1; i <= mx; i++) {
    const cls = i <= s ? 'done' : i === s + 1 ? 'next' : '';
    html += `<div class="sr ${cls}"><div class="sh"><span class="ss">${'★'.repeat(i)}<s>${'★'.repeat(mx - i)}</s></span><span>${i <= s ? '✓ Đã đạt' : starXP(i) + ' XP'}</span></div><div class="sp">${starPerks(S.si, i).join('<br>')}</div></div>`;
  }
  $('starList').innerHTML = html;
  $('starHow').innerHTML = `Khách 😍 (phục vụ nhanh) <b>+${BAL.rep.happy}</b> · 🙂 <b>+${BAL.rep.ok}</b> · Nhiệm vụ <b>+${BAL.rep.quest}</b> · Sự kiện <b>+15~40</b> · Thử thách ngày <b>+25</b>`;
  showModal('mStar');
}
$('rep').addEventListener('click', openStarInfo);

/* ---------- Mục tiêu chi nhánh (vạch đích) – bấm thanh tiến độ cửa hàng trên HUD ---------- */
export function goalList(si) {
  const p = goalParts(si), d = STORES[si], st = storeState(si), last = si === STORES.length - 1, req = d.starReq || 0;
  const L = [
    { icon: '🏗️', text: 'Xây đủ máy móc, quầy, bàn ghế', v: p.build },
    { icon: '⬆️', text: 'Nâng cấp tối đa máy & quầy', v: p.level },
    { icon: '💁', text: 'Thu ngân cho mọi quầy', v: p.cashier },
    { icon: '🧑‍🍳', text: 'Nhân viên tự tiếp hàng, dọn bàn', v: p.staff },
    { icon: '🕴️', text: 'Quản lý tự gom tiền', v: p.mgr },
  ];
  if (req) L.push({ icon: '⭐', text: `Danh tiếng ★${req}`, v: [Math.min(req, starOf(st.rep)), req] });
  L.push({ icon: last ? '🏆' : '🔑', text: last ? 'Hoàn thành chuỗi cửa hàng' : `Mở chi nhánh: ${STORES[si + 1].name}`, v: [st.done ? 1 : 0, 1] });
  return L.filter(g => g.v[1] > 0);
}
// danh sách bước của giai đoạn hiện tại (cửa hàng theo giai đoạn)
function stageGoals(S) {
  const g = stageInfo(S), d = S.def, E = id => d.ents.find(e => e.id === id), st = S.st, L = [];
  for (const x of g.steps) {
    const e = E(x.id), ok = stepDone(x, st) ? 1 : 0;
    if (x.kind === 'ent') L.push({ icon: entIcon(e), text: 'Mở ' + entName(e), v: [ok, 1] });
    else if (x.kind === 'lv') L.push({ icon: '⬆️', text: `${entName(e)} lên Lv${x.n + 1}`, v: [ok, 1] });
    else if (x.kind === 'cash') L.push({ icon: '💁', text: 'Thu ngân cho ' + entName(e), v: [ok, 1] });
    else if (x.kind === 'stage') { const sg = d.stages[x.n]; L.push({ icon: sg.icon || '🏗️', text: `Nâng cấp thành <b>${sg.name}</b>` + (sg.star ? ` (cần ★${sg.star})` : ''), v: [ok, 1] }); }
    else {
      const p = goalParts(S.si), req = d.starReq || 0;
      L.push({ icon: '🧑‍🍳', text: 'Nhân viên tự tiếp hàng, dọn bàn', v: p.staff }, { icon: '🕴️', text: 'Quản lý tự gom tiền', v: p.mgr });
      if (req) L.push({ icon: '⭐', text: `Danh tiếng ★${req}`, v: [Math.min(req, starOf(st.rep)), req] });
      L.push({ icon: '🏆', text: 'Hoàn thành', v: [ok, 1] });
    }
  }
  return L;
}
export function openGoals() {
  const S = store, done = S.st.done;
  if (isStaged(S.def)) {
    const g = stageInfo(S);
    $('goalTitle').textContent = `${g.icon} ${g.name} · Giai đoạn ${g.s + 1}/${g.n}`;
    $('goalSub').innerHTML = done ? '✅ Cửa hàng đã hoàn thành và tự vận hành hoàn toàn!' : 'Làm lần lượt các bước bên dưới – ô mua trên sàn chỉ hiện cho bước kế tiếp.';
    $('goalList').innerHTML = stageGoals(S).map(x => { const ok = x.v[0] >= x.v[1]; return `<div class="ur ${ok ? 'ok' : ''}"><div class="ui">${ok ? '✅' : x.icon}</div><div class="um"><div class="un">${x.text}</div><div class="qp"><div class="pb"><i style="width:${x.v[0] / x.v[1] * 100}%"></i></div><span class="qn">${x.v[0]}/${x.v[1]}</span></div></div></div>`; }).join('');
    showModal('mGoal'); return;
  }
  $('goalTitle').textContent = `${S.def.icon} ${S.def.name}`;
  $('goalSub').innerHTML = done ? '✅ Chi nhánh đã về đích và <b>tự vận hành hoàn toàn</b> – tiền vẫn tự chảy về (cả khi offline). Không cần làm gì thêm ở đây!'
    : 'Hoàn thành mọi mục bên dưới để chi nhánh <b>tự chạy hoàn toàn</b> và mở chi nhánh tiếp theo.';
  $('goalList').innerHTML = goalList(S.si).map(g => {
    const ok = g.v[0] >= g.v[1];
    return `<div class="ur ${ok ? 'ok' : ''}"><div class="ui">${ok ? '✅' : g.icon}</div><div class="um"><div class="un">${g.text}</div><div class="qp"><div class="pb"><i style="width:${g.v[0] / g.v[1] * 100}%"></i></div><span class="qn">${g.v[0]}/${g.v[1]}</span></div></div></div>`;
  }).join('');
  showModal('mGoal');
}
$('sbar').addEventListener('click', openGoals);

/* ---------- Thử thách hằng ngày ---------- */
const DAILY_POOL = [
  { type: 'sell', n: 150, icon: '🛒', text: n => `Bán ${n} món` },
  { type: 'happy', n: 40, icon: '😍', text: n => `Phục vụ ${n} khách hài lòng` },
  { type: 'event', n: 3, icon: '🎉', text: n => `Hoàn thành ${n} sự kiện` },
  { type: 'earn', n: 2500, money: true, icon: '💵', text: n => `Kiếm $${fmt(n)} doanh thu` },
  { type: 'boost', n: 2, icon: '✨', text: n => `Kích hoạt ${n} vật phẩm bổ trợ` },
  { type: 'upgrade', n: 5, icon: '⬆️', text: n => `Mua ${n} nâng cấp (máy hoặc bản thân)` },
  { type: 'unlock', n: 3, icon: '🔓', text: n => `Mở khóa ${n} thứ mới` },
];
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const bestMult = () => storeMult(Math.max(...save.unlockedStores));
export function ensureDaily() {
  const day = todayKey(); if (save.daily && save.daily.day === day) return save.daily;
  // mọi chi nhánh đã về đích thì bỏ các thử thách cần thao tác (sự kiện, mở khóa, nâng cấp, vật phẩm)
  const allDone = save.unlockedStores.every(i => storeState(i).done);
  const r = RNG(day.split('-').reduce((a, x) => a * 37 + +x, 7)), pool = DAILY_POOL.filter(t => !allDone || ['sell', 'happy', 'earn'].includes(t.type)), list = [];
  for (let i = 0; i < 3; i++) {
    const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const n = t.money ? Math.round(t.n * bestMult()) : t.n;
    list.push({ type: t.type, n, p: 0, claimed: false, icon: t.icon, text: t.text(n), r: Math.round(150 * bestMult() * (1 + i * .3)) });
  }
  save.daily = { day, list, chest: false }; return save.daily;
}
export function trackDaily(type, n = 1) {
  if (type === 'level') type = 'upgrade';
  const d = ensureDaily(); let ch = false;
  for (const it of d.list) if (it.type === type && it.p < it.n) { it.p = Math.min(it.n, it.p + n); ch = true; if (it.p >= it.n) toast(`📅 Thử thách xong: ${it.text}! Mở 📅 để nhận thưởng`); }
  if (ch) dailyBadge();
}
export function dailyBadge() {
  const d = ensureDaily(), can = d.list.some(it => it.p >= it.n && !it.claimed) || (!d.chest && d.list.every(it => it.claimed));
  $('bDaily').classList.toggle('alert', can);
}
export function renderDaily() {
  const d = ensureDaily(), allDone = d.list.every(it => it.claimed);
  let html = d.list.map((it, i) => {
    const done = it.p >= it.n, pv = it.type === 'earn' ? `$${fmt(it.p)}/${fmt(it.n)}` : `${it.p}/${it.n}`;
    return `<div class="ur"><div class="ui">${it.icon}</div><div class="um"><div class="un">${it.text}</div><div class="qp"><div class="pb"><i style="width:${it.p / it.n * 100}%"></i></div><span class="qn">${pv}</span></div></div>`
      + `<button class="buy ${it.claimed ? 'mx' : done ? '' : 'no'}" data-i="${i}">${it.claimed ? '✓' : `<span class="coin s">$</span>${fmt(it.r)}`}</button></div>`;
  }).join('');
  const chestR = Math.round(400 * bestMult());
  html += `<div class="ur chest"><div class="ui">🎁</div><div class="um"><div class="un">Rương thưởng ngày</div><div class="ud">Nhận cả 3 thử thách để mở · +50⭐ cho cửa hàng hiện tại</div></div><button class="buy ${d.chest ? 'mx' : allDone ? '' : 'no'}" data-i="chest">${d.chest ? '✓' : `<span class="coin s">$</span>${fmt(chestR)}`}</button></div>`;
  $('dailyList').innerHTML = html;
}
$('dailyList').addEventListener('click', e => {
  const b = e.target.closest('.buy'); if (!b) return; const d = ensureDaily();
  if (b.dataset.i === 'chest') {
    if (d.chest || !d.list.every(it => it.claimed)) { Sfx.play('err'); return; }
    const r = Math.round(400 * bestMult()); d.chest = true; save.cash += r; bumpCash(); addRep(50);
    Sfx.play('unlock'); confetti(P.pos.x, 2, P.pos.z, 60); toast(`🎁 Rương thưởng: +$${fmt(r)} và +50⭐`);
  } else {
    const it = d.list[+b.dataset.i]; if (!it || it.claimed) return;
    if (it.p < it.n) { Sfx.play('err'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    it.claimed = true; save.cash += it.r; bumpCash(); addRep(25); Sfx.play('quest'); confetti(P.pos.x, 2, P.pos.z, 30);
  }
  renderDaily(); dailyBadge(); writeSave();
});
$('bDaily').onclick = () => { renderDaily(); showModal('mDaily'); };
