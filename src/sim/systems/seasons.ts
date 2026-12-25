import { clamp } from '../../core/math';
import { FIRST_SEASON, NO_FX, SEASON, VITAL_AT, seasonDef, type Climate, type SeasonDef, type SeasonFx, type Vitality } from '../../data/seasons';
import type { EventId } from '../../data/campaigns/types';
import type { Sim } from '../sim';
import { restoration } from './environment';

export const climateOf = (sim: Sim): Climate => (sim.def.env.init.temp < sim.def.env.tIdeal ? 'cold' : 'hot');
export const seasonCount = (sim: Sim) => FIRST_SEASON[climateOf(sim)] + Math.floor(sim.s.time / SEASON);
export function vitality(sim: Sim): Vitality { const r = restoration(sim); return r >= VITAL_AT[2] ? 2 : r >= VITAL_AT[1] ? 1 : 0; }
export const season = (sim: Sim): SeasonDef => seasonDef(climateOf(sim), sim.s.season.v, sim.s.season.n);
/** A próxima estação, se o planeta continuar como está. */
export const nextSeason = (sim: Sim): SeasonDef => seasonDef(climateOf(sim), vitality(sim), sim.s.season.n + 1);
/** Segundos que faltam para a estação virar. */
export const seasonLeft = (sim: Sim) => SEASON - (sim.s.time % SEASON);

/** Efeito da estação, entrando e saindo aos poucos na virada. */
export function sfx(sim: Sim, k: keyof SeasonFx): number {
  const v = season(sim).fx[k], base = NO_FX[k]; if (v === undefined) return base;
  const t = sim.s.time % SEASON, edge = clamp(Math.min(t, SEASON - t) / 24);
  return base + (v - base) * edge;
}
export const eventWeight = (sim: Sim, id: EventId) => season(sim).events?.[id] ?? 1;

export function updateSeasons(sim: Sim) {
  const s = sim.s, n = seasonCount(sim); if (n === s.season.n) return;
  s.season = { n, v: vitality(sim) };
  const d = season(sim);
  s.stats.timeline.push({ t: Math.round(s.time), what: `viu começar: ${d.name}` });
  sim.toast('info', `Nova estação: ${d.name}`, undefined, `season:${d.icon}`);
  sim.bus.emit('season', { n });
  const key = `season:${d.id}`;
  if (d.say && !s.seen.includes(key)) { s.seen.push(key); sim.say(d.say); }
}
