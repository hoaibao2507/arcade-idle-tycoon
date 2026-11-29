import { rr, W } from './core.js';

/* =====================================================================
   NAV GRID + A*
   ===================================================================== */
export class Nav {
  constructor(x0, z0, x1, z1, cs) {
    this.x0 = x0; this.z0 = z0; this.cs = cs; this.W = Math.ceil((x1 - x0) / cs); this.H = Math.ceil((z1 - z0) / cs);
    const N = this.W * this.H; this.b = new Uint8Array(N); this.g = new Float32Array(N); this.from = new Int32Array(N);
    this.seen = new Int32Array(N); this.closed = new Int32Array(N); this.stamp = 1; this.heap = new Int32Array(N * 4); this.hf = new Float32Array(N * 4);
  }
  reset() { this.b.fill(0); }
  addRect(x0, z0, x1, z1, pad) {
    const cs = this.cs;
    const i0 = Math.max(0, Math.floor((x0 - pad - this.x0) / cs)), i1 = Math.min(this.W - 1, Math.floor((x1 + pad - this.x0) / cs));
    const j0 = Math.max(0, Math.floor((z0 - pad - this.z0) / cs)), j1 = Math.min(this.H - 1, Math.floor((z1 + pad - this.z0) / cs));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = this.x0 + (i + .5) * cs, cz = this.z0 + (j + .5) * cs;
      if (cx >= x0 - pad && cx <= x1 + pad && cz >= z0 - pad && cz <= z1 + pad) this.b[j * this.W + i] = 1;
    }
  }
  ci(x) { return Math.floor((x - this.x0) / this.cs); } cj(z) { return Math.floor((z - this.z0) / this.cs); }
  ok(i, j) { return i >= 0 && j >= 0 && i < this.W && j < this.H && !this.b[j * this.W + i]; }
  okW(x, z) { return this.ok(this.ci(x), this.cj(z)); }
  nearest(i, j) {
    if (this.ok(i, j)) return [i, j];
    for (let r = 1; r < 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.abs(di) !== r && Math.abs(dj) !== r) continue; if (this.ok(i + di, j + dj)) return [i + di, j + dj];
    }
    return null;
  }
  los(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (this.cs * .35));
    for (let k = 1; k < n; k++) { const t = k / n; if (!this.okW(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  find(sx, sz, tx, tz) {
    const st = this.nearest(this.ci(sx), this.cj(sz)), gl = this.nearest(this.ci(tx), this.cj(tz));
    if (!st || !gl) return [{ x: tx, z: tz }];
    const W = this.W, start = st[1] * W + st[0], goal = gl[1] * W + gl[0], S = ++this.stamp;
    const heap = this.heap, hf = this.hf; let hn = 0;
    const push = (n, f) => { let i = hn++; heap[i] = n; hf[i] = f; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [hf[p], hf[i]] = [hf[i], hf[p]]; i = p; } };
    const pop = () => { const r = heap[0]; hn--; heap[0] = heap[hn]; hf[0] = hf[hn]; let i = 0; for (; ;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < hn && hf[l] < hf[m]) m = l; if (rr < hn && hf[rr] < hf[m]) m = rr; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [hf[m], hf[i]] = [hf[i], hf[m]]; i = m; } return r; };
    const gi = gl[0], gj = gl[1];
    const hh = (i, j) => { const dx = Math.abs(i - gi), dy = Math.abs(j - gj); return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy); };
    this.g[start] = 0; this.seen[start] = S; this.from[start] = -1; push(start, hh(st[0], st[1]));
    let found = false, iter = 0;
    while (hn > 0 && iter++ < 20000) {
      const cur = pop(); if (cur === goal) { found = true; break; }
      if (this.closed[cur] === S) continue; this.closed[cur] = S;
      const ci = cur % W, cj = (cur / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (!this.ok(ni, nj)) continue;
        if (di && dj && (!this.ok(ci + di, cj) || !this.ok(ci, cj + dj))) continue;
        const n = nj * W + ni; if (this.closed[n] === S) continue;
        const ng = this.g[cur] + (di && dj ? 1.4142 : 1);
        if (this.seen[n] !== S || ng < this.g[n]) { this.seen[n] = S; this.g[n] = ng; this.from[n] = cur; push(n, ng + hh(ni, nj)); }
      }
    }
    if (!found) return [{ x: tx, z: tz }];
    const cells = []; for (let c = goal; c !== -1; c = this.from[c]) cells.push(c); cells.reverse();
    const pts = [{ x: sx, z: sz }];
    for (const c of cells) pts.push({ x: this.x0 + (c % W + .5) * this.cs, z: this.z0 + (((c / W) | 0) + .5) * this.cs });
    if (this.okW(tx, tz)) pts.push({ x: tx, z: tz });
    // string pulling
    const out = []; let i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !this.los(pts[i].x, pts[i].z, pts[j].x, pts[j].z)) j--; out.push(pts[j]); i = j; }
    return out;
  }
}
