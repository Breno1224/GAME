import { Grid } from './grid';
import { Noise3, Rng, hash01 } from '../../core/rng';
import { angle, clamp, dot, lerp, offsetBearing, smoothstep, type V3 } from '../../core/math';
import type { CampaignDef, NodeType, PoiDef } from '../../data/campaigns/types';
import { carveFalls, type Fall } from './falls';

export const R = 150;
export const GRID_F = 128;
let sharedGrid: Grid | null = null;
export const getGrid = () => (sharedGrid ??= new Grid(GRID_F));

export interface NodeSeed { type: NodeType; cell: number; dir: V3; amount: number }
export interface PoiSite { def: PoiDef; dir: V3; cell: number }

const WATER_NONE = 0, WATER_SEA = 1, WATER_LAKE = 2, WATER_RIVER = 3;

/** Relevo, água e obstáculos do planeta. Gerado de forma determinística a partir da semente. */
export class Planet {
  readonly grid = getGrid();
  readonly h: Float32Array;
  readonly steep: Uint8Array;
  readonly obst: Uint8Array;
  /** Nível da água por célula: vazio, cheio, e janela de enchimento em função da hidrosfera (0–1). */
  private seaLow = 0;
  readonly wLow: Float32Array; readonly wHigh: Float32Array; readonly wT0: Float32Array; readonly wT1: Float32Array;
  readonly wKind: Uint8Array;
  /** Limiar (0–1) de vitalidade global a partir do qual cada célula reverdece. */
  readonly threshold: Float32Array;
  readonly contam: Float32Array;
  base!: V3;
  baseCell = 0;
  lake!: V3;
  pois: PoiSite[] = [];
  nodes: NodeSeed[] = [];
  /** Cachoeiras, da mais marcante para a menor. */
  falls: Fall[] = [];
  /** Construções de partidas antigas que impediram uma cachoeira de nascer. */
  kept: V3[] = [];
  /** Contador de alterações de relevo, para a malha saber quando atualizar. */
  dirtyCells = new Set<number>();
  private noise: Noise3;
  private noise2: Noise3;

  constructor(readonly def: CampaignDef, keep: V3[] = []) {
    const n = this.grid.count;
    this.h = new Float32Array(n);
    this.steep = new Uint8Array(n);
    this.obst = new Uint8Array(n);
    this.wLow = new Float32Array(n); this.wHigh = new Float32Array(n);
    this.wT0 = new Float32Array(n); this.wT1 = new Float32Array(n);
    this.wKind = new Uint8Array(n);
    this.threshold = new Float32Array(n);
    this.contam = new Float32Array(n);
    this.noise = new Noise3(def.gen.seed);
    this.noise2 = new Noise3(def.gen.seed ^ 0x5bd1e995);
    this.genHeights();
    this.genSea();
    this.pickBase();
    this.shapeBase();
    this.genWaters();
    this.placePois();
    this.computeSteep();
    this.scatter();
    this.genThreshold();
    ({ falls: this.falls, kept: this.kept } = carveFalls(this, keep));
  }

  // ---------------------------------------------------------------- consulta
  heightAt(d: V3): number { return this.grid.sample(this.h, d); }
  waterLevel(c: number, fill: number): number {
    return lerp(this.wLow[c], this.wHigh[c], smoothstep(this.wT0[c], this.wT1[c], fill));
  }
  depth(c: number, fill: number): number { return this.waterLevel(c, fill) - this.h[c]; }
  finalDepth(c: number): number { return this.wHigh[c] - this.h[c]; }
  passable(c: number, fill: number): boolean {
    return !this.steep[c] && !this.obst[c] && this.depth(c, fill) < 0.75;
  }
  slopeIn(d: V3, r: number): number {
    let lo = 1e9, hi = -1e9;
    for (const c of this.grid.within(d, r / R)) { const v = this.h[c]; if (v < lo) lo = v; if (v > hi) hi = v; }
    return hi - lo;
  }

