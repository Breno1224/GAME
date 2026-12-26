import { addRelic } from './museum';
import { angle, clamp, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { FROST } from '../../data/waters';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, Task } from '../state';
import { walk, type Res } from './colonists';
import { danger } from './kids';
import { befriend } from './social';
import { sfx } from './seasons';
import { isKid, stage } from './population';

/** Lagos no inverno: o gelo fecha, aguenta gente, e avisa antes de abrir. */
export const blankFrost = () => ({ k: 0, firm: false, n: 0, skated: 0 });
export const cold = (sim: Sim) => sfx(sim, 'temp') <= -5;
/** Dá para pisar no gelo desta célula? */
export const iced = (sim: Sim, c: number) => sim.s.frost.firm && sim.planet.wKind[c] === 2;
/** Altura do gelo sobre o fundo do lago, para quem está em cima dele. */
export function iceLift(sim: Sim, d: V3): number { if (sim.s.frost.k < 0.08) return 0; const P = sim.planet, c = P.grid.cellAt(d); return P.wKind[c] === 2 ? Math.max(0, P.waterLevel(c, sim.s.env.hydro / 100) - P.heightAt(d)) : 0; }
let memo: { sim: Sim; at: V3 | null; r: number; day: number } | null = null;
/** O lago congelado mais perto da vila, com espaço para patinar: centro e raio. */
export function rink(sim: Sim): { at: V3; r: number } | null {
  if (!sim.s.frost.firm) return null; if (!memo || memo.sim !== sim || memo.day !== sim.day) {
    const P = sim.planet, fill = sim.s.env.hydro / 100, g = P.grid; memo = { sim, at: null, r: 0, day: sim.day }; let bs = 0; for (const c of g.within(P.base, FROST.reach / R)) { if (P.wKind[c] !== 2 || P.depth(c, fill) < 0.3 || (c & 3)) continue; const d = g.dir(c); let r = 9; for (let k = 0; k < 12 && r > 2; k++) for (let m = 2; m < r; m += 1) { const e = g.cellAt(offsetBearing(d, k * 0.524, m / R)); if (P.wKind[e] !== 2 || P.depth(e, fill) < 0.08) { r = m; break; } } if (r > bs) { bs = r; memo.at = d; memo.r = r; } } if (bs < 3) memo.at = null; }
  return memo.at ? { at: memo.at, r: memo.r } : null;
}
export function skateTask(sim: Sim, c: Colonist): Task | null {
  const q = rink(sim); if (!q || danger(sim) || c.hurt || c.sick || sim.s.colonists.filter((o) => o.task?.kind === 'skate').length >= FROST.max) return null; const a = hash01(Math.floor(sim.s.time), c.id.length + c.id.charCodeAt(0)) * 6.283; return { kind: 'skate', dir: offsetBearing(q.at, a, (q.r * 0.62) / R), phase: 0, t: 0 };
}
/** De dia, com o lago firme, quem está de folga às vezes vai patinar. */
export const skateNow = (sim: Sim, c: Colonist): Task | null => (sim.s.frost.firm && sim.dayPhase > 0.3 && sim.dayPhase < 0.62 && (c.skated ?? 0) !== sim.day && c.needs.food > 45 && c.needs.temp > 45 && hash01(sim.day, c.id.charCodeAt(0) + c.id.length) < (isKid(c) ? 0.9 : 0.4) && stage(c) !== 'baby' ? ((c.skated = sim.day), skateTask(sim, c)) : null);
export function skateStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const q = rink(sim); if (!q) return 'done'; if (!t.phase) { const w = walk(sim, c, t.dir!, 1.4, dt); if (w === 'blocked') return 'fail'; if (w === 'moving') return 'run'; t.phase = 1; t.t = 0; t.node = Math.round(hash01(Math.floor(sim.s.time * 3), c.id.charCodeAt(0)) * 628); }
  // Voltas em oito, cada pessoa na sua faixa, com um giro no lugar de vez em quando.
  t.t += dt; const sp = FROST.speed * (isKid(c) ? 0.85 : 1) * (0.85 + hash01(c.id.charCodeAt(0), 5) * 0.3), r = q.r * (0.42 + hash01(c.id.charCodeAt(1) || 7, 9) * 0.4), a = (t.node ?? 0) / 100 + (t.t * sp) / r, spin = (t.t + (t.node ?? 0) / 40) % 14 < 1.8; const k = r * (1 + 0.16 * Math.sin(a * 2)), to = offsetBearing(q.at, a, k / R); if (!spin) { if (angle(c.pos, to) > 1e-5) c.fwd = tangentTo(c.pos, to); c.pos = to; } else t.node = (t.node ?? 0) - ((dt * sp) / r) * 100;
  c.anim = spin ? 'spin' : 'skate'; const n = c.needs; n.rest = Math.min(100, n.rest + FROST.rest * dt); n.temp = Math.max(30, n.temp - 0.1 * dt);
  if (t.t < FROST.time * (t.order ? 1.6 : 1)) return 'run'; for (const o of sim.s.colonists) if (o !== c && o.task?.kind === 'skate') befriend(sim, c, o, 1.2); c.joy = Math.max(c.joy ?? 0, sim.s.time + 200); sim.s.frost.skated++; sim.once('skate'); addRelic(sim, 'k_skate'); return 'done';
}
/** Uma vez por segundo. */
export function updateFrost(sim: Sim, dt: number) {
  const F = sim.s.frost, was = F.firm, c = cold(sim) && sim.s.env.hydro > 8; F.k = clamp(F.k + (c ? dt / FROST.grow : -dt / FROST.melt)); F.firm = c ? F.k >= FROST.firm || (was && F.k > FROST.thin) : was && F.k > FROST.thin; if (F.firm === was) return;
  sim.navV++; memo = null; if (F.firm) { F.n++; if (rink(sim)) { sim.toast('info', 'O lago congelou: dá para atravessar e patinar', sim.planet.lake, 'skate'); sim.once('frozen'); } }
  else { sim.toast('info', 'O gelo do lago está afinando. Todo mundo para a margem!', sim.planet.lake, 'skate'); for (const p of sim.s.colonists) if (sim.planet.wKind[sim.planet.grid.cellAt(p.pos)] === 2) { if (p.task) sim.drop(p); const f = sim.nav.freeNear(p.pos, sim.s.env.hydro / 100, 24); if (f >= 0) sim.order(p, { kind: 'move', dir: sim.planet.grid.dir(f) }); } }
}
