import * as THREE from 'three';
import type { Look, Stage } from '../../data/people';
import { DYES, type HatId } from '../../data/clothes';
import { Kit, PAL } from './kit';

/** Ossos: a malha inteira de uma pessoa é uma só, e os pesos misturam nas juntas. */
export const B = { hips: 0, spine: 1, chest: 2, head: 3, armL: 4, foreL: 5, armR: 6, foreR: 7, legL: 8, shinL: 9, footL: 10, legR: 11, shinR: 12, footR: 13, eyes: 14 } as const;
const PARENT = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 3];

/** Medidas de cada idade, em metros. Não são adultos encolhidos: a cabeça é maior e os membros, mais curtos. */
export interface Frame { hip: number; torso: number; neck: number; head: number; sh: number; hipW: number; girth: number; limb: number; arm: number; }
const FRAMES: Record<Stage, Frame> = {
  adult: { hip: 0.9, torso: 0.55, neck: 0.05, head: 1.12, sh: 0.184, hipW: 0.09, girth: 1, limb: 1, arm: 0.53 },
  elder: { hip: 0.87, torso: 0.54, neck: 0.045, head: 1.12, sh: 0.176, hipW: 0.09, girth: 1.02, limb: 0.96, arm: 0.53 },
  teen: { hip: 0.78, torso: 0.47, neck: 0.045, head: 1.07, sh: 0.15, hipW: 0.076, girth: 0.82, limb: 0.82, arm: 0.47 },
  child: { hip: 0.48, torso: 0.35, neck: 0.03, head: 1.02, sh: 0.113, hipW: 0.066, girth: 0.72, limb: 0.74, arm: 0.33 },
  baby: { hip: 0.17, torso: 0.245, neck: 0.005, head: 0.9, sh: 0.092, hipW: 0.056, girth: 0.68, limb: 0.7, arm: 0.2 },
};
/** Altura no começo e no fim de cada fase, relativa ao modelo da fase. */
export const SIZE: Record<Stage, [number, number]> = { baby: [0.92, 1.18], child: [0.86, 1.14], teen: [0.9, 1.07], adult: [1, 1], elder: [0.96, 0.96] };

type W = [number, number][];
interface Ring { y: number; x?: number; z?: number; rx: number; rz: number; c: string; w: W | ((x: number, z: number) => W); rough?: number; glow?: number; metal?: number }
const col = new THREE.Color();
class Flesh {
  pos: number[] = []; nor: number[] = []; rgb: number[] = []; pbr: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  private vert(p: THREE.Vector3, n: THREE.Vector3, c: string, r: number, m: number, g: number, w: W) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); col.set(c); this.rgb.push(col.r, col.g, col.b); this.pbr.push(r, m, g);
    for (let i = 0; i < 4; i++) { this.si.push(w[i]?.[0] ?? 0); this.sw.push(w[i]?.[1] ?? 0); }
  }
  /** Tubo liso entre anéis horizontais; anéis repetidos na mesma altura fazem a troca de cor sair nítida. */
  loft(rings: Ring[], seg = 14, sq = 1) {
    const n = rings.length, P: THREE.Vector3[] = [];
    for (const r of rings) for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), f = (v: number) => Math.sign(v) * Math.abs(v) ** sq; P.push(new THREE.Vector3((r.x ?? 0) + f(s) * r.rx, r.y, (r.z ?? 0) + f(c) * r.rz)); }
    const up = rings[n - 1].y < rings[0].y ? -1 : 1, base = this.pos.length / 3, N = P.map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), tris: number[] = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; if (up > 0) tris.push(a, b, d, a, d, c); else tris.push(a, d, b, a, c, d); }
    for (let t = 0; t < tris.length; t += 3) { const [a, b, c] = [tris[t], tris[t + 1], tris[t + 2]]; e1.subVectors(P[b], P[a]); e2.subVectors(P[c], P[a]); e1.cross(e2); N[a].add(e1); N[b].add(e1); N[c].add(e1); }
    // Anéis duplicados compartilham a normal, para a emenda de cor não virar vinco.
    for (let i = 0; i < n - 1; i++) if (Math.abs(rings[i].y - rings[i + 1].y) < 1e-6 && rings[i].rx === rings[i + 1].rx) for (let j = 0; j < seg; j++) { const a = N[i * seg + j], b = N[(i + 1) * seg + j]; a.add(b); b.copy(a); }
    rings.forEach((r, i) => { for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; this.vert(P[i * seg + j], N[i * seg + j].normalize(), r.c, r.rough ?? 0.72, r.metal ?? 0, r.glow ?? 0, typeof r.w === 'function' ? r.w(Math.sin(a), Math.cos(a)) : r.w); } });
    for (const t of tris) this.idx.push(base + t);
    return this;
  }
  /** Casca de cabelo: cada direção em volta da cabeça tem a sua linha de corte. */
  cap(o: { prof: (y: number) => [number, number, number]; top: number; y0: (a: number) => number; thick: (a: number, v: number) => number; c: string; w: W; seg?: number }) {
    const seg = o.seg ?? 26, V = 9, base = this.pos.length / 3, P: THREE.Vector3[] = [];
    for (let v = 0; v <= V; v++) for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, y0 = o.y0(a), k = Math.max(0, (v - 1) / (V - 1)), y = y0 + (o.top - y0) * Math.sin((k * Math.PI) / 2), [rx, rz, z] = o.prof(y), th = v === 0 ? -0.004 : o.thick(a, k); const e = v === V ? 0 : 1; P.push(new THREE.Vector3(Math.sin(a) * (rx + th) * e, y + (v ? th * (0.35 + 0.65 * k) : 0), z + Math.cos(a) * (rz + th) * e)); }
    const N = P.map(() => new THREE.Vector3()), tris: number[] = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (let i = 0; i < V; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; tris.push(a, b, d, a, d, c); }
    for (let t = 0; t < tris.length; t += 3) { const [a, b, c] = [tris[t], tris[t + 1], tris[t + 2]]; e1.subVectors(P[b], P[a]); e2.subVectors(P[c], P[a]); e1.cross(e2); N[a].add(e1); N[b].add(e1); N[c].add(e1); }
    P.forEach((p, i) => this.vert(p, N[i].normalize(), o.c, 0.88, 0, 0, o.w)); for (const t of tris) this.idx.push(base + t);
    return this;
  }
  /** Peças rígidas feitas com o Kit, presas a um osso. */
  kit(k: Kit, bone: number) {
    const g = k.geo(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, q = g.attributes.pbr, base = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.rgb.push(c.getX(i), c.getY(i), c.getZ(i)); this.pbr.push(q.getX(i), q.getY(i), q.getZ(i)); this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); this.idx.push(base + i); }
    g.dispose(); return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3)); g.setAttribute('pbr', new THREE.Float32BufferAttribute(this.pbr, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.idx); return g;
  }
}

