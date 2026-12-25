import { clamp, lerp, smoothstep } from '../core/math';
import { hash01 } from '../core/rng';
import type { Sim } from '../sim/sim';
import type { Snap } from '../sim/state';
import { MAP_H, MAP_W, unpackLife } from '../sim/systems/evolution';
import { meltOf } from '../sim/systems/ice';

/** Globo pequeno pintado em 2D a partir dos retratos guardados na partida: terreno, água, verde e gelo de cada momento. */
const TW = 256, TH = 128;
/** Inclinação do globo em relação a quem olha. */
export const TILT = 0.32;
const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export interface Frame { env: Record<string, number>; rest: number; life: Float32Array }
export const frameOf = (s: Snap): Frame => ({ env: s.env, rest: s.rest, life: unpackLife(s.life) });
export function blend(a: Frame, b: Frame, k: number): Frame {
  if (k <= 0) return a; if (k >= 1) return b; const env: Record<string, number> = {}; for (const i of Object.keys(b.env)) env[i] = lerp(a.env[i] ?? b.env[i], b.env[i], k);
  const life = new Float32Array(a.life.length); for (let i = 0; i < life.length; i++) life[i] = lerp(a.life[i], b.life[i], k); return { env, rest: lerp(a.rest, b.rest, k), life };
}
function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), w = s(z - zi), h = (a: number, b: number, c: number) => hash01((xi + a) * 73 + (yi + b) * 179 + (zi + c) * 283 + 5000, 7);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
export class Globe {
  private cell = new Int32Array(TW * TH); private dust = new Float32Array(TW * TH); private cloud = new Float32Array(TW * TH);
  private lon!: Float32Array; private lat!: Float32Array; private lit!: Float32Array; private rim!: Float32Array; private alpha!: Uint8ClampedArray; private im!: ImageData; private pal: Record<string, number[]>;
  constructor(private sim: Sim, readonly size: number) {
    const g = sim.planet.grid, L = sim.def.look; this.pal = Object.fromEntries((['dirtA', 'dirtB', 'grassA', 'forest', 'waterDead', 'waterAlive', 'seabed', 'limbDead', 'limbAlive'] as const).map((k) => [k, hex(L[k])]));
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const la = Math.PI * (0.5 - (y + 0.5) / TH), lo = 2 * Math.PI * ((x + 0.5) / TW), c = Math.cos(la), d = { x: Math.cos(lo) * c, y: Math.sin(la), z: Math.sin(lo) * c }, i = y * TW + x; this.cell[i] = g.cellAt(d);
      this.dust[i] = noise(d.x * 7 + 20, d.y * 7 + 20, d.z * 7 + 20) - 0.5; this.cloud[i] = noise(d.x * 3 + 9, d.y * 5.5 + 9, d.z * 3 + 9) * 0.65 + noise(d.x * 8 + 30, d.y * 12 + 30, d.z * 8 + 30) * 0.35;
    }
    const n = size, r = n / 2 - 2, ct = Math.cos(TILT), st = Math.sin(TILT); this.lon = new Float32Array(n * n); this.lat = new Float32Array(n * n).fill(-1); this.lit = new Float32Array(n * n); this.rim = new Float32Array(n * n); this.alpha = new Uint8ClampedArray(n * n); this.im = new ImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = (x + 0.5 - n / 2) / r, Y = (n / 2 - y - 0.5) / r, q = X * X + Y * Y, i = y * n + x; if (q > 1.02) continue; const Z = Math.sqrt(Math.max(0, 1 - q)), y2 = Y * ct + Z * st * 0.999, z2 = Z * ct - Y * st;
      this.lat[i] = clamp((0.5 - Math.asin(clamp(y2, -1, 1)) / Math.PI) * TH - 0.5, 0, TH - 1.001); this.lon[i] = (Math.atan2(X, z2) / (2 * Math.PI) + 1) * TW;
      this.lit[i] = 0.2 + 0.95 * smoothstep(-0.15, 0.85, X * -0.42 + Y * 0.42 + Z * 0.8); this.rim[i] = Math.pow(1 - Z, 2.4); this.alpha[i] = Math.round(255 * clamp((1 - Math.sqrt(q)) * r + 0.5));
    }
  }
  /** Cores de cada ponto do planeta em um momento. */
  texture(f: Frame): Uint8ClampedArray {
    const S = this.sim, P = S.planet, out = new Uint8ClampedArray(TW * TH * 3), p = this.pal, fill = f.env.hydro / 100, wq = f.env.waterQ / 100, g = S.ice ? meltOf(f.env.temp) : 1, cl = clamp(f.env.hydro / 90) * 0.75, c = [0, 0, 0], to = (q: number[], k: number) => { for (let j = 0; j < 3; j++) c[j] += (q[j] - c[j]) * k; };
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const i = y * TW + x, k = this.cell[i], h = P.h[k], dep = P.depth(k, fill), wet = dep > 0.05;
      const mx = (x + 0.5) * (MAP_W / TW) - 0.5, my = clamp((y + 0.5) * (MAP_H / TH) - 0.5, 0, MAP_H - 1), x0 = (Math.floor(mx) + MAP_W) % MAP_W, x1 = (x0 + 1) % MAP_W, y0 = Math.floor(my), y1 = Math.min(MAP_H - 1, y0 + 1), u = mx - Math.floor(mx), v = my - y0, life = lerp(lerp(f.life[y0 * MAP_W + x0], f.life[y0 * MAP_W + x1], u), lerp(f.life[y1 * MAP_W + x0], f.life[y1 * MAP_W + x1], u), v);
      if (wet) { c[0] = p.waterDead[0]; c[1] = p.waterDead[1]; c[2] = p.waterDead[2]; to(p.waterAlive, wq); to([8, 34, 58], Math.min(0.45, dep * 0.08)); }
      else { const a = h < 0 ? p.seabed : p.dirtA; c[0] = a[0]; c[1] = a[1]; c[2] = a[2]; if (h >= 0) to(p.dirtB, clamp(h / 9)); if (life > 0.03) { to(p.grassA, Math.min(1, life * 1.5)); to(p.forest, smoothstep(0.35, 0.9, life + this.dust[i] * 0.5) * 0.85); } }
      if (S.ice) { const m = smoothstep(-0.03, 0.03, g - S.ice.cold[k]); if (m < 1) to(wet || h < 0 ? [168, 205, 226] : [232, 240, 247], (1 - m) * 0.95); }
      const s = 1 + this.dust[i] * 0.34 + clamp(h / 30, -0.1, 0.14); c[0] *= s; c[1] *= s; c[2] *= s; const w = smoothstep(0.52, 0.72, this.cloud[i]) * cl; if (w > 0) to([246, 250, 252], w);
      out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
    }
    return out;
  }
  /** Pinta o globo: à esquerda de `split` (0 a 1) aparece A; à direita, B. */
  paint(x: CanvasRenderingContext2D, turn: number, A: Uint8ClampedArray, B: Uint8ClampedArray, ra: number, rb: number, split: number) {
    const n = this.size, d = this.im.data, cut = split * n, off = ((turn % 1) + 1) * TW, L = this.pal; const limb = (r: number) => L.limbDead.map((v, i) => lerp(v, L.limbAlive[i], r)), la = limb(ra), lb = limb(rb);
    for (let i = 0; i < n * n; i++) {
      const o = i * 4, ty = this.lat[i]; if (ty < 0) { d[o + 3] = 0; continue; } const left = i % n < cut, T = left ? A : B, lm = left ? la : lb, li = this.lit[i], e = this.rim[i] * (0.25 + li * 0.75), k = li * (1 - e * 0.5);
      const y0 = ty | 0, v = ty - y0, lx = this.lon[i] + off, x0 = lx | 0, u = lx - x0, r0 = y0 * TW, r1 = r0 + TW, xa = x0 % TW, xb = (x0 + 1) % TW, a0 = (r0 + xa) * 3, a1 = (r0 + xb) * 3, b0 = (r1 + xa) * 3, b1 = (r1 + xb) * 3, wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd = u * v;
      for (let j = 0; j < 3; j++) d[o + j] = (T[a0 + j] * wa + T[a1 + j] * wb + T[b0 + j] * wc + T[b1 + j] * wd) * k + lm[j] * e * 0.9; d[o + 3] = this.alpha[i];
    }
    x.putImageData(this.im, 0, 0);
  }
}
