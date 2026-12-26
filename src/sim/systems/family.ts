import { LEAD, MAYOR } from '../../data/mayor';
import { listed } from '../../core/text';
import { angle, offsetBearing, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { FAMILY, GIFTS, PLACES, VOWS, WED, WISHES, type PlaceId } from '../../data/family';
import { GROW } from '../../data/people';
import type { Bag, ResId } from '../../data/resources';
import { BUILDINGS } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { AlbumPage, Building, Ceremony, Colonist, FamilyS, Gone, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { plaza } from './feast';
import { danger } from './kids';
import { isAdult, isKid, person, stage } from './population';
import { befriend, bondOf, did, tale } from './social';
import { away } from './orbit';
import { addRelic } from './museum';
import { wearFx } from './clothes';
import { LIFE } from '../../data/life';
import { farewell as endBye, gone, grieving, startAge, wakeReady } from './life';

export const blankFamily = (): FamilyS => ({ auto: true, on: null, plan: null, album: [], day: 0 });
const code = (id: string) => { let n = 3; for (const x of id) n = (n * 33 + x.charCodeAt(0)) >>> 0; return n; };
/** Dia do aniversário dentro do ciclo da lua; quem nasceu aqui comemora o dia em que nasceu. */
export const bdayOf = (c: Colonist) => (c.bday ??= Math.floor(hash01(code(c.id), 21) * FAMILY.every));
/** Idade contada em anos: a infância passa depressa, e depois cada aniversário soma um. */
export const ageOf = (c: Colonist) => (c.grow < GROW ? Math.floor((c.grow / GROW) * 18) : Math.floor((c.years ??= startAge(c))));
export const bdayIn = (sim: Sim, c: Colonist) => { const d = (((bdayOf(c) - sim.day) % FAMILY.every) + FAMILY.every) % FAMILY.every; return d === 0 && sim.s.family.day >= sim.day ? FAMILY.every : d; };
export const isBday = (sim: Sim, c: Colonist) => sim.day % FAMILY.every === bdayOf(c) && sim.day > 2;
export const happy = (sim: Sim, c: Colonist) => (c.joy ?? 0) > sim.s.time;
export const cheer = (sim: Sim, c: Colonist, days: number) => { c.joy = Math.max(c.joy ?? 0, sim.s.time + days * 480 * wearFx(c, 'joy')); c.needs.rest = Math.min(100, c.needs.rest + 20); };

export const rejoice = (sim: Sim, l: Colonist[], days: number) => { for (const c of l) cheer(sim, c, days); };

/** Uma página nova no álbum. As fotos mais antigas saem para o salvamento caber; o texto e os retratos ficam. */
export function page(sim: Sim, k: AlbumPage['k'], who: string[], text: string): AlbumPage {
  const A = sim.s.family.album, p: AlbumPage = { t: Math.round(sim.s.time), k, who, text }; A.push(p); if (A.length > FAMILY.album) A.splice(0, A.length - FAMILY.album); sim.once('album'); return p;
}
export function pagePhoto(sim: Sim, p: AlbumPage, img: string) {
  p.img = img; const l = sim.s.family.album.filter((x) => x.img && x !== p);
  // Sai primeiro a foto de aniversário mais antiga; casamento e nascimento ficam mais tempo.
  while (l.length >= FAMILY.pics) { const i = Math.max(0, l.findIndex((x) => x.k === 'bday')); delete l[i].img; l.splice(i, 1); }
}

// ------------------------------------------------------------ presentes
export function whyNoGift(sim: Sim, c: Colonist, id: string): string | null { const g = GIFTS.find((x) => x.id === id)!; return !isBday(sim, c) ? 'Só no dia do aniversário' : c.gift === sim.day ? 'Já ganhou presente hoje' : !sim.has(g.cost) ? 'Falta material' : null; }
export function giveGift(sim: Sim, c: Colonist, id: string): boolean {
  if (whyNoGift(sim, c, id)) return false; const g = GIFTS.find((x) => x.id === id)!, hit = !!c.soul && g.likes.includes(c.soul.like); sim.pay(g.cost); c.gift = sim.day; cheer(sim, c, hit ? FAMILY.gift : FAMILY.joy);
  tale(sim, [c.id], hit ? `${c.name} ganhou ${g.name.toLowerCase()} e não largou mais.` : `${c.name} ganhou ${g.name.toLowerCase()}. Agradeceu duas vezes, por educação.`, g.icon); sim.toast('good', hit ? `Acertou em cheio! ${c.name} amou o presente` : `${c.name} gostou do presente`, c.pos, 'gift'); return true;
}

// ------------------------------------------------------------ casamento
export const wedCost = (sim: Sim, rich: boolean): Bag => { const d = rich ? WED.rich : WED.simple, n = sim.s.colonists.length, out: Bag = { ...d.fix }; for (const [r, k] of Object.entries(d.per) as [ResId, number][]) out[r] = (out[r] ?? 0) + Math.ceil(k * n); return out; };
export function whyNoWed(sim: Sim, a: Colonist, rich = false): string | null {
  const b = person(sim, a.partner), F = sim.s.family; if (!b) return 'Forme uma família primeiro'; if (a.wed) return 'Já tiveram a sua festa'; if (F.plan || F.on?.k === 'wed') return 'Já há um casamento marcado'; if (away(sim).some((c) => c === a || c === b)) return 'Espere os dois estarem na vila';
  return sim.has(wedCost(sim, rich)) ? null : 'Faltam comida, flores ou fibras para a festa';
}
export function planWed(sim: Sim, a: Colonist, place: PlaceId, rich: boolean): boolean {
  if (whyNoWed(sim, a, rich)) return false; sim.pay(wedCost(sim, rich)); sim.s.family.plan = { a: a.id, b: a.partner!, place, rich, t: 0 };
  sim.toast('good', `Casamento marcado: ${a.name} e ${person(sim, a.partner)!.name}, ${PLACES[place].name.toLowerCase()}`, a.pos, 'heart'); return true;
}
/** Quando a cerimônia pode começar, ou o que falta. */
export const wedWait = (sim: Sim): string | null => (sim.s.feast.on ? 'Esperando a festa da estação acabar' : danger(sim) ? 'Esperando o tempo abrir' : sim.dayPhase < 0.03 || sim.dayPhase > 0.58 ? 'Começa pela manhã' : null);

/** Chão plano e livre para a cerimônia, no lugar escolhido. */
function site(sim: Sim, place: PlaceId): V3 {
  const P = sim.planet, base = P.base, fill = sim.s.env.hydro / 100; if (place === 'plaza') return openSpot(sim, plaza(sim), 3, true);
  let best = offsetBearing(base, 1, 12 / R), bs = -1e9;
  for (let r = 12; r <= 74; r += 3) for (let j = 0; j < 30; j++) {
    const d = offsetBearing(base, (j / 30) * 6.283 + r, r / R), c = P.grid.cellAt(d); if (!sim.explored[c] || !clear(sim, d, 3.2)) continue; let v = -r * 0.03;
    if (place === 'sea') { let w = 0; for (const q of P.grid.within(d, 9 / R)) if (P.depth(q, fill) > 0.2) w++; v += Math.min(w, 30) * 0.12; } else v += sim.life.life[c] * 4 + sim.s.wild.flower * hash01(c, 4); if (v > bs) { bs = v; best = d; }
  } return best;
}
/** Quanto atrapalha o corredor e as fileiras, com o altar em `at` e os convidados para o lado `turn`. */
function lane(sim: Sim, at: V3, turn: number): number { let n = 0; for (let r = 1; r <= 9; r += 1.6) for (const c of [0, 1.6, -1.6, 3.2, -3.2]) if (!fits(sim, offsetBearing(offsetBearing(at, turn, r / R), turn + Math.PI / 2, c / R))) n++; return n; }
const TURNS = [...Array(16).keys()].map((k) => (k / 16) * 6.283);
/** Um lugar livre perto de um prédio, para juntar gente. Com `rows`, precisa caber também um corredor com fileiras. */
export function openSpot(sim: Sim, b: Building, r: number, rows = false): V3 {
  let best = offsetBearing(b.dir, 1, (BUILDINGS[b.type].radius + r + 2) / R), bs = 1e9; for (let k = 0; k < 90; k++) { const m = BUILDINGS[b.type].radius + r + 0.6 + k * 0.34, d = offsetBearing(b.dir, k * 2.4, m / R); if (!clear(sim, d, r)) continue; const v = m * 0.12 + (rows ? Math.min(...TURNS.map((t) => lane(sim, d, t))) : 0); if (v < bs) { bs = v; best = d; } if (!rows) break; } return best;
}
function clear(sim: Sim, d: V3, r: number): boolean { const P = sim.planet, fill = sim.s.env.hydro / 100; for (const c of P.grid.within(d, r / R)) if (!P.passable(c, fill) || P.depth(c, fill) > -0.02) return false; return P.slopeIn(d, r) < 1.7; }
const fits = (sim: Sim, d: V3) => { const c = sim.planet.grid.cellAt(d), f = sim.s.env.hydro / 100; return sim.planet.passable(c, f) && sim.planet.depth(c, f) < 0.05; };
const here = (sim: Sim) => sim.s.colonists.filter((c) => c.down <= 0 && c.aboard === undefined);
function call(sim: Sim, o: Ceremony) { sim.s.family.on = o; for (const c of here(sim)) if (o.who.includes(c.id) && !c.via) { if (c.task?.order) c.queue.unshift({ ...c.task, phase: 0, t: 0 }); if (c.task && c.task.kind !== 'care') sim.drop(c); } }

function openWed(sim: Sim) {
  const F = sim.s.family, p = F.plan!, a = person(sim, p.a), b = person(sim, p.b); F.plan = null; if (!a || !b) return; const at = site(sim, p.place), P = sim.planet;
  // O altar fica de costas para a paisagem; as fileiras, de frente para ele.
  const turn = TURNS.map((t) => ({ t, v: lane(sim, at, t) * 2 + P.slopeIn(offsetBearing(at, t, 6 / R), 3) })).sort((x, y) => x.v - y.v)[0].t, aisle = offsetBearing(at, turn, 8 / R), side = turn + Math.PI / 2, rest = here(sim).filter((c) => c !== a && c !== b);
  const at2 = (row: number, col: number) => offsetBearing(offsetBearing(at, turn, row / R), side, col / R), seats: V3[] = [at2(1.1, -0.55), at2(1.1, 0.55)];
  for (let r = 0; seats.length < rest.length + 2 && r < 12; r++) for (const c of [1, -1, 2.2, -2.2, 3.4, -3.4]) { const d = at2(3.6 + r * 1.35, c); if (seats.length < rest.length + 2 && fits(sim, d)) seats.push(d); }
  while (seats.length < rest.length + 2) seats.push(offsetBearing(at, turn + (hash01(seats.length, 3) - 0.5) * 2, (4 + hash01(seats.length, 5) * 6) / R));
  // Família e melhores amigos nas primeiras fileiras.
  rest.sort((x, y) => Math.max(bondOf(sim, y.id, a.id), bondOf(sim, y.id, b.id)) - Math.max(bondOf(sim, x.id, a.id), bondOf(sim, x.id, b.id)));
  call(sim, { k: 'wed', t: 0, at, to: aisle, who: [a.id, b.id, ...rest.map((c) => c.id)], seats, a: a.id, b: b.id, rich: p.rich }); sim.toast('good', `Hora do casamento! ${a.name} e ${b.name} esperam todo mundo`, at, 'heart'); sim.bus.emit('family', { what: 'wed', at }); sim.once('wedding');
}
function openBday(sim: Sim, l: Colonist[]) {
  const a = l[0], cake: Bag = sim.s.stock.honey >= 2 ? { food: 4, honey: 1 } : { food: 5 }, ok = sim.has(cake) && sim.s.stock.food > 12; if (ok) sim.pay(cake);
  const b = plaza(sim), at = a.inside > 0 || angle(a.pos, sim.planet.base) * R > 40 ? offsetBearing(b.dir, 2, (BUILDINGS[b.type].radius + 3.4) / R) : a.pos; let spot = at; for (let k = 0; k < 24 && !clear(sim, spot, 1.8); k++) spot = offsetBearing(at, k * 2.4, (2 + k * 0.5) / R);
  const near = here(sim).filter((c) => !l.includes(c) && (angle(c.pos, spot) * R < FAMILY.near)).sort((x, y) => bondOf(sim, y.id, a.id) - bondOf(sim, x.id, a.id)).slice(0, FAMILY.guests), who = [...l, ...near], seats: V3[] = [];
  for (let k = 0; seats.length < who.length && k < 60; k++) { const d = offsetBearing(spot, (k / 10) * 6.283 + (k >= 10 ? 0.3 : 0), (2 + Math.floor(k / 10) * 1.3) / R); if (fits(sim, d)) seats.push(d); } while (seats.length < who.length) seats.push(spot);
  call(sim, { k: 'bday', t: 0, at: spot, to: seats[0], who: who.map((c) => c.id), seats, a: a.id, n: l.length, rich: ok }); 
  sim.toast('good', `Parabéns, ${listed(l.map((c) => c.name))}! ${listed(l.map((c) => (ageOf(c) < 1 ? 'primeiro ano de vida' : `${ageOf(c)} anos`)))}${ok ? '' : ' (sem bolo desta vez)'}`, spot, 'cake'); sim.bus.emit('family', { what: 'bday', at: spot }); sim.once('bday');
}
/** Roda em volta da árvore nova: família e amigos na frente. */
function openBye(sim: Sim, g: Gone) {
  const who = here(sim).filter((c) => !c.via).sort((a, b) => +grieving(sim, b) - +grieving(sim, a)).slice(0, 26), seats: V3[] = []; if (!who.length) return;
  for (let ring = 0; seats.length < who.length && ring < 7; ring++) { const r = 1.9 + ring * 1.15, n = Math.floor(r * 4.2); for (let k = 0; k < n && seats.length < who.length; k++) { const d = offsetBearing(g.dir, (k / n) * 6.283 + ring * 0.4, r / R); if (fits(sim, d)) seats.push(d); } } while (seats.length < who.length) seats.push(offsetBearing(g.dir, seats.length * 2.4, 6 / R));
  call(sim, { k: 'bye', t: 0, at: g.dir, to: seats[0], who: who.map((c) => c.id), seats, a: g.id, rich: false }); sim.toast('info', `A vila se reúne para se despedir de ${g.name}`, g.dir, 'leaf');
}
function close(sim: Sim) {
  const F = sim.s.family, on = F.on!; if (on.k === 'bye') { const g = gone(sim, on.a); F.on = null; if (g) endBye(sim, on.who.map((id) => person(sim, id)).filter((c): c is Colonist => !!c), g); return; } const a = person(sim, on.a), who = on.who.map((id) => person(sim, id)).filter((c): c is Colonist => !!c); F.on = null; if (!a) return;
  if (on.k === 'wed') {
    const b = person(sim, on.b)!; if (!b) return; a.wed = b.wed = true; befriend(sim, a, b, 26); for (const c of who) { cheer(sim, c, on.rich ? 1.5 : 1); for (const o of [a, b]) if (c !== o) befriend(sim, c, o, 2.5); } did(sim, a, 'family'); did(sim, b, 'family'); addRelic(sim, 'k_ring');
    sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `celebrou o casamento de ${a.name} e ${b.name}` }); sim.toast('good', `${a.name} e ${b.name} se casaram. A foto já está no álbum.`, on.at, 'heart'); sim.bus.emit('family', { what: 'close', at: on.at }); return;
  }
  const l = who.slice(0, on.n ?? 1); for (const c of l) { cheer(sim, c, FAMILY.joy); for (const o of who) if (o !== c) befriend(sim, c, o, 3); } sim.bus.emit('family', { what: 'close', at: on.at });
}
/** Uma vez por segundo. */
export function updateFamily(sim: Sim, dt: number) {
  const F = sim.s.family, on = F.on, p = sim.dayPhase;
  if (on) {
    // A cerimônia só anda quando os principais e a maioria dos convidados chegaram, ou depois de uma boa espera.
    if (on.t >= 6 && on.t < 8 && (on.wait ?? 0) < 50) { const here = (id: string) => { const c = person(sim, id); return !c || (c.task?.kind === 'attend' && c.task.phase === 1); }, main = on.k === 'wed' ? 2 : on.k === 'bday' ? on.n ?? 1 : on.k === 'bye' ? 0 : 1; if (!on.who.slice(0, main).every(here) || on.who.filter(here).length < on.who.length * 0.75) { on.wait = (on.wait ?? 0) + dt; return; } }
    const was = on.t; on.t += dt; const hit = (t: number) => was < t && on.t >= t, a = person(sim, on.a), b = person(sim, on.b), n = Math.floor(sim.s.time);
    if (on.k === 'wed' && hit(FAMILY.vows)) sim.bus.emit('family', { what: 'vows', at: on.at });
    if (on.k === 'wed' && hit(FAMILY.petals) && a && b) { const g = page(sim, 'wed', [a.id, b.id], `Casamento de ${a.name} e ${b.name}. ${VOWS[Math.floor(hash01(n, 7) * VOWS.length) % VOWS.length]}`); sim.bus.emit('family', { what: 'petals', at: on.at, page: g }); }
    if (on.k === 'bday' && hit(15) && a) { const l = on.who.slice(0, on.n ?? 1).map((id) => person(sim, id)).filter((c): c is Colonist => !!c), g = page(sim, 'bday', l.map((c) => c.id), l.map((c) => `${c.name} fez ${ageOf(c) < 1 ? 'o primeiro aniversário' : `${ageOf(c)} anos`} e ${WISHES[Math.floor(hash01(code(c.id), n) * WISHES.length) % WISHES.length]}`).join('. ') + '.'); if (on.rich) addRelic(sim, 'k_candle'); sim.bus.emit('family', { what: 'cake', at: on.at, page: g }); }
    if (on.t >= (on.k === 'wed' ? FAMILY.wed : on.k === 'bye' ? LIFE.farewell : on.k === 'habit' ? MAYOR.habit : FAMILY.bday)) { if (on.k === 'habit') { for (let i = 0; i < on.who.length; i++) for (let j = i + 1; j < on.who.length; j++) { const p = person(sim, on.who[i]), q = person(sim, on.who[j]); if (p && q) befriend(sim, p, q, on.rich ? 1.5 : 0.8); } F.on = null; } else if (on.k === 'council') F.on = null; else close(sim); } return;
  }
  const bye = wakeReady(sim); if (bye) { sim.s.life.wake.shift(); openBye(sim, bye); return; }
  if (F.plan) { F.plan.t += dt; if (F.plan.t > 6 && !wedWait(sim)) { openWed(sim); return; } }
  else if (sim.s.pop.auto && Math.floor(sim.s.time) % 60 === 0) { const a = sim.s.colonists.find((c) => c.partner && !c.wed && isAdult(c) && c.id < c.partner && !whyNoWed(sim, c) && sim.s.stock.food > 30); if (a) planWed(sim, a, 'plaza', false); }
  if (F.day < sim.day && p >= FAMILY.from && sim.day > 2) {
    if (F.day === 0 && sim.s.colonists.length < 2) return; const l = here(sim).filter((c) => isBday(sim, c)); if (!l.length || !F.auto) { F.day = sim.day; return; }
    if (sim.s.feast.on || F.plan || danger(sim)) { if (p > FAMILY.to) { F.day = sim.day; for (const c of l) cheer(sim, c, 0.5); sim.toast('info', `Aniversário de ${listed(l.map((c) => c.name))}: hoje só deu tempo de um abraço`, undefined, 'cake'); } return; }
    F.day = sim.day; openBday(sim, l);
  }
}

