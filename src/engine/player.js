import { animHuman, buildHuman, dress } from './characters.js';
import { $, angDamp, clamp, damp, pick, rr, scene, Sfx, time, V, wrapA } from './core.js';
import { OUTFITS, playerCapAt, playerSpeed } from './data.js';
import { store } from './game.js';
import { Label } from './labels.js';
import { buildSkateboard } from './models.js';
import { save } from './save.js';
import { launch, releaseItem, Stack, transfer } from './stack.js';
import { bumpCash, clearPadDismissed, closePanel, emit, inputActive, inputVec, openPanel, openSpotCatalog, padDismissed, panelPad } from './systems.js';

/* =====================================================================
   PLAYER
   ===================================================================== */
export const P = { vel: V(), facing: 0, turn: 0, xferT: 0, collectT: 0, boost: { speed: 0, cap: 0, turbo: 0, profit: 0 } };
export function initPlayer() {
  P.h = buildHuman(); dress(P.h, OUTFITS.player);
  scene.add(P.h.root); P.pos = P.h.root.position;
  P.stack = new Stack(P.h.stack, { cap: () => playerCap(), sway: true });
  P.board = buildSkateboard(); P.board.visible = false; P.h.root.add(P.board);
  P.maxTag = new Label('<div class="tag max">MAX</div>', '', o => o.copy(P.pos).setY(1.25 + P.stack.height() + .25)); P.maxTag.show(false);
}
export const playerCap = () => playerCapAt(store.st.upg.cap) * (P.boost.cap > 0 ? 2 : 1);
export function collide(p, r) {
  for (const o of store.obstacles) {
    const cx = clamp(p.x, o.x0, o.x1), cz = clamp(p.z, o.z0, o.z1); const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { const l = p.x - o.x0, rr = o.x1 - p.x, t = p.z - o.z0, b = o.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = o.x0 - r; else if (m === rr) p.x = o.x1 + r; else if (m === t) p.z = o.z0 - r; else p.z = o.z1 + r; }
    }
  }
  p.x = clamp(p.x, store.B.x0 + .25 + r, store.B.x1 - .25 - r); p.z = clamp(p.z, store.zMinAt(p.x) + r, 6.95 - r);
}
export function updatePlayer(dt) {
  const v = inputVec();
  const spd = playerSpeed(store.st.upg.speed) * (P.boost.speed > 0 ? 1.9 : 1);
  P.vel.x = damp(P.vel.x, v.x * spd, 14, dt); P.vel.z = damp(P.vel.z, v.z * spd, 14, dt);
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; collide(P.pos, .36);
  const sp = Math.hypot(P.vel.x, P.vel.z), prev = P.facing;
  if (sp > .3) P.facing = angDamp(P.facing, Math.atan2(P.vel.x, P.vel.z), 14, dt);
  P.turn = damp(P.turn, wrapA(P.facing - prev) / Math.max(dt, 1e-4), 10, dt);
  P.h.root.rotation.y = P.facing;
  const boarding = P.boost.speed > 0; P.board.visible = boarding;
  animHuman(P.h, dt, Math.min(1.2, sp / 4.5), P.stack.n > 0 || P.stack.incoming > 0, boarding ? 'board' : 'walk');
  P.h.hands.forEach(m => m.scale.setScalar(damp(m.scale.x, P.boost.cap > 0 ? 2.3 : 1, 8, dt)));
  P.h.root.updateMatrixWorld(true);
  P.stack.updateSway(dt, sp, P.turn);
  P.maxTag.show(P.stack.n > 0 && P.stack.free() <= 0);
  if (sp > .5 && !save.tut) { save.tut = true; $('tut').classList.add('off'); }
}
export function playerInteract(dt) {
  P.xferT -= dt; P.collectT -= dt;
  let onPad = null; const st = P.stack;
  for (let zi = store.zones.length - 1; zi >= 0; zi--) {
    const z = store.zones[zi];
    if (!z || !z.active) continue;
    if (!z.contains(P.pos)) { z.inT = 0; z.opened = false; continue; }
    z.inT += dt;
    switch (z.kind) {
      case 'pick': {
        const src = z.src;
        if (P.xferT <= 0 && src.n > 0 && st.canTake(src.type)) { transfer(src, st); P.xferT = .075; Sfx.play('pop', 1 + st.n * .03); }
        break;
      }
      case 'drop': {
        const t = st.curType();
        if (t && st.n > 0 && P.xferT <= 0) {
          const sink = z.sinkFor(t);
          if (sink && sink.free() > 0) { transfer(st, sink); P.xferT = .075; Sfx.play('drop', 1 + st.n * .03); emit('deliver', { item: t, n: 1 }); }
        }
        break;
      }
      case 'table': {
        const tb = z.table;
        if (P.xferT <= 0 && tb.trash.n > 0 && st.canTake('trash')) { transfer(tb.trash, st); P.xferT = .06; Sfx.play('pop', 1.3); }
        break;
      }
      case 'trash': {
        if (st.n > 0 && P.xferT <= 0) { const m = st.pop(); const t = m.userData.type; (z.owner || store.trashCan).dump(m); P.xferT = .05; if (t === 'trash') emit('clean', { n: 1 }); }
        break;
      }
      case 'money': {
        const pile = z.pile;
        if (pile.stack.n > 0 && P.collectT <= 0) {
          const k = pile.stack.n > 30 ? 3 : pile.stack.n > 12 ? 2 : 1;
          for (let i = 0; i < k && pile.stack.n > 0; i++) {
            const b = pile.stack.pop(); const val = b.userData.value || 0; pile.total = Math.max(0, pile.total - val);
            launch(b, { pos: o => o.copy(P.pos).setY(1.2) }, { dur: .22, arc: .9, done: m => { releaseItem(m); save.cash += val; bumpCash(); emit('collect', { n: val }); Sfx.play('coin', 1 + Math.min(.8, (time - (P.lastCoin || 0) < .3 ? (P.coinStreak = (P.coinStreak || 0) + 1) : (P.coinStreak = 0)) * .02)); P.lastCoin = time; } });
          }
          P.collectT = .028;
        }
        break;
      }
      case 'unlock': if (z.ready(Math.hypot(P.vel.x, P.vel.z))) z.pay(dt); break;   // đứng một lúc mới trừ tiền
      case 'catalog':
        if (!z.opened && z.inT > .35 && Math.hypot(P.vel.x, P.vel.z) < .7 && z.owner && z.owner.catalog) { z.opened = true; openSpotCatalog(z.owner); }
        break;
      case 'pad': onPad = z.pad; break;
    }
  }
  // upgrade panel opens when standing on a pad without input
  const idle = !inputActive() && Math.hypot(P.vel.x, P.vel.z) < .6;
  if (onPad !== padDismissed) clearPadDismissed();
  if (onPad && (idle || onPad.room) && panelPad !== onPad && padDismissed !== onPad) openPanel(onPad);   // phòng ban: bước vào là mở
  if (!onPad && panelPad) closePanel();
}
