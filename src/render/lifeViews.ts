import * as THREE from 'three';
import { flagMesh } from './flag';
import type { Sim } from '../sim/sim';
import type { Boat, Robot } from '../sim/state';
import { R } from '../sim/planet/planet';
import { hash01 } from '../core/rng';
import { angle, slerp, type V3 } from '../core/math';
import { iceLock } from '../sim/systems/ice';
import { face, stand, surf } from './geo';
import { boatKits, postKit, robotKits } from './models/buildings2';
import { Kit } from './models/kit';
import type { ModelMat } from './models/material';
import type { Particles } from './fx/particles';

const up = new THREE.Vector3(), F = new THREE.Vector3(), A = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();

/** Barcos no mar, postos nas ilhas e o caminho calçado da vila. */
export class SeaView {
  readonly group = new THREE.Group(); readonly boats = new Map<number, { b: Boat; o: THREE.Group; gear: Record<string, THREE.Mesh>; pos: THREE.Vector3; fwd: THREE.Vector3; first: boolean }>();
  private kits = boatKits(); private geo: Record<string, THREE.BufferGeometry> = {}; private posts: { o: THREE.Mesh; i: number }[] = []; private acc = 0;
  constructor(private sim: Sim, private mat: ModelMat) { const pk = postKit().geo(); sim.isles.forEach((q0, i) => { const o = new THREE.Mesh(pk, mat); o.castShadow = o.receiveShadow = true; stand(o, sim.planet, q0.center, hash01(i, 5) * 6); o.visible = false; const f = flagMesh(0.95); f.position.set(-1.16, 2.62, 0.6); o.add(f); this.group.add(o); this.posts.push({ o, i }); }); }
  private g(k: keyof ReturnType<typeof boatKits>) { return (this.geo[k] ??= this.kits[k].geo()); }
  update(dt: number, time: number, dist: number, pt: Particles) {
    const sim = this.sim, live = new Set<number>(), fill = sim.s.env.hydro / 100; this.acc += dt; const puff = this.acc > 0.12; if (puff) this.acc = 0;
    for (const p of this.posts) p.o.visible = (sim.s.isles[p.i]?.post ?? 0) === 2;
    for (const b of sim.s.boats) {
      live.add(b.id); let v = this.boats.get(b.id);
      if (!v) { const o = new THREE.Group(), hull = new THREE.Mesh(this.g('hull'), this.mat); hull.castShadow = true; o.add(hull); const gear: Record<string, THREE.Mesh> = {}; for (const k of ['fish', 'isle', 'clean'] as const) { gear[k] = new THREE.Mesh(this.g(k), this.mat); gear[k].castShadow = true; o.add(gear[k]); } o.scale.setScalar(1.12); const f = flagMesh(0.95); f.position.set(0, 3.45, 0.75); f.rotation.y = Math.PI / 2; o.add(f); const mk = new Kit(); mk.cyl(0.025, 0.035, 0.95, 6, { y: 2.92, z: 0.75, c: '#7a5636' }); o.add(new THREE.Mesh(mk.geo(), this.mat)); this.group.add(o); v = { b, o, gear, pos: new THREE.Vector3(), fwd: new THREE.Vector3(1, 0, 0), first: true }; this.boats.set(b.id, v); }
      const P = sim.planet, c = P.grid.cellAt(b.pos), lv = P.h[c] + Math.max(0, P.depth(c, fill)), hub = sim.b(b.hub);
      A.set(b.pos.x, b.pos.y, b.pos.z).multiplyScalar(R + lv);
      // No porto, os barcos dividem o píer lado a lado.
      if (b.phase === 'dock' && hub?.dock) { const k = sim.s.boats.filter((x) => x.hub === b.hub).indexOf(b); up.copy(A).normalize(); F.set(hub.dock.x - hub.dir.x, hub.dock.y - hub.dir.y, hub.dock.z - hub.dir.z); F.addScaledVector(up, -F.dot(up)).normalize(); sc.crossVectors(up, F); A.addScaledVector(sc, (k % 2 ? -1 : 1) * 2.3).addScaledVector(F, Math.floor(k / 2) * 3); F.set(F.x, F.y, F.z); } else F.set(b.fwd.x, b.fwd.y, b.fwd.z);
      if (v.first) { v.pos.copy(A); v.fwd.copy(F); v.first = false; } const k = 1 - Math.exp(-dt * 4), px = v.pos.distanceTo(A); v.pos.lerp(A, px > 20 ? 1 : k); v.fwd.lerp(F, 1 - Math.exp(-dt * 2)).normalize(); up.copy(v.pos).normalize();
      const w = Math.sin(time * 1.4 + b.id) * 0.06 + Math.sin(time * 2.3 + b.id * 2) * 0.03; v.o.position.copy(v.pos).addScaledVector(up, w + 0.12); face(v.o, up, v.fwd); v.o.rotateX(Math.sin(time * 1.3 + b.id) * 0.05); v.o.rotateZ(Math.sin(time * 1.7 + b.id * 3) * 0.07);
      for (const g in v.gear) v.gear[g].visible = g === b.role;
      if (puff && dist < 170 && (b.phase === 'out' || b.phase === 'back')) { A.copy(v.pos).addScaledVector(v.fwd, -2).addScaledVector(up, 0.12); pt.emit({ p: A, c: '#eaf8fb', add: 0, a: 0.5, n: 3, r: 0.4, j: 0.4, size: 0.32, grow: 2, life: 2.2 }); A.copy(v.pos).addScaledVector(up, 1.7).addScaledVector(v.fwd, -0.4); pt.emit({ p: A, v: F.copy(up).multiplyScalar(0.8), c: '#8d8580', add: 0, a: 0.3, n: 1, size: 0.2, grow: 2, life: 1.6 }); }
      else if (puff && dist < 170 && b.phase === 'work' && b.isle === undefined) { A.copy(v.pos).addScaledVector(v.fwd, -2.2); pt.emit({ p: A, v: F.copy(up).multiplyScalar(1.2), c: b.role === 'clean' ? '#7ef5e2' : '#dff4ff', add: b.role === 'clean' ? 1 : 0, a: 0.6, n: 2, r: 0.6, j: 0.7, g: -4, size: 0.12, life: 0.8 }); }
    }
    for (const [id, v] of this.boats) if (!live.has(id)) { this.group.remove(v.o); this.boats.delete(id); }
  }
}

