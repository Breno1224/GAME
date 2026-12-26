import { hash01 } from '../../core/rng';
import { angle, offsetBearing } from '../../core/math';
import type { MultKey } from '../../data/techs';
import { RARE, WISHES, WONDER, WONDERS, type WishId, type WonderId } from '../../data/wonders';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, Task, WonderS } from '../state';
import { walk, type Res } from './colonists';
import { danger } from './kids';
import { befriend } from './social';

/** Fenômenos raros: aparecem sozinhos na hora certa do dia, a vila para e olha, e cada um deixa alguma coisa. */
export const blankWonder = (): WonderS => ({ on: null, next: RARE.first, n: 0, seen: {}, wish: null, bow: 0 });
export const wonderNow = (sim: Sim) => { const o = sim.s.wonder.on; return o && WONDER[o.id]; };
/** Força do fenômeno agora, de 0 a 1: entra e sai devagar. */
export const wonderK = (sim: Sim, id?: WonderId) => { const o = sim.s.wonder.on; return !o || (id && o.id !== id) ? 0 : Math.max(0, Math.min(1, o.t / 9, (WONDER[o.id].dur - o.t) / 12)); };
export const stormy = (sim: Sim) => sim.s.events.active.some((e) => ['sandstorm', 'lightning', 'blizzard', 'acid', 'meteors', 'eruption', 'heatwave'].includes(e.id));
export const fits = (sim: Sim, id: WonderId) => { const w = WONDER[id], p = sim.dayPhase, E = sim.s.env; return p >= w.when[0] && p <= w.when[1] && E.hydro >= w.hydro && E.air >= w.air && !stormy(sim); };
export function startWonder(sim: Sim, id: WonderId) {
  const W = sim.s.wonder, w = WONDER[id]; W.on = { id, t: 0, k: W.n * 17 + sim.def.gen.seed }; W.n++; W.seen[id] = (W.seen[id] ?? 0) + 1; if (id === 'bow') W.bow = sim.s.time + 480; if (id === 'shower') W.wish = W.wish && W.wish.until > sim.s.time ? W.wish : null;
  sim.toast('find', `${w.name} sobre a vila! ${w.tip}`, sim.planet.base, w.icon); sim.once('wonder:' + id); sim.bus.emit('wonder', { id }); if (W.seen[id] === 1) sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `viu pela primeira vez: ${w.name.toLowerCase()}` });
}
export const canWish = (sim: Sim) => sim.s.wonder.on?.id === 'shower' && !(sim.s.wonder.wish && sim.s.wonder.wish.until > sim.s.time);
export function wish(sim: Sim, id: WishId): boolean { if (!canWish(sim)) return false; sim.s.wonder.wish = { id, until: sim.s.time + RARE.wish }; sim.toast('good', `Pedido feito: ${WISHES[id].name.toLowerCase()}`, undefined, 'star'); return true; }
export function wonderMult(sim: Sim, k: MultKey): number { const W = sim.s.wonder, w = W.wish && W.wish.until > sim.s.time ? W.wish.id : null; return (w && (WISHES[w].k === k || (w === 'plenty' && k === 'gather')) ? WISHES[w].v : 1) * (k === 'crop' && W.bow > sim.s.time ? RARE.bow : 1); }
/** Luz que passa pela neblina até os painéis. */
export const mistSun = (sim: Sim) => 1 - (1 - RARE.dim) * wonderK(sim, 'mist');
/** Quem está de folga para para olhar, uma vez por fenômeno. */
export const gazeTask = (sim: Sim, c: Colonist): Task | null => { const o = sim.s.wonder.on; if (!o || o.t > WONDER[o.id].dur - 24 || (c.gazed ?? -1) === sim.s.wonder.n || danger(sim) || c.sick || c.hurt) return null; c.gazed = sim.s.wonder.n; if (hash01(sim.s.wonder.n, c.id.length * 31 + c.id.charCodeAt(c.id.length - 1)) > (sim.s.colonists.length < 5 ? 0.4 : 0.75)) return null; // equipe pequena: nem todo mundo pode parar
  return { kind: 'gaze', dir: offsetBearing(sim.planet.base, hash01(c.id.charCodeAt(0), sim.s.wonder.n) * 6.283, (7 + hash01(c.id.length, sim.s.wonder.n + 3) * 9) / R), phase: 0, t: 0 }; };
export function gazeStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const o = sim.s.wonder.on; if (!t.phase) { const w = walk(sim, c, t.dir!, 1.5, dt); if (w === 'blocked') t.phase = 1; if (w === 'moving') return 'run'; t.phase = 1; t.t = 0; } t.t += dt; c.anim = o ? (Math.floor(t.t / 5 + c.id.length) % 4 === 1 ? 'clap' : 'sit') : 'idle'; c.needs.rest = Math.min(100, c.needs.rest + 0.7 * dt);
  if (o && t.t < 26) return 'run'; c.joy = Math.max(c.joy ?? 0, sim.s.time + 320); const l = sim.s.colonists.filter((x) => x !== c && x.task?.kind === 'gaze' && angle(x.pos, c.pos) * R < 9); if (l[0]) befriend(sim, c, l[0], 1.5); return 'done';
}
/** Uma vez por segundo. */
export function updateWonders(sim: Sim, dt: number) {
  const W = sim.s.wonder; if (W.on) { const w = WONDER[W.on.id]; W.on.t += dt; if (W.on.id === 'mist') sim.addStock('water', RARE.dew * dt * wonderK(sim)); if (W.on.t >= w.dur || (stormy(sim) && W.on.t > 12 && W.on.t < w.dur - 12)) { if (W.on.t >= w.dur) W.on = null; else W.on.t = w.dur - 12; if (!W.on) { W.next = sim.s.time + RARE.gap[0] + hash01(W.n, sim.def.gen.seed) * (RARE.gap[1] - RARE.gap[0]); if (hash01(W.n, 77) < 0.5 && W.seen.shower && w.id === 'shower') { sim.addStock('crystal', 2); sim.toast('info', 'De manhã, dois cristais novos no telhado do depósito', undefined, 'meteor'); } } } return; }
  if (sim.s.time < W.next || sim.s.family.on) return; const l = WONDERS.filter((w) => fits(sim, w.id)); if (!l.length) return; l.sort((a, b) => (W.seen[a.id] ?? 0) - (W.seen[b.id] ?? 0)); startWonder(sim, l[0].id);
}
