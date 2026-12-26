import { angle, clamp } from '../../core/math';
import { CARES, CROP, CROPS, SOIL, type CareId, type CropId } from '../../data/soil';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, Land, Task } from '../state';
import { walk, reachOf, type Res } from './colonists';

/** Solo vivo: cada campo guarda nutrientes, minhocas, fungos e a memória do que já plantaram nele. */
export const living = (sim: Sim) => sim.tech('livingSoil');
export const fields = (sim: Sim) => sim.s.buildings.filter((b) => b.type === 'field' && b.state === 'active');
export const landOf = (b: Building): Land => (b.land ??= { ...SOIL.first, past: [], crop: 'wheat', next: null, straw: 0, todo: null });
export const vigor = (l: Land) => clamp(l.n * 0.45 + l.w * 0.3 + l.f * 0.25);
const strawOn = (sim: Sim, l: Land) => l.straw > sim.s.time;
/** Quanto a troca de cultura ajuda ou atrapalha a próxima colheita. */
export function turnOf(l: Land, k: CropId): number { const [a, b] = l.past; return !a ? 1 : a === k ? SOIL.same : b && b !== k && b !== a ? SOIL.turn2 : SOIL.turn; }
export const yieldOf = (l: Land, k: CropId) => (SOIL.lo + (SOIL.hi - SOIL.lo) * vigor(l)) * turnOf(l, k);
/** A sugestão do rodízio: se a terra está fraca, algo que devolve; senão, o que rende mais sem repetir. */
export function advise(l: Land): CropId {
  let best: CropId = 'wheat', bs = -1e9; for (const c of CROPS) { const v = c.out.food * turnOf(l, c.id) * 0.1 + (l.n < 0.45 ? c.n * 6 : c.n * 1.2) + (l.w < 0.35 ? c.w * 2 : 0) - (l.past[0] === c.id ? 1 : 0) - (l.past[1] === c.id ? 0.25 : 0); if (v > bs) { bs = v; best = c.id; } } return best;
}
export const cropNow = (sim: Sim, b: Building): CropId => (living(sim) ? landOf(b).crop : 'wheat');
/** Na hora de semear: a escolha de quem joga, o rodízio ou o de sempre. */
export function sowCrop(sim: Sim, b: Building) { if (!living(sim)) return; const l = landOf(b); l.crop = l.next ?? (sim.s.turns ? advise(l) : l.crop); }
export const cropTime = (sim: Sim, b: Building) => { if (!living(sim)) return 1; const l = landOf(b); return CROP[l.crop].time * (strawOn(sim, l) ? 0.92 : 1); };
/** O que sai da colheita, e o que ela deixa para trás. */
export function harvest(sim: Sim, b: Building, out: Partial<Record<string, number>>): { out: Partial<Record<string, number>>; k: number } {
  if (!living(sim)) return { out, k: 1 }; const l = landOf(b), c = CROP[l.crop], k = yieldOf(l, l.crop), same = l.past[0] === l.crop; l.n = clamp(l.n + c.n - (same ? SOIL.tired : 0)); l.w = clamp(l.w + c.w); l.f = clamp(l.f + c.f - (same ? 0.05 : 0)); l.past = [l.crop, ...l.past].slice(0, 4);
  if (l.past.length >= 3 && new Set(l.past.slice(0, 3)).size === 3) sim.once('soil:turn'); if (vigor(l) > 0.82) sim.once('soil:rich'); else if (vigor(l) < 0.22) sim.once('soil:poor'); return { out: c.out, k };
}
/** Campos ligados pelos fios dos fungos. */
export function netOf(sim: Sim, b: Building): Building[] { if (!b.land || b.land.f < SOIL.link) return []; return fields(sim).filter((o) => o !== b && o.land && o.land.f >= SOIL.link && angle(o.dir, b.dir) * R < SOIL.net); }
export function whyNoCare(sim: Sim, b: Building, k: CareId): string | null { const l = landOf(b); if (l.todo) return 'Já há um cuidado na fila'; if (k === 'straw' && strawOn(sim, l)) return 'Ainda há palha'; if ((k === 'compost' && l.n > 0.92) || (k === 'worms' && l.w > 0.85) || (k === 'fungi' && l.f > 0.85)) return 'A terra já está cheia disso'; return sim.has(CARES[k].cost) ? null : 'Falta material'; }
export function care(sim: Sim, b: Building, k: CareId): boolean { if (whyNoCare(sim, b, k)) return false; sim.pay(CARES[k].cost); landOf(b).todo = k; return true; }
export function tendStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b!), l = b?.land; if (!b || !l?.todo) return 'done'; const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'moving') return 'run'; t.t += dt; c.anim = l.todo === 'straw' ? 'pick' : 'plant'; if (t.t < SOIL.work) return 'run';
  const k = l.todo; l.todo = null; if (k === 'compost') { l.n = clamp(l.n + 0.38); l.w = clamp(l.w + 0.06); } else if (k === 'worms') l.w = clamp(l.w + 0.32); else if (k === 'fungi') l.f = clamp(l.f + 0.34); else l.straw = sim.s.time + SOIL.straw; sim.bus.emit('soil', { b }); return 'done';
}
/** Uma vez por segundo. */
export function updateSoil(sim: Sim, dt: number) {
  if (!living(sim)) return; const l = fields(sim), veg = sim.s.env.veg / 100;
  for (const b of l) { const q = landOf(b), straw = strawOn(sim, q), g = dt * SOIL.grow; const w = clamp(0.1 + q.n * 0.42 + (straw ? 0.3 : 0) + sim.s.env.soil / 500), f = clamp(0.06 + veg * 0.34 + (straw ? 0.34 : 0) + (q.past[0] === 'clover' ? 0.12 : 0)); q.w += (w - q.w) * g; q.f += (f - q.f) * g * 0.8; q.n = clamp(q.n + dt * 0.00009 * (q.w + q.f)); }
  // Os fios dos fungos levam nutriente de quem tem para quem falta.
  if (Math.floor(sim.s.time) % 5 === 0) for (const b of l) for (const o of netOf(sim, b)) if (o.id > b.id) { const d = (b.land!.n - o.land!.n) * SOIL.share * 5; b.land!.n -= d; o.land!.n += d; sim.once('soil:net'); }
}
