import { angle, clamp, offsetBearing, type V3 } from '../../core/math';
import { ASTER as K, PERK, PERKS, ROCK, ROCK_KINDS, ROCK_NAMES, type PerkId, type RockKind } from '../../data/asteroids';
import { BUILDINGS } from '../../data/buildings';
import type { Bag, ResId } from '../../data/resources';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { AsterS, Orb, PassS, RockS } from '../state';
import { hurt } from './events';
import { blow } from './life';
import { rollRelic } from './museum';
import { aboard, drop, orbitOver, sky } from './orbit';
import { ignite } from './rescue';
import { shieldOver } from './shield';

export const blankAsters = (): AsterS => ({ pass: [], next: 0, claw: null, rigs: 0, held: [], bag: {}, perks: [], got: 0, told: false, threat: null, hunt: 0, used: [] });
const scope = (sim: Sim) => sim.s.buildings.some((b) => b.type === 'observatory' && b.state === 'active' && b.hp > 0);
export const slotFree = (sim: Sim) => sim.s.asters.held.length < K.slots;
export const hasPerk = (sim: Sim, id: PerkId) => sim.s.asters.perks.includes(id);
export function asterMult(sim: Sim, k: MultKey): number { const P = sim.s.asters.perks; if (!P.length) return 1; return k === 'gather' && P.includes('picks') ? 1.15 : k === 'rocket' && P.includes('nozzle') ? 0.8 : k === 'speed' && P.includes('gears') ? 1.08 : 1; }

// ------------------------------------------------------------ quem passa por perto
function name(sim: Sim): string { const A = sim.s.asters, free = ROCK_NAMES.filter((n) => !A.used.includes(n)); if (!free.length) A.used = []; const n = sim.rng.pick(free.length ? free : ROCK_NAMES); A.used.push(n); return n; }
function sight(sim: Sim, kind?: RockKind): PassS {
  const g = sim.rng; if (!kind) { let r = g.next() * ROCK_KINDS.reduce((a, k) => a + ROCK[k].w, 0); kind = ROCK_KINDS.find((k) => (r -= ROCK[k].w) <= 0) ?? 'ferrous'; } const size = kind === 'wreck' ? 2 : g.chance(0.45) ? 1 : g.chance(0.62) ? 2 : 3;
  return { id: sim.s.nextId++, kind, name: name(sim), size, seed: Math.floor(g.next() * 1e6), spin: g.next(), far: Math.round(g.range(...K.far)), gone: sim.s.time + g.range(...K.pass.stay), d: offsetBearing(sim.planet.base, g.range(0, 6.28), g.range(0.2, 1.5)) };
}
/** Chance de a rocha escapar da garra. Indo com calma, o risco cai e a viagem demora. */
export function catchRisk(sim: Sim, p: PassS, soft: boolean): number { return clamp((K.risk[p.size] + p.spin * K.spin) * (scope(sim) ? K.scope : 1) * (aboard(sim).length ? K.crew : 1) * (soft ? K.soft.risk : 1), 0, 0.6); }
export const tripTime = (p: PassS, soft: boolean) => Math.round(p.far * (soft ? K.soft.time : 1));
const pushTime = (p: PassS) => Math.round(p.far * K.threat.push);
/** Quem vem em rota de colisão precisa já estar seguro antes da hora do impacto. */
const need = (falling: boolean, trip: number) => trip + (falling ? K.grab + 3 : 0);
export function whyNoCatch(sim: Sim, p: PassS, push = false): string | null {
  const A = sim.s.asters, C = A.claw; if (!C) return 'Lance uma nave Garra pela plataforma'; if (C.ph !== 'home') return 'A Garra já está em viagem'; if (C.fuel <= 0) return aboard(sim).length ? 'A tripulação está enchendo o tanque' : 'A Garra está sem combustível: mande gente para a estação ou lance outra';
  if (!push && !slotFree(sim)) return `Já há ${K.slots} asteroides estacionados: termine ou solte um`; if (p.gone - sim.s.time < need(A.threat?.id === p.id, push ? pushTime(p) : tripTime(p, false))) return 'Não dá mais tempo de alcançar'; return null;
}
export function sendClaw(sim: Sim, id: number, soft: boolean, push = false): boolean {
  const A = sim.s.asters, p = A.threat?.id === id ? A.threat : A.pass.find((x) => x.id === id); if (!p || whyNoCatch(sim, p, push)) return false; if (soft && p.gone - sim.s.time < need(A.threat === p, tripTime(p, true))) soft = false;
  const C = A.claw!; C.ph = 'out'; C.t = 0; C.dur = push ? pushTime(p) : tripTime(p, soft); C.to = { ...p }; C.risk = push ? 0 : catchRisk(sim, p, soft); C.push = push; C.fuel--; A.pass = A.pass.filter((x) => x !== p); sim.bus.emit('rock', { what: 'go', id: p.id }); sim.once('rock:claw'); return true;
}
export function release(sim: Sim, id: number) { const A = sim.s.asters, r = A.held.find((x) => x.id === id); if (!r) return; A.held = A.held.filter((x) => x !== r); sim.bus.emit('rock', { what: 'free', id }); sim.toast('info', `${r.name} seguiu viagem`, undefined, 'asteroid'); }
/** Troca entre minerar e derreter um asteroide gelado sobre o planeta. */
export function melt(sim: Sim, id: number, on: boolean) { const r = sim.s.asters.held.find((x) => x.id === id); if (r?.kind === 'ice') { r.melt = on; if (on) sim.once('rock:melt'); } }
function parkOrb(sim: Sim): Orb { const used = sim.s.asters.held.map((r) => r.o.alt), alt = K.alt.find((a) => !used.includes(a)) ?? K.alt[0]; return orbitOver(sim.planet.base, alt === K.alt[0] ? 0.62 : 1.02, alt, sim.s.time); }

