import { angle, clamp, copy, offsetBearing, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { BEST, CARE, LIFE, NOTES, START_AGE, STORIES, WHY, type Why } from '../../data/life';
import type { BId } from '../../data/buildings';
import { BUILDINGS } from '../../data/buildings';
import { GROW } from '../../data/people';
import { DREAM, type LikeId } from '../../data/traits';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, Gone, LifeS, NeedKey, SkillKey, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { comfort } from './decor';
import { page } from './family';
import { danger } from './kids';
import { LANG } from '../../data/glyphs';
import { pendingInsc, reveal } from './lang';
import { onMoon } from './mooncity';
import { away } from './orbit';
import { isAdult, isElder, isKid, person, stage } from './population';
import { befriend, bondOf, friendsOf, pupilsOf, tale } from './social';

export const blankLife = (): LifeS => ({ mode: 2, gone: [], wood: null, wake: [], told: 0 });
const code = (id: string) => { let n = 11; for (const x of id) n = (n * 37 + x.charCodeAt(0)) >>> 0; return n; };
const top = (c: { apt: Colonist['apt']; xp?: Colonist['xp'] }): SkillKey => (Object.keys(c.apt) as SkillKey[]).sort((a, b) => c.apt[b] + (c.xp?.[b] ?? 0) / 900 - c.apt[a] - (c.xp?.[a] ?? 0) / 900)[0];

// ------------------------------------------------------------ quem vive e quem já viveu
export const gone = (sim: Sim, id: string | undefined): Gone | undefined => (id === undefined ? undefined : sim.s.life.gone.find((g) => g.id === id));
/** Uma pessoa, viva ou lembrada: serve para parentesco e para histórias. */
export const kin = (sim: Sim, id: string | undefined): Colonist | Gone | undefined => person(sim, id) ?? gone(sim, id);
export const isGone = (c: Colonist | Gone): c is Gone => (c as Gone).at !== undefined;
/** Idade ao chegar, para quem veio de fora; quem nasceu aqui faz 18 ao crescer. */
export const startAge = (c: Colonist) => (c.parents ? 18 : START_AGE[c.id] ?? 22 + Math.floor(hash01(code(c.id), 22) * 24));
export const childrenOf = (sim: Sim, id: string): (Colonist | Gone)[] => [...sim.s.colonists, ...away(sim), ...sim.s.life.gone].filter((c) => c.parents?.includes(id));
/** Parentesco de `b` em relação a `a`, para mostrar na ficha. */
export function relation(sim: Sim, a: Colonist | Gone, b: Colonist | Gone): string | null {
  if (a.partner === b.id || b.partner === a.id) return 'par'; const pa: string[] = a.parents ?? [], pb: string[] = b.parents ?? []; if (pa.includes(b.id)) return 'mãe ou pai'; if (pb.includes(a.id)) return 'filho ou filha';
  if (pa.length && pa.some((p) => pb.includes(p))) return 'irmão ou irmã'; const up = (l: string[]): string[] => l.flatMap((p): string[] => kin(sim, p)?.parents ?? []), ga = up(pa), gb = up(pb); if (ga.includes(b.id)) return 'avó ou avô'; if (gb.includes(a.id)) return 'neto ou neta';
  if (pa.some((p) => gb.includes(p) || up([p]).some((g) => pb.includes(g)))) return 'da família'; return null;
}

// ------------------------------------------------------------ o tempo de cada um
/** O que na vila alonga a vida desta pessoa. */
export function caresOf(sim: Sim, c: Colonist): (typeof CARE)[number][] {
  const on: Record<string, boolean> = { medlab: sim.active('medlab').length > 0, bath: sim.active('bath').length > 0, hive: sim.active('hive').length > 0, cozy: comfort(sim) > 0.5, loved: (friendsOf(sim, c, 1)[0]?.v ?? 0) >= 60, air: sim.helmetsOff }; return CARE.filter((q) => on[q.id]);
}
/** Até que idade esta pessoa deve chegar, com os cuidados que a vila tem hoje. */
export const spanOf = (sim: Sim, c: Colonist) => LIFE.span[0] + hash01(code(c.id), 5) * (LIFE.span[1] - LIFE.span[0]) + caresOf(sim, c).reduce((a, q) => a + q.years, 0);
export const lastYears = (sim: Sim, c: Colonist) => sim.s.life.mode > 0 && isElder(c) && (c.years ?? 0) > spanOf(sim, c) - LIFE.last;
/** Só há risco de perder alguém quando a vila já tem gente para socorrer; crianças e adolescentes nunca correm esse risco. */
export const mortal = (sim: Sim, c: Colonist) => sim.s.life.mode > 0 && isAdult(c) && sim.s.colonists.filter(isAdult).length >= LIFE.min;
export const grieving = (sim: Sim, c: Colonist) => (c.grief ?? 0) > sim.s.time;

/** Uma vez por segundo: idade, luto, últimas noites e histórias. */
export function updateLife(sim: Sim, dt: number) {
  const s = sim.s, L = s.life, yr = LIFE.year[L.mode];
  for (const c of [...s.colonists, ...away(sim)]) {
    if (c.grow < GROW) continue; const was = isElder(c); c.years = (c.years ?? startAge(c)) + (dt / yr) * (onMoon(sim, c) ? 0.5 : 1);
    if (!was && isElder(c)) { const at = s.colonists.includes(c) ? c.pos : undefined; sim.toast('info', `${c.name} chegou aos ${LIFE.elder} anos. Agora trabalha com calma e tem muita história para contar.`, at, 'cane'); s.stats.timeline.push({ t: Math.round(s.time), what: `viu ${c.name} chegar aos ${LIFE.elder} anos` }); sim.bus.emit('person', { id: c.id, how: 'grown' }); sim.once('elder'); }
    if (!c.last && lastYears(sim, c)) { c.last = Math.round(s.time); sim.toast('warn', `${c.name} sente o peso dos anos. É tempo de ficar por perto.`, s.colonists.includes(c) ? c.pos : undefined, 'cane'); sim.once('lastyears'); }
  }
  // Quem parte pela idade parte dormindo, à noite, em casa. Quem está fora ou em uma tarefa pedida espera a volta.
  if (sim.dayPhase > 0.74 && !s.family.on && !s.feast.on) for (const c of s.colonists) if (isElder(c) && c.years! >= spanOf(sim, c) && mortal(sim, c) && c.down <= 0 && c.aboard === undefined && !c.via && !c.queue.length && !c.task?.order && !['fly', 'dive', 'trip', 'enter', 'explore'].includes(c.task?.kind ?? '')) { pass(sim, c, 'age'); break; }
}

// ------------------------------------------------------------ partir
/** Um lugar calmo perto da vila, onde cada pessoa vira uma árvore. */
function woodSite(sim: Sim): V3 {
  const P = sim.planet, base = P.base, fill = 1; let best = offsetBearing(base, 1, 30 / R), bs = -1e9;
  for (let r = 24; r <= 70; r += 4) for (let j = 0; j < 24; j++) {
    const d = offsetBearing(base, (j / 24) * 6.283 + r, r / R), c = P.grid.cellAt(d); if (!sim.explored[c]) continue; let bad = 0; for (const q of P.grid.within(d, 7 / R)) if (P.obst[q] || P.depth(q, fill) > -0.3) bad++; if (bad) continue;
    if (s0(sim, d, 9)) continue; const v = -Math.abs(r - 34) * 0.05 - P.slopeIn(d, 6) * 1.4 + hash01(c, 4) * 0.4; if (v > bs) { bs = v; best = d; }
  } return best;
}
const s0 = (sim: Sim, d: V3, m: number) => sim.s.buildings.some((b) => angle(b.dir, d) * R < BUILDINGS[b.type].radius + m) || sim.planet.pois.some((p) => angle(p.dir, d) * R < 14) || sim.s.vaults.some((v) => angle(v.d, d) * R < 12);
/** Lugar da próxima árvore: em espiral, a partir do centro do bosque. */
function treeSpot(sim: Sim): V3 {
  const L = sim.s.life, P = sim.planet; L.wood ??= woodSite(sim);
  for (let k = L.gone.length ? 1 : 0; k < 400; k++) { const d = offsetBearing(L.wood, k * 2.4, (LIFE.tree * Math.sqrt(k)) / R), c = P.grid.cellAt(d); if (L.gone.some((g) => angle(g.dir, d) * R < LIFE.tree * 0.8) || s0(sim, d, 1.4) || P.depth(c, 1) > -0.15) continue; return d; } return L.wood;
}
/** Árvores do bosque não podem virar canteiro de obra. */
export const inWood = (sim: Sim, d: V3, r: number) => sim.s.life.gone.some((g) => angle(g.dir, d) * R < r + 1);

/** Alguém parte. A vila guarda a memória, planta a árvore e marca a despedida. */
export function pass(sim: Sim, c: Colonist, why: Why): Gone {
  const s = sim.s, L = s.life, t = Math.round(s.time), pal = friendsOf(sim, c, 1)[0]?.c, best = top(c), age = Math.floor(c.years ?? startAge(c)), h = (k: number) => hash01(code(c.id), k);
  const near = [...s.colonists, ...away(sim)].filter((o) => o !== c && (o.partner === c.id || o.parents?.includes(c.id) || c.parents?.includes(o.id) || bondOf(sim, c.id, o.id) >= 40)), dear = near[Math.floor(h(8) * near.length) % Math.max(1, near.length)] ?? pal, notes = NOTES.filter((n) => dear || !n.includes('{n}'));
  const g: Gone = { id: c.id, name: c.name, role: c.role, look: { ...c.look }, apt: { ...c.apt }, immune: { ...c.immune }, parents: c.parents, partner: c.partner, soul: c.soul && { ...c.soul, traits: [...c.soul.traits] }, born: c.parents ? Math.round(s.time - GROW - Math.max(0, age - 18) * LIFE.year[L.mode]) : 0, at: t, age, why, best, dir: treeSpot(sim), pal: pal?.id, taught: c.taught, note: notes[Math.floor(h(9) * notes.length) % notes.length].replaceAll('{n}', dear?.name ?? '') };
  L.gone.push(g); forget(sim, c);
  for (const o of near) { o.grief = s.time + LIFE.grief * 480 * (o.partner === undefined && g.partner === o.id ? 1.6 : 1); o.joy = 0; if (o.parents?.includes(c.id) || kin(sim, o.parents?.[0])?.parents?.includes(c.id) || kin(sim, o.parents?.[1])?.parents?.includes(c.id)) o.apt[best] = Math.round(Math.min(1.7, o.apt[best] + LIFE.heir) * 100) / 100; }
  s.stats.timeline.push({ t, what: `se despediu de ${c.name}, com ${age} anos` }); tale(sim, [c.id, ...near.slice(0, 6).map((o) => o.id)], `${c.name} ${WHY[why]}. ${BEST[best][0].toUpperCase()}${BEST[best].slice(1)}.`, 'leaf');
  page(sim, 'bye', [c.id], `${c.name}, ${age} anos. ${BEST[best][0].toUpperCase()}${BEST[best].slice(1)}. "${g.note}"`);
  sim.toast(why === 'age' ? 'info' : 'bad', `${c.name} ${WHY[why]}. Tinha ${age} anos.`, g.dir, 'leaf'); L.wake.push(c.id); sim.bus.emit('life', { what: 'gone', id: c.id, why }); sim.once(why === 'age' ? 'goneAge' : 'goneHurt'); return g;
}
/** Tira a pessoa de tudo o que esperava por ela. */
function forget(sim: Sim, c: Colonist) {
  const s = sim.s, id = c.id, all = [...s.colonists, ...away(sim)]; for (const [r, n] of Object.entries(c.inv) as [Parameters<Sim['addStock']>[0], number][]) sim.addStock(r, n);
  s.colonists = s.colonists.filter((x) => x !== c); for (const o of pupilsOf(sim, id)) o.mentor = undefined; for (const o of all) if (o.partner === id) { o.partner = undefined; o.wed = false; }
  for (const k of Object.keys(s.social.bonds)) if (k.split('|').includes(id)) delete s.social.bonds[k];
  for (const b of s.balloons) b.crew = b.crew.filter((x) => x !== id); if (s.sub) s.sub.crew = s.sub.crew.filter((x) => x !== id); if (s.jeep) s.jeep.want = s.jeep.want.filter((x) => x !== id);
  s.wear.orders = s.wear.orders.filter((o) => o.id !== id); s.rescue.team = s.rescue.team.filter((x) => x !== id); if (s.council.open?.by === id) s.council.open = null; if (s.council.open) delete s.council.open.votes[id]; if (s.family.plan && [s.family.plan.a, s.family.plan.b].includes(id)) s.family.plan = null;
  for (const l of s.legends) if (l.who === id) l.who = undefined; s.rescue.calls = s.rescue.calls.filter((q) => q.who !== id);
}

// ------------------------------------------------------------ ferimento grave
/** O que fez a pessoa cair, pelo que ela está sentindo agora. */
export function causeOf(sim: Sim, c: Colonist): Why {
  if (c.blow && sim.s.time - c.blow.t < 25) return c.blow.k; const n = c.needs; if (n.food <= 0 || n.water <= 0) return 'hunger'; if (n.temp <= 0) return sim.ambientAt(c.pos) < 10 ? 'cold' : 'heat';
  if (sim.eventPower('leak') > 0) return 'toxic'; if (sim.eventPower('flare') > 0 || sim.s.env.rad > 55) return 'rad'; return c.sick ? 'ill' : 'hurt';
}
/** Marca de onde veio o golpe, para o socorro e o registro. */
export const blow = (sim: Sim, c: Colonist, k: Why, n: number) => { c.health = Math.max(0, c.health - n); c.blow = { k, t: Math.round(sim.s.time) }; };
/** A saúde acabou. Se a vila já é grande, é um chamado de socorro com hora para acabar; senão, a cápsula resolve. */
export function collapse(sim: Sim, c: Colonist): boolean {
  if (!mortal(sim, c) || c.aboard !== undefined) return false; const why = causeOf(sim, c); c.crit = { t: 0, dur: LIFE.bleed * (sim.active('medlab').length ? 1.25 : 1) * (sim.active('rescuePost').length ? 1.2 : 1), why }; c.down = 1; return true;
}
/** Enquanto espera: o tempo só para nas mãos de quem treinou. Devolve verdadeiro enquanto dura. */
export function critStep(sim: Sim, c: Colonist, dt: number): boolean {
  const q = c.crit; if (!q) return false; c.down = 1; c.anim = 'down'; c.task = null; if (!q.held) q.t += dt; else { q.t += dt * q.held; const o = sim.s.colonists.find((x) => x.id === q.by); if (!o || o.task?.kind !== 'aid') { q.held = undefined; q.by = undefined; } }
  if (q.t >= q.dur) { c.crit = undefined; if (!mortal(sim, c)) { c.down = 28; return false; } pass(sim, c, q.why); } return true;
}
/** Chegou ao leito: está fora de perigo, mas a recuperação é longa. */
export function saved(sim: Sim, c: Colonist, at: V3, by: Colonist) {
  const why = c.crit?.why; c.crit = undefined; c.down = 0; c.pos = copy(at); c.health = 42; for (const k of Object.keys(c.needs) as NeedKey[]) c.needs[k] = Math.max(c.needs[k], 45); c.anim = 'idle'; c.hurt = { id: why === 'fire' ? 'smoke' : 'wound', t: 0, dur: why === 'fire' ? 420 : 560 }; befriend(sim, c, by, 14);
  tale(sim, [c.id, by.id], `${by.name} carregou ${c.name} até em casa. Ninguém contou quem estava com mais medo.`, 'band'); sim.s.rescue.saved++; sim.toast('good', `${c.name} está fora de perigo, graças a ${by.name}`, at, 'heart'); sim.once('rescued');
}

// ------------------------------------------------------------ histórias à noite
/** Quem já viveu bastante reúne as crianças por perto e conta alguma coisa. */
export function storyTask(sim: Sim, c: Colonist): Task | null {
  if (!isElder(c) || c.sick || c.hurt || danger(sim) || sim.dayPhase < 0.56 || sim.dayPhase > 0.8 || c.tell === sim.day) return null; const P = sim.planet, fill = sim.s.env.hydro / 100;
  const kids = sim.s.colonists.filter((o) => ['child', 'teen'].includes(stage(o)) && o.down <= 0 && !o.sick && !o.queue.length && !o.task?.order && ['play', 'stroll', 'pickup', undefined].includes(o.task?.kind) && Object.values(o.inv).every((n) => !n) && angle(o.pos, c.pos) * R < LIFE.hear).sort((a, b) => +!!relation(sim, c, b) - +!!relation(sim, c, a)).slice(0, 6); if (!kids.length) return null;
  const ok = (d: V3) => { const q = P.grid.cellAt(d); return P.passable(q, fill) && P.depth(q, fill) < 0.05; }; let at: V3 | null = null; for (let k = 0; k < 14 && !at; k++) { const d = offsetBearing(c.pos, k * 2.4, (0.5 + k * 0.4) / R); if (ok(d) && ok(offsetBearing(d, 0, 2 / R)) && ok(offsetBearing(d, 1, 2 / R))) at = d; } if (!at) return null;
  c.tell = sim.day; const n = Math.floor(sim.s.time / 60) + code(c.id); kids.forEach((o, i) => { sim.drop(o); o.task = { kind: 'listen', who: c.id, dir: offsetBearing(at!, (i - (kids.length - 1) / 2) * 0.62 + 0.4, 2.1 / R), phase: 0, t: 0 }; }); return { kind: 'story', dir: at, node: n % 997, phase: 0, t: 0 };
}
export function storyStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const L = sim.s.colonists.filter((o) => o.task?.kind === 'listen' && o.task.who === c.id); t.t += dt; if (!t.phase) { const w = walk(sim, c, t.dir!, 0.4, dt); if (w === 'blocked' || t.t > 30) return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  if (!L.length) return t.t > 3 ? 'done' : 'run'; face(c, L[0].pos); if (t.phase === 1) { c.anim = 'sit'; if (L.every((o) => o.task!.phase === 1) || t.t > 24) { t.phase = 2; t.t = 0; } return 'run'; }
  c.anim = t.t % 9 < 6.5 ? 'tell' : 'sit'; if (t.t < LIFE.story) return 'run'; told(sim, c, L, t.node!); for (const o of L) o.task = null; return 'done';
}
export function listenStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const o = sim.s.colonists.find((x) => x.id === t.who); if (!o || o.task?.kind !== 'story') return 'done'; t.t += dt; if (!t.phase) { const w = walk(sim, c, t.dir!, 0.5, dt); if (w === 'blocked' || t.t > 34) return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, o.pos); c.anim = hash01(code(c.id), Math.floor(t.t / 7)) < 0.12 ? 'clap' : 'sit'; return 'run';
}
function told(sim: Sim, c: Colonist, L: Colonist[], n: number) {
  const best = top(c), L0 = sim.s.life, own = sim.s.stats.timeline.filter((x) => sim.s.time - x.t > 2400), k = L[Math.floor(hash01(n, 3) * L.length) % L.length], q = STORIES[n % STORIES.length], ev = own.length && hash01(n, 5) < 0.45 ? own[Math.floor(hash01(n, 6) * own.length) % own.length] : null; L0.told++;
  for (const o of L) { if ((o.wise ?? 0) < LIFE.learnMax) { o.wise = Math.round(((o.wise ?? 0) + LIFE.learn) * 1000) / 1000; o.apt[best] = Math.round(Math.min(1.7, o.apt[best] + LIFE.learn) * 1000) / 1000; } o.needs.rest = Math.min(100, o.needs.rest + 14); befriend(sim, c, o, 3.2); } c.needs.rest = Math.min(100, c.needs.rest + 14);
  tale(sim, [c.id, ...L.map((o) => o.id)], ev ? `${c.name} contou do dia em que a vila ${ev.what}. ${k.name} pediu para ouvir de novo.` : q.text.replaceAll('{a}', c.name).replaceAll('{k}', k.name), 'moon'); if (L0.told === 1) sim.toast('good', `${c.name} reuniu as crianças para contar uma história`, c.pos, 'moon'); sim.once('story'); if (L0.told % LANG.tale === 0 && pendingInsc(sim).length) reveal(sim, `Uma cantiga antiga de ${c.name}`); sim.bus.emit('life', { what: 'story', id: c.id });
}

