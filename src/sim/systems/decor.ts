import { bookK } from './library';
import { lensCharm } from './lens';
import { CORAL } from '../../data/deep';
import { coralSum } from './sub';
import { angle, slerp, type V3 } from '../../core/math';
import { BUILDINGS, type BId } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { museumCharm } from './museum';
import { greenCharm } from './aging';
import { fallCharm } from './falls';
import { springCharm } from './springs';
import { ORBIT } from '../../data/orbit';
import { flagOk } from '../../data/flag';

/** Hasteia um desenho novo no mastro, nos barcos, no balão e nos foguetes. */
export function setFlag(sim: Sim, px: string) { if (!flagOk(px)) return; sim.s.flag = px; sim.once('flag'); sim.bus.emit('flag', {}); }

/** Distância até a qual um enfeite conta para a vila. */
export const DECOR_RANGE = 70;
export const PATH_MAX = 600;
const memo = new WeakMap<Sim, { key: string; v: number }>();
export const isDecor = (t: BId) => BUILDINGS[t].cat === 'decoracao';

/** Aconchego da vila, de 0 a 1. Repetir o mesmo enfeite rende cada vez menos: variedade vale mais. */
export function comfort(sim: Sim): number {
  const s = sim.s, key = `${s.buildings.length}:${s.stats.timeline.length}:${s.paths.length}:${Math.floor(s.time / 5)}`, m = memo.get(sim); if (m?.key === key) return m.v;
  const n: Partial<Record<BId, number>> = {}; let sum = Math.min(12, s.paths.length * BUILDINGS.path.decor!);
  for (const b of s.buildings) { const p = BUILDINGS[b.type].decor; if (!p || b.state !== 'active' || b.hp <= 0 || angle(b.dir, sim.planet.base) * R > DECOR_RANGE) continue; const k = n[b.type] ?? 0; n[b.type] = k + 1; sum += (b.type === 'museum' ? p + museumCharm(sim) : p) / (1 + 0.45 * k); }
  sum += lensCharm(sim) + bookK(sim, 'charm') + greenCharm(sim) + springCharm(sim) + fallCharm(sim) + coralSum(sim) * CORAL.charm; if (s.orbit.station?.crew.length && s.orbit.station.mods.includes('dome')) sum += ORBIT.dome;
  const v = 1 - Math.exp(-sum / 34); memo.set(sim, { key, v }); return v;
}
export const comfortName = (v: number) => (v < 0.05 ? 'Acampamento' : v < 0.25 ? 'Simples' : v < 0.5 ? 'Aconchegante' : v < 0.75 ? 'Charmosa' : 'Encantadora');

/** Motivo para não haver laje aqui, ou null. */
export function whyNoPath(sim: Sim, d: V3): string | null {
  const P = sim.planet, c = P.grid.cellAt(d);
  if (P.finalDepth(c) > -0.1) return 'Leito que voltará a ter água';
  if (P.steep[c]) return 'Terreno muito inclinado'; if (!sim.explored[c]) return 'Território desconhecido';
  if (P.obst[c]) return 'Há algo no caminho'; if (sim.s.paths.length >= PATH_MAX) return 'Limite de lajes atingido';
  return null;
}
/** Coloca uma laje ou, com `from`, todas as que faltam até lá. Devolve quantas couberam. */
export function layPath(sim: Sim, d: V3, from?: V3 | null): number {
  const s = sim.s, L = from ? angle(from, d) * R : 0, n = from && L < 60 ? Math.max(1, Math.round(L / 1.75)) : 1; let k = 0;
  for (let i = 1; i <= n; i++) {
    const p = n > 1 || from ? slerp(from ?? d, d, i / n) : d; if (s.stock.stone < 1) break;
    if (whyNoPath(sim, p) || s.paths.some((q) => angle(q.d, p) * R < 1.25)) continue;
    s.stock.stone -= 1; s.paths.push({ c: sim.planet.grid.cellAt(p), d: { x: p.x, y: p.y, z: p.z } }); k++;
  }
  if (k) pave(sim); return k;
}
export const pathAt = (sim: Sim, d: V3) => sim.s.paths.findIndex((q) => angle(q.d, d) * R < 1.05);
export function liftPath(sim: Sim, i: number) { sim.s.paths.splice(i, 1); sim.addStock('stone', 1); pave(sim); }
/** Marca as células calçadas, onde se anda mais depressa. */
export function pave(sim: Sim) { sim.paved.clear(); for (const p of sim.s.paths) { sim.paved.add(p.c); const g = sim.planet.grid; for (let k = 0; k < 6; k++) { const n = g.nbr[p.c * 6 + k]; if (n >= 0 && angle(g.dir(n), p.d) * R < 1.2) sim.paved.add(n); } } sim.bus.emit('paths', {}); }
