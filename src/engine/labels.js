import { $, camera, H, V, W } from './core.js';

/* =====================================================================
   LABELS (DOM overlay projected from 3D)
   ===================================================================== */
export const labelSet = new Set();
export const _lv = V();
export class Label {
  constructor(html, cls, getPos, owner) {
    this.el = document.createElement('div'); this.el.className = 'lbl ' + cls; this.el.innerHTML = html; this._h = html;
    $('labels').appendChild(this.el); this.getPos = getPos; this.visible = true; this.center = cls.includes('c'); labelSet.add(this);
    if (owner) owner.labels.push(this);
  }
  set(html) { if (html !== this._h) { this.el.innerHTML = html; this._h = html; } }
  show(v) { if (v !== this.visible) { this.visible = v; this.el.style.display = v ? '' : 'none'; this._tf = null; } }
  cls(c, on) { this.el.classList.toggle(c, on); }
  remove() { this.el.remove(); labelSet.delete(this); }
}
export function updateLabels() {
  for (const l of labelSet) {
    if (!l.visible) continue;
    l.getPos(_lv); _lv.project(camera);
    let tf;
    if (_lv.z > 1 || _lv.x < -1.3 || _lv.x > 1.3 || _lv.y < -1.3 || _lv.y > 1.3) tf = 'translate(-9999px,0)';
    else tf = `translate(${Math.round((_lv.x * .5 + .5) * W)}px,${Math.round((-_lv.y * .5 + .5) * H)}px) translate(-50%,${l.center ? '-50%' : '-100%'})`;
    if (tf !== l._tf) { l._tf = tf; l.el.style.transform = tf; }   // chỉ ghi DOM khi nhãn thực sự di chuyển
  }
}
export function floatText(html, wp, cls = '') {
  const v = wp.clone().project(camera); const el = document.createElement('div'); el.className = 'flt ' + cls; el.innerHTML = html;
  el.style.left = ((v.x * .5 + .5) * W) + 'px'; el.style.top = ((-v.y * .5 + .5) * H) + 'px'; $('labels').appendChild(el); setTimeout(() => el.remove(), 1150);
}
