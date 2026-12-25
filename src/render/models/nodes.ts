import type { NodeType } from '../../data/campaigns/types';
import type { PlanetLook } from '../../data/campaigns/types';
import { hash01 } from '../../core/rng';
import { Kit } from './kit';

const h = (i: number, j: number) => hash01(i, j);
function deadTree(v: number): Kit {
  const k = new Kit(), c = v ? '#7d6654' : '#6b5546', H = 2.7 + v * 0.7, bend = v ? 0.35 : -0.25;
  const at = (t: number): [number, number, number] => [bend * t * t, H * t, Math.sin(t * 3 + v) * 0.14];
  k.pipe([[0, -0.2, 0], at(0.3), at(0.6)], 0.19, { c, rough: 0.95, seg: 6, len: 7 }); k.pipe([at(0.55), at(0.8), at(1)], 0.115, { c, rough: 0.95, seg: 5, len: 5 });
  k.cone(0.34, 0.5, 6, { c, rough: 0.95, y: -0.15 });
  for (let i = 0; i < 7; i++) {
    const t = 0.42 + (i / 7) * 0.55, a = i * 2.4 + v, p = at(t), L = (1.35 - t * 0.8) * (0.8 + h(i, 3) * 0.5), e: [number, number, number] = [p[0] + Math.cos(a) * L, p[1] + L * (0.45 + h(i, 5) * 0.4), p[2] + Math.sin(a) * L], m: [number, number, number] = [p[0] + Math.cos(a) * L * 0.55, p[1] + L * 0.15, p[2] + Math.sin(a) * L * 0.55];
    k.pipe([p, m, e], 0.055, { c, rough: 0.95, seg: 4, len: 5 });
    if (i % 2 === 0) k.pipe([m, [m[0] + Math.cos(a + 0.9) * L * 0.4, m[1] + L * 0.35, m[2] + Math.sin(a + 0.9) * L * 0.4]], 0.03, { c, rough: 0.95, seg: 3, len: 2 });
  }
  return k;
}
function dryBush(): Kit { const k = new Kit(); for (let i = 0; i < 16; i++) { const a = i * 2.399, t = 0.35 + h(i, 2) * 0.75; k.cone(0.035, 0.5 + h(i, 4) * 0.5, 3, { x: Math.cos(a) * 0.12, z: Math.sin(a) * 0.12, rx: Math.sin(a) * t, rz: -Math.cos(a) * t, y: 0.22, c: i % 3 ? '#b39a62' : '#94763f', rough: 1 }); } return k; }
function rocks(n: number, r: number, cs: string[], seed: number, o: { metal?: number; rough?: number; glow?: number; flat?: number } = {}): Kit {
  const k = new Kit();
  for (let i = 0; i < n; i++) {
    const a = i * 2.3 + seed, d = i ? r * (0.45 + h(i, seed) * 0.75) : 0, s = r * (i ? 0.32 + h(i, seed + 2) * 0.4 : 0.85);
    k.ball(s, { d: 0, x: Math.cos(a) * d, z: Math.sin(a) * d, y: s * 0.35, rx: h(i, 7) * 3, ry: h(i, 8) * 3, c: cs[i % cs.length], rough: o.rough ?? 0.9, metal: o.metal ?? 0, glow: o.glow, s: [1, (o.flat ?? 0.8) * (0.8 + h(i, 6) * 0.4), 1] });
  }
  return k;
}
function ore(base: string, vein: string[], seed: number, o: { metal?: number; rough?: number; glow?: number } = {}): Kit {
  const k = rocks(7, 1.25, [base, base, '#5d4c42'], seed);
  for (let i = 0; i < 13; i++) { const a = i * 2.399 + seed, d = 0.35 + h(i, seed + 1) * 1.0, s = 0.16 + h(i, seed + 3) * 0.2; k.ball(s, { d: 0, x: Math.cos(a) * d, z: Math.sin(a) * d, y: 0.95 - d * 0.55 + h(i, 5) * 0.12, rx: i, ry: i * 2, c: vein[i % vein.length], rough: o.rough ?? 0.4, metal: o.metal ?? 0.6, glow: o.glow }); }
  return k;
}
function shards(n: number, c: string[], glow: number, H: number): Kit {
  const k = rocks(5, 0.9, ['#4d4650', '#5c5462'], 3);
  for (let i = 0; i < n; i++) { const a = i * 2.399, d = 0.12 + (i / n) * 0.75, L = H * (1 - i / n * 0.55), t = d * 0.75; k.at(Math.cos(a) * d, 0.1, Math.sin(a) * d, -a, () => { k.lathe([[0, 0], [0.17, 0.05], [0.15, L * 0.72], [0, L]], 6, { rz: -t, c: c[i % c.length], rough: 0.12, metal: 0.1, glow }); }); }
  return k;
}
/** Modelos de cada recurso do solo, com variações. */
export function nodeModels(look: PlanetLook): Record<NodeType, Kit[]> {
  const scrap = (s: number) => { const k = new Kit(); for (let i = 0; i < 10; i++) { const a = i * 2.4 + s, d = h(i, s) * 1.1, x = Math.cos(a) * d, z = Math.sin(a) * d; const c = ['#8b8f92', '#a4613a', '#5a6670', '#c9ccca', '#b5472f'][i % 5];
    if (i % 3 === 0) k.box(0.7, 0.07, 0.5, { x, z, y: 0.1 + h(i, 4) * 0.4, rx: h(i, 1) - 0.5, rz: h(i, 2) - 0.5, ry: i, c, metal: 0.7, rough: 0.55 }); else if (i % 3 === 1) k.cyl(0.13, 0.13, 0.9, 8, { x, z, y: 0.2, rx: 1.3, ry: i, c, metal: 0.7, rough: 0.5 }); else k.torus(0.28, 0.07, { x, z, y: 0.25, rx: 1.1, ry: i, seg: 10, c, metal: 0.7, rough: 0.6 }); }
    k.box(1.1, 0.5, 0.7, { y: -0.08, ry: 0.4 + s, rz: 0.22, c: '#7b8287', metal: 0.6, rough: 0.6 }); return k; };
  const mound = (c: string, c2: string) => { const k = new Kit(); k.dome(1.75, { y: -0.12, s: [1, 0.5, 0.8], c, rough: 1, seg: 14 }); k.dome(1.05, { x: 0.85, z: 0.75, y: -0.1, s: [1, 0.46, 0.9], c: c2, rough: 1, seg: 12 }); k.dome(0.8, { x: -1.05, z: 0.55, y: -0.1, s: [1, 0.5, 1], c: c2, rough: 1, seg: 12 }); return k; };
  const soil = mound('#6b4630', '#593823'); for (let i = 0; i < 9; i++) soil.ball(0.16 + h(i, 2) * 0.14, { d: 0, x: Math.cos(i * 2.4) * 1.3, z: Math.sin(i * 2.4) * 1.2, y: 0.12, c: '#4f3220', rough: 1 });
  const puddle = new Kit(); puddle.cyl(1.35, 1.35, 0.05, 18, { y: 0.02, s: [1, 1, 0.78], c: look.contam ? '#8fbf3a' : '#5d6a3c', rough: 0.06, metal: 0.25, glow: look.contam ? 0.25 : 0 }); for (let i = 0; i < 9; i++) puddle.ball(0.2, { d: 0, x: Math.cos(i * 0.7) * 1.38, z: Math.sin(i * 0.7) * 1.08, y: 0.03, c: look.rock, rough: 1, s: [1, 0.6, 1] });
  return {
    tree: [deadTree(0), deadTree(1)], bush: [dryBush()], rock: [rocks(4, 1.1, [look.rock, '#8c7a6c', '#7a6a5e'], 1), rocks(5, 0.95, ['#8d7f74', look.rock], 6)],
    sand: [mound(look.sand, look.sand)], soil: [soil],
    iron: [ore('#7a5444', ['#b4482a', '#c96a3c', '#8f3a24'], 2, { rough: 0.6, metal: 0.5 })], copper: [ore('#6f5b4a', ['#d9803e', '#3fae8e', '#e59a58'], 4)], aluminum: [ore('#8f8a86', ['#dfe6ea', '#c3ccd4'], 6, { rough: 0.3, metal: 0.8 })],
    silicon: [ore('#5e5f73', ['#8d9be0', '#6d78b8', '#b7c2f2'], 8, { rough: 0.15, metal: 0.5 })], coal: [ore('#2c2a2c', ['#17161a', '#222026'], 3, { rough: 0.35, metal: 0.2 })],
    crystal: [shards(9, ['#b79bff', '#8f6bff', '#d9c6ff'], 0.55, 1.9)], scrap: [scrap(1), scrap(5)], puddle: [puddle], ice: [shards(7, ['#d8f2ff', '#a9dcf2', '#f2fcff'], 0.14, 1.5)],
  };
}
