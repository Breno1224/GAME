import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { R } from '../sim/planet/planet';
import { hash01 } from '../core/rng';
import { offsetBearing, moveAlong, tangentTo, angle, type V3 } from '../core/math';
import { Kit } from './models/kit';
import { patch } from './shared';
import type { SpId } from '../data/fossils';
import { penguins, snowLine } from '../sim/systems/poles';
import { penguinKit, SP_KITS, SP_SIZE } from './models/revived';
import { face, surf, toV } from './geo';
import { meadow } from './planet/veg';

/** Quem voa, nada, pula ou anda; as espécies trazidas de volta seguem as mesmas regras. */
type Sp = 'insect' | 'butterfly' | 'bird' | 'hare' | 'fish' | 'frog' | 'deer' | 'penguin' | SpId;
const COUNT: Record<Sp, number> = { insect: 64, butterfly: 54, bird: 24, hare: 14, fish: 48, frog: 26, deer: 12, penguin: 26, dodo: 12, trike: 8, mammoth: 9, glypto: 8, crest: 9, trilo: 22 };
const FLY = new Set<Sp>(['bird', 'crest']), SWIM = new Set<Sp>(['fish', 'trilo']), SNOW = new Set<Sp>(['penguin', 'mammoth']);
/** Tamanho aproximado (m), para a foto do guia. */
export const SIZE: Record<Sp, number> = { insect: 0.5, butterfly: 0.6, bird: 2.2, hare: 0.9, fish: 0.8, frog: 0.6, deer: 2.4, penguin: 1.0, dodo: 1.4, trike: 2.4, mammoth: 2.8, glypto: 2.1, crest: 4.2, trilo: 0.9 };
const W = '#ffffff';
const KITS: Record<Sp, () => Kit> = {
  ...SP_KITS, penguin: penguinKit,
  insect: () => { const k = new Kit(); k.ball(0.05, { s: [0.9, 0.85, 1.5], c: '#f2b63a', d: 1 }); k.box(0.085, 0.075, 0.03, { y: -0.035, z: 0.012, c: '#2a201a' }).box(0.075, 0.07, 0.028, { y: -0.033, z: -0.045, c: '#2a201a' }); k.ball(0.034, { z: 0.085, c: '#2a201a', d: 1 }); for (const s of [-1, 1]) k.plate([[0.02 * s, -0.02], [0.15 * s, -0.07], [0.17 * s, 0.0], [0.03 * s, 0.03]], 0.004, { y: 0.04, c: '#e9f6ff', rough: 0.3 }); return k; },
  butterfly: () => {
    const k = new Kit(); k.box(0.022, 0.026, 0.2, { y: -0.013, c: '#2b211c' });
    const fore: [number, number][] = [[0.01, 0.0], [0.03, 0.09], [0.1, 0.17], [0.18, 0.205], [0.245, 0.195], [0.262, 0.15], [0.24, 0.09], [0.185, 0.035], [0.1, 0.0]], hind: [number, number][] = [[0.01, -0.005], [0.1, 0.005], [0.17, -0.02], [0.195, -0.075], [0.165, -0.135], [0.11, -0.165], [0.06, -0.145], [0.025, -0.08]], tip: [number, number][] = [[0.2, 0.2], [0.245, 0.198], [0.265, 0.15], [0.243, 0.088], [0.232, 0.1], [0.24, 0.15], [0.225, 0.18]];
    for (const s of [-1, 1]) { const f = (l: [number, number][]) => l.map(([x, z]) => [x * s, z] as [number, number]); k.plate(f(fore), 0.003, { c: W, rough: 0.8 }).plate(f(hind), 0.003, { c: '#f0e2d6', rough: 0.8 }).plate(f(tip), 0.006, { c: '#3a2a22' }); k.ball(0.014, { x: 0.17 * s, z: 0.13, s: [1, 0.35, 1], c: '#fff6e0', d: 0 }).ball(0.014, { x: 0.12 * s, z: -0.09, s: [1, 0.35, 1], c: '#3a2a22', d: 0 }); k.pipe([[0.006 * s, 0.01, 0.1], [0.04 * s, 0.045, 0.16]], 0.004, { c: '#2b211c', seg: 4 }); }
    return k;
  },
  bird: () => { const k = new Kit(); k.ball(0.2, { s: [0.75, 0.7, 1.7], c: '#f4f6f2', rough: 0.8 }); k.pipe([[0, 0.03, 0.3], [0, 0.16, 0.48], [0, 0.12, 0.7]], 0.045, { c: '#f4f6f2' }); k.cone(0.035, 0.26, 6, { rx: Math.PI / 2, y: 0.12, z: 0.82, c: '#f2a13c' }); k.box(0.06, 0.02, 0.6, { y: 0, z: -0.52, c: '#3a3f45' }); for (const s of [-1, 1]) k.plate([[0.1 * s, -0.24], [0.62 * s, -0.16], [1.18 * s, 0.1], [0.62 * s, 0.2], [0.1 * s, 0.24]], 0.02, { c: '#f4f6f2', rough: 0.8 }).plate([[0.85 * s, -0.08], [1.24 * s, 0.1], [0.85 * s, 0.16]], 0.024, { c: '#3a3f45' }); for (const s of [-1, 1]) k.box(0.025, 0.5, 0.025, { x: 0.06 * s, y: -0.6, z: -0.05, c: '#e08a3a' }); return k; },
  hare: () => { const k = new Kit(), c = '#b98d62'; k.ball(0.22, { y: 0.27, z: -0.05, s: [0.8, 0.9, 1.35], c, rough: 1 }); k.ball(0.13, { y: 0.44, z: 0.26, c, rough: 1, s: [0.85, 0.95, 1.1] }); for (const s of [-1, 1]) { k.box(0.05, 0.3, 0.03, { x: s * 0.05, y: 0.52, z: 0.2, rx: -0.35, c }); k.box(0.06, 0.2, 0.08, { x: s * 0.1, z: 0.17, c }); k.box(0.08, 0.2, 0.2, { x: s * 0.12, z: -0.2, c }); k.ball(0.02, { x: s * 0.1, y: 0.47, z: 0.33, d: 0, c: '#15100d' }); } k.ball(0.075, { y: 0.32, z: -0.36, d: 1, c: '#fff4e2', rough: 1 }); return k; },
  fish: () => { const k = new Kit(); k.ball(0.22, { s: [0.48, 0.74, 1.75], c: W, rough: 0.35, metal: 0.2 }); k.ball(0.17, { y: -0.055, z: 0.05, s: [0.5, 0.6, 1.7], c: '#fff3dc', rough: 0.5 }); k.plate([[0, 0.06], [0.19, 0.27], [0.12, 0], [0.19, -0.27], [0, -0.06]].map(([a, b]) => [b, -a] as [number, number]), 0.03, { z: -0.34, c: '#ffe3b8' }); k.box(0.03, 0.13, 0.26, { y: 0.1, z: -0.02, c: '#ffe3b8' }); for (const s of [-1, 1]) { k.plate([[0.08 * s, 0.1], [0.27 * s, 0.0], [0.1 * s, -0.04]], 0.015, { y: -0.03, c: '#ffe3b8' }); k.ball(0.027, { x: 0.085 * s, y: 0.045, z: 0.27, d: 1, c: '#14110f' }); } return k; },
  frog: () => { const k = new Kit(); k.ball(0.16, { y: 0.13, s: [1.05, 0.72, 1.25], rx: -0.25, c: W, rough: 0.45 }); k.ball(0.125, { y: 0.21, z: 0.14, s: [1.15, 0.7, 1], c: W, rough: 0.45 }); k.ball(0.115, { y: 0.115, z: 0.09, s: [1, 0.8, 1], c: '#fbf3c8', rough: 0.6 }); for (const s of [-1, 1]) { k.ball(0.048, { x: 0.085 * s, y: 0.29, z: 0.15, c: W, d: 1 }).ball(0.033, { x: 0.1 * s, y: 0.3, z: 0.175, c: '#ffd75e', d: 1 }).ball(0.019, { x: 0.108 * s, y: 0.303, z: 0.2, c: '#120e0b', d: 1 }); k.ball(0.075, { x: 0.15 * s, y: 0.1, z: -0.09, s: [0.7, 0.85, 1.6], c: '#d6e6c8', rough: 0.5 }); k.box(0.09, 0.022, 0.17, { x: 0.17 * s, y: 0, z: 0.0, c: '#c6d8b4' }); k.pipe([[0.11 * s, 0.15, 0.13], [0.15 * s, 0.07, 0.19], [0.14 * s, 0.015, 0.22]], 0.026, { c: W, seg: 5 }); k.box(0.075, 0.018, 0.08, { x: 0.145 * s, y: 0, z: 0.25, c: '#c6d8b4' }); } return k; },
  deer: () => { const k = new Kit(), c = '#c98343', d = '#6b4327'; k.ball(0.34, { y: 1.02, s: [0.8, 0.9, 1.75], c, rough: 1 }); k.pipe([[0, 1.15, 0.45], [0, 1.45, 0.66], [0, 1.68, 0.76]], 0.12, { c, rough: 1 }); k.ball(0.15, { y: 1.76, z: 0.87, s: [0.8, 0.85, 1.45], c, rough: 1 }); k.ball(0.055, { y: 1.72, z: 1.08, d: 1, c: '#241812' }); for (const s of [-1, 1]) { for (const z of [-0.38, 0.38]) k.cyl(0.035, 0.065, 0.95, 6, { x: s * 0.17, z, c: d }); k.box(0.17, 0.05, 0.08, { x: s * 0.17, y: 1.83, z: 0.76, rz: s * 0.4, c }); k.pipe([[s * 0.06, 1.85, 0.8], [s * 0.28, 2.15, 0.66], [s * 0.24, 2.48, 0.8]], 0.026, { c: '#efe2c4', seg: 5 }); k.pipe([[s * 0.25, 2.1, 0.68], [s * 0.42, 2.26, 0.86], [s * 0.42, 2.42, 0.92]], 0.02, { c: '#efe2c4', seg: 5 }); } k.ball(0.09, { y: 1.12, z: -0.6, d: 1, c: '#fff1dc', rough: 1 }); return k; },
};
// Movimento de patas e asas na GPU: x = fase, y = intensidade, z = asas recolhidas.
const MOVE = {
  insect: 'transformed.y += max(0.0, abs(position.x) - 0.04) * sin(uTime * 60.0 + gait.x) * 1.6;', butterfly: 'transformed.y += abs(position.x) * (0.35 + sin(uTime * 15.0 + gait.x) * 1.25); transformed.x *= 0.72 + 0.28 * cos(uTime * 15.0 + gait.x);',
  bird: 'float wg = step(0.09, abs(position.x)) * step(-0.05, position.y); transformed.y += wg * pow(max(abs(position.x), 0.0), 1.3) * sin(uTime * mix(2.0, 7.5, gait.y) + gait.x) * mix(0.12, 0.6, gait.y) * (1.0 - gait.z); transformed.x = mix(position.x, sign(position.x) * (0.12 + abs(position.x) * 0.045), gait.z * wg); transformed.z -= wg * gait.z * max(0.0, abs(position.x) - 0.1) * 0.62; transformed.y += wg * gait.z * 0.06; if (position.y < -0.05) transformed.y = mix(-0.03, position.y, gait.z);',
  hare: 'transformed.z += (0.25 - min(position.y, 0.25)) * sin(gait.x * 2.0 + sign(position.z) * 1.6) * 1.0 * gait.y;', fish: 'transformed.x += sin(uTime * mix(5.0, 11.0, gait.y) + gait.x + position.z * 5.0) * 0.1 * (0.45 - position.z);',
  frog: 'float hd = smoothstep(0.02, -0.14, position.z); transformed.z -= hd * gait.y * 0.2; transformed.y -= hd * gait.y * 0.05; transformed.y *= 1.0 + 0.05 * sin(uTime * 5.0 + gait.x) * (1.0 - gait.y);',
  deer: 'transformed.z += max(0.0, 0.92 - position.y) * sin(gait.x + (position.x * position.z > 0.0 ? 0.0 : 3.1416)) * 0.42 * gait.y;',
} as Record<Sp, string>;
const LEGS = (h: number, a: number) => `transformed.z += max(0.0, ${h.toFixed(2)} - position.y) * sin(gait.x + (position.x * position.z > 0.0 ? 0.0 : 3.1416)) * ${a.toFixed(2)} * gait.y; transformed.y += abs(sin(gait.x)) * 0.03 * gait.y;`;
Object.assign(MOVE, {
  penguin: '{ float w = sin(gait.x) * (0.05 + 0.2 * gait.y), y0 = transformed.y; transformed.x += y0 * w; transformed.y -= transformed.x * w * 0.6; transformed.x += sign(position.x) * step(0.19, abs(position.x)) * gait.y * 0.08; }',
  dodo: 'transformed.z += max(0.0, 0.38 - position.y) * sin(gait.x + (position.x > 0.0 ? 0.0 : 3.1416)) * 0.8 * gait.y; transformed.x += position.y * sin(gait.x) * 0.06 * gait.y; { float hd = smoothstep(0.2, 0.5, position.z) * smoothstep(0.75, 1.0, position.y); transformed.y -= hd * max(0.0, sin(uTime * 0.7 + gait.x * 0.13)) * 0.34 * (1.0 - gait.y); transformed.z += hd * sin(gait.x * 2.0) * 0.06 * gait.y; }',
  trike: LEGS(0.5, 0.7), glypto: LEGS(0.28, 0.9) + 'transformed.x += smoothstep(-0.6, -1.4, position.z) * sin(uTime * 1.4 + gait.x) * 0.16;',
  mammoth: LEGS(0.7, 0.5) + '{ float tk = smoothstep(0.85, 1.1, position.z) * smoothstep(1.2, 0.5, position.y) * step(abs(position.x), 0.12); transformed.x += tk * sin(uTime * 0.9 + gait.x) * 0.22; transformed.z += tk * sin(uTime * 0.6 + gait.x) * 0.12; }',
  crest: 'float wg = step(0.09, abs(position.x)); transformed.y += wg * pow(max(abs(position.x), 0.0), 1.35) * sin(uTime * mix(1.2, 4.2, gait.y) + gait.x) * mix(0.08, 0.36, gait.y);',
  trilo: 'transformed.y += sin(uTime * 6.0 + gait.x + position.z * 9.0) * 0.022;',
} satisfies Partial<Record<Sp, string>>);
const TINT: Partial<Record<Sp, string[]>> = { butterfly: ['#ff9d2e', '#5fb4ff', '#fff0a8', '#ff7fa8', '#b78bff', '#7be0c0'], fish: ['#ff8a3c', '#ffd15a', '#ff6a55', '#8fd8ff', '#f4f4ee'], frog: ['#6fc04a', '#4fae6a', '#9ccc3f', '#3f9f8c'] };
const SPEED: Record<Sp, number> = { insect: 2.1, butterfly: 1.25, bird: 7, hare: 3.4, fish: 1.5, frog: 2.4, deer: 1.5, penguin: 0.75, dodo: 1.2, trike: 1.1, mammoth: 1.15, glypto: 0.6, crest: 6, trilo: 0.7 };
const SCALE: Record<Sp, number> = { insect: 1.2, butterfly: 1.15, bird: 1, hare: 1, fish: 1.05, frog: 1.45, deer: 1, penguin: 1.15, ...SP_SIZE };
const FLOCK: Partial<Record<Sp, number>> = { bird: 6, fish: 6, butterfly: 3, penguin: 7, dodo: 3, mammoth: 3, crest: 3, trilo: 4 };
/** Passadas por segundo, em radianos. */
const WALK: Partial<Record<Sp, number>> = { penguin: 8, dodo: 9, trike: 5, mammoth: 4.2, glypto: 6 };
type Pool = 'water' | 'shore' | 'green' | 'field' | 'snow';
interface Beast { d: V3; to: V3; fwd: THREE.Vector3; t: number; g: number; on: number; s: number; h: number; land: boolean; fold: number }

