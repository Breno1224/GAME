import type { V3 } from './math';

/** Gerador determinístico (mulberry32) com estado serializável. */
export class Rng {
  constructor(public s: number) { this.s = s >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p: number): boolean { return this.next() < p; }
}

/** Hash inteiro -> [0,1), para variação estável por célula. */
export const hash01 = (n: number, salt = 0): number => {
  let t = (Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(salt + 1, 0xc2b2ae35)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d);
  t = Math.imul(t ^ (t >>> 12), 0x297a2d39);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
};

const G3 = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];

/** Ruído simplex 3D com semente. */
export class Noise3 {
  private perm = new Uint8Array(512);
  constructor(seed: number) {
    const r = new Rng(seed);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }
  at(x: number, y: number, z: number): number {
    const P = this.perm;
    const s = (x + y + z) / 3;
    const i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) / 6;
    const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0;
    const c = (dx: number, dy: number, dz: number, h: number) => {
      let q = 0.6 - dx * dx - dy * dy - dz * dz;
      if (q <= 0) return;
      const g = (h % 12) * 3;
      q *= q;
      n += q * q * (G3[g] * dx + G3[g + 1] * dy + G3[g + 2] * dz);
    };
    c(x0, y0, z0, P[ii + P[jj + P[kk]]]);
    c(x0 - i1 + 1 / 6, y0 - j1 + 1 / 6, z0 - k1 + 1 / 6, P[ii + i1 + P[jj + j1 + P[kk + k1]]]);
    c(x0 - i2 + 1 / 3, y0 - j2 + 1 / 3, z0 - k2 + 1 / 3, P[ii + i2 + P[jj + j2 + P[kk + k2]]]);
    c(x0 - 0.5, y0 - 0.5, z0 - 0.5, P[ii + 1 + P[jj + 1 + P[kk + 1]]]);
    return 32 * n;
  }
  fbm(p: V3, freq: number, oct: number, gain = 0.5, lac = 2.03): number {
    let a = 1, f = freq, s = 0, m = 0;
    for (let i = 0; i < oct; i++) { s += a * this.at(p.x * f + i * 17.3, p.y * f - i * 9.1, p.z * f + i * 5.7); m += a; a *= gain; f *= lac; }
    return s / m;
  }
  ridged(p: V3, freq: number, oct: number): number {
    let a = 1, f = freq, s = 0, m = 0;
    for (let i = 0; i < oct; i++) {
      const n = 1 - Math.abs(this.at(p.x * f - i * 11.9, p.y * f + i * 3.3, p.z * f + i * 23.1));
      s += a * n * n; m += a; a *= 0.5; f *= 2.07;
    }
    return s / m;
  }
}
