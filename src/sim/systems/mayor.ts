import { addRelic } from './museum';
import { clamp, offsetBearing } from '../../core/math';
import { hash01 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { LEAD, LEADS, MAYOR, VOWS, type LeadDef, type LeadId, type VowId } from '../../data/mayor';
import type { Bag } from '../../data/resources';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, MayorS, RunnerS } from '../state';
import { plaza } from './feast';
import { danger } from './kids';
import { away } from './orbit';
import { isAdult, isKid, person, stage } from './population';
import { befriend, bondOf, tale } from './social';
import { openSpot, rejoice } from './family';

export const blankMayor = (): MayorS => ({ n: 0, on: null, race: null, past: [], fx: null, next: 0, habit: 0 });
export const cityHall = (sim: Sim) => sim.s.buildings.find((b) => b.type === 'cityhall' && b.state === 'active' && b.hp > 0);
const code = (id: string) => { let n = 23; for (const x of id) n = (n * 31 + x.charCodeAt(0)) >>> 0; return n; };
const match = (c: Colonist, d: LeadDef) => (c.soul ? c.soul.traits.filter((t) => d.pro.includes(t)).length + (d.pro.includes(c.soul.like) ? 1 : 0) - (d.pro.includes(c.soul.not) ? 0.5 : 0) : 0);
/** Quem está no cargo, mesmo que hoje esteja viajando. */
export const mayorOf = (sim: Sim): Colonist | null => { const o = sim.s.mayor.on; return o ? person(sim, o.id) ?? away(sim).find((c) => c.id === o.id) ?? null : null; };
export const leadOf = (sim: Sim): LeadDef | null => (sim.s.mayor.on ? LEAD[sim.s.mayor.on.k] : null);
const lerp = (r: number[], k: number) => r[0] + (r[1] - r[0]) * k;
/** Valor real de um bônus ou de uma desvantagem com a aprovação de agora. */
export const felt = (v: number, app: number, good: boolean) => 1 + (v - 1) * lerp(good ? MAYOR.up : MAYOR.down, app / 100);
export function leadMult(sim: Sim, k: MultKey): number {
  const M = sim.s.mayor, d = leadOf(sim); let m = 1; if (d) { if (d.up[k]) m *= felt(d.up[k], M.on!.app, true); if (d.down[k]) m *= felt(d.down[k], M.on!.app, false); }
  if (M.fx && M.fx.until > sim.s.time) m *= LEAD[M.fx.k].decree.fx?.[k] ?? 1; return m;
}
export const leadFriend = (sim: Sim) => leadOf(sim)?.friend ?? 1;

// ------------------------------------------------------------ promessas
const ENV: Partial<Record<VowId, 'air' | 'soil' | 'waterQ' | 'bio'>> = { air: 'air', soil: 'soil', water: 'waterQ', bio: 'bio' };
export function vowVal(sim: Sim, k: VowId): number {
  const e = ENV[k]; if (e) return sim.s.env[e]; switch (k) { case 'beds': return sim.beds; case 'tech': return sim.s.techs.length; case 'food': return sim.s.stock.food; case 'works': return Object.values(sim.s.stats.built).reduce((a, n) => a + (n ?? 0), 0); case 'relics': return sim.s.relics.length; default: return sim.s.peace.solved; }
}
export const vowPart = (sim: Sim, v: { k: VowId; from: number }) => clamp((vowVal(sim, v.k) - v.from) / VOWS[v.k].n);
const canVow = (sim: Sim, k: VowId) => { const e = ENV[k]; return e ? sim.s.env[e] < 100 - VOWS[k].n - 2 : k === 'food' ? sim.capOf('food') > sim.s.stock.food + VOWS.food.n : true; };

