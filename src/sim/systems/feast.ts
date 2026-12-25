import { angle, offsetBearing, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { FEAST, FEASTS, FEAST_ORDER, MENU, SHOW, SHOWS, type FeastDef, type MenuId, type ShowId } from '../../data/feasts';
import type { Bag, ResId } from '../../data/resources';
import { BUILDINGS, type BId } from '../../data/buildings';
import type { LivingSeason } from '../../data/seasons';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, FeastS, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { restoration } from './environment';
import { danger } from './kids';
import { isKid } from './population';
import { wave } from './trade';
import { did } from './social';

export const blankFeast = (): FeastS => ({ next: 0, k0: 0, n: 0, menu: 'simple', show: 'dance', on: null, until: 0, boost: null, told: 0 });
/** Cada festa homenageia uma estação; a primeira é a que estiver correndo, e as outras seguem a ordem do ano. */
export const feastOf = (sim: Sim, n = sim.s.feast.n): FeastDef => FEASTS[FEAST_ORDER[(((sim.s.feast.k0 + n) % 4) + 4) % 4] as LivingSeason];
/** Dias que faltam para a próxima festa; null se ela ainda não foi marcada. */
export const feastIn = (sim: Sim): number | null => (sim.s.feast.next ? Math.max(0, sim.s.feast.next - sim.day) : null);
export const guests = (sim: Sim) => sim.s.colonists.filter((c) => c.down <= 0 && c.aboard === undefined);
export function menuCost(sim: Sim, id: MenuId, n = guests(sim).length): Bag { const out: Bag = {}; for (const [r, k] of Object.entries(MENU[id].per) as [ResId, number][]) out[r] = Math.max(1, Math.ceil(k * n)); return out; }
/** Por que a festa não começa agora, ou null. */
export function feastWait(sim: Sim): string | null { return restoration(sim) < FEAST.need ? 'O planeta caiu abaixo de 50%' : sim.s.core.on && !sim.s.ended ? 'O Núcleo Planetário está despertando' : danger(sim) ? 'Esperando o tempo abrir' : null; }

/** A praça da festa: fonte, estátua ou mastro perto da base. Sem nenhum, em volta da cápsula. */
export function plaza(sim: Sim): Building {
  const rank: Partial<Record<BId, number>> = { fountain: 3, statue: 2.6, banner: 2.2, playground: 1 }; let best = sim.s.buildings.find((b) => b.type === 'capsule')!, bs = 0;
  for (const b of sim.s.buildings) { const w = rank[b.type]; if (!w || b.state !== 'active') continue; const d = angle(b.dir, sim.planet.base) * R; if (d > 48) continue; const near = sim.s.buildings.reduce((k, o) => k + (o !== b && angle(o.dir, b.dir) * R < 7 ? 1 : 0), 0), v = w - d * 0.02 - near * 0.35; if (v > bs) { bs = v; best = b; } }
  return best;
}
/** Lugares em roda, do anel de dentro para o de fora. */
function seats(sim: Sim, at: V3, r0: number, n: number): V3[] {
  const P = sim.planet, fill = sim.s.env.hydro / 100, out: V3[] = [];
  for (let k = 0; k < 7 && out.length < n; k++) { const r = r0 + k * 1.7, m = Math.max(6, Math.floor((6.283 * r) / 1.7)); for (let i = 0; i < m && out.length < n; i++) { const d = offsetBearing(at, (i / m) * 6.283 + k * 0.4, r / R), c = P.grid.cellAt(d); if (P.passable(c, fill) && P.depth(c, fill) < 0.05) out.push(d); } }
  return out;
}
export function setFeast(sim: Sim, o: { menu?: MenuId; show?: ShowId }) { const F = sim.s.feast; if (F.on) return; if (o.menu) F.menu = o.menu; if (o.show) F.show = o.show; }

function open(sim: Sim) {
  const s = sim.s, F = s.feast, who = guests(sim), b = plaza(sim), def = feastOf(sim);
  // Sem comida para o banquete, sai a mesa simples; sem nem isso, a festa é só música.
  const menu: MenuId | null = sim.has(menuCost(sim, F.menu)) ? F.menu : sim.has(menuCost(sim, 'simple')) ? 'simple' : null, show: ShowId = sim.has(SHOW[F.show].cost) ? F.show : 'dance';
  if (menu) sim.pay(menuCost(sim, menu)); sim.pay(SHOW[show].cost);
  const r = BUILDINGS[b.type].radius + (show === 'stories' ? 3.6 : 2.6);
  F.on = { k: def.id, t: 0, menu, show, at: { ...b.dir }, r, seats: seats(sim, b.dir, r, who.length), who: who.map((c) => c.id) };
  for (const c of who) if (!c.via) { if (c.task?.order) c.queue.unshift({ ...c.task, phase: 0, t: 0 }); if (c.task && c.task.kind !== 'care') sim.drop(c); }
  sim.toast('good', `Começou a ${def.name}!`, b.dir, def.icon); sim.say(def.open); sim.bus.emit('feast', { phase: 'open' });
  if (menu !== F.menu) sim.toast('warn', menu ? 'Faltou comida para o banquete: a mesa vai ser simples' : 'A despensa está vazia: hoje a festa é só de música', undefined, 'food');
  if (show !== F.show) sim.toast('warn', `Faltou material para ${SHOW[F.show].name.toLowerCase()}: vai ser roda de dança`, undefined, 'music');
}
function close(sim: Sim) {
  const s = sim.s, F = s.feast, on = F.on!, def = FEASTS[on.k]; F.on = null; F.n++; F.next = sim.day + FEAST.every; F.boost = on.show;
  F.until = s.time + (on.menu ? MENU[on.menu].days : 0.5) * 480; s.stats.timeline.push({ t: Math.round(s.time), what: `celebrou a ${def.name}` });
  if (on.show === 'sparks') wave(sim, FEAST.wave);
  s.logs.push({ poi: `feast${F.n}`, place: 'Vila', title: def.name, author: 'Diário da colônia', text: `${def.desc} ${def.end}`, t: Math.round(s.time) });
  sim.toast('good', `${def.name}: ${SHOW[on.show].gain.toLowerCase()} e toda a equipe 8% mais rápida`, on.at, def.icon); sim.bus.emit('feast', { phase: 'close' });
}
/** Uma vez por segundo. */
export function updateFeast(sim: Sim, dt: number) {
  const F = sim.s.feast, p = sim.dayPhase;
  if (F.on) { const was = F.on.t; F.on.t += dt; if (was < FEAST.secs - FEAST.show && F.on.t >= FEAST.secs - FEAST.show) sim.bus.emit('feast', { phase: 'show' }); if (F.on.t >= FEAST.secs) close(sim); return; }
  if (!F.next) {
    if (restoration(sim) < FEAST.need || sim.s.ended && sim.s.time < 60) return;
    F.k0 = ((sim.s.season.n % 4) + 4) % 4; F.n = 0; F.next = sim.day + (p < FEAST.prep ? 0 : 1); F.told = sim.day; const d = feastOf(sim);
    sim.toast('good', `Metade do planeta está curada! A primeira festa, ${d.name}, é ${F.next === sim.day ? 'hoje' : 'amanhã'} ao cair da noite.`, undefined, d.icon); sim.once('feast'); sim.bus.emit('feast', { phase: 'set' }); return;
  }
  if (sim.day >= F.next && p >= FEAST.from && p < 0.9 && !feastWait(sim)) { open(sim); return; }
  if (F.told !== sim.day && sim.day >= F.next - 1 && p < FEAST.from) { F.told = sim.day; const d = feastOf(sim), w = feastWait(sim); sim.toast('info', sim.day < F.next ? `Amanhã é dia de festa: ${d.name}` : w ? `${d.name} adiada: ${w.toLowerCase()}` : `Hoje, ao cair da noite: ${d.name}`, undefined, d.icon); }
}

// ------------------------------------------------------------ quem festeja
export const partying = (sim: Sim, c: Colonist) => !!sim.s.feast.on && sim.s.feast.on.who.includes(c.id);
export function partyTask(sim: Sim, c: Colonist): Task | null { const on = sim.s.feast.on; if (!on) return null; const i = on.who.indexOf(c.id), d = on.seats[i % Math.max(1, on.seats.length)]; return i < 0 || !d ? null : { kind: 'party', dir: d, phase: 0, t: 0 }; }
export function partyStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const on = sim.s.feast.on; if (!on) return 'done';
  if (!t.phase) { const w = walk(sim, c, t.dir!, 0.5, dt); if (w === 'moving') return 'run'; t.phase = 1; t.t = 0; }
  if (t.t < 12 && t.t + dt >= 12) did(sim, c, 'dance'); t.t += dt; face(c, on.at); const i = on.who.indexOf(c.id), beat = Math.floor(on.t / 7), h = hash01(i * 31 + beat, 5), big = on.t > FEAST.secs - FEAST.show;
  c.anim = on.t < FEAST.gather ? (h < 0.3 ? 'wave' : 'idle') : on.show === 'stories' && big ? 'sit' : isKid(c) && h < 0.45 ? 'jump' : on.show === 'sparks' && big ? (h < 0.6 ? 'wave' : 'dance') : h < 0.86 ? 'dance' : 'wave';
  const n = c.needs, k = (on.menu === 'rich' ? 0.7 : on.menu ? 0.42 : 0.08) * dt; n.food = Math.min(100, n.food + k); n.water = Math.min(100, n.water + k); n.rest = Math.min(100, n.rest + 0.25 * dt); n.temp = Math.min(100, n.temp + 0.6 * dt); c.inside = 0;
  return 'run';
}
/** A boa lembrança da festa: tudo um pouco mais depressa, e o que o espetáculo inspirou, mais ainda. */
export const joy = (sim: Sim) => (sim.s.feast.until > sim.s.time ? FEAST.joy : 1);
export function feastMult(sim: Sim, k: MultKey): number { const F = sim.s.feast; if (!F.boost || F.until <= sim.s.time) return 1; const d = SHOW[F.boost]; return d.k === k ? d.v! : 1; }
export { SHOWS };
