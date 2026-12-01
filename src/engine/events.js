import { THREE } from './three.js';
import { $, at, clamp, cyl, fmt, mat, mesh, PI, pick, rand, scene, Sfx, sph, time, V } from './core.js';
import { BAL, entName, ITEM, LV, playerCapAt, profitMul } from './data.js';
import { Consumer, gridFor, Producer } from './entities.js';
import { store } from './game.js';
import { floatText, Label } from './labels.js';
import { addRep, trackDaily } from './meta.js';
import { P } from './player.js';
import { save, writeSave } from './save.js';
import { confetti, popIn, ringBurst, Stack, tween } from './stack.js';
import { bumpCash, curQuest, emit, toast } from './systems.js';
import { Zone } from './zones.js';
/* =====================================================================
   SỰ KIỆN NGẪU NHIÊN
   ---------------------------------------------------------------------
   Định kỳ một sự kiện có thời hạn xuất hiện, đổi nhịp chơi và cho mục tiêu
   ngắn hạn. Sự kiện mới mở dần theo sao danh tiếng (trường `star`).
   Theme có thể đổi tên/biểu tượng qua theme.events = { party: { name, icon } }.
   ===================================================================== */
export const EVENTS = [
  { k: 'rush', icon: '⏰', name: 'Giờ cao điểm', star: 0, dur: 45, rep: 15, reward: 60, desc: n => `Khách kéo đến! Bán ${n} món trước khi hết giờ` },
  { k: 'coins', icon: '💰', name: 'Mưa xu vàng', star: 0, dur: 22, rep: 10, reward: 30, desc: n => `Nhặt ${n} đồng xu rơi khắp tiệm` },
  { k: 'party', icon: '🎉', name: 'Đơn đặt tiệc', star: 1, dur: 75, rep: 25, reward: 0, desc: (n, it) => `Mang ${n} ${it} tới bàn tiệc` },
  { k: 'fix', icon: '🔧', name: 'Máy quá tải', star: 1, dur: 40, rep: 15, reward: 40, desc: (n, it) => `${it} bị hỏng! Đứng cạnh máy để sửa` },
  { k: 'critic', icon: '🧐', name: 'Nhà phê bình', star: 2, dur: 55, rep: 40, reward: 80, desc: () => 'Phục vụ nhà phê bình trước khi hết giờ (trả x3)' },
  { k: 'brief', icon: '📐', name: 'Đơn thiết kế', star: 1, dur: 100, rep: 18, reward: 70, desc: (n, it) => `Bán ${n} ${it}` },
];
export const Ev = { t: 45, cur: null };
export function resetEvents() { clearEvent(); Ev.t = BAL.event.first; }

