import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import { R, type Planet } from '../../sim/planet/planet';
import { hash01 } from '../../core/rng';
import { GLSL_CELLS, U, patch } from '../shared';
import { chunkLayout, facing, type Chunk } from './chunks';

type Kind = 'grass' | 'flower' | 'field' | 'shrub' | 'leaf' | 'pine' | 'reed';
interface Spec { perCell: number; minLife: number; span: number; near: number; shadow: boolean; size: number }
/** Densidade por célula, vida mínima para nascer e distância até onde se desenha. */
const SPEC: Record<Kind, Spec> = {
  grass: { perCell: 3.6, minLife: 0.17, span: 0.32, near: 92, shadow: false, size: 1 },
  flower: { perCell: 0.55, minLife: 0.42, span: 0.25, near: 84, shadow: false, size: 1 },
  field: { perCell: 3.4, minLife: 0.33, span: 0.14, near: 120, shadow: false, size: 1 },
  shrub: { perCell: 0.17, minLife: 0.4, span: 0.3, near: 190, shadow: true, size: 1 },
  leaf: { perCell: 0.12, minLife: 0.56, span: 0.3, near: 1e9, shadow: true, size: 1 },
  pine: { perCell: 0.1, minLife: 0.58, span: 0.32, near: 1e9, shadow: true, size: 1 },
  reed: { perCell: 0.8, minLife: 0.24, span: 0.3, near: 80, shadow: false, size: 1 },
};
const KINDS = Object.keys(SPEC) as Kind[];
/** Ruído suave sobre a esfera, de 0 a 1. */
function noise(x: number, y: number, z: number, k: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), f = (v: number) => v * v * (3 - 2 * v), u = f(x - ix), v = f(y - iy), w = f(z - iz), h = (a: number, b: number, c: number) => hash01((ix + a) * 73 + (iy + b) * 1979 + (iz + c) * 28411, k), l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
/** Manchas onde os campos de flores se abrem: [intensidade, cor 0–1]. */
export function meadow(P: Planet, c: number): [number, number] {
  const p = P.grid.pos, x = p[c * 3] * R, y = p[c * 3 + 1] * R, z = p[c * 3 + 2] * R, n = noise(x / 9 + 40, y / 9 + 40, z / 9 + 40, 3) * 0.75 + noise(x / 3.4 + 90, y / 3.4 + 90, z / 3.4 + 90, 5) * 0.25;
  return [Math.max(0, Math.min(1, (n - 0.56) / 0.07)), Math.max(0, Math.min(0.999, (noise(x / 13 + 70, y / 13 + 70, z / 13 + 70, 8) - 0.2) / 0.6))];
}

