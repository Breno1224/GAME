import { listed, ofThe } from '../../core/text';
import { angle, clamp, moveAlong, offsetBearing, slerp, tangentTo, type V3 } from '../../core/math';
import { Rng, hash01 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { HURT, JEEP, KITS, REGIONS, REGION_IDS, ROAD, TRIP_EVENTS, type KitId, type OutDef, type RegionId, type TripEv } from '../../data/jeep';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import { DISEASE } from '../../data/diseases';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, JeepS, Task } from '../state';
import { reachOf, walk, type Res } from './colonists';
import { reveal } from './exploration';
import { bagN } from './jobs';
import { infect } from './health';
import { hasRelic, relicsOf, addRelic } from './museum';
import { doorstep, isAdult, person } from './population';
import { befriend, did, tale, traitHurt } from './social';
import { rejoice } from './family';
import { wearFx } from './clothes';
import { giveBone } from './fossils';
import { reachPole } from './poles';
import { showSpring } from './springs';
import { danger } from './kids';

const DAY = 480;
const places = new WeakMap<Sim, Record<RegionId, V3>>();
/** Onde fica cada região neste planeta: sai do próprio relevo. */
export function regionDir(sim: Sim, id: RegionId): V3 {
  let m = places.get(sim); if (!m) {
    const P = sim.planet, g = P.grid, b = P.base, far = { x: -b.x, y: -b.y, z: -b.z }, best = (f: (c: number, L: number, d: V3) => number) => { let bi = 0, bs = -1e9; for (let c = 0; c < g.count; c += 5) { if (P.finalDepth(c) > -0.3) continue; const d = g.dir(c), L = angle(d, b) * R; if (L < 105) continue; const v = f(c, L, d); if (v > bs) { bs = v; bi = c; } } return g.dir(bi); };
    m = { npole: { x: 0, y: 1, z: 0 }, spole: { x: 0, y: -1, z: 0 }, peak: best((c) => P.h[c]), coast: best((c, L) => { let w = 0; for (let k = 0; k < 6; k++) { const n = g.nbr[c * 6 + k]; if (n >= 0 && P.finalDepth(n) > 0) w = 1; } return w * 4 - Math.abs(P.h[c] - 0.8) - Math.abs(L - 210) * 0.02; }), crater: best((c, L) => P.contam[c] * 4 - L * 0.006 - (P.steep[c] ? 2 : 0)), forest: best((c, L) => -P.threshold[c] * 6 - Math.abs(L - 170) * 0.01 - (P.steep[c] ? 2 : 0)), far: best((_c, _L, d) => -angle(d, far)), fire: sim.s.volcanoes[0] ? offsetBearing(sim.s.volcanoes[0].d, 1, 22 / R) : best((c) => P.h[c] * hash01(c, 3)) };
    places.set(sim, m);
  } return m[id];
}
export const regions = (sim: Sim): RegionId[] => REGION_IDS.filter((r) => r !== 'fire' || sim.s.volcanoes.length > 0);
export const garage = (sim: Sim): Building | undefined => sim.active('garage')[0];
export const jeepFolk = (sim: Sim): Colonist[] => sim.s.jeep?.crew ?? [];
/** Provisões de uma viagem. */
export function supplies(n: number, days: number, kits: KitId[]): Bag { const out: Bag = { food: n * days * JEEP.food, water: n * days * JEEP.water }; for (const k of kits) for (const [r, v] of Object.entries(KITS[k].cost) as [ResId, number][]) out[r] = (out[r] ?? 0) + v; return out; }
export function whyNoJeep(sim: Sim): string | null { return sim.s.jeep ? 'O jipe já existe' : !garage(sim) ? 'Construa a Garagem' : !sim.has(JEEP.cost) ? 'Faltam materiais' : null; }
export function buildJeep(sim: Sim): boolean {
  if (whyNoJeep(sim)) return false; const b = garage(sim)!; sim.pay(JEEP.cost); const pos = outside(sim, b); sim.s.jeep = { hub: b.id, name: JEEP.names[sim.def.id], ph: 'build', prog: 0, t: 0, pos, fwd: tangentTo(b.dir, pos), crew: [], want: [], region: null, days: 0, left: 0, kits: [], evs: [], hold: {}, ill: [], log: [], ask: null, trips: 0, seen: {}, report: null }; return true;
}
/** Vaga do jipe: chão livre ao lado da garagem, um pouco afastado da porta. */
const outside = (sim: Sim, b: Building): V3 => { const d = sim.beside(b); return moveAlong(b.dir, tangentTo(b.dir, d), (BUILDINGS[b.type].radius + 2.2) / R); };
const ready = (c: Colonist) => isAdult(c) && c.down <= 0 && !c.sick && !c.hurt && c.aboard === undefined && c.health > 45;
export const travellers = (sim: Sim) => sim.s.colonists.filter(ready);
export function whyNoTrip(sim: Sim, ids: string[], region: RegionId, days: number, kits: KitId[]): string | null {
  const J = sim.s.jeep; if (!J) return 'Construa o jipe na Garagem'; if (J.ph === 'build') return 'O jipe ainda está sendo montado'; if (J.ph !== 'dock') return 'O jipe está em viagem'; if (!garage(sim)) return 'A garagem está parada'; if (danger(sim)) return 'Esperando o tempo abrir';
  if (!ids.length) return 'Escolha quem vai'; if (ids.length > JEEP.seats) return `O jipe leva até ${JEEP.seats} pessoas`; if (sim.adults.length - ids.length < JEEP.stay) return `Pelo menos ${JEEP.stay} pessoas adultas precisam ficar`; if (days < REGIONS[region].min) return `Lá é longe: no mínimo ${REGIONS[region].min} dias`;
  if (ids.some((id) => { const c = sim.s.colonists.find((x) => x.id === id); return !c || !ready(c); })) return 'Alguém não está em condições de viajar'; return sim.has(supplies(ids.length, days, kits)) ? null : 'Faltam provisões';
}
export function startTrip(sim: Sim, ids: string[], region: RegionId, days: number, kits: KitId[]): boolean {
  if (whyNoTrip(sim, ids, region, days, kits)) return false; const J = sim.s.jeep!; sim.pay(supplies(ids.length, days, kits)); Object.assign(J, { ph: 'board', t: 0, want: [...ids], region, days, left: days * DAY, kits: [...kits], hold: {}, log: [], ask: null, report: null, crew: [] } satisfies Partial<JeepS>);
  for (const id of ids) { const c = person(sim, id)!; sim.order(c, { kind: 'trip' }); } sim.toast('info', `Preparando a viagem: ${REGIONS[region].name}`, J.pos, 'jeep'); return true;
}
export function tripTask(sim: Sim, c: Colonist, dt: number): Res {
  const J = sim.s.jeep, b = J && sim.b(J.hub); if (!J || !b || J.ph !== 'board' || !J.want.includes(c.id)) return 'done'; const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') { J.want = J.want.filter((x) => x !== c.id); return 'fail'; }
  if (w === 'there') { if (bagN(c.inv)) { for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) sim.addStock(r, n); c.inv = {}; } J.crew.push(c); sim.s.colonists = sim.s.colonists.filter((x) => x !== c); c.task = null; c.queue = []; c.path = undefined; c.pathKey = undefined; c.anim = 'sit'; c.inside = 0; } return 'run';
}
/** Sorteia os acontecimentos da viagem, sem repetir. */
function plan(sim: Sim, J: JeepS): string[] {
  const g = new Rng(sim.def.gen.seed + J.trips * 977 + Math.floor(sim.s.time)), n = J.days * JEEP.events, l = TRIP_EVENTS.filter((e) => !e.at || e.at.includes(J.region!)), out: string[] = [];
  for (let i = 0; i < n; i++) { const night = i % 2 === 1, pool = l.filter((e) => !out.includes(e.id) && !!e.night === night && (!J.seen[e.id] || l.length < n + 3)), p = pool.length ? pool : l.filter((e) => !out.includes(e.id) && !!e.night === night), q = p.length ? p : l.filter((e) => !out.includes(e.id) && !e.night); if (q.length) out.push(q.reduce((a, b) => ((J.seen[a.id] ?? 0) + (a.at ? 0 : 0.5) + g.next() * 0.7 <= (J.seen[b.id] ?? 0) + (b.at ? 0 : 0.5) + g.next() * 0.7 ? a : b)).id); } return out;
}
const evOf = (id: string): TripEv => TRIP_EVENTS.find((e) => e.id === id)!;
const dayOf = (J: JeepS) => Math.min(J.days, Math.floor((J.days * DAY - J.left) / DAY) + 1);
const note = (J: JeepS, text: string, x: Partial<JeepS['log'][number]> = {}) => { J.log.push({ day: dayOf(J), text, ...x }); };
/** A equipe responde ao que apareceu. Sem ordem sua, cada uma segue o próprio jeito. */
export function answer(sim: Sim, i: 0 | 1, silent = false) {
  const J = sim.s.jeep, a = J?.ask; if (!J || !a) return; const ev = evOf(a.ev), o = ev.opts[i], who = J.crew.find((c) => c.id === a.who) ?? J.crew[0], luck = (who.soul?.traits.includes('brave') ? 1.35 : 1) * (who.soul?.traits.includes('curious') ? 1.15 : 1) * (J.kits.includes('tools') ? 1.15 : 1) * (1.25 - REGIONS[J.region!].risk * 0.5), g = sim.rng, ws = o.out.map((x) => x.w * (x.good ? luck : 1)); let r = g.next() * ws.reduce((p, x) => p + x, 0), k = ws.findIndex((w) => (r -= w) <= 0); if (k < 0) k = 0;
  outcome(sim, J, who, o.out[k]); J.ask = null; J.ph = 'go'; J.t = 0; if (silent) J.log[J.log.length - 1].alone = true; sim.bus.emit('jeep', { what: 'answer' });
}
function outcome(sim: Sim, J: JeepS, who: Colonist, o: OutDef) {
  const x: Partial<JeepS['log'][number]> = { who: who.id }, more = J.kits.includes('tools') ? 1.35 : 1, safe = J.kits.includes('med') ? 0.5 : 1; if (o.gain) { const g: Bag = {}; for (const [r, n] of Object.entries(o.gain) as [ResId, number][]) { g[r] = Math.max(1, Math.round(n * more)); J.hold[r] = (J.hold[r] ?? 0) + g[r]!; } x.gain = g; }
  if (o.lose) for (const [r, n] of Object.entries(o.lose) as [ResId, number][]) if (J.hold[r]) J.hold[r] = Math.max(0, J.hold[r]! - n);
  if (o.hurt && !who.hurt && !(J.kits.includes('warm') && (o.hurt === 'frost' || o.hurt === 'tired')) && sim.rng.chance(clamp(1.1 * safe * traitHurt(who) * wearFx(who, 'hurt'), 0.1, 1))) { who.hurt = { id: o.hurt, t: 0, dur: HURT[o.hurt].dur }; who.health = Math.max(30, who.health - 18); x.hurt = o.hurt; }
  if (o.sick && sim.rng.chance(safe)) { const l = REGIONS[J.region!].sick.filter((d) => !who.immune[d]); if (l.length) { J.ill.push({ id: who.id, d: sim.rng.pick(l) }); x.sick = J.ill[J.ill.length - 1].d; } }
  if (o.bone) { const b = giveBone(sim); if (b) x.bone = b; else J.hold.crystal = (J.hold.crystal ?? 0) + 2; } if (o.relic) { const l = relicsOf(sim, 'road').filter((q) => !hasRelic(sim, q.id) && q.id !== 't_north' && q.id !== 't_south'); if (l.length) { const q = sim.rng.pick(l); addRelic(sim, q.id); x.relic = q.id; } else J.hold.alloy = (J.hold.alloy ?? 0) + 3; }
  if (o.joy) { rejoice(sim, J.crew, 0.7); for (const a of J.crew) for (const b of J.crew) if (a.id < b.id) befriend(sim, a, b, 3); } if (o.late) J.left += 40; if (o.spot) showSpring(sim); note(J, o.text.replaceAll('{x}', who.name), x);
}
export function tripBack(sim: Sim) { const J = sim.s.jeep; if (!J || !['go', 'camp', 'ask'].includes(J.ph)) return; const gone = J.days * DAY - J.left, home = Math.max(30, Math.min(gone, J.left)); J.ask = null; J.evs = []; J.ph = 'go'; J.cut = true; J.left = Math.min(J.left, home); note(J, 'Ordem de voltar mais cedo. Deram meia-volta.'); }
/** Fração do caminho em que o jipe está: vai, acampa perto do destino e volta. */
export function legOf(J: JeepS): number { const T = J.days * DAY, p = clamp(1 - J.left / T); if (J.cut) return Math.min(J.k ?? 0, J.left / (T * 0.4)); return p < 0.42 ? p / 0.42 : p < 0.58 ? 1 : (1 - p) / 0.42; }
export const jeepLift = (sim: Sim, d: V3) => { const P = sim.planet, c = P.grid.cellAt(d); return Math.max(0, P.waterLevel(c, sim.s.env.hydro / 100) - P.heightAt(d) - 0.35); };
/** Dez vezes por segundo, só quando existe jipe. */
export function updateJeep(sim: Sim, dt: number) {
  const J = sim.s.jeep; if (!J) return; const b = sim.b(J.hub), away = ['go', 'camp', 'ask'].includes(J.ph); J.t += dt;
  if (!b) { const g = garage(sim); if (g) J.hub = g.id; else if (!away) { if (J.ph === 'board') cancel(sim, J); sim.s.jeep = null; for (const [r, n] of Object.entries(JEEP.cost) as [ResId, number][]) sim.addStock(r, Math.floor(n * 0.6)); sim.toast('info', 'Sem garagem, o jipe foi desmontado e as peças voltaram ao estoque', undefined, 'jeep'); return; } }
  switch (J.ph) {
    case 'build': J.prog = Math.min(1, J.prog + dt / JEEP.time); if (J.prog >= 1) { J.ph = 'dock'; sim.toast('good', `${J.name} está na garagem, com o tanque cheio. Escolha um destino.`, J.pos, 'jeep'); sim.once('jeep'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `deu a partida no jipe ${J.name}` }); sim.bus.emit('jeep', { what: 'built' }); } return;
    case 'dock': return;
    case 'board': {
      const come = J.want.filter((id) => J.crew.some((c) => c.id === id) || sim.s.colonists.some((c) => c.id === id && (c.task?.kind === 'trip' || c.queue.some((t) => t.kind === 'trip')))); if (!come.length) { cancel(sim, J); return; } if (J.crew.length < come.length && J.t < 80) return; if (!J.crew.length) { cancel(sim, J); return; }
      for (const c of sim.s.colonists) if (come.includes(c.id)) { if (c.task?.kind === 'trip') sim.drop(c); c.queue = c.queue.filter((t) => t.kind !== 'trip'); } J.ph = 'go'; J.t = 0; J.cut = false; J.ill = []; J.evs = plan(sim, J); J.k = 0; J.trips++; J.home = { ...J.pos }; note(J, `${listed(J.crew.map((c) => c.name))} ${J.crew.length > 1 ? 'partiram' : 'partiu'} para ${REGIONS[J.region!].to}. ${ROAD[Math.floor(hash01(J.trips, 4) * ROAD.length) % ROAD.length]}`); for (const c of J.crew) did(sim, c, 'trip'); sim.toast('info', `${J.name} partiu. Volta em ${J.days} ${J.days > 1 ? 'dias' : 'dia'}.`, J.pos, 'jeep'); sim.bus.emit('jeep', { what: 'out' }); return;
    }
    case 'ask': if (J.t > JEEP.wait) { const who = J.crew.find((c) => c.id === J.ask?.who); answer(sim, who?.soul?.traits.includes('brave') || who?.soul?.traits.includes('curious') || hash01(J.trips, J.evs.length) < 0.45 ? 0 : 1, true); } return;
    case 'go': case 'camp': {
      J.left -= dt; const T = J.days * DAY, done = T - J.left, to = regionDir(sim, J.region!), k = legOf(J), night = sim.dayPhase > 0.66 && sim.dayPhase < 0.97; J.ph = night || k >= 1 ? 'camp' : 'go';
      // De noite o jipe para; de dia recupera o atraso.
      const want = k, step = dt * 0.012 * (420 / Math.max(120, angle(J.home!, to) * R)); if (J.ph === 'go' || J.left < 60) J.k = Math.abs(want - J.k!) <= step ? want : J.k! + Math.sign(want - J.k!) * Math.max(step, Math.abs(want - J.k!) * dt * 0.05); const p = slerp(J.home!, to, J.k!), wob = offsetBearing(p, hash01(Math.floor(J.k! * 6), J.trips) * 6.283, (Math.sin(J.k! * 19) * 3) / R), at = J.k! > 0.03 && J.k! < 0.97 ? wob : p;
      if (angle(at, J.pos) * R > 0.02) { J.fwd = tangentTo(J.pos, at); J.pos = at; } if (Math.floor(done) % 6 === 0 && Math.floor(done) !== Math.floor(done - dt)) reveal(sim, J.pos, 16);
      for (const c of J.crew) { for (const q of Object.keys(c.needs) as (keyof Colonist['needs'])[]) c.needs[q] = clamp(c.needs[q] + (62 - c.needs[q]) * dt * 0.01, 20, 100); c.pos = J.pos; }
      if (k >= 1 && !J.log.some((l) => l.at)) { note(J, `Chegaram: ${REGIONS[J.region!].name}. ${REGIONS[J.region!].desc}`, { at: true }); arrive(sim, J); }
      const n = J.evs.length, next = J.days * JEEP.events - n; if (n && done > ((next + 0.55) / (J.days * JEEP.events + 0.4)) * T) { const ev = J.evs.shift()!, who = J.crew[Math.floor(hash01(J.trips * 7 + next, 6) * J.crew.length) % J.crew.length]; J.seen[ev] = (J.seen[ev] ?? 0) + 1; J.ask = { ev, who: who.id }; J.ph = 'ask'; J.t = 0; sim.toast('find', `Rádio do jipe: ${who.name} precisa de uma decisão`, J.pos, 'jeep'); sim.bus.emit('jeep', { what: 'ask' }); return; }
      if (J.left <= 0) home(sim, J); return;
    }
  }
}
function arrive(sim: Sim, J: JeepS) {
  const id = J.region!, g = sim.rng, k = (0.75 + 0.35 * J.days) * (J.kits.includes('tools') ? 1.35 : 1) * (0.7 + 0.15 * J.crew.length); const gain: Bag = {}; for (const [r, n] of Object.entries(REGIONS[id].loot) as [ResId, number][]) { gain[r] = Math.max(1, Math.round(n * k * g.range(0.75, 1.2))); J.hold[r] = (J.hold[r] ?? 0) + gain[r]!; } note(J, 'Encheram o jipe com o que a região dá.', { gain }); reveal(sim, regionDir(sim, id), 34);
  if (id === 'npole' || id === 'spole') { reachPole(sim, id === 'npole' ? 'n' : 's', J.crew); for (const c of J.crew) did(sim, c, 'pole'); }
}
function cancel(sim: Sim, J: JeepS) { sim.give(supplies(J.want.length || J.crew.length, J.days, J.kits)); for (const c of J.crew) { c.pos = sim.beside(sim.b(J.hub) ?? sim.s.buildings[0]); c.anim = 'idle'; sim.s.colonists.push(c); } J.crew = []; J.want = []; J.ph = 'dock'; J.region = null; }
function home(sim: Sim, J: JeepS) {
  const b = sim.b(J.hub) ?? sim.s.buildings[0], crew = J.crew; J.pos = J.home!; J.fwd = tangentTo(b.dir, J.pos); const bag = Object.fromEntries(Object.entries(J.hold).filter(([, n]) => (n ?? 0) > 0)) as Bag; for (const [r, n] of Object.entries(bag) as [ResId, number][]) sim.s.stock[r] += Math.min(n, Math.max(0, sim.capOf(r) * 1.25 - sim.s.stock[r]));
  for (const c of crew) { c.pos = doorstep(sim, b.dir, BUILDINGS[b.type].radius + 1.6); c.anim = 'idle'; c.inside = 0; c.task = null; c.needs.food = Math.max(c.needs.food, 40); c.needs.water = Math.max(c.needs.water, 40); sim.s.colonists.push(c); }
  const ill = J.ill.filter((x) => { const c = crew.find((q) => q.id === x.id); return !!c && infect(sim, c, x.d); }), R0 = REGIONS[J.region!], names = listed(crew.map((c) => c.name));
  note(J, `De volta à vila, com ${Object.keys(bag).length ? listed((Object.entries(bag) as [ResId, number][]).map(([r, n]) => `${n} ${RESOURCES[r].name.toLowerCase()}`)) : 'as mãos vazias e muita história'}.`); J.report = { region: J.region!, who: crew.map((c) => c.id), days: J.days, bag, hurt: crew.filter((c) => c.hurt).map((c) => ({ id: c.id, h: c.hurt!.id })), ill: ill.map((x) => ({ id: x.id, d: x.d })), log: J.log };
  sim.s.logs.push({ poi: `trip${J.trips}`, place: R0.name, title: `Viagem do ${J.name}`, author: names, text: J.log.map((l) => l.text).join(' '), t: Math.round(sim.s.time) }); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `voltou de uma expedição: ${R0.name}` }); if (crew.length > 1) tale(sim, crew.map((c) => c.id), `${names} voltaram ${ofThe(R0.to)} com poeira até na alma e a mesma risada.`, 'jeep');
  sim.toast(ill.length || J.report.hurt.length ? 'warn' : 'good', `${J.name} voltou ${ofThe(R0.to)}${ill.length ? `. ${ill.map((x) => `${person(sim, x.id)!.name}: ${DISEASE[x.d].name}`).join(', ')}` : ''}`, J.pos, 'jeep'); J.crew = []; J.want = []; J.ph = 'dock'; J.t = 0; J.hold = {}; J.log = []; J.region = null; J.cut = false; sim.once('jeep:home'); sim.bus.emit('jeep', { what: 'home' });
}
/** Uma vez por segundo: machucados saram; em repouso, no laboratório ou nas termas, bem mais rápido. */
export function healHurts(sim: Sim, dt: number, nurse: number) { for (const c of sim.s.colonists) { const h = c.hurt; if (!h) continue; const at = c.inside > 0 && c.task?.kind === 'care' ? sim.b(c.task.b)?.type : undefined, k = at === 'medlab' || at === 'bath' || c.anim === 'soak' ? 3.4 : at ? 2.2 : 1; h.t += dt * k * nurse; if (h.t >= h.dur) { c.hurt = null; sim.toast('good', `${c.name} já não sente mais nada: ${HURT[h.id].name.toLowerCase()}`, c.pos, 'heart'); } } }
