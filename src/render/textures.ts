import * as THREE from 'three';
import { Rng } from '../core/rng';

const N = 256;
/** Ruído de valor com repetição exata nas bordas. */
function tileValue(freq: number, seed: number): Float32Array {
  const r = new Rng(seed), g = new Float32Array(freq * freq).map(() => r.next()), out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * freq, v = (y / N) * freq, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p: number, w: number) => g[((w % freq) * freq) + (p % freq)];
    out[y * N + x] = (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
  }
  return out;
}
function fbm(f0: number, oct: number, seed: number, gain = 0.5): Float32Array {
  const out = new Float32Array(N * N); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) { const l = tileValue(f0 << o, seed + o * 17); for (let i = 0; i < out.length; i++) out[i] += l[i] * amp; sum += amp; amp *= gain; }
  let lo = 9, hi = -9; for (let i = 0; i < out.length; i++) { out[i] /= sum; if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
/** Voronoi repetível: distância até a borda da placa e identidade da placa. */
function voronoi(cells: number, seed: number): { edge: Float32Array; id: Float32Array } {
  const r = new Rng(seed), px = new Float32Array(cells * cells), py = new Float32Array(cells * cells), idv = new Float32Array(cells * cells);
  for (let i = 0; i < px.length; i++) { px[i] = r.next(); py[i] = r.next(); idv[i] = r.next(); }
  const edge = new Float32Array(N * N), id = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * cells, v = (y / N) * cells, ci = Math.floor(u), cj = Math.floor(v);
    let d1 = 9, d2 = 9, k1 = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = (ci + i + cells) % cells, b = (cj + j + cells) % cells, k = b * cells + a;
      const dx = ci + i + px[k] - u, dy = cj + j + py[k] - v, d = Math.hypot(dx, dy);
      if (d < d1) { d2 = d1; d1 = d; k1 = k; } else if (d < d2) d2 = d;
    }
    edge[y * N + x] = Math.min(1, (d2 - d1) * 1.6); id[y * N + x] = idv[k1];
  }
  return { edge, id };
}
const tex = (data: Uint8Array) => {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
};
/** Texturas de solo geradas em código: A = manchas, rachaduras, grão, placas; N = normais. */
export function groundTextures(): { a: THREE.Texture; n: THREE.Texture } {
  const big = fbm(3, 5, 11), grain = fbm(24, 3, 91, 0.6), v1 = voronoi(7, 5), v2 = voronoi(17, 8), wob = fbm(6, 3, 40);
  const A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), H = new Float32Array(N * N), G = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const c = Math.min(v1.edge[i] * 1.5, 0.35 + v2.edge[i] * 1.3);
    A[i * 4] = big[i] * 255; A[i * 4 + 1] = Math.min(1, c) * 255; A[i * 4 + 2] = grain[i] * 255; A[i * 4 + 3] = v1.id[i] * 255;
    H[i] = Math.min(0.5, c) * 2.4 + grain[i] * 0.35 + v1.id[i] * 0.3; G[i] = grain[i] * 1.5 + wob[i] * 1.6;
  }
  const at = (f: Float32Array, x: number, y: number) => f[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const d = (f: Float32Array, k: number): [number, number] => [(at(f, x - 1, y) - at(f, x + 1, y)) * k, (at(f, x, y - 1) - at(f, x, y + 1)) * k];
    const [a, b] = d(H, 1.1), [c, e] = d(G, 2);
    const q = (v: number) => Math.max(0, Math.min(255, (v * 0.5 + 0.5) * 255));
    B[i] = q(a); B[i + 1] = q(b); B[i + 2] = q(c); B[i + 3] = q(e);
  }
  return { a: tex(A), n: tex(B) };
}