// ------------------------------------------------------------ eleição
const voters = (sim: Sim) => sim.s.colonists.filter((c) => !isKid(c) || stage(c) === 'teen');
export const runners = (sim: Sim) => sim.s.colonists.filter((c) => isAdult(c) && c.soul && !(sim.s.mayor.on?.id === c.id && sim.s.mayor.on.row >= MAYOR.row));
export function whyNoRace(sim: Sim): string | null { if (!cityHall(sim)) return 'Construa a Prefeitura'; if (sim.s.mayor.race) return 'A campanha já está na rua'; const n = runners(sim).length; return n < MAYOR.min ? `Faltam ${MAYOR.min - n} pessoas adultas para haver disputa` : null; }
export function startRace(sim: Sim): boolean {
  if (whyNoRace(sim)) return false; const M = sim.s.mayor, seed = sim.def.gen.seed + M.n * 17, used = new Set<LeadId>(), vows = new Set<VowId>();
  // Cada candidatura junta gente querida e um jeito de liderar que combina com a pessoa.
  const l = runners(sim).map((c) => ({ c, v: sim.s.colonists.reduce((a, o) => a + (o === c ? 0 : bondOf(sim, c.id, o.id)), 0) / Math.max(1, sim.s.colonists.length - 1) + hash01(code(c.id), seed) * 45 + (M.on?.id === c.id ? 20 : 0) })).sort((a, b) => b.v - a.v).slice(0, MAYOR.slate);
  const list: RunnerS[] = l.map(({ c }, i) => {
    const k = M.on?.id === c.id ? M.on.k : LEADS.filter((d) => !used.has(d.id)).map((d) => ({ d, v: match(c, d) + hash01(code(c.id) + seed, code(d.id)) * 0.7 })).sort((a, b) => b.v - a.v)[0].d.id; used.add(k);
    const ok = (Object.keys(VOWS) as VowId[]).filter((v) => canVow(sim, v) && !vows.has(v)), own = ok.filter((v) => VOWS[v].by.includes(k)), pool = own.length ? own : ok, v = pool[Math.floor(hash01(seed + i, 6) * pool.length) % pool.length]; vows.add(v); return { id: c.id, k, vow: v };
  });
  M.race = { t: 0, list, back: null }; sim.toast('info', `Eleição na vila: ${list.map((r) => person(sim, r.id)!.name).join(', ')}`, cityHall(sim)?.dir, 'cityhall'); sim.once('race'); sim.bus.emit('mayor', { what: 'race' }); return true;
}
/** Em quem cada pessoa votaria agora. O seu apoio pesa, mas não decide sozinho. */
export function poll(sim: Sim): { votes: number[]; by: Record<string, number>; push: number } {
  const q = sim.s.mayor.race, votes = q ? q.list.map(() => 0) : [], by: Record<string, number> = {}; if (!q) return { votes, by, push: 0 }; const all = voters(sim);
  for (const c of all) { let b = 0, bs = -1e9; q.list.forEach((r, i) => { const v = r.id === c.id ? 99 : bondOf(sim, c.id, r.id) / 38 + match(c, LEAD[r.k]) * 0.75 + hash01(code(c.id) + sim.s.mayor.n * 5, i + 3) * 0.9 + (sim.s.mayor.on?.id === r.id ? (sim.s.mayor.on.app - 50) / 40 : 0); if (v > bs) { bs = v; b = i; } }); by[c.id] = b; votes[b]++; }
  const push = Math.max(1, Math.round(all.length * MAYOR.push)); if (q.back !== null && votes[q.back] !== undefined) votes[q.back] += push; return { votes, by, push };
}
export function back(sim: Sim, i: number | null) { if (sim.s.mayor.race) sim.s.mayor.race.back = i; }
export function elect(sim: Sim, force?: number): Colonist | null {
  const M = sim.s.mayor, q = M.race; if (!q) return null; const { votes } = poll(sim), top = Math.max(...votes); let i = force ?? votes.findIndex((v) => v === top); if (force === undefined && q.back !== null && votes[q.back] === top) i = q.back;
  const r = q.list[i], c = r && person(sim, r.id); M.race = null; if (!c) { M.next = sim.s.time + 60; return null; } const again = M.on?.id === c.id, row = again ? M.on!.row + 1 : 1; if (M.on) leave(sim, false);
  const sum = votes.reduce((a, b) => a + b, 0); M.n++; M.on = { id: c.id, k: r.k, since: Math.round(sim.s.time), until: sim.s.time + MAYOR.term * 480, app: clamp(MAYOR.start + (votes[i] / Math.max(1, sum) - 0.4) * 40, 40, 90), row, vow: { k: r.vow, from: vowVal(sim, r.vow), done: false }, decree: sim.s.time + 120, share: votes[i] / Math.max(1, sum) };
  M.habit = sim.day; const d = LEAD[r.k]; sim.toast('good', `${c.name} ${again ? 'continua à frente' : 'assume a liderança'} da vila: ${d.name}`, c.pos, 'cityhall'); tale(sim, [c.id], `${c.name} recebeu a faixa com ${votes[i]} ${votes[i] === 1 ? 'voto' : 'votos'}. A primeira frase foi: “${d.say.split('. ')[0]}.”`, 'cityhall');
  sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `escolheu ${c.name} para liderar` }); rejoice(sim, sim.s.colonists, 0.4); sim.once('mayor'); addRelic(sim, 'k_sash'); sim.bus.emit('mayor', { what: 'win' }); ritual(sim, c, 'win'); return c;
}
/** Fim de mandato: vai para a parede da Prefeitura. */
function leave(sim: Sim, sad: boolean) { const M = sim.s.mayor, o = M.on; if (!o) return; const c = person(sim, o.id) ?? away(sim).find((x) => x.id === o.id); M.past.push({ id: o.id, name: c?.name ?? sim.s.life.gone.find((g) => g.id === o.id)?.name ?? 'Alguém', k: o.k, from: o.since, to: Math.round(sim.s.time), app: Math.round(o.app), kept: o.vow.done, sad }); if (M.past.length > 12) M.past.shift(); M.on = null; }

