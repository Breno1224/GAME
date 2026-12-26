import { floorBeds } from './floors';
import { clamp, copy, offsetBearing, tangentTo } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { CHILD, EYES, GROW, HAIRS, HAIR_STYLES, INHERIT, NAMES, PEOPLE, POP_MAX, RECRUITS, RECRUIT_COST, ROLE_BY_SKILL, STAGE, TRAVEL, TRIMS, stageOf, type Stage } from '../../data/people';
import { DISEASES } from '../../data/diseases';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { away } from './orbit';
import { bornOnMoon, cityBeds, onMoon, whyNoLunarChild } from './mooncity';
import { page } from './family';
import { ensureSoul } from './social';
import { FAMILY } from '../../data/family';
import { LIFE } from '../../data/life';
import { gone, kin } from './life';
import type { Building, Colonist, JobCat, SkillKey } from '../state';

export const stage = (c: Colonist): Stage => (c.grow >= GROW && (c.years ?? 0) >= LIFE.elder ? 'elder' : stageOf(c.grow));
export const isElder = (c: Colonist) => stage(c) === 'elder';
export const isAdult = (c: Colonist) => c.grow >= GROW;
export const isKid = (c: Colonist) => STAGE[stage(c)].work <= 0;
export const eats = (c: Colonist) => STAGE[stage(c)].eat;
export const person = (sim: Sim, id: string | undefined) => (id === undefined ? undefined : sim.s.colonists.find((c) => c.id === id) ?? away(sim).find((c) => c.id === id));

/** Pessoas na colônia, contando quem está a caminho: pousando ou por nascer. */
export const headcount = (sim: Sim) => sim.s.colonists.length + away(sim).length + sim.s.pop.arrivals.length + sim.s.pop.expecting.length;
/** Camas de uma construção, com o nível e os andares. */
export const bedsOf = (b: Building) => (b.state === 'active' ? Math.floor((BUILDINGS[b.type].beds ?? 0) * (1 + (b.level - 1) * 0.5)) + floorBeds(b) : 0);
export function beds(sim: Sim): number { let n = 0; for (const b of sim.s.buildings) n += bedsOf(b); return n + cityBeds(sim); }
function noRoom(sim: Sim): string | null {
  if (headcount(sim) >= POP_MAX) return `Limite de ${POP_MAX} pessoas`;
  if (headcount(sim) >= beds(sim)) return 'Faltam camas: construa ou melhore moradias';
  return null;
}
/** Um ponto livre em volta de uma construção, voltado para fora. */
export function doorstep(sim: Sim, dir: { x: number; y: number; z: number }, r: number) {
  const P = sim.planet, a0 = sim.rng.range(0, 6.283);
  for (let k = 0; k < 40; k++) { const d = offsetBearing(dir, a0 + k * 2.4, (r + k * 0.28) / R); if (P.passable(P.grid.cellAt(d), sim.s.env.hydro / 100)) return d; }
  return copy(dir);
}

// ------------------------------------------------------------ reforços
export const canCall = (sim: Sim, id: string) => (RECRUITS as readonly string[]).includes(id) && !person(sim, id) && !gone(sim, id) && !sim.s.pop.arrivals.some((a) => a.id === id);
export function whyNoRecruit(sim: Sim, id: string): string | null {
  if (!canCall(sim, id)) return gone(sim, id) ? 'Descansa no Bosque da memória' : 'Já está na colônia';
  return noRoom(sim) ?? (sim.has(RECRUIT_COST) ? null : 'Separe 10 de água e 10 de alimento para a chegada');
}
export function recruit(sim: Sim, id: string): boolean {
  if (whyNoRecruit(sim, id)) return false;
  sim.pay(RECRUIT_COST); sim.s.pop.arrivals.push({ id, eta: TRAVEL, dir: null });
  sim.toast('good', `${PEOPLE[id].name} está a caminho. Pouso em ${TRAVEL} segundos.`);
  return true;
}