// ------------------------------------------------ geometrias (tint: 0 folha, 1 tronco, 2 flor; ao: sombra própria)
class G {
  p: number[] = []; n: number[] = []; t: number[] = [];
  tri(a: number[], b: number[], c: number[], n: number[][], tint: number, ao: number[]) { this.p.push(...a, ...b, ...c); this.n.push(...n[0], ...n[1], ...n[2]); this.t.push(tint, ao[0], tint, ao[1], tint, ao[2]); }
  add(g: THREE.BufferGeometry, tint: number, ao: (x: number, y: number, z: number) => number, soft?: THREE.Vector3) {
    const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position, N = s.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); if (soft) { v.set(P.getX(i) - soft.x, P.getY(i) - soft.y, P.getZ(i) - soft.z).normalize(); this.n.push(v.x, v.y, v.z); } else this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.t.push(tint, ao(P.getX(i), P.getY(i), P.getZ(i))); }
  }
  geo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(this.t, 2)); return g; }
}
function tuft(blades: number, h: number, spread: number, w: number, flowers = 0, fs = 0.085): G {
  const g = new G();
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 6.283 + hash01(i, 3), r = spread * Math.sqrt(hash01(i, 5)), hh = h * (0.6 + 0.6 * hash01(i, 7)), x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a + 0.4) * hh * 0.42, lz = Math.sin(a + 0.4) * hh * 0.42, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const n = [Math.cos(a) * 0.25, 0.95, Math.sin(a) * 0.25], N = [n, n, n];
    g.tri([x - px, 0, z - pz], [x + px, 0, z + pz], [x + lx * 0.4 + px * 0.7, hh * 0.6, z + lz * 0.4 + pz * 0.7], N, 0, [0.45, 0.45, 0.85]);
    g.tri([x - px, 0, z - pz], [x + lx * 0.4 + px * 0.7, hh * 0.6, z + lz * 0.4 + pz * 0.7], [x + lx, hh, z + lz], N, 0, [0.45, 0.85, 1.15]);
    if (i < flowers) { const fx = x + lx * 0.5, fy = hh * 1.12, fz = z + lz * 0.5, s = fs + 0.05 * hash01(i, 9), u = [[0, 1, 0], [0, 1, 0], [0, 1, 0]]; for (let k = 0; k < 5; k++) { const b = (k / 5) * 6.283, c = b + 1; g.tri([fx, fy, fz], [fx + Math.cos(b) * s, fy + 0.03, fz + Math.sin(b) * s], [fx + Math.cos(c) * s, fy + 0.03, fz + Math.sin(c) * s], u, 2, [0.85, 1.1, 1.1]); } }
  }
  return g;
}
const lump = (r: number, d: number, seed: number, sy = 0.86) => { const g = new THREE.IcosahedronGeometry(r, d), P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + 0.2 * Math.sin(v.x * 4.1 / r + seed) * Math.cos(v.z * 3.7 / r + seed * 2) + 0.1 * Math.sin(v.y * 6 / r + seed); P.setXYZ(i, v.x * k, v.y * k * sy, v.z * k); } g.computeVertexNormals(); return g; };
function broadleaf(hi: boolean): G {
  const g = new G(), trunk = new THREE.CylinderGeometry(0.09, 0.2, 1.7, hi ? 6 : 4, 1, true); trunk.translate(0, 0.85, 0); g.add(trunk, 1, (_x, y) => 0.55 + y * 0.25);
  const c = new THREE.Vector3(0, 2.15, 0), blobs: [number, number, number, number][] = hi ? [[0, 2.45, 0, 1.0], [0.68, 1.95, 0.2, 0.68], [-0.52, 1.9, 0.5, 0.7], [-0.15, 1.95, -0.7, 0.68], [0.28, 2.95, -0.2, 0.6]] : [[0, 2.3, 0, 1.15], [0.45, 1.9, 0.35, 0.8]];
  blobs.forEach(([x, y, z, r], i) => { const b = lump(r, hi ? 1 : 0, i * 2.1 + 1); b.translate(x, y, z); g.add(b, 0, (_x, yy, _z) => 0.5 + Math.max(0, Math.min(1, (yy - 1.2) / 2.2)) * 0.75, c); });
  return g;
}
function conifer(hi: boolean): G {
  const g = new G(), trunk = new THREE.CylinderGeometry(0.07, 0.15, 0.9, hi ? 6 : 4, 1, true); trunk.translate(0, 0.4, 0); g.add(trunk, 1, () => 0.6);
  const n = hi ? 5 : 3; for (let i = 0; i < n; i++) { const k = i / n, r = (1 - k * 0.82) * 0.86, h = hi ? 1.05 : 1.5, y = 0.55 + k * 2.9; const c = new THREE.ConeGeometry(r, h, hi ? 8 : 5, 1, true); c.rotateY(i * 0.9); c.translate(0, y + h / 2, 0); g.add(c, 0, (x, yy, z) => 0.42 + Math.hypot(x, z) * 0.45 + yy * 0.1); }
  return g;
}
function bush(): G { const g = new G(), c = new THREE.Vector3(0, 0.1, 0); [[0, 0.3, 0, 0.42], [0.34, 0.22, 0.1, 0.3], [-0.24, 0.2, 0.28, 0.32]].forEach(([x, y, z, r], i) => { const b = lump(r, 1, i + 4, 0.8); b.translate(x, y, z); g.add(b, 0, (_x, yy) => 0.45 + yy * 0.95, c); }); return g; }

