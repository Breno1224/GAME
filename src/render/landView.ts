import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { ShapeOp } from '../sim/state';
import { R } from '../sim/planet/planet';
import { angle, clamp, moveAlong, offsetBearing, tangentTo, type V3, smoothstep } from '../core/math';
import { hash01 } from '../core/rng';
import { POLES } from '../data/poles';
import { SPRINGS } from '../data/springs';
import { jetOf } from '../sim/systems/springs';
import { poleDir, snowLine } from '../sim/systems/poles';
import { damSpan, shapeSpot } from '../sim/systems/shape';
import { stand, surf, toV } from './geo';
import { flagMesh } from './flag';
import { damKit, digKit, floeKit, gateKit, geyserKit, poolKit, shapeStake, stakeKit } from './models/village';
import type { Kit } from './models/kit';
import type { ModelMat } from './models/material';
import type { Particles } from './fx/particles';
import { GLSL_NOISE, patch, U } from './shared';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), V = new THREE.Vector3();
const solid = (k: Kit, mat: THREE.Material) => { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = m.receiveShadow = true; return m; };

/** Fontes termais, com água que ondula e solta vapor, e gêiseres, cada um com o próprio relógio. */
export class SpringsView {
  readonly group = new THREE.Group(); private list = new Map<number, { o: THREE.Group; jet: number; acc: number }>(); private water: THREE.MeshLambertMaterial;
  /** Som do jato, ligado pelo jogo. */ heard: (d: V3) => void = () => {};
  constructor(private sim: Sim, private mat: ModelMat) {
    this.water = patch(new THREE.MeshLambertMaterial({ color: '#4fc6c0', transparent: true, opacity: 0.86 }), { key: 'pool', vPars: 'varying vec3 vPw; varying vec2 vPq;', vMain: 'vPw = (modelMatrix * vec4(position, 1.0)).xyz; vPq = position.xz;', fPars: `varying vec3 vPw; varying vec2 vPq; uniform float uTime, uNight; ${GLSL_NOISE}`,
      fColor: `{ vec3 w = triW(normalize(vPw)); float a = triA(vPw / 3.1 + uTime * 0.02, w).b, b = triA(vPw / 1.7 - uTime * 0.03, w).r, r = length(vPq) / 2.1; vec3 c = mix(vec3(0.05, 0.36, 0.42), vec3(0.28, 0.82, 0.74), smoothstep(0.25, 1.0, r + (a - 0.5) * 0.3)); c += vec3(0.7, 0.95, 0.9) * pow(smoothstep(0.42, 0.75, a * 0.6 + b * 0.5), 3.0) * 0.5; diffuseColor.rgb = c; diffuseColor.a = mix(0.9, 0.62, smoothstep(0.75, 1.0, r)); }`,
      fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.22;' }) as THREE.MeshLambertMaterial;
  }
  update(dt: number, dist: number, pt: Particles, q: number) {
    const s = this.sim; this.group.visible = dist < 320; for (const p of s.s.springs) {
      let v = this.list.get(p.id); const seen = p.known || s.explored[s.planet.grid.cellAt(p.d)]; if (!seen) continue;
      if (!v) { const o = new THREE.Group(); stand(o, s.planet, p.d, hash01(p.id, 3) * 6.28); o.add(solid(p.k === 'pool' ? poolKit(p.id) : geyserKit(p.id), this.mat)); if (p.k === 'pool') { const w = new THREE.Mesh(new THREE.CircleGeometry(SPRINGS.r + 0.02, 30).rotateX(-Math.PI / 2), this.water); w.position.y = 0.1; w.renderOrder = 2; o.add(w); } this.group.add(o); this.list.set(p.id, (v = { o, jet: 0, acc: 0 })); }
      if (dist > 190) continue; UP.copy(v.o.position).normalize(); v.acc += dt * q; const cold = 1 + 0.6 * U.uNight.value;
      if (p.k === 'pool') { while (v.acc > 0.16) { v.acc -= 0.16; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.8; A.set(Math.sin(a) * r, 0.2, Math.cos(a) * r).applyMatrix4(v.o.matrixWorld); pt.emit({ p: A, v: V.copy(UP).multiplyScalar(0.55 + Math.random() * 0.4), c: '#f2fbfb', add: 0, a: 0.2 * cold, r: 0.1, j: 0.12, size: 0.5, grow: 2.6, life: 3 }); } continue; }
      const j = jetOf(s, p); if (j > 0 && v.jet <= 0) this.heard(p.d); v.jet = j; A.copy(UP).multiplyScalar(0.95).add(v.o.position);
      while (v.acc > 0.05) { v.acc -= 0.05; if (j <= 0) { if (Math.random() < 0.3) pt.emit({ p: A, v: V.copy(UP).multiplyScalar(0.9), c: '#f2fbfb', add: 0, a: 0.24 * cold, r: 0.15, j: 0.15, size: 0.42, grow: 2.4, life: 2.4 }); continue; }
        pt.emit({ p: A, v: V.copy(UP).multiplyScalar(6 + 11 * j), c: '#e4f7ff', add: 0, a: 0.72, n: 7, r: 0.13, j: 0.55 + j * 0.7, g: -11, size: 0.26, grow: 1.4, life: 1.5 + j * 0.9 }); pt.emit({ p: V.copy(UP).multiplyScalar(2 + j * 7).add(A).clone(), v: UP.clone().multiplyScalar(1.6), c: '#f6fcff', add: 0, a: 0.3, n: 2, r: 0.7, j: 0.5, size: 1.1, grow: 2.2, life: 3 }); }
    }
  }
  *targets(): Generator<{ id: number; p: THREE.Vector3; r: number }> { for (const q of this.sim.s.springs) if (q.known) yield { id: q.id, p: surf(this.sim.planet, q.d, 0.3), r: 2.5 }; }
}

/** Estacas e bandeiras dos polos, placas de gelo na borda do mar e a aurora por cima. */
export class PolesView {
  readonly group = new THREE.Group(); private stakes: Partial<Record<'n' | 's', THREE.Group>> = {}; private floes: THREE.InstancedMesh; private at: { d: V3; s: number; t: number; r: number }[] = []; private key = ''; private aurora: THREE.Mesh[] = []; private uA = { value: 0 }; private o = new THREE.Object3D();
  constructor(private sim: Sim, private mat: ModelMat) {
    this.floes = new THREE.InstancedMesh(floeKit().geo(), mat, 150); this.floes.count = 0; this.floes.frustumCulled = false; this.group.add(this.floes);
    // Mistura comum, não soma de luz: a aurora fica verde e transparente mesmo sobre a neve, sem estourar em branco.
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uA: this.uA }, vertexShader: 'varying vec2 q; uniform float uTime; void main() { q = uv; vec3 p = position; float a = uv.x * 6.2832; float w = sin(a * 5.0 + uTime * 0.13) * 5.0 + sin(a * 11.0 - uTime * 0.21) * 2.4; p.xz *= 1.0 + w / length(p.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform float uTime, uA; float h(float x) { return fract(sin(x * 91.7) * 437.5); } float n(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); } void main() { float x = q.x, y = clamp(q.y, 0.0, 1.0), a = x * 6.2832, ray = 0.45 + 0.55 * n(x * 260.0 + uTime * 0.6) * (0.5 + 0.5 * n(x * 70.0 - uTime * 0.35)), band = smoothstep(0.25, 0.8, n(x * 9.0 + uTime * 0.05) * 0.6 + 0.4 * (0.5 + 0.5 * sin(a * 3.0 + uTime * 0.1))); float v = smoothstep(0.0, 0.14, y) * pow(max(1.0 - y, 0.0), 1.5); vec3 c = mix(vec3(0.10, 0.80, 0.36), vec3(0.08, 0.52, 0.46), smoothstep(0.25, 0.95, y)); gl_FragColor = vec4(c, clamp(v * ray * band * uA, 0.0, 0.8)); }' });
    for (const s of [1, -1]) for (const [r, y, h] of [[52, 172, 26], [40, 178, 20]]) { const g = new THREE.CylinderGeometry(r + 21, r, h, 160, 1, true), o = new THREE.Mesh(g, m); o.position.y = s * (y + (s > 0 ? 0 : 0)); if (s < 0) o.rotation.x = Math.PI; o.renderOrder = 6; o.frustumCulled = false; this.aurora.push(o); this.group.add(o); }
  }
  update(time: number, dist: number, target: THREE.Vector3) {
    const S = this.sim, P = S.planet, line = snowLine(S), fill = S.s.env.hydro / 100; U.uPole.value = line;
    for (const k of ['n', 's'] as const) if (S.s.poles[k] && !this.stakes[k]) { const g = new THREE.Group(); stand(g, P, poleDir(k), 0.4); g.add(solid(stakeKit(k === 'n' ? '#d8483a' : '#3a78c8'), this.mat)); const f = flagMesh(1.7); f.position.set(1.55, 2.5, 0.5); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 3.6, 6), new THREE.MeshLambertMaterial({ color: '#d9dee0' })); pole.position.set(1.5, 1.7, 0.5); g.add(f, pole); this.group.add(g); this.stakes[k] = g; }
    const key = `${line.toFixed(2)}:${fill.toFixed(2)}`; if (key !== this.key) { this.key = key; this.at = []; const g = P.grid; for (let i = 0; i < 2600 && this.at.length < 150; i++) { const s = i % 2 ? 1 : -1, y = s * (line - 0.035 + hash01(i, 1) * 0.1), a = hash01(i, 2) * 6.283, q = Math.sqrt(Math.max(0, 1 - y * y)), d = { x: q * Math.cos(a), y, z: q * Math.sin(a) }, c = g.cellAt(d); if (P.depth(c, fill) > 0.5) this.at.push({ d, s: 0.7 + hash01(i, 3) * 1.7, t: hash01(i, 4) * 6.28, r: hash01(i, 5) * 6.28 }); } }
    const polar = Math.abs(target.y) > POLES.from - 0.12; this.floes.visible = dist < 330 && polar; if (this.floes.visible) { this.at.forEach((f, i) => { const lv = P.waterLevel(P.grid.cellAt(f.d), fill); UP.set(f.d.x, f.d.y, f.d.z); this.o.position.copy(UP).multiplyScalar(R + lv + 0.02 + Math.sin(time * 0.7 + f.t) * 0.05); this.o.quaternion.setFromUnitVectors(V.set(0, 1, 0), UP).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(time * 0.5 + f.t) * 0.04, f.r + Math.sin(time * 0.06 + f.t) * 0.2, Math.cos(time * 0.6 + f.t) * 0.04))); this.o.scale.set(f.s, 0.8 + f.s * 0.25, f.s * 0.85); this.o.updateMatrix(); this.floes.setMatrixAt(i, this.o.matrix); }); this.floes.count = this.at.length; this.floes.instanceMatrix.needsUpdate = true; }
    // De longe, só um véu quase invisível; ao chegar perto do polo, o verde aparece, mais forte à noite.
    const mag = clamp(S.s.env.mag / 90), night = U.uNight.value, near = smoothstep(290, 110, dist); this.uA.value = (0.55 + 0.45 * mag) * (0.12 + near * 1.6); for (const o of this.aurora) o.visible = dist > 260 || polar;
  }
}

