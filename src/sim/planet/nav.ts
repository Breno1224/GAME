import type { Planet } from './planet';
import { R } from './planet';
import { angle, slerp, type V3 } from '../../core/math';

/** A* sobre a grade geodésica, com suavização de caminho por linha de visada. */
export class Nav {
  private g: Float32Array; private from: Int32Array; private stamp: Uint32Array; private closed: Uint32Array;
  private gen = 0;
  private hk: Float32Array; private hv: Int32Array; private hn = 0;
  /** `sea`: em vez de terra firme, procura caminho por água funda (barcos). `frozen` diz quais células ainda são gelo. */
  constructor(private planet: Planet, private sea = false, private frozen: ((c: number) => boolean) | null = null) {
    const n = planet.grid.count;
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Uint32Array(n); this.closed = new Uint32Array(n);
    this.hk = new Float32Array(n * 2); this.hv = new Int32Array(n * 2);
  }
  /** Água (0 seco, 1 raso, 2 fundo) e região ligada por terra, refeitos quando a água ou as construções mudam. */
  /** Gelo firme sobre um lago: quem anda passa por cima. */ iced: ((c: number) => boolean) | null = null; private iceWas = false;
  private wet: Uint8Array | null = null; /** No mar: células encostadas no raso ou no gelo. */ private rim: Uint8Array | null = null; private zone: Int32Array | null = null; private fill = -9; private ver = -1;
  private open(c: number) { return this.sea ? this.wet![c] === 2 : !this.planet.steep[c] && !this.planet.obst[c] && this.wet![c] < 2; }
  /** Refaz o mapa de água e devolve a região da célula (0 = fechada). */
  region(c: number, fill: number, ver = 0) { this.refresh(fill, ver); return this.zone![c]; }
  /** Tamanho de cada região, para separar poça de mar. */
  sizes(): number[] { if (!this.count.length) for (const z of this.zone!) if (z) this.count[z] = (this.count[z] ?? 0) + 1; return this.count; }
  private count: number[] = [];
  private refresh(fill: number, ver: number) {
    if (this.wet && Math.abs(fill - this.fill) < 0.002 && ver === this.ver) return;
    const P = this.planet, n = P.grid.count, wet = (this.wet ??= new Uint8Array(n)), zone = (this.zone ??= new Int32Array(n));
    const ice = !this.sea && !!this.iced?.(P.grid.cellAt(P.lake)); if (Math.abs(fill - this.fill) >= 0.002 || (this.sea && ver !== this.ver) || ice !== this.iceWas) { this.iceWas = ice; this.fill = fill; for (let c = 0; c < n; c++) { const d = P.wHigh[c] <= P.h[c] ? 0 : P.depth(c, fill); wet[c] = d >= 0.75 ? 2 : d > 0.05 ? 1 : 0; if ((this.sea && this.frozen?.(c)) || (ice && this.iced!(c))) wet[c] = 0; } }
    if (this.sea) { const rim = (this.rim ??= new Uint8Array(n)), nb = P.grid.nbr; for (let c = 0; c < n; c++) { rim[c] = 0; if (this.open(c)) for (let k = 0; k < 6; k++) { const m = nb[c * 6 + k]; if (m >= 0 && !this.open(m)) { rim[c] = 1; break; } } } }
    this.ver = ver; this.count = []; zone.fill(0); const q = this.from, nbr = P.grid.nbr; let id = 0;
    for (let i = 0; i < n; i++) {
      if (zone[i] || !this.open(i)) continue;
      let head = 0, tail = 0; q[tail++] = i; zone[i] = ++id;
      while (head < tail) { const c = q[head++]; for (let k = 0; k < 6; k++) { const m = nbr[c * 6 + k]; if (m >= 0 && !zone[m] && this.open(m)) { zone[m] = id; q[tail++] = m; } } }
    }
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
  find(a: V3, b: V3, reach: number, fill: number, ver = 0): V3[] | null {
    const P = this.planet, grid = P.grid, pos = grid.pos;
    if (angle(a, b) * R <= reach) return [];
    let start = grid.cellAt(a);
    this.refresh(fill, ver);
    if (!this.open(start)) { const f = grid.within(a, 14 / R).find((c) => this.open(c)); if (f === undefined) return null; start = f; }
    // Sem ligação por terra, nem procura. Com caminho livre e seco à vista, vai direto.
    const z = this.zone![start], own = grid.cellAt(b), goals = grid.within(b, (reach + 0.6) / R).filter((c) => this.zone![c] === z); if (this.zone![own] === z) goals.push(own); if (!goals.length) return null;
    const L = angle(a, b) * R; if (L < 70) { const stop = slerp(a, b, Math.max(0, (L - reach * 0.96) / L)); if (this.open(grid.cellAt(stop)) && this.clear(a, stop, true)) return [stop]; }
    const g = ++this.gen; this.hn = 0;
    this.g[start] = 0; this.stamp[start] = g; this.from[start] = -1;
    const hDist = (c: number) => { const dx = pos[c * 3] - b.x, dy = pos[c * 3 + 1] - b.y, dz = pos[c * 3 + 2] - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) * R; };
    // A folga pode ser menor que uma célula: aí vale chegar à célula aberta mais próxima, senão a procura varreria o planeta à toa.
    const lim = Math.max(reach, Math.min(...goals.map(hDist)) + 1e-4);
    this.push(hDist(start), start);
    let end = -1, guard = 0;
    while (this.hn && guard++ < 150000) {
      const c = this.pop();
      if (this.closed[c] === g) continue;
      this.closed[c] = g;
      if (hDist(c) <= lim) { end = c; break; }
      for (let k = 0; k < 6; k++) {
        const n = grid.nbr[c * 6 + k];
        if (n < 0 || this.closed[n] === g || !this.open(n)) continue;
        const dx = pos[c * 3] - pos[n * 3], dy = pos[c * 3 + 1] - pos[n * 3 + 1], dz = pos[c * 3 + 2] - pos[n * 3 + 2];
        const wet = this.wet![n] ? (this.rim?.[n] ? 3.4 : 1.8) : 1;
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
      while (j > i + 1 && !this.clear(cur, pts[j])) j = i + Math.max(1, Math.floor((j - i) * 0.6));
      if (j <= i) j = i + 1;
      out.push(pts[j]); cur = pts[j]; i = j;
    }
    if (!out.length) out.push(pts[pts.length - 1]);
    if (lim > reach && this.zone![own] === z && this.clear(out[out.length - 1], b)) out.push(b);
    return out;
  }
  private clear(a: V3, b: V3, dry = false): boolean {
    const L = angle(a, b) * R, n = Math.ceil(L / 0.7), g = this.planet.grid;
    for (let i = 1; i < n; i++) { const c = g.cellAt(slerp(a, b, i / n)); if (!this.open(c) || (dry && this.wet![c])) return false; }
    return true;
  }
}
