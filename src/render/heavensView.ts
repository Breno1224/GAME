import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { R } from '../sim/planet/planet';
import { clamp, moveAlong, smoothstep, tangentTo, type V3 } from '../core/math';
import { Rng, hash01 } from '../core/rng';
import { MOON, MOON_SITES, type MoonMod } from '../data/moon';
import { COMET } from '../data/sky';
import { HOME, hasMoonMod, moonAxes, moonDirAt, siteDir } from '../sim/systems/moon';
import { grown, slotDir } from '../sim/systems/mooncity';
import { CITY } from '../data/mooncity';
import { GROW } from '../data/people';
import { DOME_KITS, domeSite, kitCrate } from './models/village';
import { cometNow, heaven } from '../sim/systems/heavens';
import { padOf } from '../sim/systems/orbit';
import { GLSL_NOISE, patch, U } from './shared';
import { face } from './geo';
import { Kit } from './models/kit';
import { cometKit, moonKits, probeKit } from './models/heavens';
import type { ModelMat } from './models/material';
import type { Particles } from './fx/particles';
import { flagMesh } from './flag';
import type { Body } from './camera';

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), UP = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
const vec = (d: V3, r = 1) => new THREE.Vector3(d.x * r, d.y * r, d.z * r);
const plain = (v: THREE.Vector3): V3 => ({ x: v.x, y: v.y, z: v.z });
const n3 = (x: number, y: number, z: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, f = (t: number) => t * t * (3 - 2 * t), h = (a: number, b: number, c: number) => hash01((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), s), L = (a: number, b: number, t: number) => a + (b - a) * t; return L(L(L(h(i, j, k), h(i + 1, j, k), f(u)), L(h(i, j + 1, k), h(i + 1, j + 1, k), f(u)), f(v)), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), f(u)), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), f(u)), f(v)), f(w)); };

/** Lugar das peças da base em volta do pouso: ângulo e distância. */
const YARD: Record<MoonMod | 'camp' | 'lander', [number, number]> = { camp: [0.4, 0.4], moonhab: [0.4, 0.4], lander: [2.1, 6.2], moondrill: [3.6, 6.4], moongun: [5.1, 7.2], moongreen: [1.05, 6.2] };
const bearing = (d: V3, a: number, r: number): V3 => { const n = tangentTo(d, { x: 0, y: 1, z: 0.001 }), e = { x: d.y * n.z - d.z * n.y, y: d.z * n.x - d.x * n.z, z: d.x * n.y - d.y * n.x }, c = Math.cos(a), s = Math.sin(a); return moveAlong(d, { x: n.x * c + e.x * s, y: n.y * c + e.y * s, z: n.z * c + e.z * s }, r / MOON.R); };
interface Crater { d: V3; r: number; k: number; ray: boolean }

