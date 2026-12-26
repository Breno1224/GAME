import { TALL } from '../../data/floors';
import * as THREE from 'three';
import { BUILDINGS, type BId } from '../../data/buildings';
import { hash01 } from '../../core/rng';
import { patch } from '../shared';

/** Trepadeiras, tufos e hortas de telhado. As folhas nascem das próprias paredes do modelo e abrem conforme o prédio envelhece bem. */
export interface GrowMat extends THREE.MeshLambertMaterial { u: { uAge: { value: number } } }
export function growMaterial(): GrowMat {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) as GrowMat; m.u = { uAge: { value: 0 } };
  patch(m, { uniforms: m.u, key: 'grow', vPars: 'attribute vec4 ga; uniform float uAge, uTime, uWind; varying float vK;',
    vMain: 'float gk = smoothstep(ga.w, ga.w + 0.11, uAge); transformed = ga.xyz + (transformed - ga.xyz) * gk; transformed.xz += vec2(sin(uTime * 1.7 + ga.x * 5.0 + ga.y * 2.0), cos(uTime * 1.3 + ga.z * 5.0)) * 0.014 * uWind * gk * step(0.001, length(position - ga.xyz)); vK = gk;',
    fPars: 'varying float vK; uniform float uSnow, uLeaf; uniform vec3 uGrassA, uForest;', fColor: 'if (vK < 0.02) discard; { float gr = step(vColor.r, vColor.g) * step(vColor.b, vColor.g); vec3 aut = vec3(0.62, 0.27, 0.08) * (0.7 + vColor.g); diffuseColor.rgb = mix(diffuseColor.rgb, aut, gr * uLeaf * 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.93, 0.98), uSnow * 0.45); }' });
  return m;
}
const LEAF = ['#4f8f35', '#63a53f', '#3f7a33', '#7cb84c', '#569a3c'], BLOOM = ['#ff9cc2', '#ffd166', '#ffffff', '#c9a7ff', '#ff8a5c'], VEG = ['#6fb446', '#8fcf55', '#4f9a3f', '#e8563f', '#ffb02e'];
/** Lugar das caixas de horta em telhados que não têm parte plana. */
const STEPS: Partial<Record<BId, [number, number, number][]>> = { home: [[-1.35, 2.7, 0.3], [0.62, 2.7, 0.3], [0.3, 2.7, -1.4]] };
const cache = new Map<BId, THREE.BufferGeometry>(), c = new THREE.Color(), n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();