// ------------------------------------------------------------ chegada da nave e das brocas
export function clawUp(sim: Sim, up: V3) { const A = sim.s.asters; A.claw = { ph: 'home', t: 0, dur: 1, fuel: K.fuel, o: orbitOver(up, 0.8, 70, sim.s.time), fill: 0 }; wake(sim); }
export function rigUp(sim: Sim) { sim.s.asters.rigs = Math.min(K.rigs, sim.s.asters.rigs + 1); wake(sim); }
/** O radar começa a procurar assim que a pesquisa termina. */
function wake(sim: Sim) { const A = sim.s.asters; if (A.told) return; A.told = true; A.pass = [sight(sim, 'ferrous'), sight(sim, sim.ice ? 'carbon' : 'ice')]; A.pass[0].size = 1; A.next = sim.s.time + 60; A.hunt = sim.s.time + sim.rng.range(...K.threat.first); }

// ------------------------------------------------------------ mineração
/** Segundos por unidade neste asteroide, com tudo o que trabalha nele. */
export function digTime(sim: Sim, r: RockS): number { const A = sim.s.asters, here = rigsOn(sim, r), claw = A.claw?.ph === 'home' && A.held[0] === r ? 1 : 0; if (!here && !claw) return Infinity; return K.dig / ((claw + here * K.rig) * (1 + aboard(sim).length * K.hand) * (r.melt ? K.melt.speed : 1)); }
/** A Garra fica no primeiro asteroide; as brocas começam pelo segundo. Com um só, todo mundo trabalha nele. */
export const rigsOn = (sim: Sim, r: RockS) => { const A = sim.s.asters, n = A.held.length, i = A.held.indexOf(r); let q = 0; for (let k = 0; n && k < A.rigs; k++) if ((k + 1) % n === i) q++; return q; };
const count = (h: Bag) => Object.values(h).reduce((a, n) => a + (n ?? 0), 0);
function unit(sim: Sim, r: RockS) {
  const A = sim.s.asters; r.left--; if (r.melt) { const e = sim.s.env; e.hydro = Math.min(100, e.hydro + K.melt.hydro); e.air = Math.min(100, e.air + K.melt.air); }
  else { const mix = ROCK[r.kind].mix; let x = sim.rng.next() * mix.reduce((a, [, w]) => a + w, 0); const k = (mix.find(([, w]) => (x -= w) <= 0) ?? mix[0])[0]; A.bag[k] = (A.bag[k] ?? 0) + 1; sim.count('gathered', k, 1); if (k === 'iridium') sim.once('rock:iridium'); }
  if (r.left <= 0) {
    A.held = A.held.filter((x) => x !== r); sim.bus.emit('rock', { what: 'spent', id: r.id }); sim.toast('good', r.melt ? `${r.name} derreteu inteiro. Virou chuva.` : `${r.name}: minério esgotado. Só sobrou poeira.`, undefined, 'asteroid'); if (r.size > 1 || r.kind === 'wreck') rollRelic(sim, 'orbit', true); if (count(A.bag)) { drop(sim, A.bag); A.bag = {}; }
  } else if (count(A.bag) >= K.pod) { drop(sim, A.bag); A.bag = {}; }
}
export const whyNoPerk = (sim: Sim, id: PerkId): string | null => { if (hasPerk(sim, id)) return 'Já feito'; if (id === 'joints' && sim.s.giant.ph !== 'awake') return 'O gigante ainda dorme'; return sim.has(PERK[id].cost) ? null : 'Faltam materiais'; };
export function forge(sim: Sim, id: PerkId): boolean { if (whyNoPerk(sim, id)) return false; sim.pay(PERK[id].cost); sim.s.asters.perks.push(id); sim.shieldCache = null; const n = sim.s.asters.perks.length; sim.toast('good', `${PERK[id].name}: ${PERK[id].effect}`, undefined, 'iridium'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `forjou em irídio: ${PERK[id].name.toLowerCase()}` }); if (n === PERKS.length) sim.once('rock:perks'); return true; }

