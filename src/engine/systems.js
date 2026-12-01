import { THREE } from './three.js';
import { $, canvas, clamp, fmt, mesh, PI, pick, PLANE, rand, scene, Sfx, T, time, V } from './core.js';
import { BAL, isStaged, ITEM, PAD_UPG, planSteps, playerLook, QUESTS, staffLook, starOf, STATIONS, stepDone, STORES, STR, THEME, UPG } from './data.js';
import { dress } from './characters.js';
import { Consumer } from './entities.js';
import { store, tick, travel } from './game.js';
import { floatText } from './labels.js';
import { buildFlame, buildGem, buildGlove, buildSkateboard } from './models.js';
import { P } from './player.js';
import { incomePerMin, save, SAVE_KEY, storeProgress, writeSave } from './save.js';
import { FloorTile, PAY_DELAY, fmtPrice } from './zones.js';
import { confetti, popIn, ringBurst } from './stack.js';
import { addRep, trackDaily, updateRepHUD } from './meta.js';
import { eventNotify, eventTarget } from './events.js';
/* =====================================================================
   INPUT
   ===================================================================== */
export const keys = {}; export const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
export const joyEl = $('joy'), knob = $('knob');
addEventListener('keydown', e => { keys[e.code] = true; Sfx.init(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.id = null; joyEl.style.display = 'none'; });
canvas.addEventListener('pointerdown', e => {
  Sfx.init(); if (joy.id !== null) return; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
  joyEl.style.display = 'block'; joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; knob.style.transform = 'translate(0,0)';
});
addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const R = 58, l = Math.hypot(dx, dy);
  if (l > R) { dx = dx / l * R; dy = dy / l * R; } joy.x = dx / R; joy.y = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
});
export const endJoy = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; };
addEventListener('pointerup', endJoy); addEventListener('pointercancel', endJoy);
export const _iv = { x: 0, z: 0 };
export function inputVec() {
  if (window.__ai) return window.__ai; // debug/test hook
  let kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), kz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (kx || kz) { const l = Math.hypot(kx, kz); _iv.x = kx / l; _iv.z = kz / l; return _iv; }
  if (joy.id !== null) { const l = Math.hypot(joy.x, joy.y); if (l > .12) { const m = Math.min(1, (l - .12) / .7); _iv.x = joy.x / l * m; _iv.z = joy.y / l * m; return _iv; } }
  _iv.x = _iv.z = 0; return _iv;
}
export const inputActive = () => { const v = inputVec(); return v.x !== 0 || v.z !== 0; };

/* =====================================================================
   QUESTS / EVENTS
   ===================================================================== */
export let lastQuestKey = '';
export let panelPad = null, padDismissed = null;
export function clearPadDismissed() { padDismissed = null; }
export function resetQuestUI() { lastQuestKey = ''; questHold = 0; }
export function setResetting(v) { resetting = v; }
// chi nhánh đã hoàn thành (st.done) thì không còn nhiệm vụ: nó tự vận hành, người chơi đi tiếp
export const curQuest = () => store.retired() ? null : QUESTS[store.si][store.st.q] || (isStaged(store.def) && store.st.done ? titleQuest() : null);
/* ---------- DANH HIỆU VÔ TẬN (cửa hàng theo giai đoạn đã hoàn thành) ----------
   Mục tiêu lớn dần mãi; xong mỗi mục: +1 danh hiệu = +BAL.titleStep thu nhập vĩnh viễn. */
