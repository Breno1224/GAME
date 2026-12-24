import { norm, cross, dot, type V3 } from '../../core/math';

const T = (1 + Math.sqrt(5)) / 2;
const RAW = [[-1,T,0],[1,T,0],[-1,-T,0],[1,-T,0],[0,-1,T],[0,1,T],[0,-1,-T],[0,1,-T],[T,0,-1],[T,0,1],[-T,0,-1],[-T,0,1]];
export const ICO_VERTS: V3[] = RAW.map(([x, y, z]) => norm({ x, y, z }));
export const ICO_FACES = [
  [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
  [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1],
];

export interface Loc { a: number; b: number; c: number; wa: number; wb: number; wc: number; cell: number }

/**
 * Grade geodésica (icosaedro subdividido). A mesma grade serve para relevo, navegação,
 * restauração e malha 3D; por isso o que a simulação sabe é exatamente o que se vê.
 */
export class Grid {
  readonly f: number;
  readonly count: number;
  readonly pos: Float32Array;
  readonly nbr: Int32Array;
  readonly faceIdx: Int32Array[] = [];
  private inv: number[][] = [];
  private centers: V3[] = [];

  constructor(f: number) {
    this.f = f;
    this.count = 10 * f * f + 2;
    this.pos = new Float32Array(this.count * 3);
    this.nbr = new Int32Array(this.count * 6).fill(-1);
    let next = 12;
    for (let i = 0; i < 12; i++) this.setPos(i, ICO_VERTS[i]);
    const edges = new Map<number, Int32Array>();
    const edge = (a: number, b: number, k: number): number => {
      const lo = Math.min(a, b), hi = Math.max(a, b), key = lo * 16 + hi;
      let arr = edges.get(key);
      if (!arr) {
        arr = new Int32Array(f - 1);
        for (let i = 1; i < f; i++) {
          const A = ICO_VERTS[lo], B = ICO_VERTS[hi], id = next++;
          this.setPos(id, norm({ x: A.x * (f - i) + B.x * i, y: A.y * (f - i) + B.y * i, z: A.z * (f - i) + B.z * i }));
          arr[i - 1] = id;
        }
        edges.set(key, arr);
      }
      return a === lo ? arr[k - 1] : arr[f - k - 1];
    };
    ICO_FACES.forEach(([a, b, c]) => {
      const A = ICO_VERTS[a], B = ICO_VERTS[b], C = ICO_VERTS[c];
      const idx = new Int32Array(((f + 1) * (f + 2)) / 2);
      for (let j = 0; j <= f; j++) for (let i = 0; i <= f - j; i++) {
        const k = f - i - j;
        let id: number;
        if (k === f) id = a; else if (i === f) id = b; else if (j === f) id = c;
        else if (j === 0) id = edge(a, b, i);
        else if (i === 0) id = edge(a, c, j);
        else if (k === 0) id = edge(b, c, j);
        else {
          id = next++;
          this.setPos(id, norm({ x: A.x * k + B.x * i + C.x * j, y: A.y * k + B.y * i + C.y * j, z: A.z * k + B.z * i + C.z * j }));
        }
        idx[this.tri(i, j)] = id;
      }
      this.faceIdx.push(idx);
      this.centers.push(norm({ x: A.x + B.x + C.x, y: A.y + B.y + C.y, z: A.z + B.z + C.z }));
      // Inversa de [A B C]: leva uma direção às coordenadas baricêntricas da face.
      const bc = cross(B, C), ca = cross(C, A), ab = cross(A, B), det = dot(A, bc);
      this.inv.push([bc.x, bc.y, bc.z, ca.x, ca.y, ca.z, ab.x, ab.y, ab.z].map((v) => v / det));
    });
    const link = (a: number, b: number) => {
      for (let k = 0; k < 6; k++) { const q = this.nbr[a * 6 + k]; if (q === b) return; if (q === -1) { this.nbr[a * 6 + k] = b; return; } }
    };
    for (const idx of this.faceIdx) for (let j = 0; j < f; j++) for (let i = 0; i < f - j; i++) {
      const p = idx[this.tri(i, j)], q = idx[this.tri(i + 1, j)], r = idx[this.tri(i, j + 1)];
      link(p, q); link(q, p); link(p, r); link(r, p); link(q, r); link(r, q);
    }
  }

  tri(i: number, j: number): number { return j * (this.f + 1) - (j * (j - 1)) / 2 + i; }
  private setPos(i: number, p: V3) { this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z; }
  dir(i: number): V3 { return { x: this.pos[i * 3], y: this.pos[i * 3 + 1], z: this.pos[i * 3 + 2] }; }

  /** Triângulo da grade que contém a direção `d`, com pesos baricêntricos. */
  locate(d: V3): Loc {
    let face = 0, best = -2;
    for (let i = 0; i < 20; i++) { const c = this.centers[i], q = c.x * d.x + c.y * d.y + c.z * d.z; if (q > best) { best = q; face = i; } }
    const m = this.inv[face], f = this.f;
    const ka = m[0] * d.x + m[1] * d.y + m[2] * d.z;
    const kb = m[3] * d.x + m[4] * d.y + m[5] * d.z;
    const kc = m[6] * d.x + m[7] * d.y + m[8] * d.z;
    const s = f / (ka + kb + kc);
    let u = kb * s, v = kc * s;
    u = u < 0 ? 0 : u > f ? f : u; v = v < 0 ? 0 : v > f - u ? f - u : v;
    let i = Math.floor(u), j = Math.floor(v);
    if (i + j >= f) { if (i > 0 && u - i <= v - j) i--; else if (j > 0) j--; else i--; }
    const fu = u - i, fv = v - j, idx = this.faceIdx[face];
    let a, b, c, wa, wb, wc;
    if (fu + fv <= 1 || i + j + 2 > f) {
      a = idx[this.tri(i, j)]; b = idx[this.tri(i + 1, j)]; c = idx[this.tri(i, j + 1)];
      wa = 1 - fu - fv; wb = fu; wc = fv;
    } else {
      a = idx[this.tri(i + 1, j + 1)]; b = idx[this.tri(i, j + 1)]; c = idx[this.tri(i + 1, j)];
      wa = fu + fv - 1; wb = 1 - fu; wc = 1 - fv;
    }
    const cell = wa >= wb && wa >= wc ? a : wb >= wc ? b : c;
    return { a, b, c, wa, wb, wc, cell };
  }
  cellAt(d: V3): number { return this.locate(d).cell; }
  sample(field: ArrayLike<number>, d: V3): number {
    const l = this.locate(d);
    return field[l.a] * l.wa + field[l.b] * l.wb + field[l.c] * l.wc;
  }

  private stamp = new Uint32Array(0);
  private gen = 0;
  /** Células a até `ang` radianos de `d` (busca em largura pela vizinhança). */
  within(d: V3, ang: number, out: number[] = []): number[] {
    if (!this.stamp.length) this.stamp = new Uint32Array(this.count);
    const g = ++this.gen, P = this.pos, minDot = Math.cos(ang);
    out.length = 0;
    const s = this.cellAt(d);
    this.stamp[s] = g; out.push(s);
    for (let h = 0; h < out.length; h++) {
      const c = out[h];
      for (let k = 0; k < 6; k++) {
        const n = this.nbr[c * 6 + k];
        if (n < 0 || this.stamp[n] === g) continue;
        this.stamp[n] = g;
        if (P[n * 3] * d.x + P[n * 3 + 1] * d.y + P[n * 3 + 2] * d.z >= minDot) out.push(n);
      }
    }
    return out;
  }
}