// ------------------------------------------------------------ decreto e costume
export function whyNoDecree(sim: Sim): string | null { const o = sim.s.mayor.on; if (!o) return 'A vila ainda não escolheu quem lidera'; if (!person(sim, o.id)) return 'Quem lidera está viajando'; return o.decree > sim.s.time ? 'Ainda é cedo para outro decreto' : null; }
export function decree(sim: Sim): boolean {
  if (whyNoDecree(sim)) return false; const M = sim.s.mayor, o = M.on!, d = LEAD[o.k].decree, s = sim.s; o.decree = s.time + MAYOR.every * 480; M.fx = { k: o.k, until: s.time + d.secs };
  if (d.joy) rejoice(sim, s.colonists, d.joy); if (o.k === 'cozy') for (const c of s.colonists) { c.needs.rest = Math.max(c.needs.rest, 92); c.needs.energy = Math.max(c.needs.energy, 80); }
  if (d.bond) for (let i = 0; i < s.colonists.length; i++) for (let j = i + 1; j < s.colonists.length; j++) befriend(sim, s.colonists[i], s.colonists[j], d.bond / Math.max(1, s.colonists.length / 6));
  if (d.fix) for (const b of s.buildings) if (b.state === 'active') b.hp = Math.min(100, b.hp + d.fix);
  if (d.find) { const n = Math.floor(s.time), bag: Bag = { wood: 14 + Math.round(hash01(n, 1) * 12), stone: 12 + Math.round(hash01(n, 2) * 10), fiber: 10, seeds: 5, crystal: 1 + Math.round(hash01(n, 3) * 2) }; for (const [r, k] of Object.entries(bag) as [keyof Bag, number][]) sim.addStock(r, k); }
  if (d.plant) { const c = cityHall(sim)?.dir ?? sim.planet.base; for (let i = 0, k = 0; i < 160 && k < d.plant; i++) { const p = offsetBearing(c, hash01(i, 21) * 6.283, (11 + hash01(i, 22) * 30) / R); if (sim.s.buildings.some((b) => Math.abs(b.dir.x - p.x) + Math.abs(b.dir.y - p.y) + Math.abs(b.dir.z - p.z) < (BUILDINGS[b.type].radius + 2) / R)) continue; if (sim.planet.depth(sim.planet.grid.cellAt(p), s.env.hydro / 100) > 0.02) continue; s.plants.push({ d: p, r: 2.2, s: 0.4 }); k++; } }
  o.app = clamp(o.app + 5, 0, 100); const c = person(sim, o.id)!; sim.toast('good', `Decreto de ${c.name}: ${d.name}. ${d.text}.`, c.pos, 'cityhall'); sim.once('decree'); sim.bus.emit('mayor', { what: 'decree' }); return true;
}
/** Junta a vila em volta de quem lidera, na frente da Prefeitura ou na praça. */
function ritual(sim: Sim, by: Colonist, what: 'win' | 'habit'): boolean {
  const F = sim.s.family; if (F.on || F.plan || sim.s.feast.on || danger(sim) || by.down > 0 || by.sick) return false; const at = openSpot(sim, cityHall(sim) ?? plaza(sim), 3), P = sim.planet, fill = sim.s.env.hydro / 100, busy = (c: Colonist) => c.inside > 0 || c.aboard !== undefined || !!c.via || !!c.task?.order || !!c.sick || c.down > 0 || stage(c) === 'baby' || Object.values(c.inv).some((n) => (n ?? 0) > 0) || (what === 'habit' && ['care', 'aid', 'douse', 'pump', 'seek', 'build'].includes(c.task?.kind ?? ''));
  const who = [by, ...sim.s.colonists.filter((c) => c !== by && !busy(c))].slice(0, what === 'win' ? 16 : 9), seats = []; for (let r = 2.2, n = 8; seats.length < who.length && r < 12; r += 1.3, n += 4) for (let k = 0; k < n && seats.length < who.length; k++) { const d = offsetBearing(at, (k / n) * 6.283, r / R), c = P.grid.cellAt(d); if (P.passable(c, fill) && P.depth(c, fill) < 0.05) seats.push(d); }
  if (seats.length < who.length || who.length < 3) return false; F.on = { k: 'habit', t: 0, at, to: at, who: who.map((c) => c.id), seats, a: by.id, rich: what === 'win' }; for (const c of who) if (c.task) sim.drop(c); return true;
}