const mix = (a: string, b: string, k: number) => '#' + col.set(a).lerp(new THREE.Color(b), k).getHexString();
// Perfil da cabeça a partir do queixo: altura, meia-largura, meia-profundidade, avanço.
const HEAD: [number, number, number, number][] = [[0, 0.012, 0.014, 0.05], [0.006, 0.034, 0.03, 0.046], [0.022, 0.054, 0.05, 0.032], [0.05, 0.07, 0.074, 0.016], [0.085, 0.081, 0.09, 0.006], [0.12, 0.087, 0.099, 0], [0.155, 0.088, 0.103, -0.004], [0.19, 0.081, 0.097, -0.007], [0.218, 0.064, 0.078, -0.009], [0.236, 0.041, 0.05, -0.01], [0.244, 0.004, 0.005, -0.01]];
const prof = (y: number): [number, number, number] => { let i = 0; while (i < HEAD.length - 2 && HEAD[i + 1][0] < y) i++; const a = HEAD[i], b = HEAD[i + 1], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; };

export interface Rig { mesh: THREE.SkinnedMesh; bones: THREE.Bone[]; f: Frame; L1: number; L2: number; foot: number; headTop: number }

export function makeBody(look: Look, stage: Stage, vary: { girth: number; sh: number }, mat: THREE.Material): Rig {
  const base = FRAMES[stage], f: Frame = { ...base, girth: base.girth * vary.girth, sh: base.sh * vary.sh }, kid = stage === 'child', baby = stage === 'baby', teen = stage === 'teen', grown = stage === 'adult' || stage === 'elder';
  const g = f.girth, l = f.limb * (0.5 + 0.5 * vary.girth), hy = f.hip, T = f.torso, ny = hy + T, hs = f.head, foot = (baby ? 0.035 : 0.075) * (kid ? 0.8 : 1), L = hy - foot, L1 = L * 0.51, L2 = L - L1, A = f.arm, A1 = A * 0.52, sy = ny - (baby ? 0.042 : kid ? 0.058 : 0.084 * (0.5 + 0.5 * g)), hipY = hy;
  const F = new Flesh(), trim = look.trim, soft = mix(trim, '#ffffff', 0.45), deep = mix(trim, '#161c22', 0.42), white = '#e9ecea', grey = '#b9c2c4', dark = '#333c45', skin = look.skin, blush = mix(skin, '#e8604e', 0.32);
  // Roupa de cada idade: macacão técnico, jaqueta de aprendiz, jardineira, pijama com capuz.
  // Quem passou pelo ateliê usa a peça escolhida; crianças só ganham o chapéu e a cor.
  const fit = grown || teen ? look.fit : undefined, fc = fit ? DYES[fit.c] : white, fd = fit ? DYES[fit.d] : trim, suit = fit && fit.suit !== 'field' ? fit.suit : null, cream = '#f1e8d6', night2 = mix(fc, '#161c22', 0.4), field = grown && !suit, own = teen && !suit;
  const top = suit ? { wool: fc, poncho: cream, overall: fd, coat: fc, vest: cream, flower: cream, party: fc, field: fc }[suit] : grown ? fc : teen ? (fit ? fc : trim) : kid ? '#f3e9d6' : soft, legs = suit ? { wool: '#46525e', poncho: '#8a6b4c', overall: fc, coat: '#46525e', vest: '#7a6a4f', flower: '#5c6975', party: night2, field: fc }[suit] : grown ? fc : teen ? '#46525e' : kid ? trim : soft, boots = suit ? { wool: '#6b4a30', poncho: '#6b4a30', overall: '#2b3338', coat: '#3a3230', vest: '#6b4a30', flower: '#5f8f58', party: '#23282c', field: dark }[suit] : baby ? '#f6f1e6' : kid ? deep : dark, cuff = suit ? { wool: fd, poncho: cream, overall: fd, coat: mix(fc, '#ffffff', 0.35), vest: cream, flower: cream, party: PAL.brass, field: fd }[suit] : grown ? trim : teen ? '#f0f2ee' : kid ? '#f3e9d6' : soft, rolled = suit === 'flower' || suit === 'vest', glove = suit === 'overall' ? '#c9a35c' : grown && !suit ? dark : skin, yoke = field ? trim : top, bulk = suit === 'wool' ? 1.09 : suit === 'coat' ? 1.04 : 1;
  // ------------------------------------------------------------ tronco
  const S = B.spine, C = B.chest, H = B.hips, Y = (t: number) => hy + T * t, belly = baby ? 1.28 : kid ? 1.12 : 1;
  const tr = (t: number, rx: number, rz: number, c: string, w: Ring['w'], z = 0, o: Partial<Ring> = {}): Ring => ({ y: Y(t), rx: rx * g, rz: rz * g, z: z * g, c, w, ...o });
  F.loft([tr(-0.13, 0.03, 0.03, legs, [[H, 1]]), tr(-0.11, 0.1, 0.085, legs, [[H, 1]]), tr(-0.03, 0.156, 0.118, legs, [[H, 1]], -0.004), tr(0.08, 0.16, 0.122, legs, [[H, 1]], -0.004), tr(0.17, 0.15 * belly, 0.112 * belly, legs, [[H, 0.7], [S, 0.3]]),
    tr(0.17, 0.15 * belly * bulk, 0.112 * belly * bulk, top, [[H, 0.7], [S, 0.3]]), tr(0.32, 0.146 * belly * bulk, 0.106 * belly * bulk, top, [[S, 0.75], [H, 0.25]], 0.004), tr(0.5, 0.155 * bulk, 0.112 * bulk, top, [[S, 0.5], [C, 0.5]], 0.006), tr(0.66, 0.172 * bulk, 0.12 * bulk, top, [[C, 1]], 0.004),
    tr(0.7, 0.175 * bulk, 0.121 * bulk, top, [[C, 1]], 0.003), tr(0.7, 0.175 * bulk, 0.121 * bulk, yoke, [[C, 1]], 0.003), tr(0.82, 0.18, 0.115, yoke, [[C, 1]], -0.004), tr(0.91, 0.158, 0.098, yoke, [[C, 1]], -0.008), tr(0.985, 0.088, 0.074, yoke, [[C, 1]], -0.006), tr(1.01, 0.066, 0.066, suit ? (suit === 'party' ? PAL.brass : fd) : dark, [[C, 1]], -0.002)], 18, 0.86);
  // ------------------------------------------------------------ braços e mãos
  for (const s of [-1, 1]) {
    const a = s < 0 ? B.armL : B.armR, q = s < 0 ? B.foreL : B.foreR, x = s * f.sh, at = (t: number) => sy - A * t;
    const ar = (t: number, r: number, c: string, w: W, o: Partial<Ring> = {}): Ring => ({ y: at(t), x, rx: r * l, rz: r * l, c, w, ...o }), bare = kid || rolled; // manga curta ou arregaçada
    const up = field ? trim : top, low = bare ? skin : top;
    F.loft([ar(-0.098, 0.001, up, [[a, 0.55], [C, 0.45]]), ar(-0.094, 0.02, up, [[a, 0.55], [C, 0.45]]), ar(-0.075, 0.041, up, [[a, 0.6], [C, 0.4]]), ar(-0.03, 0.056, up, [[a, 0.75], [C, 0.25]]), ar(0.07, 0.06, up, [[a, 1]]), ar(0.2, bare ? 0.07 : 0.058, up, [[a, 1]]), ...(bare ? [ar(0.3, 0.074, up, [[a, 1]]), ar(0.3, 0.05, skin, [[a, 1]])] : [ar(0.2, 0.058, top, [[a, 1]])]), ar(0.36, 0.052, low, [[a, 1]]), ar(0.46, 0.048, low, [[a, 0.75], [q, 0.25]]), ar(0.52, 0.047, low, [[a, 0.5], [q, 0.5]]), ar(0.58, 0.047, low, [[a, 0.25], [q, 0.75]]), ar(0.7, 0.045, low, [[q, 1]]), ar(0.84, 0.04, low, [[q, 1]]),
      ...(bare ? [] : [ar(0.84, 0.045, cuff, [[q, 1]]), ar(0.92, 0.044, cuff, [[q, 1]])]), ar(0.92, 0.034, glove, [[q, 1]]), ar(0.98, 0.031, glove, [[q, 1]]), ar(1.02, 0.004, glove, [[q, 1]])], 12);
    const hk = new Kit(), hz = l * (baby ? 0.9 : 1); hk.ball(0.04 * hz, { x, y: at(1.05) - 0.018 * hz, z: 0.006, s: [0.62, 1.15, 0.95], c: glove, rough: 0.7 }).ball(0.036 * hz, { x, y: at(1.05) - 0.055 * hz, z: 0.012, s: [0.55, 1, 0.85], c: glove, rough: 0.7, d: 1 }).ball(0.016 * hz, { x: x - s * 0.012, y: at(1.05) - 0.02 * hz, z: 0.04 * hz, s: [0.8, 1.7, 0.9], rx: -0.5, c: glove, rough: 0.7, d: 1 });
    if (field) hk.torus(0.05 * l, 0.009, { x, y: at(0.56), c: dark, seg: 14 }).box(0.03, 0.055, 0.02, { x: x + s * 0.045 * l, y: at(0.8), z: 0, ry: Math.PI / 2, c: PAL.dark }).box(0.022, 0.03, 0.02, { x: x + s * 0.05 * l, y: at(0.785), z: 0, ry: Math.PI / 2, c: trim, glow: 0.8 });
    F.kit(hk, q);
    // ---------------------------------------------------------- pernas e botas
    const h = s < 0 ? B.legL : B.legR, k = s < 0 ? B.shinL : B.shinR, ft = s < 0 ? B.footL : B.footR, lx = s * f.hipW, ly = (t: number) => hy - L * t;
    const lr = (t: number, r: number, c: string, w: W, z = 0): Ring => ({ y: ly(t), x: lx, z: z * l, rx: r * l, rz: r * l * 1.04, c, w }), short = kid, lo = short ? skin : legs, chub = baby ? 1.22 : 1;
    F.loft([lr(-0.07, 0.05, legs, [[H, 0.7], [h, 0.3]]), lr(-0.02, 0.083, legs, [[H, 0.5], [h, 0.5]], -0.004), lr(0.08, 0.09, legs, [[H, 0.18], [h, 0.82]], -0.002), lr(0.22, 0.082 * chub, legs, [[h, 1]]), lr(0.36, 0.071 * chub, legs, [[h, 1]]), lr(0.36, 0.071 * chub, lo, [[h, 1]]), lr(0.46, 0.063 * chub, lo, [[h, 0.75], [k, 0.25]], 0.003), lr(0.51, 0.061 * chub, lo, [[h, 0.5], [k, 0.5]], 0.004), lr(0.56, 0.061 * chub, lo, [[h, 0.25], [k, 0.75]], 0.002), lr(0.68, 0.062 * chub, lo, [[k, 1]], -0.008), lr(0.8, 0.054, lo, [[k, 1]], -0.005),
      lr(0.8, 0.061, boots, [[k, 1]], -0.004), lr(0.83, 0.064, boots, [[k, 1]], -0.004), lr(0.94, 0.054, boots, [[k, 0.8], [ft, 0.2]], -0.002), lr(1.02, 0.053, boots, [[ft, 0.8], [k, 0.2]])], 14);
    const bk = new Kit(), bz = l * (baby ? 0.72 : 1); bk.ball(0.07 * bz, { x: lx, y: foot * 0.62, z: 0.012 * bz, s: [0.82, 0.72, 0.95], c: boots, rough: 0.75 }).ball(0.075 * bz, { x: lx, y: foot * 0.5, z: 0.085 * bz, s: [0.74, 0.56, 1.05], c: boots, rough: 0.75 });
    if (!baby) { bk.ball(0.08 * bz, { x: lx, y: 0.014, z: 0.048 * bz, s: [0.74, 0.19, 1.62], c: grown ? '#1d2329' : '#e6e4da', rough: 0.9 }); F.kit(new Kit().torus(0.063 * l, 0.009, { x: lx, y: ly(0.815), z: -0.004 * l, c: suit ? mix(boots, '#ffffff', 0.25) : grown ? trim : deep, seg: 14 }), k); }
    F.kit(bk, ft);
    if (field || own) F.kit(new Kit().ball(0.05 * l, { x: lx, y: ly(0.52), z: 0.045 * l, s: [0.95, 1.25, 0.5], c: grown ? trim : '#5c6975', rough: 0.55 }), k);
    if (field) F.kit(new Kit().box(0.03, 0.12, 0.07, { x: lx + s * 0.088 * l, y: ly(0.32), b: 0.012, c: grey }), h);
  }
  // ------------------------------------------------------------ detalhes da roupa
  const ck = new Kit(), wk = new Kit();
  // Panos que caem abaixo da cintura seguem as duas pernas, cada lado com a sua.
  const cloth = (rings: [t: number, rx: number, rz: number, c: string][], z = 0) => F.loft(rings.map(([t, rx, rz, c]) => tr(t, rx, rz, c, t > 0.06 ? [[H, t > 0.25 ? 0.3 : 0.75], [S, t > 0.25 ? 0.7 : 0.25]] : (x) => { const k = Math.min(0.82, (0.06 - t) * 1.35), r = 0.5 + 0.5 * Math.max(-1, Math.min(1, x * 1.6)); return [[H, 1 - k], [B.legL, k * (1 - r)], [B.legR, k * r]]; }, z)), 20, 0.92);
  const strap = (c: string, w = 0.03) => { for (const s of [-1, 1]) ck.box(w, T * 0.5, 0.018, { x: s * 0.07 * g, y: Y(0.52), z: 0.104 * g, rx: -0.16, c }).box(w, T * 0.7, 0.018, { x: s * 0.07 * g, y: Y(0.26), z: -0.115 * g, c }).ball(0.012, { x: s * 0.07 * g, y: Y(0.68), z: 0.133 * g, c: PAL.brass, metal: 0.7, d: 1 }); };
  if (suit === 'wool') {
    cloth([[0.2, 0.166, 0.125, fc], [0.04, 0.178, 0.14, fc], [-0.05, 0.186, 0.148, fc], [-0.05, 0.189, 0.151, fd], [-0.13, 0.187, 0.149, fd], [-0.135, 0.15, 0.115, fd]]); ck.torus(0.07 * g, 0.026, { y: Y(1.0), z: -0.004, s: [1.05, 1.05, 1.5], c: fd, seg: 18, rough: 1 }); for (let i = 0; i < 4; i++) ck.cyl(0.0125, 0.0125, 0.01, 8, { y: Y(0.84 - i * 0.16), z: (0.119 + (i === 1 ? 0.015 : i === 2 ? 0.01 : i ? 0.004 : 0.004)) * g, rx: Math.PI / 2, c: '#a9713f' });
    for (const s of [-1, 1]) { wk.box(0.082, 0.07, 0.022, { x: s * 0.088 * g, y: Y(-0.02), z: 0.131 * g, ry: s * 0.4, b: 0.008, c: mix(fc, '#ffffff', 0.14), rough: 1 }); ck.box(0.026, T * 0.62, 0.012, { x: s * 0.052 * g, y: Y(0.26), z: 0.121 * g, b: 0.004, c: mix(fc, '#ffffff', 0.12), rough: 1 }); }
  } else if (suit === 'poncho') {
    const a2 = (y: number): ((x: number) => W) => (x) => { const k = Math.min(0.55, Math.max(0, Math.abs(x) - 0.45) * 1.1) * y; return [[x < 0 ? B.armL : B.armR, k], [C, (1 - k) * 0.7], [S, (1 - k) * 0.3]]; }, r = (t: number, rx: number, rz: number, c: string, k = 1) => tr(t, rx, rz, c, a2(k), 0, { rough: 1 }), li = mix(fd, '#ffffff', 0.35);
    F.loft([r(0.13, 0.262, 0.2, fc), r(0.12, 0.3, 0.232, li), r(0.17, 0.298, 0.23, li), r(0.17, 0.298, 0.23, fc), r(0.27, 0.293, 0.222, fc), r(0.27, 0.293, 0.222, fd), r(0.37, 0.287, 0.213, fd), r(0.37, 0.287, 0.213, li), r(0.41, 0.284, 0.209, li), r(0.41, 0.284, 0.209, fc), r(0.62, 0.274, 0.186, fc), r(0.78, 0.268, 0.164, fc, 0.9), r(0.88, 0.248, 0.142, fc, 0.75), r(0.95, 0.2, 0.118, fc, 0.4), r(0.99, 0.125, 0.092, fc, 0), r(1.0, 0.085, 0.078, fd, 0), r(1.03, 0.082, 0.076, fd, 0)], 22, 0.95); wk.torus(0.152 * g, 0.014, { y: Y(0.12), s: [1, 0.77, 1.2], c: '#5e4630', seg: 18 });
  } else if (suit === 'overall') {
    ck.box(0.2 * g, T * 0.34, 0.03, { y: Y(0.36), z: 0.115 * g, b: 0.01, c: fc }).box(0.1 * g, T * 0.14, 0.018, { y: Y(0.44), z: 0.134 * g, c: night2 }).box(0.01, 0.075, 0.01, { x: 0.022, y: Y(0.52), z: 0.142 * g, c: '#f0c03e' }); strap(fc, 0.034); wk.torus(0.153 * g, 0.024, { y: Y(0.15), s: [1, 0.78, 1.4], c: '#7a5238', seg: 22 }).box(0.05, 0.04, 0.02, { y: Y(0.11), z: 0.13 * g, c: PAL.brass, metal: 0.7 });
    for (const [x, z, a] of [[-0.15, 0.05, -0.9], [0.152, 0.04, 0.95]]) wk.box(0.082, 0.1, 0.046, { x: x * g, y: Y(0.01), z: z * g, ry: a, b: 0.012, c: '#8a6242' }); wk.box(0.018, 0.12, 0.018, { x: 0.165 * g, y: Y(0.06), z: 0.05 * g, rz: 0.15, c: PAL.steel, metal: 0.8 }).cyl(0.012, 0.012, 0.09, 6, { x: -0.16 * g, y: Y(0.1), z: 0.06 * g, c: PAL.red });
  } else if (suit === 'coat') {
    cloth([[0.24, 0.158, 0.117, fc], [0.08, 0.17, 0.131, fc], [-0.12, 0.186, 0.15, fc], [-0.38, 0.206, 0.17, fc], [-0.62, 0.218, 0.182, fc], [-0.63, 0.19, 0.155, fc]]); ck.box(0.066 * g, T * 0.46, 0.02, { y: Y(0.5), z: 0.108 * g, rx: -0.06, b: 0.006, c: mix(fd, '#ffffff', 0.1) }); for (const s of [-1, 1]) ck.box(0.04, T * 0.34, 0.014, { x: s * 0.05 * g, y: Y(0.6), z: 0.118 * g, rz: s * -0.24, rx: -0.12, b: 0.005, c: mix(fc, '#aab4b8', 0.25) });
    ck.box(0.05, 0.045, 0.012, { x: 0.092 * g, y: Y(0.62), z: 0.116 * g, ry: 0.35, c: mix(fc, '#aab4b8', 0.22) }).cyl(0.005, 0.005, 0.07, 5, { x: 0.085 * g, y: Y(0.66), z: 0.124 * g, c: PAL.teal, glow: 0.4 }).cyl(0.005, 0.005, 0.07, 5, { x: 0.1 * g, y: Y(0.65), z: 0.12 * g, c: PAL.red }); for (let i = 0; i < 3; i++) ck.ball(0.0095, { y: Y(0.46 - i * 0.14), z: (0.121 - i * 0.002) * g, s: [1, 1, 0.5], c: '#6b7780', d: 1 }); for (const s of [-1, 1]) wk.box(0.075, 0.065, 0.014, { x: s * 0.092 * g, y: Y(-0.09), z: 0.131 * g, ry: s * 0.45, c: mix(fc, '#aab4b8', 0.22) });
  } else if (suit === 'vest') {
    F.loft([tr(0.1, 0.145, 0.108, fc, [[H, 0.7], [S, 0.3]]), tr(0.1, 0.168, 0.13, fc, [[H, 0.7], [S, 0.3]]), tr(0.32, 0.163, 0.122, fc, [[S, 0.75], [H, 0.25]], 0.004), tr(0.5, 0.17, 0.127, fc, [[S, 0.5], [C, 0.5]], 0.006), tr(0.68, 0.184, 0.133, fc, [[C, 1]], 0.004), tr(0.8, 0.176, 0.125, fc, [[C, 1]], -0.002), tr(0.9, 0.167, 0.108, fc, [[C, 1]], -0.008), tr(0.965, 0.118, 0.09, fc, [[C, 1]], -0.008), tr(0.975, 0.09, 0.076, fc, [[C, 1]], -0.008)], 18, 0.88); ck.box(0.03 * g, T * 0.56, 0.02, { y: Y(0.34), z: 0.119 * g, b: 0.004, c: cream });
    for (const s of [-1, 1]) for (const [y, w] of [[0.66, 0.062], [0.4, 0.07], [0.17, 0.076]]) ck.box(w * g, 0.052, 0.024, { x: s * 0.085 * g, y: Y(y), z: 0.124 * g, ry: s * 0.4, b: 0.008, c: fd }).box((w + 0.008) * g, 0.014, 0.028, { x: s * 0.085 * g, y: Y(y) + 0.045, z: 0.125 * g, ry: s * 0.4, b: 0.004, c: mix(fd, '#161c22', 0.25) }); ck.cyl(0.02, 0.02, 0.012, 10, { x: -0.03 * g, y: Y(0.86), z: 0.122 * g, rx: Math.PI / 2 - 0.3, c: PAL.brass, metal: 0.8 });
    ck.box(0.24 * g, T * 0.5, 0.115, { y: Y(0.34), z: -0.188 * g, b: 0.035, c: '#7a5a3c', rough: 0.9 }).cyl(0.045, 0.045, 0.27 * g, 10, { y: Y(0.92), z: -0.19 * g, rz: Math.PI / 2, c: fd, rough: 1 }); for (const s of [-1, 1]) ck.box(0.014, T * 0.56, 0.122, { x: s * 0.07 * g, y: Y(0.33), z: -0.191 * g, c: '#4f3a26' }); wk.torus(0.153 * g, 0.018, { y: Y(0.08), s: [1, 0.78, 1.4], c: '#4f3a26', seg: 20 });
  } else if (suit === 'flower') {
    cloth([[0.2, 0.156, 0.118, fc], [0.06, 0.17, 0.132, fc], [-0.14, 0.192, 0.158, fc], [-0.34, 0.212, 0.18, fc], [-0.34, 0.214, 0.182, fd], [-0.4, 0.217, 0.185, fd], [-0.405, 0.19, 0.16, fd]]); ck.box(0.19 * g, T * 0.36, 0.026, { y: Y(0.34), z: 0.114 * g, b: 0.01, c: fc }); strap(fc, 0.026); wk.torus(0.154 * g, 0.015, { y: Y(0.17), s: [1, 0.78, 1.4], c: fd, seg: 22 }); for (const s of [-1, 1]) wk.ball(0.034, { x: s * 0.032, y: Y(0.17), z: -0.135 * g, s: [1.1, 0.8, 0.5], d: 1, c: fd });
    const bl = (k: Kit, x: number, y: number, z: number, c: string) => { for (let j = 0; j < 5; j++) k.ball(0.0105, { x: x + Math.sin(j * 1.257) * 0.014, y: y + Math.cos(j * 1.257) * 0.014, z, s: [1, 1, 0.4], d: 0, c }); k.ball(0.009, { x, y, z: z + 0.004, d: 0, c: '#ffd45e' }); }; bl(ck, -0.045 * g, Y(0.6), 0.131 * g, fd); bl(ck, 0.04 * g, Y(0.52), 0.131 * g, '#fff8ef'); bl(ck, -0.02 * g, Y(0.43), 0.131 * g, mix(fd, '#ffffff', 0.4)); bl(wk, 0.075 * g, Y(0.0), 0.126 * g, '#fff8ef'); bl(wk, -0.07 * g, Y(-0.03), 0.129 * g, fd); bl(wk, 0.005, Y(0.03), 0.138 * g, mix(fd, '#ffffff', 0.4));
  } else if (suit === 'party') {
    cloth([[0.22, 0.156, 0.117, fc], [0.06, 0.17, 0.131, fc], [-0.1, 0.19, 0.154, fc], [-0.24, 0.204, 0.17, fc], [-0.24, 0.206, 0.172, PAL.brass], [-0.27, 0.207, 0.173, PAL.brass], [-0.275, 0.18, 0.15, PAL.brass]]); wk.torus(0.155 * g, 0.026, { y: Y(0.17), s: [1, 0.78, 1.5], c: fd, seg: 24 }).ball(0.03, { x: 0.1 * g, y: Y(0.17), z: 0.1 * g, d: 1, c: fd }).box(0.032, 0.15, 0.012, { x: 0.112 * g, y: Y(-0.12), z: 0.118 * g, rz: 0.08, c: fd });
    for (let i = 0; i < 9; i++) { const t = i / 8; ck.box(0.05, 0.05, 0.014, { x: (-0.115 + t * 0.215) * g, y: Y(0.86 - t * 0.56), z: (0.103 + Math.sin(t * Math.PI) * 0.026) * g, ry: -0.5 + t * 0.9, rz: 0.75, b: 0.004, c: fd }); } for (const s of [-1, 1]) ck.ball(0.045 * l, { x: s * f.sh * 0.94, y: Y(0.905), s: [1.05, 0.45, 1], c: PAL.brass, metal: 0.7, rough: 0.3 }); for (let i = 0; i < 3; i++) ck.ball(0.01, { x: 0.02, y: Y(0.8 - i * 0.13), z: 0.128 * g, c: PAL.brass, metal: 0.8, d: 1 }); ck.torus(0.074 * g, 0.012, { y: Y(0.985), z: -0.005, c: PAL.brass, metal: 0.7, seg: 18 });
  } else if (grown) {
    ck.box(0.13, 0.085, 0.03, { y: Y(0.5), z: 0.112 * g, b: 0.012, c: dark }).box(0.05, 0.016, 0.02, { x: -0.025, y: Y(0.6), z: 0.123 * g, c: trim, glow: 0.8 }).box(0.022, 0.016, 0.02, { x: 0.035, y: Y(0.6), z: 0.123 * g, c: PAL.teal, glow: 0.8 });
    for (const x of [-0.105, 0.105]) ck.box(0.034, T * 0.44, 0.02, { x: x * g, y: Y(0.5), z: 0.098 * g, rx: -0.07, b: 0.008, c: grey });
    ck.box(0.27 * g, T * 0.62, 0.13, { y: Y(0.31), z: -0.185 * g, b: 0.04, c: PAL.hull2, rough: 0.5 }).box(0.2 * g, T * 0.3, 0.04, { y: Y(0.48), z: -0.25 * g, b: 0.015, c: trim, rough: 0.5 });
    for (const x of [-0.085, 0.085]) ck.cyl(0.043, 0.043, T * 0.5, 12, { x, y: Y(0.28), z: -0.262 * g, c: grey, metal: 0.4, rough: 0.35 }).ball(0.043, { x, y: Y(0.78), z: -0.262 * g, s: [1, 0.6, 1], c: grey, metal: 0.4, rough: 0.35, d: 1 });
    ck.cyl(0.006, 0.006, 0.2, 5, { x: 0.12, y: Y(0.9), z: -0.2 * g, c: dark }).ball(0.014, { x: 0.12, y: Y(0.9) + 0.2, z: -0.2 * g, c: PAL.red, glow: 0.9, d: 1 });
    wk.torus(0.152 * g, 0.021, { y: Y(0.165), s: [1, 0.77, 1.4], c: dark, seg: 22 }).box(0.055, 0.045, 0.02, { y: Y(0.125), z: 0.128 * g, c: PAL.brass, metal: 0.7, rough: 0.35 });
    for (const [x, z, r] of [[-0.15, 0.05, -0.9], [0.152, 0.04, 0.95], [0.135, -0.07, 2.2]]) wk.box(0.075, 0.075, 0.04, { x: x * g, y: Y(0.07), z: z * g, ry: r, b: 0.012, c: '#4b545c' });
  } else if (teen) {
    ck.box(0.012, T * 0.72, 0.012, { y: Y(0.2), z: 0.118 * g, c: fit ? fd : '#f0f2ee' }).box(0.24 * g, 0.05, 0.02, { y: Y(0.56), z: 0.112 * g, c: '#f0f2ee' }).torus(0.075 * g, 0.022, { y: Y(0.97), z: -0.01, s: [1.1, 1, 1], c: soft, seg: 16 }); // jaqueta com zíper, faixa e gola
    ck.box(0.22 * g, T * 0.52, 0.1, { y: Y(0.34), z: -0.165 * g, b: 0.035, c: deep, rough: 0.8 }).box(0.16 * g, T * 0.2, 0.05, { y: Y(0.38), z: -0.225 * g, b: 0.02, c: mix(deep, '#ffffff', 0.12), rough: 0.8 });
    wk.torus(0.152 * g, 0.014, { y: Y(0.165), s: [1, 0.77, 1.2], c: '#2b333a', seg: 20 });
  } else if (kid) { // jardineira: peito, alças e botões
    ck.box(0.17 * g, T * 0.34, 0.03, { y: Y(0.36), z: 0.112 * g, b: 0.01, c: trim }).box(0.09 * g, T * 0.13, 0.02, { y: Y(0.42), z: 0.131 * g, c: deep });
    for (const s of [-1, 1]) ck.box(0.028, T * 0.52, 0.018, { x: s * 0.068 * g, y: Y(0.5), z: 0.095 * g, rx: -0.2, c: trim }).box(0.028, T * 0.72, 0.018, { x: s * 0.068 * g, y: Y(0.24), z: -0.115 * g, c: trim }).ball(0.013, { x: s * 0.068 * g, y: Y(0.67), z: 0.128 * g, c: '#ffd86b', d: 1 });
    wk.box(0.09, 0.08, 0.045, { x: 0.13 * g, y: Y(0.04), z: 0.03, ry: 1.3, b: 0.015, c: '#a97a50' }); // bolsinha para as coisas catadas
  } else { ck.ball(0.012, { y: Y(0.66), z: 0.118 * g, c: deep, d: 1 }).ball(0.012, { y: Y(0.44), z: 0.124 * g, c: deep, d: 1 }).ball(0.012, { y: Y(0.22), z: 0.14 * g, c: deep, d: 1 }); }
  if (!ck.empty) F.kit(ck, C); if (!wk.empty) F.kit(wk, H);
  // ------------------------------------------------------------ cabeça
  const hb = ny + f.neck, hw: W = [[B.head, 1]], cheek = baby ? 1.13 : kid ? 1.07 : teen ? 1.01 : 1, hq = (y: number) => hb + y * hs;
  F.loft([{ y: ny - 0.03, rx: 0.052 * (0.45 + 0.55 * g), rz: 0.054 * (0.45 + 0.55 * g), z: -0.006, c: skin, w: [[C, 1]] }, { y: hb + 0.01, rx: 0.047 * (0.45 + 0.55 * g), rz: 0.05 * (0.45 + 0.55 * g), z: -0.004, c: skin, w: [[C, 0.4], [B.head, 0.6]] }, { y: hb + 0.06, rx: 0.05 * (0.45 + 0.55 * g), rz: 0.05 * (0.45 + 0.55 * g), z: -0.004, c: skin, w: hw }], 12);
  F.loft(HEAD.map(([y, rx, rz, z]) => { const ch = y > 0.015 && y < 0.1 ? cheek : 1; return { y: hq(y), rx: rx * hs * ch, rz: rz * hs * (ch > 1 ? 1.02 : 1), z: z * hs, c: skin, w: hw, rough: 0.66 }; }), 22);
  const fk = new Kit(), ek = new Kit(), u = (v: number) => v * hs, big = baby ? 1.26 : kid ? 1.18 : teen ? 1.08 : 1.02, ey = hq(baby ? 0.098 : kid ? 0.104 : 0.112), ex = u(0.034), ez = u(baby || kid ? 0.0885 : 0.0875), brow = mix(look.hair, '#000000', 0.15);
  for (const s of [-1, 1]) {
    const yw = s * 0.36, at = (d: number): [number, number] => [s * ex + Math.sin(yw) * u(d), ez + Math.cos(yw) * u(d)], [x0, z0] = at(0.001), [x1, z1] = at(0.0068 * big), [x2, z2] = at(0.0098 * big), [x3, z3] = at(0.0118 * big);
    ek.ball(u(0.0145) * big, { x: x0, y: ey, z: z0, ry: yw, s: [1, 1.12, 0.62], c: '#f1eee8', rough: 0.4 }).ball(u(0.0126) * big, { x: x1, y: ey - u(0.0006), z: z1, ry: yw, s: [0.94, 1.16, 0.4], c: look.eyes, rough: 0.25 }).ball(u(0.0074) * big, { x: x2, y: ey - u(0.0004), z: z2, ry: yw, s: [0.95, 1.15, 0.3], c: '#0c0a09', rough: 0.15 }).ball(u(0.0029) * big, { x: x3 + u(0.0028) * big, y: ey + u(0.0052) * big, z: z3 - s * u(0.0008), c: '#ffffff', glow: 0.3, d: 1 });
    fk.box(u(0.034), u(0.0058), u(0.01), { x: s * ex, y: ey + u(0.0225) * big + u(0.0055), z: u(0.0885), rz: s * -0.09, ry: s * 0.32, b: 0.002, c: brow }).ball(u(0.02), { x: s * u(0.089), y: hq(0.108), z: u(-0.006), s: [0.42, 1.12, 0.78], c: mix(skin, '#000000', 0.06), rough: 0.7 });
    if (baby || kid) fk.ball(u(0.017), { x: s * u(0.05), y: hq(0.07), z: u(0.071), s: [1, 0.8, 0.42], c: blush, rough: 0.8, d: 1 });
  }
  const nz = baby ? 0.7 : kid ? 0.82 : 1; fk.ball(u(0.0125) * nz, { y: hq(0.084), z: u(0.1), s: [1, 0.86, 1], c: mix(skin, '#c0503a', 0.08), rough: 0.6 }).ball(u(0.0085) * nz, { y: hq(0.098), z: u(0.0985), s: [0.9, 2, 0.8], c: skin, rough: 0.66, d: 1 });
  for (const s of [-1, 0, 1]) fk.box(u(0.0145), u(0.0056), u(0.008), { x: s * u(0.0132), y: hq(0.052) + Math.abs(s) * u(0.0038), z: u(0.0905) - Math.abs(s) * u(0.0032), rz: s * 0.5, ry: s * 0.3, b: 0.0015, c: mix(skin, '#6d1f1a', 0.72), rough: 0.5 });
  if ((look.old ?? 0) > 0.6) { for (const s of [-1, 1]) fk.torus(u(0.0225), u(0.0021), { rx: 0, ry: s * 0.26, x: s * (ex + u(0.001)), y: ey, z: ez + u(0.0145), c: '#4b545c', metal: 0.5, seg: 18 }).box(u(0.075), u(0.0035), u(0.0035), { x: s * (ex + u(0.031)), y: ey + u(0.004), z: ez - u(0.018), ry: s * 1.35, c: '#4b545c' }); fk.box(u(0.022), u(0.0035), u(0.0035), { y: ey + u(0.004), z: ez + u(0.018), c: '#4b545c' }); }
  F.kit(fk, B.head).kit(ek, B.eyes);
  hair(F, look, stage, hs, hq, hw, soft, deep, !baby && !!look.fit?.hat && COVER.includes(look.fit.hat));

  // ------------------------------------------------------------ esqueleto
  const J: [number, number, number][] = []; J[B.hips] = [0, hipY, 0]; J[B.spine] = [0, Y(0.22), 0]; J[B.chest] = [0, Y(0.5), 0]; J[B.head] = [0, hb, 0]; J[B.eyes] = [0, ey, ez];
  for (const s of [-1, 1]) { const [a, q, h, k, ft] = s < 0 ? [B.armL, B.foreL, B.legL, B.shinL, B.footL] : [B.armR, B.foreR, B.legR, B.shinR, B.footR]; J[a] = [s * f.sh, sy, 0]; J[q] = [s * f.sh, sy - A1, 0]; J[h] = [s * f.hipW, hy, 0]; J[k] = [s * f.hipW, hy - L1, 0]; J[ft] = [s * f.hipW, foot, 0]; }
  const bones = J.map(() => new THREE.Bone()); bones.forEach((b, i) => { const p = PARENT[i]; if (p < 0) b.position.set(...J[i]); else { b.position.set(J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]); bones[p].add(b); } });
  const geo = F.geo(), mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, hy, 0), hy + T + 0.6); mesh.boundingSphere = geo.boundingSphere.clone(); mesh.castShadow = true;
  return { mesh, bones, f, L1, L2, foot, headTop: hq(0.26) };
}