/** A lua: relevo próprio, base, veios, gente pulando e as naves entre os dois mundos. */
export class MoonView {
  readonly group = new THREE.Group(); private root = new THREE.Group(); private ball: THREE.Mesh; private base = new THREE.Group();
  readonly pos = new THREE.Vector3(); private ax: Body = { c: this.pos, x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1), r: MOON.R };
  private u = { uFade: { value: 1 }, uRot: { value: new THREE.Matrix3() } }; private craters: Crater[] = []; private things = new Map<string, THREE.Object3D>(); private men = new Map<string, { o: THREE.Group; d: V3; fwd: V3; t: number; sp: number }>();
  private geo = new Map<string, THREE.BufferGeometry>(); private ship: THREE.Mesh; private probe: THREE.Mesh; private pods: THREE.Mesh[] = []; private now = 0; fade = 0; private from: V3 | null = null; private wake = 0;
  constructor(private sim: Sim, private mat: ModelMat) {
    const g = new Rng(sim.def.gen.seed + 90); this.now = sim.s.time;
    for (let i = 0; i < 88; i++) { const y = g.range(-1, 1), a = g.range(0, 6.283), q = Math.sqrt(1 - y * y), r = i < 4 ? g.range(0.24, 0.36) : i < 22 ? g.range(0.1, 0.19) : g.range(0.035, 0.09); this.craters.push({ d: { x: q * Math.cos(a), y, z: q * Math.sin(a) }, r, k: g.range(0.7, 1), ray: g.chance(0.16) }); }
    this.craters.push({ d: siteDir(MOON_SITES[1]), r: 0.2, k: 1, ray: true }, { d: siteDir(MOON_SITES.find((s) => s.kind === 'ice')!), r: 0.16, k: 1.7, ray: false });
    const tint = new THREE.Color(sim.def.look.limbAlive).lerp(new THREE.Color('#d9d6cf'), 0.86), sph = new THREE.IcosahedronGeometry(1, 52), P = sph.attributes.position as THREE.BufferAttribute, col = new Float32Array(P.count * 3), c = new THREE.Color();
    // Cada ponto da malha se repete em até seis triângulos: calcula uma vez e copia.
    const first = new Map<number, number>(), twin = new Int32Array(P.count); for (let i = 0; i < P.count; i++) { const k = (Math.round(P.getX(i) * 9999) + 10000) * 4e8 + (Math.round(P.getY(i) * 9999) + 10000) * 20001 + Math.round(P.getZ(i) * 9999) + 10000, j = first.get(k); if (j === undefined) { first.set(k, i); twin[i] = i; } else twin[i] = j; }
    for (let i = 0; i < P.count; i++) { const j = twin[i]; if (j !== i) { P.setXYZ(i, P.getX(j), P.getY(j), P.getZ(j)); col.set([col[j * 3], col[j * 3 + 1], col[j * 3 + 2]], i * 3); continue; } A.fromBufferAttribute(P, i).normalize(); const d = plain(A), h = this.height(d), sea = smoothstep(0.5, 0.62, n3(d.x * 2.1 + 7, d.y * 2.1, d.z * 2.1, 3) * 0.7 + n3(d.x * 5, d.y * 5 + 3, d.z * 5, 4) * 0.3); let ray = 0; for (const q of this.craters) { if (!q.ray) continue; const w = Math.acos(clamp(d.x * q.d.x + d.y * q.d.y + d.z * q.d.z, -1, 1)) / q.r; if (w < 5) ray = Math.max(ray, (1 - w / 5) * smoothstep(0.52, 0.75, n3(Math.atan2(d.y - q.d.y, d.x - q.d.x) * 4 + 40, w * 0.25, q.r * 90, 8))); } c.copy(tint).multiplyScalar(0.86 - sea * 0.34 + ray * 0.35 + clamp(h * 0.08, -0.12, 0.12)); let pit = 0; for (const q of this.craters) { const w = Math.acos(clamp(d.x * q.d.x + d.y * q.d.y + d.z * q.d.z, -1, 1)) / q.r; if (w < 1.35) pit += w < 0.86 ? -0.13 * (1 - w * 0.5) : 0.16 * (1 - Math.abs(w - 1.04) / 0.31); } c.multiplyScalar(1 + clamp(pit, -0.3, 0.24)); col.set([c.r, c.g, c.b], i * 3); A.multiplyScalar(MOON.R + h); P.setXYZ(i, A.x, A.y, A.z); }
    // Normais contínuas a partir do relevo, para não aparecer facetado.
    const N = sph.attributes.normal as THREE.BufferAttribute, e = 0.012; for (let i = 0; i < P.count; i++) { const j = twin[i]; if (j !== i) { N.setXYZ(i, N.getX(j), N.getY(j), N.getZ(j)); continue; } A.fromBufferAttribute(P, i).normalize(); B.set(-A.y, A.x, 0.001).normalize(); C.crossVectors(A, B); const at = (v: THREE.Vector3) => { const q = A.clone().addScaledVector(v, e).normalize(); return q.multiplyScalar(MOON.R + this.height(plain(q))); }; const o = at(new THREE.Vector3()), n = at(B).sub(o).cross(at(C).sub(o)).normalize(); if (n.dot(A) < 0) n.negate(); N.setXYZ(i, n.x, n.y, n.z); }
    sph.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, fog: false });
    patch(m, { uniforms: this.u, vPars: 'varying vec3 vLp;', vMain: 'vLp = position;', fPars: `varying vec3 vLp; uniform float uFade; uniform mat3 uRot; ${GLSL_NOISE}`,
      fColor: `{ vec3 w = triW(normalize(vLp)); vec4 a = triA(vLp / 9.0, w), b = triA(vLp / 2.7, w); diffuseColor.rgb *= 0.74 + 0.34 * a.b + 0.2 * b.r; float dust = smoothstep(0.62, 0.74, b.g); diffuseColor.rgb *= 1.0 - dust * 0.14; }`,
      fNormal: `{ vec3 w = triW(normalize(vLp)); vec3 bm = triBump(vLp / 4.2, w, 1.0) * 0.55 + triBump(vLp / 1.3, w, 1.0) * 0.35; normal = normalize(normal + mat3(viewMatrix) * (uRot * bm)); }`,
      fEnd: '{ float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (h >= uFade) discard; }', key: 'moon' });
    this.ball = new THREE.Mesh(sph, m); this.ball.receiveShadow = this.ball.castShadow = true; this.root.add(this.ball, this.base); this.group.add(this.root);
    for (const s of MOON_SITES) { const o = this.mesh(s.kind, () => moonKits[s.kind]()); this.put(o, siteDir(s), hash01(s.lat + 90, 4) * 6.28, s.kind === 'ore' ? 1.25 : 1.1); this.base.add(o); this.things.set('site:' + s.id, o); }
    this.glass = new THREE.MeshStandardMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.17, roughness: 0.04, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false });
    this.ship = this.mesh('lander', moonKits.lander); this.probe = this.mesh('probe', probeKit); this.ship.visible = this.probe.visible = false; this.group.add(this.ship, this.probe);
    sim.bus.on('moon', (e) => { if (e.what === 'dig' && e.id) { const q = this.men.get(e.id); if (q) this.spark = q; } });
  }
  private spark: { o: THREE.Group } | null = null; private glass: THREE.MeshStandardMaterial; private domesNow: { o: THREE.Group; key: string; body: THREE.Object3D; site?: THREE.Object3D }[] = []; private crates: THREE.Mesh[] = []; private blink = 0;
  private g(key: string, make: () => Kit) { let g = this.geo.get(key); if (!g) this.geo.set(key, (g = make().geo())); return g; }
  private mesh(key: string, make: () => Kit) { const m = new THREE.Mesh(this.g(key, make), this.mat); m.castShadow = m.receiveShadow = true; return m; }
  /** Relevo em unidades acima do raio. O terreno da base é plano. */
  height(d: V3): number {
    let h = (n3(d.x * 3.2, d.y * 3.2, d.z * 3.2, 1) - 0.5) * 1.5 + (n3(d.x * 9, d.y * 9, d.z * 9, 2) - 0.5) * 0.5;
    for (const q of this.craters) { const cs = d.x * q.d.x + d.y * q.d.y + d.z * q.d.z; if (cs < 0.86) continue; const w = Math.acos(Math.min(1, cs)) / q.r; if (w > 1.8) continue; const dp = q.r * MOON.R * 0.3 * q.k; h += w < 1 ? -dp * (1 - w * w * 1.3) : dp * 0.3 * Math.exp(-(w - 1) * 5); }
    const f = Math.acos(clamp(d.x * HOME.x + d.y * HOME.y + d.z * HOME.z, -1, 1)) * MOON.R, k = smoothstep(15.6, 20.5, f); return h * k + 0.1 * (1 - k);
  }
  /** Coloca um objeto no chão da lua, no referencial dela. */
  private put(o: THREE.Object3D, d: V3, rot: number, s = 1, lift = 0) { UP.set(d.x, d.y, d.z); o.position.copy(UP).multiplyScalar(MOON.R + this.height(d) + lift - 0.04); o.quaternion.setFromUnitVectors(Y, UP).multiply(Q.setFromAxisAngle(Y, rot)); o.scale.setScalar(s); }
  /** Referencial da lua para a câmera. */
  body = (): Body => this.ax;
  /** Do referencial da lua para o mundo. */
  world(d: V3, lift = 0): THREE.Vector3 { return new THREE.Vector3().copy(this.pos).addScaledVector(A.set(0, 0, 0).addScaledVector(this.ax.x, d.x).addScaledVector(this.ax.y, d.y).addScaledVector(this.ax.z, d.z), MOON.R + this.height(d) + lift); }

  update(dt: number, cam: THREE.Vector3, look: THREE.Vector3, bodyK: number, pt: Particles) {
    const sim = this.sim, s = sim.s, M = s.moon; this.now += dt; const gap = sim.clock - this.now; this.now = Math.abs(gap) > 2 ? sim.clock : this.now + gap * Math.min(1, dt * 8 + 0.02);
    const d = moonDirAt(sim, this.now), a = moonAxes(d); this.pos.set(d.x, d.y, d.z).multiplyScalar(MOON.D); this.ax.x.set(a.x.x, a.x.y, a.x.z); this.ax.y.set(a.y.x, a.y.y, a.y.z); this.ax.z.set(a.z.x, a.z.y, a.z.z); this.root.position.copy(this.pos); const m4 = new THREE.Matrix4().makeBasis(this.ax.x, this.ax.y, this.ax.z); this.root.quaternion.setFromRotationMatrix(m4); this.u.uRot.value.setFromMatrix4(m4);
    // Some quando fica entre a câmera e a vila, para não tapar a vista.
    const L = A.copy(this.pos).sub(cam), far = L.length(), t = L.dot(look), off = Math.sqrt(Math.max(0, far * far - t * t)), front = t > 0 && t < cam.length() ? 1 - smoothstep(cam.length() * 0.16, cam.length() * 0.24 + 20, off) : 0, high = smoothstep(1010, 1120, cam.length());
    const want = Math.max(bodyK, clamp(smoothstep(70, 130, far) * (1 - front * (1 - high)))); this.fade += (want - this.fade) * Math.min(1, dt * 5 + (bodyK > 0.4 ? 0.3 : 0)); this.u.uFade.value = this.fade; this.root.visible = this.fade > 0.02; this.base.visible = this.fade > 0.6 && (far < 260 || bodyK > 0);
    if (this.base.visible) { this.colony(dt, pt); this.city(dt, pt); } this.beacon(dt, far, pt); this.fly(dt, pt);
  }
  /** Cúpulas da cidade: obra, vidro e o que vive dentro de cada uma. */
  private city(dt: number, pt: Particles) {
    const Cy = this.sim.s.moon.city; Cy.slots.forEach((s, i) => {
      const v = this.domesNow[i], key = s ? `${s.k}${s.p >= 1 ? 'on' : 'site'}` : ''; if ((v?.key ?? '') !== key) {
        if (v) { this.base.remove(v.o); delete this.domesNow[i]; } if (s) {
          const o = new THREE.Group(), body = new THREE.Group(), d = slotDir(i), t = tangentTo(d, HOME); body.add(this.mesh('dome:' + s.k, DOME_KITS[s.k])); if (s.k !== 'lbeacon') { const g = new THREE.Mesh((this.geo.get('bubble') ?? this.geo.set('bubble', new THREE.SphereGeometry(1.72, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2)).get('bubble'))!, this.glass); g.position.y = 0.26; g.renderOrder = 4; body.add(g, this.mesh('ribs', () => { const k = new Kit(); for (let j = 0; j < 3; j++) k.torus(1.73, 0.032, { y: 0.26, rx: 0, ry: (j * Math.PI) / 3, seg: 40, c: '#eef0ea', metal: 0.3 }); return k.cyl(0.22, 0.3, 0.08, 12, { y: 1.95, c: '#eef0ea' }); })); }
          o.add(body); let site: THREE.Object3D | undefined; if (s.p < 1) { site = this.mesh('dome:site', domeSite); o.add(site); } UP.set(d.x, d.y, d.z); o.position.copy(UP).multiplyScalar(MOON.R + this.height(d) - 0.04); face(o, UP, B.set(t.x, t.y, t.z)); o.scale.setScalar(1.12); this.base.add(o); this.domesNow[i] = { o, key, body, site };
        }
      }
      const w = this.domesNow[i]; if (!w || !s) return; if (s.p < 1) { const k = clamp((s.p - 0.35) / 0.65); w.body.visible = k > 0; w.body.scale.set(1, Math.max(0.05, k), 1); }
      else if (s.k === 'lgarden' && Math.random() < dt * 3) pt.emit({ p: this.world(moveAlong(slotDir(i), tangentTo(slotDir(i), HOME), ((Math.random() - 0.5) * 1.6) / MOON.R), 0.7 + Math.random() * 0.8), c: Math.random() < 0.5 ? '#ffd45e' : '#ff9cc2', add: 0, a: 0.95, n: 1, j: 0.1, size: 0.055, life: 2.6, swirl: 1.6 }); else if (s.k === 'lforge' && Math.random() < dt * 6) pt.emit({ p: this.world(slotDir(i), 1), c: '#ffb35c', n: 1, r: 0.2, j: 0.4, size: 0.06, life: 0.9 });
    });
    for (let i = 0; i < Math.max(Cy.kits, this.crates.length); i++) { let m = this.crates[i]; if (!m) { m = this.mesh('crate', kitCrate); this.put(m, bearing(HOME, 2.75 + i * 0.17, 6.6 + (i % 2) * 0.5), i * 0.7, 1); this.base.add(m); this.crates[i] = m; } m.visible = i < Cy.kits; }
  }
  /** O farol pisca duas vezes por volta e dá para ver da vila, à noite. */
  private beacon(dt: number, far: number, pt: Particles) {
    const i = this.sim.s.moon.city.slots.findIndex((s) => s?.k === 'lbeacon' && s.p >= 1); if (i < 0) return; const was = this.blink; this.blink = (was + dt) % 7; for (const t of [0.5, 1.4]) if (was < t && this.blink >= t) { const p = this.world(slotDir(i), 4.6); pt.emit({ p, c: '#fff2b0', n: 2, a: 1, size: far > 200 ? 9 : 3.2, life: 0.9, grow: 0.6 }); pt.emit({ p, c: '#ffffff', n: 1, a: 1, size: far > 200 ? 3.5 : 1.2, life: 0.7 }); }
  }
  private colony(dt: number, pt: Particles) {
    const M = this.sim.s.moon, want = new Map<string, () => Kit>(), add = (k: MoonMod | 'camp' | 'lander') => want.set(k, moonKits[k]); if (M.landed) { add(hasMoonMod(this.sim, 'moonhab') ? 'moonhab' : 'camp'); if (M.crew.length) add('lander'); } for (const m of M.mods) add(m);
    for (const [k, make] of want) if (!this.things.has(k)) { const o = new THREE.Group(), m = this.mesh(k, make); o.add(m); const [q, r] = YARD[k as MoonMod]; this.put(o, bearing(HOME, q, r), k === 'moongun' ? 0.4 : q + 2.6, k === 'lander' ? 1 : 1.05); if (k === 'camp' || k === 'moonhab') { const f = flagMesh(1.5); f.position.set(-2.9, 2.6, -1.2); const pole = new THREE.Mesh(this.g('pole', () => new Kit().cyl(0.03, 0.04, 2.9, 6, { c: '#c8cdd0', metal: 0.6 })), this.mat); pole.position.set(-2.95, 0, -1.2); o.add(f, pole); } this.base.add(o); this.things.set(k, o); }
    for (const [k, o] of this.things) if (!k.startsWith('site:') && !want.has(k)) { this.base.remove(o); this.things.delete(k); }
    for (const s of MOON_SITES) if (s.kind === 'ore') { const o = this.things.get('site:' + s.id)!, k = (M.left[s.id] ?? 0) / s.n!; o.scale.setScalar(k > 0 ? 0.6 + 0.65 * k : 0.3); }
    const live = new Set<string>(); for (const m of M.men) {
      live.add(m.id); let v = this.men.get(m.id); if (!v) { const o = new THREE.Group(); o.add(this.mesh('man', moonKits.man)); o.scale.setScalar(1.05); this.base.add(o); v = { o, d: { ...m.d }, fwd: { ...m.fwd }, t: hash01(m.id.length, 7) * 5, sp: 0 }; this.men.set(m.id, v); }
      const gap = Math.acos(clamp(v.d.x * m.d.x + v.d.y * m.d.y + v.d.z * m.d.z, -1, 1)); if (gap > 0.2) v.d = { ...m.d }; else if (gap > 1e-5) { const k = 1 - Math.exp(-dt * 8), x = v.d.x + (m.d.x - v.d.x) * k, y = v.d.y + (m.d.y - v.d.y) * k, z = v.d.z + (m.d.z - v.d.z) * k, q = Math.hypot(x, y, z); v.d = { x: x / q, y: y / q, z: z / q }; }
      const move = m.ph === 'go' || m.ph === 'back' || !!m.walk, who = M.crew.find((c) => c.id === m.id), kid = !!who && !grown(who), busy = m.ph === 'work' || (m.act === 'build' && !m.walk); v.o.scale.setScalar(kid ? 0.62 + 0.36 * Math.min(1, who!.grow / GROW) : 1.05); v.sp += ((move ? 1 : 0) - v.sp) * Math.min(1, dt * 4); v.t += dt * (1 + v.sp * 0.4); const k = Math.min(1, dt * 6); v.fwd = { x: v.fwd.x + (m.fwd.x - v.fwd.x) * k, y: v.fwd.y + (m.fwd.y - v.fwd.y) * k, z: v.fwd.z + (m.fwd.z - v.fwd.z) * k };
      // Pulos longos e lentos: um sexto do peso.
      const hop = Math.abs(Math.sin(v.t * (kid ? 2 : 1.5))) * (m.walk ? 0.75 : 1.15) * v.sp + (kid && v.sp < 0.2 ? Math.max(0, Math.sin(v.t * 1.4)) * 0.5 : 0), work = busy ? Math.sin(v.t * 5) * 0.16 : 0; UP.set(v.d.x, v.d.y, v.d.z); v.o.position.copy(UP).multiplyScalar(MOON.R + this.height(v.d) + hop); face(v.o, UP, B.set(v.fwd.x, v.fwd.y, v.fwd.z)); v.o.rotateX(0.1 * v.sp + 0.22 * +busy + work); if (busy && m.act && Math.random() < dt * 5) pt.emit({ p: this.world(moveAlong(v.d, m.fwd, 0.9 / MOON.R), 0.9), c: '#ffd57a', n: 3, r: 0.1, j: 1, size: 0.06, life: 0.6 });
      if (v.sp > 0.6 && hop < 0.16 && Math.random() < dt * 16) pt.emit({ p: this.world(v.d, 0.1), c: '#b9b5ad', add: 0, a: 0.4, n: 3, r: 0.2, j: 0.5, size: 0.2, grow: 1.6, life: 1.5 });
    }
    for (const [id, v] of this.men) if (!live.has(id)) { this.base.remove(v.o); this.men.delete(id); }
    if (this.spark) { const v = this.spark; this.spark = null; v.o.getWorldPosition(A); pt.emit({ p: A, c: '#bfe0ff', n: 12, r: 0.5, j: 1.6, size: 0.1, life: 1.4 }); }
    if (hasMoonMod(this.sim, 'moondrill') && Math.random() < dt * 9) pt.emit({ p: this.world(bearing(HOME, ...YARD.moondrill), 0.5), c: '#c9c5bc', add: 0, a: 0.4, n: 1, r: 0.6, j: 0.6, size: 0.24, grow: 1.6, life: 1.6 });
  }
  /** Nave da lua, sonda do cometa e cápsulas que voltam. */
  private fly(dt: number, pt: Particles) {
    const s = this.sim.s, S = s.moon.ship, P = s.comet.probe, pad = padOf(this.sim)?.dir ?? this.sim.planet.base, high = this.now - s.time; this.wake += dt; const puff = this.wake > 0.05; if (puff) this.wake = 0;
    this.ship.visible = !!S; if (S) { this.from ??= { ...pad }; const u = clamp((S.t + high) / MOON.trip), e = u * u * (3 - 2 * u); this.arc(vec(this.from, R + 62), this.world(HOME, 0), e, this.ship, u > 0.62); this.ship.scale.setScalar(2.2 - 1.2 * smoothstep(0.75, 1, u)); if (puff) pt.emit({ p: this.ship.position, c: '#9fe4ff', n: 1, r: 0.3, j: 0.4, size: 0.9 * this.ship.scale.x * 0.5, grow: 0.8, life: 1.5 }); } else this.from = null;
    const co = P && cometNow(this.sim); this.probe.visible = !!P; if (P) { const k = clamp((P.t + high) / COMET.trip), to = co ? vec(co.d, R * 0 + co.dist) : vec(pad, 500), e = k < 0.5 ? smoothstep(0, 1, k * 2) : 1 - smoothstep(0, 1, (k - 0.5) * 2); this.arc(vec(pad, R + 62), to, e * 0.985, this.probe, false); this.probe.scale.setScalar(2.4); if (puff) pt.emit({ p: this.probe.position, c: '#ffd9f2', n: 1, r: 0.3, j: 0.4, size: 0.8, grow: 0.8, life: 1.6 }); }
    let i = 0; for (const q of s.orbit.pods) { if (q.eta <= 7) continue; const o = (this.pods[i] ??= (() => { const m = this.mesh('lander', moonKits.lander); this.group.add(m); return m; })()); i++; o.visible = true; const u = 1 - clamp((q.eta - 7) / 7); this.arc(this.world(HOME, 2), vec(q.dir, R + 85), u * u * (3 - 2 * u), o, true); o.scale.setScalar(1.6); if (puff) pt.emit({ p: o.position, c: '#ffcf9f', n: 1, r: 0.3, j: 0.4, size: 0.7, grow: 0.8, life: 1.4 }); } for (; i < this.pods.length; i++) this.pods[i].visible = false;
  }
  /** Caminho curvo entre dois pontos do espaço, sem atravessar o planeta. */
  private arc(a: THREE.Vector3, b: THREE.Vector3, e: number, o: THREE.Object3D, back: boolean) {
    const at = (k: number, out: THREE.Vector3) => { const la = a.length(), lb = b.length(), w = a.angleTo(b), n = A.copy(a).normalize(), ax = B.crossVectors(a, b); if (ax.lengthSq() < 1e-6) ax.set(0, 1, 0); n.applyAxisAngle(ax.normalize(), w * smoothstep(0, 1, k)); return out.copy(n).multiplyScalar(la + (lb - la) * k); };
    const p = at(e, new THREE.Vector3()), q = at(Math.min(1, e + 0.01), new THREE.Vector3()).sub(p); if (q.lengthSq() < 1e-6) q.copy(p); q.normalize(); if (back) q.negate(); o.position.copy(p); o.quaternion.setFromUnitVectors(Y, q);
  }
  /** Onde está a nave ou a sonda, para a câmera. */
  at(k: 'ship' | 'probe'): { d: V3; alt: number } | null { const o = k === 'ship' ? this.ship : this.probe; if (!o.visible) return null; const l = o.position.length(); return l < 1 ? null : { d: { x: o.position.x / l, y: o.position.y / l, z: o.position.z / l }, alt: l - R }; }
  /** Pessoas e lugares que podem ser tocados na lua. */
  *targets(): Generator<{ what: string; p: THREE.Vector3; r: number }> {
    const M = this.sim.s.moon; for (const m of M.men) { const v = this.men.get(m.id); if (v) yield { what: 'man:' + m.id, p: v.o.getWorldPosition(new THREE.Vector3()), r: 1.4 }; } for (const s of MOON_SITES) yield { what: 'site:' + s.id, p: this.world(siteDir(s), 0.8), r: 2.6 }; if (M.landed) { yield { what: 'home', p: this.world(HOME, 1), r: 4.5 }; if (this.sim.tech('mooncity')) for (let i = 0; i < CITY.slots; i++) yield { what: 'slot:' + i, p: this.world(slotDir(i), 1), r: 2.2 }; }
  }
  dispose() { for (const g of this.geo.values()) g.dispose(); this.ball.geometry.dispose(); }
}

