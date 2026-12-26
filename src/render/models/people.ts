import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import type { Colonist } from '../../sim/state';
import { STAGES, type Stage } from '../../data/people';
import { stage } from '../../sim/systems/population';
import { inTeam } from '../../sim/systems/rescue';
import { iceLift } from '../../sim/systems/frost';
import { LIFE, aged } from '../../data/life';
import { LEAD } from '../../data/mayor';
import { hash01 } from '../../core/rng';
import { face, surf } from '../geo';
import { U } from '../shared';
import { B, SIZE, makeBody, type Rig } from './body';
import { hatKit } from './hats';
import { Kit, PAL } from './kit';
import type { ModelMat } from './material';

type Tool = 'pick' | 'axe' | 'shovel' | 'welder' | 'tablet' | 'seed' | 'crate' | 'flask' | 'cane' | 'hose' | 'oar';
const mesh = (k: Kit, mat: THREE.Material) => { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = true; return m; };
const shaft = (k: Kit, l: number) => k.cyl(0.018, 0.018, l, 6, { rx: Math.PI / 2, z: l * 0.32, c: PAL.wood });
const TOOLS: Record<Tool, () => Kit> = {
  pick: () => shaft(new Kit(), 0.62).box(0.04, 0.4, 0.045, { y: -0.2, z: 0.48, c: PAL.steel, metal: 0.8 }), axe: () => shaft(new Kit(), 0.58).box(0.026, 0.2, 0.13, { y: -0.16, z: 0.45, c: PAL.steel, metal: 0.8 }),
  shovel: () => shaft(new Kit(), 0.8).box(0.16, 0.022, 0.22, { y: -0.02, z: 0.68, c: PAL.steel, metal: 0.8 }), welder: () => new Kit().box(0.055, 0.075, 0.24, { z: 0.1, y: -0.04, c: PAL.amber }).ball(0.04, { z: 0.24, c: PAL.cyan, glow: 0.99, d: 1 }),
  oar: () => new Kit().cyl(0.016, 0.016, 1.3, 7, { y: -0.75, z: 0.06, rz: 0.5, c: '#c79a63' }).box(0.17, 0.4, 0.024, { x: 0.36, y: -0.98, z: 0.06, rz: 0.5, c: '#e2683c' }),
  cane: () => new Kit().cyl(0.013, 0.016, 0.86, 7, { y: -0.8, z: 0.05, c: '#7a5236' }).torus(0.05, 0.015, { rx: 0, ry: Math.PI / 2, arc: Math.PI, y: 0.06, z: 0.1, seg: 12, c: '#7a5236' }).cyl(0.019, 0.019, 0.03, 7, { y: -0.81, z: 0.05, c: '#2b3338' }), hose: () => new Kit().cyl(0.03, 0.045, 0.34, 10, { rx: Math.PI / 2, z: 0.14, c: PAL.brass, metal: 0.8, rough: 0.3 }).cyl(0.05, 0.05, 0.08, 10, { rx: Math.PI / 2, z: 0.0, c: '#c8493f' }).torus(0.05, 0.012, { rx: 0, z: 0.31, c: PAL.dark, seg: 12 }),
  tablet: () => new Kit().box(0.26, 0.016, 0.19, { z: 0.1, rx: -0.5, c: PAL.dark }).box(0.23, 0.018, 0.16, { z: 0.104, y: 0.004, rx: -0.5, c: PAL.teal, glow: 0.8 }), seed: () => new Kit().cone(0.07, 0.12, 8, { z: 0.06, rx: Math.PI, y: 0.04, c: PAL.leaf }),
  crate: () => new Kit().box(0.4, 0.3, 0.32, { c: PAL.wood2, rough: 0.8 }).box(0.42, 0.045, 0.34, { y: 0.13, c: PAL.dark }), flask: () => new Kit().cone(0.045, 0.11, 10, { y: -0.03, z: 0.05, c: PAL.cyan, glow: 0.35, rough: 0.1 }).cyl(0.014, 0.014, 0.05, 8, { y: 0.06, z: 0.05, c: PAL.white, rough: 0.1 }),
};
const geoCache = new Map<string, THREE.BufferGeometry>();
const shared = (key: string, f: () => Kit) => { let g = geoCache.get(key); if (!g) geoCache.set(key, (g = f().geo())); return g; };
// Capacete de vidro: só o reflexo da borda aparece, e o rosto fica à vista.
const glass = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uSun: U.uSun, uSunColor: U.uSunColor, uSky: U.uSky },
  vertexShader: 'varying vec3 n, v, w; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); w = normalize(mat3(modelMatrix) * normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying vec3 n, v, w; uniform vec3 uSun, uSunColor, uSky; void main() { float f = pow(max(1.0 - abs(dot(normalize(n), v)), 0.0), 2.4); vec3 r = reflect(-v, normalize(n)); float s = pow(max(0.0, dot(normalize(w), normalize(uSun))), 40.0); gl_FragColor = vec4(uSky * (0.35 + f * 0.9) + uSunColor * s * 1.4 + vec3(0.12) * max(0.0, r.y), 0.07 + f * 0.62 + s * 0.6); }',
});

