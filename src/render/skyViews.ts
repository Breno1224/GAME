import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Balloon, CableLine } from '../sim/state';
import { R } from '../sim/planet/planet';
import { fallSide, type Fall } from '../sim/planet/falls';
import { fallFlow, fallFrozen, fallSeen } from '../sim/systems/falls';
import { cabAt, cableH, shapeKey, shapeOf, type CableShape } from '../sim/systems/cable';
import { CABLE } from '../data/cable';
import { slerp, type V3 } from '../core/math';
import { hash01 } from '../core/rng';
import { face, surf } from './geo';
import { GLSL_NOISE, patch, U } from './shared';
import { BALLOON_TEX, FLAG_TEX, flagColors, flagMesh } from './flag';
import { basketKit, cabinKit, ENVELOPE, towerKit } from './models/skyworks';
import { Kit } from './models/kit';
import type { ModelMat } from './models/material';
import type { Particles } from './fx/particles';
import { DEFAULT_FLAG } from '../data/flag';

const up = new THREE.Vector3(), F = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const MIST = new THREE.Color(), FOAM = new THREE.Color();
const vec = (d: V3) => new THREE.Vector3(d.x, d.y, d.z);

// ---------------------------------------------------------------- cachoeiras
interface FV { f: Fall; group: THREE.Group; sheet: THREE.Mesh; u: { uK: { value: number }; uIce: { value: number } }; bow: THREE.Mesh; foot: THREE.Vector3; lip: THREE.Vector3; side: THREE.Vector3; flow: THREE.Vector3; t: number; pipes: Map<number, THREE.Mesh> }
/** Lâmina que despenca, poço de espuma, névoa e arco-íris. */
export class FallsView {
  readonly group = new THREE.Group(); private list: FV[] = [];
  constructor(private sim: Sim, private mat: ModelMat, amb: { value: THREE.Color }) {
    const bowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uSun: U.uSun, uNight: U.uNight, uK: { value: 0 } },
      vertexShader: 'varying vec2 q; varying vec3 vN; void main() { q = position.xy; vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 q; varying vec3 vN; uniform float uNight, uK; vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); } void main() { float r = length(q); float t = (r - 0.8) / 0.2; if (t < 0.0 || t > 1.0) discard; float a = sin(t * 3.14159); a *= a * smoothstep(-0.05, 0.4, q.y); gl_FragColor = vec4(hue(0.78 * (1.0 - t)) * a * 0.42 * uK * (1.0 - uNight), 1.0); }' });
    for (const f of sim.planet.falls) {
      const g = new THREE.Group(), side = vec(fallSide(f)), flow = vec(f.flow), lip = vec(f.lip), pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], NU = 16, NV = 26, reach = 0.7 + Math.sqrt(f.drop) * 0.34;
      // Perfil: anda um pouco na horizontal, dobra na beirada e cai em parábola.
      const prof = (v: number): [number, number] => { if (v < 0.16) return [-1.5 + (v / 0.16) * 1.3, f.top + 0.03]; const k = (v - 0.16) / 0.84; return [-0.2 + reach * Math.sqrt(k) * 0.72 + k * 0.45, f.top + 0.03 - (f.drop + 0.35) * k ** 1.35]; };
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const v = j / NV, x = i / NU - 0.5, [s, lv] = prof(v), [s2, lv2] = prof(Math.min(1, v + 0.02)), rag = Math.sin(i * 1.9 + f.i) * 0.16 + Math.sin(i * 0.83) * 0.2, w = f.width * (0.94 + v * 0.14), st = s + (v > 0.16 ? rag * (0.3 + v * 0.7) : 0) + (Math.abs(x) * 2) ** 3 * -0.5;
        A.copy(lip).multiplyScalar(R).addScaledVector(flow, st).addScaledVector(side, x * w).normalize().multiplyScalar(R + lv - (Math.abs(x) * 2) ** 4 * 0.12); pos.push(A.x, A.y, A.z); uv.push(i / NU, v * (f.drop + 2)); B.copy(flow).multiplyScalar(lv - lv2).addScaledVector(lip, s2 - s).normalize(); nor.push(B.x, B.y, B.z); if (i < NU && j < NV) { const a = j * (NU + 1) + i; idx.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
      const u = { uK: { value: 0 }, uIce: { value: 0 } };
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uAmb: amb, ...u, uLen: { value: f.drop + 2 } } as never,
        vertexShader: 'varying vec2 vUv; varying vec3 vW, vN; void main() { vUv = uv; vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: `${GLSL_NOISE} varying vec2 vUv; varying vec3 vW, vN; uniform float uTime, uK, uIce, uLen, uWaterQ, uNight; uniform vec3 uWaterAlive, uWaterDead, uSun, uSunColor, uAmb;