// ------------------------------------------------------------ famílias
const close = (sim: Sim, a: Colonist, b: Colonist): boolean => {
  const up = (c: { parents?: [string, string] } | undefined, n: number): string[] => (c?.parents && n ? [...c.parents, ...c.parents.flatMap((p) => up(kin(sim, p), n - 1))] : []);
  const pa = up(a, 2), pb = up(b, 2);
  return pa.includes(b.id) || pb.includes(a.id) || !!(a.parents && b.parents && a.parents.some((p) => b.parents!.includes(p)));
};
/** Por que estas duas pessoas não podem formar família agora. */
export function whyNoPair(sim: Sim, a: Colonist, b: Colonist): string | null {
  if (a === b) return 'Escolha duas pessoas';
  if (!isAdult(a) || !isAdult(b)) return 'Só pessoas adultas formam família';
  if (a.crit || b.crit) return 'Alguém precisa de socorro agora';
  if (a.partner === b.id) return 'Já são uma família';
  if (a.partner || b.partner) return `${(a.partner ? a : b).name} já tem família`;
  if (close(sim, a, b)) return 'São parentes';
  return null;
}
export function pair(sim: Sim, a: Colonist, b: Colonist): boolean {
  if (whyNoPair(sim, a, b)) return false;
  a.partner = b.id; b.partner = a.id;
  sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `celebrou a nova família de ${a.name} e ${b.name}` });
  sim.toast('good', `${a.name} e ${b.name} agora formam uma família`, a.pos, 'heart');
  return true;
}
export function split(sim: Sim, a: Colonist) { const b = person(sim, a.partner); a.partner = undefined; if (b) b.partner = undefined; }
export const expecting = (sim: Sim, c: Colonist) => sim.s.pop.expecting.find((e) => e.a === c.id || e.b === c.id);
export function whyNoChild(sim: Sim, a: Colonist): string | null {
  const b = person(sim, a.partner); if (!b) return 'Forme uma família primeiro';
  if (expecting(sim, a)) return 'Um bebê já está a caminho';
  const wait = Math.max(a.restUntil ?? 0, b.restUntil ?? 0) - sim.s.time;
  if (wait > 0) return `Cuidando do bebê: ${Math.ceil(wait / 60)} min`;
  const lunar = onMoon(sim, a) && onMoon(sim, b);
  if (!lunar && away(sim).some((c) => c === a || c === b)) return 'Espere a volta de quem está fora';
  if (isElder(a) && isElder(b)) return 'O tempo de ter filhos já passou. O de ser avô e avó, não';
  if (a.sick || b.sick) return 'Espere a recuperação de quem está doente';
  return (lunar ? whyNoLunarChild(sim, a, b) : noRoom(sim)) ?? (sim.has(CHILD.cost) ? null : 'Faltam alimento, água ou fibras para o enxoval');
}
/** O casal decide ter um filho: separa o enxoval e a espera começa. */
export function haveChild(sim: Sim, a: Colonist): boolean {
  if (whyNoChild(sim, a)) return false;
  sim.pay(CHILD.cost); sim.s.pop.expecting.push({ a: a.id, b: a.partner!, t: 0 });
  sim.toast('good', `${a.name} e ${person(sim, a.partner)!.name} esperam um bebê`, a.pos, 'heart');
  return true;
}
/** Chance de um filho deste casal nascer imune a cada doença. */
export const bornChance = (a: Pick<Colonist, 'immune'>, b: Pick<Colonist, 'immune'>, id: string) => INHERIT[(a.immune[id] ? 1 : 0) + (b.immune[id] ? 1 : 0)];

const mixHex = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
type Parent = Pick<Colonist, 'id' | 'name' | 'look' | 'apt' | 'immune'> & { restUntil?: number };
function birth(sim: Sim, a: Parent, b: Parent) {
  const s = sim.s, g = sim.rng, used = new Set([...s.colonists.map((c) => c.name), ...away(sim).map((c) => c.name), ...Object.values(PEOPLE).map((p) => p.name)]), free = NAMES.filter((n) => !used.has(n));
  s.pop.born++;
  const name = free.length ? g.pick(free) : `${g.pick(NAMES)} ${s.pop.born}`;
  const home = s.buildings.filter((x) => x.state === 'active' && BUILDINGS[x.type].beds && x.type !== 'capsule')[0] ?? s.buildings.find((x) => x.type === 'capsule')!;
  const pos = doorstep(sim, home.dir, BUILDINGS[home.type].radius + 1.2), ks = Object.keys(a.apt) as SkillKey[];
  const apt = Object.fromEntries(ks.map((k) => [k, Math.round(clamp((a.apt[k] + b.apt[k]) / 2 + g.range(-0.12, 0.16), 0.75, 1.6) * 100) / 100])) as Record<SkillKey, number>;
  const immune: Colonist['immune'] = {};
  for (const d of DISEASES) if (g.chance(bornChance(a, b, d.id))) immune[d.id] = 'born';
  const c: Colonist = {
    ...sim.blank('p' + s.nextId++, name, pos),
    look: { skin: mixHex(a.look.skin, b.look.skin, g.range(0.25, 0.75)), hair: g.chance(0.75) ? (g.chance(0.5) ? a : b).look.hair : g.pick(HAIRS), style: g.pick(HAIR_STYLES), trim: g.pick(TRIMS), eyes: g.chance(0.8) ? (g.chance(0.5) ? a : b).look.eyes : g.pick(EYES) },
    apt, grow: 0, parents: [a.id, b.id], immune, bday: sim.day % FAMILY.every,
  };
  const A = person(sim, a.id), B = person(sim, b.id), lunar = onMoon(sim, A) && onMoon(sim, B); ensureSoul(sim, c);
  if (lunar) bornOnMoon(sim, c, A!, B!); else { s.colonists.push(c); page(sim, 'born', [c.id, a.id, b.id], `${name} chegou à família de ${a.name} e ${b.name}.`); }
  for (const x of [A, B]) if (x) x.restUntil = s.time + CHILD.rest;
  s.stats.timeline.push({ t: Math.round(s.time), what: `recebeu ${name}, da família de ${a.name} e ${b.name}` });
  const im = DISEASES.filter((d) => immune[d.id]);
  sim.toast('good', `Nasceu ${name}${lunar ? ' na lua' : ''}! Família de ${a.name} e ${b.name}.${im.length ? ` Já nasceu com imunidade: ${im.map((d) => d.name).join(', ')}.` : ''}`, lunar ? undefined : pos, 'heart');
  sim.bus.emit('person', { id: c.id, how: 'born' }); sim.once('birth');
  if (im.length) sim.once('bornImmune');
}
/** Ao crescer, a pessoa assume o que faz de melhor. */
export function settleRole(c: Colonist) {
  const ks = (Object.keys(c.apt) as SkillKey[]).sort((x, y) => c.apt[y] - c.apt[x]), top = ks[0], cat: Record<SkillKey, JobCat> = { build: 'build', craft: 'craft', gather: 'gather', research: 'research', farm: 'farm' };
  c.role = ROLE_BY_SKILL[top];
  for (const k of Object.keys(c.prio) as JobCat[]) c.prio[k] = 2;
  c.prio[cat[top]] = 3; c.prio[cat[ks[4]]] = 1; if (top === 'research' || top === 'farm') c.prio.health = 3;
}

