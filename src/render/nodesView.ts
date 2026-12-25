import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { NodeType } from '../data/campaigns/types';
import { R } from '../sim/planet/planet';
import { hash01 } from '../core/rng';
import { nodeModels } from './models/nodes';
import { modelMaterial } from './models/material';
import { Kit } from './models/kit';

const Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
const SHRINK: Partial<Record<NodeType, number>> = { rock: 0.5, sand: 0.6, soil: 0.6, iron: 0.45, copper: 0.45, aluminum: 0.45, silicon: 0.45, coal: 0.45, crystal: 0.4, scrap: 0.4, puddle: 0.7, bush: 0.4, ice: 0.6 };

/** Jazidas, árvores mortas e sucata: instanciadas, só as que estão à vista. */
export class NodesView {
  readonly group = new THREE.Group();
  private sets: { type: NodeType; mesh: THREE.InstancedMesh; ids: number[] }[] = [];
  private marks: THREE.InstancedMesh; private pebbles: THREE.InstancedMesh;
  private base: { p: THREE.Vector3; q: THREE.Quaternion; s: number }[] = [];
  private fx = new Map<number, { t: number; kind: 'hit' | 'gone' | 'back' }>();
  private dirty = true; private last = new THREE.Vector3(); private lastD = 0; private lastP = new THREE.Vector3(); markDirty() { this.dirty = true; }
  constructor(private sim: Sim) {
    const mat = modelMaterial(), models = nodeModels(sim.def.look), P = sim.planet;
    sim.s.nodes.forEach((n, i) => {
      up.set(n.dir.x, n.dir.y, n.dir.z); q.setFromUnitVectors(Y, up); q2.setFromAxisAngle(Y, hash01(i, 1) * 6.283); q.multiply(q2);
      this.base.push({ p: up.clone().multiplyScalar(R + P.heightAt(n.dir)), q: q.clone(), s: 0.82 + hash01(i, 2) * 0.42 });
    });
    for (const [type, kits] of Object.entries(models) as [NodeType, Kit[]][]) kits.forEach((k, v) => {
      const ids = sim.s.nodes.map((n, i) => (n.type === type && Math.floor(hash01(i, 4) * kits.length) === v ? i : -1)).filter((i) => i >= 0); if (!ids.length) return;
      const mesh = new THREE.InstancedMesh(k.geo(), mat, ids.length); mesh.castShadow = type !== 'puddle' && type !== 'sand'; mesh.receiveShadow = true; mesh.frustumCulled = false;
      this.sets.push({ type, mesh, ids }); this.group.add(mesh);
    });
    const mk = new Kit(); mk.lathe([[0, 0], [0.24, 0.34], [0, 0.6]], 4, { c: '#ffb648', glow: 0.9 });
    this.marks = new THREE.InstancedMesh(mk.geo(), mat, 256); this.marks.frustumCulled = false; this.marks.count = 0;
    const pb = new Kit(); pb.ball(0.2, { d: 0, y: 0.05, c: sim.def.look.rock, rough: 1, s: [1.2, 0.7, 1] }); pb.ball(0.11, { d: 0, x: 0.32, z: 0.1, y: 0.03, c: sim.def.look.dirtB, rough: 1 });
    this.pebbles = new THREE.InstancedMesh(pb.geo(), mat, 1600); this.pebbles.frustumCulled = false; this.pebbles.receiveShadow = true; this.pebbles.count = 0;
    this.group.add(this.marks, this.pebbles);
    sim.bus.on('hit', ({ dir }) => { const i = sim.s.nodes.findIndex((n) => n.dir === dir); if (i >= 0 && !this.fx.has(i)) this.fx.set(i, { t: 0, kind: 'hit' }); });
    sim.bus.on('nodeGone', ({ i }) => this.fx.set(i, { t: 0, kind: 'gone' }));
    sim.bus.on('nodeBack', ({ i }) => this.fx.set(i, { t: 0, kind: 'back' }));
  }
  /** O relevo mudou: as jazidas acompanham o chão. */
  reground() { this.sim.s.nodes.forEach((n, i) => { const b = this.base[i]; if (b) b.p.set(n.dir.x, n.dir.y, n.dir.z).multiplyScalar(R + this.sim.planet.heightAt(n.dir)); }); this.dirty = true; }
  private matrix(i: number, out: THREE.Matrix4): boolean {
    const n = this.sim.s.nodes[i], b = this.base[i], f = this.fx.get(i); if (n.amount <= 0 && !(f?.kind === 'gone')) return false;
    let k = b.s * (1 - (SHRINK[n.type] ?? 0) * (1 - Math.max(0, n.amount) / n.max)); s.set(k, k, k); q.copy(b.q);
    if (f) {
      if (f.kind === 'hit') { const w = Math.sin(f.t * 40) * Math.exp(-f.t * 9) * 0.07; q2.setFromAxisAngle(O.set(1, 0, 0.4).normalize(), w); q.multiply(q2); s.y *= 1 - Math.abs(w); }
      else if (f.kind === 'gone') { if (n.type === 'tree') { q2.setFromAxisAngle(O.set(1, 0, 0), Math.min(1.5, f.t * f.t * 2.4)); q.multiply(q2); } k = Math.max(0, 1 - Math.max(0, f.t - 0.55) * 2.6); s.multiplyScalar(k); }
      else s.multiplyScalar(Math.min(1, f.t * 1.5));
    }
    out.compose(b.p, q, s); return true;
  }
  update(dt: number, target: THREE.Vector3, dist: number, time: number) {
    for (const [i, f] of this.fx) { f.t += dt; if (f.t > (f.kind === 'hit' ? 0.4 : 1)) this.fx.delete(i); }
    const moved = this.last.angleTo(target) * R > 5 || Math.abs(dist - this.lastD) > this.lastD * 0.12;
    if (moved || this.dirty || this.fx.size) {
      if (moved) { this.last.copy(target); this.lastD = dist; } this.dirty = false;
      const lim = Math.cos(Math.min(1.75, (dist * 1.7 + 45) / R)), N = this.sim.s.nodes;
      for (const set of this.sets) {
        let c = 0; const thin = dist > 330 && set.type !== 'tree';
        if (!thin) for (const i of set.ids) { const d = N[i].dir; if (d.x * target.x + d.y * target.y + d.z * target.z < lim) continue; if (this.matrix(i, m)) set.mesh.setMatrixAt(c++, m); }
        set.mesh.count = c; set.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    // Losangos sobre o que foi marcado para coleta.
    let c = 0; if (dist < 150) this.sim.s.nodes.forEach((n, i) => { if (!n.marked || n.amount <= 0 || c >= 256) return; const b = this.base[i]; up.copy(b.p).normalize(); const k = Math.max(1, dist / 55); O.copy(b.p).addScaledVector(up, (n.type === 'tree' ? 3.7 : 2.1) + Math.sin(time * 3 + i) * 0.14); q2.setFromAxisAngle(Y, time * 1.6); m.compose(O, q.copy(b.q).multiply(q2), s.set(k, k, k)); this.marks.setMatrixAt(c++, m); });
    this.marks.count = c; if (c) this.marks.instanceMatrix.needsUpdate = true;
    this.pebble(target, dist);
  }
  /** Pedrinhas espalhadas perto da câmera, só para dar escala ao chão. */
  private pebble(t: THREE.Vector3, dist: number) {
    this.pebbles.visible = dist < 95; if (!this.pebbles.visible || this.lastP.angleTo(t) * R < 7) return; this.lastP.copy(t);
    const P = this.sim.planet, g = P.grid; let c = 0; const free = [...this.sim.s.springs, ...this.sim.s.fossils.sites].map((o) => o.d).filter((d) => d.x * t.x + d.y * t.y + d.z * t.z > 0.9), lim = Math.cos(2.7 / R);
    for (const cell of g.within({ x: t.x, y: t.y, z: t.z }, 58 / R)) {
      if (c >= 1600) break; if (free.some((d) => d.x * g.pos[cell * 3] + d.y * g.pos[cell * 3 + 1] + d.z * g.pos[cell * 3 + 2] > lim)) continue; const r = hash01(cell, 91); if (r > 0.17 || P.finalDepth(cell) > -0.2) continue;
      up.set(g.pos[cell * 3], g.pos[cell * 3 + 1], g.pos[cell * 3 + 2]); q.setFromUnitVectors(Y, up); q2.setFromAxisAngle(Y, r * 200); q.multiply(q2); const k = 0.5 + r * 7; m.compose(O.copy(up).multiplyScalar(R + P.h[cell]), q, s.set(k, k, k)); this.pebbles.setMatrixAt(c++, m);
    }
    this.pebbles.count = c; this.pebbles.instanceMatrix.needsUpdate = true;
  }
}
