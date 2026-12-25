import { AUTO_AFTER, AUTO_KEEP } from '../../data/auto';
import { RECIPES } from '../../data/buildings';
import type { Bag, ResId } from '../../data/resources';
import { TECHS } from '../../data/techs';
import { R } from '../planet/planet';
import { angle } from '../../core/math';
import type { Sim } from '../sim';
import { NODE_YIELD } from './jobs';

/** Reserva que a coleta automática busca agora para cada matéria-prima. Junta o ajuste do jogador, as máquinas ligadas e a pesquisa em espera. */
export function autoKeep(sim: Sim): Bag {
  const a = sim.s.auto, out: Bag = {}; if (!a.on) return out;
  for (const [r, l] of Object.entries(AUTO_KEEP) as [ResId, [number, number, number]][]) {
    const set = a.keep[r]; if (set === undefined && AUTO_AFTER[r] && !AUTO_AFTER[r]!.some((t) => sim.tech(t))) continue;
    const n = set ?? l[a.lvl]; if (n > 0) out[r] = Math.min(n, Math.floor(sim.capOf(r) * 0.92));
  }
  const more = (r: ResId, n: number) => { if (AUTO_KEEP[r] && a.keep[r] !== 0) out[r] = Math.min(Math.max(out[r] ?? 0, n), Math.floor(sim.capOf(r) * 0.92)); };
  // Máquina ligada não fica sem insumo, e a pesquisa escolhida não espera material de chão.
  for (const b of sim.s.buildings) if (b.state === 'active' && !b.paused && b.recipe) for (const [r, n] of Object.entries(RECIPES[b.recipe].in) as [ResId, number][]) more(r, n * 3);
  const rs = sim.s.research; if (rs && !rs.paid) for (const [r, n] of Object.entries(TECHS[rs.id].cost) as [ResId, number][]) more(r, n);
  return out;
}
/** O que falta agora e se há de onde tirar: conhecido, longe demais ou desconhecido. */
export function autoStatus(sim: Sim): { r: ResId; have: number; keep: number; from: 'ok' | 'none' }[] {
  const keep = autoKeep(sim), has = new Set<ResId>(); for (const n of sim.s.nodes) if (n.amount > 0 && sim.explored[n.cell] && angle(n.dir, sim.planet.base) * R < 170) for (const r of NODE_YIELD[n.type]) has.add(r);
  return (Object.entries(keep) as [ResId, number][]).map(([r, k]) => ({ r, have: Math.floor(sim.s.stock[r]), keep: k, from: has.has(r) ? 'ok' : 'none' }));
}
export function setAuto(sim: Sim, on: boolean) { sim.s.auto.on = on; sim.bus.emit('auto', { on }); if (on) sim.once('auto'); }
