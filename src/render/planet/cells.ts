import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import { BUILDINGS } from '../../data/buildings';
import { VAULT_R } from '../../data/vaults';
import { R } from '../../sim/planet/planet';
import { moveAlong, smoothstep, tangentTo } from '../../core/math';
import { CELL_H, CELL_W, U } from '../shared';
import { angle } from '../../core/math';
import { VOLCANO } from '../../data/volcano';
import { eruption } from '../../sim/systems/volcano';

/** Estado por célula que o visual lê: vida, umidade, área explorada e ocupação. */
export class CellTexture {
  readonly data = new Uint8Array(CELL_W * CELL_H * 4);
  readonly tex: THREE.DataTexture;
  /** Degelo, lava e rocha vulcânica. */
  readonly data2 = new Uint8Array(CELL_W * CELL_H * 4); readonly tex2: THREE.DataTexture;
  private iceV = -1; private frostK = 0; private lakes: number[] = []; private lavaKey = '';
  private seen: Float32Array;
  private ver = -1; private fill = -1; private clock = 0;
  constructor(private sim: Sim) {
    this.tex = new THREE.DataTexture(this.data, CELL_W, CELL_H, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; U.uCells.value = this.tex;
    this.tex2 = new THREE.DataTexture(this.data2, CELL_W, CELL_H, THREE.RGBAFormat); this.tex2.magFilter = this.tex2.minFilter = THREE.NearestFilter; U.uCells2.value = this.tex2;
    for (let i = 0; i < this.data2.length; i += 4) this.data2[i] = 255;
    this.seen = new Float32Array(sim.planet.grid.count);
    for (let i = 0; i < this.seen.length; i++) this.seen[i] = sim.explored[i];
    this.occupy(); this.wet(); this.update(9);
  }
  occupy() {
    const P = this.sim.planet, d = this.data;
    for (let i = 3; i < d.length; i += 4) d[i] = 0;
    // Alfa cheio = ocupado; valores baixos = luz que a construção espalha à noite.
    const mark = (dir: { x: number; y: number; z: number }, r: number, glow = 0) => { for (const c of P.grid.within(dir, (r + glow) / R)) { const g = P.grid.pos, k = c * 3, a = Math.hypot(g[k] - dir.x, g[k + 1] - dir.y, g[k + 2] - dir.z) * R; d[c * 4 + 3] = Math.max(d[c * 4 + 3], a <= r ? 255 : 72 * (1 - (a - r) / glow)); } };
    for (const b of this.sim.s.buildings) mark(b.dir, BUILDINGS[b.type].radius + (b.type === 'field' ? 0.4 : 0.9), b.state !== 'active' ? 0 : b.type === 'lamp' ? 9 : BUILDINGS[b.type].decor ? 2 : 5);
    for (const p of P.pois) mark(p.dir, (p.def.radius ?? 5) * 0.8);
    for (const v of this.sim.s.vaults) { mark(v.d, VAULT_R + 1.1); mark(moveAlong(v.d, tangentTo(v.d, P.base), 5.2 / R), 2.9); }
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
    const ice = this.sim.ice; let ch2 = false;
    if (ice && ice.version !== this.iceV) { this.iceV = ice.version; for (let c = 0; c < ice.cold.length; c++) this.data2[c * 4] = ice.at(c) * 255; ch2 = true; }
    // Lagos no inverno: o gelo fecha da margem para o meio e some do meio para a margem.
    const fk = Math.round(this.sim.s.frost.k * 24) / 24; if (fk !== this.frostK || (ch2 && fk)) { this.frostK = fk; const P = this.sim.planet; if (!this.lakes.length) for (let c = 0; c < P.wKind.length; c++) if (P.wKind[c] === 2) this.lakes.push(c); for (const c of this.lakes) { const own = ice ? ice.at(c) : 1, d = Math.min(1, P.finalDepth(c) / 2.2), k = Math.min(1, Math.max(0, fk * 1.9 - d * 0.9)); this.data2[c * 4] = Math.min(own, 1 - k) * 255; } ch2 = true; }
    if (this.lava()) ch2 = true; if (ch2) this.tex2.needsUpdate = true;
  }
  /** Cratera acesa conforme a pressão, rios de lava pelo calor de cada um e a pedra escura que fica. */
  private lava(): boolean {
    const vs = this.sim.s.volcanoes, key = vs.map((v, i) => `${Math.round((v.p / v.at) * 12)}${eruption(this.sim, i)?.warn === 0 ? 'E' : ''}${v.flows.map((f) => `${Math.floor(f.n)}.${Math.round(f.heat * 30)}`).join()}`).join('|') + this.sim.s.events.active.filter((e) => e.id === 'eruption').map((e) => (e.warn <= 0 ? 'x' : 'w')).join('');
    if (key === this.lavaKey) return false; this.lavaKey = key; const g = this.sim.planet.grid, d = this.data2;
    for (let i = 1; i < d.length; i += 4) { d[i] = 0; d[i + 1] = 0; }
    vs.forEach((v, i) => {
      const e = eruption(this.sim, i), hot = e ? (e.warn <= 0 ? 1 : 0.85) : 0.3 + 0.45 * Math.max(0, Math.min(1, v.p / v.at));
      for (const c of g.within(v.d, (VOLCANO.radius * 1.08) / R)) { const r = angle(g.dir(c), v.d) * R; d[c * 4 + 2] = 255 * (1 - smoothstep(VOLCANO.radius * 0.62, VOLCANO.radius * 1.08, r)); d[c * 4 + 1] = 255 * hot * (1 - smoothstep(VOLCANO.crater - 1.3, VOLCANO.crater - 0.1, r)); }
      for (const f of v.flows) for (let k = 0; k < f.n && k < f.c.length; k++) { const c = f.c[k], h = 255 * f.heat; d[c * 4 + 1] = Math.max(d[c * 4 + 1], h); d[c * 4 + 2] = 255; for (let n = 0; n < 6; n++) { const m = g.nbr[c * 6 + n]; if (m >= 0) { d[m * 4 + 1] = Math.max(d[m * 4 + 1], h * 0.62); d[m * 4 + 2] = Math.max(d[m * 4 + 2], 190); } } }
    });
    return true;
  }
}