const TITLES = ['Quán quen của phố', 'Điểm hẹn thành phố', 'Nhà hàng được yêu thích', 'Ngôi sao ẩm thực', 'Biểu tượng ẩm thực', 'Huyền thoại'];
export const titleName = n => n <= 0 ? '' : n <= TITLES.length ? TITLES[n - 1] : `${TITLES[TITLES.length - 1]} ${n - TITLES.length + 1}`;
let _tq = null;
function titleQuest() {
  const n = store.st.title || 0, k = Math.pow(1.6, n);
  if (_tq && _tq.n0 === n && _tq.si === store.si) return _tq;
  const kinds = [
    { type: 'sell', n: Math.round(400 * k / 50) * 50, icon: '🛒', text: v => `Bán ${fmt(v)} món` },
    { type: 'happy', n: Math.round(120 * k / 10) * 10, icon: '😍', text: v => `Phục vụ ${fmt(v)} khách hài lòng` },
    { type: 'collect', n: Math.round(25000 * store.mult * k / 1000) * 1000, icon: '💵', text: v => `Thu $${fmt(v)} tiền khách trả` },
    { type: 'order', n: Math.max(2, Math.round(3 * Math.pow(1.4, n))), icon: '📋', text: v => `Hoàn thành ${v} ${(STATIONS.orderboard && STATIONS.orderboard.orderWord || 'đơn đặt tiệc').toLowerCase()}`, need: () => store.entList.some(e => e.isOrderBoard) },
    { type: 'event', n: Math.max(2, Math.round(2 * Math.pow(1.3, n))), icon: '🎉', text: v => `Hoàn thành ${v} sự kiện` },
  ].filter(q => !q.need || q.need());
  const q = kinds[n % kinds.length];
  _tq = { n0: n, si: store.si, type: q.type, n: q.n, icon: '🏅', text: `Danh hiệu "${titleName(n + 1)}": ${q.text(q.n)}`, r: Math.round(300 * k), title: true };
  return _tq;
}
// "bus" sự kiện trong game: nhiệm vụ, thử thách hằng ngày, sự kiện ngẫu nhiên đều nghe ở đây
export function emit(type, data = {}) {
  if (type === 'earn') save.earned = (save.earned || 0) + (data.n || 0);
  trackDaily(type, type === 'earn' || type === 'sell' ? (data.n || 1) : 1); eventNotify(type, data);
  if (THEME.onEmit) { const msg = THEME.onEmit(type, data, store); if (msg) toast(msg); }
  const q = curQuest(); if (!q || q.type !== type) return;
  if (type === 'deliver' && q.item && data.item !== q.item) return;
  if (['deliver', 'collect', 'sell', 'clean', 'event', 'happy', 'order'].includes(type)) store.st.qp += data.n || 1;
}
export function questProgress(q) {
  const st = store.st;
  switch (q.type) {
    case 'unlock': return [(q.id.startsWith('cash:') ? st.cashiers[q.id.slice(5)] : store.isUnlocked(q.id)) ? 1 : 0, 1];
    case 'upgrade': return [st.upg[q.key] - UPG[q.key].start, q.n - UPG[q.key].start];
    case 'level': return [Math.min(q.n, store.ents[q.id] ? store.ents[q.id].level : 0), q.n];
    case 'complete': return [Math.floor(store.progress() * 100), 100];
    case 'expand': return [st.done ? 1 : 0, 1];
    case 'star': return [Math.min(q.n, starOf(st.rep)), q.n];
    case 'stage': return [Math.min(q.n, st.stage || 0), q.n];
    case 'pick': return [(st.picks && st.picks[q.id]) ? 1 : 0, 1];
    case 'order': return [Math.min(st.qp, q.n), q.n];
    default: return [Math.min(st.qp, q.n), q.n];
  }
}
export let questHold = 0;
$('quest').addEventListener('click', () => { if (store && store.retired()) $('bMap').click(); });
export function updateQuest(dt = 0) {
  if (questHold > 0) { questHold -= dt; return; }
  const q = curQuest(), el = $('quest');
  if (!q) {
    if (!store.st.done) { el.classList.add('hide'); return; }
    // thẻ "đã về đích": chi nhánh tự chạy, chỉ còn việc đi tới chi nhánh tiếp theo
    const key = 'done:' + store.si;
    if (key !== lastQuestKey) {
      lastQuestKey = key; const last = store.si === STORES.length - 1, next = STORES[store.si + 1];
      $('qicon').textContent = last ? '🏆' : '🏁'; $('qtext').textContent = last ? STR('winTitle') : 'Chi nhánh đã tự vận hành 100%!';
      $('qnum').textContent = last ? 'Mọi chi nhánh đều tự chạy' : next && save.unlockedStores.includes(store.si + 1) ? `🗺️ Tới ${next.icon} ${next.name}` : '🗺️ Mở bản đồ để đi tiếp';
      $('qbar').style.width = '100%'; el.querySelector('.qr').style.display = 'none'; el.classList.add('done'); el.classList.remove('hide');
    }
    return;
  }
  el.classList.remove('done');
  const key = store.si + ':' + store.st.q + ':' + (q.title ? store.st.title : '');
  if (key !== lastQuestKey) {
    lastQuestKey = key; $('qicon').textContent = q.icon; $('qtext').textContent = q.text;
    $('qrew').textContent = fmt(Math.round(q.r * store.mult)); el.querySelector('.qr').style.display = q.r ? '' : 'none';
    el.classList.remove('hide');
  }
  const [a, b] = questProgress(q); $('qbar').style.width = clamp(a / b, 0, 1) * 100 + '%';
  $('qnum').textContent = q.type === 'collect' ? `$${fmt(a)}/${fmt(b)}` : `${a}/${b}`;
  if (a >= b) {
    const rw = Math.round(q.r * store.mult);
    if (q.title) { store.st.title = (store.st.title || 0) + 1; toast(`🏅 Danh hiệu mới: <b>${titleName(store.st.title)}</b> · thu nhập +${Math.round(BAL.titleStep * 100 * store.st.title)}%`); }
    else store.st.q++;
    store.st.qp = 0;
    if (rw > 0) { save.cash += rw; bumpCash(); floatText(`+$${fmt(rw)}`, P.pos.clone().setY(2.6), 'g'); }
    addRep(BAL.rep.quest);
    Sfx.play('quest'); confetti(P.pos.x, 2, P.pos.z, 26);
    el.classList.add('hide'); lastQuestKey = ''; questHold = .55; writeSave();
  }
}
// guide arrow + target marker
export let guide, marker;
export function initGuide() {
  const sh = new THREE.Shape(); sh.moveTo(0, .5); sh.lineTo(.38, .05); sh.lineTo(.15, .05); sh.lineTo(.15, -.4); sh.lineTo(-.15, -.4); sh.lineTo(-.15, .05); sh.lineTo(-.38, .05); sh.closePath();
  const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .95, depthWrite: false })); a.rotation.x = -PI / 2;
  guide = new THREE.Group(); guide.add(a); guide.renderOrder = 5; scene.add(guide);
  marker = new THREE.Group(); const cone = mesh(new THREE.ConeGeometry(.28, .55, 4), new THREE.MeshBasicMaterial({ color: '#ffd23f' }), false); cone.rotation.x = PI; marker.add(cone); scene.add(marker);
}
export function questTarget(q, out) {
  if (!q) return null; const S = store, t = P.stack.curType();
  switch (q.type) {
    case 'unlock': { const z = S.uz[q.id]; if (z) return out.set(z.x, 0, z.z); const l = S.lockTiles['star:' + q.id]; return l ? out.set(l.mesh.position.x, 0, l.mesh.position.z) : null; }
    case 'level': { const z = S.uz['lv:' + q.id]; return z ? out.set(z.x, 0, z.z) : null; }
    case 'expand': { const z = S.uz.expand || S.uz.finish; return z ? out.set(z.x, 0, z.z) : null; }
    case 'stage': { const z = S.uz.stage; return z ? out.set(z.x, 0, z.z) : null; }
    case 'pick': { const e = S.ents[q.id]; if (e && e.catZone) return out.set(e.catZone.x, 0, e.catZone.z); const z = S.uz[q.id]; return z ? out.set(z.x, 0, z.z) : null; }
    case 'order': { const b = S.entList.find(e => e.isOrderBoard && e.order); if (!b) return null; if (P.stack.n && b.stocks[t] && b.stocks[t].free() > 0) return out.set(b.zone.x, 0, b.zone.z); const miss = Object.keys(b.order.need).find(k => b.stocks[k].n < b.order.need[k]); let so = null; for (const s of S.sources) if (s.type === miss && (!so || s.stack.n > so.stack.n)) so = s; return so ? out.set(so.zone.x, 0, so.zone.z) : out.set(b.zone.x, 0, b.zone.z); }
    case 'deliver': {
      if (t === q.item && P.stack.n > 0) { const sk = S.sinks.find(s => s.type === q.item && s.ent instanceof Consumer) || S.sinks.find(s => s.type === q.item); return sk ? out.set(sk.zone.x, 0, sk.zone.z) : null; }
      let so = null; for (const s of S.sources) if (s.type === q.item && (!so || s.stack.n > so.stack.n)) so = s; return so ? out.set(so.zone.x, 0, so.zone.z) : null;
    }
    case 'collect': { let p = null; for (const pl of S.piles) if (pl.stack.n > 0 && (!p || pl.total > p.total)) p = pl; return p ? out.set(p.zone.x, 0, p.zone.z) : null; }
    case 'clean': {
      if (t === 'trash' && S.trashCan) { const c = S.nearestTrash(P.pos.x, P.pos.z); return out.set(c.zone.x, 0, c.zone.z); }
      const tb = S.tables.find(x => x.trash.n > 0); return tb ? out.set(tb.def.x, 0, tb.def.z) : null;
    }
    case 'upgrade': { const pad = S.ents[['hire', 'sspeed', 'scap', 'mgr'].includes(q.key) ? 'padHR' : 'padP']; return pad && !panelPad ? out.set(pad.def.x, 0, pad.def.z) : null; }
    case 'sell': { const c = S.consumers.find(c => !c.cashier); return c && !c.manned() ? out.set(c.cashZone.x, 0, c.cashZone.z) : null; }
  }
  return null;
}
export const _gt = V();
export function updateGuide(dt) {
  const tg = eventTarget(_gt) || questTarget(curQuest(), _gt);
  if (!tg) { guide.visible = marker.visible = false; return; }
  const dx = tg.x - P.pos.x, dz = tg.z - P.pos.z, d = Math.hypot(dx, dz);
  guide.visible = d > 2.2; marker.visible = true;
  if (guide.visible) { guide.position.set(P.pos.x + dx / d * 1.35, .07, P.pos.z + dz / d * 1.35); guide.rotation.y = Math.atan2(-dx, -dz); guide.children[0].material.opacity = .6 + Math.sin(time * 6) * .3; }
  marker.position.set(tg.x, 2.1 + Math.abs(Math.sin(time * 3.5)) * .35, tg.z); marker.rotation.y += dt * 2;
}

