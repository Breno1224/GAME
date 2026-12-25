import { DYES, HAT, SEW, SUIT, fitOk, type Fit, type WearFx } from '../../data/clothes';
import type { Bag, ResId } from '../../data/resources';
import type { Sim } from '../sim';
import type { Colonist, SkillKey, Task, WearS } from '../state';
import { face, reachOf, walk, type Res } from './colonists';
import { isAdult, isKid, person, stage } from './population';
import { tale } from './social';
import { addRelic } from './museum';

export const blankWear = (): WearS => ({ orders: [], made: 0 });
export const plainFit = (c: Colonist): Fit => { const hex = c.look.trim.toLowerCase(), lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = lum(hex); let best = 7, bd = 1e9; DYES.forEach((d, i) => { const b = lum(d), v = a.reduce((s, x, k) => s + (x - b[k]) ** 2, 0); if (v < bd) { bd = v; best = i; } }); return { suit: 'field', c: 0, d: best, hat: null, h: best }; };
export const fitOf = (c: Colonist): Fit => c.look.fit ?? plainFit(c);
const same = (a: Fit, b: Fit) => a.suit === b.suit && a.c === b.c && a.d === b.d && a.hat === b.hat && (a.hat === null || a.h === b.h);
export function fitCost(c: Colonist, f: Fit): Bag {
  const now = fitOf(c), out: Bag = {}, add = (b: Bag) => { for (const [r, n] of Object.entries(b) as [ResId, number][]) out[r] = (out[r] ?? 0) + n; };
  if (!isKid(c)) { if (now.suit !== f.suit) add(SUIT[f.suit].cost); else if (now.c !== f.c || now.d !== f.d) add({ fiber: 2 }); } if (f.hat) { if (now.hat !== f.hat) add(HAT[f.hat].cost); else if (now.h !== f.h) add({ fiber: 1 }); } return Object.keys(out).length ? out : { fiber: 1 };
}
export const orderOf = (sim: Sim, id: string) => sim.s.wear.orders.find((o) => o.id === id);
export function whyNoFit(sim: Sim, c: Colonist, f: Fit): string | null {
  if (!sim.active('atelier').length) return 'Construa o Ateliê de roupas'; if (stage(c) === 'baby') return 'Bebês já têm a mantinha deles'; if (!fitOk(f)) return 'Modelo desconhecido'; if (orderOf(sim, c.id)) return 'Já há uma encomenda para esta pessoa';
  if (sim.s.wear.orders.length >= SEW.max) return 'A fila do ateliê está cheia'; if (isKid(c) && f.hat && !HAT[f.hat].kid) return 'Grande demais para criança'; if (same(fitOf(c), f)) return 'Já está vestindo isto'; return sim.has(fitCost(c, f)) ? null : 'Falta material';
}
export function orderFit(sim: Sim, c: Colonist, f: Fit): boolean { if (whyNoFit(sim, c, f)) return false; const bag = fitCost(c, f); sim.pay(bag); sim.s.wear.orders.push({ id: c.id, fit: { ...f }, t: 0, bag }); return true; }
export function cancelFit(sim: Sim, id: string) { const o = orderOf(sim, id); if (!o) return; if (o.t < 1) sim.give(o.bag); sim.s.wear.orders = sim.s.wear.orders.filter((x) => x !== o); }
/** Costura pendente: quem trabalha na oficina assume. */
export const sewing = (sim: Sim) => sim.s.wear.orders.find((o) => o.t < 1);
export const dressTask = (sim: Sim, c: Colonist): Task | null => { if (!sim.s.wear.orders.length) return null; const o = orderOf(sim, c.id), b = o && o.t >= 1 ? sim.active('atelier')[0] : undefined; return b ? { kind: 'dress', b: b.id, phase: 0, t: 0 } : null; };
export function sewStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const b = sim.b(t.b), o = sewing(sim); if (!b || b.state !== 'active' || b.paused || !o) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, b.dir); c.anim = 'work'; b.status = 'ok'; c.xp.craft += dt * 0.6; o.t = Math.min(1, o.t + (dt * sim.skill(c, 'craft') * eff * sim.speedOf(b)) / SEW.time); if (o.t >= 1) { o.by = c.id; const who = person(sim, o.id); if (who) sim.toast('info', `Roupa pronta: ${who.name} já pode buscar no ateliê`, b.dir, 'shirt'); } return 'run';
}
export function dressStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b), o = orderOf(sim, c.id); if (!b || !o || o.t < 1) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, b.dir); c.anim = 'inspect'; t.t += dt; c.inside = 0.3; if (t.t < 2.2) return 'run'; wear(sim, c, o.fit); const by = person(sim, o.by); sim.s.wear.orders = sim.s.wear.orders.filter((x) => x !== o); sim.s.wear.made++;
  if (by && by !== c && sim.s.wear.made % 3 === 1) tale(sim, [c.id, by.id], `${c.name} se olhou no vidro do ateliê três vezes. ${by.name} fingiu não ver.`, 'shirt'); sim.toast('good', `${c.name} estreou roupa nova`, c.pos, 'shirt'); sim.once('wear'); addRelic(sim, 'k_needle'); return 'done';
}
/** Troca a ficha visual inteira, para o modelo e o retrato perceberem a mudança. */
export function wear(sim: Sim, c: Colonist, f: Fit) { c.look = { ...c.look, fit: { ...f }, trim: isAdult(c) || isKid(c) ? DYES[f.d] : c.look.trim }; sim.bus.emit('wear', { id: c.id }); }

const fxs = (c: Colonist): WearFx[] => { const f = c.look.fit; return f ? [isKid(c) ? {} : SUIT[f.suit].fx, f.hat ? HAT[f.hat].fx : {}] : []; };
export function wearFx(c: Colonist, k: Exclude<keyof WearFx, 'skill'>): number { let m = 1; for (const x of fxs(c)) m *= x[k] ?? 1; return m; }
export function wearSkill(c: Colonist, k: SkillKey): number { let m = 1; for (const x of fxs(c)) m *= x.skill?.[k] ?? 1; return m; }