void main() { float x = vUv.x * 5.0, v = vUv.y, fall = smoothstep(uLen * 0.16, uLen * 0.42, v), T = uTime * (1.0 - uIce);
  float n1 = texture2D(uNoiseA, vec2(x * 0.42, v * 0.055 - T * 0.34)).r, n2 = texture2D(uNoiseA, vec2(x * 1.15 + 0.3, v * 0.1 - T * 0.62)).g, n3 = texture2D(uNoiseA, vec2(x * 0.2, v * 0.03 - T * 0.2)).b;
  float str = n1 * 0.5 + n2 * 0.34 + n3 * 0.3, e = abs(vUv.x - 0.5) * 2.0; float thin = 1.0 - uK;
  float body = smoothstep(0.2 + thin * 0.5, 0.46 + thin * 0.42, str + (1.0 - e) * 0.34 - e * e * 0.1); float edge = 1.0 - smoothstep(0.72, 1.0, e + (n2 - 0.5) * 0.35);
  vec3 wat = mix(uWaterDead * 1.3, uWaterAlive * 1.5 + vec3(0.02, 0.14, 0.13), smoothstep(0.1, 0.6, uWaterQ)); vec3 foam = mix(vec3(0.72, 0.64, 0.5), vec3(0.95, 1.0, 1.0), smoothstep(0.05, 0.45, uWaterQ));
  float w = clamp(fall * (0.35 + 0.75 * smoothstep(0.42, 0.72, str)) + smoothstep(uLen * 0.8, uLen, v) * 0.6 + smoothstep(0.06, 0.0, abs(v - uLen * 0.17)) * 0.25, 0.0, 1.0); vec3 c = mix(wat, foam, w);
  vec3 up = normalize(vW); float nl = max(dot(normalize(vN + up * 0.6), uSun), 0.0), day = smoothstep(-0.12, 0.3, dot(up, uSun)); c = mix(c, mix(vec3(0.55, 0.78, 0.92), vec3(0.93, 0.98, 1.0), smoothstep(0.4, 0.75, str)), uIce);
  c *= uAmb * 1.15 + uSunColor * (0.16 + nl * 0.42) * day; c += uSunColor * pow(max(n2 - 0.35, 0.0) * 1.5, 4.0) * 0.5 * day * (1.0 - uIce);
  float a = mix(body, 0.92, uIce * 0.8) * edge * mix(0.62, 0.95, w) * smoothstep(0.0, 0.1, v) * smoothstep(0.0, 0.2, max(uK, uIce)); gl_FragColor = vec4(c, a); }` });
      const sheet = new THREE.Mesh(geo, m); sheet.renderOrder = 3; g.add(sheet); const foot = vec(f.pool).multiplyScalar(R).addScaledVector(flow, -1.1).normalize().multiplyScalar(R + f.low + 0.05), lp = lip.clone().multiplyScalar(R + f.top);
      const bow = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.1).translate(0, 0.5, 0), bowMat.clone()); bow.position.copy(vec(f.pool)).multiplyScalar(R + f.low - 0.6).addScaledVector(flow, 0.6); up.copy(bow.position).normalize(); face(bow, up, flow); bow.scale.setScalar(2.6 + f.drop * 0.62); bow.renderOrder = 6; g.add(bow);
      g.visible = false; this.group.add(g); this.list.push({ f, group: g, sheet, u, bow, foot, lip: lp, side, flow, t: 0, pipes: new Map() });
    }
  }
  /** Tubo que leva parte da queda até a usina. */
  private pipes(v: FV) {
    const sim = this.sim, live = new Set<number>(); for (const b of sim.s.buildings) {
      if (b.type !== 'hydro' || b.state !== 'active' || !b.dock || vec(b.dock).distanceTo(vec(v.f.pool)) > 1e-4) continue; live.add(b.id); if (v.pipes.has(b.id)) continue;
      const P = sim.planet, end = vec(b.dir), fx = surf(P, b.dir), Z = new THREE.Vector3(Math.sin(b.rot), 0, Math.cos(b.rot)), X = new THREE.Vector3(Math.cos(b.rot), 0, -Math.sin(b.rot)), q = new THREE.Quaternion().setFromUnitVectors(Y, end); X.applyQuaternion(q); Z.applyQuaternion(q);
      const tip = fx.clone().addScaledVector(end, 1.5).addScaledVector(X, 1.9).addScaledVector(Z, 1.7), start = v.lip.clone().addScaledVector(v.flow, -1.2).addScaledVector(v.side, (Math.sign(A.copy(tip).sub(v.lip).dot(v.side)) || 1) * v.f.width * 0.42), pts: [number, number, number][] = [], n = Math.max(4, Math.round(start.distanceTo(tip) / 1.6));
      for (let i = 0; i <= n; i++) { const t = i / n; A.copy(start).lerp(tip, t); const r = A.length(); B.copy(A).normalize(); const gr = R + P.heightAt({ x: B.x, y: B.y, z: B.z }) + 0.42; if (i && i < n) A.copy(B).multiplyScalar(Math.max(gr, r - Math.sin(t * Math.PI) * 0.4)); pts.push([A.x, A.y, A.z]); }
      const last = fx.clone().addScaledVector(end, 1.5).addScaledVector(X, 1.6).addScaledVector(Z, 1.7); pts.push([last.x, last.y, last.z]); const k = new Kit(); k.pipe(pts, 0.3, { c: '#5f8f99', metal: 0.5, rough: 0.35, seg: 10, len: pts.length * 4 }); for (let i = 1; i < pts.length - 1; i += 2) k.ball(0.36, { d: 1, x: pts[i][0], y: pts[i][1], z: pts[i][2], c: '#4d7a84', metal: 0.5, rough: 0.4 });
      const m = new THREE.Mesh(k.geo(), this.mat); m.castShadow = m.receiveShadow = true; v.group.add(m); v.pipes.set(b.id, m);
    }
    for (const [id, m] of v.pipes) if (!live.has(id)) { v.group.remove(m); v.pipes.delete(id); }
  }
  update(dt: number, dist: number, cam: THREE.Vector3, pt: Particles, q: number) {
    const sim = this.sim, wq = U.uWaterQ.value, day = 1 - U.uNight.value;
    for (const v of this.list) {
      const k = fallFlow(sim, v.f), ice = fallFrozen(sim, v.f) ? 1 : 0; v.u.uK.value += (k - v.u.uK.value) * Math.min(1, dt * 1.5); v.u.uIce.value += (ice - v.u.uIce.value) * Math.min(1, dt * 0.8);
      v.group.visible = fallSeen(sim, v.f) && dist < 230; if (!v.group.visible) continue; this.pipes(v); v.sheet.visible = v.u.uK.value > 0.02 || v.u.uIce.value > 0.02;
      const bm = (v.bow.material as THREE.ShaderMaterial).uniforms; bm.uK.value += ((k > 0.4 && wq > 0.4 && day > 0.3 ? Math.min(1, (wq - 0.4) * 2.4) : 0) - bm.uK.value) * Math.min(1, dt); v.bow.visible = bm.uK.value > 0.02 && dist < 150;
      const kk = v.u.uK.value, near = cam.distanceTo(v.foot); if (kk < 0.1 || near > 190 || dt <= 0) continue; v.t += dt * (near > 90 ? 9 : 20) * q; const c = MIST.set(wq > 0.3 ? '#f2fbff' : '#cbb892').multiplyScalar(0.22 + 0.78 * day), foam = FOAM.set('#ffffff').multiplyScalar(0.3 + 0.7 * day);
      up.copy(v.foot).normalize(); while (v.t > 1) { v.t--; const x = (Math.random() - 0.5) * v.f.width; A.copy(v.foot).addScaledVector(v.side, x).addScaledVector(v.flow, Math.random() * 0.8);
        if (Math.random() < 0.55) pt.emit({ p: A, v: B.copy(up).multiplyScalar(0.55 + v.f.drop * 0.12).addScaledVector(v.flow, 0.5), c, add: 0, a: 0.2 * kk, size: 0.6 + v.f.drop * 0.08, grow: 2.2, life: 2.6, r: 0.4, j: 0.4 });
        else pt.emit({ p: A, v: B.copy(up).multiplyScalar(1.6 + v.f.drop * 0.25).addScaledVector(v.flow, 0.9), c: foam, add: 0, a: 0.75 * kk, size: 0.07, life: 0.7, r: 0.3, j: 1.1, g: -8 });
        if (Math.random() < 0.3) { A.copy(v.lip).addScaledVector(v.side, x).addScaledVector(v.flow, 0.5); pt.emit({ p: A, v: B.copy(v.flow).multiplyScalar(0.9), c: foam, add: 0, a: 0.5 * kk, size: 0.1, life: 0.9, r: 0.15, j: 0.3, g: -7 }); } }
    }
  }
  /** Quedas visíveis, para o cursor. */
  targets(): { i: number; p: THREE.Vector3; r: number }[] { return this.list.filter((v) => v.group.visible).map((v) => ({ i: v.f.i, p: A.copy(v.lip).lerp(v.foot, 0.5).clone(), r: Math.max(2.2, v.f.width * 0.55) })); }
  at(i: number): THREE.Vector3 | null { return this.list[i]?.foot ?? null; }
}

// ---------------------------------------------------------------- teleférico
interface LV { l: CableLine; key: string; group: THREE.Group; shape: CableShape; cabs: THREE.Group[]; t: number; a: V3; b: V3 }
export class CableView {
  readonly group = new THREE.Group(); private views = new Map<number, LV>(); private geo: { body: THREE.BufferGeometry; trim: THREE.BufferGeometry } | null = null; private paint: THREE.MeshStandardMaterial[] = []; private flag = '';
  constructor(private sim: Sim, private mat: ModelMat) {}
  /** Ponto do cabo: t de 0 a 1 e o lado (-1, 0 ou 1). */
  private pt(v: { a: V3; b: V3; shape: CableShape }, t: number, side: number, out: THREE.Vector3): THREE.Vector3 { const d = slerp(v.a, v.b, t), n = B.set(v.a.y * v.b.z - v.a.z * v.b.y, v.a.z * v.b.x - v.a.x * v.b.z, v.a.x * v.b.y - v.a.y * v.b.x).normalize(), r = R + cableH(v.shape, t); return out.set(d.x, d.y, d.z).multiplyScalar(r).addScaledVector(n, -side * CABLE.gap); }
  private build(l: CableLine, key: string): LV | null {
    const sa = this.sim.b(l.a), sb = this.sim.b(l.b); if (!sa || !sb) return null; const shape = shapeOf(this.sim, l), v: LV = { l, key, group: new THREE.Group(), shape, cabs: [], t: l.p, a: sa.dir, b: sb.dir }, n = Math.max(8, Math.ceil(l.len / 1.4)), wire = new Kit();
    for (const s of [-1, 1]) { const pts: [number, number, number][] = []; for (let i = 0; i <= n; i++) { this.pt(v, i / n, s, A); pts.push([A.x, A.y, A.z]); } wire.pipe(pts, 0.035, { c: '#23292e', metal: 0.4, rough: 0.6, seg: 5, len: n }); } const wm = new THREE.Mesh(wire.geo(), this.mat); wm.castShadow = true; v.group.add(wm);
    for (const t of shape.towers) { const d = slerp(v.a, v.b, t.t), o = new THREE.Mesh(towerKit(Math.max(1.6, t.h - t.ground)).geo(), this.mat); o.castShadow = o.receiveShadow = true; o.position.set(d.x, d.y, d.z).multiplyScalar(R + t.ground); up.copy(o.position).normalize(); this.pt(v, Math.min(1, t.t + 0.01), 0, A); this.pt(v, Math.max(0, t.t - 0.01), 0, C); face(o, up, F.copy(A).sub(C)); v.group.add(o); }
    if (!this.geo) { const k = cabinKit(); this.geo = { body: k.body.geo(), trim: k.trim.geo() }; } this.colors();
    for (let i = 0; i < 2; i++) { const o = new THREE.Group(), b = new THREE.Mesh(this.geo.body, this.mat), t = new THREE.Mesh(this.geo.trim, this.paint[i]); b.castShadow = t.castShadow = true; o.add(b, t); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.44), this.paint[2]); f.position.set(0.665, -2.08, 0); f.rotation.y = Math.PI / 2; const f2 = f.clone(); f2.position.x = -0.665; f2.rotation.y = -Math.PI / 2; o.add(f, f2); v.group.add(o); v.cabs.push(o); }
    this.group.add(v.group); return v;
  }
  private colors() { const px = this.sim.s.flag || DEFAULT_FLAG; if (px === this.flag) return; this.flag = px; const c = flagColors(px); if (!this.paint.length) for (let i = 0; i < 3; i++) this.paint.push(new THREE.MeshStandardMaterial(i === 2 ? { map: FLAG_TEX, roughness: 0.6 } : { roughness: 0.45, metalness: 0.1 })); this.paint[0].color.set(c[0]); this.paint[1].color.set(c.find((x, i) => i > 0 && x !== '#fff6e6') ?? '#f7c948'); }
  update(dt: number) {
    const live = new Set<number>(), key = shapeKey(this.sim); if (this.paint.length) this.colors();
    for (const l of this.sim.s.lines) {
      live.add(l.id); let v = this.views.get(l.id); if (v && v.key !== key) { const s = shapeOf(this.sim, l); if (JSON.stringify(s) === JSON.stringify(v.shape)) v.key = key; else { this.drop(l.id); v = undefined; } } if (!v) { const n = this.build(l, key); if (!n) continue; v = n; this.views.set(l.id, v); }
      v.t += (l.p - v.t) * (Math.abs(l.p - v.t) > 0.3 ? 1 : 1 - Math.exp(-dt * 10));
      v.cabs.forEach((o, i) => { const t = cabAt({ ...l, p: v.t }, i as 0 | 1), s = i ? -1 : 1, e = Math.min(0.985, Math.max(0.015, t)); this.pt(v, t, s, o.position); up.copy(o.position).normalize(); this.pt(v, e + 0.012, s, A); this.pt(v, e - 0.012, s, C); face(o, up, F.copy(A).sub(C)); o.rotateZ(l.wait > 0 ? 0 : Math.sin(U.uTime.value * 1.3 + i) * 0.025 * (0.6 + this.sim.wind)); });
    }
    for (const id of [...this.views.keys()]) if (!live.has(id)) this.drop(id);
  }
  private drop(id: number) { const v = this.views.get(id)!; this.group.remove(v.group); v.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== this.geo?.body && m.geometry !== this.geo?.trim) m.geometry.dispose(); }); this.views.delete(id); }
}

// ---------------------------------------------------------------- balões
interface BV { b: Balloon; o: THREE.Group; env: THREE.Mesh; flame: THREE.Mesh; u: { uBurn: { value: number } }; pos: THREE.Vector3; fwd: THREE.Vector3; alt: number; first: boolean; burn: number; ropes: THREE.Mesh }
export class BalloonView {
  readonly group = new THREE.Group(); readonly list = new Map<number, BV>(); private env: THREE.LatheGeometry | null = null; private basket: THREE.BufferGeometry | null = null;
  constructor(private sim: Sim, private mat: ModelMat) {}
  /** Onde o cesto está desenhado agora. */
  at(id: number | null) { return id === null ? null : this.list.get(id)?.o.position ?? null; }
  private make(b: Balloon): BV {
    if (!this.env) { const c = new THREE.SplineCurve(ENVELOPE.map((p) => new THREE.Vector2(...p))); this.env = new THREE.LatheGeometry(c.getPoints(40), 64); const p = this.env.attributes.position, uv = this.env.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = Math.hypot(p.getX(i), p.getZ(i)), g = 1 + 0.028 * Math.abs(Math.sin(a * 8)) * Math.min(1, r / 2) - 0.014; p.setX(i, p.getX(i) * g); p.setZ(i, p.getZ(i) * g); uv.setY(i, Math.min(1, Math.max(0, (p.getY(i) - 3.1) / 8.5))); } this.env.computeVertexNormals(); this.basket = basketKit().geo(); }
    const u = { uBurn: { value: 0 } }, em = new THREE.MeshStandardMaterial({ map: BALLOON_TEX, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
    // Por dentro, a chama acende o pano como uma lanterna.
    patch(em, { uniforms: u, vPars: 'varying vec3 vB;', vMain: 'vB = position;', fPars: 'varying vec3 vB; uniform float uBurn, uNight;', fEmissive: 'float gl0 = smoothstep(11.0, 3.0, vB.y); totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.0, 0.62, 0.3), vec3(1.0), 0.35) * (0.1 + gl0 * 1.1) * uBurn * (0.18 + 0.95 * uNight);', key: 'balloon' });
    const o = new THREE.Group(), env = new THREE.Mesh(this.env, em), bk = new THREE.Mesh(this.basket!, this.mat), fg = new THREE.ConeGeometry(0.26, 1.5, 12, 6, true); fg.translate(0, 0.75, 0);
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime }, vertexShader: 'varying float y; uniform float uTime; void main() { y = position.y / 1.5; vec3 p = position; p.x += sin(uTime * 21.0 + p.y * 6.0) * 0.06 * y; p.z += cos(uTime * 17.0 + p.y * 5.0) * 0.06 * y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }', fragmentShader: 'varying float y; void main() { gl_FragColor = vec4(mix(vec3(0.5, 0.75, 1.6), vec3(2.6, 1.3, 0.35), smoothstep(0.0, 0.35, y)) * (1.0 - y) * 0.9, 1.0); }' });
    const flame = new THREE.Mesh(fg, fm); flame.position.y = 2.55; env.castShadow = bk.castShadow = true; const flag = flagMesh(0.9); flag.position.set(0, 12.25, 0); const pole = new THREE.Mesh(new Kit().cyl(0.03, 0.04, 1, 6, { y: 11.6, c: '#6d3f2a' }).geo(), this.mat);
    const rk = new Kit(); for (let i = 0; i < 4; i++) { const a = 0.78 + i * 1.571; rk.pipe([[Math.sin(a) * 0.95, 0.75, Math.cos(a) * 0.75], [Math.sin(a) * 2.8, 0.42, Math.cos(a) * 2.8]], 0.022, { c: '#5a4633', len: 3 }); } const ropes = new THREE.Mesh(rk.geo(), this.mat); o.add(env, bk, flame, flag, pole, ropes); this.group.add(o);
    return { b, o, env, flame, u, pos: new THREE.Vector3(), fwd: new THREE.Vector3(1, 0, 0), alt: b.alt, first: true, burn: 0, ropes };
  }
  update(dt: number, time: number, pt: Particles) {
    const live = new Set<number>(), sim = this.sim;
    for (const b of sim.s.balloons) {
      live.add(b.id); let v = this.list.get(b.id); if (!v) { v = this.make(b); this.list.set(b.id, v); } const hub = sim.b(b.hub), pad = hub && (b.phase === 'dock' || b.phase === 'board' || b.alt < 1.5) && b.phase !== 'work' && b.phase !== 'land', base = pad ? 0.38 * Math.max(0, 1 - b.alt / 1.5) : 0.06;
      const k = v.first ? 1 : 1 - Math.exp(-dt * 6), tgt = surf(sim.planet, b.pos, 0); v.alt += (b.alt - v.alt) * k; if (v.first || tgt.distanceTo(v.pos) > 25) v.pos.copy(tgt); else v.pos.lerp(tgt, k); v.first = false; up.copy(v.pos).normalize(); const air = Math.min(1, v.alt / 3);
      // O rumo gira devagar: balão não tem pressa.
      v.fwd.lerp(F.set(b.fwd.x, b.fwd.y, b.fwd.z), 1 - Math.exp(-dt * 0.5)); if (v.fwd.lengthSq() < 1e-4) v.fwd.set(b.fwd.x, b.fwd.y, b.fwd.z); v.o.position.copy(v.pos).addScaledVector(up, v.alt + base + 0.05 + Math.sin(time * 0.7 + b.id) * 0.22 * air); face(v.o, up, v.fwd); const w = 0.012 + 0.03 * Math.min(1.2, sim.wind); v.o.rotateX(Math.sin(time * 0.8 + b.id) * w); v.o.rotateZ(Math.sin(time * 0.63 + 2) * w);
      const cyc = (time * 0.23 + hash01(b.id, 2)) % 1, want = b.phase === 'dock' ? 0.12 : b.phase === 'rise' ? 1 : b.phase === 'work' || b.phase === 'down' || b.phase === 'land' ? 0.25 : cyc < 0.3 ? 1 : 0.2; v.burn += (want - v.burn) * Math.min(1, dt * 5); v.u.uBurn.value = v.burn * (0.85 + 0.15 * Math.sin(time * 19)); v.flame.visible = v.burn > 0.2; v.flame.scale.set(0.7 + v.burn * 0.4, v.burn * (0.9 + 0.12 * Math.sin(time * 27)), 0.7 + v.burn * 0.4); v.ropes.visible = !!pad && v.alt < 0.3;
      if (v.burn > 0.7 && dt > 0 && Math.random() < dt * 10) { A.copy(v.o.position).addScaledVector(up, 3.6); pt.emit({ p: A, v: B.copy(up).multiplyScalar(1.6), c: '#ffb45a', n: 1, r: 0.2, j: 0.3, size: 0.07, life: 0.8 }); }
    }
    for (const [id, v] of this.list) if (!live.has(id)) { this.group.remove(v.o); this.list.delete(id); }
  }
}
