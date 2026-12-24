import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import { BUILDINGS } from '../../data/buildings';
import { R } from '../../sim/planet/planet';
import { smoothstep } from '../../core/math';
import { CELL_H, CELL_W, U } from '../shared';

/** Estado por célula que o visual lê: vida, umidade, área explorada e ocupação. */
export class CellTexture {
  readonly data = new Uint8Array(CELL_W * CELL_H * 4);
  readonly tex: THREE.DataTexture;
  private seen: Float32Array;
  private ver = -1; private fill = -1; private clock = 0;
  constructor(private sim: Sim) {
    this.tex = new THREE.DataTexture(this.data, CELL_W, CELL_H, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; U.uCells.value = this.tex;
    this.seen = new Float32Array(sim.planet.grid.count);
    for (let i = 0; i < this.seen.length; i++) this.seen[i] = sim.explored[i];
    this.occupy(); this.wet(); this.update(9);
  }
  occupy() {
    const P = this.sim.planet, d = this.data;
    for (let i = 3; i < d.length; i += 4) d[i] = 0;
    // Alfa cheio = ocupado; valores baixos = luz que a construção espalha à noite.
    const mark = (dir: { x: number; y: number; z: number }, r: number, glow = 0) => { for (const c of P.grid.within(dir, (r + glow) / R)) { const g = P.grid.pos, k = c * 3, a = Math.hypot(g[k] - dir.x, g[k + 1] - dir.y, g[k + 2] - dir.z) * R; d[c * 4 + 3] = Math.max(d[c * 4 + 3], a <= r ? 255 : 72 * (1 - (a - r) / glow)); } };
    for (const b of this.sim.s.buildings) mark(b.dir, BUILDINGS[b.type].radius + (b.type === 'field' ? 0.4 : 0.9), b.state === 'active' ? 5 : 0);
    for (const p of P.pois) mark(p.dir, (p.def.radius ?? 5) * 0.8);
    this.tex.needsUpdate = true;
  }
  private wet() {
    const P = this.sim.planet, fill = this.sim.s.env.hydro / 100; if (Math.abs(fill - this.fill) < 0.004) return; this.fill = fill;
    for (let c = 0; c < P.h.length; c++) this.data[c * 4 + 1] = 255 * (P.wKind[c] || P.h[c] < 2 ? smoothstep(-1.1, 0.25, P.depth(c, fill)) : 0);
  }
  update(dt: number) {
    this.clock += dt; if (this.clock < 0.4) return; const el = this.clock; this.clock = 0;
    const L = this.sim.life, d = this.data, ex = this.sim.explored; let ch = false;
    for (let c = 0; c < this.seen.length; c++) if (this.seen[c] < ex[c]) { this.seen[c] = Math.min(1, this.seen[c] + el * 0.7); d[c * 4 + 2] = this.seen[c] * 255; ch = true; }
    if (L.version !== this.ver) { this.ver = L.version; for (let c = 0; c < L.life.length; c++) { d[c * 4] = Math.min(255, L.life[c] * 255); d[c * 4 + 2] = this.seen[c] * 255; } ch = true; this.wet(); }
    if (ch) this.tex.needsUpdate = true;
  }
}
