import { clamp, offsetBearing, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { COUNCIL, MOTION, MOTIONS, type MotionDef } from '../../data/council';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, CouncilS } from '../state';
import { plaza } from './feast';
import { danger } from './kids';
import { isAdult, isKid, person, stage } from './population';
import { befriend, tale } from './social';
import { openSpot, rejoice } from './family';
import { addRelic } from './museum';

export const blankCouncil = (): CouncilS => ({ next: 0, n: 0, open: null, laws: [], trust: COUNCIL.trust, quest: null, log: [], used: [] });
export const hallOpen = (sim: Sim) => sim.s.buildings.some((b) => b.type === 'hall' && b.state === 'active' && b.hp > 0);
const voters = (sim: Sim) => sim.s.colonists.filter((c) => c.grow > 0 && stage(c) !== 'baby' && c.down <= 0);
export const councilReady = (sim: Sim) => sim.s.colonists.filter((c) => stage(c) !== 'baby').length >= COUNCIL.min;
/** Multiplicador das leis em vigor. */
export function lawMult(sim: Sim, k: MultKey): number { let m = 1; for (const l of sim.s.council.laws) if (l.until > sim.s.time) m *= l.fx[k] ?? 1; return m; }
/** Ritmo geral: vila que confia trabalha com gosto. Antes de existir conselho, nada muda. */
export const pace = (sim: Sim) => (sim.s.council.n ? COUNCIL.pace[0] + (COUNCIL.pace[1] - COUNCIL.pace[0]) * (sim.s.council.trust / 100) : 1);
const code = (id: string) => { let n = 11; for (const x of id) n = (n * 31 + x.charCodeAt(0)) >>> 0; return n; };
/** De que lado cada pessoa está: o jeito, os gostos e um pouco de humor do dia. */
function opinion(sim: Sim, c: Colonist, m: MotionDef): number {
  let best = 0, bs = -1; m.options.forEach((o, i) => { let v = hash01(code(c.id) + sim.s.council.n * 7, i + 1) * 0.9; if (c.soul) { for (const t of c.soul.traits) if (o.pro.includes(t)) v += 0.8; if (o.pro.includes(c.soul.like)) v += 0.7; if (o.pro.includes(c.soul.not)) v -= 0.4; } if (o.quest) v += isKid(c) ? 2 : 0.6; if (v > bs) { bs = v; best = i; } }); return best;
}
const has = (sim: Sim, m: MotionDef) => !!m.want?.some((t) => sim.s.buildings.some((b) => b.type === t));
function pick(sim: Sim): { m: MotionDef; by: Colonist } | null {
  const C = sim.s.council, l = voters(sim), kids = l.filter(isKid), grown = l.filter((c) => !isKid(c)); if (!grown.length) return null;
  const ok = MOTIONS.filter((m) => !C.used.slice(-9).includes(m.id) && (!m.kids || kids.length > 0) && (!m.want || (!C.quest && m.want.some((t) => sim.unlocked(t)) && (m.id === 'askhome' ? sim.beds - sim.s.colonists.length < 4 : !has(sim, m)))) && (m.id !== 'fleet' || sim.s.boats.length > 0)); if (!ok.length) return null;
  const m = C.n === 1 && !hallOpen(sim) && ok.some((x) => x.id === 'askhall') ? MOTION.askhall : ok[Math.floor(hash01(sim.def.gen.seed + C.n * 13, 5) * ok.length) % ok.length], from = m.kids ? kids : grown, liked = from.filter((c) => c.soul && m.options[0].pro.some((p) => c.soul!.traits.includes(p as never) || c.soul!.like === p)), who = liked.length ? liked : from; return { m, by: who[Math.floor(hash01(C.n, 8) * who.length) % who.length] };
}
export function openMotion(sim: Sim, force?: string): boolean {
  const C = sim.s.council, p = force ? { m: MOTION[force], by: voters(sim)[0] } : pick(sim); if (!p?.m || !p.by) return false; const votes: Record<string, number> = {}; for (const c of voters(sim)) votes[c.id] = c === p.by ? 0 : opinion(sim, c, p.m);
  C.n++; C.used.push(p.m.id); if (C.used.length > 20) C.used.shift(); C.open = { id: p.m.id, by: p.by.id, t: 0, votes }; sim.toast('info', `Assembleia: ${p.by.name} tem um pedido. ${p.m.title}.`, p.by.pos, 'council'); sim.once('council'); sim.bus.emit('council', { what: 'open' }); gather(sim, p.by); return true;
}
/** Uma roda de gente na praça enquanto se discute. */
function gather(sim: Sim, by: Colonist) {
  const F = sim.s.family; if (F.on || sim.s.feast.on || danger(sim)) return; const at = openSpot(sim, sim.active('hall')[0] ?? plaza(sim), 3), P = sim.planet, fill = sim.s.env.hydro / 100, seats: V3[] = [], who = [by, ...voters(sim).filter((c) => c !== by && c.inside <= 0 && c.aboard === undefined && !c.via && !c.task?.order && !c.sick)].slice(0, 12);
  for (let r = 2.3, n = 8; seats.length < who.length && r < 12; r += 1.3, n += 4) for (let k = 0; k < n && seats.length < who.length; k++) { const d = offsetBearing(at, (k / n) * 6.283, r / R), c = P.grid.cellAt(d); if (P.passable(c, fill) && P.depth(c, fill) < 0.05) seats.push(d); }
  if (seats.length < who.length) return; F.on = { k: 'council', t: 0, at, to: at, who: who.map((c) => c.id), seats, a: by.id, rich: false }; for (const c of who) if (c.task && c.task.kind !== 'care' && !Object.keys(c.inv).length) sim.drop(c);
}
export const tally = (sim: Sim): number[] => { const o = sim.s.council.open; if (!o) return []; const n = MOTION[o.id].options.map(() => 0); for (const v of Object.values(o.votes)) n[v]++; return n; };
export const whyNoVote = (sim: Sim, i: number): string | null => { const o = sim.s.council.open, d = o && MOTION[o.id].options[i]; return !d ? 'Nada em pauta' : d.cost && !sim.has(d.cost) ? 'Faltam recursos' : null; };
export function decide(sim: Sim, i: number, silent = false): boolean {
  const C = sim.s.council, o = C.open; if (!o || (whyNoVote(sim, i) && !silent)) return false; const m = MOTION[o.id], d = m.options[i], n = tally(sim), top = Math.max(...n), by = person(sim, o.by), paid = !d.cost || sim.has(d.cost); C.open = null; C.next = sim.day + COUNCIL.every;
  const like = n[i] === top; C.trust = clamp(C.trust + (silent ? COUNCIL.silent : like ? COUNCIL.follow : COUNCIL.against), 0, 100); if (paid) {
    if (d.cost) sim.pay(d.cost); if (d.gain) sim.give(d.gain); if (d.law) law(sim, d.law.name, d.law.fx); if (d.joy) rejoice(sim, sim.s.colonists, d.joy); if (d.bond) { const l = voters(sim); for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) befriend(sim, l[a], l[b], d.bond); }
    if (d.quest) C.quest = { id: m.id, by: o.by, until: sim.s.time + 4 * 480, n0: count(sim, m) }; }
  C.log.push({ t: Math.round(sim.s.time), text: `${m.title}: ${d.label.toLowerCase()} (${n.join(' a ')})` }); if (C.log.length > 14) C.log.shift(); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `decidiu em assembleia: ${d.label.toLowerCase()}` });
  sim.toast(like || silent ? 'good' : 'warn', silent ? `O conselho cansou de esperar e decidiu: ${d.label.toLowerCase()}` : like ? `Decidido com a maioria: ${d.label.toLowerCase()}` : `Decidido contra a maioria: ${d.label.toLowerCase()}. A confiança caiu.`, undefined, 'council');
  if (by && !silent) tale(sim, [by.id], like && i === 0 ? `${by.name} defendeu “${m.title.toLowerCase()}” e ganhou. Comemorou com os dois braços.` : `${by.name} defendeu “${m.title.toLowerCase()}” na assembleia. Vai tentar de novo.`, 'council'); addRelic(sim, 'k_gavel'); sim.bus.emit('council', { what: 'done' }); return true;
}
function law(sim: Sim, name: string, fx: Partial<Record<MultKey, number>>) { const C = sim.s.council, k = hallOpen(sim) ? 1 : 0; C.laws = C.laws.filter((l) => l.until > sim.s.time && l.name !== name); while (C.laws.length >= COUNCIL.laws[k]) C.laws.shift(); C.laws.push({ name, fx, until: sim.s.time + COUNCIL.days[k] * 480 }); }
const count = (sim: Sim, m: MotionDef) => sim.s.buildings.filter((b) => b.state === 'active' && m.want?.includes(b.type)).length;
/** Uma vez por segundo. */
export function updateCouncil(sim: Sim, dt: number) {
  const C = sim.s.council, q = C.quest;
  if (C.laws.length && C.laws.some((l) => l.until <= sim.s.time)) { for (const l of C.laws) if (l.until <= sim.s.time) sim.toast('info', `Acabou o prazo da lei “${l.name}”`, undefined, 'council'); C.laws = C.laws.filter((l) => l.until > sim.s.time); }
  if (q) { const m = MOTION[q.id], by = person(sim, q.by); if (count(sim, m) > q.n0) { C.quest = null; C.trust = clamp(C.trust + COUNCIL.kept, 0, 100); rejoice(sim, sim.s.colonists, 1); sim.toast('good', `Promessa cumprida: ${m.title.toLowerCase()}. A vila inteira comemorou.`, undefined, 'council'); if (by) tale(sim, [by.id], `${by.name} pediu, e a obra ficou pronta. Foi a primeira pessoa a usar.`, 'council'); sim.once('council:kept'); }
    else if (q.until <= sim.s.time) { C.quest = null; C.trust = clamp(C.trust + COUNCIL.broken, 0, 100); sim.toast('warn', `Promessa esquecida: ${m.title.toLowerCase()}. A confiança caiu.`, undefined, 'council'); } }
  if (C.open) { C.open.t += dt; if (C.open.t > COUNCIL.wait) { const n = tally(sim); decide(sim, n.indexOf(Math.max(...n)), true); } return; }
  if (!councilReady(sim) || sim.s.core.on && !sim.s.ended) return; if (!C.next) { C.next = sim.day + 1; return; }
  if (sim.day >= C.next && sim.dayPhase > 0.12 && sim.dayPhase < 0.45 && !sim.s.family.on && !sim.s.feast.on && sim.adults.some(isAdult)) { if (!openMotion(sim)) C.next = sim.day + 1; }
}
