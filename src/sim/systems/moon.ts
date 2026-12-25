import { listed } from '../../core/text';
import { angle, clamp, cross, frame, moveAlong, norm, tangentTo, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { MOON, MOON_BASE, MOON_SITE, MOON_SITES, MOON_TALES, moonDir, type MoonMod, type MoonSiteDef } from '../../data/moon';
import { CARGO } from '../../data/orbit';
import type { Bag, ResId } from '../../data/resources';
import type { Sim } from '../sim';
import type { Colonist, MoonMan, MoonS } from '../state';
import { sunAngle } from './heavens';
import { addRelic } from './museum';
import { drop, fitToFly } from './orbit';
import { CITY } from '../../data/mooncity';
import { blankCity, breathes, cityBeds, cityMan, grown, moonSeats } from './mooncity';
import { did } from './social';

const DAY = 480;
export const blankMoon = (): MoonS => ({ crew: [], men: [], mods: [], air: 0, hold: {}, left: Object.fromEntries(MOON_SITES.filter((q) => q.n).map((q) => [q.id, q.n!])), done: [], ship: null, city: blankCity(), td: 0, tg: 0, landed: false });

// ------------------------------------------------------------ céu
/** Fase de 0 a 1: 0 é nova, 0,5 é cheia. */
export const moonPhase = (sim: Sim, t = sim.s.time) => (((t + 40) / (MOON.days * DAY) + 0.22) % 1 + 1) % 1;
export const moonLit = (sim: Sim) => (1 - Math.cos(moonPhase(sim) * 6.28318)) / 2;
export const PHASES = ['Lua nova', 'Crescente', 'Quarto crescente', 'Quase cheia', 'Lua cheia', 'Minguando', 'Quarto minguante', 'Quase nova'];
export const phaseName = (p: number) => PHASES[Math.round(p * 8) % 8];
/** Direção da lua vista do centro do planeta. Nasce e se põe como o sol, mais tarde a cada dia. */
export function moonDirAt(sim: Sim, t = sim.s.time): V3 {
  const p = ((t + 40) % DAY) / DAY, a = sunAngle(p) - moonPhase(sim, t) * 6.28318, f = frame(sim.planet.base), u = Math.sin(a) * 0.95, e = Math.cos(a), n = 0.12 + MOON.inc * Math.sin(t / (DAY * 5.3));
  return norm({ x: f.up.x * u + f.east.x * e + f.north.x * n, y: f.up.y * u + f.east.y * e + f.north.y * n, z: f.up.z * u + f.east.z * e + f.north.z * n });
}
/** Eixos da lua no mundo: a mesma face olha sempre para o planeta. */
export function moonAxes(d: V3): { x: V3; y: V3; z: V3 } { const z = { x: -d.x, y: -d.y, z: -d.z }, x = norm(cross(Math.abs(z.y) > 0.97 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }, z)); return { x, y: cross(z, x), z }; }
export const moonToWorld = (d: V3, q: V3): V3 => { const a = moonAxes(d); return { x: a.x.x * q.x + a.y.x * q.y + a.z.x * q.z, y: a.x.y * q.x + a.y.y * q.y + a.z.y * q.z, z: a.x.z * q.x + a.y.z * q.y + a.z.z * q.z }; };

// ------------------------------------------------------------ consultas
export const siteDir = (q: MoonSiteDef) => moonDir(q.lat, q.lon);
export const HOME = moonDir(MOON_BASE.lat, MOON_BASE.lon);
export const hasMoonMod = (sim: Sim, m: MoonMod) => sim.s.moon.mods.includes(m);
export const moonBeds = (sim: Sim) => (hasMoonMod(sim, 'moonhab') ? 5 : MOON.seats) + cityBeds(sim);
export const moonFolk = (sim: Sim): Colonist[] => [...sim.s.moon.crew, ...(sim.s.moon.ship?.crew ?? [])];
export const moonName = (sim: Sim) => sim.s.sky.moon || 'Lua';
/** Ar gasto por segundo pela base. */
export const airUse = (sim: Sim) => { const M = sim.s.moon; return hasMoonMod(sim, 'moongreen') ? 0 : Math.max(0, M.crew.length - breathes(sim)) * MOON.air.use * (hasMoonMod(sim, 'moonhab') ? MOON.air.hab : 1); };
const count = (h: Bag) => Object.values(h).reduce((a, n) => a + (n ?? 0), 0);
const put = (h: Bag, r: ResId, n: number) => { h[r] = (h[r] ?? 0) + n; };
export function whyNoMoonTrip(sim: Sim, ids: string[]): string | null {
  const M = sim.s.moon, room = moonBeds(sim) - moonFolk(sim).length;
  if (!ids.length) return 'Escolha quem vai'; if (ids.length > moonSeats(sim)) return `A nave leva até ${moonSeats(sim)} pessoas`;
  if (ids.length > room) return room > 0 ? `Só cabe mais ${room} na base lunar` : 'A base lunar está lotada'; if (M.ship) return 'Já há uma nave a caminho';
  if (sim.adults.length - ids.length < MOON.stay) return `Pelo menos ${MOON.stay} pessoas adultas precisam ficar`;
  return ids.some((id) => { const c = sim.s.colonists.find((x) => x.id === id); return !c || !fitToFly(c); }) ? 'Alguém não está em condições de voar' : null;
}
/** Por que este lugar não pode receber alguém agora. */
export function whyNoSite(sim: Sim, id: string): string | null {
  const M = sim.s.moon, q = MOON_SITE[id]; if (!M.crew.length) return 'Ninguém na lua';
  if (q.kind === 'ore' && (M.left[id] ?? 0) <= 0) return 'Jazida esgotada'; if ((q.kind === 'old' || q.kind === 'mark' || q.kind === 'view') && M.done.includes(id)) return 'Já visitado';
  if (M.men.some((m) => m.site === id && m.ph !== 'back' && q.kind !== 'ore')) return 'Já tem gente a caminho'; if (q.kind === 'ice' && M.air > 88) return 'A reserva de ar está cheia'; return null;
}

