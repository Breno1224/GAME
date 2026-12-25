import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import type { Building } from '../../sim/state';
import { BUILDINGS, type BId } from '../../data/buildings';
import { R } from '../../sim/planet/planet';
import { offsetBearing, type V3 } from '../../core/math';
import { surf } from '../geo';
import { Particles, type Spray } from './particles';
import type { BuildingsView } from '../buildingsView';
import { U } from '../shared';
import { Kit, PAL } from '../models/kit';
import { stand } from '../geo';

const UP = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3();
interface Wave { mesh: THREE.Mesh; t: number; dur: number; r: number }
interface Meteor { from: THREE.Vector3; to: THREE.Vector3; t: number; mesh: THREE.Mesh; blocked: boolean }

/** Módulo de descida que traz gente nova: pousa, abre a porta e volta para a órbita. */
const pod = () => {
  const k = new Kit(); k.lathe([[0, 0.55], [0.95, 0.55], [1.12, 0.85], [1.0, 1.35], [0.62, 2.35], [0.34, 2.75], [0, 2.85]], 18, { c: PAL.hull, rough: 0.4, metal: 0.3 }); k.lathe([[0.3, 0.2], [1.1, 0.5], [1.14, 0.86], [0.7, 0.6]], 18, { c: '#4a3f3a', rough: 0.95 }); k.cone(0.42, 0.5, 12, { y: 0.12, rx: 0, c: PAL.dark, metal: 0.6 });
  k.torus(0.9, 0.05, { y: 1.62, c: PAL.teal, glow: 0.9, seg: 22 }); k.torus(0.5, 0.05, { y: 2.56, c: PAL.amber, metal: 0.4, seg: 18 }); k.ring(3, 0.84, () => k.cyl(0.2, 0.2, 0.1, 12, { y: 1.95, rx: 1.2, c: '#ffe2b0', glow: 0.8, rough: 0.1 }), 1.2);
  k.ring(4, 0.95, () => { k.box(0.1, 0.1, 0.9, { z: 0.3, y: 0.5, rx: 0.75, c: PAL.steel, metal: 0.7 }); k.cyl(0.24, 0.28, 0.08, 10, { z: 0.62, y: 0.02, c: PAL.dark, metal: 0.5 }); }, Math.PI / 4);
  return k;
};
interface Lander { o: THREE.Group; door: THREE.Object3D; t: number; secs: number; d: V3; base: THREE.Vector3; up: THREE.Vector3; hit: boolean }

