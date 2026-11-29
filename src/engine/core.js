import { THREE } from './three.js';
import { tick } from './game.js';
/* =====================================================================
   UTILS
   ===================================================================== */
export const PI = Math.PI, TAU = PI * 2;
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const wrapA = a => ((a + PI) % TAU + TAU) % TAU - PI;
export const angDamp = (a, b, l, dt) => a + wrapA(b - a) * (1 - Math.exp(-l * dt));
export const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export function fmt(n) {
  n = Math.floor(n);
  if (n < 10000) return '' + n;
  const u = ['K', 'M', 'B', 'T']; let i = -1, x = n;
  while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; }
  return (x < 10 ? x.toFixed(2) : x < 100 ? x.toFixed(1) : Math.floor(x)) + u[i];
}
export function RNG(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export let time = 0;
export function advanceTime(dt) { time += dt; }

/* =====================================================================
   AUDIO (synth, no assets)
   ===================================================================== */
export const Sfx = {
  ctx: null, on: true, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = .32; this.out.connect(this.ctx.destination);
  },
  t(f, d, type = 'sine', v = .2, f2 = null, del = 0) {
    const c = this.ctx, t = c.currentTime + del, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .03);
  },
  play(name, p = 1) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const now = performance.now(), gap = { coin: 30, pop: 45, drop: 45, serve: 70, pay: 60, tick: 40 }[name] || 0;
    if (now - (this.last[name] || 0) < gap) return; this.last[name] = now;
    switch (name) {
      case 'pop': this.t(480 * p, .08, 'sine', .22, 900 * p); break;
      case 'drop': this.t(760 * p, .07, 'triangle', .2, 380 * p); break;
      case 'serve': this.t(620, .06, 'sine', .12, 820); break;
      case 'coin': this.t(1250 * p, .05, 'square', .045, 1850 * p); this.t(1900 * p, .09, 'sine', .09, null, .03); break;
      case 'tick': this.t(900 * p, .04, 'square', .04, 1200 * p); break;
      case 'pay': this.t(880, .09, 'sine', .16); this.t(1320, .14, 'sine', .16, null, .07); break;
      case 'unlock': [523, 659, 784, 1047].forEach((f, i) => this.t(f, .2, 'triangle', .22, null, i * .08)); break;
      case 'buy': this.t(660, .08, 'square', .07); this.t(990, .14, 'square', .07, null, .07); break;
      case 'quest': [784, 988, 1175, 1568].forEach((f, i) => this.t(f, .16, 'sine', .2, null, i * .07)); break;
      case 'boost': this.t(300, .35, 'sawtooth', .08, 1400); this.t(600, .3, 'sine', .12, 1800, .05); break;
      case 'honk': this.t(410, .1, 'square', .05); this.t(410, .12, 'square', .05, null, .14); break;
      case 'trash': this.t(220, .12, 'sawtooth', .06, 90); break;
      case 'err': this.t(220, .14, 'square', .07, 160); break;
      case 'hire': [392, 523, 659].forEach((f, i) => this.t(f, .15, 'triangle', .2, null, i * .07)); break;
    }
  }
};

/* =====================================================================
   RENDERER / SCENE
   ===================================================================== */
export const canvas = $('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#a6dcf2');
scene.fog = new THREE.Fog('#a6dcf2', 38, 75);
export const camera = new THREE.PerspectiveCamera(40, 1, .5, 140);
scene.add(new THREE.HemisphereLight('#ffffff', '#a08a70', 1.25));
export const sun = new THREE.DirectionalLight('#fff3df', 2.3);
sun.position.set(-9, 22, 12); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 70 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 3;
scene.add(sun, sun.target);
export let W = 1, H = 1;
export function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* =====================================================================
   MATERIALS / GEOMETRY HELPERS
   ===================================================================== */
export const _mats = new Map();
export function mat(color, o = {}) {
  const key = color + '|' + (o.r ?? '') + (o.m ?? '') + (o.e ?? '') + (o.ei ?? '') + (o.op ?? '');
  let m = _mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .78, metalness: o.m ?? 0 });
    if (o.e) { m.emissive = new THREE.Color(o.e); m.emissiveIntensity = o.ei ?? 1; }
    if (o.op != null) { m.transparent = true; m.opacity = o.op; }
    _mats.set(key, m);
  }
  return m;
}
export const _geo = new Map();
export function rgeo(w, h, d, r) {
  const k = `${w},${h},${d},${r}`; let g = _geo.get(k);
  if (!g) { g = r > 0 ? new THREE.RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2 - .001)) : new THREE.BoxGeometry(w, h, d); _geo.set(k, g); }
  return g;
}
export function mesh(g, m, cast = true) { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; return x; }
export function rbox(w, h, d, r, color, o) { return mesh(rgeo(w, h, d, r), typeof color === 'string' ? mat(color, o) : color); }
export function box(w, h, d, color, o) { return rbox(w, h, d, 0, color, o); }
export function cyl(rt, rb, h, color, seg = 16, o) { const k = `c${rt},${rb},${h},${seg}`; let g = _geo.get(k); if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); _geo.set(k, g); } return mesh(g, typeof color === 'string' ? mat(color, o) : color); }
export function sph(r, color, ws = 14, hs = 10, o) { const k = `s${r},${ws},${hs}`; let g = _geo.get(k); if (!g) { g = new THREE.SphereGeometry(r, ws, hs); _geo.set(k, g); } return mesh(g, typeof color === 'string' ? mat(color, o) : color); }
export function at(o, x, y, z) { o.position.set(x, y, z); return o; }
export const PLANE = new THREE.PlaneGeometry(1, 1);
export const FILLPLANE = new THREE.PlaneGeometry(1, 1); FILLPLANE.translate(0, .5, 0);

