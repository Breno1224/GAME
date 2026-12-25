import * as THREE from 'three';
import { offsetBearing, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import { windAt, windBearing, windColor } from '../sim/systems/wind';
import { surf } from './geo';

const N = 19, STEP = 5.2, col = new THREE.Color(), z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(), m = new THREE.Matrix4();
/** Mapa do vento: setas que correm sobre o chão, mais rápidas e mais quentes onde venta mais. */
export class WindView {
  readonly mesh: THREE.InstancedMesh; on = false; private k = 0; private t = 0; private cells: { u: number; v: number; ph: number }[] = [];
  constructor(private sim: Sim) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.14, 0, -1.2, 0.14, 0, -1.2, 0.14, 0, 0.3, -0.14, 0, 0.3, -0.5, 0, 0.25, 0.5, 0, 0.25, 0, 0, 1.15], 3)); g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5]);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }), N * N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; this.mesh.setColorAt(0, col.set('#fff'));
    for (let i = 0; i < N * N; i++) { const u = (i % N) - (N - 1) / 2, v = Math.floor(i / N) - (N - 1) / 2; if (Math.hypot(u, v) <= N / 2) this.cells.push({ u: u + ((v & 1) ? 0.5 : 0), v, ph: (Math.sin(i * 127.1) * 43758.5) % 1 }); }
  }
  update(dt: number, target: THREE.Vector3, dist: number) {
    this.k += ((this.on && dist < 260 ? 1 : 0) - this.k) * 0.12; this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) return; this.t += dt || 0.016; const P = this.sim.planet, a = windBearing(this.sim), sc = Math.max(1, dist / 62), st = STEP * sc, d: V3 = { x: target.x, y: target.y, z: target.z }; (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * this.k; let n = 0;
    // Grade presa ao planeta, para as setas não deslizarem junto com a câmera.
    const ea = Math.round((Math.atan2(d.z, d.x) * R) / st) * st, no = Math.round((Math.asin(Math.max(-1, Math.min(1, d.y))) * R) / st) * st, cl = Math.cos(no / R); const c0: V3 = { x: Math.cos(ea / R) * cl, y: Math.sin(no / R), z: Math.sin(ea / R) * cl };
    for (const c of this.cells) {
      const L = Math.hypot(c.u, c.v) * st, q0 = L ? offsetBearing(c0, Math.atan2(c.u, c.v), L / R) : c0, w = windAt(this.sim, q0), run = ((this.t * w * 0.42 + Math.abs(c.ph)) % 1) - 0.5, q = offsetBearing(q0, a, (run * st * 0.8) / R), q2 = offsetBearing(q, a, 0.6 / R), wet = Math.max(0, P.depth(P.grid.cellAt(q), this.sim.s.env.hydro / 100));
      p.copy(surf(P, q, 1.1 + wet)); y.copy(p).normalize(); z.copy(surf(P, q2, 1.1 + wet)).sub(p).normalize(); x.crossVectors(y, z).normalize(); y.crossVectors(z, x); const fade = 1 - Math.abs(run * 2) ** 3, k = sc * (0.75 + w * 0.42) * fade; s.set(k * 0.95, k, k * (0.55 + w * 0.6)); m.makeBasis(x, y, z).scale(s).setPosition(p); this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n, col.set(windColor(w)).multiplyScalar(1.7)); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
