import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { R } from '../sim/planet/planet';
import { hash01 } from '../core/rng';
import { offsetBearing, moveAlong, tangentTo, angle, type V3 } from '../core/math';
import { Kit } from './models/kit';
import { patch, U } from './shared';
import { face, surf, toV } from './geo';

type Sp = 'insect' | 'bird' | 'hare' | 'fish' | 'deer';
const COUNT: Record<Sp, number> = { insect: 60, bird: 18, hare: 14, fish: 16, deer: 12 };
const KITS: Record<Sp, () => Kit> = {
  insect: () => { const k = new Kit(); k.box(0.03, 0.03, 0.16, { c: '#3a2a20' }); for (const s of [-1, 1]) k.plate([[0, -0.05], [0.17 * s, -0.13], [0.2 * s, 0.02], [0.1 * s, 0.05], [0.15 * s, 0.15], [0, 0.08]], 0.004, { c: '#ffc65a', rough: 0.8 }); return k; },
  bird: () => { const k = new Kit(); k.ball(0.2, { s: [0.75, 0.7, 1.7], c: '#f4f6f2', rough: 0.8 }); k.pipe([[0, 0.03, 0.3], [0, 0.16, 0.48], [0, 0.12, 0.7]], 0.045, { c: '#f4f6f2' }); k.cone(0.035, 0.26, 6, { rx: Math.PI / 2, y: 0.12, z: 0.82, c: '#f2a13c' }); k.box(0.06, 0.02, 0.6, { y: 0, z: -0.52, c: '#3a3f45' }); for (const s of [-1, 1]) k.plate([[0.1 * s, -0.24], [0.62 * s, -0.16], [1.18 * s, 0.1], [0.62 * s, 0.2], [0.1 * s, 0.24]], 0.02, { c: '#f4f6f2', rough: 0.8 }).plate([[0.85 * s, -0.08], [1.24 * s, 0.1], [0.85 * s, 0.16]], 0.024, { c: '#3a3f45' }); return k; },
  hare: () => { const k = new Kit(), c = '#b98d62'; k.ball(0.22, { y: 0.27, z: -0.05, s: [0.8, 0.9, 1.35], c, rough: 1 }); k.ball(0.13, { y: 0.44, z: 0.26, c, rough: 1, s: [0.85, 0.95, 1.1] }); for (const s of [-1, 1]) { k.box(0.05, 0.3, 0.03, { x: s * 0.05, y: 0.52, z: 0.2, rx: -0.35, c }); k.box(0.06, 0.2, 0.08, { x: s * 0.1, z: 0.17, c }); k.box(0.08, 0.2, 0.2, { x: s * 0.12, z: -0.2, c }); k.ball(0.02, { x: s * 0.1, y: 0.47, z: 0.33, d: 0, c: '#15100d' }); } k.ball(0.075, { y: 0.32, z: -0.36, d: 1, c: '#fff4e2', rough: 1 }); return k; },
  fish: () => { const k = new Kit(); k.ball(0.22, { s: [0.45, 0.75, 1.7], c: '#ff9b54', rough: 0.3, metal: 0.3 }); k.plate([[0, -0.05], [0.22, -0.2], [0.17, 0], [0.22, 0.2], [0, 0.05]], 0.03, { ry: Math.PI / 2, rx: 0, z: -0.34, c: '#ffd08a' }); k.box(0.03, 0.14, 0.2, { y: 0.1, c: '#ffd08a' }); return k; },
  deer: () => { const k = new Kit(), c = '#c98343', d = '#6b4327'; k.ball(0.34, { y: 1.02, s: [0.8, 0.9, 1.75], c, rough: 1 }); k.pipe([[0, 1.15, 0.45], [0, 1.45, 0.66], [0, 1.68, 0.76]], 0.12, { c, rough: 1 }); k.ball(0.15, { y: 1.76, z: 0.87, s: [0.8, 0.85, 1.45], c, rough: 1 }); k.ball(0.055, { y: 1.72, z: 1.08, d: 1, c: '#241812' }); for (const s of [-1, 1]) { for (const z of [-0.38, 0.38]) k.cyl(0.035, 0.065, 0.95, 6, { x: s * 0.17, z, c: d }); k.box(0.17, 0.05, 0.08, { x: s * 0.17, y: 1.83, z: 0.76, rz: s * 0.4, c }); k.pipe([[s * 0.06, 1.85, 0.8], [s * 0.28, 2.15, 0.66], [s * 0.24, 2.48, 0.8]], 0.026, { c: '#efe2c4', seg: 5 }); k.pipe([[s * 0.25, 2.1, 0.68], [s * 0.42, 2.26, 0.86], [s * 0.42, 2.42, 0.92]], 0.02, { c: '#efe2c4', seg: 5 }); } k.ball(0.09, { y: 1.12, z: -0.6, d: 1, c: '#fff1dc', rough: 1 }); return k; },
};
// Movimento de patas e asas na GPU: x = fase, y = intensidade.
const MOVE: Record<Sp, string> = {
  insect: 'transformed.y += abs(position.x) * sin(uTime * 26.0 + gait.x) * 1.3;', bird: 'transformed.y += pow(abs(position.x), 1.3) * sin(uTime * mix(2.0, 7.5, gait.y) + gait.x) * mix(0.12, 0.6, gait.y);',
  hare: 'transformed.z += (0.25 - min(position.y, 0.25)) * sin(gait.x * 2.0 + sign(position.z) * 1.6) * 1.0 * gait.y;', fish: 'transformed.x += sin(uTime * 9.0 + gait.x + position.z * 5.0) * 0.09 * (0.5 - position.z);',
  deer: 'transformed.z += max(0.0, 0.92 - position.y) * sin(gait.x + (position.x * position.z > 0.0 ? 0.0 : 3.1416)) * 0.42 * gait.y;',
};
interface Beast { d: V3; to: V3; fwd: THREE.Vector3; t: number; g: number; on: number; s: number }

