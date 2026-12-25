import { angle, clamp, moveAlong, offsetBearing, smoothstep, tangentTo, type V3 } from '../../core/math';
import { Rng, hash01 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { CITY_END, CITY_NAME, CORAL, DEEP, DEEPS, SUB, type DeepDef } from '../../data/deep';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, SubS, Task } from '../state';
import { reachOf, walk, type Res } from './colonists';
import { bagN } from './jobs';
import { addRelic } from './museum';
import { isAdult } from './population';
import { did } from './social';

/** Lugar no fundo do mar. */
export interface Deep { def: DeepDef; d: V3; rot: number }
const fillOf = (sim: Sim) => Math.round(sim.s.env.hydro / 2) / 50, verOf = (sim: Sim) => (sim.ice ? sim.ice.version : 0) * 64 + (sim.seaV % 64);
/** Menor corpo d'água, em células, em que cabe uma cidade afundada. */
const BASIN = 820;

/** Células ligadas a este ponto por água que será funda, com a distância até a margem de cada uma (em células). */
function basin(sim: Sim, from: V3): Map<number, number> {
  const P = sim.planet, g = P.grid, wet = (c: number) => P.finalDepth(c) >= 0.75, start = g.within(from, 9 / R).find(wet), out = new Map<number, number>(); if (start === undefined) return out;
  const q = [start]; out.set(start, 0); let ring: number[] = [];
  for (let h = 0; h < q.length; h++) { let edge = false; for (let k = 0; k < 6; k++) { const m = g.nbr[q[h] * 6 + k]; if (m < 0) continue; if (!wet(m)) edge = true; else if (!out.has(m)) { out.set(m, 0); q.push(m); } } if (edge) { out.set(q[h], 1); ring.push(q[h]); } }
  for (let d = 2; ring.length; d++) { const nx: number[] = []; for (const c of ring) for (let k = 0; k < 6; k++) { const m = g.nbr[c * 6 + k]; if (m >= 0 && out.get(m) === 0) { out.set(m, d); nx.push(m); } } ring = nx; }
  return out;
}
const seas = new WeakMap<Sim, Map<string, Map<number, number>>>();
function seaOf(sim: Sim, dock: V3) { let m = seas.get(sim); if (!m) seas.set(sim, (m = new Map())); const k = `${sim.planet.grid.cellAt(dock)}:${sim.seaV}`; let v = m.get(k); if (!v) { m.clear(); m.set(k, (v = basin(sim, dock))); } return v; }
/** O mar deste ponto comporta as ruínas submersas? */
export const roomy = (sim: Sim, dock: V3) => seaOf(sim, dock).size >= BASIN;
/** Afunda o leito em volta de um lugar; nos recifes, deixa o fundo na altura certa para a luz chegar. */
function carve(sim: Sim, def: DeepDef, d: V3) {
  const P = sim.planet, g = P.grid, [r, deep] = def.kind === 'hall' ? [6.4, 6.6] : def.kind === 'coral' ? [4, 2.7] : [4.4, 5.6], cells = g.within(d, (r * 1.7) / R), top = P.wHigh[g.cellAt(d)];
  for (const c of cells) {
    if (P.finalDepth(c) < 0.75 || sim.s.buildings.some((b) => angle(b.dir, g.dir(c)) * R < BUILDINGS[b.type].radius + 3)) continue; const k = 1 - smoothstep(r, r * 1.7, angle(g.dir(c), d) * R), to = top - deep + (hash01(c, 41) - 0.5) * 0.35;
    P.h[c] += ((def.kind === 'coral' ? to : Math.min(P.h[c], to)) - P.h[c]) * k; P.dirtyCells.add(c);
  }
  P.computeSteep(cells);
}
/** Escolhe os lugares no mar de um porto. Cada partida guarda os seus, no estado. */
function charted(sim: Sim, dock: V3): void {
  const P = sim.planet, g = P.grid, sea = basin(sim, dock), rng = new Rng(sim.def.gen.seed + 1700), used: { d: V3; r: number }[] = [], list = [...sea].map(([c, r]) => ({ c, r: r * 2.4, d: g.dir(c), f: P.finalDepth(c), L: 0 })); for (const x of list) x.L = angle(x.d, dock) * R;
  const pick = (room: number, lo: number, hi: number, want: number, gap: number): V3 => {
    let best = list[0], bs = -1e9; for (const x of list) {
      let s = -Math.max(0, room - x.r) * 3 - Math.max(0, lo - x.L) * 0.8 - Math.max(0, x.L - hi) * 0.5 - Math.abs(x.f - want) * 0.7 + hash01(x.c, 77) * 5; for (const u of used) s -= Math.max(0, gap + u.r - angle(u.d, x.d) * R) * 4; for (const q of sim.isles) s -= Math.max(0, room + 7 - angle(q.center, x.d) * R) * 3;
      for (const b of sim.s.buildings) if (BUILDINGS[b.type].offshore) s -= Math.max(0, room + 5 - angle(b.dir, x.d) * R) * 3; if (s > bs) { bs = s; best = x; }
    } return best.d;
  };
  const add = (def: DeepDef, d: V3, rot: number) => { sim.s.deep[def.id] = { rooms: 0, coral: 0, d: { ...d }, rot }; carve(sim, def, d); };
  // A cidade: quatro bairros em volta de uma praça funda.
  const city = pick(15, 24, 80, 7, 0), a0 = rng.range(0, 1.5); used.push({ d: city, r: 11 }); DEEPS.filter((q) => q.kind === 'hall').forEach((def, k) => add(def, offsetBearing(city, a0 + k * 1.571, 8.4 / R), a0 + k * 1.571));
  for (const def of DEEPS) { if (def.kind === 'hall') continue; const d = def.kind === 'coral' ? pick(5, 9, 62, 2.7, 15) : pick(7, 22, 95, 6, 21); used.push({ d, r: 0 }); add(def, d, rng.range(0, 6.283)); }
  sim.deeps = deepsOf(sim); sim.seaV++; sim.bus.emit('terrain', {});
}
export const deepsOf = (sim: Sim): Deep[] => DEEPS.filter((q) => sim.s.deep[q.id]).map((def) => ({ def, d: sim.s.deep[def.id].d, rot: sim.s.deep[def.id].rot }));
/** Ao carregar uma partida, refaz o leito que já tinha sido mapeado. */
export function restoreDeeps(sim: Sim) { sim.deeps = deepsOf(sim); for (const q of sim.deeps) carve(sim, q.def, q.d); }
export const deepOf = (sim: Sim, id: string) => sim.deeps.find((q) => q.def.id === id);
export const deepS = (sim: Sim, id: string) => sim.s.deep[id];
/** Metros de água agora em cima de um ponto. */
export const waterAt = (sim: Sim, d: V3) => sim.planet.depth(sim.planet.grid.cellAt(d), sim.s.env.hydro / 100);
export const coralSum = (sim: Sim) => { let k = 0; for (const x of Object.values(sim.s.deep)) k += x.coral; return k; };
export const cityDone = (sim: Sim) => { const h = DEEPS.filter((q) => q.kind === 'hall'); return sim.deeps.length > 0 && h.every((q) => (sim.s.deep[q.id]?.rooms ?? 0) >= q.rooms.length); };