// ------------------------------------------------------------ viagens e ordens
/** Fim da subida do foguete: a nave segue para a lua com gente ou com um módulo. */
export function departMoon(sim: Sim, crew: Colonist[], mod?: MoonMod | 'moonkit') { sim.s.moon.ship = { t: 0, crew, mod }; sim.bus.emit('moon', { what: 'ship' }); }
export function sendTo(sim: Sim, id: string, who?: string): string | null {
  const w = whyNoSite(sim, id); if (w) return w; const M = sim.s.moon, free = M.men.filter((m) => M.crew.some((c) => c.id === m.id && grown(c))).filter((m) => m.ph === 'idle' || (m.site && m.site !== id && MOON_SITE[m.site].kind === 'ore')), m = M.men.find((x) => x.id === who && M.crew.some((c) => c.id === x.id && grown(c))) ?? free.sort((a, b) => +(a.ph !== 'idle') - +(b.ph !== 'idle') || angle(a.d, siteDir(MOON_SITE[id])) - angle(b.d, siteDir(MOON_SITE[id])))[0];
  if (!m) return 'Todo mundo está ocupado'; m.site = id; m.ph = 'go'; m.t = 0; m.walk = false; m.act = undefined; return null;
}
/** Volta para casa: quem for leva o que estiver no depósito da base. */
export function moonHome(sim: Sim, ids: string[]): boolean {
  const M = sim.s.moon; let who = M.crew.filter((c) => ids.includes(c.id)); if (!who.length) return false;
  // Criança nenhuma fica sozinha na lua.
  if (!M.crew.some((c) => grown(c) && !who.includes(c))) { who = [...M.crew]; ids = who.map((c) => c.id); }
  for (const m of M.men.filter((x) => ids.includes(x.id))) for (const [r, n] of Object.entries(m.bag) as [ResId, number][]) put(M.hold, r, n);
  M.crew = M.crew.filter((c) => !who.includes(c)); M.men = M.men.filter((m) => !ids.includes(m.id)); const bag = M.hold; M.hold = {}; drop(sim, bag, who, 14); sim.bus.emit('moon', { what: 'home' }); return true;
}
/** Manda só a carga, com a catapulta. */
export function moonShot(sim: Sim): boolean { const M = sim.s.moon; if (!hasMoonMod(sim, 'moongun') || !count(M.hold)) return false; drop(sim, M.hold, undefined, 11); M.hold = {}; sim.bus.emit('moon', { what: 'shot' }); return true; }

