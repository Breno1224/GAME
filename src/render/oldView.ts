import * as THREE from 'three';
import { DIAL, SIGNS } from '../data/sundial';
import type { V3 } from '../core/math';
import type { Sim } from '../sim/sim';
import { dialBasis, dialHour, shadowAt } from '../sim/systems/sundial';
import { stand, surf } from './geo';
import type { ModelMat } from './models/material';
import { armillary, chest, dialBase, dialCrown, dialDisc, dialLamp, dialPost, dialRing, gnomon } from './models/old';

const LIT = new THREE.Color('#c0651a'), INK = new THREE.Color('#43372a');
/** Baús enterrados da Biblioteca perdida e o Relógio de sol. */
export class OldView {
  readonly group = new THREE.Group(); private chests = new Map<string, { m: THREE.Mesh; open: boolean }>(); private geo: Record<string, THREE.BufferGeometry> = {}; private dial: { g: THREE.Group; ring: THREE.Object3D; crown: THREE.Object3D; pin: THREE.Object3D; orb: THREE.Object3D; lamps: THREE.Mesh[]; ink: THREE.MeshStandardMaterial[]; a: number } | null = null;
  constructor(private sim: Sim, private mat: ModelMat) {}
  private seen(d: { x: number; y: number; z: number }, known: boolean) { return known || !!this.sim.explored[this.sim.planet.grid.cellAt(d)]; }
  private mesh(g: THREE.BufferGeometry, to: THREE.Object3D) { const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; }
  private build() {
    const S = this.sim, D = S.s.sundial, d = D.d!, B = dialBasis(S, d), v = (q: V3) => new THREE.Vector3(q.x, q.y, q.z), g = new THREE.Group(), z = v(B.z), up = v(d); z.addScaledVector(up, -z.dot(up)).normalize(); stand(g, S.planet, d); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, z), up, z)); const h = DIAL.r - 0.05; this.mesh(dialBase(h).geo(), g);
    // O disco obedece ao plano do sol; o chão, ao terreno.
    const disc = new THREE.Group(); disc.position.y = h; disc.quaternion.copy(g.quaternion).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(B.x), v(B.y), v(B.z)))); g.add(disc); this.mesh(dialDisc().geo(), disc); const ring = new THREE.Group(), pin = new THREE.Group(), orb = new THREE.Group(), crown = new THREE.Group(); this.mesh(dialRing().geo(), ring); this.mesh(gnomon().geo(), pin); this.mesh(armillary().geo(), orb); disc.add(ring, pin, orb); this.mesh(dialPost().geo(), g).position.z = DIAL.stand; crown.position.z = DIAL.stand; this.mesh(dialCrown().geo(), crown); g.add(crown);
    const lg = dialLamp().geo(), lamps = [0, 1, 2].map((i) => { const m = this.mesh(lg, disc); m.position.set((i - 1) * 0.46, 0.42 - Math.abs(i - 1) * 0.12, 0.06); m.visible = false; return m; });
    const ink = D.signs.map((s, i) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.scale(128 / 30, 128 / 30); x.translate(3, 3); x.strokeStyle = '#fff'; x.lineWidth = 2; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(SIGNS[s].path)); const map = new THREE.CanvasTexture(c); map.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ color: '#43372a', alphaMap: map, transparent: true, depthWrite: false, roughness: 1, emissive: '#ffb14a', emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2 }); const q = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), m), a = shadowAt(S, dialHour(i)) ?? 0; q.position.set(Math.sin(a) * 1.76, Math.cos(a) * 1.76, 0.008); q.receiveShadow = true; disc.add(q); return m; });
    this.group.add(g); this.dial = { g, ring, crown, pin, orb, lamps, ink, a: D.locks * 1.2 };
  }
  update(dt: number, dist: number, time: number) {
    this.group.visible = dist < 300; if (!this.group.visible) return; const S = this.sim, s = S.s;
    for (const q of s.library.chests) { let v = this.chests.get(q.id); if (!v) { if (!this.seen(q.d, q.known)) continue; const m = this.mesh((this.geo[q.open ? 'open' : 'shut'] ??= chest(q.open).geo()), this.group); stand(m, S.planet, q.d, q.id.length * 1.7); v = { m, open: q.open }; this.chests.set(q.id, v); } if (v.open !== q.open) { v.open = q.open; v.m.geometry = this.geo.open ??= chest(true).geo(); } }
    const D = s.sundial; if (!D.d || (!this.dial && !this.seen(D.d, D.known))) return; if (!this.dial) this.build(); const v = this.dial!; const goal = D.locks * 1.2 + (s.colonists.some((c) => c.task?.kind === 'dial' && c.task.phase === 2) ? 0.6 : 0); v.a += (goal - v.a) * (1 - Math.exp(-dt * 1.6)); v.crown.rotation.y = v.a * 2.5; v.ring.rotation.z = -v.a; v.lamps.forEach((m, i) => { m.visible = i < D.locks; }); const open = D.locks >= 3; v.pin.position.z += ((open ? -1.4 : 0) - v.pin.position.z) * (1 - Math.exp(-dt * 0.8)); v.orb.visible = open; v.orb.position.set(0, Math.sin(time * 0.8) * 0.05, 0.86); v.orb.rotation.y = time * 0.3;
    v.ink.forEach((m, i) => { const lit = D.want && ((i === D.want[0] && D.locks > 0) || (i === D.want[1] && D.locks > 1)) ? 1 : 0; m.color.lerp(lit ? LIT : INK, Math.min(1, dt * 2)); m.emissiveIntensity = lit * 0.12; });
  }
  *targets(): Generator<{ k: 'chest' | 'dial'; id: string; p: THREE.Vector3; r: number }> { const s = this.sim.s; for (const q of s.library.chests) if (!q.open && this.seen(q.d, q.known)) yield { k: 'chest', id: q.id, p: surf(this.sim.planet, q.d, 0.4), r: 1.1 }; const d = s.sundial.d; if (d && this.seen(d, s.sundial.known)) yield { k: 'dial', id: '', p: surf(this.sim.planet, d, 2.2), r: DIAL.r }; }
}
