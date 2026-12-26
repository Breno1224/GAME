import * as THREE from 'three';
import { CARGO, ORBIT, type CargoId } from '../data/orbit';
import { BUILDINGS } from '../data/buildings';
import { clamp, smoothstep, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import type { JunkS, Orb, SatS } from '../sim/state';
import { orbPos, padOf } from '../sim/systems/orbit';
import { ARK_ORB } from '../data/ark';
import { arkThere } from '../sim/systems/ark';
import type { Effects } from './fx/effects';
import { face, stand } from './geo';
import { modelMaterial, type ModelMat } from './models/material';
import { AsterView } from './asterView';
import { flagDecal, flagMesh } from './flag';
import { arkKit, junkKit, moduleKit, PAD, rocketKit, satKit, wide } from './models/space';
import { Kit, PAL } from './models/kit';
import { U } from './shared';

const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion();
/** Fim da subida: a coifa abre, a carga segue e o primeiro estágio cai. */
const SHIP = 7;
interface Flier { id: number; o: THREE.Group; pos: THREE.Vector3; from: V3 | null; fromAlt: number; k: number; dur: number; key: string; spin: number; born: number; mesh: THREE.Mesh; beam?: THREE.Mesh; extra?: THREE.Mesh }
interface Bit { o: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number; life: number; burn: boolean }
export type OrbRef = { k: 'ark'; id: 0 } | { k: 'sat' | 'junk' | 'rock' | 'claw'; id: number } | { k: 'station'; id: 0 };

const slerp = (a: V3, b: V3, k: number, out: THREE.Vector3) => { const d = clamp(a.x * b.x + a.y * b.y + a.z * b.z, -1, 1), w = Math.acos(d); if (w < 1e-4) return out.set(b.x, b.y, b.z); if (w > 3.1) { out.set(a.y, -a.x, a.z); const m = k < 0.5 ? a : b, q = Math.abs(k - 0.5) * 2; return out.lerp(B.set(m.x, m.y, m.z), q).normalize(); } const s = Math.sin(w), p = Math.sin((1 - k) * w) / s, q = Math.sin(k * w) / s; return out.set(a.x * p + b.x * q, a.y * p + b.y * q, a.z * p + b.z * q); };
const glowCone = (len: number, r0: number, r1: number, c: string, down = true) => { const g = new THREE.CylinderGeometry(down ? r0 : r1, down ? r1 : r0, len, 22, 1, true); g.translate(0, -len / 2, 0); return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 1 }, t: U.uTime }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float k, t; void main() { float a = pow(max(u.y, 0.0), 1.4) * (0.9 + 0.1 * sin(u.y * 30.0 + t * 18.0)); gl_FragColor = vec4(mix(c, vec3(1.0, 0.95, 0.85), pow(max(u.y, 0.0), 4.0) * step(1.05, k)) * a * k, a * min(k, 1.0)); }' })); };

/** Tudo o que voa acima da atmosfera, e o foguete que leva até lá. Só desenha o que a simulação diz que existe. */
export class OrbitView {
  readonly group = new THREE.Group();
  readonly fliers = new Map<string, Flier>(); private geo = new Map<string, THREE.BufferGeometry>(); private bits: Bit[] = [];
  private rocket: { o: THREE.Group; mesh: THREE.Mesh; site: ModelMat; flame: THREE.Mesh; cargo: CargoId; t: number; go: number } | null = null;
  /** Nave entre o ponto de soltura e a estação; o módulo só aparece no lugar quando ela chega. */
  private ship: { o: THREE.Group; from: V3; t: number; cargo: CargoId } | null = null;
  private station: { o: THREE.Group; mods: Map<CargoId, THREE.Object3D>; key: string; boat: THREE.Mesh; pos: THREE.Vector3 } | null = null;
  private now = 0; private acc = 0; space = 0; private scale = 1; private dirV = new THREE.Vector3();
  readonly asters: AsterView;
  constructor(private sim: Sim, private mat: ModelMat, private fx: Effects) {
    this.now = sim.s.time; this.asters = new AsterView(sim, mat, fx); this.group.add(this.asters.group);
    sim.bus.on('launch', ({ cargo, phase }) => { if (phase === 'go' && this.rocket) { this.rocket.go = sim.s.time; this.fx.onShake(0.9, this.rocket.o.position); } else if (phase === 'up' || phase === 'lost') this.release(cargo, phase === 'lost'); });
    sim.bus.on('orbit', ({ what, id }) => { if (what !== 'hit' && what !== 'junk') return; const f = this.fliers.get((what === 'hit' ? 's' : 'j') + id); if (f && this.scale > 0) { this.fx.pt.emit({ p: f.pos, c: what === 'hit' ? '#ffb35c' : '#7ef5a2', n: 26, j: 3 * f.o.scale.x, size: 0.3 * f.o.scale.x, life: 1.1 }); if (what === 'hit') this.chunks(f.pos, 4); } });
  }
  private g(key: string, make: () => Kit) { let g = this.geo.get(key); if (!g) this.geo.set(key, (g = make().geo())); return g; }
  private mesh(key: string, make: () => Kit) { const m = new THREE.Mesh(this.g(key, make), this.mat); m.castShadow = false; return m; }