const VERT = /* glsl */ `
attribute vec3 iPos; attribute vec3 iData; attribute vec2 tint; varying vec3 vTint;
uniform float uTime, uWind, uDist, uWave, uBloom, uSnow, uPole, uLeaf, uPetal; uniform vec3 uGrassA, uGrassB, uForest, uWaveDir; uniform vec3 uFlower[4]; uniform vec4 uKind;
${GLSL_CELLS}
float vh(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 vegPos(vec3 p, out vec3 nn, vec3 nIn) {
  vec3 up = normalize(iPos); float s = iData.y; vec4 cd = cellData(iData.x);
  float grow = smoothstep(uKind.x + s * uKind.y, uKind.x + s * uKind.y + 0.16, cd.r) * (1.0 - step(0.3, cd.a)) * smoothstep(s * 0.9, s * 0.9 + 0.1, uBloom);
  vec3 ref = abs(up.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 ex = normalize(cross(ref, up)), ez = cross(ex, up); float a = s * 78.0, ca = cos(a), sa = sin(a);
  vec3 X = ex * ca + ez * sa, Z = ez * ca - ex * sa;
  float sz = (0.72 + 0.6 * vh(s + 0.37)) * grow * uKind.z;
  vec3 q = p * vec3(1.0, 0.85 + 0.35 * vh(s + 0.71), 1.0) * sz;
  float sw = sin(uTime * (1.3 + uWind) + dot(iPos, vec3(0.35, 0.2, 0.3)) + s * 3.0) * (0.35 + uWind * 0.9) * uKind.w * q.y * (0.4 + q.y * 0.25);
  q.x += sw; q.z += sw * 0.5;
  nn = X * nIn.x + up * nIn.y + Z * nIn.z;
  return iPos + X * q.x + up * q.y + Z * q.z;
}`;
const COLOR = /* glsl */ `
  { float s = iData.y, k = vh(s + 0.13); vec3 lf = mix(uGrassA, uGrassB, k);
    if (uKind.z > 1.01) lf = mix(uForest * 1.25, mix(uForest, uGrassB, 0.6) * 1.2, k * k);
    // Outono: folhas de fogo nas copas, capim dourado; coníferas ficam verdes. Primavera: algumas copas em flor.
    float tree = step(1.01, uKind.z), pine = step(0.57, uKind.x);
    vec3 fall = mix(vec3(0.62, 0.21, 0.035), mix(vec3(0.72, 0.36, 0.05), vec3(0.42, 0.055, 0.03), step(0.66, k)), step(0.33, k));
    lf = mix(lf, mix(vec3(0.46, 0.33, 0.1), fall, tree), uLeaf * (1.0 - pine) * mix(0.55, 0.92, tree));
    lf = mix(lf, mix(vec3(0.9, 0.5, 0.62), vec3(0.95, 0.86, 0.9), k), uPetal * tree * (1.0 - pine) * step(0.62, vh(s + 0.91)) * 0.85);
    vec3 tr = vec3(0.115, 0.062, 0.035);
    vTint = (tint.x < 0.5 ? lf : tint.x < 1.5 ? tr : uFlower[int(floor(iData.z * 3.99))] * 0.92) * tint.y;
    vTint = mix(vTint, vec3(0.82, 0.9, 0.98), max(uSnow, smoothstep(uPole, uPole + 0.05, abs(normalize(iPos).y))) * smoothstep(0.55, 1.1, tint.y + (vh(s + 0.5) - 0.5) * 0.3) * 0.86); }`;

interface Batch { ch: Chunk; made: boolean; mesh: Partial<Record<Kind, THREE.Mesh>>; count: Partial<Record<Kind, number>>; order: number }