interface RV { r: Robot; o: THREE.Group; head: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh; tools: Record<string, THREE.Mesh>; crate: THREE.Mesh; pos: THREE.Vector3; fwd: THREE.Vector3; first: boolean; t: number; speed: number }
/** Robôs ajudantes. */
export class RobotsView {
  readonly group = new THREE.Group(); readonly list: RV[] = []; private geo: Record<string, THREE.BufferGeometry> | null = null;
  constructor(private sim: Sim, private mat: ModelMat) {}
  private make(r: Robot): RV {
    if (!this.geo) { const k = robotKits(), c = new Kit(); c.box(0.44, 0.3, 0.36, { y: 0.42, z: 0.52, c: '#a97a50' }); c.box(0.46, 0.05, 0.38, { y: 0.55, z: 0.52, c: '#3c454c' }); this.geo = { body: k.body.geo(), head: k.head.geo(), arm: k.arm.geo(), crate: c.geo() }; for (const [n, x] of Object.entries(k.tool)) this.geo['t_' + n] = x.geo(); }
    const G = this.geo, o = new THREE.Group(), add = (n: string) => { const m = new THREE.Mesh(G[n], this.mat); m.castShadow = true; m.receiveShadow = true; o.add(m); return m; };
    add('body'); const head = add('head'), armL = add('arm'), armR = add('arm'), crate = add('crate'), tools: Record<string, THREE.Mesh> = {}; head.position.y = 0.88; armL.position.set(-0.38, 0.68, 0); armR.position.set(0.38, 0.68, 0); for (const n of ['carry', 'plant', 'repair', 'build', 'gather']) tools[n] = add('t_' + n);
    this.group.add(o); return { r, o, head, armL, armR, tools, crate, pos: new THREE.Vector3(), fwd: new THREE.Vector3(1, 0, 0), first: true, t: hash01(r.id.length, 3) * 9, speed: 0 };
  }
  update(dt: number, pt: Particles) {
    const rs = this.sim.s.robots; for (const v of [...this.list]) if (!rs.includes(v.r)) { this.group.remove(v.o); this.list.splice(this.list.indexOf(v), 1); }
    for (const r of rs) {
      let v = this.list.find((x) => x.r === r); if (!v) this.list.push((v = this.make(r)));
      const at = surf(this.sim.planet, r.pos, r.up ?? 0); if (v.first || at.distanceTo(v.pos) > 12) { v.pos.copy(at); v.first = false; } else v.pos.lerp(at, 1 - Math.exp(-dt * 10)); v.t += dt; up.copy(v.pos).normalize(); v.fwd.lerp(F.set(r.fwd.x, r.fwd.y, r.fwd.z), 1 - Math.exp(-dt * 7)); if (v.fwd.lengthSq() < 1e-4) v.fwd.set(1, 0, 0);
      const move = r.anim === 'walk' || r.anim === 'carry', work = !move && r.anim !== 'idle' && r.anim !== 'rest', dead = r.bat <= 0, t = v.t; v.o.position.copy(v.pos).addScaledVector(up, move ? Math.abs(Math.sin(t * 9)) * 0.03 : 0); face(v.o, up, v.fwd); v.o.scale.setScalar(1.08);
      v.head.rotation.set(dead ? 0.5 : work ? 0.25 : Math.sin(t * 0.7) * 0.08, dead ? 0 : work ? 0 : Math.sin(t * 0.5) * 0.7, 0); const k = work ? Math.sin(t * 9) * 0.45 - 0.9 : r.anim === 'carry' ? -1.25 : move ? Math.sin(t * 6) * 0.25 : 0; v.armL.rotation.x = work ? -Math.sin(t * 9) * 0.45 - 0.9 : k; v.armR.rotation.x = r.anim === 'carry' ? k : -k * (move ? 1 : -1);
      for (const n in v.tools) v.tools[n].visible = n === r.mode; v.crate.visible = r.anim === 'carry';
      if (work && dt > 0 && Math.random() < dt * 14 && (r.anim === 'build' || r.anim === 'mine')) { A.copy(v.pos).addScaledVector(up, 0.7).addScaledVector(v.fwd, 0.7); pt.emit({ p: A, c: '#ffcf7a', n: 2, j: 1.4, g: -8, size: 0.06, life: 0.4 }); }
      if (r.anim === 'rest' && Math.random() < dt * 5) { A.copy(v.pos).addScaledVector(up, 1.1); pt.emit({ p: A, v: F.copy(up).multiplyScalar(0.7), c: '#6fffd8', n: 1, r: 0.3, size: 0.07, life: 1 }); }
    }
  }
}