/** Cometa: núcleo, halo discreto e rastro azul que aponta para longe do sol. */
export class CometView {
  readonly group = new THREE.Group(); readonly pos = new THREE.Vector3(); shown = false; private core: THREE.Mesh; private tails: THREE.Mesh[] = []; private coma: THREE.Mesh; private k = { value: 0 }; private now = 0;
  constructor(private sim: Sim, mat: ModelMat) {
    this.now = sim.s.time; this.core = new THREE.Mesh(cometKit().geo(), mat); this.core.scale.setScalar(3.4);
    const g = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = [], N = 24; for (let i = 0; i <= N; i++) { pos.push(i / N, -1, 0, i / N, 1, 0); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    // Rastro azul com mistura comum: some perto da câmera e quase some na frente do planeta, para nunca tapar a vista.
    const vs = 'varying vec2 q; varying vec3 w; uniform vec3 uP, uT, uB; uniform vec2 uW; void main() { q = position.xy; vec3 p = uP + uT * q.x + uB * q.x * q.x; vec3 ax = normalize(uT + uB * 2.0 * q.x), sd = normalize(cross(ax, cameraPosition - p) + vec3(1e-5)); p += sd * q.y * mix(uW.x, uW.y, pow(max(q.x, 0.0), 0.7)); w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }';
    const clear = `float clearView(vec3 w) { vec3 d = w - cameraPosition; float l = length(d); d /= max(l, 0.001); float t = -dot(cameraPosition, d), b = length(cameraPosition + d * t); return smoothstep(50.0, 210.0, l) * (t > 0.0 ? mix(0.3, 1.0, smoothstep(${(R - 6).toFixed(1)}, ${(R + 24).toFixed(1)}, b)) : 1.0); }`;
    for (const [c, k, wd, l] of [['#2f7fe8', 0.62, [2.2, 9], 1], ['#2a62c4', 0.34, [3.2, 24], 0.86]] as [string, number, [number, number], number][]) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uP: { value: new THREE.Vector3() }, uT: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2(...wd) }, uC: { value: new THREE.Color(c) }, uA: { value: k }, uK: this.k, uTime: U.uTime, uNoiseA: U.uNoiseA }, vertexShader: vs, fragmentShader: `varying vec2 q; varying vec3 w; uniform vec3 uC; uniform float uK, uTime, uA; uniform sampler2D uNoiseA; ${clear} void main() { float x = clamp(q.x, 0.0, 1.0), e = max(1.0 - abs(q.y), 0.0), s = texture2D(uNoiseA, vec2(q.y * 0.55 + 0.3, x * 0.35 - uTime * 0.02)).r, f = texture2D(uNoiseA, vec2(q.y * 1.6, x * 0.2 - uTime * 0.05)).g; float a = e * sqrt(e) * (1.0 - x) * sqrt(max(1.0 - x, 0.0)) * (0.55 + 1.1 * s * f) * smoothstep(0.0, 0.03, x); gl_FragColor = vec4(uC, clamp(a * uK * uA, 0.0, 0.75) * clearView(w)); }` })); m.frustumCulled = false; m.renderOrder = 5; m.userData.l = l; this.tails.push(m); }
    this.coma = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: this.k }, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 q; uniform float uK; void main() { float r = length(q); if (r > 1.0) discard; float e = max(1.0 - r, 0.0), a = e * e * e; gl_FragColor = vec4(mix(vec3(0.10, 0.32, 0.78), vec3(0.30, 0.60, 0.92), e * e), clamp(a * uK * 1.1, 0.0, 0.8)); }' })); this.coma.scale.setScalar(17); this.coma.renderOrder = 5;
    this.group.add(this.core, ...this.tails, this.coma); this.group.visible = false;
  }
  update(dt: number, cam: THREE.Camera) {
    this.now += dt; const gap = this.sim.clock - this.now; this.now = Math.abs(gap) > 2 ? this.sim.clock : this.now + gap * 0.05; const c = cometNow(this.sim, this.now); this.shown = this.group.visible = !!c; if (!c) return;
    this.pos.set(c.d.x, c.d.y, c.d.z).multiplyScalar(c.dist); this.k.value = smoothstep(0, 0.05, c.u) * smoothstep(1, 0.95, c.u); this.core.position.copy(this.pos); this.core.rotation.set(this.now * 0.11, this.now * 0.17, 0); this.coma.position.copy(this.pos); this.coma.quaternion.copy(cam.quaternion);
    const away = A.copy(U.uSun.value).multiplyScalar(-1).addScaledVector(B.copy(this.pos).normalize(), 0.9).normalize(), L = 150 + 130 * smoothstep(900, 340, c.dist), n = cometNow(this.sim, this.now + 4), mv = n ? C.set(n.d.x * n.dist, n.d.y * n.dist, n.d.z * n.dist).sub(this.pos).normalize() : C.set(0, 0, 0);
    this.tails.forEach((m, i) => { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uP.value.copy(this.pos); u.uT.value.copy(away).multiplyScalar(L * m.userData.l); u.uB.value.copy(mv).multiplyScalar(i ? -70 : -8); });
  }
  where = (): { d: V3; alt: number } | null => { const c = cometNow(this.sim, this.now); return c ? { d: c.d, alt: c.dist - R } : null; };
}

