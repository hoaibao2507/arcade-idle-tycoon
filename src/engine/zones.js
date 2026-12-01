import { THREE } from './three.js';
import { PI, PLANE, scene, Sfx, T, rr, easeOutBack } from './core.js';
import { P } from './player.js';
import { save, writeSave } from './save.js';
import { confetti, getItem, launch, releaseItem, ringBurst, tween } from './stack.js';
/* =====================================================================
   ZONES
   ===================================================================== */
// Ô tương tác (lấy hàng, đặt hàng, thùng rác, tính tiền…) – chỉ là viền mờ trên sàn
export class Zone {
  constructor(S, kind, x, z, w, d, o = {}) {
    this.S = S; this.kind = kind; this.x = x; this.z = z; this.w = w; this.d = d; this.inT = 0; this.active = true; Object.assign(this, o); S.zones.push(this);
    if (o.deco) {
      const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: T.zoneLine, color: o.deco === 'drop' ? '#ffd36b' : o.deco === 'cash' ? '#7dff8e' : o.deco === 'work' ? '#7ec8ff' : o.deco === 'catalog' ? '#d7a6ff' : '#ffffff', transparent: true, opacity: .7, depthWrite: false }));
      m.rotation.x = -PI / 2; m.scale.set(w, d, 1); m.position.set(x, .035, z); m.renderOrder = 1; S.group.add(m); this.decoM = m;
    }
  }
  contains(p) { return Math.abs(p.x - this.x) <= this.w / 2 && Math.abs(p.z - this.z) <= this.d / 2; }
}

/* ---------------------------------------------------------------------
   FLOOR TILE: ô vuông vẽ thẳng lên mặt sàn bằng canvas (biểu tượng, tên, giá,
   thanh nạp tiền). Không dùng nhãn HTML nổi nên không bị chồng chéo.
   --------------------------------------------------------------------- */
const TILE_STYLE = {
  n: { bg: 'rgba(24,30,44,.66)', border: '#ffffff', fill: 'rgba(94,227,106,.8)' },
  lv: { bg: 'rgba(96,62,0,.62)', border: '#ffd23f', fill: 'rgba(255,207,63,.85)' },
  area: { bg: 'rgba(70,45,20,.7)', border: '#ffb84d', fill: 'rgba(255,184,77,.85)' },
  gold: { bg: 'rgba(200,140,0,.72)', border: '#fff3b0', fill: 'rgba(255,240,150,.9)' },
  boost: { bg: 'rgba(60,24,90,.68)', border: '#d0a2ff', fill: 'rgba(208,162,255,.85)' },
  star: { bg: 'rgba(40,40,52,.55)', border: '#ffd23f', fill: 'rgba(255,210,63,.6)' },
};
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
export class FloorTile {
  constructor(parent, x, z, size, o = {}) {
    this.style = TILE_STYLE[o.style] || TILE_STYLE.n; this.icon = o.icon || ''; this.title = o.title || ''; this.size = size;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 256; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false }));
    this.mesh.rotation.x = -PI / 2; this.mesh.position.set(x, .045, z); this.mesh.renderOrder = 2; this.mesh.scale.set(size, size, 1);
    parent.add(this.mesh); this._key = '';
    tween(.4, k => { const e = Math.max(.01, easeOutBack(k)); this.mesh.scale.set(size * e, size * e, 1); });
  }
  // price: số tiền còn thiếu; k: tỉ lệ đã trả; charge: 0..1 khi đang đứng chờ; afford: đủ tiền không
  draw(price, k = 0, charge = 0, afford = true, title = this.title) {
    const key = `${price}|${k.toFixed(3)}|${charge.toFixed(2)}|${afford}|${title}`; if (key === this._key) return; this._key = key;
    const g = this.g, S = 256, st = this.style; g.clearRect(0, 0, S, S);
    rr(g, 8, 8, S - 16, S - 16, 34); g.fillStyle = st.bg; g.fill();
    if (k > 0) { g.save(); rr(g, 8, 8, S - 16, S - 16, 34); g.clip(); g.fillStyle = st.fill; g.fillRect(0, S - 8 - (S - 16) * k, S, S); g.restore(); }
    g.lineWidth = 9 + charge * 7; g.strokeStyle = charge > 0 ? '#ffd23f' : st.border; g.setLineDash(charge > 0 ? [] : [26, 15]);
    rr(g, 12, 12, S - 24, S - 24, 30); g.stroke(); g.setLineDash([]);
    if (charge > 0 && charge < 1) { g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.arc(S / 2, 74, 50, -PI / 2, -PI / 2 + charge * PI * 2); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `58px ${EMOJI_FONT}`; g.fillText(this.icon, S / 2, 72);
    if (title) { let fs = 32; g.font = `800 ${fs}px "Baloo 2",sans-serif`; while (g.measureText(title).width > S - 36 && fs > 16) { fs -= 2; g.font = `800 ${fs}px "Baloo 2",sans-serif`; }
      g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(title, S / 2, 140); g.fillStyle = '#ffffff'; g.fillText(title, S / 2, 140); }
    const txt = price, fs = txt.length > 5 ? 52 : 64; g.font = `800 ${fs}px "Baloo 2",sans-serif`;
    const tw = g.measureText(txt).width, cx = S / 2 - tw / 2 + 14, cy = 198;
    g.fillStyle = '#ffc400'; g.beginPath(); g.arc(cx - 26, cy, 21, 0, PI * 2); g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.stroke();
    g.fillStyle = '#9a6200'; g.font = `800 26px "Baloo 2",sans-serif`; g.fillText('$', cx - 26, cy + 2);
    g.font = `800 ${fs}px "Baloo 2",sans-serif`; g.textAlign = 'left'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(txt, cx, cy + 3);
    g.fillStyle = afford ? '#ffffff' : '#ffb3b3'; g.fillText(txt, cx, cy + 3);
    this.tex.needsUpdate = true;
  }
  // ô bị khóa theo điều kiện (vd: cần ★3 danh tiếng): mờ hơn, có ổ khóa, không có giá
  drawLock(text, title = this.title) {
    const key = 'L|' + text + '|' + title; if (key === this._key) return; this._key = key;
    const g = this.g, S = 256, st = this.style; g.clearRect(0, 0, S, S);
    rr(g, 8, 8, S - 16, S - 16, 34); g.fillStyle = st.bg; g.fill();
    g.lineWidth = 8; g.strokeStyle = st.border; g.setLineDash([14, 14]); rr(g, 12, 12, S - 24, S - 24, 30); g.stroke(); g.setLineDash([]);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = .55; g.font = `58px ${EMOJI_FONT}`; g.fillText(this.icon, S / 2, 72); g.globalAlpha = 1;
    g.font = `40px ${EMOJI_FONT}`; g.fillText('🔒', S / 2 + 46, 96);
    if (title) { let fs = 30; g.font = `800 ${fs}px "Baloo 2",sans-serif`; while (g.measureText(title).width > S - 36 && fs > 16) { fs -= 2; g.font = `800 ${fs}px "Baloo 2",sans-serif`; }
      g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(title, S / 2, 140); g.fillStyle = '#ffffff'; g.fillText(title, S / 2, 140); }
    g.font = `800 44px "Baloo 2",sans-serif`; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(text, S / 2, 198); g.fillStyle = '#ffd23f'; g.fillText(text, S / 2, 198);
    this.tex.needsUpdate = true;
  }
  remove() { if (this.mesh.parent) this.mesh.parent.remove(this.mesh); this.tex.dispose(); this.mesh.material.dispose(); }
}

