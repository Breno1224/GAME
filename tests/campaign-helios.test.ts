import { expect, it } from 'vitest';
import { play } from './bot';

it('helios: o robô joga do pouso ao final', () => {
  const r = play('helios', 170);
  expect(r.sim.s.ended).toBe(true);
  expect(r.missions.length).toBeGreaterThanOrEqual(r.sim.def.missions.length - 1);
  expect(r.minutes).toBeGreaterThan(75);
  for (const [k, v] of Object.entries(r.sim.s.stock)) expect(v, k).toBeGreaterThanOrEqual(0);
}, 60000);