// ------------------------------------------------------------ construir e mandar
export const subHub = (sim: Sim): Building | undefined => sim.s.sub ? sim.b(sim.s.sub.hub) : sim.active('harbor').find((h) => h.dock);
export function whyNoSub(sim: Sim, hub: Building): string | null { return sim.s.sub ? 'A colônia já tem um submarino' : !sim.tech('deepsea') ? 'Pesquise Submarino' : hub.state !== 'active' || !hub.dock ? 'Porto em obras' : !roomy(sim, hub.dock) ? 'Este lago é pequeno demais: construa outro porto, no mar aberto' : sim.deeps.length && !seaOf(sim, hub.dock).has(sim.planet.grid.cellAt(sim.deeps[0].d)) ? 'As ruínas mapeadas ficam no mar do outro porto' : !sim.has(SUB.cost) ? 'Faltam materiais' : null; }
export function buildSub(sim: Sim, hub: Building): boolean {
  if (whyNoSub(sim, hub)) return false; sim.pay(SUB.cost); if (!sim.deeps.length) charted(sim, hub.dock!); const at = offsetBearing(hub.dock!, 1.2, 2.4 / R);
  sim.s.sub = { id: sim.s.nextId++, hub: hub.id, name: SUB.names[sim.def.id], pos: at, fwd: tangentTo(hub.dir, at), deep: 0, ph: 'build', t: 0, air: SUB.air, site: null, crew: [], hold: {}, dives: 0 }; return true;
}
const rough = (sim: Sim) => sim.s.events.active.some((e) => e.warn < 6 && ['sandstorm', 'lightning', 'blizzard', 'acid', 'meteors'].includes(e.id));
const subCrew = (sim: Sim, S: SubS) => S.crew.map((id) => sim.s.colonists.find((c) => c.id === id)).filter((c): c is Colonist => !!c);
const free = (sim: Sim) => sim.s.colonists.filter((c) => isAdult(c) && c.down <= 0 && c.aboard === undefined && !c.sick && c.health > 40 && !['greet', 'fly', 'dive', 'enter'].includes(c.task?.kind ?? ''));
/** Por que não dá para ir até lá agora. */
export function whyNoDive(sim: Sim, id: string): string | null {
  const S = sim.s.sub, q = deepOf(sim, id), hub = S && sim.b(S.hub); if (!S || !hub) return 'Construa o submarino no Porto'; if (!q) return 'Lugar desconhecido'; const o = sim.s.deep[id], D = waterAt(sim, q.d);
  if (S.ph === 'build') return 'O submarino ainda está sendo montado'; if (S.ph !== 'dock') return 'O submarino está em missão'; if (hub.paused) return 'Porto pausado'; if (hub.pw < 0.2) return 'Porto sem energia'; if (rough(sim)) return 'Esperando o mar acalmar';
  if (q.def.kind === 'coral') { if ((o?.coral ?? 0) > 0) return o!.coral >= 1 ? 'Este recife já está vivo' : 'O coral está crescendo'; if (D < 1.1) return `Ainda raso demais: ${Math.max(0, D).toFixed(1).replace('.', ',')} m de água`; if (sim.s.env.waterQ < CORAL.minQ) return `A água precisa de ${CORAL.minQ}% de qualidade`; if (!sim.has(CORAL.cost)) return 'Faltam mudas, pedra ou composto'; }
  else { if ((o?.rooms ?? 0) >= q.def.rooms.length) return 'Já explorado por inteiro'; if (D < 2.6) return `Ainda raso demais: ${Math.max(0, D).toFixed(1).replace('.', ',')} m de água`; }
  if (S.air < 70) return 'Enchendo os tanques de ar'; if (!free(sim).length) return 'Ninguém livre para pilotar';
  return sim.seaNav.find(S.pos, q.d, 3, fillOf(sim), verOf(sim)) ? null : sim.ice ? 'Ainda há gelo no caminho' : 'A água ainda não liga o porto até lá';
}
export function dive(sim: Sim, id: string, n = 1): string | null {
  const w = whyNoDive(sim, id); if (w) return w; const S = sim.s.sub!, hub = sim.b(S.hub)!, q = deepOf(sim, id)!; if (q.def.kind === 'coral') sim.pay(CORAL.cost);
  S.site = id; S.ph = 'board'; S.t = 0; S.crew = free(sim).sort((a, b) => angle(a.pos, hub.dir) - angle(b.pos, hub.dir)).slice(0, clamp(n, 1, SUB.seats)).map((c) => c.id);
  for (const c of subCrew(sim, S)) sim.order(c, { kind: 'dive', b: S.id }); return null;
}
export function diveTask(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const S = sim.s.sub, hub = S && sim.b(S.hub); if (!S || !hub || S.id !== t.b || S.ph !== 'board' || !S.crew.includes(c.id)) return 'done';
  const w = walk(sim, c, hub.dir, reachOf(hub), dt); if (w === 'blocked') { S.crew = S.crew.filter((x) => x !== c.id); return 'fail'; }
  if (w === 'there') { if (bagN(c.inv)) { for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) sim.addStock(r, n); c.inv = {}; } c.aboard = S.id; } return 'run';
}
function leave(sim: Sim, c: Colonist, at?: V3) { c.aboard = undefined; c.inside = 0; if (at) c.pos = at; if (c.task?.kind === 'dive') sim.drop(c); c.queue = c.queue.filter((t) => t.kind !== 'dive'); c.anim = 'idle'; }
/** Ar que a próxima sala deve gastar: mínimo e máximo. */
export const roomAir = (S: SubS) => SUB.room.map((v) => Math.round(v * (S.crew.length > 1 ? SUB.mate : 1))) as [number, number];
/** A decisão do mergulho: mais uma sala ou voltar à tona. */
export function deeper(sim: Sim, go: boolean) { const S = sim.s.sub; if (!S || S.ph !== 'ask') return; const q = deepOf(sim, S.site!), left = q && deepS(sim, S.site!).rooms < q.def.rooms.length; S.ph = go && left ? 'look' : 'up'; S.t = 0; S.cost = undefined; }
export function subBack(S: SubS) { if (S.ph === 'out') { S.ph = 'back'; S.path = undefined; } else if (S.ph === 'down' || S.ph === 'look' || S.ph === 'ask') { S.ph = 'up'; S.t = 0; } }