/** Plantas instanciadas por pedaço do planeta. Quem decide o crescimento é a GPU, lendo a vida de cada célula. */
export class Vegetation {
  readonly group = new THREE.Group();
  density = 1;
  /** Células com árvore ou arbusto alto: servem para saber se algo está atrás de uma copa. */ readonly woods = new Set<number>();
  private batches: Batch[]; private hi: Partial<Record<Kind, G>> = {}; private lo: Partial<Record<Kind, G>> = {};
  private mats = {} as Record<Kind, THREE.Material>; private depth = {} as Record<Kind, THREE.Material>;
  private kinds = {} as Record<Kind, { value: THREE.Vector4 }>;
  private lodHi = true; private lifeMax: Float32Array; private ver = -1; private bloom = { value: 0 };
  private base: Record<string, THREE.InstancedBufferGeometry> = {};
  constructor(private sim: Sim) {
    const { chunks } = chunkLayout(sim.planet.grid); this.was = Float32Array.from(sim.planet.h); this.wet = Uint8Array.from(sim.planet.h, (_, c) => +(sim.planet.finalDepth(c) > -0.2));
    this.batches = chunks.map((ch) => ({ ch, made: false, mesh: {}, count: {}, order: 0 })); this.lifeMax = new Float32Array(chunks.length);
    this.hi = { grass: tuft(9, 0.52, 0.55, 0.045), flower: tuft(6, 0.4, 0.4, 0.035, 5), field: tuft(6, 0.44, 0.52, 0.03, 6, 0.11), shrub: bush(), leaf: broadleaf(true), pine: conifer(true), reed: tuft(8, 1.15, 0.34, 0.04) };
    this.lo = { ...this.hi, leaf: broadleaf(false), pine: conifer(false) };
    for (const k of KINDS) {
      this.base['h' + k] = this.hi[k]!.geo(); this.base['l' + k] = this.lo[k]!.geo();
      const sp = SPEC[k], tree = k === 'leaf' || k === 'pine' || k === 'shrub';
      const uKind = { value: new THREE.Vector4(sp.minLife, sp.span, k === 'leaf' ? 1.12 : k === 'pine' ? 1.18 : k === 'shrub' ? 1.05 : 1, k === 'grass' || k === 'reed' || k === 'field' ? 0.5 : tree ? 0.02 : 0.4) };
      this.kinds[k] = uKind;
      const uBloom = k === 'field' ? this.bloom : { value: 9 };
      const opt = { uniforms: { uKind, uBloom }, vPars: VERT, vNormal: 'vec3 vegN; vec3 vegP = vegPos(position, vegN, normal); objectNormal = vegN;', vMain: `transformed = vegP; ${COLOR}`, fPars: 'varying vec3 vTint;', fColor: 'diffuseColor.rgb = vTint;', key: 'veg' };
      this.mats[k] = tree ? patch(new THREE.MeshLambertMaterial(), opt)
        : patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { ...opt, key: 'vegGrass', fNormal: 'if (!gl_FrontFacing) normal = -normal;' });
      this.depth[k] = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { uniforms: { uKind, uBloom }, vPars: VERT, vMain: 'vec3 vegN; transformed = vegPos(position, vegN, vec3(0.0, 1.0, 0.0));', key: 'vegDepth' });
    }
  }
  private was: Float32Array;
  /** Obras de terra: as plantas dos pedaços que mudaram são refeitas no chão novo. */
  redo() { const P = this.sim.planet; for (const b of this.batches) { let ch = false; for (const c of b.ch.own) if (Math.abs(this.was[c] - P.h[c]) > 0.03 || (P.finalDepth(c) > -0.2) !== !!this.wet[c]) { ch = true; this.was[c] = P.h[c]; this.wet[c] = +(P.finalDepth(c) > -0.2); } if (!ch || !b.made) continue; for (const m of Object.values(b.mesh)) { this.group.remove(m); m.geometry.dispose(); } b.mesh = {}; b.made = false; } }
  private wet: Uint8Array;
  private make(b: Batch) {
    b.made = true; const P = this.sim.planet, g = P.grid, id = this.batches.indexOf(b);
    const lists: Record<Kind, number[]> = { grass: [], flower: [], field: [], shrub: [], leaf: [], pine: [], reed: [] };
    for (const c of b.ch.own) {
      const h = P.h[c], fd = P.finalDepth(c); if (fd > 0.12 || P.steep[c]) continue;
      const x = g.pos[c * 3], y = g.pos[c * 3 + 1], z = g.pos[c * 3 + 2], wet = fd > -1, alt = h > 9;
      const [md, mc] = fd > -0.2 ? [0, 0] : meadow(P, c), mix = P.threshold[c], conifer = h > 4.5 || Math.abs(y) > 0.55;
      for (const k of KINDS) {
        const sp = SPEC[k]; let n = sp.perCell;
        if (k === 'reed') { if (fd < -0.75) continue; } else if (fd > -0.2) continue;
        if (k === 'leaf') n *= conifer ? 0.25 : 1.15 - mix * 0.5; if (k === 'pine') n *= conifer ? 1.4 : 0.35;
        if (alt && k !== 'grass') continue; if (k === 'flower' && wet) n *= 1.8; if (k === 'field') { if (md <= 0) continue; n *= md; }
        for (let i = 0; i < 6; i++) {
          if (hash01(c, KINDS.indexOf(k) * 31 + i * 7 + id) > n - i) continue;
          const u = (hash01(c, i * 13 + 1 + KINDS.indexOf(k)) - 0.5) * 1.5, v = (hash01(c, i * 17 + 5 + KINDS.indexOf(k)) - 0.5) * 1.5;
          // Deslocamento tangente: usa dois eixos quaisquer perpendiculares à direção.
          const ax = Math.abs(y) > 0.9 ? 1 : 0, ay = 1 - ax; let ex = ay * z - 0 * y, ey = 0 * x - ax * z, ez = ax * y - ay * x; const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
          const fx = y * ez - z * ey, fy = z * ex - x * ez, fz = x * ey - y * ex;
          let dx = x + (ex * u + fx * v) / R, dy = y + (ey * u + fy * v) / R, dz = z + (ez * u + fz * v) / R; const q = Math.hypot(dx, dy, dz); dx /= q; dy /= q; dz /= q;
          const r = R + P.heightAt({ x: dx, y: dy, z: dz }) - 0.03;
          if (k === 'leaf' || k === 'pine') this.woods.add(c); const h1 = hash01(c, i * 23 + 11); lists[k].push(dx * r, dy * r, dz * r, c, h1, k === 'field' && hash01(c, i * 29 + 3) < 0.8 ? mc : hash01(c, i * 37 + 9));
        }
      }
    }
    for (const k of KINDS) {
      const L = lists[k], n = L.length / 6; if (!n) continue;
      const pos = new Float32Array(n * 3), dat = new Float32Array(n * 3);
      // Ordem embaralhada: cortar a contagem rareia por igual.
      const ord = Array.from({ length: n }, (_, i) => i).sort((p, q) => hash01(p, 77) - hash01(q, 77));
      ord.forEach((o, i) => { pos.set(L.slice(o * 6, o * 6 + 3), i * 3); dat.set(L.slice(o * 6 + 3, o * 6 + 6), i * 3); });
      const mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), this.mats[k]); mesh.matrixAutoUpdate = false;
      mesh.userData.pos = new THREE.InstancedBufferAttribute(pos, 3); mesh.userData.dat = new THREE.InstancedBufferAttribute(dat, 3); mesh.userData.n = n;
      mesh.castShadow = SPEC[k].shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = this.depth[k]; mesh.visible = false;
      this.assign(mesh, k, b.ch); b.mesh[k] = mesh; this.group.add(mesh);
    }
  }
  private assign(m: THREE.Mesh, k: Kind, ch: Chunk) {
    const src = this.base[(this.lodHi ? 'h' : 'l') + k], g = new THREE.InstancedBufferGeometry();
    for (const a of ['position', 'normal', 'tint']) g.setAttribute(a, src.attributes[a]);
    g.setAttribute('iPos', m.userData.pos); g.setAttribute('iData', m.userData.dat); g.instanceCount = m.userData.n; g.boundingSphere = new THREE.Sphere(ch.center, ch.radius);
    m.geometry = g; m.userData.hi = this.lodHi;
  }
  update(cam: THREE.Vector3, dist: number, budget = 3) {
    const L = this.sim.life;
    if (L.version !== this.ver) { this.ver = L.version; this.batches.forEach((b, i) => { let m = 0; for (let j = 0; j < b.ch.own.length; j += 2) { const v = L.life[b.ch.own[j]]; if (v > m) m = v; } this.lifeMax[i] = m; }); }
    this.lodHi = dist < 74; this.bloom.value = this.sim.s.wild.flower * (1 + 0.35 * U.uPetal.value);
    const thin = dist < 200 ? 1 : dist < 330 ? 0.6 : 0.34;
    this.batches.forEach((b, i) => {
      const on = facing(b.ch, cam) && this.lifeMax[i] > 0.15;
      if (on && !b.made && budget > 0) { this.make(b); budget--; }
      if (!b.made) return;
      const d = cam.distanceTo(b.ch.center);
      for (const k of KINDS) {
        const m = b.mesh[k]; if (!m) continue; const sp = SPEC[k]; if (k === 'field' && this.bloom.value < 0.01) { m.visible = false; continue; }
        m.visible = on && this.lifeMax[i] > sp.minLife && (sp.near > 1e8 || d < sp.near + 26); if (!m.visible) continue;
        if ((k === 'leaf' || k === 'pine') && m.userData.hi !== this.lodHi) this.assign(m, k, b.ch);
        const fade = sp.near > 1e8 ? thin : Math.min(1, Math.max(0.15, (sp.near + 26 - d) / 34));
        (m.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.ceil(m.userData.n * fade * this.density);
      }
    });
    // Na região, menos árvores e maiores; na órbita, baixas, para não virarem espinhos no horizonte.
    const c01 = (x: number) => Math.max(0, Math.min(1, x)), big = (1 + 0.4 * c01((dist - 180) / 120)) * (1 - 0.62 * c01((dist - 320) / 150));
    this.kinds.leaf.value.z = 1.12 * big; this.kinds.pine.value.z = 1.18 * big;
  }
}