const PI = Math.PI;
const E = { shL: 0, elL: 1, shR: 2, elR: 3, thL: 4, knL: 5, thR: 6, knR: 7, spine: 8, y: 9, head: 10, outL: 11, outR: 12, twist: 13, yaw: 14, pitch: 15, splay: 16, sway: 17, nod: 18 };
const NP = 19;

export class Person {
  readonly root = new THREE.Group(); readonly pos = new THREE.Vector3(); readonly fwd = new THREE.Vector3(1, 0, 0);
  private rig!: Rig; private stage!: Stage; private helmet!: THREE.Group; private hat: THREE.Mesh | null = null; private look!: Colonist['look']; private tools = new Map<Tool, THREE.Mesh>(); private ball: THREE.Mesh | null = null; private up = new THREE.Vector3(); private n: number;
  t: number; private lie = 0; private pose = new Array<number>(NP).fill(0); private first = true; private speed = 0; private blink = 2; /** Em serviço no resgate e em cima do patinete. */ duty = false; ride = false; /** Pose imposta por quem desenha, no lugar da que a simulação pede. */ as: Colonist['anim'] | null = null; bare = false; /** Força o capacete a aparecer ou a sumir, onde o ar não é o do planeta. */ seal: boolean | null = null; private h = new Array<number>(NP).fill(0); size = 1;
  constructor(readonly c: Colonist, private mat: THREE.Material) { let n = 7; for (const x of c.id) n = (n * 31 + x.charCodeAt(0)) >>> 0; this.n = n; this.t = hash01(n, 1) * 10; this.build(stage(c)); }
  private now() { return aged(this.c.look, this.c.years ?? 0); }
  private gear: THREE.Group | null = null; private sash: THREE.Mesh | null = null;
  /** Faixa de quem lidera a vila, do ombro ao quadril. */
  private belt(on: boolean, c: string) { if (this.sash) { this.sash.visible = on; if (!on || this.sash.userData.c === c) return; this.sash.removeFromParent(); this.sash = null; } if (!on) return; const f = this.rig.f, m = new THREE.Mesh(shared('sash' + c, () => new Kit().torus(0.235, 0.022, { rx: PI / 2, ry: 0.86, y: 0.045, s: [1, 0.62, 2], c, rough: 0.8, seg: 34 }).ball(0.036, { x: 0.12, y: -0.09, z: 0.125, s: [1, 1, 0.5], c: '#ffd24a', metal: 0.7, d: 2 })), this.mat); m.scale.set(f.girth, 1, f.girth * 1.04); m.userData.c = c; m.castShadow = true; this.rig.bones[B.chest].add(m); this.sash = m; }
  /** Capacete vermelho e faixa refletiva de quem está em serviço no resgate. */
  private dress(on: boolean) {
    if (this.gear) { this.gear.visible = on; return; } if (!on) return; const g = (this.gear = new THREE.Group()), hs = this.rig.f.head, f = this.rig.f, hat = new THREE.Mesh(shared('rhat', () => hatKit('helmet', 2, false).ball(0.02, { y: 0.225, z: 0.135, c: '#fff6d8', glow: 0.99, d: 1 })), this.mat); hat.scale.setScalar(hs * 1.03); this.rig.bones[B.head].add(hat);
    const v = new THREE.Mesh(shared('rvest', () => new Kit().torus(0.175, 0.022, { y: 0.02, s: [1, 0.74, 1.5], c: '#ffcf3f', glow: 0.55, seg: 22 }).torus(0.172, 0.02, { y: 0.14, s: [1, 0.74, 1.5], c: '#ff5a3c', glow: 0.25, seg: 22 }).box(0.09, 0.09, 0.02, { y: 0.06, z: 0.134, c: '#f4f7f5' }).box(0.022, 0.066, 0.024, { y: 0.072, z: 0.137, c: '#d8453a' }).box(0.066, 0.022, 0.024, { y: 0.094, z: 0.137, c: '#d8453a' })), this.mat); v.scale.set(f.girth, 1, f.girth * 1.04); this.rig.bones[B.chest].add(v); g.userData.m = [hat, v];
  }
  private build(st: Stage) {
    if (this.rig) { this.rig.mesh.geometry.dispose(); this.rig.mesh.skeleton.dispose(); this.hat?.geometry.dispose(); this.hat = null; this.root.clear(); this.tools.clear(); this.ball = null; }
    this.stage = st; this.look = this.now(); this.gear = null; this.sash = null; this.rig = makeBody(this.look, st, { girth: 0.95 + hash01(this.n, 2) * 0.13, sh: 0.95 + hash01(this.n, 3) * 0.1 }, this.mat); this.root.add(this.rig.mesh);
    const hs = this.rig.f.head, r = 0.175 * hs + 0.012; this.helmet = new THREE.Group(); this.helmet.position.y = 0.118 * hs;
    const g = new THREE.Mesh(shared('bubble', () => new Kit().ball(1, { d: 4 })), glass); g.scale.setScalar(r); g.renderOrder = 5;
    const rim = mesh(new Kit().torus(r * 0.66, 0.02, { y: -r * 0.76, c: this.c.look.trim, seg: 22, rough: 0.45 }).box(0.03, 0.045, 0.05, { x: r * 0.98, y: -0.02, c: PAL.dark }).box(0.03, 0.045, 0.05, { x: -r * 0.98, y: -0.02, c: PAL.dark }).ball(0.012, { x: r, y: 0.015, z: 0.028, c: PAL.white, glow: 0.9, d: 1 }).ball(0.012, { x: -r, y: 0.015, z: 0.028, c: PAL.white, glow: 0.9, d: 1 }), this.mat);
    this.helmet.add(g, rim); this.rig.bones[B.head].add(this.helmet);
    const w = this.c.look.fit; if (w?.hat && st !== 'baby') { this.hat = mesh(hatKit(w.hat, w.h, ['curly', 'bun', 'long', 'bob'].includes(this.c.look.style)), this.mat); this.hat.scale.setScalar(hs); this.rig.bones[B.head].add(this.hat); }
  }
  private tool(n: Tool | null) {
    for (const [k, m] of this.tools) m.visible = k === n; if (!n || this.tools.has(n)) return;
    const m = new THREE.Mesh(shared(n, TOOLS[n]), this.mat); m.castShadow = true;
    if (n === 'crate') { m.position.set(0, this.rig.f.torso * -0.28, 0.33); this.rig.bones[B.chest].add(m); } else { m.position.y = -this.rig.f.arm * 0.53; this.rig.bones[B.foreR].add(m); }
    this.tools.set(n, m);
  }
  /** Bola de quem brinca: quica diante do corpo. */
  private toy(y: number | null, z = 0.34) { if (y === null) { if (this.ball) this.ball.visible = false; return; } if (!this.ball) { this.ball = new THREE.Mesh(shared('toy', () => new Kit().ball(0.1, { c: '#ffcf3f', d: 2, rough: 0.5 }).torus(0.1, 0.012, { c: '#ff6f91', seg: 20 }).torus(0.1, 0.012, { rx: 0, c: '#5aa9ff', seg: 20 })), this.mat); this.ball.castShadow = true; this.root.add(this.ball); } this.ball.visible = true; this.ball.position.set(0, y, z); this.ball.rotation.x += 0.12; }