/** Tudo o que as máquinas e o clima soltam no ar. Cada efeito nasce de um estado real da simulação. */
export class Effects {
  readonly group = new THREE.Group(); readonly pt = new Particles();
  private waves: Wave[] = []; private bolts: { m: THREE.Mesh; t: number }[] = []; private meteors: Meteor[] = []; private landers: Lander[] = []; private acc = new Map<string, number>(); private beam: THREE.Mesh; private shields = new Map<number, THREE.Mesh>();
  onFlash: (k: number, c: string) => void = () => {}; onShake: (k: number, at: THREE.Vector3) => void = () => {};
  private dome = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2); private gaze = new THREE.Vector3();
  constructor(private sim: Sim, private bv: BuildingsView) {
    this.group.add(this.pt.mesh);
    const g = new THREE.CylinderGeometry(0.9, 1.5, 90, 20, 1, true); g.translate(0, 45, 0);
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: U.uTime, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform float t, k; void main() { float a = (0.6 + 0.4 * sin(u.y * 60.0 - t * 16.0 + sin(u.x * 18.85) * 2.0)) * pow(1.0 - u.y, 0.7); gl_FragColor = vec4(vec3(0.35, 1.0, 0.8) * a * 1.6 * k, 1.0); }' })); this.beam.visible = false; this.beam.renderOrder = 6; this.group.add(this.beam);
    const bus = sim.bus;
    bus.on('strike', (e) => (e.kind === 'lightning' ? this.bolt(e.dir, e.blocked) : this.meteor(e.dir, e.blocked)));
    bus.on('hit', (e) => this.chips(e.dir, e.kind));
    bus.on('built', ({ b }) => { this.burst(b.dir, BUILDINGS[b.type].radius); });
    bus.on('upgraded', ({ b }) => this.burst(b.dir, BUILDINGS[b.type].radius, '#ffcf6a'));
    bus.on('placed', ({ b }) => { if (b.state === 'site') { const r = BUILDINGS[b.type].radius; for (let i = 0; i < 16; i++) this.at(offsetBearing(b.dir, i / 16 * 6.28, r / R), 0.2, { c: U.uDust.value, add: 0, a: 0.45, n: 1, j: 0.7, size: 0.5, grow: 1.6, life: 1.3 }); } });
    bus.on('nodeGone', ({ i }) => this.at(sim.s.nodes[i].dir, 0.4, { c: U.uDust.value, add: 0, a: 0.5, n: 14, r: 0.7, j: 1.1, size: 0.5, grow: 1.5, life: 1.2 }));
    bus.on('landing', (e) => this.land(e.dir, e.secs)); bus.on('person', (e) => { const c = sim.s.colonists.find((x) => x.id === e.id); if (c && e.how !== 'arrived') { this.at(c.pos, 1, { c: e.how === 'born' ? '#ffb3cf' : '#ffe08a', n: 26, r: 0.5, up: 1.4, j: 1, g: -0.6, size: 0.11, life: 2.2, swirl: 1.5 }); this.wave(c.pos, 3, 1, e.how === 'born' ? '#ff9cc2' : '#ffd57a', 0.5); } }); bus.on('coreOn', ({ dir }) => { this.wave(dir, 40, 3, '#6fffd8'); this.onFlash(0.8, '#dffff4'); });
  }
  /** Emite a partir de um ponto do chão, com velocidade radial opcional. */
  at(d: V3, lift: number, o: Omit<Spray, 'p' | 'v'> & { up?: number }) { surfTo(this.sim, d, lift, A); UP.copy(A).normalize(); this.pt.emit({ ...o, p: A, v: T.copy(UP).multiplyScalar(o.up ?? 0) }); }
  private chips(d: V3, kind: string) {
    const c: Record<string, string> = { tree: '#a97a50', bush: '#b39a62', rock: '#9a8d82', sand: '#e0c08a', soil: '#5a3d28', iron: '#c96a3c', copper: '#e59a58', aluminum: '#dfe6ea', silicon: '#8d9be0', coal: '#2a282c', crystal: '#b79bff', scrap: '#ffcf7a', puddle: '#7fd0ff', ice: '#d8f2ff' };
    const lit = kind === 'crystal' || kind === 'scrap' || kind === 'ice'; this.at(d, 0.8, { c: c[kind] ?? '#b08a68', n: 7, r: 0.3, j: 1.9, up: 2.6, g: -9, size: 0.09, life: 0.7, add: lit ? 1 : 0, a: 1 });
  }
  burst(d: V3, r: number, c = '#6ff0d8') { for (let i = 0; i < 26; i++) this.at(offsetBearing(d, (i / 26) * 6.283, r / R), 0.3, { c, n: 1, up: 2.4, j: 0.5, size: 0.14, life: 1.3 }); for (let i = 0; i < 14; i++) this.at(offsetBearing(d, i / 14 * 6.28, (r * 0.9) / R), 0.2, { c: U.uDust.value, add: 0, a: 0.4, n: 1, j: 1, size: 0.7, grow: 1.6, life: 1.2 }); this.wave(d, r * 2.2, 0.8, c, 0.35); }
  /** Domo translúcido que se expande: campo magnético, conclusão de obra, Núcleo. */
  wave(d: V3, r: number, dur: number, c: string, flat = 0.6) {
    if (this.waves.length > 14) return; const m = new THREE.Mesh(this.dome, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 1 }, t: U.uTime }, vertexShader: 'varying vec3 n, v; varying float y; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-mv.xyz); y = position.y; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec3 n, v; varying float y; uniform vec3 c; uniform float k, t; void main() { float f = pow(1.0 - abs(dot(normalize(n), v)), 2.4); float ln = smoothstep(0.93, 1.0, sin(y * 26.0 + t * 3.0)); gl_FragColor = vec4(c * (f * 0.7 + ln * 0.16 + smoothstep(0.12, 0.0, y) * 0.5) * k, 1.0); }' }));
    surfTo(this.sim, d, 0.1, m.position); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP.copy(m.position).normalize()); m.scale.set(0.1, 0.1 * flat, 0.1); m.userData.flat = flat; m.renderOrder = 6; this.group.add(m); this.waves.push({ mesh: m, t: 0, dur, r });
  }
  private bolt(d: V3, blocked: boolean) {
    const h = blocked ? 6 : 0.2; surfTo(this.sim, d, h, A); UP.copy(A).normalize(); const pos: number[] = [], side = new THREE.Vector3().crossVectors(UP, this.gaze).normalize(), fw = new THREE.Vector3().crossVectors(UP, side);
    const seg = (from: THREE.Vector3, len: number, w: number, n: number, bend: number) => { let p = from.clone(); for (let i = 0; i < n; i++) { const q = p.clone().addScaledVector(UP, len / n).addScaledVector(side, (Math.random() - 0.5) * bend).addScaledVector(fw, (Math.random() - 0.5) * bend), k = w * (1 - (i / n) * 0.3), a = p.clone().addScaledVector(side, -k), b = p.clone().addScaledVector(side, k), c = q.clone().addScaledVector(side, k), e = q.clone().addScaledVector(side, -k); pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...e.toArray()); if (w > 0.08 && Math.random() < 0.28) { const s = UP.clone(); UP.multiplyScalar(-1).addScaledVector(side, (Math.random() - 0.5) * 2).normalize(); seg(q, 5, 0.05, 5, 1.2); UP.copy(s); } p = q; } };
    seg(A, 42, 0.16, 18, 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 6, 9), side: THREE.DoubleSide, transparent: true, fog: false })); m.frustumCulled = false; this.group.add(m); this.bolts.push({ m, t: 0 });
    this.onFlash(0.55, '#dfe8ff'); surfTo(this.sim, d, h, A); this.pt.emit({ p: A, c: '#bcd4ff', n: 34, j: 6, g: -12, size: 0.13, life: 0.7 }); this.onShake(blocked ? 0.25 : 0.7, A); if (blocked) this.wave(d, 7, 0.7, '#59c8ff', 0.9);
  }
  private meteor(d: V3, blocked: boolean) {
    const to = new THREE.Vector3(); surfTo(this.sim, d, blocked ? 11 : 0.2, to); UP.copy(to).normalize(); const side = new THREE.Vector3().crossVectors(UP, new THREE.Vector3(0.3, 0.6, 0.7)).normalize();
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 0.8), fog: false })); this.group.add(mesh); this.meteors.push({ from: to.clone().addScaledVector(UP, 60).addScaledVector(side, 34), to, t: 0, mesh, blocked });
  }
  private land(d: V3, secs: number) {
    const o = new THREE.Group(), at = offsetBearing(d, 0.8, 2.3 / R), body = new THREE.Mesh(pod().geo(), this.bv.on), dk = new Kit(); dk.box(0.72, 1.05, 0.09, { y: 0, z: 0.02, c: PAL.dark, metal: 0.4 }).box(0.5, 0.8, 0.12, { y: 0.12, z: 0.03, c: PAL.steel, metal: 0.5 });
    const door = new THREE.Group(), dm = new THREE.Mesh(dk.geo(), this.bv.on); door.add(dm); door.position.set(0, 0.72, 1.02); door.rotation.x = -0.22; body.castShadow = dm.castShadow = true; o.add(body, door); stand(o, this.sim.planet, at, 0);
    const up = o.position.clone().normalize(), fw = new THREE.Vector3(d.x - at.x, d.y - at.y, d.z - at.z), side = new THREE.Vector3(), m = new THREE.Matrix4(); fw.addScaledVector(up, -fw.dot(up)).normalize(); side.crossVectors(up, fw); o.quaternion.setFromRotationMatrix(m.makeBasis(side, up, fw));
    this.landers.push({ o, door, t: 0, secs, d: at, base: o.position.clone(), up, hit: false }); this.group.add(o);
  }
  private landing(dt: number) {
    for (const l of [...this.landers]) {
      l.t += dt; const STAY = 13, down = Math.min(1, l.t / l.secs), out = Math.max(0, l.t - l.secs - STAY), h = 85 * (1 - down) ** 2.1 + out * out * 2.6, open = Math.min(1, Math.max(0, (l.t - l.secs) * 1.4)) * (1 - Math.min(1, Math.max(0, (l.t - l.secs - STAY + 1.5) * 1.2)));
      l.o.position.copy(l.base).addScaledVector(l.up, h); l.door.rotation.x = -0.22 + open * 1.85; const burn = down < 1 || out > 0;
      if (burn) { A.copy(l.o.position).addScaledVector(l.up, 0.2); this.pt.emit({ p: A, v: T.copy(l.up).multiplyScalar(-9), c: '#9fe4ff', n: 3, r: 0.18, j: 0.5, size: 0.4, grow: 0.4, life: 0.28 }); this.pt.emit({ p: A, v: T.copy(l.up).multiplyScalar(-6), c: '#ff9a4a', n: 2, r: 0.2, j: 0.9, size: 0.3, grow: 0.7, life: 0.4 }); }
      if (burn && h < 14) { const n = this.rate('land', 40 * (1 - h / 14), dt); for (let i = 0; i < n; i++) this.at(offsetBearing(l.d, Math.random() * 6.28, (1.2 + Math.random() * 1.6) / R), 0.25, { c: U.uDust.value, add: 0, a: 0.4, n: 1, j: 2.4, up: 0.5, size: 0.8, grow: 2, life: 1.8, soft: 1 }); }
      if (!l.hit && down >= 1) { l.hit = true; this.onShake(0.35, l.base); this.wave(l.d, 6, 0.8, '#59c8ff', 0.3); }
      if (h > 95 && out > 0) { this.landers.splice(this.landers.indexOf(l), 1); this.group.remove(l.o); l.o.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); }); }
    }
  }
  private rate(key: string, perSec: number, dt: number): number { const v = (this.acc.get(key) ?? Math.random()) + perSec * dt, n = Math.floor(v); this.acc.set(key, v - n); return Math.min(n, 12); }

  update(dt: number, dist: number, cam: THREE.Vector3, target: THREE.Vector3) {
    const sim = this.sim; this.gaze.copy(cam).sub(target).normalize(); this.landing(dt);
    const lod = dist < 90 ? 1 : dist < 190 ? 0.5 : dist < 330 ? 0.25 : 0;
    for (const b of sim.s.buildings) if (b.state === 'active' && b.run > 0.05 && lod > 0) this.machine(b, dt * Math.min(1.3, Math.max(0.5, b.run)), lod, dist);
    for (const b of sim.s.buildings) {
      if (b.state === 'active' && b.hp < 40) { this.bv.ventOf(b, A); if (this.rate('dmg' + b.id, 7 * lod, dt)) this.pt.emit({ p: A, v: UP.copy(A).normalize().multiplyScalar(1.4), c: '#2b2624', add: 0, a: 0.6, size: 0.45, grow: 2.2, life: 2.2, r: 0.5, j: 0.2 }); if (this.rate('spk' + b.id, 1.4, dt)) this.pt.emit({ p: A, c: '#ffb648', n: 6, j: 2, g: -9, size: 0.08, life: 0.5, r: 0.5 }); }
    }
    for (const c of sim.s.colonists) if (c.anim === 'build' && lod > 0.4) { const n = this.rate('weld' + c.id, 16, dt); if (n) { surfTo(sim, c.pos, 1.15, A); A.addScaledVector(T.set(c.fwd.x, c.fwd.y, c.fwd.z), 0.75); this.pt.emit({ p: A, n, c: '#9fe4ff', j: 1.5, g: -8, size: 0.06, life: 0.4 }); } }
    // Vazamento tóxico: nuvem verde baixa.
    const leak = sim.s.events.active.find((e) => e.id === 'leak' && e.warn <= 0); if (leak?.dir) { const n = this.rate('leak', 26, dt); for (let i = 0; i < n; i++) this.at(offsetBearing(leak.dir, Math.random() * 6.28, (Math.random() * 9) / R), 0.5, { c: '#9fd43a', add: 0, a: 0.28, n: 1, up: 0.35, j: 0.5, size: 1.6, grow: 1.2, life: 3.4 }); }
    for (const w of [...this.waves]) { w.t += dt; const k = w.t / w.dur, r = w.r * (1 - Math.pow(1 - Math.min(1, k), 2.2)); w.mesh.scale.set(r, r * (w.mesh.userData.flat as number), r); (w.mesh.material as THREE.ShaderMaterial).uniforms.k.value = Math.pow(1 - Math.min(1, k), 1.4) * 0.9; if (k >= 1) { this.group.remove(w.mesh); (w.mesh.material as THREE.Material).dispose(); this.waves.splice(this.waves.indexOf(w), 1); } }
    for (const b of [...this.bolts]) { b.t += dt; const m = b.m.material as THREE.MeshBasicMaterial; m.opacity = b.t < 0.06 ? 1 : b.t < 0.1 ? 0.2 : Math.max(0, 1 - (b.t - 0.1) * 4.5); if (b.t > 0.4) { this.group.remove(b.m); b.m.geometry.dispose(); m.dispose(); this.bolts.splice(this.bolts.indexOf(b), 1); } }
    for (const m of [...this.meteors]) {
      m.t += dt / 1.15; const k = Math.min(1, m.t); m.mesh.position.copy(m.from).lerp(m.to, k * k * 0.4 + k * 0.6); m.mesh.rotation.x += dt * 7;
      this.pt.emit({ p: m.mesh.position, c: '#ff9a4a', n: 3, r: 0.35, j: 0.6, size: 0.7, grow: 0.6, life: 0.6 }); this.pt.emit({ p: m.mesh.position, c: '#4a3c36', add: 0, a: 0.45, n: 1, r: 0.4, size: 0.8, grow: 1.6, life: 1.6 });
      if (k >= 1) { this.group.remove(m.mesh); this.meteors.splice(this.meteors.indexOf(m), 1); this.pt.emit({ p: m.to, c: '#ffb35c', n: 40, j: 8, g: -13, size: 0.22, life: 0.9 }); if (!m.blocked) this.pt.emit({ p: m.to, v: UP.copy(m.to).normalize().multiplyScalar(2.4), c: U.uDust.value, add: 0, a: 0.6, n: 26, r: 0.8, j: 3, size: 1, grow: 2.2, life: 2, soft: 1.4 }); this.onFlash(0.25, '#ffd9a8'); this.onShake(m.blocked ? 0.35 : 1, m.to); if (m.blocked) { const d = m.to.clone().normalize(); this.wave(d, 9, 0.8, '#59c8ff', 0.9); } }
    }
    // Escudos das torres, visíveis só durante o perigo.
    const danger = sim.s.events.active.some((e) => e.warn < 6 && ['sandstorm', 'lightning', 'acid', 'meteors', 'eruption', 'blizzard'].includes(e.id));
    for (const b of sim.s.buildings) if (b.type === 'shieldTower' && b.state === 'active') { let m = this.shields.get(b.id); const on = danger && b.pw > 0.3; if (on && !m) { m = this.shield(b); this.shields.set(b.id, m); } if (m) { const u = (m.material as THREE.ShaderMaterial).uniforms.k; u.value += ((on ? 1 : 0) - u.value) * Math.min(1, dt * 3); m.visible = u.value > 0.02; } }
    const core = sim.s.buildings.find((b) => b.type === 'planetCore'); this.beam.visible = !!core && sim.s.core.on;
    if (core && sim.s.core.on) { this.bv.ventOf(core, this.beam.position); this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP.copy(this.beam.position).normalize()); (this.beam.material as THREE.ShaderMaterial).uniforms.k.value = 1 - Math.max(0, sim.s.core.wave - 0.8) * 4; const s = 1 + dist / 160; this.beam.scale.set(s, 1, s); }
    this.pt.update(dt);
  }
  private shield(b: Building): THREE.Mesh {
    const r = BUILDINGS[b.type].shield ?? 16, m = new THREE.Mesh(this.dome, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: U.uTime }, vertexShader: 'varying vec3 n, v, p; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-mv.xyz); p = position; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec3 n, v, p; uniform float k, t; void main() { float f = pow(1.0 - abs(dot(normalize(n), v)), 2.0); float a = atan(p.x, p.z) * 9.55, y = asin(clamp(p.y, -1.0, 1.0)) * 11.0; float h = max(smoothstep(0.94, 1.0, abs(sin(a * 1.57))), smoothstep(0.92, 1.0, abs(sin(y * 1.57)))); gl_FragColor = vec4(vec3(0.3, 0.75, 1.0) * (f * 0.42 + h * 0.07 * (0.6 + 0.4 * sin(t * 2.0 + p.y * 9.0)) + smoothstep(0.06, 0.0, p.y) * 0.4) * k, 1.0); }' }));
    surfTo(this.sim, b.dir, 0, m.position); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP.copy(m.position).normalize()); m.scale.set(r, r * 0.6, r); m.renderOrder = 6; this.group.add(m); return m;
  }
  /** O que cada máquina solta enquanto trabalha. */
  private machine(b: Building, dt: number, lod: number, dist: number) {
    const id = b.type as BId, v = this.bv.ventOf(b, B), up = UP.copy(v).normalize(), k = 'm' + b.id, far = dist > 120 ? 2 : 1;
    const go = (rate: number, up1: number, o: Omit<Spray, 'p' | 'v'>, p = v, key = k) => { const n = this.rate(key, rate * lod, dt); if (n) this.pt.emit({ ...o, size: (o.size ?? 0.2) * far, n, p, v: T.copy(up).multiplyScalar(up1) }); };
    const smoke = (rate: number, c: string, size = 0.42) => go(rate, 1.5, { c, add: 0, a: 0.34, size, grow: 2.6, life: 3.4, r: 0.12, j: 0.22, soft: 0.25 });
    switch (id) {
      case 'generator': smoke(5, '#5d5450', 0.3); break; case 'workshop': smoke(2, '#8d8580', 0.25); break;
      case 'smelter': smoke(7, '#6b5f59', 0.5); go(9, 2.6, { c: '#ff9a4a', size: 0.09, life: 1.3, r: 0.4, j: 0.6, g: -1 }, v, k + 'e'); break;
      case 'powerPlant': smoke(8, '#d9d4cc', 0.95); break; case 'factory': smoke(4, '#8f8a86', 0.35); break; case 'refinery': smoke(3, '#b7a7b4', 0.32); break;
      case 'sawmill': go(16, 0.8, { c: '#e0b67c', add: 0, a: 0.9, size: 0.06, life: 0.7, j: 1.4, g: -7, r: 0.1 }); break;
      case 'drill': go(8, 0.8, { c: U.uDust.value, add: 0, a: 0.35, size: 0.35, grow: 2, life: 1.4, r: 0.4, j: 0.7 }); break;
      case 'batteryPlant': go(5, 0.6, { c: '#ffcf6a', size: 0.08, life: 0.8, r: 1.2, j: 0.5 }); break;
      case 'purifier': go(8, 0.9, { c: '#6fd6ff', size: 0.12, life: 1.6, r: 0.5, j: 0.2 }); break;
      case 'condenser': go(9, 0.55, { c: '#dff4ff', add: 0, a: 0.3, size: 0.7, grow: 1.8, life: 3, r: 0.7, j: 0.35 }); break;
      case 'airPurifier': {
        go(26, 2.8, { c: '#7ef5e2', size: 0.1, life: 3.2, r: 0.7, j: 0.25, swirl: 1.6 }); go(5, 2.0, { c: '#eafffb', add: 0, a: 0.07, size: 0.8, grow: 2, life: 3.4, r: 0.5, j: 0.2 }, v, k + 'c');
        // Poeira puxada do entorno para a base da torre.
        const n = this.rate(k + 'in', 15 * lod, dt); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = offsetBearing(b.dir, a, 7 / R); surfTo(this.sim, d, 0.6 + Math.random(), A); surfTo(this.sim, b.dir, 1, T); T.sub(A).multiplyScalar(0.62); this.pt.emit({ p: A, v: T, c: U.uDust.value, add: 0, a: 0.55, size: 0.16, life: 1.5, j: 0.25 }); }
        break; }
      case 'o2gen': go(12, 1.5, { c: '#9fe8ff', size: 0.11, life: 2.6, r: 0.4, j: 0.2, swirl: 1.1 }); break;
      case 'soilStation': { const n = this.rate(k, 14 * lod, dt); for (let i = 0; i < n; i++) this.at(offsetBearing(b.dir, Math.random() * 6.28, (2.5 + Math.random() * 6) / R), 0.15, { c: '#a8f07a', n: 1, up: 0.7, size: 0.08, life: 2, swirl: 1.2 }); break; }
      case 'composter': go(3, 0.6, { c: '#b9d98a', size: 0.08, life: 1.6, r: 0.5, j: 0.2 }); break;
      case 'reforest': { const dr = this.bv.views.get(b.id)?.parts[0]?.o; if (dr) { dr.getWorldPosition(A); go(18, -1.6, { c: '#b6f27a', size: 0.09, life: 1.7, r: 0.35, j: 0.5, g: -1.2 }, A.clone()); } break; }
      case 'tempControl': go(12, -0.5, { c: '#c8f0ff', add: 0, a: 0.24, size: 0.6, grow: 1.8, life: 2.6, r: 1.1, j: 0.7 }); break;
      case 'carbon': go(9, 1.2, { c: '#e8efec', add: 0, a: 0.22, size: 0.35, grow: 1.7, life: 2.4, r: 0.1, j: 0.2 }); break;
      case 'magGen': { go(20, 0.4, { c: '#b79bff', size: 0.1, life: 1.3, r: 1.6, j: 0.6, swirl: 3 }); if (this.rate(k + 'w', 0.42, dt)) this.wave(b.dir, 30, 3.4, '#8a6bff', 0.7); break; }
      case 'atmoCore': go(20, 4.6, { c: '#c9fff4', add: 0, a: 0.26, size: 0.9, grow: 3, life: 4, r: 0.6, j: 0.35, soft: 0.2 }); go(14, 5.5, { c: '#5ff0d8', size: 0.12, life: 3, r: 0.7, j: 0.5, swirl: 1.4 }, v, k + 'e'); break;
      case 'terraTower': { go(24, 3.6, { c: '#8dff9c', size: 0.13, life: 3.8, r: 1, j: 0.6, swirl: 1.2 }); if (this.rate(k + 'w', 0.22, dt)) this.wave(b.dir, 26, 4, '#5fe08a', 0.4); break; }
      case 'climate': { go(8, 2, { c: '#a9e4ff', size: 0.12, life: 2.4, r: 1.6, j: 0.4 }); if (this.rate(k + 'w', 0.2, dt)) this.wave(b.dir, 22, 4, '#59c8ff', 1); break; }
      case 'fusion': go(16, 0.3, { c: '#ffe08a', size: 0.12, life: 0.8, r: 1.8, j: 0.8 }); break;
      case 'bioCenter': go(10, 1.2, { c: '#a8ff9a', size: 0.1, life: 2.6, r: 1.4, j: 0.3, swirl: 1.4 }); break;
      case 'planetCore': go(this.sim.s.core.on ? 60 : 16, this.sim.s.core.on ? 9 : 1.5, { c: '#7dffd9', size: 0.16, life: 2.4, r: 1.8, j: 0.6, swirl: 2 }); break;
      case 'brazier': go(14, 1.7, { c: '#ff9a3c', size: 0.12, life: 1.1, r: 0.25, j: 0.35, swirl: 1.2 }); smoke(3, '#6b5f59', 0.24); break;
      case 'heatTower': { go(8, 1.1, { c: '#ffb27a', size: 0.12, life: 2, r: 0.8, j: 0.3 }); const n = this.rate(k + 'v', 9 * lod, dt); for (let i = 0; i < n; i++) this.at(offsetBearing(b.dir, Math.random() * 6.28, (3 + Math.random() * 9) / R), 0.15, { c: '#eef7fb', add: 0, a: 0.22, n: 1, up: 0.8, j: 0.2, size: 0.6, grow: 2, life: 3 }); break; }
      case 'sunMirror': { go(10, 0.6, { c: '#ffe9a8', size: 0.12, life: 1.6, r: 1.6, j: 0.5 }); if (this.rate(k + 'w', 0.25, dt)) this.wave(b.dir, 34, 4, '#ffdf8a', 0.35); break; }
      case 'seismo': go(6, 2.2, { c: '#f1ece6', add: 0, a: 0.34, size: 0.35, grow: 2.4, life: 2.4, r: 0.15, j: 0.25 }); break;
      case 'fountain': go(16, 1.2, { c: '#d9f4ff', size: 0.07, life: 0.8, r: 0.5, j: 0.8, g: -6 }); break;
      case 'robotBay': go(5, 0.4, { c: '#6fffd8', size: 0.08, life: 0.9, r: 1.4, j: 0.4 }); break;
      case 'hive': { const day = U.uNight.value < 0.6 && b.status !== 'cond'; if (day) { go(9, 0.15, { c: '#ffcb3d', add: 0, a: 1, size: 0.075, life: 3.6, r: 1.3, j: 0.7, swirl: 2.6 }); go(3, 0.5, { c: '#5a3d16', add: 0, a: 1, size: 0.05, life: 3.2, r: 1.5, j: 0.9, swirl: 3.2 }, v, k + 'b'); } break; }
      case 'waterWheel': go(22, 1.4, { c: '#ffffff', add: 0, a: 0.7, size: 0.09, life: 0.7, r: 0.8, j: 1.1, g: -7 }); go(5, 0.4, { c: '#eaf8fb', add: 0, a: 0.3, size: 0.4, grow: 2, life: 1.8, r: 0.7, j: 0.4 }, v, k + 'f'); break;
      case 'hydro': go(16, 0.8, { c: '#eefaff', add: 0, a: 0.4, size: 0.35, grow: 2.2, life: 1.8, r: 0.5, j: 0.8 }); go(10, 1.6, { c: '#ffffff', add: 0, a: 0.7, size: 0.08, life: 0.7, r: 0.4, j: 1.2, g: -7 }, v, k + 'd'); break;
      case 'antenna': if (U.uNight.value > 0.5 && this.rate(k + 'w', 0.6, dt)) go(60, 0.5, { c: '#ffd57a', size: 0.09, life: 1.8, r: 0.2, j: 1.6 }); break;
      case 'lab': go(3, 0.8, { c: '#8ff5e4', size: 0.07, life: 1.6, r: 0.6, j: 0.2 }); break;
      default:
    }
  }
}
function surfTo(sim: Sim, d: V3, lift: number, out: THREE.Vector3) { out.copy(surf(sim.planet, d, lift)); }
