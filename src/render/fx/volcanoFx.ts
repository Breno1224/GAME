import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import { eruption } from '../../sim/systems/volcano';
import type { V3 } from '../../core/math';
import { surf } from '../geo';
import type { Effects } from './effects';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3();
interface Bomb { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; top: number; m: THREE.Mesh; blocked: boolean; big: boolean; d: V3 }
/** Fumaça, fontes de lava, pedras incandescentes e tremores, tudo a partir do estado do vulcão. */
export class VolcanoFx {
  private bombs: Bomb[] = []; private acc = new Map<string, number>(); private shake = 0; private light = new THREE.PointLight('#ff7a2a', 0, 62, 1.5);
  private geo = new THREE.IcosahedronGeometry(1, 0); private mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.5, 0.35), fog: false });
  constructor(private sim: Sim, private fx: Effects) { fx.group.add(this.light); sim.bus.on('bomb', (e) => this.throw(e)); }
  private rate(k: string, n: number, dt: number) { const v = (this.acc.get(k) ?? Math.random()) + n * dt, i = Math.floor(v); this.acc.set(k, v - i); return Math.min(8, i); }
  private throw(e: { from: V3; dir: V3; blocked: boolean; big: boolean }) {
    const m = new THREE.Mesh(this.geo, this.mat), a = surf(this.sim.planet, e.from, 1), b = surf(this.sim.planet, e.dir, e.blocked ? 10 : 0.2), L = a.distanceTo(b); m.scale.setScalar(e.big ? 0.85 : 0.5); this.fx.group.add(m); this.bombs.push({ a, b, t: 0, dur: 1.5 + L / 34, top: 14 + L * 0.3, m, blocked: e.blocked, big: e.big, d: e.dir });
  }
  update(dt: number, dist: number) {
    const sim = this.sim, pt = this.fx.pt, lod = dist < 140 ? 1 : dist < 300 ? 0.7 : 0.45, far = dist > 260 ? 2.1 : dist > 130 ? 1.4 : 1; let glow = 0;
    sim.s.volcanoes.forEach((v, i) => {
      const e = eruption(sim, i), k = v.p / v.at, on = !!e && e.warn <= 0, big = !!e?.strong, warn = !!e && e.warn > 0; surfTo(A, sim, v.d, 0.5); UP.copy(A).normalize();
      if (on) {
        const f = Math.min(1, e!.t / 4) * Math.min(1, (e!.dur - e!.t) / 10 + 0.15); glow = Math.max(glow, f); this.light.position.copy(A).addScaledVector(UP, 5); this.light.intensity = 620 * f * (0.8 + Math.random() * 0.4) * (big ? 1.4 : 0.6);
        let n = this.rate('c' + i, (big ? 26 : 12) * lod * f, dt); if (n) pt.emit({ p: A, v: T.copy(UP).multiplyScalar(big ? 9 : 5), c: big ? '#3a3130' : '#57504d', add: 0, a: 0.8, n, r: 1.8, j: 1.4, size: (big ? 2.6 : 1.7) * far, grow: 3, life: big ? 9 : 6.5, soft: 0.16 });
        n = this.rate('l' + i, (big ? 70 : 30) * lod * f, dt); if (n) pt.emit({ p: A, v: T.copy(UP).multiplyScalar(big ? 17 : 10), c: '#ff7a26', n, r: 0.9, j: big ? 4.5 : 2.6, g: -11, size: 0.42 * far, life: 2.4 });
        n = this.rate('s' + i, 22 * lod * f, dt); if (n) pt.emit({ p: A, v: T.copy(UP).multiplyScalar(12), c: '#ffd27a', n, r: 0.8, j: 6, g: -9, size: 0.13 * far, life: 1.8 });
        this.shake -= dt; if (this.shake <= 0) { this.shake = big ? 0.5 : 1.6; this.fx.onShake(big ? 0.5 : 0.22, A); }
      } else {
        // Fumarola: quanto mais pressão, mais fumaça. No aviso, o chão já treme.
        const n = this.rate('q' + i, (1.2 + 5 * Math.max(0, k) * k + (warn ? 14 : 0)) * lod, dt); if (n) pt.emit({ p: A, v: T.copy(UP).multiplyScalar(warn ? 4 : 1.8), c: warn ? '#5d5552' : '#b9b3ae', add: 0, a: warn ? 0.6 : 0.34, n, r: 1.4, j: 0.5, size: (warn ? 1.5 : 0.95) * far, grow: 2.8, life: 5.5, soft: 0.2 });
        if (warn) { this.shake -= dt; if (this.shake <= 0) { this.shake = 2.4; this.fx.onShake(0.25, A); } if (this.rate('w' + i, 5, dt)) pt.emit({ p: A, v: T.copy(UP).multiplyScalar(5), c: '#ff8a3a', n: 1, r: 0.8, j: 1.6, g: -8, size: 0.2 * far, life: 1.2 }); }
      }
      // Vapor e fagulhas sobre a lava quente.
      if (dist < 240) v.flows.forEach((f, j) => { if (f.heat < 0.3 || f.n < 2) return; const n = this.rate(`f${i}.${j}`, 9 * f.heat * lod, dt); for (let q = 0; q < n; q++) { const c = f.c[Math.floor(Math.random() * f.n)]; surfTo(Q, sim, sim.planet.grid.dir(c), 0.25); T.copy(Q).normalize(); const hot = Math.random() < 0.55; pt.emit({ p: Q, v: T.multiplyScalar(hot ? 2 : 1.1), c: hot ? '#ff9a3c' : '#6b625e', add: hot ? 1 : 0, a: hot ? 1 : 0.4, n: 1, r: 0.7, j: 0.4, size: hot ? 0.13 : 0.7, grow: hot ? 0 : 2.4, life: hot ? 1.1 : 3 }); } });
    });
    if (!glow) this.light.intensity *= Math.exp(-dt * 3);
    for (const b of [...this.bombs]) {
      b.t += dt / b.dur; const k = Math.min(1, b.t); A.copy(b.a).lerp(b.b, k); const r = A.length(), ra = b.a.length() * (1 - k) + b.b.length() * k; A.multiplyScalar((ra + Math.sin(k * Math.PI) * b.top) / r); b.m.position.copy(A); b.m.rotation.x += dt * 5; b.m.rotation.y += dt * 3;
      if (dist < 260) { pt.emit({ p: A, c: '#ff8a3a', n: 2, r: 0.3, j: 0.4, size: 0.5, grow: 0.5, life: 0.5 }); pt.emit({ p: A, c: '#3f3633', add: 0, a: 0.5, n: 1, r: 0.3, size: 0.6, grow: 2, life: 1.8 }); }
      if (k >= 1) { this.fx.group.remove(b.m); this.bombs.splice(this.bombs.indexOf(b), 1); UP.copy(b.b).normalize(); pt.emit({ p: b.b, c: '#ff9a3c', n: b.big ? 34 : 18, j: 6, g: -12, size: 0.2, life: 0.9 }); if (b.blocked) this.fx.wave(b.d, 8, 0.8, '#59c8ff', 0.9); else pt.emit({ p: b.b, v: T.copy(UP).multiplyScalar(2), c: '#57504d', add: 0, a: 0.7, n: 16, r: 0.6, j: 2.4, size: 0.9, grow: 2, life: 1.8, soft: 1.2 }); this.fx.onShake(b.blocked ? 0.15 : b.big ? 0.6 : 0.3, b.b); }
    }
  }
}
function surfTo(out: THREE.Vector3, sim: Sim, d: V3, lift: number) { out.copy(surf(sim.planet, d, lift)); }
