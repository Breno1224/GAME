import { homeCalm } from './homes';
import { angle, offsetBearing } from '../../core/math';
import { hash01 } from '../../core/rng';
import { FIGHT, FIGHTS, FIGHT_OF, type FightDef } from '../../data/mayor';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, FightS, PeaceS } from '../state';
import { cheer } from './family';
import { isKid, person, stage } from './population';
import { befriend, bondOf, tale, traitsOf } from './social';
import { leadOf } from './mayor';

/** Brigas: duas pessoas se estranham, e alguém precisa ouvir as duas versões. */
export const blankPeace = (): PeaceS => ({ list: [], next: 0, n: 0, solved: 0, log: [] });
const grown = (c: Colonist) => !isKid(c) || stage(c) === 'teen';
export const madAt = (sim: Sim, id: string) => sim.s.peace.list.find((f) => f.a === id || f.b === id);
/** Cara fechada atrapalha um pouco o trabalho. */
export const madWork = (sim: Sim, c: Colonist) => (sim.s.peace.list.length && madAt(sim, c.id) ? FIGHT.work : 1);
const fill = (t: string) => t;
export const fightText = (f: FightS): FightDef => FIGHT_OF[f.k];
/** Quem combina menos se estranha mais; amigos do peito quase nunca. */
function clash(sim: Sim, a: Colonist, b: Colonist): number {
  const A = a.soul, B = b.soul; if (!A || !B) return -1; const v = bondOf(sim, a.id, b.id); if (a.partner === b.id) return 0.2; if (v > 85) return -1; const has = (c: Colonist, t: string) => traitsOf(c).some((x) => x.id === t);
  return 0.6 + (A.not === B.like ? 1.3 : 0) + (B.not === A.like ? 1.3 : 0) + ((has(a, 'owl') && has(b, 'early')) || (has(b, 'owl') && has(a, 'early')) ? 1.2 : 0) + ((has(a, 'cheer') && has(b, 'shy')) || (has(b, 'cheer') && has(a, 'shy')) ? 0.6 : 0) - (has(a, 'calm') || has(b, 'calm') ? 0.5 : 0) - homeCalm(sim, a, b) - v / 90;
}
export function startFight(sim: Sim, a?: Colonist, b?: Colonist, k?: string): boolean {
  const P = sim.s.peace, l = sim.s.colonists.filter((c) => grown(c) && c.down <= 0 && !c.crit && !madAt(sim, c.id)); if (!a || !b) { let bs = -1; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const v = clash(sim, l[i], l[j]) + hash01(P.n * 31 + i, j) * 1.5; if (v > bs && angle(l[i].pos, l[j].pos) * R < 70) { bs = v; a = l[i]; b = l[j]; } } if (!a || !b || bs <= 0) return false; }
  const used = P.log.slice(-7).map((x) => x.k), pool = FIGHTS.filter((f) => !used.includes(f.id)), d = k ? FIGHT_OF[k] : pool[Math.floor(hash01(sim.def.gen.seed + P.n, 12) * pool.length) % pool.length]; if (hash01(P.n, 3) < 0.5 && !k) [a, b] = [b, a];
  P.n++; P.list.push({ a: a.id, b: b.id, k: d.id, t: 0 }); befriend(sim, a, b, FIGHT.hit); sim.toast('warn', `${a.name} e ${b.name} brigaram: ${d.title.toLowerCase()}`, a.pos, 'fight'); sim.once('fight'); sim.bus.emit('mayor', { what: 'fight' }); return true;
}
export type Verdict = 'a' | 'b' | 'mid';
/** Resolve a briga. A saída justa aproxima os dois; a injusta deixa marca. */
export function settle(sim: Sim, f: FightS, v: Verdict): 'fair' | 'fine' | 'unfair' {
  const P = sim.s.peace, d = FIGHT_OF[f.k], a = person(sim, f.a), b = person(sim, f.b), how = d.fair === v ? 'fair' : v === 'mid' ? 'fine' : 'unfair'; P.list = P.list.filter((x) => x !== f); P.log.push({ k: f.k, a: a?.name ?? '', b: b?.name ?? '', t: Math.round(sim.s.time), how, end: fill(d.end[v]) }); if (P.log.length > 14) P.log.shift(); if (!a || !b) return how;
  befriend(sim, a, b, how === 'fair' ? FIGHT.fair : how === 'fine' ? FIGHT.fine : FIGHT.unfair); tale(sim, [a.id, b.id], `${d.title}. ${d.end[v]}`, how === 'unfair' ? 'fight' : 'heart'); const M = sim.s.mayor.on, up = how === 'fair' ? 4 : how === 'fine' ? 1 : -4; if (M) M.app = Math.max(0, Math.min(100, M.app + up)); if (sim.s.council.n) sim.s.council.trust = Math.max(0, Math.min(100, sim.s.council.trust + up / 2));
  if (how !== 'unfair') { P.solved++; const days = how === 'fair' ? FIGHT.joy : FIGHT.joy / 2; cheer(sim, a, days); cheer(sim, b, days); hug(sim, a, b); sim.once('peace'); } sim.toast(how === 'unfair' ? 'warn' : 'good', how === 'unfair' ? `${(v === 'a' ? b : a).name} achou injusto e saiu sem falar com ninguém` : `${a.name} e ${b.name} fizeram as pazes`, a.pos, how === 'unfair' ? 'fight' : 'heart'); sim.bus.emit('mayor', { what: how === 'unfair' ? 'fight' : 'peace' }); return how;
}
/** Os dois se procuram e conversam, frente a frente. */
function hug(sim: Sim, a: Colonist, b: Colonist) {
  const ok = (c: Colonist) => c.down <= 0 && !c.sick && c.aboard === undefined && !c.via && !c.queue.length && !c.task?.order && c.id !== sim.pilot?.id && c.inside <= 0 && !Object.values(c.inv).some((n) => (n ?? 0) > 0); if (!ok(a) || !ok(b) || angle(a.pos, b.pos) * R > 60) return;
  const P = sim.planet, f = sim.s.env.hydro / 100, open = (d: typeof a.pos) => { const c = P.grid.cellAt(d); return P.passable(c, f) && P.depth(c, f) < 0.05; }; for (let k = 0; k < 8; k++) { const m = offsetBearing(b.pos, k * 2.4, (1 + k * 0.5) / R), n = offsetBearing(m, k * 2.4, 1 / R); if (!open(m) || !open(n)) continue; for (const [c, o, d, how] of [[a, b, n, 'talk'], [b, a, m, undefined]] as const) { if (c.task) sim.drop(c); c.task = { kind: 'chat', dir: d, who: o.id, topic: (o.soul ?? c.soul)!.like, phase: 0, t: 0, how }; c.path = undefined; c.pathKey = undefined; } return; }
}
export function updatePeace(sim: Sim, dt: number) {
  const P = sim.s.peace, l = sim.s.colonists.filter(grown); if (l.length < FIGHT.min && !P.list.length) return;
  for (const f of [...P.list]) { f.t += dt; const a = person(sim, f.a), b = person(sim, f.b); if (!a || !b) { P.list = P.list.filter((x) => x !== f); continue; }
    if (f.t < FIGHT.cool * 480) continue; // Ninguém ajudou: ou alguém cuidadoso faz a ponte, ou o assunto esfria mal resolvido.
    const m = l.find((c) => c !== a && c !== b && traitsOf(c).some((t) => t.id === 'kind' || t.id === 'patient')); if (m && hash01(P.n, Math.floor(f.t)) < 0.6) { const h = settle(sim, f, FIGHT_OF[f.k].fair); if (h === 'fair') tale(sim, [m.id, a.id, b.id], `${m.name} sentou entre ${a.name} e ${b.name} e só levantou quando os dois riram.`, 'heart'); } else { P.list = P.list.filter((x) => x !== f); befriend(sim, a, b, FIGHT.cold); P.log.push({ k: f.k, a: a.name, b: b.name, t: Math.round(sim.s.time), how: 'cold', end: 'O tempo passou por cima. O assunto ficou embaixo.' }); if (P.log.length > 14) P.log.shift(); sim.toast('info', `${a.name} e ${b.name} pararam de discutir, mas não fizeram as pazes`, a.pos, 'fight'); } }
  if (l.length < FIGHT.min || sim.day < FIGHT.from || (sim.s.core.on && !sim.s.ended)) return; if (!P.next) { P.next = sim.s.time + 200; return; }
  if (sim.s.time < P.next || P.list.length >= FIGHT.max || sim.dayPhase > 0.6 || sim.s.family.on || sim.s.feast.on) return;
  const calm = leadOf(sim)?.peace ?? 1, big = l.length > 14 ? 0.75 : 1; P.next = sim.s.time + (FIGHT.every[0] + hash01(P.n, 8) * (FIGHT.every[1] - FIGHT.every[0])) * 480 * calm * big; startFight(sim);
}
