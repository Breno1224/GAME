import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Ceremony } from '../sim/state';
import { FAMILY } from '../data/family';
import { R } from '../sim/planet/planet';
import { angle, moveAlong, offsetBearing, smoothstep, tangentTo, type V3 } from '../core/math';
import { ageOf } from '../sim/systems/family';
import { viveiro } from '../sim/systems/fossils';
import { EXT, type SpId } from '../data/fossils';
import { face, surf, toV } from './geo';
import { aisleKit, altarKit, benchKit, cakeKit, circleKit, eggKit, lampKit } from './models/village';
import { SP_KITS, SP_SIZE } from './models/revived';
import type { Kit } from './models/kit';
import type { ModelMat } from './models/material';
import type { Particles } from './fx/particles';
import type { BuildingsView } from './buildingsView';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), V = new THREE.Vector3();

/** Casamentos, aniversários e assembleias: o cenário aparece com os convidados e some depois. */
export class CeremonyView {
  readonly group = new THREE.Group(); private root: THREE.Group | null = null; private on: Ceremony | null = null; private grow = 0; private acc = 0; private geos: THREE.BufferGeometry[] = [];
  constructor(private sim: Sim, private mat: ModelMat) {}
  private build(o: Ceremony) {
    const P = this.sim.planet, root = new THREE.Group(), geo = (k: Kit) => { const g = k.geo(); this.geos.push(g); return g; }, put = (g: THREE.BufferGeometry, d: V3, to: V3) => { const m = new THREE.Mesh(g, this.mat), up = toV(d), t = tangentTo(d, to); m.position.copy(surf(P, d, 0)); face(m, up, V.set(t.x, t.y, t.z).clone()); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
    if (o.k === 'wed') {
      put(geo(altarKit(o.rich)), o.at, o.to); const bench = geo(benchKit()), tile = geo(aisleKit(o.rich)), t = tangentTo(o.at, o.to); let far = 3.6; o.seats.forEach((s, i) => { if (i < 2) return; put(bench, s, o.at); far = Math.max(far, angle(s, o.at) * R); }); for (let m = 1.8; m < far + 1.6; m += 1) put(tile, moveAlong(o.at, t, m / R), o.at);
    } else if (o.k === 'bday') { if (!o.rich) { this.root = root; this.group.add(root); return; } const c = this.sim.s.colonists.find((x) => x.id === o.a); put(geo(cakeKit(c ? Math.max(1, ageOf(c)) : 1, (o.n ?? 1) > 1)), o.at, o.to); }
    else if (o.k === 'bye') { const lamp = geo(lampKit()); for (let i = 0; i < 9; i++) put(lamp, offsetBearing(o.at, i * 0.698 + 0.3, 1.25 / R), o.at); }
    else { put(geo(circleKit()), o.at, o.to); const bench = geo(benchKit()); o.seats.forEach((s) => put(bench, s, o.at)); }
    this.root = root; this.group.add(root);
  }
  private clear() { if (this.root) this.group.remove(this.root); this.root = null; for (const g of this.geos) g.dispose(); this.geos = []; }
  update(dt: number, dist: number, pt: Particles) {
    const on = this.sim.s.family.on; if (on !== this.on && (on || this.grow <= 0)) { this.clear(); this.on = on; this.grow = 0.01; if (on) this.build(on); }
    if (!this.root) return; this.grow = Math.max(0, Math.min(1, this.grow + (on ? dt * 1.4 : -dt * 1.2))); const k = Math.max(0.001, smoothstep(0, 1, this.grow)); for (const m of this.root.children) m.scale.setScalar(k); if (!on || dist > 170) return;
    this.acc += dt; if (this.acc < 0.07) return; this.acc = 0; UP.set(on.at.x, on.at.y, on.at.z); const base = surf(this.sim.planet, on.at, 0), t = on.t;
    if (on.k === 'wed') {
      if (t > FAMILY.petals && t < FAMILY.petals + 12) for (let i = 0; i < 5; i++) { const p = surf(this.sim.planet, offsetBearing(on.at, Math.random() * 6.283, (Math.random() * 4) / R), 3.4 + Math.random() * 1.6); pt.emit({ p, v: V.copy(UP).multiplyScalar(-0.9), c: ['#ff9cc2', '#fff1f8', '#ffd45e'][i % 3], add: 0, a: 0.95, n: 2, j: 0.6, size: 0.085, life: 3.4, swirl: 0.9 }); }
      else if (t > FAMILY.vows && Math.random() < 0.5) pt.emit({ p: A.copy(base).addScaledVector(UP, 1.7), v: V.copy(UP).multiplyScalar(0.7), c: Math.random() < 0.5 ? '#ff8fb5' : '#ffe0a8', n: 1, r: 0.7, j: 0.2, size: 0.09, life: 2.6, swirl: 0.8 });
      if (on.rich && Math.random() < 0.35) pt.emit({ p: surf(this.sim.planet, offsetBearing(on.at, Math.random() * 6.283, (2 + Math.random() * 5) / R), 0.6 + Math.random() * 2), v: V.copy(UP).multiplyScalar(0.2), c: '#fff0a8', n: 1, j: 0.2, size: 0.06, life: 3, swirl: 0.6 });
    } else if (on.k === 'bday') {
      if (on.rich && t < 15) { const p = A.copy(base).addScaledVector(UP, (on.n ?? 1) > 1 ? 1.42 : 1.25); pt.emit({ p, v: V.copy(UP).multiplyScalar(0.35), c: '#ffcf6a', n: 1, r: 0.16, j: 0.08, size: 0.09, life: 0.5 }); }
      else if (t >= 15 && t < 16) pt.emit({ p: A.copy(base).addScaledVector(UP, 1.35), v: V.copy(UP).multiplyScalar(0.7), c: '#d9d9dc', add: 0, a: 0.2, n: 1, r: 0.14, j: 0.2, size: 0.1, grow: 1.4, life: 1.3 });
      if (t >= 15.4 && t < 24) for (let i = 0; i < 3; i++) pt.emit({ p: surf(this.sim.planet, offsetBearing(on.at, Math.random() * 6.283, (Math.random() * 2.6) / R), 2.6 + Math.random()), v: V.copy(UP).multiplyScalar(-0.9), c: ['#8fd0ff', '#ff9cc2', '#ffd45e', '#8fd06a'][Math.floor(Math.random() * 4)], add: 0, a: 1, n: 2, j: 0.7, size: 0.06, life: 2.8, swirl: 1.2 });
    }
  }
}

/** Ovo no ninho e filhotes no cercado do viveiro. Os dois ficam presos ao prédio. */
export class NestView {
  private egg: THREE.Mesh | null = null; private eggKey = ''; private pups: { o: THREE.Mesh; sp: SpId; a: number }[] = []; private key = '';
  constructor(private sim: Sim, private mat: ModelMat, private b: BuildingsView) {}
  update(dt: number, time: number, dist: number, pt: Particles) {
    const F = this.sim.s.fossils, v = viveiro(this.sim), w = v && this.b.views.get(v.id); if (!w || dist > 240) return; const ek = F.egg ? `${v.id}${F.egg.sp}${F.egg.nest.bed}` : '', pk = v.id + F.pups.map((p) => p.sp).join();
    if (ek !== this.eggKey) { this.eggKey = ek; if (this.egg) { this.egg.removeFromParent(); this.egg.geometry.dispose(); this.egg = null; } if (F.egg) { this.egg = new THREE.Mesh(eggKit(F.egg.sp, F.egg.nest.bed).geo(), this.mat); this.egg.castShadow = true; this.egg.position.set(1.95, 0.3, 0.25); w.root.add(this.egg); } }
    if (this.egg && F.egg) { const near = F.egg.t > 0.8 ? 1 : 0.25; this.egg.rotation.z = Math.sin(time * 9) * 0.05 * near * Math.max(0, Math.sin(time * 1.1)); if (Math.random() < dt * 5 && dist < 140) { A.set(1.95, 0.75, 0.25).applyMatrix4(w.root.matrixWorld); pt.emit({ p: A, v: V.copy(A).normalize().multiplyScalar(0.4), c: EXT[F.egg.sp].color, n: 1, r: 0.3, j: 0.1, size: 0.07, life: 1.8, swirl: 0.7 }); } }
    if (pk !== this.key) { this.key = pk; for (const p of this.pups) { p.o.removeFromParent(); p.o.geometry.dispose(); } this.pups = F.pups.map((p, i) => { const o = new THREE.Mesh(SP_KITS[p.sp]().geo(), this.mat); o.castShadow = true; w.root.add(o); return { o, sp: p.sp, a: i * 2.1 }; }); }
    this.pups.forEach((p, i) => { const g = F.pups[i]; if (!g) return; const s = (0.26 + 0.24 * Math.min(1, g.t)) * SP_SIZE[p.sp], go = Math.sin(time * 0.35 + i * 2) > -0.2; if (go && dt > 0) p.a += dt * 0.5; const fly = EXT[p.sp].realm === 'air', a = p.a + i * 2.1, x = 1.85 + Math.sin(a) * 0.55, z = 0.45 + Math.cos(a) * 0.95; p.o.position.set(x, 0.3 + (fly ? 1.1 + Math.sin(time * 2 + i) * 0.12 : go ? Math.abs(Math.sin(time * 6 + i)) * 0.07 : 0), z); p.o.rotation.set(0, a + Math.PI / 2, fly ? Math.sin(time * 1.4) * 0.15 : 0); p.o.scale.setScalar(s); });
  }
}