/* ---------- chọn chỗ trống trên sàn ---------- */
function freeSpot(margin = 1.2) {
  const S = store;
  for (let i = 0; i < 80; i++) {
    const x = rand(S.B.x0 + 1.4, S.B.x1 - 1.4), z = rand(S.B.z0 + 3.2, 5.6);
    if (!S.nav.okW(x, z)) continue;
    if ([[margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([a, b]) => !S.nav.okW(x + a, z + b))) continue;
    if (S.zones.some(zz => Math.abs(zz.x - x) < zz.w / 2 + margin && Math.abs(zz.z - z) < zz.d / 2 + margin)) continue;
    if (Object.values(S.lockTiles).some(t => Math.abs(t.mesh.position.x - x) < 2 && Math.abs(t.mesh.position.z - z) < 2)) continue;
    return { x, z };
  }
  return null;
}
const mainItem = () => { for (const c of store.consumers) for (const t of c.soldTypes()) if (store.hasSource(t)) return t; return null; };
// máy có thể "hỏng" trong sự kiện sửa máy: máy sản xuất + máy lớn (entity.breakable)
const producers = () => store.entList.filter(e => e instanceof Producer || e.breakable);

/* ---------- vòng đời sự kiện ---------- */
function eligible() {
  const S = store, star = S.star();
  return EVENTS.filter(d => d.star <= star && SETUP[d.k].can(S));
}
function startEvent(def) {
  const ev = { def, t: def.dur, goal: 1, p: 0, objs: [] };
  if (SETUP[def.k].start(store, ev) === false) return false;
  Ev.cur = ev; Sfx.play('boost'); toast(`${def.icon} Sự kiện: <b>${def.name}</b>!`);
  $('event').classList.remove('hide', 'ok', 'fail'); renderEvent(true);
  return true;
}
function finishEvent(ok) {
  const ev = Ev.cur; if (!ev) return; const d = ev.def, S = store;
  SETUP[d.k].end(S, ev, ok); Ev.cur = null;
  Ev.t = rand(BAL.event.every[0], BAL.event.every[1]);
  if (ok) {
    const cash = Math.round((ev.bonus ?? d.reward) * S.mult * (1 + S.progress()));
    if (cash > 0) { save.cash += cash; bumpCash(); floatText(`+$${fmt(cash)}`, P.pos.clone().setY(2.8), 'g'); }
    S.st.evDone++; addRep(d.rep); emit('event', { k: d.k }); trackDaily('event', 1);
    Sfx.play('quest'); confetti(P.pos.x, 2, P.pos.z, 40);
    toast(`${d.icon} ${d.name} thành công! ${cash > 0 ? '+$' + fmt(cash) + ' · ' : ''}+${d.rep}⭐`);
  } else { Sfx.play('err'); toast(`⌛ ${d.name}: hết giờ!`); }
  const el = $('event'); el.classList.add(ok ? 'ok' : 'fail'); setTimeout(() => { if (!Ev.cur) el.classList.add('hide'); }, 900);
  writeSave();
}
// gỡ sự kiện đang chạy (khi đổi cửa hàng) – không thưởng
export function clearEvent() {
  if (!Ev.cur) return; try { SETUP[Ev.cur.def.k].end(store, Ev.cur, false); } catch (e) { }
  Ev.cur = null; $('event').classList.add('hide');
}
export function updateEvents(dt) {
  const ev = Ev.cur;
  if (!ev) {
    if (store.retired() || Object.keys(store.st.unlocked).length < BAL.event.minUnlocked) return;   // chi nhánh đã về đích: không còn sự kiện
    const q = curQuest(); if (q && q.type === 'event') Ev.t = Math.min(Ev.t, 6);   // nhiệm vụ đang chờ sự kiện -> gọi sớm
    Ev.t -= dt;
    if (Ev.t <= 0) { const list = eligible(); Ev.t = 8; if (list.length) startEvent(pick(list)); }
    return;
  }
  ev.t -= dt; SETUP[ev.def.k].update(store, ev, dt);
  if (ev.p >= ev.goal) finishEvent(true); else if (ev.t <= 0) finishEvent(false);
  else renderEvent();
}
let evKey = '';
function renderEvent(force) {
  const ev = Ev.cur; if (!ev) return; const d = ev.def;
  const key = `${d.k}|${Math.ceil(ev.t)}|${ev.p.toFixed(2)}|${ev.goal}`; if (!force && key === evKey) return; evKey = key;
  $('eicon').textContent = d.icon; $('etitle').textContent = d.name; $('edesc').textContent = d.desc(ev.goal, ev.itemName || '');
  $('ebar').style.width = clamp(ev.p / ev.goal, 0, 1) * 100 + '%';
  $('enum').textContent = ev.pct ? Math.floor(ev.p / ev.goal * 100) + '%' : `${Math.floor(ev.p)}/${ev.goal}`;
  $('etime').textContent = Math.ceil(ev.t) + 's'; $('event').classList.toggle('hurry', ev.t < 10);
}
// mũi tên chỉ đường ưu tiên mục tiêu sự kiện (nếu sự kiện cần người chơi)
export function eventTarget(out) { const ev = Ev.cur; return ev && SETUP[ev.def.k].target ? SETUP[ev.def.k].target(store, ev, out) : null; }
// gọi từ systems.emit – tiến độ sự kiện theo hành động trong game
export function eventNotify(type, data) {
  const ev = Ev.cur; if (!ev) return;
  if (ev.def.k === 'rush' && type === 'sell') ev.p += data.n || 1;
  if (ev.def.k === 'brief' && type === 'sell' && data.order) for (const t in data.order) if (ITEM[t] && ITEM[t].sku === ev.sku) ev.p += data.order[t];
}
// gọi từ Consumer.pay khi khách đặc biệt trả tiền
export function onClientPaid(c) {
  const ev = Ev.cur; if (ev && ev.def.k === 'critic' && ev.client === c) ev.p = 1;
  c.critic = false;
}

/* ---------- từng loại sự kiện ---------- */
const cashTarget = (S, ev, out) => { const c = S.consumers.find(c => !c.cashier && c.queue.length && !c.manned()); return c ? out.set(c.cashZone.x, 0, c.cashZone.z) : null; };
const SETUP = {
  // Giờ cao điểm: khách đến dày gấp ~2.5 lần; mục tiêu tính theo năng lực sản xuất hiện tại
  rush: {
    can: S => S.consumers.some(c => c.availTypes().length),
    start(S, ev) {
      // năng lực = min(tốc độ máy gốc, tốc độ các trạm làm ra MÓN BÁN ĐƯỢC) – chuỗi nhiều tầng (vd lắp ráp) chậm hơn máy gốc
      let rate = 0; for (const p of producers()) if (p.lk && LV[p.lk].iv) rate += 1 / LV[p.lk].iv[p.level];
      const sold = new Set(S.consumers.flatMap(c => c.soldTypes())); let sellRate = 0;
      for (const so of S.sources) if (sold.has(so.type) && so.ent.lk && LV[so.ent.lk].iv) sellRate += 1 / LV[so.ent.lk].iv[so.ent.level];
      if (sellRate > 0) rate = rate > 0 ? Math.min(rate, sellRate) : sellRate;
      const nCons = S.consumers.filter(c => c.availTypes().length).length;
      ev.goal = clamp(Math.round(Math.min(rate * ev.def.dur * .55, nCons * 22) * (ev.def.goalMul ?? 1)), 4, 150);   // goalMul: theme chỉnh độ khó
      S.spawnMul = .4; for (const c of S.consumers) c.spawnT = Math.min(c.spawnT, .4);
    },
    update() { },
    end(S) { S.spawnMul = 1; },
    target: cashTarget,
  },
  // Mưa xu vàng: xu rơi khắp tiệm, chạy nhặt
  coins: {
    can: () => true,
    start(S, ev) {
      const n = 8; ev.goal = n; ev.coins = []; ev.val = Math.max(1, Math.round(4 * S.mult * (1 + S.progress())));
      const geo = new THREE.CylinderGeometry(.26, .26, .06, 20), m = mat('#ffc928', { m: .6, r: .3, e: '#a86b00', ei: .25 });
      for (let i = 0; i < n; i++) {
        const sp = freeSpot(.5); if (!sp) continue;
        const g = new THREE.Group(); const c = mesh(geo, m); c.rotation.x = PI / 2; g.add(c); g.position.set(sp.x, .55, sp.z);
        S.group.add(g); popIn(g); ev.coins.push({ g, x: sp.x, z: sp.z, ph: Math.random() * 6 }); ringBurst(sp.x, sp.z, '#ffd23f', 1.5);
      }
      ev.goal = ev.coins.length; if (!ev.goal) return false;
    },
    update(S, ev) {
      for (let i = ev.coins.length - 1; i >= 0; i--) {
        const c = ev.coins[i]; c.g.rotation.y += .08; c.g.position.y = .55 + Math.sin(time * 4 + c.ph) * .12;
        if (Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < .85) {
          S.group.remove(c.g); ev.coins.splice(i, 1); ev.p++;
          save.cash += ev.val; bumpCash(); Sfx.play('coin', 1.2 + ev.p * .05); floatText(`+$${fmt(ev.val)}`, V(c.x, 1.6, c.z), 'y'); ringBurst(c.x, c.z, '#ffd23f', 1.2);
        }
      }
    },
    end(S, ev) { for (const c of ev.coins) S.group.remove(c.g); },
    target(S, ev, out) { let b = null, bd = 1e9; for (const c of ev.coins) { const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z); if (d < bd) { bd = d; b = c; } } return b ? out.set(b.x, 0, b.z) : null; },
  },
  // Đơn đặt tiệc: bàn tiệc tạm thời xuất hiện, tự tay mang đủ số món (nhân viên không giúp)
  party: {
    can: S => !!mainItem() && !!freeSpot(1.6),
    start(S, ev) {
      const it = mainItem(), sp = freeSpot(1.6); if (!it || !sp) return false;
      const n = clamp(Math.round(playerCapAt(S.st.upg.cap) * 1.6 * (ev.def.goalMul ?? 1)), 4, 30);
      ev.goal = n; ev.item = it; ev.itemName = ITEM[it].name; ev.x = sp.x; ev.z = sp.z;
      ev.bonus = Math.round(n * ITEM[it].price * profitMul(S.st.upg.profit) * 4 / (1 + S.progress()));
      const g = new THREE.Group(); g.position.set(sp.x, 0, sp.z);
      // theme có thể tự dựng chỗ nhận hàng: events.party.model = () => ({ g, top })
      const cm = ev.def.model ? ev.def.model() : null; let top = .78;
      if (cm) { g.add(cm.g); top = cm.top; }
      else { g.add(at(cyl(.7, .7, .08, '#fff4f4', 24), 0, .74, 0)); g.add(at(cyl(.74, .78, .36, '#ff6b9a', 24), 0, .55, 0)); g.add(at(cyl(.08, .14, .7, '#8d6e63', 10), 0, .35, 0)); }
      const cols = ['#ff5252', '#ffd23f', '#4c9bff', '#5ee36a', '#c56cf0'];
      ev.balloons = [];
      for (let i = 0; i < (cm ? 0 : 5); i++) {
        const a = i / 5 * PI * 2, b = new THREE.Group(); at(b, Math.cos(a) * .62, 0, Math.sin(a) * .62);
        b.add(at(mesh(new THREE.CylinderGeometry(.006, .006, 1.2, 4), mat('#ffffff'), false), 0, 1.4, 0)); b.add(at(sph(.2, cols[i], 14, 10), 0, 2.1, 0));
        g.add(b); ev.balloons.push(b);
      }
      S.group.add(g); popIn(g); ev.g = g; ringBurst(sp.x, sp.z, '#ff6b9a', 3);
      ev.stack = new Stack(g, { type: it, pos: V(0, top, 0), cap: n, grid: gridFor(it) });
      ev.zone = new Zone(S, 'drop', sp.x, sp.z, 2.6, 2.6, { deco: 'drop' }); ev.zone.sinkFor = t => t === it ? ev.stack : null;
      ev.obs = { x0: sp.x - .5, x1: sp.x + .5, z0: sp.z - .5, z1: sp.z + .5 }; S.obstacles.push(ev.obs); S.rebuildNav();
      ev.lbl = new Label('', 'c', o => o.set(sp.x, 2.7, sp.z), S);
    },
    update(S, ev) {
      ev.p = ev.stack.n; ev.lbl.set(`<div class="bub party"><span class="it">${ITEM[ev.item].icon}<b>${ev.stack.n}/${ev.goal}</b></span></div>`);
      ev.balloons.forEach((b, i) => { b.rotation.z = Math.sin(time * 1.6 + i) * .08; });
    },
    end(S, ev, ok) {
      const i = S.zones.indexOf(ev.zone); if (i >= 0) S.zones.splice(i, 1); if (ev.zone.decoM) S.group.remove(ev.zone.decoM);
      const j = S.obstacles.indexOf(ev.obs); if (j >= 0) S.obstacles.splice(j, 1); S.rebuildNav();
      ev.lbl.remove(); const g = ev.g;
      if (ok) { confetti(ev.x, 1.5, ev.z, 60); tween(.5, k => g.scale.setScalar(Math.max(.01, 1 - k)), () => { ev.stack.clear(); S.group.remove(g); }, .4); }
      else { ev.stack.clear(); S.group.remove(g); }
    },
    target(S, ev, out) {
      const st = P.stack; if (st.curType() === ev.item && st.n > 0) return out.set(ev.x, 0, ev.z);
      let so = null; for (const s of S.sources) if (s.type === ev.item && (!so || s.stack.n > so.stack.n)) so = s;
      return so ? out.set(so.zone.x, 0, so.zone.z) : out.set(ev.x, 0, ev.z);
    },
  },
  // Máy quá tải: một máy ngừng chạy, đứng ở ô lấy hàng của máy 2 giây để sửa
  fix: {
    can: () => producers().length > 0,
    start(S, ev) {
      const m = pick(producers()); ev.m = m; m.broken = true; ev.goal = 1; ev.pct = true; ev.itemName = entName(m.def);
      ev.lbl = new Label('<div class="tag fix">🔧 HỎNG</div>', 'c', o => m.w(0, .3, o).setY(2.9), S); ev.puffT = 0;
    },
    update(S, ev, dt) {
      const m = ev.m, z = m.zone;
      if (z.contains(P.pos) || Math.hypot(P.pos.x - m.def.x, P.pos.z - m.def.z) < 2.0) { ev.p = Math.min(1, ev.p + dt / 2); if ((time * 8 | 0) % 2) Sfx.play('tick', 1.4); }
      ev.puffT -= dt; if (ev.puffT <= 0) { ev.puffT = .22; puff(m.w(rand(-.4, .4), 0, V()).setY(1.9)); }
    },
    end(S, ev) { ev.m.broken = false; ev.m.group.rotation.z = 0; ev.lbl.remove(); },
    target: (S, ev, out) => out.set(ev.m.zone.x, 0, ev.m.zone.z),
  },
  // Nhà phê bình: một vị khách đặc biệt xếp hàng ngay; phục vụ kịp thì danh tiếng tăng mạnh
  critic: {
    can: S => S.consumers.some(c => c.availTypes().length && (c.kind === 'walker' || c.queue.length < c.maxQ())),
    start(S, ev) {
      const list = S.consumers.filter(c => c.availTypes().length && (c.kind === 'walker' || c.queue.length < c.maxQ()));
      const cons = list.find(c => c.kind === 'walker') || list[0]; if (!cons) return false;
      const c = S.spawnClient(cons, cons.availTypes());
      // khách đi bộ được "chen" lên vị trí thứ 2 (xe thì phải xếp cuối làn; khách phòng trưng bày chen khi ra quầy)
      if (cons.kind === 'walker' && cons.queue.length > 2 && cons.queue[cons.queue.length - 1] === c) { cons.queue.pop(); cons.queue.splice(1, 0, c); }
      c.critic = true; ev.client = c; ev.goal = 1;
      ev.lbl = new Label('<div class="crit">🧐</div>', 'c', o => c.payPos(o).setY(3.05), S);
    },
    update(S, ev) { ev.lbl.show(!ev.client.paid); },
    end(S, ev) { if (ev.client) ev.client.critic = false; ev.lbl.remove(); },
    // khách phòng trưng bày đang chờ ở bục hết hàng -> chỉ đường đi lấy đúng món đó
    target(S, ev, out) {
      const c = ev.client, t = c && c.want;
      if (t && c.c.displays) {
        const d = c.c.displays[t], st = P.stack;
        if (d.stack.n > 0 || (st.curType() === t && st.n > 0)) return out.set(d.zone.x, 0, d.zone.z);
        let so = null; for (const s of S.sources) if (s.type === t && (!so || s.stack.n > so.stack.n)) so = s;
        return so ? out.set(so.zone.x, 0, so.zone.z) : out.set(d.zone.x, 0, d.zone.z);
      }
      return cashTarget(S, ev, out);
    },
  },
  // Đơn thiết kế: bán đủ số món của một dòng đang lắp (không cần bê thành phẩm đi chỗ khác)
  brief: {
    can: S => S.entList.some(e => e.isSpot && e.type),
    start(S, ev) {
      const spots = S.entList.filter(e => e.isSpot && e.type); if (!spots.length) return false;
      const s = pick(spots); ev.sku = s.skuId; ev.itemName = ITEM[s.type].name; ev.spot = s;
      ev.goal = clamp(Math.round((3 + S.stage()) * (ev.def.goalMul ?? 1)), 3, 8);
    },
    update() { },
    end() { },
    target(S, ev, out) { const s = ev.spot; return s ? out.set(s.dropZone.x, 0, s.dropZone.z) : null; },
  },
};
// làn khói nhỏ bốc lên (máy hỏng)
const puffGeo = new THREE.SphereGeometry(.16, 8, 6);
function puff(p) {
  const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: '#777', transparent: true, opacity: .55, depthWrite: false }));
  m.position.copy(p); scene.add(m);
  tween(1.1, k => { m.position.y = p.y + k * 1.3; m.scale.setScalar(.6 + k * 1.6); m.material.opacity = .55 * (1 - k); }, () => { scene.remove(m); m.material.dispose(); });
}
