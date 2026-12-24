import type { Planet } from './planet';
import { R } from './planet';
import { angle, slerp, type V3 } from '../../core/math';

/** A* sobre a grade geodésica, com suavização de caminho por linha de visada. */
export class Nav {
  private g: Float32Array; private from: Int32Array; private stamp: Uint32Array; private closed: Uint32Array;
  private gen = 0;
  private hk: Float32Array; private hv: Int32Array; private hn = 0;
  constructor(private planet: Planet) {
    const n = planet.grid.count;
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Uint32Array(n); this.closed = new Uint32Array(n);
    this.hk = new Float32Array(n * 2); this.hv = new Int32Array(n * 2);
  }
  private push(k: number, v: number) {
    let i = this.hn++; const K = this.hk, V = this.hv;
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  private pop(): number {
    const K = this.hk, V = this.hv, top = V[0], n = --this.hn, k = K[n], v = V[n];
    let i = 0;
    for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; }
    K[i] = k; V[i] = v;
    return top;
  }

  /** Célula livre mais próxima (para tirar alguém de dentro de um obstáculo). */
  freeNear(d: V3, fill: number, max = 14): number {
    for (const c of this.planet.grid.within(d, max / R)) if (this.planet.passable(c, fill)) return c;
    return -1;
  }

  /** Caminho de `a` até ficar a no máximo `reach` unidades de `b`. Devolve pontos, ou null se não houver rota. */
  find(a: V3, b: V3, reach: number, fill: number): V3[] | null {
    const P = this.planet, grid = P.grid, pos = grid.pos;
    if (angle(a, b) * R <= reach) return [];
    let start = grid.cellAt(a);
    if (!P.passable(start, fill)) { const f = this.freeNear(a, fill); if (f < 0) return null; start = f; }
    const g = ++this.gen; this.hn = 0;
    this.g[start] = 0; this.stamp[start] = g; this.from[start] = -1;
    const hDist = (c: number) => { const dx = pos[c * 3] - b.x, dy = pos[c * 3 + 1] - b.y, dz = pos[c * 3 + 2] - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) * R; };
    this.push(hDist(start), start);
    let end = -1, guard = 0;
    while (this.hn && guard++ < 150000) {
      const c = this.pop();
      if (this.closed[c] === g) continue;
      this.closed[c] = g;
      if (hDist(c) <= reach) { end = c; break; }
      for (let k = 0; k < 6; k++) {
        const n = grid.nbr[c * 6 + k];
        if (n < 0 || this.closed[n] === g || !P.passable(n, fill)) continue;
        const dx = pos[c * 3] - pos[n * 3], dy = pos[c * 3 + 1] - pos[n * 3 + 1], dz = pos[c * 3 + 2] - pos[n * 3 + 2];
        const wet = P.depth(n, fill) > 0.05 ? 1.8 : 1;
        const w = this.g[c] + Math.sqrt(dx * dx + dy * dy + dz * dz) * R * wet + Math.abs(P.h[n] - P.h[c]) * 0.8;
        if (this.stamp[n] === g && w >= this.g[n]) continue;
        this.stamp[n] = g; this.g[n] = w; this.from[n] = c;
        this.push(w + hDist(n), n);
      }
    }
    if (end < 0) return null;
    const cells: number[] = [];
    for (let c = end; c >= 0; c = this.from[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => grid.dir(c));
    const out: V3[] = [];
    let cur = a, i = 0;
    while (i < pts.length - 1) {
      let j = Math.min(pts.length - 1, i + 28);
      while (j > i + 1 && !this.clear(cur, pts[j], fill)) j = i + Math.max(1, Math.floor((j - i) * 0.6));
      if (j <= i) j = i + 1;
      out.push(pts[j]); cur = pts[j]; i = j;
    }
    if (!out.length) out.push(pts[pts.length - 1]);
    return out;
  }
  private clear(a: V3, b: V3, fill: number): boolean {
    const L = angle(a, b) * R, n = Math.ceil(L / 0.7);
    for (let i = 1; i < n; i++) if (!this.planet.passable(this.planet.grid.cellAt(slerp(a, b, i / n)), fill)) return false;
    return true;
  }
}