function sail(sim: Sim, S: SubS, dt: number): boolean {
  if (!S.path?.length) return true; let step = SUB.speed * sim.mult('boat') * dt;
  while (step > 0 && S.path.length) { const p = S.path[0], d = angle(S.pos, p) * R; if (d <= step) { if (d > 1e-3) S.fwd = tangentTo(S.pos, p); S.pos = p; S.path.shift(); step -= d; } else { const t = tangentTo(S.pos, p); S.pos = moveAlong(S.pos, t, step / R); S.fwd = tangentTo(S.pos, p); step = 0; } }
  return !S.path.length;
}
function room(sim: Sim, S: SubS) {
  const s = sim.s, q = deepOf(sim, S.site!)!, o = deepS(sim, S.site!), who = subCrew(sim, S), by = who.map((c) => c.name).join(' e ') || S.name;
  if (q.def.kind === 'coral') { o.coral = 0.02; sim.toast('good', `Mudas presas no ${q.def.name}. Em ${String(CORAL.days).replace('.', ',')} dias ele volta a ter cor.`, q.d, 'coral'); sim.once('coral'); s.stats.timeline.push({ t: Math.round(s.time), what: `replantou o ${q.def.name}` }); S.ph = 'up'; S.t = 0; sim.bus.emit('sub', { what: 'coral' }); return; }
  const m = q.def.rooms[o.rooms]; if (!m) { S.ph = 'up'; return; } o.rooms++; S.found = { text: m.text, gain: m.gain }; for (const [r, n] of Object.entries(m.gain) as [ResId, number][]) S.hold[r] = (S.hold[r] ?? 0) + n;
  S.ph = 'ask'; S.t = 0; sim.bus.emit('sub', { what: 'room' }); if (o.rooms < q.def.rooms.length) return;
  s.logs.push({ poi: `deep_${q.def.id}`, place: q.def.kind === 'hall' ? `${CITY_NAME[sim.def.id]}, cidade afundada` : 'Fundo do mar', title: q.def.name, author: `Mergulho de ${by}`, text: q.def.rooms.map((x) => x.text).join(' '), t: Math.round(s.time) });
  if (q.def.relic) addRelic(sim, q.def.relic); s.stats.timeline.push({ t: Math.round(s.time), what: `explorou no fundo do mar: ${q.def.name}` });
  if (q.def.kind === 'hall' && cityDone(sim) && !s.seen.includes('city:end')) { s.logs.push({ poi: 'deep_city', place: CITY_NAME[sim.def.id], title: 'A cidade que escolheu o mar', author: 'Diário da colônia', text: CITY_END[sim.def.id], t: Math.round(s.time) }); addRelic(sim, 'd_stone'); sim.toast('find', `${CITY_NAME[sim.def.id]} por inteiro: a história completa está no diário`, q.d, 'sub'); sim.once('city:end'); }
}
/** Dez vezes por segundo, só quando existe submarino ou recife crescendo. */
export function updateSub(sim: Sim, dt: number) {
  const s = sim.s; for (const [id, o] of Object.entries(s.deep)) if (o.coral > 0 && o.coral < 1 && s.env.waterQ >= CORAL.minQ * 0.8) { o.coral = Math.min(1, o.coral + dt / (CORAL.days * 480)); if (o.coral >= 1) { sim.toast('good', `${DEEP[id].name}: o recife está vivo outra vez`, deepOf(sim, id)?.d, 'coral'); sim.once('coral:live'); } }
  const S = s.sub; if (!S) return; const hub = sim.b(S.hub); if (!hub) { for (const c of subCrew(sim, S)) leave(sim, c, sim.beside(s.buildings[0])); s.sub = null; return; }
  S.t += dt; const crew = subCrew(sim, S), q = S.site ? deepOf(sim, S.site) : undefined; for (const c of crew) if (c.aboard === S.id) { c.pos = { ...S.pos }; c.inside = 0.5; c.anim = 'idle'; }
  switch (S.ph) {
    case 'build': if (hub.pw > 0.1 && !hub.paused) S.prog = Math.min(1, (S.prog ?? 0) + dt / SUB.time); if ((S.prog ?? 0) >= 1) { S.ph = 'dock'; sim.toast('good', `${S.name} na água! Escolha um lugar para o primeiro mergulho.`, hub.dir, 'sub'); sim.once('sub'); s.stats.timeline.push({ t: Math.round(s.time), what: `lançou ao mar o submarino ${S.name}` }); sim.bus.emit('sub', { what: 'built' }); } return;
    case 'dock': S.air = Math.min(SUB.air, S.air + SUB.refill * dt); S.deep = 0; return;
    case 'board': {
      const on = crew.filter((c) => c.aboard === S.id), come = crew.filter((c) => c.aboard === S.id || c.task?.kind === 'dive' || c.queue.some((t) => t.kind === 'dive')); S.crew = come.map((c) => c.id);
      if (!come.length || !q) { S.ph = 'dock'; if (q?.def.kind === 'coral') sim.give(CORAL.cost); S.site = null; return; }
      if (on.length === come.length || (on.length && S.t > 70)) { for (const c of come) if (c.aboard !== S.id) leave(sim, c); S.crew = on.map((c) => c.id); S.ph = 'out'; S.t = 0; S.path = undefined; S.dives++; sim.bus.emit('sub', { what: 'out' }); } return;
    }
    case 'out': case 'back': {
      if (!S.path) { const to = S.ph === 'out' && q ? q.d : hub.dock ?? hub.dir, p = sim.seaNav.find(S.pos, to, S.ph === 'out' ? 0.8 : 2, fillOf(sim), verOf(sim)) ?? sim.seaNav.find(S.pos, to, 4, fillOf(sim), verOf(sim)); if (!p) { if (S.ph === 'out') { S.ph = 'back'; return; } S.pos = { ...(hub.dock ?? hub.dir) }; S.path = []; } else S.path = p; }
      if (!sail(sim, S, dt)) return; if (S.ph === 'out') { S.ph = 'down'; S.t = 0; return; } home(sim, S, hub, crew); return;
    }
    case 'down': { const floor = Math.max(0.2, waterAt(sim, S.pos) - 1.25); S.deep = Math.min(floor, S.deep + SUB.dive * dt); if (S.deep >= floor - 0.01) { S.ph = 'look'; S.t = 0; for (const c of subCrew(sim, S)) did(sim, c, 'dive'); sim.bus.emit('sub', { what: 'deep' }); } return; }
    case 'look': {
      const coral = q?.def.kind === 'coral'; if (S.cost === undefined) { const [a, b] = roomAir(S); S.cost = coral ? 20 : sim.rng.range(a, b); }
      S.air = Math.max(0, S.air - (S.cost / SUB.look) * dt);
      if (S.air <= 0) { for (const r of Object.keys(S.hold) as ResId[]) S.hold[r] = Math.floor(S.hold[r]! / 2); for (const c of crew) c.health = Math.max(20, c.health - 30); sim.toast('bad', `${S.name} ficou sem ar e subiu às pressas. Metade da carga ficou no fundo.`, S.pos, 'sub'); S.ph = 'up'; S.t = 0; S.cost = undefined; S.found = undefined; sim.once('sub:air'); return; }
      if (S.t >= SUB.look) { S.cost = undefined; room(sim, S); } return;
    }
    case 'ask': if (S.t > SUB.wait || (q && deepS(sim, S.site!).rooms >= q.def.rooms.length && S.t > 14)) { S.ph = 'up'; S.t = 0; } return;
    case 'up': S.found = undefined; S.deep = Math.max(0, S.deep - SUB.dive * 1.3 * dt); if (S.deep <= 0) { S.ph = 'back'; S.path = undefined; } return;
  }
}
function home(sim: Sim, S: SubS, hub: Building, crew: Colonist[]) {
  const list = (Object.entries(S.hold) as [ResId, number][]).filter(([, n]) => n > 0); for (const [r, n] of list) sim.addStock(r, n); S.hold = {} as Bag; for (const c of crew) leave(sim, c, sim.beside(hub));
  S.crew = []; S.ph = 'dock'; S.t = 0; S.site = null; S.deep = 0; S.fwd = tangentTo(hub.dir, S.pos); sim.toast('good', `${S.name} voltou${list.length ? `: ${list.map(([r, n]) => `${n} ${RESOURCES[r].name.toLowerCase()}`).join(', ')}` : ''}`, hub.dir, 'sub'); sim.bus.emit('sub', { what: 'home' });
}