/* =====================================================================
   BOOSTERS
   ===================================================================== */
// Vật phẩm bổ trợ: xuất hiện trên sàn trong thời gian ngắn, phải TRẢ TIỀN (đứng vào để nạp) mới kích hoạt,
// hiệu lực BAL.boost.dur giây rồi hết. Nếu hết giờ mà chưa trả đủ thì hoàn lại số tiền đã nạp.
export const BOOSTS = [
  { k: 'speed', icon: '🛹', name: 'Ván trượt', desc: 'Tốc độ chạy x2', price: 60 },
  { k: 'cap', icon: '🧤', name: 'Găng tay khổng lồ', desc: 'Sức chứa x2', price: 60 },
  { k: 'turbo', icon: '🔥', name: 'Máy siêu tốc', desc: 'Máy móc làm nhanh x2', price: 90 },
  { k: 'profit', icon: '💎', name: 'Giờ vàng', desc: 'Tiền bán hàng x2', price: 110 },
];
// thời lượng lấy từ BAL.boost (theme có thể chỉnh); theme cũng có thể đổi tên/icon/giá qua theme.boosters
export const Boost = { t: 70, cur: null };
export const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
export function spawnBoost() {
  const S = store; let x, z, ok = false;
  for (let i = 0; i < 50 && !ok; i++) {
    x = rand(S.B.x0 + 1.6, S.B.x1 - 1.6); z = rand(-4.5, 5.8); ok = S.nav.okW(x, z) && S.nav.okW(x, z + 1.4) && P.pos.distanceTo(V(x, 0, z)) > 3 && !S.zones.some(zz => Math.abs(zz.x - x) < zz.w / 2 + .9 && Math.abs(zz.z - (z + .7)) < zz.d / 2 + 1.5);
  }
  if (!ok) return;
  const type = pick(BOOSTS), g = new THREE.Group(); g.position.set(x, 0, z);
  const obj = type.k === 'speed' ? buildSkateboard() : type.k === 'cap' ? buildGlove() : type.k === 'turbo' ? buildFlame() : buildGem();
  if (type.k === 'speed') { obj.rotation.x = -.6; obj.scale.setScalar(1.2); }
  const holder = new THREE.Group(); holder.add(obj); holder.position.y = .5; g.add(holder);
  const ring = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: T.ring, color: '#ffd23f', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); ring.rotation.x = -PI / 2; ring.scale.setScalar(2.2); ring.position.y = .05; g.add(ring);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#5ee36a', transparent: true, opacity: .55, depthWrite: false })); fill.rotation.x = -PI / 2; fill.position.y = .06; fill.scale.setScalar(.001); g.add(fill);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, 3, 20, 1, true), beamMat); beam.position.y = 1.5; g.add(beam);
  S.group.add(g); popIn(g);
  const price = Math.round(type.price * store.mult * (1 + store.progress() * 1.5));
  // ô trả tiền nằm ngay trước vật phẩm (vật phẩm lơ lửng phía sau để không che chữ)
  const tile = new FloorTile(S.group, x, z + 1.4, 1.6, { style: 'boost', icon: type.icon, title: type.name });
  Boost.cur = { type, g, holder, ring, fill, life: BAL.boost.life, tile, x, z, price, paid: 0, inT: 0, acc: 0 };
}
export function updateBoosts(dt) {
  for (const k in P.boost) P.boost[k] = Math.max(0, P.boost[k] - dt);
  const b = Boost.cur;
  if (!b) { if (!store.retired()) { Boost.t -= dt; if (Boost.t <= 0) { Boost.t = BAL.boost.every; spawnBoost(); } } }   // chi nhánh đã xong: không làm phiền
  else {
    b.life -= dt; b.holder.rotation.y += dt * 2; b.holder.position.y = .55 + Math.sin(time * 3) * .15; b.ring.material.opacity = .5 + Math.sin(time * 5) * .3;
    const remain = b.price - b.paid;
    b.tile.draw(fmtPrice(remain), b.paid / b.price, b.inT > 0 ? Math.min(1, b.inT / PAY_DELAY) : 0, save.cash >= 1, `${b.type.desc} · ${BAL.boost.dur}s (còn ${Math.ceil(b.life)}s)`);
    if (Math.abs(P.pos.x - b.x) < .85 && Math.abs(P.pos.z - (b.z + 1.4)) < .85) {   // đứng trên ô trả tiền
      b.inT += dt;
      if ((b.inT >= PAY_DELAY && Math.hypot(P.vel.x, P.vel.z) < 1.8) || b.inT >= PAY_DELAY * 2.4) {
        b.acc += dt;
        while (b.acc >= .05) {
          b.acc -= .05; if (save.cash < 1) { b.acc = 0; break; }
          const step = Math.min(Math.max(1, Math.ceil(b.price / 20)), b.price - b.paid, Math.floor(save.cash));
          save.cash -= step; b.paid += step; Sfx.play('tick', .8 + b.paid / b.price);
        }
        b.fill.scale.setScalar(Math.max(.001, b.paid / b.price));
      }
      if (b.paid >= b.price) {
        Sfx.play('boost'); confetti(b.x, 1, b.z, 30); ringBurst(b.x, b.z, '#ffd23f');
        P.boost[b.type.k] = Math.min(BAL.boost.dur * 2, P.boost[b.type.k] + BAL.boost.dur);
        toast(`${b.type.icon} ${b.type.name}: ${b.type.desc} trong ${BAL.boost.dur} giây!`); emit('boost', { k: b.type.k });
        removeBoost(); return;
      }
    } else b.inT = 0;
    if (b.life <= 0) { if (b.paid > 0) { save.cash += b.paid; bumpCash(); toast('↩️ Vật phẩm biến mất, đã hoàn lại $' + fmt(b.paid)); } removeBoost(); }
  }
  let html = '';
  const sp = store.special;   // món đặc biệt đang bán giá cao
  if (sp) html += `<div class="bchip sp" title="Món đặc biệt: giá x${BAL.special.mul}, khách gọi nhiều hơn"><b>⭐${ITEM[sp.type].icon}</b>x${BAL.special.mul} · ${Math.floor(sp.t / 60)}:${String(Math.floor(sp.t % 60)).padStart(2, '0')}</div>`;
  const tr = store.trend; if (tr && tr.room) html += `<div class="bchip sp" title="Phong cách đang hot: giá +30%, khách ưu tiên phòng này"><b>${tr.icon || '🔥'}${tr.name}</b> +30% · ${Math.floor(tr.t / 60)}:${String(Math.floor(tr.t % 60)).padStart(2, '0')}</div>`;
  for (const t of BOOSTS) if (P.boost[t.k] > 0) html += `<div class="bchip" title="${t.desc}"><b>${t.icon}</b>${Math.ceil(P.boost[t.k])}s</div>`;
  const be = $('boosts'); if (be._h !== html) { be.innerHTML = html; be._h = html; }
}
export function removeBoost() { const b = Boost.cur; if (!b) return; store.group.remove(b.g); b.tile.remove(); Boost.cur = null; }

