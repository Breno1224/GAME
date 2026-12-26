import { FARD } from '../../data/far';
import { probeTo, sendFar } from './far';
import { listed } from '../../core/text';
import { angle, clamp, offsetBearing, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { BUILDINGS, levelSpeed } from '../../data/buildings';
import { CARGO, JUNK, ORBIT as K, STATION_NAMES, type CargoDef, type CargoId } from '../../data/orbit';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import type { CampaignId } from '../../data/campaigns/types';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { ActiveEvent, Building, Colonist, JunkS, Orb, OrbitS, SatS } from '../state';
import { clawUp, rigUp } from './asteroids';
import { reveal } from './exploration';
import { doorstep, isAdult } from './population';
import { addResearch } from './research';
import { rollRelic } from './museum';
import { TECHS } from '../../data/techs';
import type { MoonMod } from '../../data/moon';
import { whyNoKit } from './mooncity';
import { arkBeam, departArk, whyNoArk } from './ark';
import { departMoon, moonBeds, moonFolk, whyNoMoonTrip } from './moon';
import { cometNow, cometIn, sendProbe } from './heavens';

// ------------------------------------------------------------ geometria
export const orbRate = (o: Orb) => 6.28319 / (112 + o.alt * 1.1);
/** Direção de um objeto em órbita no instante `t`. O plano gira devagar, então cada volta passa por outro lugar. */
export function orbPos(o: Orb, t: number): V3 {
  const a = o.ph + t * orbRate(o), n = o.node + t * K.drift, ca = Math.cos(a), sa = Math.sin(a), x = ca, y = sa * Math.sin(o.inc), z = sa * Math.cos(o.inc), cn = Math.cos(n), sn = Math.sin(n);
  return { x: x * cn + z * sn, y, z: -x * sn + z * cn };
}
/** Órbita que passa sobre `d` no instante `t`: é onde o foguete solta a carga. */
export function orbitOver(d: V3, inc: number, alt: number, t: number): Orb {
  const lat = Math.asin(clamp(d.y, -1, 1)); inc = Math.max(inc, Math.abs(lat) + 0.08);
  const a = Math.asin(clamp(Math.sin(lat) / Math.sin(inc), -1, 1)), o: Orb = { inc, node: 0, ph: 0, alt };
  o.ph = a - t * orbRate(o); const p = orbPos({ ...o, node: -t * K.drift }, t);
  o.node = Math.atan2(d.x, d.z) - Math.atan2(p.x, p.z) - t * K.drift; return o;
}
/** Lixo da civilização antiga, espalhado pela semente do planeta. */
export function oldJunk(id: CampaignId, seed: number): JunkS[] {
  const g = new Rng(seed + 900), out: JunkS[] = [];
  for (let i = 0; i < JUNK[id].n; i++) out.push({ id: i + 1, kind: Math.floor(g.next() * 5), big: g.chance(0.22), o: { inc: g.range(0.15, 1.5), node: g.range(0, 6.28), ph: g.range(0, 6.28), alt: g.range(K.alt.junk[0], K.alt.junk[1]) } });
  return out;
}
export const blankOrbit = (id: CampaignId, seed: number): OrbitS => { const junk = oldJunk(id, seed); return { rocket: null, sats: [], junk, junk0: junk.length, station: null, pods: [], launches: 0, lost: 0, auto: false, map: 0 }; };

// ------------------------------------------------------------ consultas
export const padOf = (sim: Sim): Building | undefined => sim.s.buildings.find((b) => b.type === 'launchPad' && b.state === 'active');
export const cargoHere = (sim: Sim, c: CargoDef) => !c.only || c.only === sim.def.id;
export const satsOf = (sim: Sim, k: CargoId) => sim.s.orbit.sats.filter((x) => x.k === k);
/** Quantos satélites deste tipo estão funcionando. */
export const sats = (sim: Sim, k: CargoId) => { let n = 0; for (const x of sim.s.orbit.sats) if (x.k === k && x.hp > 0) n++; return n; };
export const hasMod = (sim: Sim, k: CargoId) => !!sim.s.orbit.station?.mods.includes(k);
export const aboard = (sim: Sim): Colonist[] => sim.s.orbit.station?.crew ?? [];
/** Gente fora do planeta: na lua, na estação, no foguete ou descendo de cápsula. */
export const away = (sim: Sim): Colonist[] => { const O = sim.s.orbit; return !O.station && !O.rocket && !O.pods.length && !sim.s.moon.landed && !sim.s.moon.ship && !sim.s.jeep?.crew.length && !sim.s.ark.crew.length ? [] : [...sim.s.ark.crew, ...moonFolk(sim), ...(sim.s.jeep?.crew ?? []), ...aboard(sim), ...(O.rocket?.aboard ?? []), ...O.pods.flatMap((p) => p.crew ?? [])]; };
export const berths = (sim: Sim) => { const S = sim.s.orbit.station; return S ? K.crew.base + (S.mods.length - 1) * K.crew.perModule : 0; };
export const sky = (sim: Sim) => sats(sim, 'weather') > 0;
/** Potência que os satélites solares mandam para a antena da plataforma. */
export const beamKw = (sim: Sim, b: Building) => (b.type === 'launchPad' && b.state === 'active' && b.hp > 0 ? sats(sim, 'sunsat') * K.sun + arkBeam(sim) : 0);
/** Regulação térmica vinda da órbita: guarda-sol em mundos quentes, espelhos nos gelados. */
export const orbitCool = (sim: Sim) => sats(sim, 'shade') * K.shade + sats(sim, 'crown') * K.crown;
/** Chance de um satélite de defesa segurar este golpe. */
export const guard = (sim: Sim, kind: 'lightning' | 'meteor') => 1 - (1 - K.guard) ** sats(sim, kind === 'lightning' ? 'truce' : 'sentinel');
export const launchRisk = (sim: Sim) => Math.min(K.maxRisk, sim.s.orbit.junk.length * K.launchRisk);
export function costOf(sim: Sim, id: CargoId): Bag { const k = sim.mult('rocket'), out: Bag = {}; for (const [r, n] of Object.entries(CARGO[id].cost) as [ResId, number][]) out[r] = Math.max(1, Math.ceil(n * k)); return out; }

/** Por que esta carga não pode ser montada agora. */
export function whyNoCargo(sim: Sim, id: CargoId): string | null {
  const c = CARGO[id], O = sim.s.orbit, pad = padOf(sim), S = O.station;
  if (!cargoHere(sim, c)) return 'Não serve neste planeta';
  if (!sim.tech(c.tech)) return `Pesquise ${TECHS[c.tech].name}`;
  if (!pad) return 'Construa a Plataforma de lançamento';
  if (c.kind === 'module' && id !== 'core' && !S) return 'Lance primeiro o Módulo central';
  if (c.kind === 'trip' && !S) return 'Ainda não há estação para visitar';
  if (c.kind === 'module' && S?.mods.includes(id)) return 'Já está na estação';
  if (c.kind === 'sat' && satsOf(sim, id).length >= c.max) return c.max > 1 ? `Limite de ${c.max} em órbita` : 'Já está em órbita';
  if (id === 'ferry' && aboard(sim).length >= berths(sim)) return 'A estação está lotada: leve mais um módulo';
  if (id === 'supply' && S && S.sup > K.supply.max * 0.85) return 'A despensa da estação está cheia';
  if (c.kind === 'ark') { const A = sim.s.ark; if (!A.known) return 'Ninguém achou a nave-mãe ainda'; if (A.end && A.end !== 'farol') return 'A nave-mãe não está mais lá'; if (A.ph !== 'none') return 'Já há gente na nave-mãe'; }
  if (id === 'lander' && moonFolk(sim).length >= moonBeds(sim)) return 'A base lunar está lotada';
  if (c.kind === 'moon' && id !== 'lander') { if (!sim.s.moon.landed) return 'Alguém precisa pisar na lua primeiro'; if (id === 'moonkit') { const w = whyNoKit(sim); if (w) return w; } else if (sim.s.moon.mods.includes(id as MoonMod)) return 'Já está na lua'; }
  if (c.kind === 'moon' && sim.s.moon.ship) return 'Já há uma nave a caminho da lua';
  if (id === 'claw' && (sim.s.asters.claw?.fuel ?? 0) > 0) return 'Já está em órbita'; if (id === 'claw' && sim.s.asters.claw && sim.s.asters.claw.ph !== 'home') return 'A Garra ainda está em viagem';
  if (id === 'rig' && sim.s.asters.rigs >= c.max) return `Limite de ${c.max} em órbita`;
  if (c.kind === 'far' && probeTo(sim, id === 'farGiant' ? 'giant' : 'ice')) return 'Já há uma sonda por lá'; if (c.kind === 'probe' && sim.s.comet.probe) return 'Uma sonda já está voando';
  if (c.heavy && pad.level < 2) return 'Exige a plataforma no nível 2';
  if (O.rocket) return 'Já há um foguete na plataforma';
  if (pad.up) return 'Plataforma em melhoria';
  if (pad.hp <= 0) return 'A plataforma está quebrada';
  return null;
}
/** Nada voa com o céu fechado. */
export function badSky(sim: Sim): string | null {
  const e = sim.s.events.active.find((x) => x.warn < 12 && ['sandstorm', 'lightning', 'acid', 'meteors', 'eruption', 'blizzard'].includes(x.id));
  return e ? 'Esperando o tempo abrir' : null;
}
/** Quem pode embarcar: gente adulta, acordada e com saúde. */
/** Cargas que levam gente: pedem embarque antes da contagem. */
export const manned = (id: CargoId) => id === 'ferry' || id === 'lander' || id === 'tender';
export const fitToFly = (c: Colonist) => isAdult(c) && c.down <= 0 && !c.sick;
export function whyNoFlight(sim: Sim, ids: string[]): string | null {
  const left = sim.adults.length - ids.length, room = berths(sim) - aboard(sim).length;
  if (!ids.length) return 'Escolha quem vai';
  if (ids.length > K.crew.seats) return `A nave leva até ${K.crew.seats} pessoas`;
  if (ids.length > room) return room > 0 ? `Só há lugar para mais ${room} na estação` : 'A estação está lotada';
  if (left < K.crew.stay) return `Pelo menos ${K.crew.stay} pessoas adultas precisam ficar`;
  if (ids.some((id) => { const c = sim.s.colonists.find((x) => x.id === id); return !c || !fitToFly(c); })) return 'Alguém não está em condições de voar';
  return null;
}
export function whyNoLaunch(sim: Sim, ids: string[] = []): string | null {
  const r = sim.s.orbit.rocket; if (!r) return 'Nenhum foguete na plataforma';
  if (r.phase === 'build') return 'O foguete ainda está sendo montado'; if (r.phase === 'fuel') return 'Abastecendo';
  if (r.phase !== 'ready') return 'Lançamento em andamento';
  if (r.cargo === 'probe' && !cometNow(sim)?.aim) { const m = Math.ceil(cometIn(sim).open / 480 * 10) / 10; return `Esperando o cometa: a janela abre em ${m >= 1 ? `${String(m).replace('.', ',')} dias` : 'menos de um dia'}`; }
  return badSky(sim) ?? (r.cargo === 'ferry' ? whyNoFlight(sim, ids) : r.cargo === 'lander' ? whyNoMoonTrip(sim, ids) : r.cargo === 'tender' ? whyNoArk(sim, ids) : null);
}

// ------------------------------------------------------------ ordens
export function orderRocket(sim: Sim, id: CargoId): boolean {
  if (whyNoCargo(sim, id)) return false; const pad = padOf(sim)!;
  pad.up = { got: {}, cost: costOf(sim, id), progress: 0, cargo: id, time: CARGO[id].time };
  sim.s.orbit.rocket = { cargo: id, phase: 'build', fuel: 0, t: 0 }; return true;
}
/** Desiste do foguete que está na plataforma e devolve o que já foi entregue. */
export function scrapRocket(sim: Sim) {
  const O = sim.s.orbit, r = O.rocket, pad = padOf(sim); if (!r || r.phase === 'count' || r.phase === 'fly') return;
  if (pad?.up?.cargo) { for (const [q, n] of Object.entries(pad.up.got) as [ResId, number][]) sim.addStock(q, n); pad.up = undefined; }
  else for (const [q, n] of Object.entries(costOf(sim, r.cargo)) as [ResId, number][]) sim.addStock(q, Math.floor(n * 0.8));
  comeBack(sim, r.aboard ?? []); O.rocket = null;
}
export function rocketBuilt(sim: Sim, b: Building) {
  b.up = undefined; const r = sim.s.orbit.rocket; if (!r) return; r.phase = 'fuel'; r.fuel = 0;
  sim.bus.emit('launch', { cargo: r.cargo, phase: 'built' }); sim.toast('info', `${CARGO[r.cargo].name} na plataforma. Abastecendo.`, b.dir, 'rocket');
}
export function launch(sim: Sim, ids: string[] = []): boolean {
  if (whyNoLaunch(sim, ids)) return false; const r = sim.s.orbit.rocket!, pad = padOf(sim)!; r.t = 0;
  if (manned(r.cargo)) { r.phase = 'board'; r.who = [...ids]; r.aboard = []; for (const id of ids) { const c = sim.s.colonists.find((x) => x.id === id); if (c) sim.order(c, { kind: 'move', dir: offsetBearing(pad.dir, ids.indexOf(id) * 0.5, (BUILDINGS.launchPad.radius + 1.6) / R) }); } return true; }
  go(sim); return true;
}
function go(sim: Sim) { const r = sim.s.orbit.rocket!; r.phase = 'count'; r.t = K.count; sim.bus.emit('launch', { cargo: r.cargo, phase: 'count' }); }
/** A plataforma foi demolida: o que estava nela vira peça. */
export function padGone(sim: Sim) { const O = sim.s.orbit, r = O.rocket; if (!r || r.phase === 'fly') return; comeBack(sim, r.aboard ?? []); O.rocket = null; }
function comeBack(sim: Sim, who: Colonist[]) { const at = padOf(sim)?.dir ?? sim.planet.base; for (const c of who) { c.pos = doorstep(sim, at, 7); c.anim = 'idle'; sim.s.colonists.push(c); } }
/** Pede que o rebocador busque este pedaço antes dos outros. */
export function markJunk(sim: Sim, id: number) { sim.s.orbit.mark = sim.s.orbit.mark === id ? undefined : id; }
/** Traz de volta quem está na estação. */
export function recall(sim: Sim, ids: string[]): boolean {
  const S = sim.s.orbit.station; if (!S) return false; const who = S.crew.filter((c) => ids.includes(c.id)); if (!who.length) return false;
  S.crew = S.crew.filter((c) => !who.includes(c)); drop(sim, {}, who); return true;
}

// ------------------------------------------------------------ descida
export function drop(sim: Sim, bag: Bag, crew?: Colonist[], secs = 7) {
  const dir = doorstep(sim, padOf(sim)?.dir ?? sim.planet.base, 9.5); const told = secs <= 7; sim.s.orbit.pods.push({ eta: secs, dir, bag, crew, told }); if (!told) return;
  sim.bus.emit('landing', { id: '', dir, secs });
}
function landed(sim: Sim, p: OrbitS['pods'][number]) {
  const O = sim.s.orbit; O.pods = O.pods.filter((x) => x !== p); sim.give(p.bag);
  for (const c of p.crew ?? []) {
    c.pos = { ...p.dir }; c.fwd = { x: 0, y: 1, z: 0 }; c.anim = 'idle'; c.inside = 0; c.task = null; c.queue = []; c.flights = (c.flights ?? 0) + 1; for (const k of ['research', 'craft'] as const) c.xp[k] += 60;
    sim.s.colonists.push(c); sim.bus.emit('person', { id: c.id, how: 'home' });
  }
  if (p.crew?.length) { sim.toast('good', `${listed(p.crew.map((c) => c.name))}: de volta em casa`, p.dir, 'users'); sim.once('crew:home'); }
  if (count(p.bag)) sim.toast('info', `Cápsula de carga pousou: ${(Object.entries(p.bag) as [ResId, number][]).map(([r, n]) => `${n} ${RESOURCES[r].name.toLowerCase()}`).join(', ')}`, p.dir, 'box');
}
const put = (h: Bag, r: ResId, n: number) => { h[r] = (h[r] ?? 0) + n; };
const count = (h: Bag) => Object.values(h).reduce((a, n) => a + (n ?? 0), 0);

// ------------------------------------------------------------ foguete
function rocket(sim: Sim, dt: number) {
  const O = sim.s.orbit, r = O.rocket, pad = padOf(sim); if (!r) return; const c = CARGO[r.cargo];
  if (r.phase === 'build') { if (!pad?.up?.cargo) O.rocket = null; return; }
  if (r.phase === 'fuel') {
    if (pad && pad.run > 0.1) r.fuel = Math.min(1, r.fuel + (dt * pad.run * levelSpeed(pad.level)) / c.fuel);
    if (r.fuel >= 1) { r.phase = 'ready'; sim.bus.emit('launch', { cargo: r.cargo, phase: 'ready' }); sim.toast('good', `${c.name}: pronto para lançar`, pad?.dir, 'rocket'); sim.once('rocket:ready'); }
  } else if (r.phase === 'ready') { if (O.auto && !manned(r.cargo) && !badSky(sim) && (r.cargo !== 'probe' || (cometNow(sim)?.aim ?? 0) > 0.8)) launch(sim); }
  else if (r.phase === 'board') {
    r.t += dt; const want = r.who ?? [];
    for (const id of want) {
      const p = sim.s.colonists.find((x) => x.id === id); if (!p || !pad) continue;
      if (!fitToFly(p)) { r.who = r.who!.filter((x) => x !== id); continue; }
      if (angle(p.pos, pad.dir) * R < BUILDINGS.launchPad.radius + 3.4) {
        for (const [q, n] of Object.entries(p.inv) as [ResId, number][]) sim.addStock(q, n);
        p.inv = {}; sim.drop(p); p.queue = []; p.anim = 'idle'; p.inside = 0; sim.s.colonists = sim.s.colonists.filter((x) => x !== p); (r.aboard ??= []).push(p); sim.bus.emit('person', { id, how: 'left' });
      } else if (!p.task || p.task.kind !== 'move') sim.order(p, { kind: 'move', dir: pad.dir });
    }
    const n = r.aboard?.length ?? 0; if ((n && n >= r.who!.length) || (r.t > K.board && n)) go(sim);
    else if (r.t > K.board || !r.who!.length) { r.phase = 'ready'; r.who = undefined; sim.toast('warn', 'Ninguém conseguiu chegar à plataforma', pad?.dir, 'rocket'); }
  } else if (r.phase === 'count') {
    if (r.t > 3 && badSky(sim)) { if (r.aboard?.length) { comeBack(sim, r.aboard); r.aboard = undefined; r.who = undefined; } r.phase = 'ready'; sim.toast('warn', 'Lançamento suspenso: o tempo fechou', pad?.dir, 'rocket'); sim.bus.emit('launch', { cargo: r.cargo, phase: 'hold' }); return; }
    r.t -= dt; if (r.t <= 0) { r.phase = 'fly'; r.t = 0; r.from = { ...(pad?.dir ?? sim.planet.base) }; sim.bus.emit('launch', { cargo: r.cargo, phase: 'go' }); }
  } else { r.t += dt; if (r.t >= K.flight) deploy(sim); }
}
/** Fim da subida: ou a carga chega inteira, ou o lixo espacial cobra a passagem. */
function deploy(sim: Sim) {
  const s = sim.s, O = s.orbit, r = O.rocket!, c = CARGO[r.cargo], up = r.from ?? sim.planet.base; O.rocket = null; O.launches++;
  if (O.launches === 1) { s.stats.timeline.push({ t: Math.round(s.time), what: 'lançou seu primeiro foguete' }); }
  let hp = 100;
  if (c.kind === 'sat') {
    // Voos com gente e com módulos esperam uma janela limpa; satélites vão na sorte.
    const risk = launchRisk(sim), roll = sim.rng.next();
    if (roll < risk * 0.4) {
      O.lost++; const back: Bag = {}; for (const [q, n] of Object.entries(c.cost) as [ResId, number][]) if (q !== 'water') back[q] = Math.ceil(n * 0.45);
      for (let i = 0; i < 2; i++) scatter(sim, orbitOver(up, 0.9, K.alt.sat, s.time)); sim.toast('bad', `${c.name} bateu em lixo espacial na subida. Parte do material volta de cápsula.`, up, 'rocket');
      sim.bus.emit('launch', { cargo: r.cargo, phase: 'lost' }); drop(sim, back); sim.once('rocket:lost'); return;
    }
    if (roll < risk) hp = 45;
    const n = 1 + O.sats.reduce((a, x) => Math.max(a, x.k === r.cargo ? x.n : 0), 0), inc = r.cargo === 'mapper' ? 1.38 : r.cargo === 'weather' ? 1.1 : r.cargo === 'tug' ? 0.7 : 0.42 + n * 0.2;
    const sat: SatS = { id: s.nextId++, k: r.cargo, n, hp, t: 0, o: orbitOver(up, inc, K.alt.sat + O.sats.length * 1.6, s.time) }; if (r.cargo === 'tug') { sat.left = K.tug.trips; sat.hold = {}; } O.sats.push(sat);
    sim.toast(hp < 100 ? 'warn' : 'good', hp < 100 ? `${c.name} chegou à órbita, mas levou uma batida no caminho` : `${c.name} em órbita. ${c.effect}`, up, 'rocket');
    s.stats.timeline.push({ t: Math.round(s.time), what: `pôs em órbita: ${c.name}` });
  } else if (c.kind === 'module') {
    if (!O.station) { O.station = { name: STATION_NAMES[sim.def.id], o: orbitOver(up, 0.5, K.alt.module, s.time), mods: [r.cargo], crew: [], sup: 0, hold: {}, tf: 0, tg: 0 }; s.stats.timeline.push({ t: Math.round(s.time), what: `inaugurou a ${O.station.name}` }); sim.once('station'); }
    else { O.station.mods.push(r.cargo); s.stats.timeline.push({ t: Math.round(s.time), what: `levou à estação: ${c.name}` }); }
    sim.toast('good', `${c.name} encaixado na ${O.station.name}`, up, 'station');
  } else if (c.kind === 'moon') { departMoon(sim, r.aboard ?? [], r.cargo === 'lander' ? undefined : (r.cargo as MoonMod | 'moonkit')); sim.toast('good', r.cargo === 'lander' ? `${listed((r.aboard ?? []).map((x) => x.name))} a caminho da lua` : `${c.name} a caminho da lua`, up, 'moon'); }
  else if (c.kind === 'ark') { departArk(sim, r.aboard ?? []); sim.toast('good', `${listed((r.aboard ?? []).map((x) => x.name))} a caminho da nave-mãe`, up, 'ark'); }
  else if (c.kind === 'rock') { if (r.cargo === 'claw') clawUp(sim, up); else rigUp(sim); sim.toast('good', r.cargo === 'claw' ? 'Nave Garra em órbita. Escolha um asteroide no painel Órbita.' : 'Broca orbital pronta para o próximo asteroide', up, 'asteroid'); s.stats.timeline.push({ t: Math.round(s.time), what: `pôs em órbita: ${c.name}` }); }
  else if (c.kind === 'far') { const to = r.cargo === 'farGiant' ? 'giant' : 'ice'; sendFar(sim, to); sim.toast('good', `Sonda a caminho de ${FARD[to].name}. São cinco minutos de viagem`, up, 'probe'); s.stats.timeline.push({ t: Math.round(s.time), what: `mandou uma sonda para ${FARD[to].name}` }); }
  else if (c.kind === 'probe') { sendProbe(sim); sim.toast('good', 'Sonda a caminho do cometa', up, 'comet'); }
  else if (O.station) {
    const S = O.station, was = S.crew.length; S.crew.push(...(r.aboard ?? [])); S.sup = Math.min(K.supply.max, S.sup + (r.cargo === 'ferry' ? K.supply.ferry : K.supply.ship)); S.low = false;
    sim.toast('good', r.cargo === 'ferry' ? `${listed((r.aboard ?? []).map((x) => x.name))} a bordo da ${S.name}` : `Mantimentos entregues na ${S.name}`, up, 'station');
    if (!was && S.crew.length) { s.stats.timeline.push({ t: Math.round(s.time), what: `mandou gente morar na ${S.name}` }); sim.once('crew'); }
  } else comeBack(sim, r.aboard ?? []);
  sim.bus.emit('launch', { cargo: r.cargo, phase: 'up' }); sim.bus.emit('orbit', { what: c.kind === 'sat' || c.kind === 'rock' ? 'sat' : c.kind === 'moon' || c.kind === 'probe' || c.kind === 'far' || c.kind === 'ark' ? 'far' : 'station' });
  if (O.launches === 1) sim.once('rocket:first');
}

// ------------------------------------------------------------ satélites e lixo
function scatter(sim: Sim, o: Orb) { const O = sim.s.orbit, g = sim.rng; O.junk.push({ id: sim.s.nextId++, kind: 3, big: false, o: { inc: clamp(o.inc + g.range(-0.2, 0.2), 0.05, 1.55), node: o.node + g.range(-0.5, 0.5), ph: o.ph + g.range(-0.3, 0.3), alt: clamp(o.alt + g.range(-6, 6), ...K.alt.junk) } }); }
function satellites(sim: Sim, dt: number) {
  const s = sim.s, O = s.orbit, W = Math.max(0, aboard(sim).length) * K.repair * dt;
  for (const x of [...O.sats]) {
    x.t += dt; if (W && x.hp > 0) x.hp = Math.min(100, x.hp + W);
    if (x.k === 'tug') tug(sim, x, dt); else if (x.k === 'mapper' && O.map < 1) reveal(sim, orbPos(x.o, s.time), K.swath);
    if (O.junk.length && sim.rng.next() < O.junk.length * K.hitRisk * dt) {
      x.hp -= K.hit; sim.bus.emit('orbit', { what: 'hit', id: x.id });
      if (x.hp <= 0) { O.sats = O.sats.filter((q) => q !== x); O.lost++; scatter(sim, x.o); scatter(sim, x.o); sim.toast('bad', `Lixo espacial destruiu: ${CARGO[x.k].name}`, orbPos(x.o, s.time), 'rocket'); sim.once('rocket:lost'); if (x.hold && count(x.hold)) drop(sim, x.hold); }
      else sim.toast('warn', `${CARGO[x.k].name} foi atingido por lixo espacial`, orbPos(x.o, s.time), 'rocket');
    }
  }
  if (sats(sim, 'mapper') && O.map < 1 && Math.floor(s.time / 10) !== Math.floor((s.time - dt) / 10)) {
    let n = 0; for (let i = 0; i < sim.explored.length; i++) n += sim.explored[i] ? 1 : 0; O.map = n / sim.explored.length;
    if (O.map >= K.mapDone) { O.map = 1; sim.explored.fill(1); s.stats.timeline.push({ t: Math.round(s.time), what: 'terminou o mapa do planeta inteiro' }); sim.toast('good', 'Mapa completo: não resta nenhuma área escura. A coleta rende 10% mais.', undefined, 'map'); sim.once('mapdone'); }
  }
}
function tug(sim: Sim, x: SatS, dt: number) {
  const O = sim.s.orbit, hold = (x.hold ??= {}), T = K.tug;
  const hurt = x.fix !== undefined ? O.sats.find((q) => q.id === x.fix) : undefined;
  if (x.job === undefined && x.fix === undefined) {
    const sick = O.sats.find((q) => q.hp < 60 && !O.sats.some((w) => w !== x && w.fix === q.id)), free = O.junk.filter((j) => !O.sats.some((w) => w.job === j.id));
    if (sick) { x.fix = sick.id; x.t = 0; if (sick !== x) x.o = { ...sick.o, ph: sick.o.ph - 0.03 }; return; }
    const j = free.find((q) => q.id === O.mark) ?? free.sort((a, b) => +b.big - +a.big || a.id - b.id)[0];
    if (j) { x.job = j.id; x.t = 0; } else if (count(hold)) { drop(sim, hold); x.hold = {}; } return;
  }
  if (x.fix !== undefined) { if (!hurt) { x.fix = undefined; return; } if (x.t < T.fix) return; hurt.hp = 100; x.fix = undefined; sim.toast('info', `Rebocador consertou: ${CARGO[hurt.k].name}`, orbPos(hurt.o, sim.s.time), 'magnet'); }
  else {
    const j = O.junk.find((q) => q.id === x.job); if (!j) { x.job = undefined; return; } if (x.t < T.work) return;
    // O rebocador assume a órbita da peça que pegou: a próxima viagem parte dali.
    O.junk = O.junk.filter((q) => q !== j); if (O.mark === j.id) O.mark = undefined; x.o = { ...j.o }; x.job = undefined; x.got = (x.got ?? 0) + 1; const g = sim.rng, k = j.big ? 2 : 1;
    put(hold, g.pick(['parts', 'plates', 'aluminum'] as ResId[]), g.int(2, 3) * k); put(hold, g.pick(['electronics', 'alloy', 'solarcell'] as ResId[]), k); if (j.big) put(hold, 'battery', 2);
    sim.bus.emit('orbit', { what: 'junk', id: j.id }); rollRelic(sim, 'orbit', j.big);
    if (!O.junk.length) { sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: 'limpou toda a órbita do planeta' }); sim.toast('good', 'Órbita limpa: nenhum pedaço de lixo espacial. Lançamentos sem risco e painéis solares 10% melhores.', undefined, 'magnet'); sim.once('junk0'); }
  }
  x.left = (x.left ?? T.trips) - 1;
  if (count(hold) && (x.got ?? 0) >= T.drop) { drop(sim, hold); x.hold = {}; x.got = 0; }
  if (x.left <= 0) {
    // Com gente na estação, o tanque é reabastecido lá em cima.
    if (aboard(sim).length) { x.left = T.trips; return; }
    O.sats = O.sats.filter((q) => q !== x); if (count(x.hold!)) drop(sim, x.hold!); sim.toast('info', 'O rebocador gastou todo o combustível e reentrou na atmosfera. Missão cumprida.', undefined, 'magnet');
  }
}