/** Lajes de pedra dos caminhos, todas em uma malha só. */
export class PathsView {
  readonly mesh: THREE.InstancedMesh; readonly line: THREE.InstancedMesh; private off: () => void; private key = '';
  constructor(private sim: Sim, mat: ModelMat) {
    const k = new Kit(); k.cyl(0.6, 0.66, 0.16, 7, { x: -0.25, z: 0.18, y: -0.06, c: '#b9ada0', rough: 0.95 }); k.cyl(0.42, 0.47, 0.15, 6, { x: 0.52, z: -0.34, y: -0.06, ry: 0.6, c: '#a89c90', rough: 0.95 }); k.cyl(0.36, 0.4, 0.14, 6, { x: 0.42, z: 0.52, y: -0.06, ry: 1.3, c: '#c6bbae', rough: 0.95 }); k.cyl(0.33, 0.37, 0.15, 6, { x: -0.42, z: -0.6, y: -0.06, c: '#c0b4a6', rough: 0.95 });
    this.mesh = new THREE.InstancedMesh(k.geo(), mat, 600); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.sync(); this.off = sim.bus.on('paths', () => this.sync());
    this.line = new THREE.InstancedMesh(new THREE.CircleGeometry(0.62, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8dffc0', transparent: true, opacity: 0.6, depthWrite: false }), 40); this.line.frustumCulled = false; this.line.visible = false; this.mesh.add(this.line);
  }
  /** Prévia das lajes entre dois pontos. */
  ghost(a: V3 | null, b: V3 | null) {
    const L = a && b ? angle(a, b) * R : 0; this.line.visible = L > 0.4 && L < 60; if (!this.line.visible) { this.key = ''; return; } const key = `${a!.x}${a!.y}${b!.x}${b!.y}`; if (key === this.key) return; this.key = key;
    const n = Math.min(40, Math.max(1, Math.round(L / 1.75))); for (let i = 0; i < n; i++) { const p = slerp(a!, b!, (i + 1) / n); up.set(p.x, p.y, p.z); q.setFromUnitVectors(Y, up); m4.compose(A.copy(up).multiplyScalar(R + this.sim.planet.heightAt(p) + 0.16), q, sc.setScalar(1)); this.line.setMatrixAt(i, m4); }
    this.line.count = n; this.line.instanceMatrix.needsUpdate = true;
  }
  sync() { const P = this.sim.planet; let n = 0; for (const p of this.sim.s.paths) { if (n >= 600) break; up.set(p.d.x, p.d.y, p.d.z); q.setFromUnitVectors(Y, up).multiply(q2.setFromAxisAngle(Y, hash01(p.c, 3) * 6.283)); m4.compose(A.copy(up).multiplyScalar(R + P.heightAt(p.d)), q, sc.setScalar(1)); this.mesh.setMatrixAt(n++, m4); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose() { this.off(); }
}

/** Blocos de gelo que prendem os locais de Boreas; derretem quando o entorno esquenta. */
export class IceCaps {
  readonly group = new THREE.Group(); private caps: { id: string; m: THREE.Mesh; k: number }[] = [];
  constructor(private sim: Sim) {
    if (!sim.ice) return; const mat = new THREE.MeshPhysicalMaterial({ color: '#bfe6f8', roughness: 0.16, metalness: 0.05, transparent: true, opacity: 0.62, flatShading: true, depthWrite: false });
    for (const p of sim.planet.pois) { if (!p.def.frozen) continue; const r = (p.def.radius ?? 5) * 1.02, g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = 1 + (hash01(Math.round(a.getX(i) * 40) * 31 + Math.round(a.getY(i) * 40) * 7 + Math.round(a.getZ(i) * 40), 9) - 0.5) * 0.24; a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); stand(m, sim.planet, p.dir, hash01(p.cell, 4) * 6); m.scale.set(r, r * 0.95, r); m.renderOrder = 3; m.userData.r = r; this.group.add(m); this.caps.push({ id: p.def.id, m, k: iceLock(sim, p.def.id) ? 1 : 0 }); }
  }
  update(dt: number) { for (const c of this.caps) { const on = this.sim.s.pois[c.id] !== 'done' && !!iceLock(this.sim, c.id); c.k += ((on ? 1 : 0) - c.k) * Math.min(1, dt * 0.8); c.m.visible = c.k > 0.03 && this.sim.s.pois[c.id] !== 'hidden'; const r = c.m.userData.r as number; c.m.scale.set(r * (0.6 + 0.4 * c.k), r * 0.95 * c.k, r * (0.6 + 0.4 * c.k)); } }
}