/** Vida animal: cada espécie só aparece na medida em que a simulação diz que ela voltou. */
export class FaunaView {
  readonly group = new THREE.Group(); private sets: { sp: Sp; mesh: THREE.InstancedMesh; gait: THREE.InstancedBufferAttribute; list: Beast[] }[] = []; private anchor = new THREE.Vector3(9, 9, 9);
  private o = new THREE.Object3D(); private pools: Record<Pool, number[]> = { water: [], shore: [], green: [], field: [], snow: [] }; private scan = 0; private col = new THREE.Color();
  constructor(private sim: Sim) {
    for (const sp of Object.keys(COUNT) as Sp[]) {
      const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...(SWIM.has(sp) ? { transparent: true, opacity: 0.86 } : {}) }), { vPars: 'attribute vec3 gait; uniform float uTime;', vMain: MOVE[sp], key: 'fauna-' + sp });
      const g = KITS[sp]().geo(), gait = new THREE.InstancedBufferAttribute(new Float32Array(COUNT[sp] * 3), 3); g.setAttribute('gait', gait);
      const mesh = new THREE.InstancedMesh(g, mat, COUNT[sp]); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = sp !== 'insect' && !SWIM.has(sp) && sp !== 'butterfly'; if (SWIM.has(sp)) mesh.renderOrder = 3;
      for (let i = 0; i < COUNT[sp]; i++) mesh.setColorAt(i, this.col.set(TINT[sp]?.[i % TINT[sp]!.length] ?? W)); this.group.add(mesh);
      this.sets.push({ sp, mesh, gait, list: [] });
    }
  }
  /** Onde está cada bicho desenhado agora: o guia escolhe daqui o assunto da foto. */
  readonly shots: { sp: Sp; p: THREE.Vector3 }[] = [];
  private seen(sp: Sp, p: THREE.Vector3, on: number) { if (on > 0.7) this.shots.push({ sp, p: p.clone() }); }
  /** De 0 a 1: quanto da espécie existe agora, pela soltura do Centro de Biodiversidade ou pela volta natural. */
  amount(sp: Sp): number { const live = this.sim.s.fossils.live[sp as SpId]; if (sp in SP_KITS) return live ? 0.25 + 0.75 * live : 0; if (sp === 'penguin') return penguins(this.sim); const w = (this.sim.s.wild as unknown as Record<string, number>)[sp] ?? 0; return Math.min(1, Math.max((this.sim.s.species[sp] ?? 0) / 60, w)); }
  /** Lugares possíveis perto do que se olha: água funda, margens, verde e campos floridos. */
  private survey() {
    const P = this.sim.planet, g = P.grid, L = this.sim.life.life, fill = this.sim.s.env.hydro / 100, a = this.anchor, cos = Math.cos(62 / R), o: Record<Pool, number[]> = { water: [], shore: [], green: [], field: [], snow: [] }, line = snowLine(this.sim) + 0.03;
    for (let c = 0; c < g.count; c++) {
      if (g.pos[c * 3] * a.x + g.pos[c * 3 + 1] * a.y + g.pos[c * 3 + 2] * a.z < cos) continue; const dep = P.depth(c, fill);
      if (dep > 0.45) o.water.push(c); if (dep > 0.02 && dep < 0.3) o.shore.push(c); if (Math.abs(g.pos[c * 3 + 1]) > line) { if (dep < 0.02 && !P.steep[c] && !P.obst[c]) o.snow.push(c); continue; }
      if (dep < 0.02 && L[c] > 0.3 && !P.steep[c] && !P.obst[c]) { o.green.push(c); if (L[c] > 0.36 && meadow(P, c)[0] > 0) o.field.push(c); }
    }
    this.pools = o;
  }
  private from(p: Pool): V3 | null { const l = this.pools[p]; if (!l.length) return null; const c = l[Math.floor(Math.random() * l.length)], g = this.sim.planet.grid; return offsetBearing({ x: g.pos[c * 3], y: g.pos[c * 3 + 1], z: g.pos[c * 3 + 2] }, Math.random() * 6.283, (Math.random() * 0.7) / R); }
  private spawn(sp: Sp, near: V3): V3 | null {
    if (FLY.has(sp)) return offsetBearing(near, Math.random() * 6.283, (30 + Math.random() * 30) / R);
    if (SNOW.has(sp)) return this.from('snow'); if (SWIM.has(sp)) return this.from('water'); if (sp === 'frog') return this.from('shore');
    if (sp === 'butterfly' || sp === 'insect') return (Math.random() < 0.8 && this.sim.s.wild.flower > 0.05 ? this.from('field') : null) ?? this.from('green');
    return this.from('green');
  }
  private can(sp: Sp, d: V3): boolean {
    if (FLY.has(sp) || sp === 'insect' || sp === 'butterfly') return true; const P = this.sim.planet, c = P.grid.cellAt(d), dep = P.depth(c, this.sim.s.env.hydro / 100);
    if (SNOW.has(sp)) return dep < 0.05 && !P.obst[c] && !P.steep[c] && Math.abs(d.y) > snowLine(this.sim); return SWIM.has(sp) ? dep > 0.4 : sp === 'frog' ? dep < 0.4 && !P.obst[c] && !P.steep[c] : P.finalDepth(c) < 0.1 && !P.obst[c];
  }
  /** Próximo destino: perto, no meio de que a espécie gosta. */
  private wander(sp: Sp, b: Beast): V3 | null {
    const [lo, hi] = ({ fish: [2, 9], frog: [0.8, 2.6], butterfly: [0.8, 6], insect: [0.5, 5], hare: [4, 18], deer: [5, 22], bird: [30, 60], penguin: [1.5, 9], dodo: [2, 10], trike: [4, 16], mammoth: [4, 18], glypto: [2, 9], crest: [28, 60], trilo: [1.5, 6] } as Record<Sp, [number, number]>)[sp];
    for (let k = 0; k < 6; k++) { const d = offsetBearing(b.d, Math.random() * 6.283, (lo + Math.random() * (hi - lo)) / R); if (!this.can(sp, d)) continue; return d; }
    return null;
  }
  update(dt: number, target: THREE.Vector3, dist: number, time: number, cam: THREE.Vector3) {
    const tg = { x: target.x, y: target.y, z: target.z }, P = this.sim.planet, up = new THREE.Vector3(), v = new THREE.Vector3(), fill = this.sim.s.env.hydro / 100; this.group.visible = dist < 210;
    if (!this.group.visible) return;
    this.scan -= dt; const moved = this.anchor.angleTo(target) * R > 26; if (moved || this.scan <= 0) { if (moved) this.anchor.copy(target).normalize(); this.scan = 6; this.survey(); }
    this.shots.length = 0; for (const set of this.sets) {
      const { sp, mesh, gait, list } = set, small = sp === 'insect' || sp === 'butterfly' || sp === 'frog', want = small && dist > 120 ? 0 : Math.round(COUNT[sp] * this.amount(sp)), fl = FLOCK[sp] ?? 0;
      for (let q = 0; q < 6 && list.length < want; q++) { const i = list.length, lead = fl && i % fl ? list[i - (i % fl)] : null, d0 = lead ? offsetBearing(lead.d, Math.random() * 6.28, (0.6 + Math.random() * 2) / R) : this.spawn(sp, tg); if (!d0) break; const d = this.can(sp, d0) ? d0 : lead?.d ?? d0; list.push({ d, to: d, fwd: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), t: Math.random() * 6, g: 0, on: 0, s: 0.85 + hash01(i, 9) * 0.35, h: 9, land: false, fold: 0 }); }
      let n = 0;
      list.forEach((b, i) => {
        b.t += dt; const lead = fl && i % fl ? list[i - (i % fl)] : null, far = angle(b.d, tg) * R, keep = i < want && far < (FLY.has(sp) ? 95 : 80);
        b.on += ((keep ? 1 : 0) - b.on) * Math.min(1, dt * 1.6);
        if (!keep && b.on < 0.03) { if (i >= want) return; const d = lead && angle(lead.d, tg) * R < 70 ? lead.d : this.spawn(sp, tg); if (d) { b.d = b.to = d; b.on = 0.04; b.land = false; b.h = 9; } return; }
        const L = angle(b.d, b.to) * R, ph = i * 1.7; let mv = 0;
        const sit = sp === 'bird' && b.land && L < 0.6;
        if (L > 0.12 && !sit) {
          const t = tangentTo(b.d, b.to), nx = moveAlong(b.d, t, Math.min(L, SPEED[sp] * dt * (sp === 'bird' && b.land && L < 9 ? 0.35 + L / 14 : 1)) / R);
          if (this.can(sp, nx)) { b.d = nx; b.fwd.lerp(v.set(t.x, t.y, t.z), Math.min(1, dt * (FLY.has(sp) ? 1.6 : SWIM.has(sp) ? 3 : 6))); mv = 1; } else b.to = b.d;
        } else if (b.t > (sp === 'crest' ? 0 : sp === 'trike' || sp === 'mammoth' ? 6 + hash01(i, 6) * 5 : sp === 'glypto' ? 8 : sp === 'dodo' || sp === 'penguin' ? 3 + hash01(i, 6) * 5 : sp === 'trilo' ? 1.5 : sp === 'deer' ? 7 : sp === 'hare' ? 3 : sp === 'frog' ? 3 + hash01(i, 4) * 7 : sp === 'bird' ? (b.land ? 14 + hash01(i, 2) * 3 : 0) : sp === 'fish' ? 0.6 : 1.1)) {
          b.t = Math.random() * 1.2;
          if (sp === 'bird' && !lead) { b.land = !b.land && Math.random() < 0.5; const d = b.land ? this.from(Math.random() < 0.6 ? 'shore' : 'green') ?? this.from('green') : null; if (!d) b.land = false; b.to = d ?? this.wander(sp, b)!; }
          else if (lead) { const sp1 = sp === 'bird' ? (lead.land ? 1.4 : 2.6) : sp === 'crest' ? 4.5 : sp === 'mammoth' ? 4.4 : sp === 'penguin' ? 0.9 : SWIM.has(sp) ? 0.75 : 1.4, a = (i % fl) * 1.26 + hash01(i, 5), d = offsetBearing(lead.to, a, (sp1 * (0.6 + 0.5 * (i % fl))) / R); b.land = lead.land; b.to = this.can(sp, d) ? d : lead.to; }
          else b.to = this.wander(sp, b) ?? b.d;
        }
        // Quem voa em bando acompanha o líder quando ele muda de ideia.
        if (sp === 'bird' && lead && lead.land !== b.land) b.t = 99, b.to = b.d;
        b.g += (mv - b.g) * Math.min(1, dt * 5); let lift = 0; const o = this.o;
        if (sp === 'bird') { const hi = 8.5 + Math.sin(time * 0.4 + ph) * 1.6 + (i % 4) * 0.8, hw = b.land ? Math.min(hi, Math.max(0, L - 0.4) * 0.8) + 0.62 : hi; b.h += (hw - b.h) * Math.min(1, dt * (b.land ? 1.5 : 0.7)); lift = b.h; b.fold += ((b.land && b.h < 0.9 ? 1 : 0) - b.fold) * Math.min(1, dt * 4); }
        else if (sp === 'crest') { const hi = 11 + Math.sin(time * 0.3 + ph) * 2 + (i % 3) * 1.3; b.h += (hi - b.h) * Math.min(1, dt * 0.7); lift = b.h; }
        else if (sp === 'insect') lift = 0.55 + Math.sin(time * 4 + ph) * 0.22 + Math.sin(time * 9.7 + ph * 2) * 0.08; else if (sp === 'butterfly') lift = 0.85 + Math.sin(time * 1.7 + ph) * 0.42 + Math.sin(time * 5.3 + ph) * 0.12;
        else if (sp === 'hare') lift = Math.abs(Math.sin(time * 7 + ph)) * 0.34 * b.g; else if (sp === 'frog') lift = Math.abs(Math.sin(time * 5.2 + ph)) * 0.55 * b.g;
        let jump = 0;
        if (SWIM.has(sp)) {
          jump = i % 3 || sp !== 'fish' ? 0 : Math.max(0, Math.sin(time * 0.55 + ph * 2.3) - 0.955) / 0.045; const lv = R + P.waterLevel(P.grid.cellAt(b.d), fill);
          o.position.copy(toV(b.d, lv - 0.2 + (jump > 0 ? Math.sin(Math.min(1, jump) * Math.PI * 0.5) * 1.05 : Math.sin(time + ph) * 0.05)));
          // Desenhado um passo mais perto da câmera: aparece através da lâmina d'água sem mudar de lugar na tela.
          if (jump <= 0) o.position.addScaledVector(v.copy(cam).sub(o.position).normalize(), 0.75);
          if (sp === 'fish') mesh.setColorAt(n, this.col.set(TINT.fish![i % 5]).multiplyScalar(jump > 0 ? 1 : 0.55));
        } else if (sp === 'frog') { const c = P.grid.cellAt(b.d), dep = P.depth(c, fill); o.position.copy(dep > 0.05 ? toV(b.d, R + P.waterLevel(c, fill) - 0.05 + lift) : surf(P, b.d, lift)); }
        else o.position.copy(surf(P, b.d, lift));
        up.copy(o.position).normalize(); face(o, up, b.fwd); if (jump > 0) o.rotateX(Math.cos(time * 0.55 + ph * 2.3) * 5);
        if (sp !== 'fish' && TINT[sp]) mesh.setColorAt(n, this.col.set(TINT[sp]![i % TINT[sp]!.length]));
        o.scale.setScalar(b.s * b.on * SCALE[sp] * (sp === 'bird' ? 1 : 1)); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); if (WALK[sp]) b.fold += dt * WALK[sp]! * b.g; gait.setXYZ(n, WALK[sp] ? ph + b.fold : sp === 'deer' ? time * 6.4 + ph : sp === 'hare' ? time * 7 + ph : ph, b.g, WALK[sp] ? 0 : b.fold); this.seen(sp, o.position, b.on); n++;
      });
      if (list.length > want + 6) list.length = want + 6;
      mesh.count = n; if (n) { mesh.instanceMatrix.needsUpdate = true; gait.needsUpdate = true; if (TINT[sp] && mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
  }
}
