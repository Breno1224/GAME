import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Gone } from '../sim/state';
import { BUILDINGS } from '../data/buildings';
import { hash01 } from '../core/rng';
import { tangentTo } from '../core/math';
import { treeAge } from '../sim/systems/life';
import { face, stand, surf } from './geo';
import { litterKit, memStone, memTree, scootKit } from './models/village';
import type { ModelMat } from './models/material';
import type { PeopleView } from './models/people';
import type { Particles } from './fx/particles';
import { U } from './shared';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3();
/** Socorro em cena: macas, patinetes, jatos de água, fogo, água dentro das casas e sinais de quem precisa de ajuda. */
export class RescueView {
  readonly group = new THREE.Group(); private litters: THREE.Mesh[] = []; private scoots: THREE.Mesh[] = []; private pools = new Map<number, THREE.Mesh>(); private rings: THREE.Mesh[] = []; private acc = 0; private lit?: THREE.BufferGeometry; private sco?: THREE.BufferGeometry;
  private disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); private ringG = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2);
  private wet = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uSky: U.uSky, uSun: U.uSun, uSunColor: U.uSunColor }, vertexShader: 'varying vec2 q; varying vec3 n, v; void main() { q = position.xz; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * vec3(0.0, 1.0, 0.0)); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 q; varying vec3 n, v; uniform float uTime; uniform vec3 uSky, uSunColor; void main() { float r = length(q), a = atan(q.y, q.x), e = r + 0.05 * sin(a * 5.0 + 1.0) + 0.035 * sin(a * 9.0); float w = sin(r * 34.0 - uTime * 3.0) * 0.5 + 0.5, f = pow(max(1.0 - abs(dot(normalize(n), v)), 0.0), 2.0); gl_FragColor = vec4(mix(vec3(0.16, 0.34, 0.42), uSky * 0.9 + 0.1, 0.3 + 0.5 * f) * (0.55 + 0.45 * uSunColor) + w * 0.05, (1.0 - smoothstep(0.82, 0.97, e)) * 0.78); }' });
  private sig = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime }, vertexShader: 'varying float r; void main() { r = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float r; void main() { gl_FragColor = vec4(vec3(1.0, 0.32, 0.22) * 1.3, 0.75); }' });
  constructor(private sim: Sim, private mat: ModelMat, private people: PeopleView, private pt: Particles) {}
  private take(l: THREE.Mesh[], i: number, g: THREE.BufferGeometry, m: THREE.Material) { let o = l[i]; if (!o) { o = l[i] = new THREE.Mesh(g, m); o.castShadow = m === this.mat; this.group.add(o); } o.visible = true; return o; }
  update(dt: number, time: number, dist: number) {
    const s = this.sim.s, P = this.sim.planet, near = dist < 150; let li = 0, sc = 0, ri = 0; this.acc += dt; const tick = near && this.acc > 0.045; if (tick) this.acc = 0;
    for (const p of this.people.list) {
      const c = p.c; if (p.ride) { const o = this.take(this.scoots, sc++, (this.sco ??= scootKit().geo()), this.mat); UP.copy(p.pos).normalize(); o.position.copy(p.pos).addScaledVector(UP, Math.sin(time * 5 + sc) * 0.02); face(o, UP, p.fwd); if (tick) this.pt.emit({ p: A.copy(o.position).addScaledVector(p.fwd, -0.5), v: V.copy(p.fwd).multiplyScalar(-1.5), c: '#c9b8a2', add: 0, a: 0.22, size: 0.3, grow: 0.9, life: 0.7, r: 0.1, j: 0.3 }); }
      if (c.crit && c.up) { const o = this.take(this.litters, li++, (this.lit ??= litterKit().geo()), this.mat); UP.copy(p.pos).normalize(); o.position.copy(p.pos).addScaledVector(UP, -0.02).addScaledVector(p.fwd, -0.8); face(o, UP, V.copy(p.fwd).negate()); }
      if ((c.crit && !c.crit.held) || c.lost) { const u = (time * 0.7 + ri * 0.3) % 1, o = this.take(this.rings, ri++, this.ringG, this.sig); stand(o, P, c.pos, 0, 0.16); o.scale.setScalar(0.5 + u * 2.4); if (tick) { surf(P, c.pos, 0.4 + (time * 7) % 8).toArray(A as unknown as number[]); A.copy(surf(P, c.pos, 0.5)); UP.copy(A).normalize(); this.pt.emit({ p: A, v: V.copy(UP).multiplyScalar(5.5), c: '#ff4a32', n: 1, r: 0.05, j: 0.3, size: 0.22, grow: 0.5, life: 1.5 }); if (Math.random() < 0.3) this.pt.emit({ p: A, v: V.copy(UP).multiplyScalar(2.6), c: '#d88a7a', add: 0, a: 0.4, n: 1, size: 0.4, grow: 1.5, life: 2.2, j: 0.3 }); } }
      if (tick && c.anim === 'spray') { // jato em arco, da ponta da mangueira até o alvo
        UP.copy(p.pos).normalize(); A.copy(p.pos).addScaledVector(UP, 1.18).addScaledVector(p.fwd, 0.62); V.copy(p.fwd).multiplyScalar(7.5).addScaledVector(UP, 3.4); this.pt.emit({ p: A, v: V, n: 4, r: 0.03, j: 0.5, g: -9, c: '#bfe6ff', add: 0, a: 0.75, size: 0.12, grow: 0.2, life: 0.75 }); }
    }
    for (let i = li; i < this.litters.length; i++) this.litters[i].visible = false; for (let i = sc; i < this.scoots.length; i++) this.scoots[i].visible = false; for (let i = ri; i < this.rings.length; i++) this.rings[i].visible = false;
    const seen = new Set<number>(); for (const b of s.buildings) {
      if (b.wet && b.wet > 0.05) { seen.add(b.id); let o = this.pools.get(b.id); if (!o) { o = new THREE.Mesh(this.disc, this.wet); o.renderOrder = 3; this.pools.set(b.id, o); this.group.add(o); } stand(o, P, b.dir, b.id, 0.1 + b.wet * 0.42); o.scale.setScalar(BUILDINGS[b.type].radius + 0.5 + b.wet * 2.2); if (tick && Math.random() < 0.25) { A.copy(o.position); UP.copy(A).normalize(); this.pt.emit({ p: A, v: V.copy(UP).multiplyScalar(0.7), c: '#cfe9f7', add: 0, a: 0.5, r: BUILDINGS[b.type].radius, size: 0.1, life: 0.6, g: -3 }); } }
      if (b.fire && tick) { const d = BUILDINGS[b.type], k = b.fire, n = 1 + Math.round(k * 2.6); stand(this.probe, P, b.dir, b.rot, 0); UP.copy(this.probe.position).normalize();
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * d.radius * 0.75, y = (0.25 + Math.random() * 0.75) * d.height * (0.45 + 0.55 * k); W.set(Math.sin(a) * r, y, Math.cos(a) * r).applyQuaternion(this.probe.quaternion).add(this.probe.position); this.pt.emit({ p: W, v: V.copy(UP).multiplyScalar(1.8 + Math.random() * 1.6), c: Math.random() < 0.2 ? '#c98a3a' : '#a83a0c', n: 1, r: 0.12, j: 0.5, size: 0.62 + k * 0.4, grow: -0.45, life: 0.5 + Math.random() * 0.35 }); }
        if (Math.random() < 0.5 + k * 0.4) { W.set((Math.random() - 0.5) * d.radius, d.height * (0.7 + k * 0.3), (Math.random() - 0.5) * d.radius).applyQuaternion(this.probe.quaternion).add(this.probe.position); this.pt.emit({ p: W, v: V.copy(UP).multiplyScalar(2.4), c: '#2a2422', add: 0, a: 0.5, n: 1, r: 0.3, j: 0.5, size: 0.9, grow: 2.4, life: 2.8 }); if (Math.random() < 0.6) this.pt.emit({ p: W, v: V.copy(UP).multiplyScalar(3.4), c: '#ffb05a', n: 2, r: 0.6, j: 1.6, size: 0.07, life: 1.6 }); } }
    }
    for (const [id, o] of this.pools) if (!seen.has(id)) { this.group.remove(o); this.pools.delete(id); }
  }
  private probe = new THREE.Object3D();
}