// ------------------------------------------------------------ estação
export const eatsUp = (sim: Sim) => aboard(sim).length * K.supply.use * (hasMod(sim, 'ogarden') ? K.supply.garden : 1);
function station(sim: Sim, dt: number) {
  const O = sim.s.orbit, S = O.station; if (!S) return; const n = S.crew.length; if (!n) return;
  for (const c of S.crew) { for (const k of Object.keys(c.needs) as (keyof Colonist['needs'])[]) c.needs[k] = Math.min(100, c.needs[k] + dt); c.health = Math.min(100, c.health + dt * 0.5); }
  S.sup = Math.max(0, S.sup - eatsUp(sim) * dt);
  if (S.sup < K.supply.warn && !S.low) { S.low = true; sim.toast('warn', `${S.name}: mantimentos no fim. Mande uma nave de carga ou traga a tripulação.`, undefined, 'station'); }
  if (S.sup <= 0) { sim.toast('warn', `Sem mantimentos, a tripulação da ${S.name} está voltando`, undefined, 'station'); recall(sim, S.crew.map((c) => c.id)); return; }
  if (S.mods.includes('olab')) addResearch(sim, K.research * n * dt);
  if (S.mods.includes('forge') && (S.tf += dt * n) >= K.forge) { S.tf -= K.forge; const [r, k] = sim.rng.pick([['crystal', 2], ['alloy', 3], ['electronics', 3], ['magnet', 2]] as [ResId, number][]); put(S.hold, r, k); sim.count('produced', r, k); }
  if (S.mods.includes('ogarden') && (S.tg += dt) >= K.garden) { S.tg = 0; put(S.hold, 'seeds', 2); }
  if (count(S.hold) >= K.hold) { drop(sim, S.hold); S.hold = {}; }
}
/** Um passo por segundo de tudo o que acontece acima da atmosfera. */
export function updateOrbit(sim: Sim, dt: number) {
  const O = sim.s.orbit;
  for (const p of [...O.pods]) { p.eta -= dt; if (!p.told && p.eta <= 7) { p.told = true; sim.bus.emit('landing', { id: '', dir: p.dir, secs: p.eta }); } if (p.eta <= 0) landed(sim, p); }
  if (O.rocket) rocket(sim, dt); if (O.sats.length) satellites(sim, dt); if (O.station) station(sim, dt);
}
/** Próximo desastre, para quem tem um satélite de olho. */
export function forecast(sim: Sim): { id: ActiveEvent['id'] | null; in: number } | null {
  if (!sky(sim) || sim.s.ended || sim.s.core.on) return null; return { id: sim.s.events.pick ?? null, in: Math.max(0, sim.s.events.next - sim.s.time) };
}
