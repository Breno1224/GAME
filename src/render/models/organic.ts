import * as THREE from 'three';

export type P3 = [number, number, number];
/** Músculo: esfera ou cápsula com raio que varia, presa a um osso. `s` achata nos eixos. */
export interface Blob { a: P3; b?: P3; r: number; r2?: number; bone: number; c: string; s?: P3; glow?: number }
export interface BoneDef { p: P3; parent: number }
const col = new THREE.Color();

/**
 * Funde os músculos em uma pele contínua: soma os campos de distância com união suave e extrai a superfície (surface nets).
 * Cor e peso de cada osso saem da mesma mistura, então as juntas dobram sem emendas.
 */
export function organic(blobs: Blob[], cell: number, k: number, paint?: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => number | void, rough = 0.72): THREE.BufferGeometry {
  const B = blobs.map((q) => { const s = q.s ?? [1, 1, 1], m = Math.min(...s), b = q.b ?? q.a, bx = (b[0] - q.a[0]) / s[0], by = (b[1] - q.a[1]) / s[1], bz = (b[2] - q.a[2]) / s[2]; col.set(q.c); return { q, s, m, bx, by, bz, L: bx * bx + by * by + bz * bz, r: q.r, r2: q.r2 ?? q.r, c: [col.r, col.g, col.b] }; });
  const dist = (o: (typeof B)[0], x: number, y: number, z: number) => { const px = (x - o.q.a[0]) / o.s[0], py = (y - o.q.a[1]) / o.s[1], pz = (z - o.q.a[2]) / o.s[2], t = o.L ? Math.max(0, Math.min(1, (px * o.bx + py * o.by + pz * o.bz) / o.L)) : 0, dx = px - o.bx * t, dy = py - o.by * t, dz = pz - o.bz * t; return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (o.r + (o.r2 - o.r) * t)) * o.m; };
  const f = (x: number, y: number, z: number) => { let s = 0; for (const o of B) { const d = dist(o, x, y, z) / k; if (d < 9) s += Math.exp(-d); } return s > 0 ? -k * Math.log(s) : k * 9; };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const o of B) for (const p of [o.q.a, o.q.b ?? o.q.a]) for (let i = 0; i < 3; i++) { const r = Math.max(o.r, o.r2) * o.s[i] + k * 2.5; lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); }
  const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 2), [nx, ny, nz] = N, V = new Float32Array(nx * ny * nz), id = (i: number, j: number, l: number) => i + nx * (j + ny * l);
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, l)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + l * cell);
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], idx: number[] = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => V[id(i + (q & 1), j + ((q >> 1) & 1), l + (q >> 2))]); let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) { if ((c[a] < 0) === (c[b] < 0)) continue; const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    vi[id(i, j, l)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (l + z / n) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = V[id(i, j, l)] < 0;
    if (v !== V[id(i + 1, j, l)] < 0) quad(vi[id(i, j - 1, l - 1)], vi[id(i, j, l - 1)], vi[id(i, j, l)], vi[id(i, j - 1, l)], !v);
    if (v !== V[id(i, j + 1, l)] < 0) quad(vi[id(i - 1, j, l - 1)], vi[id(i - 1, j, l)], vi[id(i, j, l)], vi[id(i, j, l - 1)], !v);
    if (v !== V[id(i, j, l + 1)] < 0) quad(vi[id(i - 1, j - 1, l)], vi[id(i, j - 1, l)], vi[id(i, j, l)], vi[id(i - 1, j, l)], !v);
  }
  const n = pos.length / 3, nor = new Float32Array(n * 3), rgb = new Float32Array(n * 3), pbr = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), e = cell * 0.6, p = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; nn.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); const d0 = f(x, y, z); x -= nn.x * d0; y -= nn.y * d0; z -= nn.z * d0; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set([nn.x, nn.y, nn.z], i * 3);
    let w = 0, r = 0, g = 0, b = 0, gl = 0; const bw = new Map<number, number>(); for (const o of B) { const q = Math.exp(-Math.max(-6, dist(o, x, y, z) / (k * 0.9))), qb = Math.exp(-Math.max(-6, dist(o, x, y, z) / (k * 1.5))); w += q; r += o.c[0] * q; g += o.c[1] * q; b += o.c[2] * q; gl += (o.q.glow ?? 0) * q; bw.set(o.q.bone, (bw.get(o.q.bone) ?? 0) + qb); }
    col.setRGB(r / w, g / w, b / w); const more = paint?.(p.set(x, y, z), nn, col) ?? 0; rgb.set([col.r, col.g, col.b], i * 3); pbr.set([rough, 0.02, Math.min(0.999, gl / w + more)], i * 3);
    const top = [...bw].sort((a1, b1) => b1[1] - a1[1]).slice(0, 4), sum = top.reduce((q, t) => q + t[1], 0); top.forEach(([bi, q], j) => { si[i * 4 + j] = bi; sw[i * 4 + j] = q / sum; });
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); G.setAttribute('pbr', new THREE.BufferAttribute(pbr, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.setIndex(idx); return G;
}
/** Corpo com esqueleto: a pele dobra com os ossos, e enfeites podem ser presos a qualquer um deles. */
export class Rig {
  readonly bones: THREE.Bone[]; readonly mesh: THREE.SkinnedMesh; readonly rest: THREE.Vector3[];
  constructor(geo: THREE.BufferGeometry, defs: BoneDef[], mat: THREE.Material) {
    this.bones = defs.map(() => new THREE.Bone()); this.rest = defs.map((d) => new THREE.Vector3(...d.p)); defs.forEach((d, i) => { const b = this.bones[i]; if (d.parent >= 0) { this.bones[d.parent].add(b); b.position.copy(this.rest[i]).sub(this.rest[d.parent]); } else b.position.copy(this.rest[i]); });
    this.mesh = new THREE.SkinnedMesh(geo, mat); this.mesh.add(this.bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  /** Prende uma peça desenhada nas coordenadas do corpo em repouso. */
  attach(bone: number, geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.Mesh { const m = new THREE.Mesh(geo, mat); m.position.copy(this.rest[bone]).negate(); m.castShadow = shadow; m.receiveShadow = shadow; m.frustumCulled = false; this.bones[bone].add(m); return m; }
}
const tint = (c: string) => '#' + col.set(c).lerp(W1, 0.45).getHexString(); const W1 = new THREE.Color('#ffffff');
/** Pétalas, penas e folhas: lâminas curvas com degradê, em uma malha só. `sway` guarda quanto cada ponta balança. */
export class Blades {
  private pos: number[] = []; private nor: number[] = []; private rgb: number[] = []; private pbr: number[] = []; private sw: number[] = []; private idx: number[] = []; private c0 = new THREE.Color(); private c1 = new THREE.Color();
  private o = new THREE.Vector3(); private d = new THREE.Vector3(); private n = new THREE.Vector3(); private s = new THREE.Vector3(); private p = new THREE.Vector3(); private q = new THREE.Vector3();
  /** Lâmina que sai de `at` rumo a `dir`, com a face para `up`; `bend` curva para longe da face, `cup` faz concha. */
  add(at: P3, dir: P3, up: P3, len: number, w: number, o: { c0: string; c1: string; glow?: number; tip?: number; bend?: number; cup?: number; seg?: number; sway?: number; phase?: number; round?: boolean; rough?: number }): this {
    const S = o.seg ?? 6, base = this.pos.length / 3; this.o.set(...at); this.d.set(...dir).normalize(); this.n.set(...up); this.n.addScaledVector(this.d, -this.n.dot(this.d)).normalize(); this.s.crossVectors(this.d, this.n); this.c0.set(o.c0); this.c1.set(o.c1); const bend = o.bend ?? 0, cup = o.cup ?? 0.15, ph = o.phase ?? base * 0.37;
    for (let i = 0; i <= S; i++) {
      const t = i / S, a = bend * t, wd = w * (o.round ? Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)) ** 0.7 : Math.sin(Math.PI * (0.13 + 0.87 * t) ** 0.8)) * (t > 0.999 ? 0.02 : 1), al = bend ? Math.sin(a) / bend : t, dn = bend ? (Math.cos(a) - 1) / bend : 0;
      for (let j = -1; j <= 1; j++) { this.p.copy(this.o).addScaledVector(this.d, al * len).addScaledVector(this.n, dn * len + (j ? cup * wd : 0)).addScaledVector(this.s, (j * wd) / 2); this.pos.push(this.p.x, this.p.y, this.p.z); this.q.copy(this.n).multiplyScalar(Math.cos(a)).addScaledVector(this.d, Math.sin(a)).addScaledVector(this.s, -j * cup * 1.6).normalize(); this.nor.push(this.q.x, this.q.y, this.q.z); const k = Math.min(1, t * 1.1), dk = j ? 1 : 0.86; this.rgb.push((this.c0.r + (this.c1.r - this.c0.r) * k) * dk, (this.c0.g + (this.c1.g - this.c0.g) * k) * dk, (this.c0.b + (this.c1.b - this.c0.b) * k) * dk); this.pbr.push(o.rough ?? 0.6, 0.02, Math.min(0.999, (o.glow ?? 0) + (o.tip ?? 0) * k * k)); this.sw.push((o.sway ?? 0) * t * t, ph); }
      if (i) for (let j = 0; j < 2; j++) { const b = base + i * 3 + j; this.idx.push(b - 3, b - 2, b, b - 2, b + 1, b); }
    }
    return this;
  }
  /** Flor aberta com `n` pétalas e miolo. */
  flower(at: P3, up: P3, r: number, c: string, o: { n?: number; heart?: string; glow?: number; sway?: number } = {}): this {
    const n = o.n ?? 5; this.q.set(...up).normalize(); const u = this.q.clone(), a = new THREE.Vector3(0.31, 0.2, 0.93).cross(u).normalize(), b = u.clone().cross(a), ph = at[0] * 3 + at[1] * 5;
    for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832 + ph, d = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)).addScaledVector(u, 0.45); this.add([at[0] + u.x * 0.02, at[1] + u.y * 0.02, at[2] + u.z * 0.02], [d.x, d.y, d.z], [u.x, u.y, u.z], r, r * 0.85, { c0: c, c1: tint(c), glow: o.glow ?? 0.35, bend: 0.5, cup: 0.12, seg: 3, round: true, sway: o.sway ?? 0, phase: ph }); }
    for (let i = 0; i < 3; i++) { const t = i * 2.09, d = a.clone().multiplyScalar(Math.cos(t) * 0.5).addScaledVector(b, Math.sin(t) * 0.5).addScaledVector(u, 1); this.add(at, [d.x, d.y, d.z], [b.x, b.y, b.z], r * 0.42, r * 0.2, { c0: o.heart ?? '#ffd257', c1: o.heart ?? '#ffd257', glow: 0.7, seg: 2, round: true, sway: o.sway ?? 0, phase: ph }); } return this;
  }
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.rgb, 3], ['pbr', this.pbr, 3], ['sway', this.sw, 2]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.idx); return g; }
}