/** Um passo por segundo: pousos, nascimentos, crescimento e, se o jogador quiser, famílias por conta própria. */
export function updatePopulation(sim: Sim, dt: number) {
  const s = sim.s, P = s.pop;
  for (const a of [...P.arrivals]) {
    a.eta -= dt;
    if (a.eta <= 6 && !a.dir) { a.dir = doorstep(sim, sim.planet.base, 7.5); sim.bus.emit('landing', { id: a.id, dir: a.dir, secs: a.eta }); }
    if (a.eta > 0) continue;
    P.arrivals = P.arrivals.filter((x) => x !== a);
    const c = sim.fromDef(PEOPLE[a.id], a.dir!); ensureSoul(sim, c); s.colonists.push(c);
    s.stats.timeline.push({ t: Math.round(s.time), what: `recebeu ${c.name}` });
    sim.toast('good', `${c.name} pousou e já faz parte da equipe`, c.pos, 'users');
    sim.bus.emit('person', { id: c.id, how: 'arrived' }); sim.once('arrive:' + c.id);
  }
  for (const e of [...P.expecting]) {
    e.t += dt; if (e.t < CHILD.wait) continue;
    P.expecting = P.expecting.filter((x) => x !== e);
    const a = kin(sim, e.a), b = kin(sim, e.b); if (a && b && (person(sim, e.a) || person(sim, e.b))) birth(sim, a, b);
  }
  for (const c of s.colonists) growUp(sim, c, dt);
  if (P.auto) autoFamilies(sim);
}
/** O tempo passa para quem ainda cresce, na vila ou na lua. */
export function growUp(sim: Sim, c: Colonist, dt: number) {
  if (c.grow >= GROW) return; const s = sim.s, at = onMoon(sim, c) ? undefined : c.pos;
  const was = stage(c); c.grow = Math.min(GROW, c.grow + dt); const now = stage(c); if (now === was) return;
  if (now === 'adult') c.years = 18;
  if (now === 'child' || now === 'teen') { c.role = STAGE[now].name; sim.toast('info', `${c.name} cresceu: agora é ${now === 'child' ? 'criança' : 'adolescente'}`, at); if (now === 'teen') { sim.drop(c); sim.once('teen'); } }
  else { settleRole(c); sim.toast('good', `${c.name} chegou à vida adulta e assume qualquer trabalho. Vocação: ${c.role.toLowerCase()}.`, at, 'users'); s.stats.timeline.push({ t: Math.round(s.time), what: `viu ${c.name} chegar à vida adulta` }); sim.once('grown'); }
  sim.bus.emit('person', { id: c.id, how: 'grown' });
}
/** Com folga de comida, água e camas, os casais decidem sozinhos. */
function autoFamilies(sim: Sim) {
  const s = sim.s, adults = s.colonists.filter(isAdult), n = headcount(sim);
  if (s.stock.food < 20 + n * 1.5 || s.stock.water < 20 + n * 1.5) return;
  for (const a of adults) if (a.partner && a.id < a.partner && !isElder(a) && haveChild(sim, a)) return;
  const free = adults.filter((c) => !c.partner && c.parents && !isElder(c)); // quem chegou de fora escolhe pelo jogador
  for (const a of free) { const b = free.find((x) => !whyNoPair(sim, a, x)); if (b) { pair(sim, a, b); return; } }
}
export const orient = (sim: Sim, c: Colonist) => { c.fwd = tangentTo(c.pos, sim.planet.base); };