// ------------------------------------------------------------ quem participa
export const attending = (sim: Sim, c: Colonist) => !!sim.s.family.on?.who.includes(c.id);
export function attendTask(sim: Sim, c: Colonist): Task | null { const on = sim.s.family.on; if (!on) return null; const i = on.who.indexOf(c.id); return i < 0 || !on.seats[i] ? null : { kind: 'attend', dir: on.seats[i], phase: 0, t: 0 }; }
export function attendStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const on = sim.s.family.on; if (!on) return 'done'; const i = on.who.indexOf(c.id); if (i < 0) return 'done';
  if (!t.phase) { const w = walk(sim, c, t.dir!, 0.45, dt); if (w === 'moving') return 'run'; t.phase = 1; t.t = 0; } t.t += dt; c.inside = 0; const beat = Math.floor(on.t / 6), h = hash01(i * 17 + beat, 9);
  const n = c.needs, k = (on.rich ? 0.5 : 0.25) * dt; n.food = Math.min(100, n.food + k); n.water = Math.min(100, n.water + k); n.rest = Math.min(100, n.rest + 0.3 * dt); n.temp = Math.min(100, n.temp + 0.6 * dt);
  if (on.k === 'wed') {
    const pair = i < 2, o = pair ? person(sim, on.who[1 - i]) : null; face(c, pair && o && on.t < FAMILY.petals + 8 ? o.pos : on.at); if (pair && o && on.t >= FAMILY.petals + 8) face(c, on.to);
    c.anim = pair ? (on.t < FAMILY.vows ? 'idle' : on.t < FAMILY.petals ? (Math.floor(on.t / 4) % 2 === i ? 'talk' : 'idle') : on.t < FAMILY.petals + 8 ? 'wave' : 'dance') : on.t < FAMILY.petals ? (on.t < FAMILY.vows ? (h < 0.2 ? 'wave' : 'idle') : 'idle') : on.t < FAMILY.petals + 7 ? 'clap' : isKid(c) && h < 0.5 ? 'jump' : h < 0.75 ? 'dance' : 'clap'; return 'run';
  }
  if (on.k === 'bye') { face(c, on.at); c.anim = on.t > 8 && on.t < 14 && i % 3 === 0 ? 'pick' : on.t > LIFE.farewell - 8 && h < 0.5 ? 'wave' : 'idle'; return 'run'; }
  if (on.k === 'council') { face(c, on.at); c.anim = i === 0 ? (on.t % 9 < 6 ? 'talk' : 'idle') : h < 0.2 ? 'talk' : h < 0.75 ? 'sit' : h < 0.88 ? 'clap' : 'idle'; return 'run'; }
  if (on.k === 'habit') { const d = sim.s.mayor.on ? LEAD[sim.s.mayor.on.k].habit : null; if (i === 0) { if (on.seats[1]) face(c, on.at); c.anim = on.rich ? (on.t % 10 < 7 ? 'talk' : 'wave') : d?.lead ?? 'talk'; } else { face(c, on.at); c.anim = on.rich ? (h < 0.55 ? 'clap' : isKid(c) ? 'jump' : 'idle') : d?.anims[(i + (beat % 2)) % 3] ?? 'idle'; } return 'run'; }
  face(c, on.at); const star = i < (on.n ?? 1); c.anim = on.t < 8 ? 'idle' : on.t < 15 ? (star ? 'idle' : 'clap') : star ? (stage(c) === 'baby' ? 'sit' : h < 0.5 ? 'wave' : 'jump') : h < 0.45 ? 'clap' : h < 0.75 ? 'dance' : 'wave'; return 'run';
}