/** Monta (uma vez por tipo) a folhagem de um modelo, sorteando pontos da superfície dele. */
export function greenery(id: BId, body: THREE.BufferGeometry, fl = 0): THREE.BufferGeometry {
  const key = (fl ? `${id}+${fl}` : id) as BId, up = fl * TALL.h, hit = cache.get(key); if (hit) return hit;
  const def = BUILDINGS[id], P = body.attributes.position, B = body.attributes.pbr, H = Math.min(def.height, 4.6) + up, N = P.count / 3, seed = [...id].reduce((s, x) => s * 31 + x.charCodeAt(0), 7) % 9973;
  const pos: number[] = [], nor: number[] = [], rgb: number[] = [], ga: number[] = []; let k = 0; const rnd = () => hash01(seed, k++);
  // Área acumulada dos triângulos que servem de parede ou de telhado.
  const wall: [number, number][] = [], roof: [number, number][] = []; let wa = 0, ra = 0;
  for (let i = 0; i < N; i++) {
    if (B.getZ(i * 3) > 0 || B.getY(i * 3) > 0.45) continue; a.fromBufferAttribute(P, i * 3); b.fromBufferAttribute(P, i * 3 + 1); d.fromBufferAttribute(P, i * 3 + 2);
    n.crossVectors(b.sub(a), d.sub(a)); const A = n.length() / 2; if (A < 0.004) continue; n.divideScalar(A * 2); const y = a.y + (b.y + d.y) / 3, x = a.x + (b.x + d.x) / 3, z = a.z + (b.z + d.z) / 3;
    if (Math.abs(n.y) < 0.55 && y > 0.25 && y < H && n.x * x + n.z * z > -0.05) wall.push([(wa += A), i]); else if (n.y > 0.72 && y > 1.1) roof.push([(ra += A), i]);
  }
  const pick = (l: [number, number][], tot: number) => { const r = rnd() * tot; let lo = 0, hi = l.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (l[m][0] < r) lo = m + 1; else hi = m; } const i = l[lo][1]; a.fromBufferAttribute(P, i * 3); b.fromBufferAttribute(P, i * 3 + 1).sub(a); d.fromBufferAttribute(P, i * 3 + 2).sub(a); n.crossVectors(b, d).normalize(); let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } return p.copy(a).addScaledVector(b, u).addScaledVector(d, v); };
  /** Folha em losango dobrado, a partir de `at`, apontando para `dir`. */
  const leaf = (at: THREE.Vector3, dir: THREE.Vector3, side: THREE.Vector3, len: number, w: number, col: string, thr: number) => {
    const tip = [at.x + dir.x * len, at.y + dir.y * len, at.z + dir.z * len], m = [at.x + dir.x * len * 0.5 + n.x * 0.03, at.y + dir.y * len * 0.5 + n.y * 0.03, at.z + dir.z * len * 0.5 + n.z * 0.03], l = [m[0] + side.x * w, m[1] + side.y * w, m[2] + side.z * w], r = [m[0] - side.x * w, m[1] - side.y * w, m[2] - side.z * w], o = [at.x, at.y, at.z];
    c.set(col); const g = 0.82 + rnd() * 0.36; for (const v of [o, l, tip, o, tip, r]) { pos.push(...v); nor.push(n.x * 0.7, n.y * 0.7 + 0.3, n.z * 0.7); rgb.push(c.r * g, c.g * g, c.b * g); ga.push(at.x, at.y, at.z, thr); }
  };
  const basis = () => { t1.set(0, 1, 0).addScaledVector(n, -n.y); if (t1.lengthSq() < 1e-3) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(n, t1); };
  const clump = (thr: number, size: number, cols: string[], bloom: number) => { basis(); q.copy(p).addScaledVector(n, 0.02); const m = 4 + Math.floor(rnd() * 2), s0 = rnd() * 6.28; for (let i = 0; i < m; i++) { const w = s0 + (i / m) * 6.28, dv = new THREE.Vector3().copy(t1).multiplyScalar(Math.cos(w)).addScaledVector(t2, Math.sin(w)).addScaledVector(n, 0.55).normalize(), sv = new THREE.Vector3().crossVectors(dv, n).normalize(); leaf(q, dv, sv, size * (0.8 + rnd() * 0.5), size * 0.33, cols[Math.floor(rnd() * cols.length)], thr); }
    if (rnd() < bloom) { const col = BLOOM[Math.floor(rnd() * BLOOM.length)]; q.addScaledVector(n, size * 0.45); for (let i = 0; i < 4; i++) { const w = i * 1.57 + s0, dv = new THREE.Vector3().copy(t1).multiplyScalar(Math.cos(w)).addScaledVector(t2, Math.sin(w)).addScaledVector(n, 0.25).normalize(); leaf(q, dv, new THREE.Vector3().crossVectors(dv, n).normalize(), size * 0.5, size * 0.24, col, Math.max(thr, 0.7) + 0.1); } } };
  // Trepadeiras: ramos que sobem em faixas, deixando parede à mostra entre eles.
  if (wall.length) { const V = 4 + (seed % 3), want = Math.min(230, Math.round(34 + wa * 5)); for (let i = 0, made = 0; i < want * 6 && made < want; i++) { pick(wall, wa); const w = Math.atan2(p.x, p.z), wob = Math.sin(p.y * 1.9 + seed) * 0.16; let near = 9; for (let j = 0; j < V; j++) { const f = (j / V) * 6.283 + hash01(seed, j + 900) * 0.7 + wob; near = Math.min(near, Math.abs(Math.atan2(Math.sin(w - f), Math.cos(w - f)))); } const h = p.y / H; if (near > 0.36 * (1.15 - h * 0.5) * (0.6 + rnd() * 0.7)) continue; made++; clump(0.36 + h * 0.46 + rnd() * 0.07, 0.17 + rnd() * 0.13, LEAF, 0.14); } }
  // Tufos e flores no telhado.
  if (roof.length) { const want = Math.min(80, Math.round(8 + ra * 3.2)); for (let i = 0; i < want; i++) { pick(roof, ra); clump(0.55 + rnd() * 0.3, 0.15 + rnd() * 0.12, LEAF, 0.35); } }
  // Horta das casas: caixas de madeira nos pontos mais planos e altos ou, sem eles, encostadas na parede.
  if (def.beds && id !== 'capsule') {
    // Telhado inclinado: as caixas ficam em degraus sobre as duas águas, com a base entrando na telha.
    const fixed = STEPS[id], drop = fixed ? 0.22 : 0, spots: THREE.Vector3[] = (fixed ?? []).map((s) => new THREE.Vector3(s[0], s[1] + up, s[2])); for (let i = 0; i < 260 && spots.length < 3 && roof.length; i++) { pick(roof, ra); if (n.y < 0.975 || spots.some((s) => s.distanceTo(p) < 1.15)) continue; spots.push(p.clone()); }
    for (let i = 0; spots.length < 3 && i < 9; i++) { const w = i * 2.1 + 0.7; spots.push(new THREE.Vector3(Math.sin(w) * def.radius * 0.93, 0.3, Math.cos(w) * def.radius * 0.93)); }
    spots.forEach((s, j) => { const w = fixed ? 0 : Math.atan2(s.x, s.z), cx = Math.cos(w), sx = Math.sin(w), at = (x: number, y: number, z: number) => [s.x + x * cx + z * sx, s.y + y, s.z - x * sx + z * cx], thr = 0.58 + j * 0.03; const quad = (v: number[][], nn: number[], col: string) => { c.set(col); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); nor.push(...nn); rgb.push(c.r, c.g, c.b); ga.push(s.x, s.y, s.z, thr); } };
      const X = 0.55, Z = 0.27, Y = 0.24; quad([at(-X, -drop, Z), at(X, -drop, Z), at(X, Y, Z), at(-X, Y, Z)], [sx, 0.2, cx], '#a97a50'); quad([at(X, -drop, -Z), at(-X, -drop, -Z), at(-X, Y, -Z), at(X, Y, -Z)], [-sx, 0.2, -cx], '#8a5f3e'); quad([at(X, -drop, Z), at(X, -drop, -Z), at(X, Y, -Z), at(X, Y, Z)], [cx, 0.2, -sx], '#94683f'); quad([at(-X, -drop, -Z), at(-X, -drop, Z), at(-X, Y, Z), at(-X, Y, -Z)], [-cx, 0.2, sx], '#94683f'); quad([at(-X, Y * 0.85, Z), at(X, Y * 0.85, Z), at(X, Y * 0.85, -Z), at(-X, Y * 0.85, -Z)], [0, 1, 0], '#4a3222');
      n.set(0, 1, 0); for (let i = 0; i < 7; i++) { const v = at(-X * 0.8 + i * X * 0.27, Y * 0.85, (i % 2 ? 1 : -1) * Z * 0.42); p.set(v[0], v[1], v[2]); clump(thr + 0.05 + i * 0.008, 0.2 + (i % 3) * 0.05, [VEG[i % 3], VEG[(i + 1) % 3]], 0); if (i % 2) { p.y += 0.12; clump(thr + 0.12, 0.08, [VEG[3 + ((i >> 1) + j) % 2]], 0); } } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3)); g.setAttribute('ga', new THREE.Float32BufferAttribute(ga, 4)); if (pos.length) g.computeBoundingSphere(); cache.set(key, g); return g;
}
