import * as THREE from 'three';
import { clamp, lerp, smoothstep, type V3 } from '../core/math';
import { ASTER as K, type RockKind } from '../data/asteroids';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import type { Orb, PassS, RockS } from '../sim/state';
import { digTime, rigsOn } from '../sim/systems/asteroids';
import { orbPos } from '../sim/systems/orbit';
import type { Effects } from './fx/effects';
import { face } from './geo';
import { bitKit, clawKit, fingerKit, rigKit, rockKit } from './models/asteroids';
import type { Kit } from './models/kit';

const A = new THREE.Vector3(), B = new THREE.Vector3(), F = new THREE.Vector3(), UP = new THREE.Vector3(), Q = new THREE.Quaternion();
interface Body { o: THREE.Group; mesh: THREE.Mesh; pos: THREE.Vector3; spin: number; ease: number; from: THREE.Vector3; rigs: { o: THREE.Group; bit: THREE.Mesh }[]; key: string }
/** Asteroides de passagem, capturados e em queda, com a Garra e as brocas. Os estacionados aparecem até para quem olha do chão. */
export class AsterView {
  readonly group = new THREE.Group(); private bodies = new Map<string, Body>(); private geo = new Map<string, THREE.BufferGeometry>(); readonly claw: { o: THREE.Group; fingers: THREE.Object3D[]; pos: THREE.Vector3; dir: THREE.Vector3 }; private t = 0; private ph = ''; private grip = 0; private acc = 0; private now = 0;
  constructor(private sim: Sim, private mat: THREE.Material, private fx: Effects) {
    const o = new THREE.Group(); o.add(this.mesh('claw', clawKit)); const fingers: THREE.Object3D[] = []; for (let i = 0; i < 4; i++) { const h = new THREE.Group(), f = this.mesh('finger', fingerKit); h.rotation.y = (i / 4) * Math.PI * 2 + Math.PI / 4; f.position.set(0, -0.42, 0.28); h.add(f); o.add(h); fingers.push(f); } o.visible = false; this.group.add(o); this.claw = { o, fingers, pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0) };
    sim.bus.on('rock', ({ what, id, dir }) => {
      const b = this.bodies.get('h' + id) ?? this.bodies.get('c' + id) ?? this.bodies.get('t' + id); if (b && (what === 'spent' || what === 'grab')) this.fx.pt.emit({ p: b.pos, c: what === 'spent' ? '#d8c9b2' : '#ffd9a0', add: what === 'spent' ? 0 : 1, a: 0.7, n: 60, r: 2, j: 6, size: 0.8, grow: 1.6, life: 2.2 });
      if ((what === 'impact' || what === 'broken') && dir) { const h = what === 'broken' ? 13 : 0.6, p = A.set(dir.x, dir.y, dir.z).multiplyScalar(R + sim.planet.heightAt(dir) + h).clone(); this.fx.pt.emit({ p, c: '#ffb35c', n: 130, j: 16, size: 1.1, grow: 1.6, life: 1.5 }); this.fx.pt.emit({ p, c: '#6b5a50', add: 0, a: 0.6, n: 80, j: 9, size: 1.8, grow: 3.4, life: 4, soft: 1 }); this.fx.onShake(what === 'broken' ? 0.7 : 1.5, p); this.fx.onFlash(0.55, '#ffd0a0'); }
    });
  }
  private mesh(key: string, make: () => Kit) { let g = this.geo.get(key); if (!g) this.geo.set(key, (g = make().geo())); const m = new THREE.Mesh(g, this.mat); m.castShadow = false; return m; }
  private body(key: string, kind: RockKind, seed: number): Body { let b = this.bodies.get(key); if (!b) { const o = new THREE.Group(), mesh = this.mesh(`r${kind}${kind === 'wreck' ? '' : seed}`, () => rockKit(kind, seed)); o.add(mesh); this.group.add(o); b = { o, mesh, pos: new THREE.Vector3(), spin: seed % 6, ease: 1, from: new THREE.Vector3(), rigs: [], key }; this.bodies.set(key, b); } return b; }
  private far(cam: THREE.Vector3, p: THREE.Vector3, k = 2.6) { return clamp(cam.distanceTo(p) / 120, 1, k); }
  /** Posição da Garra ao longo da viagem, de 0 (na órbita) a 1 (junto da pedra). */
  private way(p: PassS, o: Orb, e: number, out: THREE.Vector3) { const h = orbPos(o, this.now), a = A.set(h.x, h.y, h.z), b = B.set(p.d.x, p.d.y, p.d.z), w = smoothstep(0, 0.8, e); if (a.dot(b) < -0.96) b.add(F.set(b.y, -b.x, 0.2)).normalize(); out.copy(a).lerp(b, w).normalize(); return out.multiplyScalar(R + lerp(o.alt, K.deep, e)); }
  update(dt: number, cam: THREE.Vector3, now: number, scale: number) {
    this.now = now; const S = this.sim.s.asters, live = new Set<string>(), C = S.claw; this.acc += dt;
    // De passagem: só para quem sobe a câmera até o espaço.
    if (scale > 0.3) for (const p of S.pass) { live.add('p' + p.id); const b = this.body('p' + p.id, p.kind, p.seed), drift = (p.gone - this.sim.s.time) * 0.00035; b.pos.set(p.d.x, p.d.y, p.d.z).applyAxisAngle(A.set(0, 1, 0), drift).multiplyScalar(R + K.deep); this.turn(b, dt, 0.25 + p.spin * 0.7); b.o.position.copy(b.pos); b.o.scale.setScalar(K.radius[p.size] * this.far(cam, b.pos, 3.2) * scale); }
    if (S.threat) this.fall(S.threat, dt, cam, live);
    let at: Orb | null = C?.o ?? null, host: Body | null = null;
    for (const r of S.held) { const b = this.park(r, dt, cam, live); if (r === S.held[0]) { host = b; at = r.o; } }
    this.ship(dt, cam, scale, at, host, live);
    for (const [k, b] of this.bodies) if (!live.has(k)) { this.group.remove(b.o); this.bodies.delete(k); }
  }
  private turn(b: Body, dt: number, w: number) { b.spin += dt * w; b.mesh.rotation.set(b.spin * 0.31, b.spin * 0.43, b.spin * 0.17); }
  private park(r: RockS, dt: number, cam: THREE.Vector3, live: Set<string>): Body {
    const key = 'h' + r.id; live.add(key); const was = this.bodies.has(key), old = this.bodies.get('c' + r.id), b = this.body(key, r.kind, r.seed); if (!was && old) { b.from.copy(old.pos); b.ease = 0; b.spin = old.spin; }
    const p = orbPos(r.o, this.now), n = orbPos(r.o, this.now + 1); b.pos.set(p.x, p.y, p.z).multiplyScalar(R + r.o.alt); if (b.ease < 1) { b.ease = Math.min(1, b.ease + dt / 7); const e = b.ease * b.ease * (3 - 2 * b.ease), l = lerp(b.from.length(), b.pos.length(), e); b.pos.lerpVectors(b.from, b.pos, e).normalize().multiplyScalar(l); }
    const s = K.radius[r.size] * (0.5 + 0.5 * Math.sqrt(r.left / r.max)) * this.far(cam, b.pos), rigs = rigsOn(this.sim, r); b.o.position.copy(b.pos); UP.copy(b.pos).normalize(); face(b.o, UP, F.set(n.x - p.x, n.y - p.y, n.z - p.z)); b.spin += dt * 0.12; b.mesh.rotation.y = b.spin; b.o.scale.setScalar(s);
    while (b.rigs.length < rigs) { const o = new THREE.Group(), bit = this.mesh('bit', bitKit); o.add(this.mesh('rig', rigKit), bit); b.o.add(o); b.rigs.push({ o, bit }); } const busy = digTime(this.sim, r) < Infinity && !this.sim.s.ended;
    b.rigs.forEach((q, i) => { q.o.visible = i < rigs; if (!q.o.visible) return; const a = i ? 2.3 : -0.7, k = 0.34; A.set(Math.sin(a) * 0.92, i ? -0.35 : 0.42, Math.cos(a) * 0.92).normalize(); q.o.position.copy(A).multiplyScalar(1.1); q.o.quaternion.setFromUnitVectors(B.set(0, 1, 0), A); q.o.scale.setScalar(k); q.bit.rotation.y += dt * 9; q.bit.position.y = 0.42 + Math.sin(this.acc * 2.2 + i) * 0.16;
      if (busy && cam.distanceTo(b.pos) < 260 && Math.random() < dt * 9) { q.o.localToWorld(B.set(0, -0.25, 0)); this.fx.pt.emit({ p: B, v: F.copy(A).applyQuaternion(b.o.quaternion).multiplyScalar(1.6), c: r.melt ? '#d8f6ff' : '#ffcf8a', n: 1, j: 1.4, size: 0.1 * s, grow: 0.8, life: 0.9 }); } });
    // Gelo escorrendo para a atmosfera.
    if (r.melt && busy && Math.random() < dt * 26) this.fx.pt.emit({ p: B.copy(b.pos).addScaledVector(UP, -s), v: F.copy(UP).multiplyScalar(-15), c: '#d3f3ff', a: 0.6, n: 1, r: s * 0.6, j: 1.6, size: 0.7, grow: 2.4, life: 4.4, soft: 1 });
    return b;
  }
  /** Rota de colisão: cresce no céu aos poucos e despenca nos últimos segundos. */
  private fall(p: PassS & { at: number }, dt: number, cam: THREE.Vector3, live: Set<string>) {
    const key = 't' + p.id; live.add(key); const b = this.body(key, p.kind, p.seed), left = Math.max(0, p.at - this.now), alt = left < 9 ? left * left * 1.5 : 121 + (left - 9) * 0.95, d = A.set(p.d.x, p.d.y, p.d.z), side = B.set(d.z, 0.2, -d.x).normalize(); b.pos.copy(d).multiplyScalar(R + this.sim.planet.heightAt(p.d) + alt).addScaledVector(side, alt * 0.42); this.turn(b, dt, 0.8); b.o.position.copy(b.pos); b.o.scale.setScalar(K.radius[2] * this.far(cam, b.pos, 1.6));
    if (left < 14 || cam.length() < R + 90) { const hot = left < 10, n = hot ? 5 : 1; if (hot || Math.random() < dt * 20) this.fx.pt.emit({ p: b.pos, v: F.copy(b.pos).normalize().multiplyScalar(hot ? 9 : 2), c: hot ? '#ff8a3c' : '#ffb98a', n, r: 1.8, j: 1.6, size: hot ? 1.5 : 0.7, grow: 1.4, life: hot ? 1.1 : 1.6 }); }
  }
  private ship(dt: number, cam: THREE.Vector3, scale: number, at: Orb | null, host: Body | null, live: Set<string>) {
    const S = this.sim.s.asters, C = S.claw, v = this.claw; if (!C || !at) { v.o.visible = false; return; } const key = C.ph + (C.to?.id ?? ''); if (key !== this.ph || Math.abs(this.t - C.t) > 1.6) { this.ph = key; this.t = C.t; } this.t += dt; this.t += (C.t - this.t) * Math.min(1, dt * 0.6);
    const u = clamp(this.t / C.dur), e = C.ph === 'out' ? u * u * (3 - 2 * u) : C.ph === 'back' ? 1 - u * u * (3 - 2 * u) : C.ph === 'grab' ? 1 : 0; let open = 0.25, size = 1; B.copy(v.pos);
    if (C.ph === 'home') {
      if (host) { const s = host.o.scale.x; UP.copy(host.pos).normalize(); v.pos.copy(host.pos).addScaledVector(UP, s * 1.16); size = s * 0.34; open = 0.42; } else { const p = orbPos(at, this.now); v.pos.set(p.x, p.y, p.z).multiplyScalar(R + at.alt); UP.copy(v.pos).normalize(); size = Math.max(0.0001, scale * this.far(cam, v.pos)); }
      const n = orbPos(at, this.now + 1), p = orbPos(at, this.now); F.set(n.x - p.x, n.y - p.y, n.z - p.z);
    } else {
      const p = C.to!; this.way(p, at, e, v.pos); size = this.far(cam, v.pos, 3); const s = K.radius[p.size] * this.far(cam, v.pos, 3), rock = C.ph === 'grab' || (C.ph === 'back' && !C.lost) || (C.ph === 'out' && S.threat?.id !== p.id && u > 0.35);
      // Na ida, o alvo espera no fim do caminho; na volta, vem na pinça.
      F.copy(v.pos).sub(B); if (F.lengthSq() < 1e-8) F.copy(v.dir); v.dir.lerp(F.normalize(), Math.min(1, dt * 3)).normalize(); const nose = C.ph === 'back' ? A.copy(v.dir).negate() : A.copy(v.dir); UP.copy(nose).negate(); open = C.ph === 'out' ? 0.95 * smoothstep(0.5, 0.95, u) + 0.2 : C.ph === 'grab' ? lerp(1.1, C.push ? 1.1 : 0.42, smoothstep(0.35, 0.75, u)) : C.lost ? 0.2 : 0.42;
      if (rock) { live.add('c' + p.id); const b = this.body('c' + p.id, p.kind, p.seed); if (C.ph === 'out') { this.way(p, at, 1, b.pos); b.pos.addScaledVector(v.dir, s * 1.3); } else { const gap = C.ph === 'grab' ? lerp(2.4, C.push ? 1.7 : 1.05, smoothstep(0.1, 0.7, u)) : 1.05; b.pos.copy(v.pos).addScaledVector(nose, s * gap + size * 0.9); } this.turn(b, dt, C.ph === 'back' ? 0.05 : 0.5); b.o.position.copy(b.pos); b.o.scale.setScalar(s); size = Math.max(size, s * 0.5); }
      if (C.ph !== 'grab' || C.push) if (Math.random() < dt * 30) this.fx.pt.emit({ p: A.copy(v.pos).addScaledVector(UP, size * 1.5), v: B.copy(UP).multiplyScalar(5), c: '#9fe4ff', n: 1, j: 0.7, r: 0.2, size: 0.55 * size, grow: 0.8, life: 0.7 });
      F.set(UP.y, -UP.x, 0.1);
    }
    face(v.o, UP, F.addScaledVector(UP, -F.dot(UP)).normalize()); v.o.position.copy(v.pos); v.o.scale.setScalar(size); v.o.visible = size > 0.01; this.grip += (open - this.grip) * Math.min(1, dt * 2.5); for (const f of v.fingers) f.rotation.x = -this.grip * 0.9;
  }
  /** Onde está cada coisa, para câmera, rótulo e toque. */
  at(k: 'rock' | 'claw', id: number): THREE.Vector3 | null { return k === 'claw' ? (this.sim.s.asters.claw ? this.claw.pos : null) : (this.bodies.get('h' + id) ?? this.bodies.get('t' + id) ?? this.bodies.get('p' + id) ?? this.bodies.get('c' + id))?.pos ?? null; }
  /** Quando ainda não foi desenhado, estima pela simulação. */
  guess(id: number): { d: V3; alt: number } | null { const S = this.sim.s.asters, h = S.held.find((r) => r.id === id); if (h) return { d: orbPos(h.o, this.now), alt: h.o.alt }; const p = S.pass.find((x) => x.id === id); return p ? { d: p.d, alt: K.deep } : S.threat?.id === id ? { d: S.threat.d, alt: 150 } : null; }
  *targets(scale: number): Generator<{ k: 'rock' | 'claw'; id: number; p: THREE.Vector3; r: number }> { for (const [key, b] of this.bodies) if (key[0] !== 'c') yield { k: 'rock', id: +key.slice(1), p: b.pos, r: b.o.scale.x }; if (this.claw.o.visible && scale > 0.35) yield { k: 'claw', id: 0, p: this.claw.pos, r: this.claw.o.scale.x * 1.4 }; void Q; }
  dispose() { for (const g of this.geo.values()) g.dispose(); }
}
