import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import type { Colonist } from '../../sim/state';
import { face, surf } from '../geo';
import { Kit, PAL } from './kit';
import type { ModelMat } from './material';

const LOOK = {
  alex: { suit: '#e9ecea', trim: '#ff8a3c', skin: '#c98d66', hair: '#33241c', long: false },
  maya: { suit: '#e9ecea', trim: '#35cbb5', skin: '#8a5a3f', hair: '#1d1512', long: true },
};
const pivot = (k: Kit, mat: THREE.Material, y = 0, x = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (!k.empty) { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = true; g.add(m); } return g; };
type Tool = 'pick' | 'axe' | 'shovel' | 'welder' | 'tablet' | 'seed' | 'crate';

class Person {
  readonly root = new THREE.Group();
  private hips: THREE.Group; private torso: THREE.Group; private head: THREE.Group; private helmet: THREE.Group;
  private arm: THREE.Group[] = []; private fore: THREE.Group[] = []; private leg: THREE.Group[] = []; private shin: THREE.Group[] = [];
  private tools = {} as Record<Tool, THREE.Group>;
  readonly pos = new THREE.Vector3(); readonly fwd = new THREE.Vector3(1, 0, 0); private up = new THREE.Vector3();
  private t = Math.random() * 10; private lie = 0; private pose = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; private first = true; private speed = 0;
  constructor(readonly c: Colonist, mat: THREE.Material) {
    const L = LOOK[c.id], S = { c: L.suit, rough: 0.7 }, T = { c: L.trim, rough: 0.55 };
    this.hips = pivot(new Kit().box(0.36, 0.2, 0.25, { y: -0.08, ...S }).box(0.39, 0.07, 0.28, { y: 0.09, c: PAL.dark }), mat, 0.84);
    const tk = new Kit().box(0.44, 0.52, 0.28, { y: 0.1, b: 0.08, ...S }).box(0.47, 0.09, 0.3, { y: 0.44, ...T }).box(0.2, 0.15, 0.05, { y: 0.24, z: 0.15, c: PAL.dark }).box(0.12, 0.04, 0.06, { y: 0.31, z: 0.155, c: L.trim, glow: 0.8 });
    tk.box(0.36, 0.48, 0.18, { y: 0.14, z: -0.22, c: PAL.hull2, rough: 0.6 }).cyl(0.07, 0.07, 0.42, 10, { x: -0.1, y: 0.16, z: -0.34, ...T }).cyl(0.07, 0.07, 0.42, 10, { x: 0.1, y: 0.16, z: -0.34, ...T }).torus(0.15, 0.04, { y: 0.63, c: PAL.dark, seg: 14 });
    this.torso = pivot(tk, mat, 0.08);
    const hk = new Kit().ball(0.155, { y: 0.17, s: [0.94, 1.08, 1], c: L.skin, rough: 0.7 }).cyl(0.07, 0.08, 0.1, 8, { y: -0.02, c: L.skin }).ball(0.168, { y: 0.215, z: -0.025, s: [1, 0.92, 1], c: L.hair, rough: 0.9 }).box(0.04, 0.03, 0.02, { x: 0.055, y: 0.16, z: 0.142, c: '#15100d' }).box(0.04, 0.03, 0.02, { x: -0.055, y: 0.16, z: 0.142, c: '#15100d' }).ball(0.024, { y: 0.13, z: 0.157, d: 1, c: L.skin }).box(0.27, 0.12, 0.03, { y: 0.155, z: 0.12, b: 0.01, c: L.skin });
    if (L.long) hk.ball(0.11, { y: 0.1, z: -0.16, s: [1, 1.5, 0.8], c: L.hair, rough: 0.9 }).ball(0.07, { y: -0.03, z: -0.19, s: [0.9, 1.5, 0.8], c: L.hair, rough: 0.9 }); else hk.box(0.24, 0.05, 0.1, { y: 0.29, z: 0.08, rx: -0.25, c: L.hair, rough: 0.9 });
    this.head = pivot(hk, mat, 0.64);
    const vk = new Kit().ball(0.25, { y: 0.17, d: 3, c: L.suit, rough: 0.4, s: [0.97, 1, 1] }).ball(0.225, { y: 0.17, z: 0.062, d: 3, s: [0.92, 0.72, 0.92], c: '#ffb457', rough: 0.05, metal: 0.8 }).torus(0.2, 0.03, { y: -0.03, ...T, seg: 18 }).box(0.05, 0.05, 0.08, { x: 0.23, y: 0.26, z: 0.1, c: PAL.white, glow: 0.9 });
    this.helmet = pivot(vk, mat, 0); this.head.add(this.helmet); this.torso.add(this.head); this.hips.add(this.torso); this.root.add(this.hips);
    for (const s of [-1, 1]) {
      const a = pivot(new Kit().ball(0.1, { d: 1, ...T }).cyl(0.062, 0.075, 0.3, 8, { y: -0.3, ...S }), mat, 0.52, s * 0.29), f = pivot(new Kit().cyl(0.052, 0.062, 0.24, 8, { y: -0.25, ...S }).ball(0.07, { y: -0.29, d: 1, c: PAL.dark }), mat, -0.29);
      a.add(f); this.torso.add(a); this.arm.push(a); this.fore.push(f);
      const l = pivot(new Kit().cyl(0.075, 0.1, 0.4, 8, { y: -0.4, ...S }), mat, -0.02, s * 0.11), h = pivot(new Kit().ball(0.082, { d: 1, y: 0, ...T }).cyl(0.068, 0.078, 0.34, 8, { y: -0.34, ...S }).box(0.14, 0.1, 0.27, { y: -0.43, z: 0.045, c: PAL.dark }), mat, -0.4);
      l.add(h); this.hips.add(l); this.leg.push(l); this.shin.push(h);
    }
    const hand = this.fore[1], mk = (n: Tool, k: Kit, parent: THREE.Object3D = hand, y = -0.3) => { const g = pivot(k, mat, y); g.visible = false; parent.add(g); this.tools[n] = g; };
    const shaft = (k: Kit, l: number) => k.cyl(0.022, 0.022, l, 6, { rx: Math.PI / 2, z: l * 0.32, c: PAL.wood });
    mk('pick', shaft(new Kit(), 0.85).box(0.06, 0.5, 0.06, { y: -0.25, z: 0.68, c: PAL.steel, metal: 0.8 })); mk('axe', shaft(new Kit(), 0.8).box(0.04, 0.26, 0.17, { y: -0.2, z: 0.6, c: PAL.steel, metal: 0.8 }));
    mk('shovel', shaft(new Kit(), 0.95).box(0.2, 0.03, 0.26, { y: -0.02, z: 0.85, c: PAL.steel, metal: 0.8 })); mk('welder', new Kit().box(0.07, 0.09, 0.28, { z: 0.12, y: -0.05, c: PAL.amber }).ball(0.05, { z: 0.29, c: PAL.cyan, glow: 0.99, d: 1 }));
    mk('tablet', new Kit().box(0.3, 0.02, 0.22, { z: 0.12, rx: -0.5, c: PAL.dark }).box(0.26, 0.022, 0.18, { z: 0.125, y: 0.004, rx: -0.5, c: PAL.teal, glow: 0.8 })); mk('seed', new Kit().cone(0.09, 0.14, 8, { z: 0.08, rx: Math.PI, y: 0.05, c: PAL.leaf }));
    mk('crate', new Kit().box(0.44, 0.34, 0.36, { c: PAL.wood2, rough: 0.8 }).box(0.46, 0.05, 0.38, { y: 0.14, c: PAL.dark }), this.torso, 0.05); this.tools.crate.position.z = 0.42;
  }
  private tool(n: Tool | null) { for (const k in this.tools) this.tools[k as Tool].visible = k === n; }
  update(sim: Sim, dt: number) {
    const c = this.c, tgt = surf(sim.planet, c.pos), d = tgt.distanceTo(this.pos);
    if (this.first || d > 12) { this.pos.copy(tgt); this.first = false; } else { const k = 1 - Math.exp(-dt * 10), was = this.pos.clone(); this.pos.lerp(tgt, k); this.speed += ((dt > 0 ? was.distanceTo(this.pos) / dt : 0) - this.speed) * Math.min(1, dt * 8); }
    const hidden = c.inside > 0 && c.anim === 'rest'; this.root.visible = !hidden; if (hidden) return;
    this.up.copy(this.pos).normalize(); this.fwd.lerp(new THREE.Vector3(c.fwd.x, c.fwd.y, c.fwd.z), 1 - Math.exp(-dt * 9)); if (this.fwd.lengthSq() < 1e-4) this.fwd.set(c.fwd.x, c.fwd.y, c.fwd.z);
    this.root.position.copy(this.pos); face(this.root, this.up, this.fwd);
    const moving = c.anim === 'walk' || c.anim === 'carry'; this.t += dt * (moving ? Math.max(4, this.speed * 2.35) : 1);
    const t = this.t, s = Math.sin(t), h: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // [ombroE, cotE, ombroD, cotD, coxaE, joelhoE, coxaD, joelhoD, tronco, quadrilY, cabeça]
    let tool: Tool | null = null;
    switch (c.anim) {
      case 'walk': h[0] = s * 0.75; h[2] = -s * 0.75; h[1] = h[3] = -0.45; h[4] = -s * 0.75; h[6] = s * 0.75; h[5] = Math.max(0, Math.cos(t)) * 0.95; h[7] = Math.max(0, -Math.cos(t)) * 0.95; h[8] = 0.09; h[9] = Math.abs(Math.cos(t)) * 0.06; break;
      case 'carry': h[0] = h[2] = -0.85; h[1] = h[3] = -0.65; h[4] = -s * 0.6; h[6] = s * 0.6; h[5] = Math.max(0, Math.cos(t)) * 0.8; h[7] = Math.max(0, -Math.cos(t)) * 0.8; h[8] = -0.06; h[9] = Math.abs(Math.cos(t)) * 0.05; tool = 'crate'; break;
      case 'chop': case 'mine': { const p = (t * 1.35) % 1, w = p < 0.6 ? p / 0.6 : 1 - (p - 0.6) / 0.4, e = w * w * (3 - 2 * w); h[2] = -0.55 - e * 1.75; h[3] = -0.3 - e * 0.7; h[0] = -0.6 - e * 1.4; h[1] = -0.55 - e * 0.5; h[8] = 0.34 - e * 0.5; h[4] = -0.32; h[6] = 0.25; h[5] = 0.3; h[7] = 0.12; h[9] = -0.05; tool = c.anim === 'chop' ? 'axe' : 'pick'; break; }
      case 'dig': { const w = (Math.sin(t * 4.2) + 1) / 2; h[2] = -0.35 - w * 0.75; h[3] = -0.35; h[0] = -0.85 - w * 0.4; h[1] = -0.6; h[8] = 0.55 - w * 0.3; h[4] = -0.42; h[5] = 0.55; h[6] = 0.2; h[7] = 0.2; h[9] = -0.08; tool = 'shovel'; break; }
      case 'build': h[2] = -1.25 + Math.sin(t * 5) * 0.14; h[3] = -0.35; h[0] = -0.9; h[1] = -0.8; h[8] = 0.16 + Math.sin(t * 1.4) * 0.06; h[4] = -0.2; h[5] = 0.25; h[6] = 0.12; tool = 'welder'; break;
      case 'work': h[2] = -1.05 + Math.sin(t * 6) * 0.25; h[3] = -0.6; h[0] = -1.05 - Math.sin(t * 6 + 1.4) * 0.25; h[1] = -0.6; h[8] = 0.12; break;
      case 'plant': h[2] = -1.05 + Math.sin(t * 3.4) * 0.3; h[3] = -0.25; h[0] = -0.5; h[1] = -0.7; h[8] = 0.55; h[4] = -1.35; h[5] = 1.75; h[6] = 0.12; h[7] = 1.6; h[9] = -0.37; h[10] = -0.2; tool = 'seed'; break;
      case 'inspect': h[2] = -0.9; h[3] = -0.95; h[0] = -0.75 + Math.sin(t * 2.6) * 0.12; h[1] = -1.05; h[8] = 0.12 + Math.sin(t * 0.7) * 0.05; h[10] = 0.3 + Math.sin(t * 0.5) * 0.12; tool = 'tablet'; break;
      case 'down': break;
      default: h[0] = 0.05 + Math.sin(t * 1.4) * 0.03; h[2] = 0.05 - Math.sin(t * 1.4) * 0.03; h[1] = h[3] = -0.15; h[8] = Math.sin(t * 1.4) * 0.015; h[10] = Math.sin(t * 0.45) * 0.08; this.head.rotation.y = Math.sin(t * 0.33) * 0.55;
    }
    if (c.anim !== 'idle') this.head.rotation.y *= 0.85;
    const k = 1 - Math.exp(-dt * 14), P = this.pose; for (let i = 0; i < 11; i++) P[i] += (h[i] - P[i]) * k;
    this.arm[0].rotation.x = P[0]; this.fore[0].rotation.x = P[1]; this.arm[1].rotation.x = P[2]; this.fore[1].rotation.x = P[3]; this.arm[0].rotation.z = -0.1; this.arm[1].rotation.z = 0.1;
    this.leg[0].rotation.x = P[4]; this.shin[0].rotation.x = P[5]; this.leg[1].rotation.x = P[6]; this.shin[1].rotation.x = P[7]; this.torso.rotation.x = P[8]; this.head.rotation.x = P[10] - P[8] * 0.6; this.hips.position.y = 0.88 + P[9];
    this.lie += ((c.anim === 'down' ? 1 : 0) - this.lie) * k; if (this.lie > 0.01) { this.root.rotateX(-this.lie * 1.5); this.root.position.addScaledVector(this.up, this.lie * 0.22); }
    this.tool(tool); this.helmet.visible = !sim.helmetsOff;
  }
}
/** Alex e Maya: corpo articulado, ferramentas e capacetes que saem quando o ar permite. */
export class PeopleView {
  readonly group = new THREE.Group(); readonly list: Person[];
  constructor(private sim: Sim, mat: ModelMat) { this.list = sim.s.colonists.map((c) => new Person(c, mat)); for (const p of this.list) this.group.add(p.root); }
  update(dt: number) { for (const p of this.list) p.update(this.sim, dt); }
  get(id: string) { return this.list.find((p) => p.c.id === id)!; }
}