  // ---------------------------------------------------------------- geração
  private genHeights() {
    const { land, mountain, terrace, craters, seed } = this.def.gen;
    const g = this.grid, N = this.noise, M = this.noise2;
    for (let i = 0; i < g.count; i++) {
      const p = g.dir(i);
      const warp = N.fbm(p, 2.1, 2) * 0.35;
      const q = { x: p.x + warp, y: p.y - warp * 0.7, z: p.z + warp * 0.5 };
      const c = N.fbm(q, 1.15, 4, 0.52) + land;
      let h = c < 0 ? -7.5 * smoothstep(0, 0.42, -c) : 3.4 * smoothstep(0, 0.35, c) + c * 3;
      const mm = smoothstep(0.02, 0.45, M.fbm(p, 1.7, 3)) * smoothstep(0.03, 0.22, c);
      h += mm * mountain * Math.pow(M.ridged(p, 3.1, 4), 1.6);
      h += N.fbm(p, 9, 3) * 0.7 + M.fbm(p, 24, 2) * 0.22;
      if (c > 0.02 && terrace > 0) {
        const step = 2.3, t = h / step, f = Math.floor(t), r = t - f;
        const mask = smoothstep(-0.12, 0.3, M.fbm(p, 4.2, 2)) * terrace;
        h = lerp(h, step * (f + smoothstep(0.38, 0.62, r)), mask);
      }
      this.h[i] = h;
    }
    const rng = new Rng(seed + 77);
    for (let k = 0; k < craters; k++) {
      const u = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - u * u);
      this.crater({ x: s * Math.cos(a), y: u, z: s * Math.sin(a) }, rng.range(4, 15));
    }
  }
  private crater(d: V3, r: number) {
    const g = this.grid;
    for (const c of g.within(d, (r * 1.7) / R)) {
      const t = (angle(g.dir(c), d) * R) / r;
      const bowl = t < 1 ? -(1 - t * t) * r * 0.2 : 0;
      const rim = Math.exp(-((t - 1.05) ** 2) * 16) * r * 0.11;
      this.h[c] += bowl + rim;
    }
  }
  private genSea() {
    const low = lerp(-7.2, 0, this.def.gen.dryFloor);
    this.seaLow = low; for (let i = 0; i < this.grid.count; i++) { this.wLow[i] = low; this.wHigh[i] = 0; this.wT0[i] = 0; this.wT1[i] = 1; this.wKind[i] = this.h[i] < 0 ? WATER_SEA : WATER_NONE; }
  }

  /** Procura um platô habitável, em latitude média, perto de um antigo litoral e com continente grande ao redor. */
  private pickBase() {
    const g = this.grid, rng = new Rng(this.def.gen.seed + 5);
    let best = -1e9;
    for (let k = 0; k < 900; k++) {
      const c = Math.floor(rng.next() * g.count), p = g.dir(c), h = this.h[c];
      if (h < 1.2 || h > 5 || Math.abs(p.y) > 0.62) continue;
      let sea = 0, land = 0, rough = 0, n = 0;
      for (const [rad, cnt] of [[14, 8], [30, 12], [55, 16], [90, 20], [135, 24], [180, 24]] as const) for (let j = 0; j < cnt; j++) {
        const hh = this.heightAt(offsetBearing(p, (j / cnt) * Math.PI * 2, rad / R)); n++;
        if (rad <= 30) { rough += Math.abs(hh - h); if (hh < 0.6) rough += 3; }
        if (hh < -0.5) { if (rad > 30 && rad < 100) sea++; } else land++;
      }
      const score = land / n * 34 - Math.abs(sea - 11) * 0.7 - rough * 0.34 + rng.next();
      if (score > best) { best = score; this.baseCell = c; }
    }
    this.base = g.dir(this.baseCell);
  }

  private shapeBase() {
    const g = this.grid, H = Math.max(2.4, this.h[this.baseCell]);
    for (const c of g.within(this.base, 62 / R)) {
      const p = g.dir(c), d = angle(p, this.base) * R;
      const k = 1 - smoothstep(26, 58, d + this.noise.fbm(p, 14, 2) * 9);
      const soft = H + this.noise.fbm(p, 12, 3) * 0.55;
      // A região inicial é aberta: suaviza penhascos sem apagar o relevo ao longe.
      this.h[c] = lerp(this.h[c], Math.max(soft, this.h[c] * 0.25 + soft * 0.75), k);
    }
  }

  private genWaters() {
    const g = this.grid, rng = new Rng(this.def.gen.seed + 11);
    // Lago vizinho à base, do lado mais baixo do terreno.
    let bestB = 0, bestH = 1e9;
    for (let j = 0; j < 24; j++) {
      const b = (j / 24) * Math.PI * 2;
      const hh = this.heightAt(offsetBearing(this.base, b, 60 / R)) + this.heightAt(offsetBearing(this.base, b, 36 / R));
      if (hh < bestH) { bestH = hh; bestB = b; }
    }
    this.lake = offsetBearing(this.base, bestB, 33 / R);
    const lakeCell = this.carveLake(this.lake, 11.5, 2.6);
    // Rio: das terras altas ao lago, e do lago ao mar.
    let src = -1, hi = -1e9;
    for (let j = 0; j < 220; j++) {
      const d = rng.range(58, 105), b = bestB + Math.PI + rng.range(-1.5, 1.5);
      const p = offsetBearing(this.base, b, d / R), c = g.cellAt(p), v = this.h[c] - d * 0.02;
      if (v > hi) { hi = v; src = c; }
    }
    this.carveRiver(src, (c) => c === lakeCell, this.lake, 0.12);
    const sea = this.nearestSea(this.lake);
    if (sea >= 0) this.carveRiver(lakeCell, (c) => c === sea, g.dir(sea), 0.3);
    // Outros rios e lagos pelo planeta, para a visão orbital.
    for (let k = 0, made = 0; k < 60 && made < 9; k++) {
      const c = Math.floor(rng.next() * g.count);
      if (this.h[c] < 3.2 || angle(g.dir(c), this.base) * R < 95) continue;
      if (made % 3 === 0) this.carveLake(offsetBearing(g.dir(c), rng.range(0, 6.28), 12 / R), rng.range(7, 13), 2.4);
      const s = this.nearestSea(g.dir(c));
      if (s >= 0) { this.carveRiver(c, (q) => q === s, g.dir(s), rng.range(0.25, 0.5)); made++; }
    }
    this.dilateWater();
  }
  private nearestSea(d: V3): number {
    const g = this.grid;
    for (const c of g.within(d, 150 / R)) if (this.h[c] < -1.2 && this.wKind[c] === WATER_SEA) return c;
    return -1;
  }
  private carveLake(d: V3, r: number, deep: number): number {
    const g = this.grid, center = g.cellAt(d);
    const ring: number[] = [];
    for (let j = 0; j < 20; j++) ring.push(this.heightAt(offsetBearing(d, (j / 20) * 6.283, (r * 1.15) / R)));
    ring.sort((a, b) => a - b);
    const level = Math.max(0.5, ring[4] - 0.35);
    for (const c of g.within(d, (r * 2) / R)) {
      const p = g.dir(c), dist = angle(p, d) * R;
      const rr = r * (1 + this.noise.fbm(p, 13, 2) * 0.42), t = dist / rr;
      if (t < 1) {
        const bed = level - deep * (1 - t * t) - 0.15;
        this.h[c] = Math.min(this.h[c], bed);
        this.wKind[c] = WATER_LAKE;
        this.wLow[c] = level - deep - 0.6; this.wHigh[c] = level; this.wT0[c] = 0.1; this.wT1[c] = 0.52;
      } else if (t < 1.6) {
        this.h[c] = lerp(Math.max(level + 0.35, Math.min(this.h[c], level + 1.4)), this.h[c], smoothstep(1.05, 1.6, t));
      }
    }
    return center;
  }
  private carveRiver(src: number, goal: (c: number) => boolean, to: V3, t0: number) {
    const g = this.grid, h = this.h;
    // Dijkstra guiado: descer é barato, subir é caro.
    const cost = new Map<number, number>([[src, 0]]), from = new Map<number, number>();
    const heap: [number, number][] = [[0, src]];
    const push = (k: number, v: number) => { heap.push([k, v]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    let end = -1, guard = 0;
    while (heap.length && guard++ < 60000) {
      const [, c] = pop();
      if (goal(c)) { end = c; break; }
      const base = cost.get(c)!;
      for (let k = 0; k < 6; k++) {
        const n = g.nbr[c * 6 + k]; if (n < 0) continue;
        const up = Math.max(0, h[n] - h[c]);
        const near = angle(g.dir(n), this.base) * R < 21 ? 14 : 0;
        const w = base + 1 + up * 6 + near + hash01(n, 3) * 1.6;
        if (w < (cost.get(n) ?? 1e9)) { cost.set(n, w); from.set(n, c); push(w + angle(g.dir(n), to) * R * 0.65, n); }
      }
    }
    if (end < 0) return;
    const path = [end]; while (path[path.length - 1] !== src) path.push(from.get(path[path.length - 1])!); path.reverse();
    // Alturas originais: escavar uma célula não pode rebaixar o leito da próxima.
    const h0 = path.map((c) => h[c]);
    let bed = h0[0] - 0.4;
    const L = path.length;
    path.forEach((c, i) => {
      if (this.wKind[c] === WATER_LAKE) { bed = Math.min(bed, this.wHigh[c] - 0.6); return; }
      bed = Math.min(bed, h0[i] - 0.85);
      const width = 1.7 + (i / L) * 1.5;
      const p = g.dir(c), t = t0 + (i / L) * 0.22;
      for (const n of g.within(p, (width * 2.3) / R)) {
        if (this.wKind[n] === WATER_LAKE) continue;
        const d = angle(g.dir(n), p) * R, k = smoothstep(width, width * 2.3, d);
        const target = lerp(bed, Math.max(bed + 0.9, h[n]), k);
        if (target < h[n]) h[n] = target;
        if (d < width * 1.25 && bed > -0.2) {
          if (this.wKind[n] !== WATER_RIVER || bed + 0.42 < this.wHigh[n]) {
            this.wKind[n] = WATER_RIVER; this.wLow[n] = bed - 0.5; this.wHigh[n] = bed + 0.42; this.wT0[n] = t; this.wT1[n] = t + 0.16;
          }
        }
      }
    });
  }
  /** Estende o nível de cada corpo d'água às células vizinhas, para margens sem falhas na malha. */
  private dilateWater() {
    const g = this.grid;
    // Onde outro braço cavou mais fundo depois, a lâmina antiga ficaria suspensa: ali vale o nível do mar.
    for (let i = 0; i < g.count; i++) if (this.wKind[i] === WATER_RIVER && this.h[i] < 0 && this.wHigh[i] - this.h[i] > 1.5) { this.wLow[i] = this.seaLow; this.wHigh[i] = 0; this.wT0[i] = 0; this.wT1[i] = 1; this.wKind[i] = WATER_SEA; }
    let edge: number[] = [];
    for (let i = 0; i < g.count; i++) if (this.wKind[i] >= WATER_LAKE) edge.push(i);
    const seen = new Set(edge);
    for (let ring = 0; ring < 2; ring++) {
      const next: number[] = [];
      for (const c of edge) for (let k = 0; k < 6; k++) {
        const n = g.nbr[c * 6 + k];
        if (n < 0 || seen.has(n) || this.h[n] < 0) continue;
        seen.add(n); next.push(n);
        this.wLow[n] = this.wLow[c]; this.wHigh[n] = Math.min(this.wHigh[c], this.h[n] - 0.02); this.wT0[n] = this.wT0[c]; this.wT1[n] = this.wT1[c];
      }
      edge = next;
    }
  }

  computeSteep(cells?: Iterable<number>) {
    const g = this.grid, h = this.h;
    const one = (i: number) => {
      let m = 0;
      for (let k = 0; k < 6; k++) { const n = g.nbr[i * 6 + k]; if (n >= 0) { const d = Math.abs(h[n] - h[i]); if (d > m) m = d; } }
      this.steep[i] = m > 1.35 ? 1 : 0;
    };
    if (cells) for (const c of cells) one(c); else for (let i = 0; i < g.count; i++) one(i);
  }

  /** Células alcançáveis a pé a partir da base com os oceanos já restaurados. */
  private reachable(): Uint8Array {
    const g = this.grid, seen = new Uint8Array(g.count), q = [this.baseCell];
    seen[this.baseCell] = 1;
    for (let i = 0; i < q.length; i++) for (let k = 0; k < 6; k++) {
      const n = g.nbr[q[i] * 6 + k];
      if (n < 0 || seen[n] || this.steep[n] || this.finalDepth(n) > 0.6) continue;
      seen[n] = 1; q.push(n);
    }
    return seen;
  }
  reach!: Uint8Array;

  private placePois() {
    this.computeSteep();
    const g = this.grid, reach = this.reachable();
    for (const def of this.def.pois) {
      const want = offsetBearing(this.base, (def.bearing * Math.PI) / 180, def.dist / R);
      let best = -1, bs = 1e9;
      for (const c of g.within(want, 42 / R)) {
        if (!reach[c] || this.finalDepth(c) > -0.5) continue;
        const p = g.dir(c);
        if (this.pois.some((o) => angle(o.dir, p) * R < 20)) continue;
        const dBase = angle(p, this.base) * R;
        if (dBase < 24) continue;
        const s = angle(p, want) * R + Math.abs(dBase - def.dist) * 0.6 + (this.steep[c] ? 50 : 0) + hash01(c, 9) * 2;
        if (s < bs) { bs = s; best = c; }
      }
      if (best < 0) { // relevo desfavorável: usa o ponto alcançável mais próximo
        for (let c = 0; c < g.count; c += 3) if (reach[c] && this.finalDepth(c) < -0.5) {
          const p = g.dir(c); if (this.pois.some((o) => angle(o.dir, p) * R < 20) || angle(p, this.base) * R < 26) continue;
          const s = angle(p, want); if (s < bs) { bs = s; best = c; }
        }
      }
      const dir = g.dir(best);
      this.pois.push({ def, dir, cell: best });
      this.flatten(dir, def.radius ?? 5);
    }
    this.computeSteep();
    this.reach = this.reachable();
  }

  /** Nivela o terreno sob uma construção, com transição suave nas bordas. */
  flatten(d: V3, r: number, height?: number): number {
    const g = this.grid, cells = [...g.within(d, (r * 1.9 + 1.5) / R)];
    let H = height;
    if (H === undefined) { let s = 0, n = 0; for (const c of cells) if (angle(g.dir(c), d) * R <= r) { s += this.h[c]; n++; } H = n ? s / n : this.heightAt(d); }
    for (const c of cells) {
      const k = 1 - smoothstep(r + 0.9, r * 1.9 + 1.5, angle(g.dir(c), d) * R);
      if (this.wKind[c] >= WATER_LAKE && k < 0.9) continue;
      this.h[c] = lerp(this.h[c], H, k);
      this.dirtyCells.add(c);
    }
    this.computeSteep(cells);
    return H;
  }

  private scatter() {
    const g = this.grid, rng = new Rng(this.def.gen.seed + 31), spec = this.def.nodes;
    const used: { d: V3; r: number }[] = [{ d: this.base, r: 7 }, ...this.pois.map((p) => ({ d: p.dir, r: (p.def.radius ?? 5) + 2 }))];
    const size: Record<NodeType, number> = { tree: 1.3, bush: 1, rock: 1.7, sand: 2, soil: 1.8, iron: 2.2, copper: 2.2, aluminum: 2.2, silicon: 2.2, coal: 2.2, crystal: 2, scrap: 2, puddle: 1.6, ice: 1.8 };
    const base: Record<NodeType, number> = { tree: 12, bush: 8, rock: 40, sand: 240, soil: 220, iron: 460, copper: 380, aluminum: 340, silicon: 360, coal: 420, crystal: 60, scrap: 16, puddle: 40, ice: 60 };
    const tryAt = (type: NodeType, p: V3, loose = false): boolean => {
      const c = g.cellAt(p);
      if (!this.reach[c] || this.steep[c] || this.finalDepth(c) > -0.25) return false;
      const r = size[type];
      for (const u of used) { const lim = (u.r + r * (loose ? 0.6 : 1)) / R; if (Math.abs(u.d.x - p.x) < lim * 1.5 && angle(u.d, p) < lim) return false; }
      used.push({ d: p, r });
      this.nodes.push({ type, cell: c, dir: p, amount: Math.round(base[type] * spec.amount * rng.range(0.85, 1.2)) });
      return true;
    };
    const ring = (type: NodeType, n: number, r0: number, r1: number) => {
      for (let i = 0, t = 0; i < n && t < n * 80; t++) if (tryAt(type, offsetBearing(this.base, rng.range(0, 6.2832), rng.range(r0, r1) / R))) i++;
    };
    const near = spec.near;
    // As jazidas têm prioridade de posição; árvores e arbustos preenchem o resto.
    ring('scrap', near.scrap ?? 0, 9, 24);
    for (const t of ['iron', 'copper', 'coal', 'silicon', 'aluminum', 'sand', 'soil'] as NodeType[]) {
      const n = near[t] ?? 0;
      ring(t, Math.ceil(n / 2), 17, 30); ring(t, Math.floor(n / 2), 28, 46);
    }
    ring('crystal', near.crystal ?? 0, 48, 80);
    ring('puddle', near.puddle ?? 0, 14, 40); ring('ice', near.ice ?? 0, 13, 40);
    ring('rock', near.rock ?? 0, 10, 46);
    // Bosques mortos em grupos.
    const clump = (type: NodeType, n: number, r0: number, r1: number, per: number) => {
      for (let i = 0, t = 0; i < n && t < 600; t++) {
        const c = offsetBearing(this.base, rng.range(0, 6.2832), rng.range(r0, r1) / R);
        for (let k = 0; k < per && i < n; k++) if (tryAt(type, offsetBearing(c, rng.range(0, 6.28), (rng.next() * 6.5) / R), true)) i++;
      }
    };
    clump('tree', near.tree ?? 0, 11, 48, 5);
    clump('bush', near.bush ?? 0, 9, 46, 4);
    for (const [t, n] of Object.entries(spec.far) as [NodeType, number][]) for (let i = 0, k = 0; i < n && k < n * 30; k++) {
      const c = Math.floor(rng.next() * g.count), p = g.dir(c);
      if (angle(p, this.base) * R < 46) continue;
      if (tryAt(t, p)) i++;
    }
  }

  private genThreshold() {
    const g = this.grid, N = this.noise2;
    for (let i = 0; i < g.count; i++) {
      const p = g.dir(i), d = angle(p, this.base) / Math.PI;
      const alt = clamp(this.h[i] / 14);
      const patch = N.fbm(p, 3.4, 3) * 0.5 + 0.5, fine = N.fbm(p, 15, 2) * 0.5 + 0.5;
      this.threshold[i] = clamp(0.06 + patch * 0.42 + fine * 0.14 + Math.min(1, d * 1.5) * 0.24 + alt * alt * 0.5 + Math.pow(Math.abs(p.y), 6) * 0.35, 0.05, 1.3);
      this.contam[i] = smoothstep(0.18, 0.5, N.fbm(p, 5.2, 3));
    }
  }
}
export const dotDir = dot;
