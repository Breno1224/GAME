import { bookK } from './library';
import { angle, clamp, offsetBearing, type V3 } from '../../core/math';
import { Noise3 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building } from '../state';

/** Tamanho do parque que conta para o bônus e quanto cada turbina vizinha acrescenta. */
export const FARM = { r: 48, min: 3, each: 0.04, max: 0.24, wake: 0.84, floor: 0.5 };
const noise = new WeakMap<Sim, Noise3>(), memo = new WeakMap<Sim, Map<number, number>>();

/** Vento próprio do lugar, sem contar a hora nem a estação: 1 é um lugar comum; morros e mar passam disso, vales ficam abaixo. */
export function windAt(sim: Sim, d: V3): number {
  const P = sim.planet, c = P.grid.cellAt(d); let m = memo.get(sim); if (!m) memo.set(sim, (m = new Map())); const old = m.get(c); if (old !== undefined) return old;
  let N = noise.get(sim); if (!N) noise.set(sim, (N = new Noise3(sim.def.gen.seed ^ 0x3a7f)));
  const p = P.grid.dir(c), here = Math.max(0, P.h[c]); let sum = 0, sea = 0; const n = 12;
  for (let i = 0; i < n; i++) { const q = offsetBearing(p, (i / n) * 6.283, (i % 2 ? 11 : 20) / R), k = P.grid.cellAt(q); sum += Math.max(0, P.h[k]); if (P.wKind[k] === 1 && P.finalDepth(k) > 0.4) sea++; }
  // Exposição: acima do que há em volta o vento acelera; dentro de um buraco, passa por cima.
  const crest = clamp((here - sum / n) / 3.2, -1, 1), v = 0.86 + N.fbm(p, 5.5, 2) * 0.5 + clamp(here / 11) * 0.34 + crest * (crest > 0 ? 0.42 : 0.5) + (sea / n) * 0.5 + (P.wKind[c] === 1 ? 0.14 : 0);
  const out = clamp(v, 0.35, 1.95); if (m.size > 4000) m.clear(); m.set(c, out); return out;
}
/** Rumo para onde o vento sopra agora, em radianos a partir do norte. */
export const windBearing = (sim: Sim) => sim.s.time * 0.0021 + Math.sin(sim.s.time * 0.0053) * 0.8 + sim.def.gen.seed;
export const windName = (v: number) => (v < 0.7 ? 'Vento fraco' : v < 1 ? 'Vento comum' : v < 1.3 ? 'Vento bom' : v < 1.6 ? 'Vento forte' : 'Vento excelente');
export const windColor = (v: number) => (v < 0.7 ? '#8fa3ad' : v < 1 ? '#7fd0ff' : v < 1.3 ? '#5fe3b0' : v < 1.6 ? '#b8f06a' : '#ffd257');

const rotor = (b: { type: Building['type'] }) => (b.type === 'windBig' ? 8.5 : 4.2);
export const isTurbine = (t: string) => t === 'wind' || t === 'windBig';
/** Turbinas em volta de um ponto: quantas roubam vento por estarem perto demais e quantas formam parque. */
export function farmAt(sim: Sim, d: V3, type: 'wind' | 'windBig', self?: Building): { near: number; farm: number; k: number } {
  let near = 0, farm = 1;
  for (const b of sim.s.buildings) { if (b === self || !isTurbine(b.type) || b.state !== 'active' || b.hp <= 0) continue; const L = angle(b.dir, d) * R; if (L < (rotor(b) + rotor({ type })) * 1.15) near++; else if (L < FARM.r) farm++; }
  const k = Math.max(FARM.floor, FARM.wake ** near) * (1 + (farm >= FARM.min ? Math.min(FARM.max, FARM.each * (farm - 1)) : 0));
  return { near, farm, k };
}
const farms = new WeakMap<Sim, { key: string; m: Map<number, number> }>();
export function farmK(sim: Sim, b: Building): number {
  const key = sim.s.buildings.length + ':' + Math.floor(sim.s.time / 4); let f = farms.get(sim); if (!f || f.key !== key) farms.set(sim, (f = { key, m: new Map() }));
  let k = f.m.get(b.id); if (k === undefined) f.m.set(b.id, (k = farmAt(sim, b.dir, b.type as 'wind', b).k)); return k;
}
export const windPower = (sim: Sim, b: Building) => sim.wind * windAt(sim, b.dir) * farmK(sim, b) * bookK(sim, 'wind');
/** Produção média esperada de uma turbina neste ponto, em kW, para mostrar antes de construir. */
export const windGuess = (sim: Sim, d: V3, type: 'wind' | 'windBig') => BUILDINGS[type].gen! * 0.52 * windAt(sim, d) * farmAt(sim, d, type).k;