/** Estrelas que têm nome e as figuras já desenhadas pela colônia, no mesmo céu do Observatório. */
export class StarsView {
  readonly group = new THREE.Group(); private k = { value: 0 }; private line: THREE.LineSegments; private key = ''; private pr = { value: 1 };
  constructor(private sim: Sim) {
    const H = heaven(sim), g = new THREE.BufferGeometry(), C = ['#dfe9ff', '#fff2d8', '#ffe0c0', '#cfe0ff', '#fff8ef', '#9ff0ff'].map((c) => new THREE.Color(c)); g.setAttribute('position', new THREE.Float32BufferAttribute(H.stars.flatMap((s) => [s.d.x, s.d.y, s.d.z]), 3)); g.setAttribute('c', new THREE.Float32BufferAttribute(H.stars.flatMap((s) => C[s.c].toArray()), 3)); g.setAttribute('m', new THREE.Float32BufferAttribute(H.stars.map((s) => s.m), 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: this.k, uTime: U.uTime, uPr: this.pr }, vertexShader: 'attribute vec3 c; attribute float m; varying vec3 vC; varying float vA; uniform float uTime, uPr; void main() { vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); vC = c; vA = 0.35 + m * 0.85 * (0.86 + 0.14 * sin(uTime * 1.7 + position.x * 90.0)); gl_PointSize = (2.6 + m * 6.5) * uPr; }', fragmentShader: 'varying vec3 vC; varying float vA; uniform float uK; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(vC * (pow(max(1.0 - r, 0.0), 2.4) * 1.1 + smoothstep(0.32, 0.0, r)) * vA * uK, 1.0); }' }));
    this.line = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: this.k }, vertexShader: 'attribute vec3 c; varying vec3 vC; void main() { vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); vC = c; }', fragmentShader: 'varying vec3 vC; uniform float uK; void main() { gl_FragColor = vec4(vC * uK * 0.42, 1.0); }' }));
    pts.frustumCulled = this.line.frustumCulled = false; pts.renderOrder = -9; this.line.renderOrder = -9; this.group.add(pts, this.line); this.build();
  }
  /** Traços encurtados nas pontas, para a estrela respirar. */
  private build() {
    const S = this.sim.s.sky, H = heaven(this.sim), p: number[] = [], c: number[] = [], add = (a: number, b: number, col: string) => { A.set(H.stars[a].d.x, H.stars[a].d.y, H.stars[a].d.z); B.set(H.stars[b].d.x, H.stars[b].d.y, H.stars[b].d.z); C.copy(A).lerp(B, 0.1); A.lerp(B, 0.9); p.push(C.x, C.y, C.z, A.x, A.y, A.z); const q = new THREE.Color(col).toArray(); c.push(...q, ...q); };
    for (const f of H.figs) if (S.found.includes(f.def.id)) for (const [a, b] of f.def.lines) add(f.s[a], f.s[b], '#8fd0ff'); for (const o of S.own) for (const [a, b] of o.lines) if (H.stars[a] && H.stars[b]) add(a, b, '#ffcf8a');
    const g = this.line.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('c', new THREE.Float32BufferAttribute(c, 3)); this.line.visible = p.length > 0;
  }
  update(k: number, pr: number) { this.k.value = k; this.pr.value = pr; this.group.visible = k > 0.01; const S = this.sim.s.sky, key = S.found.join() + '|' + S.own.map((o) => o.id).join(); if (key !== this.key) { this.key = key; this.build(); } }
}