/** Vida animal: cada espécie só existe se a simulação disser que ela voltou. */
export class FaunaView {
  readonly group = new THREE.Group(); private sets: { sp: Sp; mesh: THREE.InstancedMesh; gait: THREE.InstancedBufferAttribute; list: Beast[] }[] = []; private anchor = new THREE.Vector3(9, 9, 9);
  private o = new THREE.Object3D();
  constructor(private sim: Sim) {
    for (const sp of Object.keys(COUNT) as Sp[]) {
      const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { vPars: 'attribute vec2 gait; uniform float uTime;', vMain: MOVE[sp], key: 'fauna-' + sp });
      const g = KITS[sp]().geo(), gait = new THREE.InstancedBufferAttribute(new Float32Array(COUNT[sp] * 2), 2); g.setAttribute('gait', gait);
      const mesh = new THREE.InstancedMesh(g, mat, COUNT[sp]); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = sp !== 'insect' && sp !== 'fish'; this.group.add(mesh);
      this.sets.push({ sp, mesh, gait, list: [] });
    }
  }
  private spot(sp: Sp, near: V3, i: number): V3 | null {
    const P = this.sim.planet, L = this.sim.life.life, fill = this.sim.s.env.hydro / 100;
    for (let k = 0; k < 9; k++) {
      const d = offsetBearing(near, Math.random() * 6.283, (3 + Math.random() * (sp === 'insect' ? 26 : 58)) / R), c = P.grid.cellAt(d), dep = P.depth(c, fill);
      if (sp === 'fish') { if (dep > 0.7) return d; } else if (sp === 'bird') return d; else if (dep < 0.05 && L[c] > (sp === 'insect' ? 0.4 : 0.3) && !P.steep[c] && !P.obst[c]) return d;
    }
    return i < 0 ? null : null;
  }
  update(dt: number, target: THREE.Vector3, dist: number, time: number) {
    const S = this.sim.s.species, tg = { x: target.x, y: target.y, z: target.z }, P = this.sim.planet, up = new THREE.Vector3(), v = new THREE.Vector3(); this.group.visible = dist < 210;
    if (!this.group.visible) return;
    if (this.anchor.angleTo(target) * R > 34) this.anchor.copy(target);
    for (const set of this.sets) {
      const { sp, mesh, gait, list } = set, pop = S[sp] ?? 0, want = Math.round(COUNT[sp] * Math.min(1, pop / 60));
      while (list.length < want) { const d = this.spot(sp, tg, list.length); if (!d) break; const k = hash01(list.length, 9); list.push({ d, to: d, fwd: new THREE.Vector3(1, 0, 0), t: Math.random() * 9, g: 0, on: 0, s: 0.85 + k * 0.35 }); }
      let n = 0;
      list.forEach((b, i) => {
        b.t += dt; const far = angle(b.d, tg) * R; const keep = i < want && far < 78;
        b.on += ((keep ? 1 : 0) - b.on) * Math.min(1, dt * 1.6);
        if (!keep && b.on < 0.03) { if (i >= want) return; const d = this.spot(sp, tg, i); if (d) { b.d = b.to = d; b.on = 0.04; } return; }
        const speed = sp === 'insect' ? 1.6 : sp === 'bird' ? 7 : sp === 'hare' ? 3.4 : sp === 'fish' ? 1.3 : 1.5, L = angle(b.d, b.to) * R; let mv = 0;
        if (L > 0.25) { const t = tangentTo(b.d, b.to), nx = moveAlong(b.d, t, Math.min(L, speed * dt) / R); if (sp === 'bird' || sp === 'insect' || (sp === 'fish' ? P.depth(P.grid.cellAt(nx), this.sim.s.env.hydro / 100) > 0.5 : P.finalDepth(P.grid.cellAt(nx)) < 0.1 && !P.obst[P.grid.cellAt(nx)])) { b.d = nx; b.fwd.lerp(v.set(t.x, t.y, t.z), Math.min(1, dt * (sp === 'bird' ? 1.6 : 5))); mv = 1; } else b.to = b.d; }
        else if (b.t > (sp === 'deer' ? 7 : sp === 'hare' ? 3 : sp === 'bird' ? 0 : 1.5)) { b.t = Math.random() * 1.5; b.to = this.spot(sp, b.d, i) ?? b.d; if (sp === 'hare' || sp === 'deer') b.to = { ...b.to }; }
        b.g += (mv - b.g) * Math.min(1, dt * 5);
        const ph = i * 1.7, lift = sp === 'bird' ? 8 + Math.sin(time * 0.4 + ph) * 2.2 + (i % 4) : sp === 'insect' ? 0.75 + Math.sin(time * 3 + ph) * 0.3 : sp === 'hare' ? Math.abs(Math.sin(time * 7 + ph)) * 0.34 * b.g : 0;
        const o = this.o;
        if (sp === 'fish') { const jump = Math.max(0, Math.sin(time * 0.9 + ph * 2.3) - 0.93) / 0.07, lv = R + P.waterLevel(P.grid.cellAt(b.d), this.sim.s.env.hydro / 100); if (jump <= 0) return; o.position.copy(toV(b.d, lv - 0.3 + Math.sin(jump * Math.PI * 0.5) * 1.1)); }
        else o.position.copy(surf(P, b.d, lift));
        up.copy(o.position).normalize(); face(o, up, b.fwd); if (sp === 'fish') o.rotateX(Math.cos(time * 0.9 + ph * 2.3) * 6);
        o.scale.setScalar(b.s * b.on * (sp === 'insect' ? 1.35 : 1)); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); gait.setXY(n, sp === 'deer' ? time * 6.4 + ph : sp === 'hare' ? time * 7 + ph : ph, b.g); n++;
      });
      if (list.length > want + 6) list.length = want + 6;
      mesh.count = n; if (n) { mesh.instanceMatrix.needsUpdate = true; gait.needsUpdate = true; }
    }
    void U;
  }
}
