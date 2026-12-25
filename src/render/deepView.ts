import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { R } from '../sim/planet/planet';
import { clamp, moveAlong, smoothstep, tangentTo, type V3 } from '../core/math';
import { hash01 } from '../core/rng';
import { CORAL } from '../data/deep';
import { VAULTS } from '../data/vaults';
import type { Deep } from '../sim/systems/sub';
import { face, stand, surf } from './geo';
import { U } from './shared';
import { DEEP_KITS, reefKits, subKits, vaultKit } from './models/deep';
import type { ModelMat } from './models/material';
import type { Particles } from './fx/particles';
import { flagMesh } from './flag';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), F = new THREE.Vector3(), V = new THREE.Vector3();

/** O submarino, o que existe no fundo do mar e as janelas de água transparente em volta deles. */
export class DeepView {
  readonly group = new THREE.Group(); private sub: { o: THREE.Group; prop: THREE.Mesh; lamp: THREE.Mesh; pos: THREE.Vector3; fwd: THREE.Vector3; deep: number; first: boolean } | null = null; private sites = new Map<string, { q: Deep; o: THREE.Group; live?: THREE.Mesh; k: number; at: THREE.Vector3 }>(); private acc = 0; private holeK = [0, 0, 0, 0]; private beam: THREE.Mesh | null = null;
  constructor(private sim: Sim, private mat: ModelMat) {}
  private mesh(g: THREE.BufferGeometry) { const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; return m; }
  private place() {
    for (const q of this.sim.deeps) if (!this.sites.has(q.def.id)) {
      const o = new THREE.Group(); let live: THREE.Mesh | undefined; if (q.def.kind === 'coral') { const k = reefKits(Math.floor(q.rot * 40)); o.add(this.mesh(k.bone.geo()), (live = this.mesh(k.live.geo()))); live.scale.setScalar(0.001); } else o.add(this.mesh(DEEP_KITS[q.def.id]().geo())); stand(o, this.sim.planet, q.d, q.rot); o.scale.setScalar(q.def.kind === 'coral' ? 1.15 : 1); this.group.add(o); this.sites.set(q.def.id, { q, o, live, k: 0, at: surf(this.sim.planet, q.d, 1) });
    }
  }
  private level(d: V3) { const P = this.sim.planet, c = P.grid.cellAt(d); return P.h[c] + Math.max(0, P.depth(c, this.sim.s.env.hydro / 100)); }
  private berth: { k: string; d: V3 } | null = null;
  /** Vaga do submarino no porto: água livre, longe das vagas dos barcos. */
  private slot(): V3 {
    const sim = this.sim, S = sim.s.sub!, hub = sim.b(S.hub), at = hub?.dock; if (!hub || !at) return S.pos; const fill = sim.s.env.hydro / 100, k = `${hub.id}:${Math.round(fill * 12)}:${sim.seaV}`; if (this.berth?.k === k) return this.berth.d;
    const f = tangentTo(hub.dir, at), s = { x: at.y * f.z - at.z * f.y, y: at.z * f.x - at.x * f.z, z: at.x * f.y - at.y * f.x }, P = sim.planet, wet = (d: V3) => P.depth(P.grid.cellAt(d), fill); let best = S.pos, bs = -9;
    for (const [a, b] of [[7, 0], [6.6, 3], [6.6, -3], [1, 5.4], [1, -5.4], [3.4, 5.4], [3.4, -5.4], [9, 0]]) { const n = Math.hypot(a, b), t = { x: (f.x * a + s.x * b) / n, y: (f.y * a + s.y * b) / n, z: (f.z * a + s.z * b) / n }, d = moveAlong(at, t, n / R), w = Math.min(1.1, wet(d), wet(moveAlong(d, f, 1.6 / R)), wet(moveAlong(d, f, -1.6 / R))) - n * 0.02; if (w > bs) { bs = w; best = d; } }
    this.berth = { k, d: best }; return best;
  }
  update(dt: number, time: number, dist: number, target: THREE.Vector3, pt: Particles) {
    const sim = this.sim, S = sim.s.sub, H = U.uHole.value, near = dist < 190; if (sim.deeps.length !== this.sites.size) this.place(); this.acc += dt; const puff = this.acc > 0.1; if (puff) this.acc = 0; const want = [0, 0, 0, 0];
    for (const v of this.sites.values()) {
      v.o.visible = near; if (!v.live) continue; const k = sim.s.deep[v.q.def.id]?.coral ?? 0; v.k += (k - v.k) * Math.min(1, dt); v.live.visible = v.k > 0.01; v.live.scale.setScalar(Math.max(0.001, smoothstep(0, 1, 0.12 + v.k * 0.88) * (v.k > 0.01 ? 1 : 0)));
      if (near && puff && v.k > 0.4 && Math.random() < 0.3) { A.copy(v.at).addScaledVector(V.randomDirection(), 1.6); pt.emit({ p: A, v: F.copy(v.at).normalize().multiplyScalar(0.5), c: '#dff8ff', n: 1, a: 0.5, size: 0.06, life: 2 }); }
    }
    // Até três recifes à vista, vivos ou esperando muda, com a água mais clara.
    if (near) { const reef = [...this.sites.values()].filter((v) => v.live).map((v) => ({ v, d: v.q.d.x * target.x + v.q.d.y * target.y + v.q.d.z * target.z })).sort((a, b) => b.d - a.d); reef.slice(0, 3).forEach(({ v }, i) => { const lv = this.level(v.q.d); H[i + 1].set(v.q.d.x * (R + lv), v.q.d.y * (R + lv), v.q.d.z * (R + lv), 5.6); want[i + 1] = (S?.site === v.q.def.id && S.ph !== 'board' ? 0.95 : 0.45 + v.k * 0.4) * smoothstep(CORAL.minQ * 0.4, CORAL.minQ, sim.s.env.waterQ + 12); }); }
    if (S && S.ph !== 'build') {
      if (!this.sub) { const k = subKits(), o = new THREE.Group(), hull = this.mesh(k.hull.geo()), prop = this.mesh(k.prop.geo()), lamp = this.mesh(k.lamp.geo()); prop.position.z = -1.82; const f = flagMesh(0.55); f.position.set(0, 1.62, -0.3); f.rotation.y = Math.PI / 2; o.add(hull, prop, lamp, f); o.scale.setScalar(0.92); this.group.add(o); this.sub = { o, prop, lamp, pos: new THREE.Vector3(), fwd: new THREE.Vector3(1, 0, 0), deep: S.deep, first: true };
        const g = new THREE.ConeGeometry(1.5, 6, 20, 1, true); g.translate(0, -3, 0); g.rotateX(-Math.PI / 2); this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float a; void main() { a = 1.0 - position.z / 6.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float a; uniform float k; void main() { gl_FragColor = vec4(vec3(1.0, 0.95, 0.75) * pow(clamp(a, 0.0, 1.0), 2.0) * 0.4 * k, 1.0); }' })); this.beam.position.set(0, 0.5, 1.1); this.beam.renderOrder = 1; o.add(this.beam); }
      const v = this.sub, docked = S.ph === 'dock' || S.ph === 'board', at = docked ? this.slot() : S.pos, lv = this.level(at); v.deep += (S.deep - v.deep) * Math.min(1, dt * 3); const bob = (S.deep < 0.3 ? Math.sin(time * 1.5) * 0.06 : Math.sin(time * 0.9) * 0.1); A.set(at.x, at.y, at.z).multiplyScalar(R + lv - v.deep - 0.18 + bob); if (v.first || v.pos.distanceTo(A) > 15) { v.pos.copy(A); v.first = false; } else v.pos.lerp(A, 1 - Math.exp(-dt * 4));
      v.fwd.lerp(F.set(S.fwd.x, S.fwd.y, S.fwd.z), 1 - Math.exp(-dt * 1.8)).normalize(); UP.copy(v.pos).normalize(); v.o.position.copy(v.pos); face(v.o, UP, v.fwd); v.o.rotateZ(Math.sin(time * 1.2) * 0.04); if (S.ph === 'down') v.o.rotateX(0.16); if (S.ph === 'up') v.o.rotateX(-0.2); v.o.visible = dist < 330; const run = S.ph !== 'dock' && S.ph !== 'board' && S.ph !== 'ask'; v.prop.rotation.z += dt * (run ? 14 : 0.6); const lit = clamp(U.uNight.value + v.deep * 0.4); (this.beam!.material as THREE.ShaderMaterial).uniforms.k.value = lit;
      const under = smoothstep(0.4, 1.8, v.deep); H[0].set(S.pos.x, S.pos.y, S.pos.z, 0).multiplyScalar(R + lv); H[0].w = S.site && this.sites.get(S.site)?.q.def.kind === 'hall' ? 13 : 9; want[0] = under * 0.97;
      if (near && puff) { if (v.deep > 0.5) { A.copy(v.pos).addScaledVector(V.randomDirection(), 0.8); pt.emit({ p: A, v: F.copy(UP).multiplyScalar(1.3), c: '#e6fbff', n: S.ph === 'look' ? 3 : 1, r: 0.3, j: 0.3, a: 0.8, size: 0.08, life: Math.max(0.6, v.deep / 1.5), swirl: 0.6 }); } else if (run) { A.copy(v.pos).addScaledVector(v.fwd, -1.9).addScaledVector(UP, 0.2); pt.emit({ p: A, c: '#eaf8fb', add: 0, a: 0.5, n: 3, r: 0.35, j: 0.4, size: 0.3, grow: 2, life: 1.8 }); } if (S.ph === 'down' || S.ph === 'up') { A.set(S.pos.x, S.pos.y, S.pos.z).multiplyScalar(R + lv + 0.05).addScaledVector(V.randomDirection(), 1.2); pt.emit({ p: A, c: '#eaf8fb', add: 0, a: 0.5, n: 3, r: 0.6, j: 0.4, size: 0.24, grow: 1.8, life: 1.3 }); } }
    } else if (this.sub) { this.group.remove(this.sub.o); this.sub = null; }
    const vent = this.sites.get('vent'); if (vent && near && puff && want[0] > 0.3) pt.emit({ p: A.copy(vent.at).addScaledVector(UP.copy(vent.at).normalize(), 1.4), v: V.copy(UP).multiplyScalar(1.4), c: '#c9b8a8', add: 0, a: 0.4, n: 2, r: 0.3, j: 0.3, size: 0.3, grow: 1.6, life: 1.8 });
    for (let i = 0; i < 4; i++) { this.holeK[i] += (want[i] - this.holeK[i]) * Math.min(1, dt * 2.5); U.uHoleK.value[i] = this.holeK[i]; }
  }
  get subPos(): THREE.Vector3 | null { return this.sub?.pos ?? null; }
  /** Posição do submarino para a câmera; mergulhado, ela fica logo acima da água. */
  where = (): { d: V3; alt: number } | null => { const p = this.sub?.pos; if (!p) return null; const l = p.length(); return { d: { x: p.x / l, y: p.y / l, z: p.z / l }, alt: 0.01 }; };
  *targets(): Generator<{ id: string; p: THREE.Vector3; r: number }> { for (const v of this.sites.values()) { const lv = this.level(v.q.d); yield { id: v.q.def.id, p: A.set(v.q.d.x, v.q.d.y, v.q.d.z).multiplyScalar(R + lv), r: 3.4 }; } }
}

/** Salas seladas espalhadas pelo planeta. */
export class VaultsView {
  readonly group = new THREE.Group(); private list = new Map<string, { o: THREE.Mesh; open: number }>(); private t = 0;
  constructor(private sim: Sim, private mat: ModelMat) {}
  update(dt: number, dist: number, pt: Particles) {
    this.t += dt; const base = this.sim.planet.base, now = this.sim.s.vaultAt?.id;
    for (const v of this.sim.s.vaults) {
      let m = this.list.get(v.id); if (!m || m.open !== v.open) { const i = VAULTS.findIndex((q) => q.id === v.id), was = m; if (m) { this.group.remove(m.o); m.o.geometry.dispose(); } const o = new THREE.Mesh(vaultKit(i, v.open).geo(), this.mat); o.castShadow = o.receiveShadow = true; stand(o, this.sim.planet, v.d, 0); UP.set(v.d.x, v.d.y, v.d.z); face(o, UP, F.set(base.x - v.d.x, base.y - v.d.y, base.z - v.d.z)); this.group.add(o); m = { o, open: v.open }; this.list.set(v.id, m); if (was) this.puff(v.d, pt, v.open); }
      m.o.visible = v.known && dist < 330; if (m.o.visible && dist < 120 && Math.random() < dt * (v.open >= 2 ? 3 : now === v.id ? 9 : 1.2)) { const a = hash01(Math.floor(this.t * 40), 3) * 6.283; A.copy(m.o.position).addScaledVector(V.set(Math.sin(a) * 1.6, 0.8 + Math.random() * 1.8, 2.2).applyQuaternion(m.o.quaternion), 1); pt.emit({ p: A, v: F.set(v.d.x, v.d.y, v.d.z).multiplyScalar(0.35), c: v.open >= 2 ? '#ffe08a' : v.open ? '#7ef5d0' : '#6fb8e0', n: 1, j: 0.2, size: 0.08, life: 2.6 }); }
    }
  }
  private puff(d: V3, pt: Particles, open: number) { UP.set(d.x, d.y, d.z); A.copy(surf(this.sim.planet, d, 1)); pt.emit({ p: A, v: V.copy(UP).multiplyScalar(1.2), c: U.uDust.value, add: 0, a: 0.5, n: 40, r: 2.4, j: 2, size: 0.8, grow: 2, life: 2.4 }); pt.emit({ p: A, v: V, c: open >= 2 ? '#ffe08a' : '#7ef5d0', n: 50, r: 2, j: 2.4, size: 0.16, life: 2.6, swirl: 0.8 }); }
  *targets(): Generator<{ id: string; p: THREE.Vector3; r: number }> { for (const v of this.sim.s.vaults) if (v.known) yield { id: v.id, p: surf(this.sim.planet, v.d, 1.4), r: 3.6 }; }
}
