import * as THREE from 'three';
import { hash01 } from '../core/rng';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import { along, river, surface } from '../sim/systems/canoe';
import { groveK, groveSpots, groves } from '../sim/systems/grove';
import { bagN } from '../sim/systems/jobs';
import { rink } from '../sim/systems/frost';
import { face } from './geo';
import type { Particles } from './fx/particles';
import type { ModelMat } from './models/material';
import { canoeKit, loadKit, mangroveKit, raftKit } from './models/town';

const A = new THREE.Vector3(), F = new THREE.Vector3(), UP = new THREE.Vector3(), V = new THREE.Vector3(), O = new THREE.Object3D();
/** Canoa, balsa, corredeiras, manguezal e o gelo dos lagos. */
export class WatersView {
  readonly group = new THREE.Group(); private canoe: THREE.Mesh | null = null; private raft: THREE.Group | null = null; private load: THREE.Mesh | null = null; private trees: { key: string; m: THREE.InstancedMesh[] } = { key: '', m: [] }; private geos: THREE.BufferGeometry[] = []; private acc = 0; private cf = new THREE.Vector3(); private rf = new THREE.Vector3();
  constructor(private sim: Sim, private mat: ModelMat) {}
  private grow() {
    const S = this.sim, l = groves(S), key = l.map((b) => `${b.id}:${Math.floor(groveK(b) * 40)}`).join(); if (key === this.trees.key) return; this.trees.key = key; if (!this.geos.length) this.geos = [0, 1, 2].map((v) => mangroveKit(v).geo()); const by: THREE.Matrix4[][] = [[], [], []];
    for (const b of l) { const k = groveK(b), sp = groveSpots(S, b); sp.forEach((q, i) => { const g = Math.min(1, Math.max(0, (k * 1.25 - (i / sp.length) * 0.85) * 2.4)); if (g < 0.06) return; UP.set(q.d.x, q.d.y, q.d.z); O.position.copy(UP).multiplyScalar(R + S.planet.heightAt(q.d) + 0.25); F.set(hash01(i, 1) - 0.5, hash01(i, 2) - 0.5, hash01(i, 3) - 0.5); F.addScaledVector(UP, -F.dot(UP)).normalize(); face(O, UP, F); O.scale.setScalar(q.s * (0.25 + g * 0.95)); O.updateMatrix(); by[i % 3].push(O.matrix.clone()); }); }
    by.forEach((m, v) => { let o = this.trees.m[v]; if (!o || o.instanceMatrix.count < m.length) { if (o) this.group.remove(o); o = new THREE.InstancedMesh(this.geos[v], this.mat, Math.max(48, m.length + 24)); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); this.trees.m[v] = o; } o.count = m.length; m.forEach((x, i) => o.setMatrixAt(i, x)); o.instanceMatrix.needsUpdate = true; });
  }
  update(dt: number, time: number, dist: number, pt: Particles) {
    const S = this.sim, C = S.s.canoe, r = C ? river(S) : null; this.acc += dt; const tick = this.acc > 0.08; if (tick) this.acc = 0; this.grow(); for (const m of this.trees.m) if (m) m.visible = dist < 420;
    if (C && r) {
      if (!this.canoe) { this.canoe = new THREE.Mesh(canoeKit().geo(), this.mat); this.canoe.castShadow = true; this.raft = new THREE.Group(); const b = new THREE.Mesh(raftKit().geo(), this.mat); this.load = new THREE.Mesh(loadKit().geo(), this.mat); b.castShadow = this.load.castShadow = true; this.raft.add(b, this.load); this.group.add(this.canoe, this.raft); }
      const back = C.ph === 'up' || (C.ph === 'home' && S.b(C.hub) !== undefined && this.toward(r, C) < 0), put = (o: THREE.Object3D, x: number, side: number, flip: boolean, f: THREE.Vector3, rough: number) => { const p = along(r, x); UP.set(p.d.x, p.d.y, p.d.z); F.set(p.f.x, p.f.y, p.f.z).multiplyScalar(flip ? -1 : 1); if (f.lengthSq() < 0.1) f.copy(F); f.lerp(F, 1 - Math.exp(-dt * 4)); f.addScaledVector(UP, -f.dot(UP)).normalize(); V.crossVectors(UP, f); o.position.copy(UP).multiplyScalar(R + surface(S, p.d) + Math.sin(time * 2.1 + side) * 0.04 + 0.02).addScaledVector(V, side); face(o, UP, f); o.rotateX(Math.sin(time * 5.2) * 0.13 * rough); o.rotateZ(Math.sin(time * 4.1 + 1) * 0.16 * rough + Math.sin(time * 1.3 + side) * 0.03); };
      put(this.canoe, C.x, C.ph === 'dock' || C.ph === 'board' ? 0.9 : 0, back, this.cf, C.ph === 'rapid' ? 1 : C.ph === 'run' ? 0.35 : 0); this.canoe.visible = dist < 300; put(this.raft!, C.raft.x, C.raft.ph === 'dock' ? -1.7 : -0.5, false, this.rf, 0.1); this.raft!.visible = this.canoe.visible; this.load!.visible = bagN(C.raft.hold) > 2;
      if (tick && dist < 170 && dt > 0) {
        if (C.ph !== 'dock' && C.ph !== 'board') { A.copy(this.canoe.position).addScaledVector(this.cf, C.ph === 'rapid' ? 1.4 : -1.5); UP.copy(A).normalize(); pt.emit({ p: A, v: V.copy(UP).multiplyScalar(C.ph === 'rapid' ? 1.6 : 0.3), c: '#eefaff', add: 0, a: 0.6, n: C.ph === 'rapid' ? 7 : 2, r: 0.45, j: C.ph === 'rapid' ? 1.4 : 0.3, g: C.ph === 'rapid' ? -5 : 0, size: 0.2, grow: 1.4, life: C.ph === 'rapid' ? 0.8 : 1.8 }); }
      }
    }
    // Corredeiras: espuma o tempo todo, para dar para ver de longe onde o rio aperta.
    const rv = C && r && dist < 190 && tick && dt > 0 && !S.s.frost.firm ? r : null; if (rv) for (const q of rv.rapids) { const p = along(rv, q.x + (Math.random() - 0.5) * 5); UP.set(p.d.x, p.d.y, p.d.z); if (S.planet.depth(S.planet.grid.cellAt(p.d), S.s.env.hydro / 100) < 0.1) continue; A.copy(UP).multiplyScalar(R + surface(S, p.d) + 0.05); F.set(p.f.x, p.f.y, p.f.z); pt.emit({ p: A, v: V.copy(F).multiplyScalar(1.6).addScaledVector(UP, 0.5), c: '#f2fbff', add: 0, a: 0.5, n: 2, r: 0.9, j: 0.4, g: -1.6, size: 0.3, grow: 1.6, life: 1.1 }); }
    // Lascas de gelo atrás de quem patina.
    if (tick && dist < 120 && dt > 0 && S.s.frost.firm && rink(S)) for (const c of S.s.colonists) if (c.anim === 'skate' || c.anim === 'spin') { UP.set(c.pos.x, c.pos.y, c.pos.z); A.copy(UP).multiplyScalar(R + surface(S, c.pos) + 0.05); pt.emit({ p: A, v: V.set(c.fwd.x, c.fwd.y, c.fwd.z).multiplyScalar(-0.6).addScaledVector(UP, 0.4), c: '#f4fbff', add: 0, a: 0.7, n: 1, r: 0.12, j: 0.3, g: -2, size: 0.07, life: 0.5 }); }
  }
  private toward(r: NonNullable<ReturnType<typeof river>>, C: NonNullable<Sim['s']['canoe']>) { const h = this.sim.b(C.hub)!; let b = 9, x = 0; r.pts.forEach((p, i) => { const a = (p.x - h.dir.x) ** 2 + (p.y - h.dir.y) ** 2 + (p.z - h.dir.z) ** 2; if (a < b) { b = a; x = r.at[i]; } }); return x - C.x; }
  /** Onde a canoa está, para a câmera e o toque. */
  get at() { return this.canoe?.visible ? this.canoe.position : null; }
}