/** Chapéus que escondem o alto do cabelo: debaixo deles, o penteado fica rente. */
const COVER: HatId[] = ['straw', 'beanie', 'beret', 'helmet', 'cap'];
function hair(F: Flesh, look: Look, stage: Stage, hs: number, hq: (y: number) => number, w: W, soft: string, deep: string, hat: boolean) {
  const c = look.hair, u = (v: number) => v * hs, baby = stage === 'baby', st = baby ? 'buzz' : look.style, k = new Kit(), TAU = Math.PI * 2;
  // a = 0 é a testa, π é a nuca.
  const front = (a: number) => Math.max(0, Math.cos(a)) ** 1.5, back = (a: number) => Math.max(0, -Math.cos(a)), side = (a: number) => Math.abs(Math.sin(a));
  const P = (y: number): [number, number, number] => { const p = prof(Math.max(0.1, (y - hq(0)) / hs)), low = Math.max(0, 0.1 - (y - hq(0)) / hs); return [u(p[0] + low * 0.08), u(p[1] + low * 0.05), u(p[2] - low * 0.1)]; };
  const cap = (fr: number, sd: number, bk: number, th: (a: number, v: number) => number) => F.cap({ prof: P, top: hq(0.246), c, w, y0: (a) => { const F0 = front(a), K = back(a), D = Math.max(0, 1 - F0 - K) * (0.4 + 0.6 * side(a)), s = F0 + K + D; return hq((fr * F0 + bk * K + sd * D) / s); }, thick: (a, v) => u(th(a, v) * (hat ? 1 - 0.8 * Math.min(1, Math.max(0, v - 0.25) * 2.5) : 1)) });
  const wave = (a: number, n: number) => 0.5 + 0.5 * Math.sin(a * n);
  switch (st) {
    case 'short': cap(0.198, 0.125, 0.045, (a, v) => 0.008 + 0.012 * v + 0.004 * wave(a, 9)); if (!hat) for (let i = 0; i < 6; i++) k.ball(u(0.03), { x: u(-0.045 + i * 0.018), y: hq(0.222 + (i % 2) * 0.006), z: u(0.062 - Math.abs(i - 2) * 0.007), s: [0.85, 0.62, 1.35], rx: -0.5, ry: -0.3, c, rough: 0.88, d: 1 }); break;
    case 'long': cap(0.202, 0.03, -0.1, (a, v) => 0.012 + 0.012 * v + 0.004 * wave(a, 11) + 0.006 * back(a)); if (!hat) k.ball(u(0.045), { x: u(0.04), y: hq(0.214), z: u(0.055), s: [1.3, 0.55, 0.9], rz: -0.35, c, rough: 0.88 }).ball(u(0.045), { x: u(-0.035), y: hq(0.216), z: u(0.055), s: [1.2, 0.5, 0.9], rz: 0.4, c, rough: 0.88 }); break;
    case 'bob': cap(0.182, 0.03, 0.005, (a, v) => 0.014 + 0.01 * v + 0.006 * (1 - v)); break;
    case 'bun': cap(0.2, 0.115, 0.055, (a, v) => 0.007 + 0.009 * v + 0.002 * wave(a, 14)); k.ball(u(0.047), { y: hq(hat ? 0.115 : 0.215), z: u(hat ? -0.125 : -0.098), s: [1, 0.92, 0.92], c, rough: 0.88 }).torus(u(0.03), u(0.007), { y: hq(hat ? 0.125 : 0.196), z: u(hat ? -0.1 : -0.074), rx: 0.95, c: look.trim, seg: 14 }); break;
    case 'braid': { cap(0.202, 0.105, 0.03, (a, v) => 0.008 + 0.01 * v + 0.002 * wave(a, 12)); for (let i = 0; i < 7; i++) k.ball(u(0.03 - i * 0.0018), { x: u(i % 2 ? 0.005 : -0.005), y: hq(0.07 - i * 0.032), z: u(-0.105 - Math.sin(i * 0.5) * 0.012), s: [1, 0.8, 0.8], c, rough: 0.88, d: 1 }); k.torus(u(0.018), u(0.006), { y: hq(-0.135), z: u(-0.11), c: look.trim, seg: 10 }); break; }
    case 'curly': cap(0.196, 0.105, 0.04, () => 0.012); for (let i = 0; i < 46; i++) { const v = i / 46, a = i * 2.39996, y = 0.255 - v * 0.17 - (Math.cos(a) < -0.2 ? v * 0.03 : 0); if ((Math.cos(a) > 0.35 && y < 0.2) || (hat && y > 0.165)) continue; const p = prof(Math.min(0.236, y)); k.ball(u(0.026 + 0.006 * ((i * 7) % 5) / 5), { x: Math.sin(a) * u(p[0] + 0.012), y: hq(Math.min(0.252, y + 0.008)), z: u(p[2]) + Math.cos(a) * u(p[1] + 0.012), c, rough: 0.92, d: 1 }); } break;
    case 'tuft': cap(0.2, 0.135, 0.06, (_a, v) => 0.003 + 0.004 * v); if (!hat) for (let i = 0; i < 7; i++) k.ball(u(0.031), { y: hq(0.232 - Math.abs(i - 2.2) * 0.008), z: u(0.075 - i * 0.027), s: [0.75, 1.15, 1], rx: -0.4 + i * 0.12, c, rough: 0.88, d: 1 }); break;
    default: cap(0.202, 0.128, 0.05, (_a, v) => 0.0035 + 0.003 * v);
  }
  if (baby) { // capuz com orelhinhas e uma mecha na testa
    k.ball(u(0.02), { y: hq(0.215), z: u(0.078), s: [0.7, 0.6, 1.2], c, rough: 0.88, d: 1 });
    F.cap({ prof: P, top: hq(0.252), c: soft, w, y0: (a) => hq(0.226 * Math.max(0, Math.cos(a)) ** 0.8 + (1 - Math.max(0, Math.cos(a)) ** 0.8) * (0.045 - 0.07 * back(a))), thick: (_a, v) => u(0.013 + 0.004 * v) });
    for (const s of [-1, 1]) k.ball(u(0.03), { x: s * u(0.062), y: hq(0.238), z: u(-0.012), s: [1, 1, 0.55], c: soft }).ball(u(0.018), { x: s * u(0.062), y: hq(0.24), z: u(0.0), s: [1, 1, 0.5], c: deep, d: 1 });
  }
  void TAU; if (!k.empty) F.kit(k, B.head);
}
