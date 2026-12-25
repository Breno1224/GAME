import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Colonist } from '../sim/state';
import { hash01 } from '../core/rng';
import { jeepLift } from '../sim/systems/jeep';
import { stage } from '../sim/systems/population';
import { face, surf } from './geo';
import { campKit, jeepKits } from './models/village';
import { hatKit } from './models/hats';
import { B, makeBody, type Rig } from './models/body';
import { modelMaterial, type ModelMat } from './models/material';
import type { Particles } from './fx/particles';
import { U } from './shared';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), F = new THREE.Vector3(), V = new THREE.Vector3(), S = 1.3, WR = 0.44 * S;
const SEATS: [number, number][] = [[-0.33, -0.12], [0.33, -0.12], [-0.33, -0.82], [0.33, -0.82]];
interface Rider { c: Colonist; look: Colonist['look']; rig: Rig; o: THREE.Group }

/** O jipe: montagem, estrada, água, acampamento e quem vai dentro, com a roupa de cada um. */
export class JeepView {
  readonly group = new THREE.Group(); private car = new THREE.Group(); private body: THREE.Mesh; private wheels: THREE.Mesh[] = []; private camp: THREE.Mesh; private site: ModelMat = modelMaterial({ site: true }); private riders: Rider[] = [];
  readonly pos = new THREE.Vector3(); readonly fwd = new THREE.Vector3(1, 0, 0); private first = true; private speed = 0; private roll = 0; private acc = 0; private wet = 0; private tent = 0; shown = false;
  constructor(private sim: Sim, private mat: ModelMat) {
    const k = jeepKits(); this.body = new THREE.Mesh(k.body.geo(), mat); this.body.castShadow = this.body.receiveShadow = true; const w = k.wheel.geo(); this.car.add(this.body); for (const [x, z] of [[-0.72, -0.95], [0.72, -0.95], [-0.72, 0.98], [0.72, 0.98]]) { const m = new THREE.Mesh(w, mat); m.position.set(x, 0.44, z); m.castShadow = true; this.car.add(m); this.wheels.push(m); }
    this.car.scale.setScalar(S); this.site.u.uH.value = 2.6; this.camp = new THREE.Mesh(campKit().geo(), mat); this.camp.castShadow = this.camp.receiveShadow = true; this.camp.visible = false; this.group.add(this.car, this.camp); this.group.visible = false;
  }
  private seat(l: Colonist[], out: boolean) {
    for (const r of this.riders.filter((r) => !l.includes(r.c) || r.look !== r.c.look)) { r.o.removeFromParent(); r.rig.mesh.geometry.dispose(); r.rig.mesh.skeleton.dispose(); this.riders.splice(this.riders.indexOf(r), 1); }
    for (const c of l) if (!this.riders.some((r) => r.c === c)) {
      let n = 7; for (const x of c.id) n = (n * 31 + x.charCodeAt(0)) >>> 0; const rig = makeBody(c.look, stage(c), { girth: 0.95 + hash01(n, 2) * 0.13, sh: 0.95 + hash01(n, 3) * 0.1 }, this.mat), o = new THREE.Group(), b = rig.bones; o.add(rig.mesh); const h = c.look.fit; if (h?.hat) { const m = new THREE.Mesh(hatKit(h.hat, h.h, ['curly', 'bun', 'long', 'bob'].includes(c.look.style)).geo(), this.mat); m.scale.setScalar(rig.f.head); b[B.head].add(m); }
      b[B.hips].position.set(0, 0.07, 0); for (const [leg, shin, s] of [[B.legL, B.shinL, -1], [B.legR, B.shinR, 1]] as const) { b[leg].rotation.set(-1.42, 0, 0.1 * s); b[shin].rotation.x = 1.25; } b[B.armL].rotation.set(-0.95, 0, -0.05); b[B.armR].rotation.set(-0.95, 0, 0.05); b[B.foreL].rotation.x = b[B.foreR].rotation.x = -0.7; this.riders.push({ c, look: c.look, rig, o });
    }
    l.forEach((c, i) => { const r = this.riders.find((x) => x.c === c)!, p = out ? this.camp : this.car; if (r.o.parent !== p) p.add(r.o); if (out) { const a = 0.5 + i * 0.95; r.o.position.set(Math.sin(a) * 1.35, 0.26, Math.cos(a) * 1.35); r.o.rotation.y = a + Math.PI; r.o.scale.setScalar(1); r.rig.bones[B.shinL].rotation.x = r.rig.bones[B.shinR].rotation.x = 0.95; } else { r.o.position.set(SEATS[i][0], 0.97, SEATS[i][1]); r.o.rotation.y = 0; r.o.scale.setScalar(0.9 / S); r.rig.bones[B.shinL].rotation.x = r.rig.bones[B.shinR].rotation.x = 1.25; } });
  }
  update(dt: number, time: number, dist: number, pt: Particles) {
    const J = this.sim.s.jeep; this.group.visible = this.shown = !!J; if (!J) { this.first = true; if (this.riders.length) this.seat([], false); return; } const P = this.sim.planet, lift = jeepLift(this.sim, J.pos), tgt = surf(P, J.pos, lift), d = tgt.distanceTo(this.pos);
    if (this.first || d > 40) { this.pos.copy(tgt); this.fwd.set(J.fwd.x, J.fwd.y, J.fwd.z); this.first = false; this.speed = 0; } else { const px = this.pos.x, py = this.pos.y, pz = this.pos.z; this.pos.lerp(tgt, 1 - Math.exp(-dt * 5)); const sp = dt > 0 ? Math.hypot(this.pos.x - px, this.pos.y - py, this.pos.z - pz) / dt : 0; this.speed += (sp - this.speed) * Math.min(1, dt * 4); this.fwd.lerp(F.set(J.fwd.x, J.fwd.y, J.fwd.z), 1 - Math.exp(-dt * 3)); }
    this.wet += ((lift > 0.02 ? 1 : 0) - this.wet) * Math.min(1, dt * 3); if (dist > 340) return; UP.copy(this.pos).normalize(); this.fwd.addScaledVector(UP, -this.fwd.dot(UP)); if (this.fwd.lengthSq() < 1e-4) this.fwd.set(UP.y, UP.z, UP.x).cross(UP); this.fwd.normalize();
    // Inclina com o terreno: mede o chão na frente, atrás e dos lados.
    const c = this.car, hh = (x: number, z: number) => { A.crossVectors(UP, this.fwd).multiplyScalar(x).addScaledVector(this.fwd, z).add(this.pos).normalize(); return P.heightAt(A); }, land = 1 - this.wet; c.position.copy(this.pos); face(c, UP, this.fwd); c.rotateX(-Math.atan2((hh(0, 1.4) - hh(0, -1.4)) * land, 2.8) + this.wet * Math.sin(time * 1.3) * 0.03); c.rotateZ(Math.atan2((hh(0.95, 0) - hh(-0.95, 0)) * land, 1.9) + this.wet * Math.sin(time * 1.7) * 0.05); if (this.wet > 0.02) c.position.addScaledVector(UP, -0.28 * this.wet + Math.sin(time * 1.9) * 0.05);
    const go = Math.min(1, this.speed / 2.5); this.body.position.y = Math.abs(Math.sin(time * 11)) * 0.025 * go; this.roll += (this.speed * dt) / WR; this.wheels.forEach((w) => (w.rotation.x = this.roll)); const build = J.ph === 'build'; this.body.material = build ? this.site : this.mat; this.site.u.uBuild.value = build ? J.prog : 1; this.wheels.forEach((w, i) => (w.visible = !build || J.prog > 0.35 + i * 0.15));
    const camping = J.ph === 'camp' && lift < 0.05 && this.speed < 0.6; this.tent += ((camping ? 1 : 0) - this.tent) * Math.min(1, dt * 1.5); this.camp.visible = this.tent > 0.05; if (this.camp.visible) { A.crossVectors(UP, this.fwd).multiplyScalar(4.1).add(this.pos).normalize(); if (camping || !this.camp.userData.set) { this.camp.position.copy(surf(P, A, 0)); face(this.camp, A.clone(), this.fwd); this.camp.userData.set = true; } this.camp.scale.setScalar(this.tent); } else this.camp.userData.set = false; this.seat(J.crew, camping && this.tent > 0.3); for (const r of this.riders) { r.rig.bones[B.head].rotation.y = Math.sin(time * 0.6 + r.c.name.length * 2) * 0.5; r.rig.bones[B.hips].rotation.x = -0.04 + Math.sin(time * 1.3 + r.c.name.length) * 0.02; }
    if (dist > 180) return; this.acc += dt; if (this.acc < 0.05) return; this.acc = 0;
    if (go > 0.15) for (const s of [-1, 1]) { A.set(s * 0.72, 0.05, -1.25).applyMatrix4(c.matrixWorld); if (this.wet > 0.5) pt.emit({ p: A, v: V.copy(this.fwd).multiplyScalar(-1.2).addScaledVector(UP, 1), c: '#eefaff', add: 0, a: 0.5, n: 2, r: 0.2, j: 0.6, g: -3, size: 0.24, grow: 1.4, life: 1 }); else pt.emit({ p: A, v: V.copy(this.fwd).multiplyScalar(-0.8).addScaledVector(UP, 0.6), c: U.uDust.value, add: 0, a: 0.36 * go, n: 1, r: 0.15, j: 0.4, size: 0.45, grow: 2.2, life: 1.7, soft: 0.8 }); }
    if (this.tent > 0.6) { A.copy(this.camp.position).addScaledVector(UP, 0.3); pt.emit({ p: A, v: V.copy(UP).multiplyScalar(1.7), c: '#ff9a3c', n: 2, r: 0.16, j: 0.25, size: 0.3, grow: -0.5, life: 0.7 }); if (Math.random() < 0.25) pt.emit({ p: A, v: V.multiplyScalar(0.9), c: '#ffcf7a', n: 1, r: 0.15, j: 0.5, size: 0.05, life: 2.2, swirl: 1.2 }); }
  }
  /** Luz dos faróis ou da fogueira, para o chão à noite. */
  get glow(): THREE.Vector4 | null { if (!this.shown) return null; if (this.tent > 0.5) return new THREE.Vector4(this.camp.position.x, this.camp.position.y, this.camp.position.z, 1.6); if (this.speed < 0.3) return null; A.copy(this.fwd).multiplyScalar(5).add(this.pos); return new THREE.Vector4(A.x, A.y, A.z, 1.6); }
}
