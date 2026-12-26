import * as THREE from 'three';
import { GROW } from '../data/people';
import { hash01 } from '../core/rng';
import type { Sim } from '../sim/sim';
import type { Colonist } from '../sim/state';
import { echoNear, echoesOf, pastMix, radiusOf, restored, ruinOf } from '../sim/systems/lens';
import { INTACT, PROPS } from './models/before';
import { lensMaterial, type LensMat, type ModelMat } from './models/material';
import { Person } from './models/people';
import type { PoisView } from './models/pois';

const SKINS = ['#f0c8a4', '#c98d66', '#8a5a3c', '#5f3d2b', '#dba878'], HAIR = ['#33241c', '#6b4428', '#a9743f', '#d9b56a', '#8f8f92', '#1f1a1a'], STYLES = ['short', 'long', 'bun', 'curly'] as const, TRIMS = ['#d9793f', '#3f9f98', '#c986e0', '#f5c33a', '#d8453a', '#5f86a8'];
/** Uma ruína vista com os Óculos: a construção se refaz em volta de quem olha, e as pessoas voltam por um instante. */
export class LensView {
  readonly group = new THREE.Group(); id: string | null = null; k = 0; private shown = 0; private stage = new THREE.Group(); private mats: Record<'ruin' | 'whole' | 'field', LensMat>; private mesh: Partial<Record<'ruin' | 'whole' | 'field', THREE.Mesh>> = {}; private ghost: LensMat; private cast: Person[] = []; private set = -1; private up = new Map<string, THREE.Mesh>(); private spots: { x: number; z: number; fx: number; fz: number }[] = [];
  constructor(private sim: Sim, private pois: PoisView, private mat: ModelMat) { this.mats = { ruin: lensMaterial(), whole: lensMaterial(), field: lensMaterial() }; this.ghost = lensMaterial(true); this.group.add(this.stage); this.stage.visible = false; }
  open(id: string) { this.shut(); const p = ruinOf(this.sim, id), it = this.pois.items.find((x) => x.id === id); if (!p || !it) return; this.id = id; this.k = this.shown = 0; this.set = -1; this.stage.position.copy(it.o.position); this.stage.quaternion.copy(it.o.quaternion); const mk = (g: THREE.BufferGeometry, m: LensMat) => { const q = new THREE.Mesh(g, m); q.castShadow = false; q.receiveShadow = true; this.stage.add(q); return q; }; this.mesh.ruin = mk((it.o.children[0] as THREE.Mesh).geometry, this.mats.ruin); this.mesh.whole = mk(INTACT[p.def.kind]().geo(), this.mats.whole); this.mesh.field = mk(PROPS[pastMix(id, 1).prop]().geo(), this.mats.field); this.stage.visible = true; }
  shut() { if (!this.id) return; for (const [k, m] of Object.entries(this.mesh)) { m.removeFromParent(); if (k !== 'ruin') m.geometry.dispose(); } this.mesh = {}; this.clear(); this.stage.visible = false; this.id = null; }
  private clear() { for (const p of this.cast) { p.root.removeFromParent(); p.dispose(); } this.cast = []; }
  private people(i: number) {
    this.clear(); this.set = i; const e = echoesOf(this.id!)[i]; if (!e) return; const r = radiusOf(this.sim, this.id!), base = [...this.id!].reduce((a, x) => a * 31 + x.charCodeAt(0), 7 + i * 101) >>> 0, pair = e.act === 'talk' && e.n <= 3; this.spots = [];
    for (let j = 0; j < e.n; j++) {
      const q = (n: number) => hash01((base + j * 17) % 99991, n), kid = j >= e.n - (e.kids ?? 0), a = 0.35 + (pair ? 0.2 : 0.42) * (j - (e.n - 1) / 2) + (q(1) - 0.5) * 0.12, d = r * (pair ? 0.86 : 0.74 + q(2) * 0.24), x = Math.sin(a) * d, z = Math.cos(a) * d, face = pair ? [Math.sin(0.35) * d - x, Math.cos(0.35) * d - z] : e.act === 'wave' || e.act === 'sit' ? [Math.sin(a), Math.cos(a)] : [-x * 0.4 + (q(3) - 0.5) * r, -z * 0.4 + (q(4) - 0.2) * r];
      const c = { id: `eco${base}${j}`, name: '', look: { skin: SKINS[Math.floor(q(5) * 5)], hair: HAIR[Math.floor(q(6) * 6)], style: STYLES[Math.floor(q(7) * 4)], trim: TRIMS[Math.floor(q(8) * 6)], eyes: '#3d5a4a', fit: { suit: kid ? (['overall', 'flower', 'vest', 'poncho'] as const)[Math.floor(q(9) * 4)] : (['overall', 'coat', 'vest', 'flower', 'wool', 'party'] as const)[Math.floor(q(9) * 6)], c: 1 + Math.floor(q(10) * 10), d: Math.floor(q(11) * 12), hat: q(12) < 0.36 ? (['straw', 'cap', 'beret', 'bow'] as const)[Math.floor(q(13) * 4)] : null, h: 1 + Math.floor(q(14) * 10) } }, grow: kid ? GROW * 0.62 : GROW, years: 0, pos: { x: 0, y: 1, z: 0 }, fwd: { x: 1, y: 0, z: 0 }, anim: e.act, inside: 0, down: 0, inv: {}, needs: { food: 80, water: 80, rest: 80, energy: 80, temp: 80 }, health: 100, task: null, queue: [], soul: undefined } as unknown as Colonist;
      const p = new Person(c, this.ghost); this.stage.add(p.root); this.cast.push(p); this.spots.push({ x, z, fx: face[0], fz: face[1] });
    }
  }
  update(dt: number, time: number) {
    const s = this.sim; for (const id of s.s.lens.up) if (!this.up.has(id)) { const p = ruinOf(s, id), it = this.pois.items.find((x) => x.id === id); if (!p || !it) continue; const m = new THREE.Mesh(INTACT[p.def.kind]().geo(), this.mat); m.castShadow = m.receiveShadow = true; m.position.copy(it.o.position); m.quaternion.copy(it.o.quaternion); this.group.add(m); this.up.set(id, m); }
    for (const it of this.pois.items) { it.o.children[0].visible = !restored(s, it.id) && it.id !== this.id; const m = this.up.get(it.id); if (m) m.visible = it.id !== this.id; } if (!this.id) return;
    this.shown += (this.k - this.shown) * (1 - Math.exp(-dt * 7)); const mix = pastMix(this.id, this.shown), near = echoNear(this.id, this.k); for (const k of ['ruin', 'whole', 'field'] as const) { const m = this.mats[k]; m.l.uCut.value = mix[k]; m.l.uT.value = time % 100; this.mesh[k]!.visible = mix[k] > 0.004; m.l.uWarm.value = k === 'ruin' ? 0 : 0.5; }
    if (near && near.i !== this.set) { if (this.ghost.l.uFade.value < 0.06 || this.set < 0) this.people(near.i); } const goal = near && near.i === this.set ? near.sharp : 0; this.ghost.l.uFade.value += (goal - this.ghost.l.uFade.value) * (1 - Math.exp(-dt * 6)); this.ghost.l.uT.value = time % 100;
    const e = echoesOf(this.id)[this.set]; this.cast.forEach((p, j) => { const q = this.spots[j]; p.place(s, dt, q.x, 0.08, q.z, q.fx, q.fz, e.act === 'ball' && j % 2 ? 'jump' : e.act === 'carry' ? 'carry' : e.act, e.act === 'carry' ? 0.6 : 0); p.root.visible = this.ghost.l.uFade.value > 0.02; });
  }
  /** Rumo de quem olha a fachada de frente, um pouco de lado. */
  get front() { return new THREE.Vector3(-0.32, 0, -1).normalize().applyQuaternion(this.stage.quaternion); }
}