  update(sim: Sim, dt: number) {
    const c = this.c, st = stage(c); if (st !== this.stage || this.now() !== this.look) this.build(st);
    const tgt = surf(sim.planet, c.pos, c.up ?? iceLift(sim, c.pos)), d = tgt.distanceTo(this.pos);
    if (this.first || d > 12) { this.pos.copy(tgt); this.first = false; } else { const k = 1 - Math.exp(-dt * 10), px = this.pos.x, py = this.pos.y, pz = this.pos.z; this.pos.lerp(tgt, k); this.speed += ((dt > 0 ? Math.hypot(this.pos.x - px, this.pos.y - py, this.pos.z - pz) / dt : 0) - this.speed) * Math.min(1, dt * 8); }
    const hidden = c.inside > 0 && c.anim === 'rest'; this.root.visible = !hidden; if (hidden) return;
    this.up.copy(this.pos).normalize(); this.fwd.lerp(F.set(c.fwd.x, c.fwd.y, c.fwd.z), 1 - Math.exp(-dt * 9)); if (this.fwd.lengthSq() < 1e-4) this.fwd.copy(F);
    const i = st === 'elder' ? 3 : STAGES.findIndex((s) => s.id === st), a = STAGES[i].from, b = STAGES[i + 1]?.from ?? a + 1, grow = Math.min(1, (c.grow - a) / (b - a)), [s0, s1] = SIZE[st];
    this.size = (s0 + (s1 - s0) * grow) * (st === 'adult' || st === 'elder' ? 0.96 + hash01(this.n, 4) * 0.09 : 1);
    this.root.position.copy(this.pos); face(this.root, this.up, this.fwd); this.root.scale.setScalar(this.size);
    this.animate(sim, dt, st);
  }
  /** Desenha a pessoa em um piso plano, fora do planeta: usado dentro dos prédios. */
  place(sim: Sim, dt: number, x: number, y: number, z: number, fx: number, fz: number, anim: Colonist['anim'], pace: number) {
    const c = this.c, st = stage(c); if (st !== this.stage || this.now() !== this.look) this.build(st); this.up.set(0, 1, 0); this.root.visible = true; this.as = anim; this.bare = true; this.speed = pace; if (this.first) { this.fwd.set(fx, 0, fz); this.first = false; } this.fwd.lerp(F.set(fx, 0, fz), 1 - Math.exp(-dt * 10)); if (this.fwd.lengthSq() < 1e-4) this.fwd.copy(F);
    const i = st === 'elder' ? 3 : STAGES.findIndex((s) => s.id === st), a = STAGES[i].from, b = STAGES[i + 1]?.from ?? a + 1, grow = Math.min(1, (c.grow - a) / (b - a)), [s0, s1] = SIZE[st]; this.size = (s0 + (s1 - s0) * grow) * (st === 'adult' || st === 'elder' ? 0.96 + hash01(this.n, 4) * 0.09 : 1);
    this.pos.set(x, y, z); this.root.position.copy(this.pos); face(this.root, this.up, this.fwd); this.root.scale.setScalar(this.size); this.animate(sim, dt, st);
  }
  private animate(sim: Sim, dt: number, st: Stage) {
    const real = this.c, c = this.as ? { ...real, anim: this.as } : real, rig = this.rig, f = rig.f, h = this.h; h.fill(0);
    const moving = c.anim === 'walk' || c.anim === 'carry' || c.anim === 'crawl' || c.anim === 'bear', elder = st === 'elder', leg = f.hip * this.size; this.t += dt * (moving ? Math.max(3, (this.speed * (st === 'baby' ? 1.5 : 2.05)) / Math.max(0.24, leg)) * 0.9 : 1);
    { const k = c.task?.kind; this.duty = !!k && (k === 'aid' || k === 'douse' || k === 'pump' || k === 'seek' || k === 'drill') && inTeam(sim, c); this.ride = this.duty && k !== 'drill' && c.anim === 'walk'; }
    const t = this.t, s = Math.sin(t), co = Math.cos(t); let tool: Tool | null = null, ground: 'feet' | 'sit' | 'crawl' = 'feet', ballY: number | null = null, air = 0, ph = NaN;
    h[E.outL] = 0.07; h[E.outR] = 0.07;
    switch (c.anim) {
      case 'walk': case 'carry': case 'bear': {
        if (this.ride) { h[E.thL] = -0.32; h[E.thR] = 0.12; h[E.knL] = 0.5; h[E.knR] = 0.36; h[E.spine] = 0.2; h[E.shL] = h[E.shR] = -0.92; h[E.elL] = h[E.elR] = -0.35; h[E.outL] = h[E.outR] = 0.12; h[E.nod] = -0.12; h[E.twist] = Math.sin(t * 0.5) * 0.05; air = 0.23; break; }
        const q = c.anim === 'carry' ? 0.8 : 1, hop = st === 'child' ? 1.15 : 1; h[E.thL] = -s * 0.58 * q * hop - 0.1; h[E.thR] = s * 0.58 * q * hop - 0.1; h[E.knL] = 0.14 + Math.max(0, co) * 0.98 * q; h[E.knR] = 0.14 + Math.max(0, -co) * 0.98 * q; h[E.sway] = co * 0.03; h[E.spine] = 0.07; h[E.twist] = s * 0.13;
        if (c.anim === 'carry') { h[E.shL] = h[E.shR] = -0.78; h[E.elL] = h[E.elR] = -0.72; h[E.spine] = -0.04; h[E.outL] = h[E.outR] = 0.12; h[E.twist] = 0; if (st !== 'child') tool = 'crate'; else { h[E.shR] = s * 0.4; h[E.elR] = -0.3; } }
        else if (c.anim === 'bear') { h[E.shL] = h[E.shR] = -0.5; h[E.elL] = h[E.elR] = -0.42; h[E.outL] = h[E.outR] = 0.1; h[E.spine] = 0.12; h[E.twist] = 0; }
        else { h[E.shL] = s * 0.62; h[E.shR] = -s * 0.62; h[E.elL] = -0.35 - Math.max(0, -s) * 0.45; h[E.elR] = -0.35 - Math.max(0, s) * 0.45; }
        ph = t; break;
      }
      case 'chop': case 'mine': { const p = (t * 1.35) % 1, w = p < 0.6 ? p / 0.6 : 1 - (p - 0.6) / 0.4, e = w * w * (3 - 2 * w); h[E.shR] = -0.5 - e * 1.9; h[E.elR] = -0.3 - e * 0.75; h[E.shL] = -0.65 - e * 1.5; h[E.elL] = -0.6 - e * 0.55; h[E.outL] = -0.18; h[E.spine] = 0.4 - e * 0.55; h[E.twist] = -0.2 + e * 0.35; h[E.thL] = -0.42; h[E.thR] = 0.18; h[E.knL] = 0.45; h[E.knR] = 0.3; tool = c.anim === 'chop' ? 'axe' : 'pick'; break; }
      case 'dig': { const w = (Math.sin(t * 4.2) + 1) / 2; h[E.shR] = -0.3 - w * 0.85; h[E.elR] = -0.35; h[E.shL] = -0.85 - w * 0.45; h[E.elL] = -0.55; h[E.outL] = -0.15; h[E.spine] = 0.6 - w * 0.35; h[E.twist] = 0.25 - w * 0.4; h[E.thL] = -0.6; h[E.knL] = 0.75; h[E.thR] = -0.05; h[E.knR] = 0.5; tool = 'shovel'; break; }
      case 'build': h[E.shR] = -1.2 + Math.sin(t * 5) * 0.14; h[E.elR] = -0.4; h[E.shL] = -0.85; h[E.elL] = -0.85; h[E.spine] = 0.18 + Math.sin(t * 1.4) * 0.06; h[E.thL] = -0.35; h[E.knL] = 0.42; h[E.thR] = 0.08; h[E.knR] = 0.12; h[E.twist] = Math.sin(t * 0.8) * 0.12; tool = 'welder'; break;
      case 'work': h[E.shR] = -0.95 + Math.sin(t * 6) * 0.18; h[E.elR] = -0.7; h[E.shL] = -0.95 - Math.sin(t * 6 + 1.4) * 0.18; h[E.elL] = -0.7; h[E.spine] = 0.14; h[E.nod] = 0.18; h[E.sway] = Math.sin(t * 0.9) * 0.02; if (c.task?.kind === 'study') tool = 'flask'; break;
      case 'plant': h[E.shR] = -1.0 + Math.sin(t * 3.4) * 0.3; h[E.elR] = -0.3; h[E.shL] = -0.45; h[E.elL] = -0.85; h[E.spine] = 0.5; h[E.thL] = -1.45; h[E.knL] = 1.6; h[E.thR] = -0.12; h[E.knR] = 1.75; h[E.nod] = -0.12; tool = 'seed'; break;
      case 'pick': h[E.shR] = -0.75 + Math.sin(t * 5) * 0.28; h[E.elR] = -0.2; h[E.shL] = -0.6; h[E.elL] = -0.7; h[E.spine] = 0.62; h[E.thL] = -1.7; h[E.knL] = 2.05; h[E.thR] = -1.35; h[E.knR] = 2.0; h[E.splay] = 0.22; h[E.nod] = -0.2; break;
      case 'inspect': h[E.shR] = -0.75; h[E.elR] = -1.0; h[E.shL] = -0.65 + Math.sin(t * 2.6) * 0.12; h[E.elL] = -1.1; h[E.outL] = -0.1; h[E.spine] = 0.08 + Math.sin(t * 0.7) * 0.05; h[E.nod] = 0.28 + Math.sin(t * 0.5) * 0.1; tool = 'tablet'; break;
      case 'crawl': { ground = 'crawl'; h[E.pitch] = 1.32; const w = s * 0.42; h[E.shL] = -1.3 - w; h[E.shR] = -1.3 + w; h[E.elL] = h[E.elR] = -0.12; h[E.thL] = -1.32 + w * 0.8; h[E.thR] = -1.32 - w * 0.8; h[E.knL] = 1.42 - Math.max(0, w) * 0.4; h[E.knR] = 1.42 - Math.max(0, -w) * 0.4; h[E.nod] = -1.2; h[E.sway] = s * 0.02; break; }
      case 'sit': ground = 'sit'; h[E.thL] = h[E.thR] = -1.42; h[E.knL] = 0.55; h[E.knR] = 0.75; h[E.splay] = 0.42; h[E.spine] = 0.16 + Math.sin(t * 1.3) * 0.05; h[E.shL] = -0.85 + Math.sin(t * 4.1) * 0.3; h[E.shR] = -0.85 + Math.sin(t * 4.1 + 1.9) * 0.3; h[E.elL] = h[E.elR] = -0.6; h[E.nod] = (st === 'baby' ? -0.18 : 0.12) + Math.sin(t * 0.8) * 0.2; h[E.yaw] = Math.sin(t * 0.5) * 0.4; break;
      case 'jump': { const p = (t * 1.5) % 1, u = p < 0.7 ? Math.sin((p / 0.7) * Math.PI) : 0, sq = p >= 0.7 ? Math.sin(((p - 0.7) / 0.3) * Math.PI) : 0; air = u * 0.26; h[E.thL] = h[E.thR] = -0.25 - sq * 0.65 - u * 0.25; h[E.knL] = h[E.knR] = 0.35 + sq * 1.05 + u * 0.4; h[E.shL] = h[E.shR] = -0.2 - u * 0.5; h[E.outL] = h[E.outR] = 0.5 + u * 1.5; h[E.elL] = h[E.elR] = -0.35; h[E.spine] = sq * 0.3; h[E.nod] = -u * 0.2; break; }
      case 'ball': { const p = (t * 1.25) % 1, q = Math.abs(Math.sin(p * Math.PI)); ballY = 0.1 + (1 - q) * f.hip * 0.95; h[E.shR] = -0.95 + (1 - q) * -0.12 + q * 0.3; h[E.elR] = -0.35 - (1 - q) * 0.35; h[E.shL] = -0.5; h[E.elL] = -0.6; h[E.spine] = 0.22; h[E.thL] = -0.32; h[E.thR] = -0.22; h[E.knL] = 0.5 + q * 0.15; h[E.knR] = 0.4 + q * 0.15; h[E.nod] = 0.25; break; }
      case 'wave': h[E.shR] = -0.3; h[E.outR] = 2.5 + Math.sin(t * 7) * 0.28; h[E.elR] = -0.25; h[E.shL] = 0.05; h[E.elL] = -0.25; h[E.sway] = Math.sin(t * 3.5) * 0.03; h[E.nod] = -0.08; break;
      case 'dance': {
        // Quatro passos que se revezam: roda de braços, palmas no alto, gingado e giro. Cada pessoa no seu tempo.
        const b = t * 4.6, bar = Math.floor(b / 25.13 + this.n * 0.37) % 4, w = Math.sin(b), u = Math.abs(Math.sin(b)); air = u * 0.05; h[E.sway] = w * 0.075; h[E.thL] = -Math.max(0, w) * 0.62; h[E.knL] = Math.max(0, w) * 0.95; h[E.thR] = -Math.max(0, -w) * 0.62; h[E.knR] = Math.max(0, -w) * 0.95; h[E.nod] = -0.1 + u * 0.08;
        if (bar === 0) { h[E.outL] = 1.1 + w * 0.45; h[E.outR] = 1.1 - w * 0.45; h[E.elL] = h[E.elR] = -0.7; h[E.twist] = w * 0.3; }
        else if (bar === 1) { h[E.shL] = h[E.shR] = -2.5; h[E.outL] = h[E.outR] = 0.12 + u * 0.32; h[E.elL] = h[E.elR] = -0.55; h[E.spine] = -0.05; }
        else if (bar === 2) { h[E.shL] = -0.7 + w * 0.7; h[E.shR] = -0.7 - w * 0.7; h[E.elL] = h[E.elR] = -1.35; h[E.outL] = h[E.outR] = 0.3; h[E.twist] = -w * 0.42; h[E.spine] = 0.08; }
        else { h[E.outL] = 0.45 + u * 0.2; h[E.shL] = -0.6; h[E.elL] = -1.7; h[E.outR] = 2.3 + w * 0.3; h[E.elR] = -0.4; h[E.twist] = w * 0.35; } break; }
      case 'talk': { // conversa: uma mão explica, a outra concorda
        const w = Math.sin(t * 2.3 + this.n), q = Math.max(0, Math.sin(t * 0.9 + this.n)); h[E.shR] = -0.55 - q * 0.35 + w * 0.16; h[E.elR] = -1.15 + w * 0.32; h[E.outR] = 0.2 + q * 0.25; h[E.shL] = -0.25 - (1 - q) * 0.4 - w * 0.12; h[E.elL] = -0.9 - w * 0.3 * (1 - q); h[E.outL] = 0.14; h[E.spine] = 0.05 + Math.sin(t * 1.3) * 0.03; h[E.nod] = 0.02 + Math.sin(t * 3.1) * 0.1; h[E.yaw] = Math.sin(t * 0.8) * 0.16; h[E.sway] = Math.sin(t * 0.55) * 0.03; h[E.thL] = -0.08; h[E.knL] = 0.14; break; }
      case 'spray': { const w = Math.sin(t * 1.7 + this.n) * 0.2; h[E.shR] = -1.12; h[E.elR] = -0.42; h[E.shL] = -1.28; h[E.elL] = -0.75; h[E.outL] = -0.3; h[E.outR] = -0.06; h[E.spine] = 0.16 + Math.sin(t * 13) * 0.012; h[E.twist] = w; h[E.thL] = -0.42; h[E.knL] = 0.4; h[E.thR] = 0.26; h[E.knR] = 0.2; tool = 'hose'; break; }
      case 'tell': { // conta sentada, com as mãos desenhando no ar
        const w = Math.sin(t * 1.9 + this.n), q = Math.max(0, Math.sin(t * 0.7)); ground = 'sit'; h[E.thL] = h[E.thR] = -1.42; h[E.knL] = 0.6; h[E.knR] = 0.7; h[E.splay] = 0.4; h[E.spine] = 0.08 + q * 0.12; h[E.shL] = -0.9 - q * 0.7 + w * 0.25; h[E.shR] = -0.9 - q * 0.7 - w * 0.25; h[E.outL] = h[E.outR] = 0.25 + q * 0.7; h[E.elL] = -0.8 + w * 0.2; h[E.elR] = -0.8 - w * 0.2; h[E.nod] = -0.05 + Math.sin(t * 2.6) * 0.09; h[E.yaw] = Math.sin(t * 0.6) * 0.5; break; }
      case 'clap': { const w = Math.max(0, Math.sin(t * 9.5)); h[E.shL] = h[E.shR] = -1.05; h[E.elL] = h[E.elR] = -1.05; h[E.outL] = h[E.outR] = -0.32 + w * 0.3; h[E.nod] = -0.08 + w * 0.05; h[E.sway] = Math.sin(t * 2.4) * 0.03; h[E.knL] = h[E.knR] = 0.1; break; }
      case 'skate': { // passada comprida: empurra com uma perna, desliza na outra
        const w = Math.sin(t * 3.1), q = Math.cos(t * 3.1); h[E.spine] = 0.42; h[E.nod] = -0.32; h[E.thL] = -0.55 + w * 0.42; h[E.thR] = -0.55 - w * 0.42; h[E.knL] = 0.75 + q * 0.3; h[E.knR] = 0.75 - q * 0.3; h[E.sway] = w * 0.13; h[E.splay] = 0.1 + Math.abs(w) * 0.16; h[E.shL] = -0.1 - w * 0.8; h[E.shR] = -0.1 + w * 0.8; h[E.elL] = h[E.elR] = -0.7; h[E.twist] = w * 0.2; h[E.outL] = h[E.outR] = 0.3; break; }
      case 'spin': h[E.outL] = h[E.outR] = 0.35; h[E.shL] = h[E.shR] = -2.6; h[E.elL] = h[E.elR] = -0.45; h[E.thL] = -0.5; h[E.knL] = 1.0; h[E.spine] = -0.05; this.fwd.applyAxisAngle(this.up, dt * 9); break;
      case 'paddle': { const w = Math.sin(t * 2.6 + (this.n % 2) * 3.14), q = Math.cos(t * 2.6 + (this.n % 2) * 3.14); ground = 'sit'; h[E.thL] = h[E.thR] = -1.38; h[E.knL] = 0.5; h[E.knR] = 0.6; h[E.splay] = 0.2; h[E.spine] = 0.18 + w * 0.2; h[E.twist] = w * 0.45; h[E.shL] = -1.15 + q * 0.35; h[E.shR] = -1.15 - q * 0.35; h[E.elL] = -0.55; h[E.elR] = -0.55; h[E.outL] = 0.1 + Math.max(0, w) * 0.4; h[E.outR] = 0.1 + Math.max(0, -w) * 0.4; tool = 'oar'; break; }
      case 'soak': ground = 'sit'; air = -0.34 * f.limb; h[E.thL] = h[E.thR] = -1.35; h[E.knL] = 0.35 + Math.sin(t * 0.9) * 0.12; h[E.knR] = 0.35 - Math.sin(t * 0.9) * 0.12; h[E.splay] = 0.16; h[E.spine] = -0.24; h[E.outL] = h[E.outR] = 0.85; h[E.shL] = h[E.shR] = 0.12 + Math.sin(t * 0.7) * 0.05; h[E.elL] = h[E.elR] = -0.35; h[E.nod] = -0.14 + Math.sin(t * 0.35) * 0.05; h[E.yaw] = Math.sin(t * 0.22 + this.n) * 0.4; break;
      case 'down': break;
      default: { // em pé: respira, troca o peso de perna, olha em volta
        const w = Math.sin(t * 0.38); h[E.shL] = 0.04 + Math.sin(t * 1.4) * 0.03; h[E.shR] = 0.04 - Math.sin(t * 1.4) * 0.03; h[E.elL] = -0.2; h[E.elR] = -0.24; h[E.spine] = 0.015 + Math.sin(t * 1.4) * 0.014; h[E.sway] = w * 0.03; h[E.thL] = -Math.max(0, w) * 0.16; h[E.knL] = Math.max(0, w) * 0.3; h[E.thR] = -Math.max(0, -w) * 0.16; h[E.knR] = Math.max(0, -w) * 0.3; h[E.nod] = -0.08 + Math.sin(t * 0.45) * 0.07; h[E.yaw] = Math.sin(t * 0.33 + this.n) * 0.55;
      }
    }
    // Idade: costas um pouco curvas, passo curto e a bengala na mão direita.
    if (elder && c.anim !== 'down') { h[E.spine] += 0.1; h[E.nod] -= 0.06; if (c.anim === 'walk') { h[E.thL] *= 0.72; h[E.thR] *= 0.72; } if ((c.anim === 'walk' || c.anim === 'idle' || c.anim === 'talk') && !tool) { tool = 'cane'; const q = c.anim === 'walk' ? -0.28 - Math.max(0, s) * 0.3 : -0.3; h[E.shR] = q; h[E.elR] = -0.42; h[E.outR] = 0.16; } }
    { const on = this.duty; if (on || this.gear) { this.dress(on); for (const m of this.gear!.userData.m as THREE.Mesh[]) m.visible = on; if (on && this.hat) this.hat.visible = false; } }
    { const o = sim.s.mayor.on, on = o?.id === real.id; if (on || this.sash) this.belt(on, on ? LEAD[o!.k].c : '#ffb648'); }
    // Machucado: manca, com uma perna mais curta no passo.
    if (c.hurt && moving) { h[E.sway] += Math.max(0, s) * 0.09; h[E.thR] *= 0.55; h[E.spine] += 0.07; }
    // Doente: ombros caídos e, parado, uma tosse de tempos em tempos.
    if (c.sick && c.anim !== 'down') { h[E.spine] += 0.13; h[E.nod] += 0.16; const p = (t * 0.22 + hash01(this.n, 5)) % 1; if (!moving && c.anim === 'idle' && p < 0.2) { const q = Math.abs(Math.sin(t * 9)) * 0.12; h[E.shR] = -0.95; h[E.elR] = -1.85; h[E.outR] = -0.28; h[E.spine] += 0.12 + q; h[E.nod] += 0.1 + q; } }

    const k = 1 - Math.exp(-dt * 13), P = this.pose, bn = rig.bones; for (let i = 0; i < NP; i++) P[i] += (h[i] - P[i]) * k;
    const legs = moving && !this.ride && !Number.isNaN(ph) ? h : P; // o passo segue o chão sem atraso
    bn[B.armL].rotation.set(P[E.shL], 0, -P[E.outL]); bn[B.armR].rotation.set(P[E.shR], 0, P[E.outR]); bn[B.foreL].rotation.x = P[E.elL]; bn[B.foreR].rotation.x = P[E.elR];
    const thL = legs[E.thL], thR = legs[E.thR], knL = legs[E.knL], knR = legs[E.knR], pit = P[E.pitch], sp = P[E.splay];
    bn[B.legL].rotation.set(thL, 0, -sp); bn[B.legR].rotation.set(thR, 0, sp); bn[B.shinL].rotation.x = knL; bn[B.shinR].rotation.x = knR;
    // Pés acompanham o chão, com a ponta caindo quando a perna vai para trás.
    const ft = (th: number, kn: number) => (ground === 'crawl' ? 0.5 : ground === 'sit' ? 0.1 : -(th + kn + pit) * 0.92 + (moving ? Math.max(0, kn - 0.35) * 0.55 - Math.max(0, -th - 0.35) * 0.45 : 0)); bn[B.footL].rotation.x = ft(thL, knL); bn[B.footR].rotation.x = ft(thR, knR);
    bn[B.spine].rotation.set(P[E.spine] * 0.5, P[E.twist] * 0.5, 0); bn[B.chest].rotation.set(P[E.spine] * 0.5, P[E.twist] * 0.5, 0); bn[B.head].rotation.set(P[E.nod] - P[E.spine] * 0.55, P[E.yaw] - P[E.twist] * 0.8, 0);
    // Altura do quadril: a perna mais comprida toca o chão, qualquer que seja a pose.
    const down = (th: number, kn: number) => rig.L1 * Math.cos(th + pit) + rig.L2 * Math.cos(th + kn + pit), y = ground === 'sit' ? 0.075 * f.limb + 0.02 : ground === 'crawl' ? rig.L1 * 0.96 + 0.045 * f.limb : Math.max(down(thL, knL), down(thR, knR)) + rig.foot;
    bn[B.hips].position.set(P[E.sway] * f.hip, (moving ? y : bn[B.hips].position.y + (y - bn[B.hips].position.y) * Math.min(1, k * 1.6)) + air, 0); bn[B.hips].rotation.set(pit, -P[E.twist] * 0.35, moving ? P[E.sway] * 0.9 : 0);
    this.blink -= dt; const eye = this.blink < 0 ? 0.12 : 1; if (this.blink < -0.12) this.blink = 1.6 + ((this.t * 7.3) % 1) * 3.4; bn[B.eyes].scale.y = c.anim === 'down' ? 0.1 : eye;
    this.lie += ((c.anim === 'down' ? 1 : 0) - this.lie) * k; if (this.lie > 0.01) { this.root.rotateX(-this.lie * 1.5); this.root.position.addScaledVector(this.up, this.lie * 0.2 * this.size); }
    this.tool(tool); this.toy(ballY); this.helmet.visible = this.seal ?? (!sim.helmetsOff && !this.bare); if (this.hat) this.hat.visible = !this.helmet.visible && !this.duty; if (this.duty) this.helmet.visible = false;
  }
  dispose() { this.hat?.geometry.dispose(); this.rig.mesh.geometry.dispose(); this.rig.mesh.skeleton.dispose(); }
}
const F = new THREE.Vector3();
/** A colônia inteira: nasce, chega, cresce e muda de corpo conforme a simulação. */
export class PeopleView {
  readonly group = new THREE.Group(); readonly list: Person[] = [];
  constructor(private sim: Sim, private mat: ModelMat) { this.sync(); }
  private sync() {
    const s = this.sim.s.colonists; if (this.list.length === s.length && this.list.every((p, i) => p.c === s[i])) return;
    for (const p of this.list.filter((x) => !s.includes(x.c))) { p.dispose(); this.group.remove(p.root); }
    const old = new Map(this.list.map((p) => [p.c, p])); this.list.length = 0;
    for (const c of s) { const p = old.get(c) ?? new Person(c, this.mat); this.list.push(p); if (!p.root.parent) this.group.add(p.root); }
  }
  update(dt: number) { this.sync(); for (const p of this.list) p.update(this.sim, dt); }
  get(id: string) { return this.list.find((p) => p.c.id === id); }
}