// ------------------------------------------------------------ passo de um segundo
/** Aprovação para onde a vila caminha, e por quê. */
export function mood(sim: Sim): { v: number; why: [string, number][] } {
  const o = sim.s.mayor.on; if (!o) return { v: 0, why: [] }; const d = LEAD[o.k], l = voters(sim), s = sim.s, why: [string, number][] = [];
  const fit = l.length ? l.reduce((a, c) => a + match(c, d), 0) / l.length : 0; why.push(['Combina com o jeito da vila', Math.round((fit - 0.55) * 22)]);
  const need = l.length ? l.reduce((a, c) => a + Math.min(c.needs.food, c.needs.water, c.needs.rest), 0) / l.length : 60; why.push([need > 55 ? 'Ninguém passa aperto' : 'Falta comida, água ou descanso', Math.round((need - 55) * 0.45)]);
  if (o.vow.done) why.push(['Cumpriu a promessa', 14]); else if (o.until - s.time < 480) why.push(['A promessa está atrasada', -10]); if (s.peace.list.length) why.push([s.peace.list.length === 1 ? 'Há uma briga sem solução' : 'Há brigas sem solução', -7 * s.peace.list.length]);
  if (M(sim) && s.mayor.fx!.k === o.k) why.push(['O decreto agradou', 6]); if (s.council.n) why.push(['Confiança no conselho', Math.round((s.council.trust - 60) * 0.2)]); return { v: clamp(52 + why.reduce((a, [, n]) => a + n, 0), 5, 98), why: why.filter(([, n]) => n) };
}
const M = (sim: Sim) => !!sim.s.mayor.fx && sim.s.mayor.fx.until > sim.s.time;
export function updateMayor(sim: Sim, dt: number) {
  const S = sim.s.mayor, o = S.on, hall = cityHall(sim); if (!hall && !o && !S.race) return;
  if (S.race) { S.race.t += dt; S.race.list = S.race.list.filter((r) => person(sim, r.id)); if (S.race.list.length < 2) { S.race = null; S.next = sim.s.time + 120; } else if (S.race.t >= MAYOR.race) { elect(sim); return; } }
  if (o) {
    const c = mayorOf(sim), d = LEAD[o.k]; if (!c) { leave(sim, true); sim.toast('info', 'A cadeira da Prefeitura ficou vazia. A vila vai escolher de novo.', hall?.dir, 'cityhall'); S.next = sim.s.time + 240; return; }
    o.app = clamp(o.app + (mood(sim).v - o.app) * (1 - Math.exp((-dt * MAYOR.drift) / 480)), 0, 100);
    if (!o.vow.done && vowPart(sim, o.vow) >= 1) { o.vow.done = true; o.app = clamp(o.app + MAYOR.kept, 0, 100); rejoice(sim, sim.s.colonists, 0.6); sim.toast('good', `Promessa cumprida: ${VOWS[o.vow.k].name(VOWS[o.vow.k].n).toLowerCase()}. ${c.name} respirou fundo.`, c.pos, 'star'); tale(sim, [c.id], `${c.name} prometeu na campanha e cumpriu no mandato: ${VOWS[o.vow.k].name(VOWS[o.vow.k].n).toLowerCase()}.`, 'star'); sim.once('vow'); }
    if (d.care) for (const b of sim.s.buildings) if (b.state === 'active' && b.hp < 100 && b.fire === undefined) b.hp = Math.min(100, b.hp + (d.care * dt) / 60);
    if (S.habit < sim.day && sim.dayPhase >= d.habit.at && sim.dayPhase < d.habit.at + 0.08 && person(sim, o.id)) { if (ritual(sim, c, 'habit')) S.habit = sim.day; } else if (S.habit < sim.day && sim.dayPhase > d.habit.at + 0.08) S.habit = sim.day;
    if (!S.race && (o.until <= sim.s.time || o.app < MAYOR.recall)) { if (o.app < MAYOR.recall && o.until > sim.s.time) sim.toast('warn', `A vila perdeu a paciência com ${c.name} e pediu outra eleição`, c.pos, 'cityhall'); if (!o.vow.done) sim.s.council.trust = clamp(sim.s.council.trust - 3, 0, 100); if (!startRace(sim)) { o.until = sim.s.time + 480; o.app = Math.max(o.app, MAYOR.recall + 12); } else o.until = sim.s.time + MAYOR.race + 30; }
  } else if (!S.race && hall && sim.s.time >= S.next && !(sim.s.core.on && !sim.s.ended)) { if (!startRace(sim)) S.next = sim.s.time + 30; }
}