// ------------------------------------------------------------ despedida
/** Pela manhã, quem ficou se reúne em volta da árvore nova. */
export function wakeReady(sim: Sim): Gone | null { const L = sim.s.life; while (L.wake.length && !gone(sim, L.wake[0])) L.wake.shift(); if (!L.wake.length || sim.s.feast.on || danger(sim) || sim.dayPhase < 0.04 || sim.dayPhase > 0.5) return null; return gone(sim, L.wake[0])!; }
export function farewell(sim: Sim, who: Colonist[], g: Gone) { for (const c of who) { if (grieving(sim, c)) c.grief = sim.s.time + (c.grief! - sim.s.time) * 0.5; c.needs.rest = Math.min(100, c.needs.rest + 10); } g.bye = Math.round(sim.s.time); sim.toast('info', `A vila se despediu de ${g.name}. A árvore vai crescer com as outras.`, g.dir, 'leaf'); sim.bus.emit('life', { what: 'bye', id: g.id }); }
/** Quanto a árvore de alguém já cresceu, de 0 a 1. */
export const treeAge = (sim: Sim, g: Gone) => clamp(0.18 + (sim.s.time - g.at) / (LIFE.grow * 480));
export const topSkill = top; export const dreamOf = (g: Gone) => (g.soul ? DREAM[g.soul.dream] : null);