// ------------------------------------------------------------ rota de colisão
function hunt(sim: Sim) {
  const A = sim.s.asters, g = sim.rng, T = K.threat, p = sight(sim, g.pick(['ferrous', 'carbon', 'noble'] as RockKind[])), at = sim.s.time + (sky(sim) ? T.sky : T.warn); p.size = 2; p.far = 60; p.gone = at; p.d = offsetBearing(sim.planet.base, g.range(0, 6.28), g.range(...T.near) / R);
  A.threat = { ...p, at }; sim.toast('bad', `${p.name}, um asteroide, vai cair perto da vila em ${Math.round((at - sim.s.time) / 60)} minutos`, p.d, 'asteroid'); sim.bus.emit('rock', { what: 'threat', id: p.id, dir: p.d }); sim.once('rock:threat');
}
export const threatIn = (sim: Sim) => (sim.s.asters.threat ? Math.max(0, sim.s.asters.threat.at - sim.s.time) : 0);
function impact(sim: Sim) {
  const A = sim.s.asters, p = A.threat!, T = K.threat; A.threat = null; const f = shieldOver(sim, p.d); sim.bus.emit('strike', { dir: p.d, kind: 'meteor', blocked: !!f, field: !!f }); sim.bus.emit('rock', { what: f ? 'broken' : 'impact', id: p.id, dir: p.d });
  if (f) { for (const b of sim.s.buildings) if (b.type === 'shieldTower' && f.towers.some((t) => t.id === b.id)) hurt(sim, b, T.shield / Math.sqrt(f.towers.length)); sim.toast('good', `A cúpula despedaçou ${p.name} no ar. As torres sentiram o golpe.`, p.d, 'shield'); drop(sim, ore(sim, p, 14)); sim.once('rock:broken'); return; }
  for (const b of sim.s.buildings) { const d = angle(b.dir, p.d) * R; if (b.state !== 'active' || d > T.blast + BUILDINGS[b.type].radius) continue; const k = 1 - clamp(d / (T.blast + BUILDINGS[b.type].radius)) * 0.75; hurt(sim, b, T.hit * k); if (sim.rng.chance(0.3 * k)) ignite(sim, b, `${p.name} caiu aqui perto`); }
  for (const c of sim.s.colonists) if (angle(c.pos, p.d) * R < T.blast * 0.7) blow(sim, c, 'rock', T.person * (c.inside > 0 ? 0.4 : 1)); sim.give(ore(sim, p, T.ore)); sim.toast('bad', `${p.name} caiu. Há estragos, e minério espalhado para todo lado.`, p.d, 'asteroid'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `viu ${p.name} cair do céu` }); sim.once('rock:hit');
}
function ore(sim: Sim, p: PassS, n: number): Bag { const b: Bag = {}, mix = ROCK[p.kind].mix, t = mix.reduce((a, [, w]) => a + w, 0); for (const [k, w] of mix) { const q = Math.round((n * w) / t); if (q) b[k as ResId] = q; } return b; }