/** Sítios de fósseis: ossos que somem conforme são retirados. */
export class DigsView {
  readonly group = new THREE.Group(); private list = new Map<number, { o: THREE.Mesh; key: string }>();
  constructor(private sim: Sim, private mat: ModelMat) {}
  update(dist: number) {
    this.group.visible = dist < 300; if (!this.group.visible) return; const s = this.sim; for (const q of s.s.fossils.sites) { if (!q.known) continue; const open = q.left < 3 || s.s.colonists.some((c) => c.task?.kind === 'fossil' && c.task.node === q.id), key = `${q.left}${open}`; let v = this.list.get(q.id); if (v?.key === key) continue; if (v) { this.group.remove(v.o); v.o.geometry.dispose(); } const o = solid(digKit(q.sp, q.left, open), this.mat); stand(o, s.planet, q.d, hash01(q.id, 8) * 6.28); this.group.add(o); this.list.set(q.id, (v = { o, key })); }
  }
  *targets(): Generator<{ id: number; p: THREE.Vector3; r: number }> { for (const q of this.sim.s.fossils.sites) if (q.known) yield { id: q.id, p: surf(this.sim.planet, q.d, 0.3), r: 2 }; }
}

/** Obras de terra: estacas do traçado, prévia da escolha e o muro das represas. */
export class ShapesView {
  readonly group = new THREE.Group(); private stakes: THREE.InstancedMesh; private dots: THREE.InstancedMesh; private dams = new Map<number, THREE.Group>(); private o = new THREE.Object3D(); private key = ''; private dotMat = new THREE.MeshBasicMaterial({ color: '#8dffc0', transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }); private dam: THREE.BufferGeometry | null = null; private gate: THREE.BufferGeometry | null = null;
  constructor(private sim: Sim, private mat: ModelMat) {
    this.stakes = new THREE.InstancedMesh(shapeStake().geo(), mat, 320); this.stakes.count = 0; this.stakes.frustumCulled = false; this.stakes.castShadow = true; this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.3, 10).rotateX(-Math.PI / 2), this.dotMat, 260); this.dots.count = 0; this.dots.frustumCulled = false; this.dots.renderOrder = 9; this.group.add(this.stakes, this.dots);
  }
  /** Contorno da obra que está sendo escolhida. */
  preview(line: V3[] | null, ok: boolean) {
    const n = line ? Math.min(260, line.length) : 0; for (let i = 0; i < n; i++) { stand(this.o, this.sim.planet, line![Math.floor((i / n) * line!.length)], 0, 0.25); this.o.scale.setScalar(1); this.o.updateMatrix(); this.dots.setMatrixAt(i, this.o.matrix); } this.dots.count = n; this.dots.visible = n > 0; if (n) { this.dots.instanceMatrix.needsUpdate = true; this.dotMat.color.set(ok ? '#8dffc0' : '#ff7a5a'); }
  }
  private outline(o: ShapeOp): V3[] {
    const g = this.sim.planet.grid; if (o.k === 'canal') { const out: V3[] = [], n = o.pts!.length; for (let i = Math.floor(o.p * n); i < n; i += 3) { const a = g.dir(o.pts![i]), b = g.dir(o.pts![Math.min(n - 1, i + 1)]), t = tangentTo(a, i < n - 1 ? b : g.dir(o.pts![Math.max(0, i - 1)])), s = { x: a.y * t.z - a.z * t.y, y: a.z * t.x - a.x * t.z, z: a.x * t.y - a.y * t.x }; for (const k of [-1, 1]) out.push(moveAlong(a, { x: s.x * k, y: s.y * k, z: s.z * k }, (o.r + 0.5) / R)); } return out; }
    const r = o.k === 'dam' ? 4 : o.r, n = Math.max(8, Math.round(r * 3)); return [...Array(n).keys()].filter((i) => i / n >= o.p * 0.999 || i % 3 === 0).map((i) => offsetBearing(o.d, (i / n) * 6.283, r / R));
  }
  update(dt: number, dist: number, pt: Particles) {
    this.group.visible = dist < 300; const S = this.sim, open = S.s.shapes.filter((o) => !o.done), key = open.map((o) => `${o.id}:${Math.floor(o.p * 40)}`).join();
    if (key !== this.key) { this.key = key; let n = 0; for (const o of open) for (const d of this.outline(o)) if (n < 320) { stand(this.o, S.planet, d, hash01(n, 2) * 6.28); this.o.scale.setScalar(1); this.o.updateMatrix(); this.stakes.setMatrixAt(n++, this.o.matrix); } this.stakes.count = n; this.stakes.instanceMatrix.needsUpdate = true; }
    if (dist < 160) for (const o of open) if (S.s.colonists.some((c) => c.task?.kind === 'shape' && c.task.node === o.id && (c.anim === 'dig' || c.anim === 'build')) && Math.random() < dt * 9) { const at = surf(S.planet, shapeSpot(S, o), 0.3); pt.emit({ p: at, v: V.copy(at).normalize().multiplyScalar(2.6), c: U.uDirtA.value.clone(), add: 0, a: 0.8, n: 5, r: 0.7, j: 1.2, g: -8, size: 0.2, life: 0.9 }); }
    for (const o of S.s.shapes) if (o.k === 'dam' && o.done && !this.dams.has(o.id)) this.wall(o);
    if (dist < 170) for (const o of S.s.shapes) if (o.k === 'dam' && o.done && Math.random() < dt * 7) { const g = this.dams.get(o.id); if (!g) continue; A.set(1.25 + Math.random() * 0.3, -0.6, (Math.random() - 0.5) * 1.6).applyMatrix4(g.matrixWorld); pt.emit({ p: A, v: V.copy(A).normalize().multiplyScalar(0.9), c: '#eefaff', add: 0, a: 0.4, n: 1, r: 0.3, j: 0.5, g: -1.5, size: 0.3, grow: 1.5, life: 1.2 }); }
  }
  /** O muro atravessa o vale até encontrar as duas encostas. */
  private wall(o: ShapeOp) {
    const P = this.sim.planet, g = new THREE.Group(), t = tangentTo(o.d, o.to!), up = toV(o.d), x = toV(t), z = new THREE.Vector3().crossVectors(x, up).normalize(), lv = o.lv!; g.position.copy(up).multiplyScalar(R + lv); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z)); this.dam ??= damKit().geo(); this.gate ??= gateKit().geo();
    const put = (geo: THREE.BufferGeometry, k: number, y = 0) => { const m = new THREE.Mesh(geo, this.mat); m.position.set(0, y, k); m.scale.x = y ? 1.1 : 1.95; m.castShadow = m.receiveShadow = true; g.add(m); }; const [s0, s1] = o.span ?? damSpan(P, o.d, o.to!, lv); for (let i = -s1; i <= s0; i++) put(this.dam, i);
    put(this.gate, 0, 0.7); g.updateMatrixWorld(true); this.group.add(g); this.dams.set(o.id, g);
  }
}