/* =====================================================================
   UI: HUD, PANEL, MODALS
   ===================================================================== */
export let shownCash = -1, cashBumpT = 0;
export function bumpCash() { cashBumpT = .1; }
export function updateHUD(dt) {
  const c = Math.floor(save.cash); if (c !== shownCash) { shownCash = c; $('cashv').textContent = fmt(c); }
  cashBumpT -= dt; $('cash').classList.toggle('bump', cashBumpT > 0);
  if ((time * 4 | 0) !== updateHUD._t) {
    updateHUD._t = time * 4 | 0; const g = stageInfo(), p = g ? g.k : store.progress();
    $('sname').textContent = g ? `${g.icon} ${g.name}` : store.def.icon + ' ' + store.def.name; $('sprog').style.width = (p * 100) + '%'; $('spct').textContent = store.st.done ? '✅' : Math.floor(p * 100) + '%';
    if (panelPad) renderPanel(true);
  }
  updateRepHUD(dt);
}
// giai đoạn hiện tại của cửa hàng theo giai đoạn: tên, biểu tượng, tiến độ các bước của giai đoạn này
export function stageInfo(S = store) {
  const d = S.def; if (!isStaged(d)) return null;
  const s = S.stage(), steps = planSteps(d).filter(x => x.seg === s), sg = d.stages[s];
  const done = steps.filter(x => stepDone(x, S.st)).length;
  return { s, n: d.stages.length, name: sg.name, icon: sg.icon || d.icon, steps, done, k: steps.length ? done / steps.length : 1 };
}
// cấp tối đa của nâng cấp bản thân / nhân sự ở giai đoạn hiện tại (mở dần theo giai đoạn)
export function upgMax(k) {
  const u = UPG[k], d = store.def; if (!isStaged(d)) return u.max;
  return Math.min(u.max, Math.ceil(u.max * (store.stage() + 1) / d.stages.length));
}
// mặc lại cho người chơi & nhân viên theo cấp nâng cấp hiện tại; fx = hiệu ứng khi trang phục đổi
let _lookKey = { p: '', s: '' };
export function refreshLooks(fx) {
  const u = store.st.upg, pl = playerLook(u), sl = staffLook(u), pk = JSON.stringify(pl), sk = JSON.stringify(sl);
  if (pk !== _lookKey.p) {
    const first = !_lookKey.p; _lookKey.p = pk; dress(P.h, pl);
    if (fx && !first) { confetti(P.pos.x, 2.2, P.pos.z, 40); ringBurst(P.pos.x, P.pos.z, '#ffd23f', 2.5); toast('👕 Diện mạo mới cho bạn!'); }
  }
  if (sk !== _lookKey.s) {
    const first = !_lookKey.s; _lookKey.s = sk;
    for (const s of store.staff) { dress(s.h, Object.assign({}, s.look, sl)); if (fx && !first) { confetti(s.h.root.position.x, 2, s.h.root.position.z, 18); } }
    if (fx && !first && store.staff.length) toast('👔 Nhân viên có đồng phục mới!');
  }
}
export function resetLooks() { _lookKey = { p: '', s: '' }; }
export let toastT = null;
export function toast(msg) { const el = $('toast'); el.innerHTML = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); }
// cửa hàng theo giai đoạn: nâng cấp bản thân / nhân sự đắt dần theo giai đoạn (stageCost, padMul) – thu nhập về sau lớn hơn nhiều
export const upgCost = key => { const u = UPG[key], n = store.st.upg[key] - u.start, d = store.def, sm = isStaged(d) ? Math.max(1, (d.stageCost || [])[store.stage()] || 1) * (d.padMul || 1) : 1; return Math.round(u.base * Math.pow(u.g, n) * store.mult * sm); };
export function openPanel(pad) { panelPad = pad; $('pTitle').textContent = pad.kind === 'padP' ? '💪 Nâng cấp bản thân' : '👥 Quản lý nhân sự'; renderPanel(); $('panel').classList.add('on'); }
export function closePanel() { panelPad = null; $('panel').classList.remove('on'); }
export function renderPanel(soft) {
  if (!panelPad) return; const st = store.st, list = PAD_UPG[panelPad.kind];
  const html = list.map(k => {
    const u = UPG[k], l = st.upg[k], mx = l >= u.max, capped = !mx && l >= upgMax(k), cost = mx ? 0 : upgCost(k), can = !mx && !capped && save.cash >= cost;
    let dots = ''; for (let i = u.start; i < u.max; i++) dots += `<i class="${i < l ? 'on' : ''}"></i>`;
    return `<div class="ur"><div class="ui">${u.icon}</div><div class="um"><div class="un">${u.name} <span style="color:#999;font-size:13px">Lv${l}</span></div><div class="ud">${u.desc(l)}${mx ? '' : ' → <b style="color:#1fa04a">' + u.desc(l + 1) + '</b>'}</div><div class="dots">${dots}</div></div><button class="buy ${mx ? 'mx' : capped ? 'mx lock' : can ? '' : 'no'}" data-k="${k}">${mx ? 'TỐI ĐA' : capped ? '🔒 Giai đoạn sau' : `<span class="coin s">$</span>${fmt(cost)}`}</button></div>`;
  }).join('');
  const el = $('pList'); if (el._h === html) return; el._h = html; el.innerHTML = html;
}
$('pList').addEventListener('click', e => {
  const b = e.target.closest('.buy'); if (!b) return; const k = b.dataset.k, u = UPG[k], st = store.st;
  if (st.upg[k] >= u.max) return;
  if (st.upg[k] >= upgMax(k)) { toast('🔒 Nâng cấp cửa hàng lên giai đoạn sau để mở thêm cấp'); return; }
  const cost = upgCost(k);
  if (save.cash < cost) { Sfx.play('err'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
  save.cash -= cost; st.upg[k]++; Sfx.play(k === 'hire' ? 'hire' : 'buy'); confetti(P.pos.x, 2, P.pos.z, 16, .7);
  if (k === 'hire') { store.addStaff(true); toast('🧑‍🍳 Nhân viên mới đã vào làm!'); }
  if (k === 'mgr') { store.addCollector(true); toast('🕴️ Quản lý sẽ tự gom tiền cho bạn!'); }
  emit('upgrade', { key: k }); renderPanel(); store.refreshZones(); refreshLooks(true); writeSave();   // nhân viên/quản lý tính vào mục tiêu chi nhánh
});
$('pClose').addEventListener('click', () => { padDismissed = panelPad; closePanel(); });
export function showModal(id) { $(id).classList.add('on'); }
let catSpot = null;
const paceWord = t => t < .95 ? 'ráp nhanh' : t < 1.35 ? 'ráp vừa' : 'ráp lâu, lời cao';
function recipeBits(recipe) { let s = ''; for (const t in recipe) s += ITEM[t].icon + '×' + recipe[t] + ' '; return s.trim(); }
function renderSpotCatalog() {
  const spot = catSpot; if (!spot) return;
  const rooms = [];
  for (const s of spot.options()) if (spot.shown(s) && !rooms.some(r => r.id === s.room)) rooms.push({ id: s.room, name: s.roomName, icon: s.roomIcon });
  const cur = spot.sku();
  if (!rooms.some(r => r.id === spot._tab)) spot._tab = (cur && cur.room) || (rooms[0] && rooms[0].id);
  $('catTitle').textContent = rooms.length === 1 ? rooms[0].icon + ' ' + rooms[0].name : 'Chọn nội thất để lắp';
  $('catSub').textContent = `Bục cấp ${spot.level + 1}/4. Ô ⬆️ đổi sang nguyên liệu tốt hơn và bán đắt hơn — đổi món vẫn giữ cấp này. Hai món cùng một phòng được +10% giá.`;
  $('catTabs').innerHTML = rooms.length < 2 ? '' : rooms.map(r => `<button type="button" data-room="${r.id}" class="${r.id === spot._tab ? 'on' : ''}">${r.icon} ${r.name}</button>`).join('');
  const rows = spot.options().filter(s => s.room === spot._tab && spot.shown(s));
  $('catList').innerHTML = rows.map(s => {
    const lv = Math.min(spot.level, s.tiers.length - 1), tr = s.tiers[lv], it = ITEM[tr.item], why = spot.openReason(s), on = spot.skuId === s.id;
    const next = spot.level < s.prices.length - 1 ? ` · sau nâng cấp $${s.prices[spot.level + 1]}` : '';
    return `<button type="button" class="catrow${on ? ' on' : ''}" data-sku="${s.id}" ${why ? 'disabled' : ''}><span class="ci">${s.icon}</span><span class="cm"><b>${it.name}</b><small>${why || (recipeBits(tr.recipe) + ' · ' + paceWord(s.time || 1) + next)}</small></span><span class="cp">${why ? '🔒' : '$' + it.price}</span></button>`;
  }).join('') || '<p>Chưa có món nào ở phòng này.</p>';
}
export function openSpotCatalog(spot) {
  catSpot = spot; renderSpotCatalog();
  const list = $('catList'), tabs = $('catTabs');
  if (!list._on) {
    list._on = true;
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-sku]'); if (!b || !catSpot || b.disabled) return;
      if (catSpot.skuId === b.dataset.sku) { $('mCat').classList.remove('on'); return; }
      const notes = catSpot.choose(b.dataset.sku) || []; $('mCat').classList.remove('on');
      for (const n of notes) toast(n); writeSave();
    });
    tabs.addEventListener('click', e => { const b = e.target.closest('[data-room]'); if (!b || !catSpot) return; catSpot._tab = b.dataset.room; renderSpotCatalog(); });
  }
  showModal('mCat');
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('.modal').classList.remove('on')));
export function showMsg(icon, title, text, btns) {
  $('msgIcon').textContent = icon; $('msgTitle').textContent = title; $('msgText').innerHTML = text;
  const bx = $('msgBtns'); bx.innerHTML = ''; for (const b of btns) { const e = document.createElement('button'); e.className = b.c; e.textContent = b.t; e.onclick = b.f; bx.appendChild(e); }
  showModal('mMsg');
}
export function closeMsg() { $('mMsg').classList.remove('on'); }
$('bMap').onclick = () => {
  const L = $('mapList'); L.innerHTML = '';
  STORES.forEach((s, i) => {
    const un = save.unlockedStores.includes(i), p = un ? storeProgress(i) : 0, cur = i === store.si;
    const d = document.createElement('div'); d.className = 'st' + (un ? '' : ' lock') + (cur ? ' cur' : '');
    d.innerHTML = `<div class="si">${un ? s.icon : '🔒'}</div><div class="sm"><b>${i + 1}. ${s.name}</b><div style="font-size:13px;color:#777;font-weight:700">${un ? (cur ? 'Bạn đang ở đây' : `Thu nhập ~$${fmt(incomePerMin(i))}/phút`) : 'Hoàn thành chi nhánh trước để mở'}</div><div class="pb"><i style="width:${p * 100}%"></i></div></div>`;
    if (un && !cur) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Đến'; b.onclick = () => { $('mMap').classList.remove('on'); travel(i); }; d.appendChild(b); }
    L.appendChild(d);
  });
  showModal('mMap');
};
export function setSound(on) { Sfx.on = on; save.sound = on; $('bSnd').textContent = on ? '🔊' : '🔇'; $('bSnd2').textContent = '🔊 Âm thanh: ' + (on ? 'Bật' : 'Tắt'); }
$('bSnd').onclick = () => { Sfx.init(); setSound(!Sfx.on); writeSave(); };
$('bSnd2').onclick = () => { Sfx.init(); setSound(!Sfx.on); writeSave(); };
$('bSet').onclick = () => showModal('mSet');
$('bReset').onclick = () => { if (confirm('Xóa toàn bộ tiến trình và chơi lại từ đầu?')) { resetting = true; localStorage.removeItem(SAVE_KEY); location.reload(); } };
export let resetting = false;
