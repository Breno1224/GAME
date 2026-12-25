import { angle, clamp, smoothstep, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';

/** Quanto do gelo o clima global já consegue derreter (0–1). */
export const meltOf = (temp: number) => smoothstep(-38, 2, temp);

/** Neve e gelo de um mundo congelado: cada célula derrete com o calor do planeta ou de uma máquina por perto. */
export class IceField {
  /** Teimosia de cada célula: derrete quando o calor global passa deste valor. */
  readonly cold: Float32Array;
  /** Degelo local (máquinas, vulcões), de 0 a 1. */
  readonly local: Float32Array;
  /** Fração do planeta sem gelo, de 0 a 1. */
  frac = 0;
  g = 0;
  version = 0;
  private hist = new Float32Array(257); private touched: number[] = []; private key = '';
  constructor(private sim: Sim) {
    const P = sim.planet, g = P.grid, n = g.count; this.cold = new Float32Array(n); this.local = new Float32Array(n);
    for (let c = 0; c < n; c++) {
      const y = Math.abs(g.pos[c * 3 + 1]), far = angle(g.dir(c), P.base) / Math.PI;
      this.cold[c] = clamp(0.1 + Math.pow(y, 1.6) * 0.42 + P.threshold[c] * 0.34 + Math.min(0.16, far * 0.2) + clamp(P.h[c] / 16) * 0.2 + (hash01(c, 41) - 0.5) * 0.04, 0.04, 0.985);
      this.hist[Math.min(255, Math.floor(this.cold[c] * 256)) + 1]++;
    }
    for (let i = 1; i < 257; i++) this.hist[i] += this.hist[i - 1]; for (let i = 0; i < 257; i++) this.hist[i] /= n;
  }
  /** Células que derretem com o calor global `g`. */
  private part(g: number) { const x = clamp(g) * 256, i = Math.min(255, Math.floor(x)); return this.hist[i] + (this.hist[i + 1] - this.hist[i]) * (x - i); }
  melted(c: number) { return this.g > this.cold[c] || this.local[c] > 0.45; }
  /** 0 = gelado, 1 = descongelado, para o desenho. */
  at(c: number) { return Math.max(smoothstep(-0.035, 0.035, this.g - this.cold[c]), this.local[c]); }
  /** Dá para plantar aqui? Vale o centro e a maior parte da área. */
  soft(d: V3, r = 2.4): boolean { let ok = 0, n = 0; for (const c of this.sim.planet.grid.within(d, r / R)) { n++; if (this.melted(c)) ok++; } return n > 0 && ok / n > 0.7; }
  update(dt: number) {
    const s = this.sim.s, core = s.core.on ? s.core.wave : 0;
    this.g = Math.max(meltOf(s.env.temp), core > 0 ? smoothstep(0, 0.9, core) : 0, s.ended ? 1 : 0);
    const src: { d: V3; r: number; k: number }[] = [];
    for (const b of s.buildings) {
      const w = BUILDINGS[b.type].warm; if (!w || b.state !== 'active') continue;
      const on = b.type === 'capsule' || BUILDINGS[b.type].beds ? 1 : b.run > 0.1 ? 1 : 0, was = b.warm ?? (b.type === 'capsule' ? 1 : 0);
      b.warm = clamp(was + (on ? dt / 70 : -dt / 160)); if (b.warm > 0.02) src.push({ d: b.dir, r: w * (1 + (b.level - 1) * 0.2) * (0.35 + 0.65 * b.warm), k: 1 });
    }
    for (const v of s.volcanoes) if (v.warm > 0.02) src.push({ d: v.d, r: 20 + 40 * v.warm, k: Math.min(1, v.warm * 4) });
    const key = src.map((q) => `${q.d.x.toFixed(3)}${q.r.toFixed(1)}`).join('|') + Math.round(this.g * 400); if (key === this.key) return; this.key = key;
    const L = this.local; for (const c of this.touched) L[c] = 0; this.touched = [];
    let extra = 0;
    for (const q of src) for (const c of this.sim.planet.grid.within(q.d, (q.r + 1) / R)) {
      const edge = (angle(this.sim.planet.grid.dir(c), q.d) * R) / q.r + (hash01(c, 43) - 0.5) * 0.1, k = q.k * (1 - smoothstep(0.82, 1.04, edge));
      if (k > L[c]) { if (!L[c]) this.touched.push(c); if (L[c] <= 0.45 && k > 0.45 && this.g <= this.cold[c]) extra++; L[c] = k; }
    }
    this.frac = Math.min(1, this.part(this.g) + extra / L.length); this.version++;
  }
}
/** Porcentagem do planeta sem gelo; em mundos que nunca congelaram, sempre 100. */
export const thawPct = (sim: Sim) => (sim.ice ? sim.ice.frac * 100 : 100);
/** O local está preso no gelo? */
export function iceLock(sim: Sim, id: string): string | null {
  const p = sim.planet.pois.find((q) => q.def.id === id), need = p?.def.frozen; if (!p || !need || !sim.ice) return null;
  if (thawPct(sim) >= need || sim.ice.local[p.cell] > 0.3 || sim.ice.melted(p.cell)) return null;
  return `Preso no gelo. Acenda um Braseiro ao lado ou derreta ${need}% do planeta (agora ${Math.floor(thawPct(sim))}%).`;
}