/* ---------------------------------------------------------------------
   UNLOCK ZONE: ô mua (mở khóa, nâng cấp máy, thuê thu ngân, mở rộng, chi nhánh).
   Đứng trong ô PAY_DELAY giây (và gần như đứng yên) mới bắt đầu trừ tiền.
   --------------------------------------------------------------------- */
export const PAY_DELAY = .5;
const TILE_SIZE = { n: 2.3, lv: 1.6, area: 2.4, gold: 2.4 };
export class UnlockZone {
  constructor(S, key, x, z, cost, icon, style, onDone, title = '') {
    this.S = S; this.key = key; this.kind = 'unlock'; this.x = x; this.z = z; this.w = this.d = TILE_SIZE[style] || 2;
    this.cost = Math.max(1, Math.round(cost)); this.paid = Math.min(this.cost - 1, S.st.paid[key] || 0); this.onDone = onDone; this.inT = 0; this.acc = 0; this.active = true;
    this.tile = new FloorTile(S.group, x, z, this.w, { style, icon, title });
    this.refresh(); S.zones.push(this);
  }
  get remain() { return this.cost - this.paid; }
  contains(p) { return Math.abs(p.x - this.x) <= this.w / 2 && Math.abs(p.z - this.z) <= this.d / 2; }
  // thời gian đứng chờ -> 0..1 (hiển thị vòng nạp trên ô)
  charge() { return this.inT > 0 ? Math.min(1, this.inT / PAY_DELAY) : 0; }
  ready(speed) { return (this.inT >= PAY_DELAY && speed < 1.8) || this.inT >= PAY_DELAY * 2.4; }
  refresh() { this.tile.draw(fmtPrice(this.remain), this.paid / this.cost, this.charge(), save.cash >= 1); }
  pay(dt) {
    if (this.paid >= this.cost) return;
    this.acc += dt; const tick = 1 / 20; let paidNow = false;
    while (this.acc >= tick) {
      this.acc -= tick; if (save.cash < 1) { this.acc = 0; break; }
      const step = Math.min(Math.max(1, Math.ceil(this.cost / 30)), this.remain, Math.floor(save.cash)); if (step <= 0) break;
      save.cash -= step; this.paid += step; paidNow = true;
      this.flyT = (this.flyT || 0) + 1;
      if (this.flyT % 2 === 0) { const b = getItem('bill'); scene.add(b); b.position.set(P.pos.x, 1.3, P.pos.z); launch(b, { pos: o => o.set(this.x, .1, this.z) }, { dur: .25, arc: .6, done: m => releaseItem(m) }); }
      Sfx.play('tick', .8 + this.paid / this.cost * .9);
    }
    if (paidNow) this.S.st.paid[this.key] = this.paid;
    if (this.paid >= this.cost) this.complete();
  }
  complete() {
    const S = this.S; this.remove(); delete S.uz[this.key]; delete S.st.paid[this.key];
    Sfx.play('unlock'); confetti(this.x, 1, this.z, 40); ringBurst(this.x, this.z, '#fff7a8', 3.5);
    this.onDone(); S.refreshZones(); writeSave();
  }
  remove() { const S = this.S, i = S.zones.indexOf(this); if (i >= 0) S.zones.splice(i, 1); this.tile.remove(); }
}
// giá hiển thị gọn: 1250 -> "1,250", 12500 -> "12.5K"
export function fmtPrice(n) {
  n = Math.floor(n); if (n < 10000) return n.toLocaleString('en-US');
  const u = ['K', 'M', 'B', 'T']; let i = -1, x = n; while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; }
  return (x < 10 ? x.toFixed(1) : Math.floor(x)) + u[i];
}