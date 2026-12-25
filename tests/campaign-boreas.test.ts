import { expect, it } from 'vitest';
import { play } from './bot';

// A dupla original dá a duração de referência, perto de 2 h; com Lia e Téo a mesma campanha fica mais curta.
it.each([['dupla', false, 95, 165], ['equipe', true, 60, 130]] as const)('boreas: o robô joga do pouso ao final (%s)', (_n, team, min, max) => {
  const r = play('boreas', max, undefined, team);
  expect(r.sim.s.ended).toBe(true);
  expect(r.missions.length).toBeGreaterThanOrEqual(r.sim.def.missions.length - 1);
  expect(r.sim.s.colonists.length).toBe(team ? 4 : 2);
  expect(r.minutes).toBeGreaterThan(min);
  for (const [k, v] of Object.entries(r.sim.s.stock)) expect(v, k).toBeGreaterThanOrEqual(0);
}, 60000);