function arrive(sim: Sim) {
  const s = sim.s, M = s.moon, S = M.ship!; M.ship = null;
  if (S.mod === 'moonkit') { M.city.kits += CITY.kits; sim.toast('good', `Kits de cúpula na ${moonName(sim)}: escolha onde erguer`, undefined, 'dome'); sim.once('kit'); sim.bus.emit('moon', { what: 'mod' }); if (!S.crew.length) return; }
  else if (S.mod) { M.mods.push(S.mod); s.stats.timeline.push({ t: Math.round(s.time), what: 'ampliou a base na lua' }); sim.toast('good', `${CARGO[S.mod].name} pousou na ${moonName(sim)}`, undefined, 'moon'); sim.once('moon:mod'); sim.bus.emit('moon', { what: 'mod' }); if (!S.crew.length) return; }
  S.crew.forEach((c, i) => { M.crew.push(c); did(sim, c, 'moon'); const d = moveAlong(HOME, tangentTo(HOME, moonDir(-20 + i * 60, 30 - i * 70)), (4 + i) / MOON.R); M.men.push({ id: c.id, d, fwd: tangentTo(d, HOME), site: null, ph: 'idle', t: 0, bag: {} }); });
  M.air = 100; M.low = false; sim.toast('good', `${listed(S.crew.map((c) => c.name))} na superfície da ${moonName(sim)}`, undefined, 'moon');
  if (!M.landed) { M.landed = true; s.stats.timeline.push({ t: Math.round(s.time), what: 'pisou na lua' }); addRelic(sim, 'y_moon'); sim.once('moon:first'); } sim.bus.emit('moon', { what: 'land' });
}
function finish(sim: Sim, m: MoonMan, q: MoonSiteDef) {
  const s = sim.s, M = s.moon, who = M.crew.find((c) => c.id === m.id)!, tale = MOON_TALES[sim.def.id];
  if (q.kind === 'ice') { M.air = Math.min(100, M.air + MOON.air.ice); put(m.bag, 'rawWater', 8); return; }
  M.done.push(q.id); const note = (title: string, text: string) => { s.logs.push({ poi: `moon_${q.id}`, place: moonName(sim), title, author: `Encontrado por ${who.name}`, text, t: Math.round(s.time) }); sim.toast('find', `${title}: anotado no diário`, undefined, 'moon'); sim.bus.emit('moon', { what: 'tale' }); };
  if (q.kind === 'old') { note(...tale.old); put(m.bag, 'alloy', 6); put(m.bag, 'solarcell', 3); sim.once('moon:old'); }
  else if (q.kind === 'mark') { note(...tale.mark); put(m.bag, 'selenite', 5); addRelic(sim, 'y_mark'); }
  else { note('Nascer do planeta', tale.view); s.feast.until = Math.max(s.feast.until, s.time + MOON.joy); s.stats.timeline.push({ t: Math.round(s.time), what: 'viu o planeta nascer da lua' }); sim.once('moon:view'); }
}
function hop(m: MoonMan, to: V3, reach: number, dt: number): boolean {
  const L = angle(m.d, to) * MOON.R; if (L <= reach) { if (L > 0.05) m.fwd = tangentTo(m.d, to); return true; }
  const t = tangentTo(m.d, to), k = Math.min(L - reach + 0.01, MOON.walk * dt); m.d = moveAlong(m.d, t, k / MOON.R); m.fwd = tangentTo(m.d, to); return false;
}
/** Passo da lua, dez vezes por segundo só quando há gente lá. */
export function updateMoon(sim: Sim, dt: number) {
  const s = sim.s, M = s.moon; if (M.ship && (M.ship.t += dt) >= MOON.trip) arrive(sim);
  if (!M.landed) return;
  if (hasMoonMod(sim, 'moondrill') && count(M.hold) < MOON.hold && (M.td += dt) >= MOON.drill) { M.td = 0; put(M.hold, 'selenite', 1); sim.count('gathered', 'selenite', 1); }
  if (hasMoonMod(sim, 'moongun') && count(M.hold) >= MOON.gun) moonShot(sim);
  if (!M.crew.length) return;
  for (const c of M.crew) { for (const k of Object.keys(c.needs) as (keyof Colonist['needs'])[]) c.needs[k] = Math.min(100, c.needs[k] + dt); c.health = Math.min(100, c.health + dt * 0.5); }
  M.air = clamp(M.air - airUse(sim) * dt, 0, 100); if (hasMoonMod(sim, 'moongreen')) M.air = Math.min(100, M.air + 0.2 * dt);
  if (M.air < MOON.air.warn && !M.low) { M.low = true; sim.toast('warn', `Pouco ar na base lunar (${Math.round(M.air)}%). Busque gelo no Poço da Noite ou traga a equipe.`, undefined, 'moon'); } if (M.air > 50) M.low = false;
  if (M.air <= MOON.air.back) { sim.toast('warn', 'O ar está acabando: a equipe da lua está voltando para casa', undefined, 'moon'); moonHome(sim, M.crew.map((c) => c.id)); return; }
  for (const m of M.men) {
    m.t += dt; if (m.ph === 'idle') { cityMan(sim, m, dt); continue; } const q = m.site ? MOON_SITE[m.site] : null;
    if (m.ph === 'go' && q) { if (hop(m, siteDir(q), q.kind === 'view' ? 0.6 : 2.4 + (hash01(m.id.charCodeAt(0) + m.id.length, 3) * 1.2), dt)) { m.ph = 'work'; m.t = 0; } }
    else if (m.ph === 'work' && q) {
      if (q.kind !== 'ore') { if (m.t >= MOON.look) { finish(sim, m, q); m.ph = 'back'; m.t = 0; } continue; }
      if (m.t < MOON.dig) continue; m.t = 0; if ((M.left[q.id] ?? 0) > 0) { M.left[q.id]--; put(m.bag, 'selenite', 1); sim.count('gathered', 'selenite', 1); sim.bus.emit('moon', { what: 'dig', id: m.id }); }
      if (count(m.bag) >= MOON.bag || !M.left[q.id]) { m.ph = 'back'; if (!M.left[q.id]) sim.toast('info', `${q.name}: jazida esgotada`, undefined, 'moon'); }
    } else if (m.ph === 'back') {
      if (!hop(m, HOME, 3.6, dt)) continue; for (const [r, n] of Object.entries(m.bag) as [ResId, number][]) put(M.hold, r, n); m.bag = {};
      // Quem minera volta sozinho para o mesmo veio, até ele acabar ou o depósito encher.
      if (q?.kind === 'ore' && (M.left[q.id] ?? 0) > 0 && count(M.hold) < MOON.hold) m.ph = 'go'; else { m.ph = 'idle'; m.site = null; } m.t = 0;
    }
  }
}
