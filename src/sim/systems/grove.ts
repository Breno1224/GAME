import { angle, clamp, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { GROVE } from '../../data/waters';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { sfx } from './seasons';

/** Manguezal: a mata cresce pela costa, abriga filhotes de peixe e segura a cheia. */
export const groves = (sim: Sim) => sim.s.buildings.filter((b) => b.type === 'mangrove' && b.state === 'active');
const cache = new WeakMap<Building, { d: V3; s: number }[]>();
/** Onde cada árvore fica: a faixa entre a maré e a areia, da mais perto para a mais longe. */
export function groveSpots(sim: Sim, b: Building): { d: V3; s: number }[] {
  let l = cache.get(b); if (l) return l; const P = sim.planet, g = P.grid, out: { d: V3; s: number; k: number }[] = [];
  for (const c of g.within(b.dir, GROVE.r / R)) { const q = P.finalDepth(c); if (P.wKind[c] !== 1 && !(q > -0.35 && P.wHigh[c] === 0)) continue; if (q < -0.4 || q > 0.85) continue; const d = g.dir(c), m = angle(d, b.dir) * R; if (m < 2.6 || sim.s.buildings.some((o) => o !== b && o.type !== 'mangrove' && angle(o.dir, d) * R < 4.5)) continue; out.push({ d, s: 0.75 + hash01(c, 4) * 0.5, k: m + hash01(c, 7) * 5 }); }
  out.sort((x, y) => x.k - y.k); l = []; for (const q of out) { if (l.length >= GROVE.trees) break; if (l.every((o) => angle(o.d, q.d) * R > 1.9)) l.push({ d: q.d, s: q.s }); } cache.set(b, l); return l;
}
/** Densidade da mata, de 0 a 1. */
export const groveK = (b: Building) => clamp(b.grove ?? 0);
/** Quanto a cheia chega enfraquecida aqui: 1 é nada, 0 é toda segura. */
export function floodCut(sim: Sim, d: V3): number { let k = 0; for (const b of groves(sim)) { const m = angle(b.dir, d) * R; if (m < GROVE.guard) k = Math.max(k, groveK(b) * GROVE.block * clamp((GROVE.guard - m) / 12)); } return 1 - k; }
export const nursery = (sim: Sim) => Math.min(1.6, groves(sim).reduce((a, b) => a + groveK(b), 0));
export function updateGroves(sim: Sim, dt: number) {
  const l = groves(sim); if (!l.length) return; const q = clamp(sim.s.env.waterQ / 60, 0.25, 1.1);
  for (const b of l) { const was = b.grove ?? 0; b.grove = clamp(was + (dt / GROVE.time) * q * (0.5 + 0.5 * Math.min(1, sfx(sim, 'regen')))); if (was < 0.5 && b.grove >= 0.5) { sim.toast('good', 'O manguezal fechou: filhotes de peixe entre as raízes', b.dir, 'mangrove'); sim.once('mangrove:half'); } if (was < 1 && b.grove >= 1) sim.once('mangrove:full'); sim.s.env.waterQ = Math.min(100, sim.s.env.waterQ + GROVE.clean * dt * b.grove); }
}