// ------------------------------------------------------------ passo
function claw(sim: Sim, dt: number) {
  const A = sim.s.asters, C = A.claw; if (!C) return; C.t += dt;
  if (C.ph === 'home') { if (C.fuel < K.fuel && aboard(sim).length && (C.fill += dt) >= K.refuel) { C.fill = 0; C.fuel++; } return; }
  if (C.ph === 'out') { if (C.t < C.dur) return; C.ph = 'grab'; C.t = 0; C.dur = K.grab; return; }
  if (C.ph === 'grab') {
    if (C.t < C.dur) return; const p = C.to!, threat = A.threat?.id === p.id; C.t = 0; C.ph = 'back'; C.dur = Math.round(p.far * (C.push ? 0.6 : 1));
    if (C.push) { if (threat) A.threat = null; C.lost = true; sim.toast('good', `A Garra empurrou ${p.name} para longe. Vai passar sem encostar.`, undefined, 'asteroid'); sim.bus.emit('rock', { what: 'push', id: p.id }); sim.once('rock:safe'); }
    else if (sim.rng.next() < (C.risk ?? 0)) { C.lost = true; sim.toast('warn', `${p.name} girou e escapou da garra${threat ? ', e continua em rota de colisão' : ''}`, undefined, 'asteroid'); sim.bus.emit('rock', { what: 'miss', id: p.id }); }
    else { C.lost = false; if (threat) A.threat = null; sim.toast('good', `${p.name} capturado. A Garra está trazendo.`, undefined, 'asteroid'); sim.bus.emit('rock', { what: 'grab', id: p.id }); if (threat) sim.once('rock:safe'); }
    return;
  }
  if (C.t < C.dur) return; const p = C.to!; C.ph = 'home'; C.t = 0; C.to = undefined; C.push = undefined; if (C.lost) return;
  const n = K.units[p.size], r: RockS = { id: p.id, kind: p.kind, name: p.name, size: p.size, seed: p.seed, left: n, max: n, o: parkOrb(sim), acc: 0 }; A.held.push(r); C.o = { ...r.o }; A.got++;
  sim.toast('good', `${p.name} estacionado em órbita: ${n} unidades de minério`, undefined, 'asteroid'); sim.bus.emit('rock', { what: 'park', id: p.id }); if (A.got === 1) sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `capturou seu primeiro asteroide, ${p.name}` }); sim.once('rock:first');
}
export function updateAsteroids(sim: Sim, dt: number) {
  const A = sim.s.asters, t = sim.s.time; if (!sim.tech('asteroids')) return; if (!A.told) wake(sim);
  A.pass = A.pass.filter((p) => p.gone > t); if (t >= A.next) { A.next = t + sim.rng.range(...K.pass.every); if (A.pass.length < (scope(sim) ? K.pass.scope : K.pass.max)) A.pass.push(sight(sim)); } claw(sim, dt);
  for (const r of [...A.held]) { const s = digTime(sim, r); if (s === Infinity) continue; r.acc += dt / s; while (r.acc >= 1 && r.left > 0) { r.acc--; unit(sim, r); } }
  if (A.threat) { if (t >= A.threat.at) impact(sim); } else if (t >= A.hunt) { A.hunt = t + sim.rng.range(...K.threat.every); if (A.claw && !sim.s.ended && !sim.s.core.on && !sim.s.events.active.length) hunt(sim); else A.hunt = t + 60; }
}
