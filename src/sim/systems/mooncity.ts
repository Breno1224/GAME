import { angle, clamp, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { CITY, DOMES, type DomeId } from '../../data/mooncity';
import { GROW, POP_MAX } from '../../data/people';
import { MOON, MOON_BASE, moonDir } from '../../data/moon';
import type { ResId } from '../../data/resources';
import type { MultKey } from '../../data/techs';
import type { Sim } from '../sim';
import type { CityS, Colonist, MoonMan } from '../state';
import { addRelic } from './museum';
import { page, rejoice } from './family';
import { addResearch } from './research';
import { did, tale } from './social';

export const blankCity = (): CityS => ({ kits: 0, slots: Array(CITY.slots).fill(null), t: 0, lit: 0, babies: 0, rank: 0 });
const HOME = moonDir(MOON_BASE.lat, MOON_BASE.lon);
/** Onde fica cada terreno, no referencial da lua. */
export const slotDir = (i: number): V3 => offsetBearing(HOME, (i / CITY.slots) * 6.283 + 0.35, CITY.ring / MOON.R);
export const domes = (sim: Sim, k?: DomeId) => { let n = 0; for (const s of sim.s.moon.city.slots) if (s && s.p >= 1 && (!k || s.k === k)) n++; return n; };
export const planned = (sim: Sim, k: DomeId) => sim.s.moon.city.slots.filter((s) => s?.k === k).length;
export const cityBeds = (sim: Sim) => domes(sim, 'lhome') * CITY.beds;
export const cityRank = (sim: Sim) => { const n = domes(sim); let r = 0; CITY.ranks.forEach(([m], i) => { if (n >= m) r = i + 1; }); return r; };
export const cityName = (sim: Sim) => { const r = cityRank(sim); return r ? CITY.ranks[r - 1][1] : 'Base lunar'; };
export const moonSeats = (sim: Sim) => (sim.tech('mooncity') ? CITY.seats : MOON.seats);
/** Pessoas que os jardins da lua sustentam sem gastar a reserva de ar. */
export const breathes = (sim: Sim) => domes(sim, 'lgarden') * CITY.breathe;
export const grown = (c: Colonist) => c.grow >= GROW;
export function whyNoKit(sim: Sim): string | null { const C = sim.s.moon.city, used = C.slots.filter(Boolean).length; return used + C.kits >= CITY.slots ? 'Já há kits para todos os terrenos' : null; }
export function whyNoDome(sim: Sim, i: number, k: DomeId): string | null {
  const M = sim.s.moon, C = M.city, D = DOMES[k]; if (!sim.tech('mooncity')) return 'Pesquise Cidade lunar'; if (!M.landed) return 'Alguém precisa pisar na lua primeiro'; if (C.slots[i]) return 'Terreno ocupado'; if (planned(sim, k) >= D.max) return D.max > 1 ? `Limite de ${D.max}` : 'Já existe uma'; if (!C.kits) return 'Mande uma Nave de cúpulas';
  return Object.entries(D.cost).every(([r, n]) => (M.hold[r as ResId] ?? 0) >= n!) ? null : `Falta selenita no depósito da base (${D.cost.selenite})`;
}
export function planDome(sim: Sim, i: number, k: DomeId): boolean {
  if (whyNoDome(sim, i, k)) return false; const M = sim.s.moon; for (const [r, n] of Object.entries(DOMES[k].cost)) M.hold[r as ResId]! -= n!; M.city.kits--; M.city.slots[i] = { k, p: 0 }; sim.bus.emit('moon', { what: 'dome' }); return true;
}
export function cityMult(sim: Sim, k: MultKey): number { const M = sim.s.moon; if (!M.landed) return 1; let m = 1; if (k === 'rest' && domes(sim, 'lbeacon')) m *= 1.1; if (k === CITY.full.k && cityRank(sim) >= 3) m *= CITY.full.v; return m; }
const put = (sim: Sim, r: ResId, n: number) => { const H = sim.s.moon.hold, free = MOON.hold - Object.values(H).reduce((a, x) => a + (x ?? 0), 0); if (free > 0) H[r] = (H[r] ?? 0) + Math.min(n, free); };
function hop(m: MoonMan, to: V3, reach: number, dt: number, speed: number): boolean { const L = angle(m.d, to) * MOON.R; if (L <= reach) return true; const k = Math.min(L - reach + 0.01, speed * dt) / (L || 1), q = { x: m.d.x + (to.x - m.d.x) * k, y: m.d.y + (to.y - m.d.y) * k, z: m.d.z + (to.z - m.d.z) * k }, l = Math.hypot(q.x, q.y, q.z); m.d = { x: q.x / l, y: q.y / l, z: q.z / l }; m.fwd = tangentTo(m.d, to); return false; }
/** Obras e passeios de quem está sem tarefa. Devolve verdadeiro se cuidou desta pessoa. */
export function cityMan(sim: Sim, m: MoonMan, dt: number): boolean {
  const M = sim.s.moon, C = M.city, c = M.crew.find((x) => x.id === m.id); if (!c) return false;
  const i = grown(c) ? C.slots.findIndex((s) => s && s.p < 1) : -1; if (i >= 0) {
    const s = C.slots[i]!, at = slotDir(i), a = M.men.indexOf(m) * 1.3; m.act = undefined; m.walk = !hop(m, offsetBearing(at, a, 3.1 / MOON.R), 0.5, dt, MOON.walk); if (m.walk) return true; m.fwd = tangentTo(m.d, at); m.act = 'build'; c.xp.build += dt; s.p = Math.min(1, s.p + (dt * c.apt.build * sim.mult('build')) / CITY.work); if (s.p >= 1) done(sim, i, s.k); return true;
  }
  m.act = undefined; if (!domes(sim)) { m.walk = false; return true; } m.wait = (m.wait ?? 0) - dt; if (m.wait > 0) { m.walk = false; return true; }
  if (!m.to) { const ok = C.slots.flatMap((s, k) => (s && s.p >= 1 ? [k] : [])), k = Math.floor(sim.rng.next() * (ok.length + 1)); m.to = k < ok.length ? offsetBearing(slotDir(ok[k]), sim.rng.range(0, 6.28), 3.3 / MOON.R) : offsetBearing(HOME, sim.rng.range(0, 6.28), 5 / MOON.R); }
  m.walk = !hop(m, m.to, 0.4, dt, grown(c) ? 1.7 : 2.6); if (!m.walk) { m.to = undefined; m.wait = sim.rng.range(grown(c) ? 6 : 2, grown(c) ? 22 : 9); } return true;
}
function done(sim: Sim, i: number, k: DomeId) {
  const s = sim.s, C = s.moon.city, D = DOMES[k], r = cityRank(sim); C.slots[i]!.p = 1; sim.toast('good', `${D.name} pronta na lua`, undefined, 'dome'); s.stats.timeline.push({ t: Math.round(s.time), what: `inaugurou na lua: ${D.name}` }); sim.once('dome'); if (k === 'lplaza') sim.once('dome:plaza'); if (k === 'lbeacon') sim.once('dome:beacon'); sim.bus.emit('moon', { what: 'dome' });
  if (r > C.rank) { C.rank = r; sim.toast('good', `Agora é ${CITY.ranks[r - 1][1]}`, undefined, 'moon'); if (r === 3) { sim.once('city'); page(sim, 'moon', s.moon.crew.map((c) => c.id), `A base virou cidade: ${domes(sim)} cúpulas acesas do lado de lá do céu.`); } }
}

// ------------------------------------------------------------ famílias lunares
export const onMoon = (sim: Sim, c: Colonist | undefined) => !!c && sim.s.moon.crew.includes(c);
/** Por que um casal que mora na lua não pode ter filhos lá. */
export function whyNoLunarChild(sim: Sim, a: Colonist, b: Colonist): string | null {
  if (!onMoon(sim, a) || !onMoon(sim, b)) return 'O casal precisa estar junto na lua'; if (!domes(sim, 'lplaza')) return 'Construa a Praça da Janela'; if (!domes(sim, 'lgarden')) return 'Construa um Jardim lunar'; const P = sim.s.pop, waiting = P.expecting.filter((e) => onMoon(sim, sim.s.moon.crew.find((c) => c.id === e.a))).length; return sim.s.moon.crew.length + (sim.s.moon.ship?.crew.length ?? 0) + waiting >= moonRoom(sim) ? 'Faltam camas na lua: erga uma Cúpula-lar' : headAll(sim) >= POP_MAX ? `Limite de ${POP_MAX} pessoas` : null;
}
const headAll = (sim: Sim) => { const s = sim.s, O = s.orbit; return s.colonists.length + s.moon.crew.length + (s.moon.ship?.crew.length ?? 0) + (s.jeep?.crew.length ?? 0) + (O.station?.crew.length ?? 0) + (O.rocket?.aboard?.length ?? 0) + O.pods.reduce((n, p) => n + (p.crew?.length ?? 0), 0) + s.pop.arrivals.length + s.pop.expecting.length; };
export const moonRoom = (sim: Sim) => (sim.s.moon.mods.includes('moonhab') ? 5 : MOON.seats) + cityBeds(sim);
/** Chegada de um bebê nascido na lua. */
export function bornOnMoon(sim: Sim, c: Colonist, a: Colonist, b: Colonist) {
  const M = sim.s.moon; c.moonborn = true; M.crew.push(c); M.men.push({ id: c.id, d: offsetBearing(HOME, hash01(c.id.length + M.men.length, 9) * 6.28, 4 / MOON.R), fwd: { x: 0, y: 1, z: 0 }, site: null, ph: 'idle', t: 0, bag: {} }); M.city.babies++;
  page(sim, 'moon', [c.id, a.id, b.id], `${c.name} nasceu na lua. Pesa um sexto do que pesaria em casa, e a família jura que já sorri em câmera lenta.`); tale(sim, [a.id, b.id, c.id], `${c.name} nasceu na lua e viu o planeta inteiro antes de ver o próprio pé.`, 'moon'); if (M.city.babies === 1) { sim.once('moonborn'); addRelic(sim, 'y_baby'); }
}
/** Uma vez por segundo, quando já se pisou na lua. */
export function updateCity(sim: Sim, dt: number, growUp: (c: Colonist, dt: number) => void) {
  const s = sim.s, M = s.moon, C = M.city; if (!M.landed) return; for (const c of [...M.crew]) if (c.grow < GROW) growUp(c, dt); if (!domes(sim)) return;
  const idle = M.men.filter((m) => m.ph === 'idle' && !m.act && M.crew.some((c) => c.id === m.id && grown(c))).length, g = domes(sim, 'lgarden'); if (g) { put(sim, 'food', (g * CITY.food * dt) / 60); M.air = clamp(M.air + 0.1 * dt * g, 0, 100); } if (domes(sim, 'lforge') && M.crew.length) { put(sim, 'alloy', (CITY.forge * dt) / 60); put(sim, 'crystal', (CITY.forge * 0.6 * dt) / 60); }
  if (domes(sim, 'llab') && idle) addResearch(sim, idle * CITY.research * dt);
  // Lua cheia na praça: uma festa pequena dos dois lados do céu.
  if (domes(sim, 'lplaza') && M.crew.length) { const n = Math.floor(sim.day / MOON.days); if (n > C.lit) { C.lit = n; rejoice(sim, [...M.crew, ...s.colonists], 0.6); sim.toast('good', 'Lua cheia: festa na Praça da Janela. Da vila deu para ver as luzes piscando.', undefined, 'moon'); } }
}