  // ------------------------------------------------------------ foguete na plataforma e subida
  /** Altura do foguete acima da mesa de lançamento, do acendimento à soltura. */
  private climb(cargo: CargoId, t: number) { const u = clamp(t / ORBIT.flight), H = CARGO[cargo].kind === 'sat' ? ORBIT.alt.sat : ORBIT.alt.module; return H * u * u * (3 - 2 * u); }
  /** Posição do foguete para a câmera, ou null se não há voo. */
  flight(): { d: V3; alt: number } | null { const r = this.sim.s.orbit.rocket, v = this.rocket; if (!v || !r || (r.phase !== 'fly' && r.phase !== 'count')) return null; const p = r.from ?? padOf(this.sim)?.dir; return p ? { d: p, alt: r.phase === 'fly' ? 3 + this.climb(r.cargo, this.now - v.go) : 3 } : null; }
  private pad(dt: number) {
    const O = this.sim.s.orbit, r = O.rocket, pad = padOf(this.sim), at = r?.from ?? pad?.dir;
    if (!r || !at) { if (this.rocket) { this.group.remove(this.rocket.o); this.rocket.site.dispose(); this.rocket = null; } return; }
    if (this.rocket?.cargo !== r.cargo) {
      if (this.rocket) this.group.remove(this.rocket.o); const o = new THREE.Group(), kit = rocketKit(r.cargo), mesh = new THREE.Mesh(this.g('rk-' + r.cargo, () => kit), this.mat), site = modelMaterial({ site: true }), flame = glowCone(6.2, 0.16, 0.7, '#ffa94f');
      mesh.castShadow = mesh.receiveShadow = true; site.u.uH.value = kit.height; flame.position.y = 0.1; flame.renderOrder = 7; const flag = flagDecal(wide(r.cargo) ? 0.79 : 0.775, 0.86); flag.position.y = 1.42; o.add(mesh, flame, flag); o.userData.flag = flag; this.group.add(o); this.rocket = { o, mesh, site, flame, cargo: r.cargo, t: 0, go: r.phase === 'fly' ? this.sim.s.time - r.t : 0 };
    }
    const v = this.rocket!, P = this.sim.planet; v.t += dt; stand(v.o, P, at, pad?.rot ?? 0, 1.18 * PAD); v.o.scale.setScalar(0.9);
    const build = r.phase === 'build'; v.mesh.material = build ? v.site : this.mat; (v.o.userData.flag as THREE.Mesh).visible = !build; if (build) v.site.u.uBuild.value += (Math.max(pad?.up?.progress ?? 0, Object.keys(pad?.up?.got ?? {}).length ? 0.05 : 0) - v.site.u.uBuild.value) * Math.min(1, dt * 5);
    UP.copy(v.o.position).normalize(); const hot = r.phase === 'fly' || (r.phase === 'count' && r.t < 2.6), pt = this.fx.pt; v.flame.visible = hot;
    // Vapor do combustível gelado escorrendo do tanque.
    if ((r.phase === 'fuel' && (pad?.run ?? 0) > 0.1) || r.phase === 'ready' || r.phase === 'board' || r.phase === 'count') { this.acc += dt * (r.phase === 'fuel' ? 7 : 12); while (this.acc > 1) { this.acc--; A.copy(v.o.position).addScaledVector(UP, 1 + Math.random() * 2.4); this.fx.pt.emit({ p: A, v: B.copy(UP).multiplyScalar(-0.7), c: '#eef6fb', add: 0, a: 0.3, r: 0.6, j: 0.35, size: 0.3, grow: 2.2, life: 1.7, soft: 1 }); } }
    let y = 0;
    if (r.phase === 'fly') {
      const t = Math.max(0, this.now - v.go); y = this.climb(r.cargo, t); v.o.position.addScaledVector(UP, y);
      // Perto do fim, inclina na direção da órbita.
      const tilt = smoothstep(0.45, 1, t / ORBIT.flight) * 1.15; if (tilt > 0) { this.heading(at, UP, F); Q.setFromAxisAngle(A.crossVectors(UP, F).normalize(), tilt); v.o.quaternion.premultiply(Q); }
      if (y < 9) this.fx.onShake(0.55 * (1 - y / 9), v.o.position);
    }
    if (hot) {
      const k = r.phase === 'count' ? (2.6 - r.t) / 2.6 : 1, thin = smoothstep(12, 40, y); (v.flame.material as THREE.ShaderMaterial).uniforms.k.value = 2.1 * k; v.flame.scale.set(1 + thin * 1.7, 0.55 + 0.45 * k + Math.sin(v.t * 41) * 0.07, 1 + thin * 1.7);
      A.copy(v.o.position); F.set(0, -1, 0).applyQuaternion(v.o.quaternion); const n = Math.max(1, Math.round(dt * 150 * k));
      pt.emit({ p: A.addScaledVector(F, 0.7), v: B.copy(F).multiplyScalar(11), c: '#ff9a3c', n: Math.min(9, n), r: 0.24, j: 0.9, size: 0.62, grow: 1.1, life: 0.42 });
      if (y < 26) pt.emit({ p: A.addScaledVector(F, 1.3), v: B.copy(F).multiplyScalar(5), c: '#d9d3cb', add: 0, a: 0.5 * (1 - y / 30), n: Math.min(6, Math.ceil(n / 2)), r: 0.35, j: 0.9, size: 0.85, grow: 3.2, life: 3.4, soft: 1 });
      // A fumaça bate na vala e se espalha para os dois lados.
      if (y < 7) { stand(this.tmpO, P, at, pad?.rot ?? 0, 0.6); for (let i = Math.min(12, n * 2); i > 0; i--) { const s = i % 2 ? 1 : -1, w = (Math.random() + Math.random() - 1) * 0.95, q = 2.5 + Math.random() * 8.5; F.set(Math.sin(w), 0.05 + Math.random() * 0.24, s * Math.cos(w)).applyQuaternion(this.tmpO.quaternion); pt.emit({ p: B.copy(this.tmpO.position).addScaledVector(F, 1.2 + Math.random()), v: A.copy(F).multiplyScalar(q * k), c: Math.random() < 0.3 ? '#cfc6ba' : '#ebe5dc', add: 0, a: 0.34, n: 1, r: 0.35, j: 0.7, size: 0.55 + Math.random() * 0.5, grow: 2.3, life: 1.9 + Math.random() * 1.6, soft: 1.2 }); } }
    }
  }
  private tmpO = new THREE.Object3D();
  /** Rumo da órbita que começa sobre `d`. */
  private heading(d: V3, up: THREE.Vector3, out: THREE.Vector3) { out.set(d.z, 0, -d.x); if (out.lengthSq() < 1e-4) out.set(1, 0, 0); return out.addScaledVector(up, -out.dot(up)).normalize(); }
  private chunks(at: THREE.Vector3, n: number) { for (let i = 0; i < n; i++) { const o = this.mesh('bit' + (i % 3), () => new Kit().box(0.5 + i * 0.1, 0.12, 0.4, { c: i % 2 ? '#c8c1b2' : '#4a4f58', metal: 0.4 })); o.position.copy(at); this.group.add(o); this.bits.push({ o, v: new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 3), w: new THREE.Vector3().randomDirection().multiplyScalar(4), t: 0, life: 4, burn: false }); } }
  private release(cargo: CargoId, lost: boolean) {
    const v = this.rocket; if (!v) return; const at = v.o.position.clone(), up = at.clone().normalize(), d: V3 = { x: up.x, y: up.y, z: up.z }, c = CARGO[cargo]; F.set(0, 1, 0).applyQuaternion(v.o.quaternion);
    this.group.remove(v.o); this.rocket = null;
    if (lost) { this.fx.pt.emit({ p: at, c: '#ffb35c', n: 90, j: 9, size: 0.7, grow: 1.5, life: 1.3 }); this.fx.pt.emit({ p: at, c: '#5a4a42', add: 0, a: 0.6, n: 40, j: 5, size: 1.1, grow: 2.6, life: 2.6 }); this.chunks(at, 9); this.fx.onFlash(0.35, '#ffd0a0'); return; }
    this.fx.pt.emit({ p: at, c: '#dff4ff', n: 30, j: 4, size: 0.3, life: 0.9 });
    // Duas metades da coifa se abrem e o estágio vazio cai queimando.
    const w = wide(cargo) ? 1 : 0.72;
    for (const s of [-1, 1]) { const o = this.mesh(`coifa${w}${s}`, () => { const k = new Kit(); const g = new THREE.LatheGeometry([[w, 0], [w, 1.1], [w * 0.9, 1.6], [w * 0.62, 2.15], [w * 0.28, 2.55], [0, 2.7]].map(([x, y]) => new THREE.Vector2(x, y)), 10, s > 0 ? 0 : Math.PI, Math.PI); const b = g.clone().scale(-0.96, 0.98, 0.96); k.add(g, { c: '#f6f4ee' }); k.add(b, { c: '#c9b9a0' }); return k; }); o.position.copy(at).addScaledVector(F, 3); o.quaternion.copy(v.o.quaternion); A.set(s, 0.25, 0).applyQuaternion(v.o.quaternion); this.group.add(o); this.bits.push({ o, v: A.clone().multiplyScalar(2.6), w: A.clone().cross(F).multiplyScalar(1.5), t: 0, life: 6, burn: false }); }
    const st = this.mesh('estagio', () => { const k = new Kit(); k.cyl(0.72, 0.78, 2.7, 16, { c: '#eef0ec' }); k.cyl(0.79, 0.8, 0.28, 16, { c: PAL.dark }); k.cyl(0.6, 0.6, 0.1, 16, { y: 2.7, c: PAL.darker }); return k; }); st.position.copy(at); st.quaternion.copy(v.o.quaternion); this.group.add(st); this.bits.push({ o: st, v: up.clone().multiplyScalar(-3.4), w: new THREE.Vector3(0.6, 0.3, 0.5), t: 0, life: 9, burn: true });
    if (c.kind === 'sat') { const s = this.sim.s.orbit.sats[this.sim.s.orbit.sats.length - 1]; if (s) { const f = this.flier('s' + s.id, s.id, s.k, () => satKit(s.k)); f.born = 0; } }
    // Sonda e naves da lua seguem viagem em outro desenho (heavensView).
    else if (c.kind !== 'moon' && c.kind !== 'far' && c.kind !== 'probe' && c.kind !== 'rock') { const o = new THREE.Group(); o.add(this.mesh(c.kind === 'module' ? 'md-' + cargo : 'boat', () => (c.kind === 'module' ? moduleKit(cargo) : boatKit()))); this.group.add(o); this.ship = { o, from: d, t: 0, cargo }; }
  }

  // ------------------------------------------------------------ satélites, lixo e estação
  private flier(key: string, id: number, cls: string, make: () => Kit): Flier {
    let f = this.fliers.get(key); if (f) return f; const o = new THREE.Group(), mesh = this.mesh('fl-' + cls, make); o.add(mesh); this.group.add(o);
    f = { id, o, pos: new THREE.Vector3(), from: null, fromAlt: 0, k: 1, dur: 1, key: '', spin: 0, born: 9, mesh }; this.fliers.set(key, f); return f;
  }
  /** Coloca o objeto na órbita `to`. Quando o alvo muda, ele viaja até lá em vez de saltar. */
  private put(f: Flier, to: Orb, key: string, dt: number, dur: number) {
    const p = orbPos(to, this.now); if (f.key && key !== f.key) { const u = A.copy(f.pos).normalize(); f.from = { x: u.x, y: u.y, z: u.z }; f.fromAlt = f.pos.length() - R; f.k = 0; f.dur = dur; } f.key = key;
    let alt = to.alt; if (f.from) { f.k = Math.min(1, f.k + dt / f.dur); const e = f.k * f.k * (3 - 2 * f.k); slerp(f.from, p, e, A); alt = f.fromAlt + (to.alt - f.fromAlt) * e; if (f.k >= 1) f.from = null; } else A.set(p.x, p.y, p.z);
    B.copy(f.pos); f.pos.copy(A).multiplyScalar(R + alt); const n = orbPos(to, this.now + 1); F.set(n.x - p.x, n.y - p.y, n.z - p.z); if (f.from) F.copy(f.pos).sub(B); return F;
  }
  /** Aparece quando a câmera sobe acima dele; de longe, cresce para continuar visível. */
  private size(p: THREE.Vector3, cam: THREE.Vector3, k: number) { const alt = p.length() - R, c = cam.length() - R, near = Math.max(smoothstep(alt + 12, alt + 48, c), this.space); return near * clamp(cam.distanceTo(p) / 95, 1, 3.6) * k; }
  update(dt: number, cam: THREE.Vector3, space: number) {
    const sim = this.sim, O = sim.s.orbit; this.space = space; this.now += dt; const real = sim.clock, gap = real - this.now; this.now = Math.abs(gap) > 2 ? real : this.now + gap * Math.min(1, dt * 8 + 0.02);
    this.pad(dt); const live = new Set<string>(), high = cam.length() - R; this.scale = Math.max(space, smoothstep(50, 95, high));
    if (this.scale > 0.01) {
      for (const j of O.junk) this.junk(j, dt, cam, live); for (const s of O.sats) this.sat(s, dt, cam, live); this.group.visible = true;
    }
    for (const [k, f] of this.fliers) if (!live.has(k)) { this.group.remove(f.o); if (f.beam) this.group.remove(f.beam); this.fliers.delete(k); }
    this.stat(dt, cam); this.mother(dt, cam); this.crumbs(dt); this.asters.update(dt, cam, this.now, this.scale);
  }
  private junk(j: JunkS, dt: number, cam: THREE.Vector3, live: Set<string>) {
    const key = 'j' + j.id; live.add(key); const f = this.flier(key, j.id, `j${j.kind}${j.big}`, () => junkKit(j.kind, j.big)); this.put(f, j.o, 'o', dt, 1); f.spin += dt; f.o.position.copy(f.pos); f.o.rotation.set(f.spin * 0.31 + j.id, f.spin * 0.23 + j.id * 2, f.spin * 0.17); f.o.scale.setScalar(this.size(f.pos, cam, 0.62));
    const m = this.sim.s.orbit.mark === j.id; if (m && !f.extra) { f.extra = this.mesh('mark', () => new Kit().torus(2.4, 0.07, { c: '#7ef5a2', glow: 0.95, seg: 30 })); f.o.add(f.extra); } if (f.extra) f.extra.visible = m;
  }
  private sat(s: SatS, dt: number, cam: THREE.Vector3, live: Set<string>) {
    const O = this.sim.s.orbit, key = 's' + s.id; live.add(key); const f = this.flier(key, s.id, s.k, () => satKit(s.k)); f.born += dt;
    const job = s.job !== undefined ? O.junk.find((j) => j.id === s.job) : undefined, dir = this.put(f, job ? job.o : s.o, job ? 'j' + job.id : `o${s.fix ?? ''}${s.o.node.toFixed(3)}`, dt, ORBIT.tug.work * 0.72);
    f.o.position.copy(f.pos); UP.copy(f.pos).normalize(); face(f.o, UP, dir.lengthSq() > 1e-9 ? dir : F.set(1, 0, 0)); if (s.k === 'weather') f.mesh.rotation.y += dt * 0.5; const S = this.size(f.pos, cam, 1) * Math.min(1, 0.25 + f.born * 1.2); f.o.scale.setScalar(Math.max(0.0001, S));
    if (job) f.o.position.addScaledVector(UP, 1.6 * S * smoothstep(0.6, 1, f.k)); if (s.k === 'tug' && f.from && S > 0.2 && Math.random() < dt * 14) this.fx.pt.emit({ p: f.pos, c: '#9fe4ff', n: 1, j: 0.6 * S, size: 0.35 * S, grow: 0.6, life: 0.8 });
    if (s.hp < 60 && S > 0.2 && Math.random() < dt * 5) this.fx.pt.emit({ p: f.pos, c: '#ffb35c', n: 2, r: 0.5 * S, j: 1.4 * S, size: 0.16 * S, life: 0.6 });
    // Feixe de energia até a antena, ou faixa que o cartógrafo está fotografando.
    const pad = padOf(this.sim), sun = s.k === 'sunsat' && !!pad && s.hp > 0 && f.born > 2, map = s.k === 'mapper' && O.map < 1 && f.born > 2, on = (sun || map) && S > 0.05;
    if (on && !f.beam) { f.beam = glowCone(1, sun ? 0.35 : 0.2, sun ? 0.35 : 1, sun ? '#ffcf7a' : '#7fd0ff', true); f.beam.renderOrder = 6; f.beam.frustumCulled = false; this.group.add(f.beam); }
    if (f.beam) {
      const u = (f.beam.material as THREE.ShaderMaterial).uniforms; f.beam.visible = on; if (!on) return; f.beam.position.copy(f.pos);
      if (sun) { stand(this.tmpO, this.sim.planet, pad!.dir, pad!.rot); B.set(-2.7 * PAD, 1.6, 2.9 * PAD).applyQuaternion(this.tmpO.quaternion).add(this.tmpO.position); A.copy(B).normalize(); const see = A.dot(UP) - R / f.pos.length(); u.k.value = 0.3 * this.scale * smoothstep(0, 0.09, see); f.beam.visible = see > 0; F.copy(f.pos).sub(B); const L = F.length(); f.beam.quaternion.setFromUnitVectors(A.set(0, 1, 0), F.normalize()); f.beam.scale.set(1.1, L, 1.1); }
      else { f.beam.quaternion.setFromUnitVectors(A.set(0, 1, 0), UP); f.beam.scale.set(ORBIT.swath * 0.8, f.pos.length() - R, ORBIT.swath * 0.8); u.k.value = 0.13 * this.scale; }
    }
  }
  private stat(dt: number, cam: THREE.Vector3) {
    const S = this.sim.s.orbit.station; if (this.ship) this.ship.t += dt;
    if (!S) { if (this.station) { this.group.remove(this.station.o); this.station = null; } if (this.ship) { this.group.remove(this.ship.o); this.ship = null; } return; }
    if (!this.station) { const o = new THREE.Group(), boat = this.mesh('boat', boatKit); boat.position.set(0, 1.9, 0); boat.visible = false; o.add(boat); this.group.add(o); this.station = { o, mods: new Map(), key: '', boat, pos: new THREE.Vector3() }; }
    const v = this.station, p = orbPos(S.o, this.now), n = orbPos(S.o, this.now + 1); v.pos.set(p.x, p.y, p.z).multiplyScalar(R + S.o.alt); UP.set(p.x, p.y, p.z); v.o.position.copy(v.pos); face(v.o, UP, F.set(n.x - p.x, n.y - p.y, n.z - p.z)); const k = Math.max(0.0001, this.size(v.pos, cam, 0.92)); v.o.scale.setScalar(k);
    const arriving = this.ship && this.ship.t < SHIP ? this.ship.cargo : null;
    for (const m of S.mods) { let o = v.mods.get(m); if (!o) { o = this.mesh('md-' + m, () => moduleKit(m)); v.mods.set(m, o); v.o.add(o); } o.visible = m !== arriving; }
    v.boat.visible = S.crew.length > 0 && arriving !== 'ferry';
    if (this.ship) {
      const s = this.ship, u = clamp(s.t / SHIP), e = u * u * (3 - 2 * u), alt = ORBIT.alt.module + Math.sin(u * Math.PI) * 5 * (1 - u); slerp(s.from, p, e, A); s.o.position.copy(A).multiplyScalar(R + alt); s.o.quaternion.copy(v.o.quaternion); s.o.scale.setScalar(Math.max(k, this.space * 0.9)); if (Math.random() < dt * 16) this.fx.pt.emit({ p: s.o.position, c: '#9fe4ff', n: 1, j: 0.6, size: 0.35 * Math.max(1, k), life: 0.7 });
      if (u >= 1) { this.group.remove(s.o); this.ship = null; this.fx.pt.emit({ p: v.pos, c: '#ffe08a', n: 24, j: 2.4 * k, size: 0.26 * k, life: 1 }); }
    }
  }
  /** De que lado olhar a nave para vê-la inteira. */
  readonly broad = new THREE.Vector3();
  private ark: { o: THREE.Group; dark: THREE.Object3D; lit: THREE.Object3D; pos: THREE.Vector3; /** Lugar na órbita, que a câmera segue mesmo quando a nave acelera. */ home: THREE.Vector3; bye: number } | null = null;
  /** A nave-mãe: apagada até a força voltar. Depois da decisão, fica acesa, some aos pedaços ou acelera e vai embora. */
  private mother(dt: number, cam: THREE.Vector3) {
    const A0 = this.sim.s.ark, v = this.ark, there = arkThere(this.sim); if (v && !there) v.bye = v.bye < 0 ? 0 : v.bye + dt; if (!there && !(v && v.bye >= 0 && v.bye < 16)) { if (v) { this.group.remove(v.o); this.ark = null; } return; }
    if (!v) { const o = new THREE.Group(), dark = this.mesh('ark0', () => arkKit(false)), lit = this.mesh('ark1', () => arkKit(true)); o.add(dark, lit); this.group.add(o); this.ark = { o, dark, lit, pos: new THREE.Vector3(), home: new THREE.Vector3(), bye: -1 }; return; }
    const p = orbPos(ARK_ORB, this.now), n = orbPos(ARK_ORB, this.now + 1); UP.set(p.x, p.y, p.z); F.set(n.x - p.x, n.y - p.y, n.z - p.z).normalize(); v.pos.copy(UP).multiplyScalar(R + ARK_ORB.alt); v.home.copy(v.pos); this.broad.crossVectors(F, UP).addScaledVector(F, 0.3).normalize(); v.lit.visible = A0.main; v.dark.visible = !A0.main; let s = this.size(v.pos, cam, 1.25);
    if (v.bye >= 0 && A0.end === 'viagem') { const t = Math.max(0, v.bye - 1.5), d = t * t * 1.5; v.pos.addScaledVector(F, d).addScaledVector(UP, d * 0.5); if (t > 0) this.fx.pt.emit({ p: A.copy(v.pos).addScaledVector(F, -9 * s), v: B.copy(F).multiplyScalar(-6), c: '#1d4a96', n: 1, r: 0.55 * s, j: 0.8, size: 0.6 * s, grow: 0.7, life: 1.1 }); s *= clamp((16 - v.bye) / 3); } else if (v.bye >= 0) { s *= clamp((9 - v.bye) / 7); if (v.bye < 8 && Math.random() < dt * 22) this.fx.pt.emit({ p: v.pos, c: Math.random() > 0.5 ? '#ffd27a' : '#cfe6ff', n: 2, r: 5 * s, j: 2, size: 0.3 * s, life: 1.2 }); }
    v.o.position.copy(v.pos); face(v.o, UP, A.crossVectors(F, UP)); // a proa é +x
    v.o.scale.setScalar(Math.max(0.0001, s));
  }
  private crumbs(dt: number) {
    for (const b of [...this.bits]) { b.t += dt; b.o.position.addScaledVector(b.v, dt); if (b.burn) { UP.copy(b.o.position).normalize(); b.v.addScaledVector(UP, -dt * 0.9); if (b.t > 3.5) this.fx.pt.emit({ p: b.o.position, c: '#ff8a3c', n: 1, r: 0.5, j: 0.5, size: 0.8, grow: 1, life: 0.8 }); } b.o.rotation.x += b.w.x * dt; b.o.rotation.y += b.w.y * dt; b.o.rotation.z += b.w.z * dt; const k = clamp((b.life - b.t) * 0.8); b.o.scale.setScalar(Math.max(0.001, k)); if (b.t >= b.life) { this.group.remove(b.o); this.bits.splice(this.bits.indexOf(b), 1); } }
  }

  // ------------------------------------------------------------ consulta para câmera, seleção e rótulos
  /** Posição no mundo e raio na tela de um objeto; null se não existe ou não está à vista. */
  at(r: OrbRef): THREE.Vector3 | null { if (r.k === 'rock' || r.k === 'claw') return this.asters.at(r.k, r.id); if (r.k === 'ark') return this.ark?.home ?? null; return r.k === 'station' ? this.station?.pos ?? null : this.fliers.get((r.k === 'sat' ? 's' : 'j') + r.id)?.pos ?? null; }
  /** Direção e altitude, mesmo que a câmera ainda esteja no chão e nada disso tenha sido desenhado. */
  where(r: OrbRef): { d: V3; alt: number } | null {
    if (r.k === 'rock' || r.k === 'claw') { const p = this.at(r), l = p?.length() ?? 0; return p && l > R ? { d: { x: p.x / l, y: p.y / l, z: p.z / l }, alt: l - R } : this.asters.guess(r.id); }
    const p = this.scale > 0.01 ? this.at(r) : null; if (p) { const l = p.length(); return { d: { x: p.x / l, y: p.y / l, z: p.z / l }, alt: l - R }; }
    const O = this.sim.s.orbit, o = r.k === 'ark' ? ARK_ORB : r.k === 'station' ? O.station?.o : r.k === 'sat' ? O.sats.find((s) => s.id === r.id)?.o : O.junk.find((j) => j.id === r.id)?.o; return o ? { d: orbPos(o, this.now), alt: o.alt } : null;
  }
  /** Nave a caminho da estação ou, depois que ela chega, a própria estação. */
  escort(): { d: V3; alt: number } | null { const s = this.ship; if (!s) return this.where({ k: 'station', id: 0 }); const l = s.o.position.length(); return l < R ? { d: s.from, alt: ORBIT.alt.module } : { d: { x: s.o.position.x / l, y: s.o.position.y / l, z: s.o.position.z / l }, alt: l - R }; }
  get shown() { return this.scale > 0.35; }
  /** Tudo o que pode ser tocado agora. */
  *targets(): Generator<{ ref: OrbRef; p: THREE.Vector3; r: number }> {
    for (const q of this.asters.targets(this.scale)) yield { ref: { k: q.k, id: q.id }, p: q.p, r: q.r }; if (!this.shown) return; if (this.ark && this.ark.bye < 0) yield { ref: { k: 'ark', id: 0 }, p: this.ark.pos, r: 7 * this.ark.o.scale.x }; if (this.station) yield { ref: { k: 'station', id: 0 }, p: this.station.pos, r: 5 * this.station.o.scale.x };
    for (const [k, f] of this.fliers) yield { ref: { k: k[0] === 's' ? 'sat' : 'junk', id: f.id }, p: f.pos, r: (k[0] === 's' ? 2 : 1.2) * f.o.scale.x };
  }
  /** Altura do topo do foguete na plataforma, para o rótulo. */
  get tall() { return BUILDINGS.launchPad.height + 1; }
  dispose() { this.asters.dispose(); for (const g of this.geo.values()) g.dispose(); void this.dirV; }
}
const boatKit = () => { const k = new Kit(); k.lathe([[0, 0], [0.55, 0.05], [0.72, 0.4], [0.6, 1.1], [0.34, 1.6], [0, 1.7]], 16, { c: '#f1eee6', rough: 0.4, metal: 0.2 }); k.torus(0.7, 0.05, { y: 0.45, c: '#ffe08a', glow: 0.8, seg: 24 }); k.ring(3, 0.58, () => k.cyl(0.13, 0.13, 0.07, 12, { y: 1, rx: 1.3, c: '#ffe2b0', glow: 0.9 })); k.cyl(0.62, 0.62, 0.7, 14, { y: -0.7, c: PAL.dark, metal: 0.4 }); for (const s of [-1, 1]) k.box(1.7, 0.04, 0.6, { x: s * 1.5, y: -0.4, c: '#2d6296', metal: 0.5, rough: 0.25 }); return k; };
