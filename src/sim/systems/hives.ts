import { angle, clamp } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { sfx } from './seasons';

export const HONEY = { each: 0.25, max: 0.5, work: 1.12, secs: 300, heal: 1.5 };
/** Flores ao alcance das abelhas, de 0 a 1. */
export const flowers = (sim: Sim) => clamp(0.18 + sim.s.wild.flower * 1.1 + sim.s.env.veg / 120 + (sim.s.buildings.some((b) => b.type === 'garden' && b.state === 'active') ? 0.12 : 0));
/** Ritmo da colmeia: dorme à noite, encolhe na estação ruim e cresce com as flores. No gelo, só em chão descongelado. */
export function hiveRate(sim: Sim, b: Building): number {
  if (sim.ice && !sim.ice.soft(b.dir)) return 0; const storm = clamp(sim.storm + sim.eventPower('blizzard') + sim.eventPower('acid'));
  return sim.daylight > 0 ? flowers(sim) * clamp(sfx(sim, 'crop'), 0.2, 1.3) * (1 - storm) * clamp(sim.daylight + 0.35) : 0;
}
/** Quanto as abelhas de perto aumentam esta colheita: 1 = sem ajuda. */
export function pollination(sim: Sim, b: Building): number {
  let k = 0; for (const h of sim.s.buildings) if (h.type === 'hive' && h.state === 'active' && !h.paused && h.hp > 0 && angle(h.dir, b.dir) * R < BUILDINGS.hive.pollen!) k += HONEY.each * (1 + (h.level - 1) * 0.2);
  return 1 + Math.min(HONEY.max, k) * Math.min(1, 0.4 + flowers(sim));
}
export const cropsNear = (sim: Sim, h: Building) => sim.s.buildings.filter((b) => (b.type === 'field' || b.type === 'greenhouse') && b.state === 'active' && angle(h.dir, b.dir) * R < BUILDINGS.hive.pollen!).length;