/* =====================================================================
   CANVAS TEXTURES
   ===================================================================== */
export function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
export function circ(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export const T = {};
export function makeTextures() {
  T.plate = ctex(128, 128, g => {
    circ(g, 64, 64, 64, '#f4f4f4'); circ(g, 64, 64, 46, '#e6e6e6');
    const r = RNG(5); g.strokeStyle = 'rgba(190,50,30,.7)'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.arc(60, 66, 26, .3, 2.2); g.stroke();
    for (let i = 0; i < 14; i++) circ(g, 40 + r() * 50, 40 + r() * 50, 2 + r() * 3, i % 2 ? '#c98b3e' : '#a0522d');
  });
  T.bill = ctex(128, 64, g => {
    g.fillStyle = '#3fbf6a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#1f8a43'; g.lineWidth = 5; g.strokeRect(5, 5, 118, 54);
    circ(g, 64, 32, 19, '#9be8b0'); g.fillStyle = '#1f8a43'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 64, 34);
  });
  T.zone = ctex(256, 256, g => {
    rr(g, 10, 10, 236, 236, 40); g.fillStyle = 'rgba(20,25,35,.32)'; g.fill();
    g.setLineDash([26, 16]); g.lineWidth = 12; g.strokeStyle = '#ffffff'; rr(g, 12, 12, 232, 232, 38); g.stroke();
  });
  T.zoneLv = ctex(256, 256, g => {
    rr(g, 10, 10, 236, 236, 40); g.fillStyle = 'rgba(255,190,0,.28)'; g.fill();
    g.setLineDash([26, 16]); g.lineWidth = 12; g.strokeStyle = '#ffd23f'; rr(g, 12, 12, 232, 232, 38); g.stroke();
  });
  T.zoneGold = ctex(256, 256, g => {
    rr(g, 10, 10, 236, 236, 40); const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, 'rgba(255,220,80,.55)'); gr.addColorStop(1, 'rgba(255,150,0,.45)'); g.fillStyle = gr; g.fill();
    g.lineWidth = 14; g.strokeStyle = '#fff3b0'; rr(g, 12, 12, 232, 232, 38); g.stroke();
  });
  T.zoneLine = ctex(128, 128, g => { rr(g, 6, 6, 116, 116, 22); g.fillStyle = 'rgba(255,255,255,.10)'; g.fill(); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke(); });
  T.ring = ctex(256, 256, g => {
    const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.6, 'rgba(255,255,255,.25)'); gr.addColorStop(.85, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
  T.road = ctex(256, 256, g => {
    g.fillStyle = '#50555e'; g.fillRect(0, 0, 256, 256); const r = RNG(2);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.06)'; g.fillRect(r() * 256, r() * 256, 2, 2); }
    g.fillStyle = '#f5f5f5'; g.fillRect(0, 122, 120, 12);
  });
  T.grass = ctex(256, 256, g => {
    g.fillStyle = '#8fd17a'; g.fillRect(0, 0, 256, 256); const r = RNG(9);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() < .5 ? 'rgba(60,130,50,.18)' : 'rgba(255,255,255,.08)'; g.fillRect(r() * 256, r() * 256, 3, 3); }
  });
  T.walk = ctex(128, 128, g => { g.fillStyle = '#ddd6cb'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c9c1b4'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke(); });
  for (const k of ['road', 'grass', 'walk']) { T[k].wrapS = T[k].wrapT = THREE.RepeatWrapping; }
}
export function floorTex(c1, c2) {
  const t = ctex(128, 128, g => {
    g.fillStyle = c1; g.fillRect(0, 0, 128, 128); g.fillStyle = c2; g.fillRect(64, 0, 64, 64); g.fillRect(0, 64, 64, 64);
    g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); g.strokeRect(64, 0, 64, 64); g.strokeRect(0, 64, 64, 64);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function signTex(text, bg, fg = '#fff') {
  return ctex(1024, 160, g => {
    rr(g, 4, 4, 1016, 152, 40); g.fillStyle = bg; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = fg; g.font = 'bold 92px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 88);
  });
}
export function textTex(text, w = 256, h = 96, bg = '#ffffff', fg = '#333', size = 50) {
  return ctex(w, h, g => { rr(g, 2, 2, w - 4, h - 4, 18); g.fillStyle = bg; g.fill(); g.fillStyle = fg; g.font = `bold ${size}px "Baloo 2", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); });
}