/** Bosque da memória: uma árvore florida para cada pessoa que partiu. */
export class MemoryView {
  readonly group = new THREE.Group(); private made = new Map<string, THREE.Group>(); private kinds: THREE.BufferGeometry[] = []; private stone?: THREE.BufferGeometry; private next = 0; private acc = 0;
  constructor(private sim: Sim, private mat: ModelMat) {}
  private add(g: Gone) {
    let n = 5; for (const x of g.id) n = (n * 31 + x.charCodeAt(0)) >>> 0; const v = n % 10, geo = (this.kinds[v] ??= memTree(v * 3 + 1).geo()), root = new THREE.Group(), tree = new THREE.Mesh(geo, this.mat), st = new THREE.Mesh((this.stone ??= memStone().geo()), this.mat); tree.castShadow = st.castShadow = tree.receiveShadow = st.receiveShadow = true;
    root.position.copy(surf(this.sim.planet, g.dir, 0)); const t = tangentTo(g.dir, this.sim.planet.base); face(root, UP.copy(root.position).normalize(), V.set(t.x, t.y, t.z)); tree.rotation.y = hash01(n, 2) * 6.28; root.add(tree, st); root.userData.id = g.id; this.group.add(root); this.made.set(g.id, root);
  }
  update(dt: number, pt: Particles, dist: number) {
    const L = this.sim.s.life.gone; if (!L.length) return; this.next -= dt; if (this.next < 0 || this.made.size !== L.length) { this.next = 2; for (const g of L) { if (!this.made.has(g.id)) this.add(g); const k = treeAge(this.sim, g); this.made.get(g.id)!.children[0].scale.setScalar(0.3 + 0.85 * k); } }
    this.acc += dt; if (dist < 90 && this.acc > 0.35) { this.acc = 0; const g = L[Math.floor(Math.random() * L.length)], o = this.made.get(g.id); if (o) { UP.copy(o.position).normalize(); pt.emit({ p: A.copy(o.position).addScaledVector(UP, 2.2 * treeAge(this.sim, g)), v: V.copy(UP).multiplyScalar(-0.35), c: '#ffe3ee', add: 0, a: 0.8, r: 0.7, j: 0.25, size: 0.07, life: 4 }); } }
  }
  /** Árvore sob o dedo. */
  pick(ray: THREE.Raycaster): string | null { const h = ray.intersectObjects(this.group.children, true)[0]; return h ? (h.object.parent!.userData.id as string) : null; }
  reground() { for (const g of this.sim.s.life.gone) { const o = this.made.get(g.id); if (o) o.position.copy(surf(this.sim.planet, g.dir, 0)); } }
}
