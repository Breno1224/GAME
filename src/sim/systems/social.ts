import { bookK } from './library';
import { angle, clamp, offsetBearing, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { BOND_TALES, BONDS, DREAM, DREAMS, LESSONS, LIKE, LIKES, MASTER_NAME, MENTOR, SOCIAL, SOULS, TRAIT, TRAITS, type DreamId, type LikeId, type TraitDef, type TraitId } from '../../data/traits';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { SKILL_NAMES, type Colonist, type SkillKey, type SocialS, type Soul, type Task } from '../state';
import { face, walk, type Res } from './colonists';
import { comfort } from './decor';
import { danger } from './kids';
import { isAdult, isElder, isKid, person, stage } from './population';
import { away } from './orbit';
import { page } from './family';
import { addRelic } from './museum';
import { isRobot } from './robots';
import { leadFriend } from './mayor';
import { madAt } from './peace';

export const blankSocial = (): SocialS => ({ bonds: {}, tales: [], auto: true });
const num = (id: string) => { let n = 7; for (const x of id) n = (n * 31 + x.charCodeAt(0)) >>> 0; return n; };

// ------------------------------------------------------------ jeito de ser
/** Personalidade tirada do próprio nome interno: não mexe no sorteio da partida e vale para salvamentos antigos. */
export function makeSoul(sim: Sim, id: string, parents?: Colonist[]): Soul {
  if (SOULS[id]) return { ...SOULS[id], traits: [...SOULS[id].traits] };
  const n = num(id) + sim.def.gen.seed, h = (k: number) => hash01(n, k), pick = <T>(l: readonly T[], k: number) => l[Math.floor(h(k) * l.length) % l.length];
  // Metade das vezes, um jeito vem de casa.
  const kin = parents?.flatMap((p) => p.soul?.traits ?? []) ?? [], a: TraitId = kin.length && h(1) < 0.55 ? pick(kin, 2) : pick(TRAITS, 3).id, b = pick(TRAITS.filter((t) => t.id !== a && !(a === 'cheer' && t.id === 'shy') && !(a === 'shy' && t.id === 'cheer') && !(a === 'owl' && t.id === 'early') && !(a === 'early' && t.id === 'owl')), 4).id;
  const like: LikeId = kin.length && h(5) < 0.4 ? parents![Math.floor(h(6) * parents!.length) % parents!.length].soul?.like ?? pick(LIKES, 7).id : pick(LIKES, 7).id, not = pick(LIKES.filter((l) => l.id !== like), 8).id;
  return { traits: [a, b], like, not, dream: pick(DREAMS, 9).id };
}
/** Completa a ficha de quem ainda não tinha personalidade. */
export function ensureSoul(sim: Sim, c: Colonist) { if (!c.soul && !isRobot(c)) c.soul = makeSoul(sim, c.id, (c.parents ?? []).map((p) => person(sim, p)).filter((x): x is Colonist => !!x)); }
export const traitsOf = (c: Colonist): TraitDef[] => (c.soul && !isKid(c) ? c.soul.traits.map((t) => TRAIT[t]) : []);
const prod = (c: Colonist, f: (t: TraitDef) => number | undefined) => { let m = 1; if (c.soul && !isKid(c)) for (const t of c.soul.traits) m *= f(TRAIT[t]) ?? 1; return m; };
/** Multiplicador das marcas em uma habilidade, com a hora do dia. */
export function traitSkill(sim: Sim, c: Colonist, k: SkillKey): number { if (!c.soul) return 1; const p = sim.dayPhase; return prod(c, (t) => (t.skill?.[k] ?? 1) * (t.night && p > 0.64 ? t.night : 1) * (t.day && p < 0.26 ? t.day : 1)) * (c.soul.done ? SOCIAL.dream : 1); }
export const traitWalk = (c: Colonist) => prod(c, (t) => t.walk);
export const traitCarry = (c: Colonist) => prod(c, (t) => t.carry);
export const traitTire = (c: Colonist) => prod(c, (t) => t.tire);
export const traitHurt = (c: Colonist) => prod(c, (t) => t.hurt);
/** Alguém cuidadoso na colônia faz todo mundo sarar mais rápido. */
const nursing = (sim: Sim) => Math.max(1, ...sim.s.colonists.map((c) => prod(c, (t) => t.nurse)));

// ------------------------------------------------------------ amizades
const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Ponto de partida: família e fundadores não começam do zero. */
function start(sim: Sim, a: string, b: string): number {
  const p = person(sim, a), q = person(sim, b); if (!p || !q) return 0; if (p.partner === b) return 62; if (p.parents?.includes(b) || q.parents?.includes(a)) return 52; if (p.parents && q.parents?.some((x) => p.parents!.includes(x))) return 38;
  return SOULS[a] && SOULS[b] ? (a === 'alex' && b === 'maya') || (a === 'maya' && b === 'alex') ? 34 : 8 : 0;
}
export const bondOf = (sim: Sim, a: string, b: string): number => sim.s.social.bonds[key(a, b)] ?? start(sim, a, b);
export const bondLevel = (v: number) => { let n = 0; BONDS.forEach((b, i) => { if (v >= b.at) n = i; }); return n; };
/** As pessoas mais próximas, da maior amizade para a menor. */
export const friendsOf = (sim: Sim, c: Colonist, n = 5) => [...sim.s.colonists, ...away(sim)].filter((o) => o !== c).map((o) => ({ c: o, v: bondOf(sim, c.id, o.id) })).filter((x) => x.v >= 3).sort((a, b) => b.v - a.v).slice(0, n);
export function tale(sim: Sim, who: string[], text: string, icon: string) { const l = sim.s.social.tales; l.push({ t: Math.round(sim.s.time), who, text, icon }); if (l.length > SOCIAL.tales) l.splice(0, l.length - SOCIAL.tales); }
export const talesOf = (sim: Sim, id: string) => sim.s.social.tales.filter((t) => t.who.includes(id)).reverse();
export function befriend(sim: Sim, a: Colonist, b: Colonist, n: number) {
  if (a === b || isRobot(a) || isRobot(b)) return; const B = sim.s.social.bonds, k = key(a.id, b.id), was = B[k] ?? start(sim, a.id, b.id), m = n > 0 ? prod(a, (t) => t.chat) * prod(b, (t) => t.chat) * leadFriend(sim) : 1, v = clamp(was + n * m, 0, 100); B[k] = Math.round(v * 1000) / 1000;
  const l0 = bondLevel(was), l1 = bondLevel(v); if (l1 <= l0 || stage(a) === 'baby' || stage(b) === 'baby') return;
  const T = BOND_TALES[l1], [x, y] = hash01(num(a.id), num(b.id)) < 0.5 ? [a, b] : [b, a], txt = T[Math.floor(hash01(num(k), l1) * T.length) % T.length].replaceAll('{a}', x.name).replaceAll('{b}', y.name);
  tale(sim, [a.id, b.id], txt, BONDS[l1].icon); if (l1 >= 2) sim.toast('good', l1 === 3 ? `${a.name} e ${b.name} agora são inseparáveis` : `${a.name} e ${b.name} agora são amigos`, a.pos, BONDS[l1].icon);
  if (l1 === 2) sim.once('friends'); if (l1 === 3) { did(sim, a, 'friend'); did(sim, b, 'friend'); } sim.bus.emit('social', { what: 'bond', who: [a.id, b.id] });
}

// ------------------------------------------------------------ sonhos
export const dreamNeed = (c: Colonist) => (c.soul ? DREAM[c.soul.dream].need ?? 1 : 1);
export function dreamPart(sim: Sim, c: Colonist): number {
  const s = c.soul; if (!s) return 0; if (s.done) return 1; const D = sim.s;
  switch (s.dream) { case 'field': return clamp(D.wild.flower / 0.5); case 'cozy': return clamp(comfort(sim) / 0.6); case 'museum': return clamp(D.relics.length / 12); case 'friend': return clamp((friendsOf(sim, c, 1)[0]?.v ?? 0) / 80); case 'space': return c.flights ? 1 : 0; default: return clamp((c.did?.[s.dream] ?? 0) / dreamNeed(c)); }
}
/** Anota um feito na vida da pessoa. Se era o sonho dela, ele se realiza. */
export function did(sim: Sim, c: Colonist | undefined, what: DreamId, n = 1) { if (!c || isRobot(c)) return; (c.did ??= {})[what] = (c.did[what] ?? 0) + n; if (c.soul?.dream === what) checkDream(sim, c); }
function checkDream(sim: Sim, c: Colonist) {
  const s = c.soul; if (!s || s.done || isKid(c) || dreamPart(sim, c) < 1) return; s.done = Math.round(sim.s.time); const d = DREAM[s.dream];
  const txt = `Sonho realizado: ${d.name.toLowerCase()}. ${c.name} ${d.done}.`; tale(sim, [c.id], txt, 'star'); page(sim, 'dream', [c.id], txt); c.joy = Math.max(c.joy ?? 0, sim.s.time + 480);
  sim.toast('good', `${c.name} realizou um sonho: ${d.name.toLowerCase()}`, c.pos, 'star'); sim.s.stats.timeline.push({ t: s.done, what: `viu ${c.name} realizar um sonho` }); sim.once('dream'); sim.bus.emit('social', { what: 'dream', who: [c.id] });
}

// ------------------------------------------------------------ mestres e aprendizes
export const pupilsOf = (sim: Sim, id: string) => [...sim.s.colonists, ...away(sim)].filter((c) => c.mentor?.id === id);
export function whyNoMentor(sim: Sim, m: Colonist, p: Colonist, k: SkillKey): string | null {
  if (m === p) return 'Escolha outra pessoa'; if (!isAdult(m)) return 'Só pessoas adultas ensinam'; if (isKid(p)) return 'Ainda é cedo: aprendizes começam na adolescência';
  if (sim.skillLevel(m, k) < MENTOR.level) return `Para ensinar, precisa do nível ${MENTOR.level} em ${SKILL_NAMES[k]}`; if (sim.skillLevel(m, k) <= sim.skillLevel(p, k)) return `${p.name} já sabe tanto quanto ${m.name}`;
  if (p.mentor) return p.mentor.id === m.id && p.mentor.k === k ? 'Já são mestre e aprendiz' : `${p.name} já tem mestre`; if (pupilsOf(sim, m.id).length >= MENTOR.max) return `${m.name} já ensina ${MENTOR.max} aprendizes`; return null;
}
export function setMentor(sim: Sim, m: Colonist, p: Colonist, k: SkillKey): boolean {
  if (whyNoMentor(sim, m, p, k)) return false; p.mentor = { id: m.id, k, t: sim.s.time - MENTOR.every * 0.7 }; tale(sim, [m.id, p.id], `${p.name} pediu a ${m.name} para aprender ${SKILL_NAMES[k].toLowerCase()}. A resposta veio antes da pergunta acabar.`, 'log');
  sim.toast('good', `${p.name} agora aprende ${SKILL_NAMES[k].toLowerCase()} com ${m.name}`, p.pos, 'log'); sim.once('mentor'); return true;
}
export function dropMentor(p: Colonist) { p.mentor = undefined; }
/** O melhor par de mestre e assunto para esta pessoa, pela vocação dela. */
export function bestMentor(sim: Sim, p: Colonist): { m: Colonist; k: SkillKey } | null {
  const ks = (Object.keys(p.apt) as SkillKey[]).sort((a, b) => p.apt[b] - p.apt[a]); let best: { m: Colonist; k: SkillKey } | null = null, bs = 0;
  ks.forEach((k, i) => { for (const m of sim.adults) if (!whyNoMentor(sim, m, p, k)) { const v = sim.skillLevel(m, k) + (2 - i) * 1.1 + bondOf(sim, m.id, p.id) / 40; if (v > bs) { bs = v; best = { m, k }; } } }); return best;
}
/** Quanto a prática rende: curiosidade e a companhia do mestre. */
export function learning(c: Colonist, k: SkillKey): number { const m = c.mentor; return prod(c, (t) => t.learn) * (m?.k === k ? (m.near ? MENTOR.near : MENTOR.far) : 1); }
export const masterTitle = (sim: Sim, c: Colonist): string | null => { if (!c.taught) return null; const k = (Object.keys(c.xp) as SkillKey[]).sort((a, b) => c.xp[b] - c.xp[a])[0]; return sim.skillLevel(c, k) >= MENTOR.level ? MASTER_NAME[k] : null; };
function graduate(sim: Sim, p: Colonist) {
  const { id, k } = p.mentor!, m = person(sim, id); p.mentor = undefined; if (!m) return; p.apt[k] = Math.round(Math.min(MENTOR.aptMax, p.apt[k] + MENTOR.apt) * 100) / 100; m.taught = (m.taught ?? 0) + 1;
  const txt = `Formatura: ${p.name} aprendeu com ${m.name} ${LESSONS[k]}. ${m.name} fingiu que era poeira no olho.`; tale(sim, [m.id, p.id], txt, 'star'); page(sim, 'grad', [p.id, m.id], txt); addRelic(sim, 'k_apron'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `formou ${p.name} em ${SKILL_NAMES[k].toLowerCase()}` });
  sim.toast('good', `Formatura! ${p.name} aprendeu tudo o que ${m.name} tinha para ensinar de ${SKILL_NAMES[k].toLowerCase()}`, p.pos, 'star'); befriend(sim, m, p, 8); did(sim, m, 'teach'); sim.once('grad'); sim.bus.emit('social', { what: 'grad', who: [p.id, m.id] });
}

// ------------------------------------------------------------ passo de um segundo
export function updateSocial(sim: Sim, dt: number) {
  const s = sim.s, L = s.colonists, S = s.social, slow = Math.floor(s.time / 5) !== Math.floor((s.time - dt) / 5); sim.nurse = nursing(sim) * bookK(sim, 'nurse');
  for (const c of L) { c.pal = 1; if (c.mentor) { const m = L.find((x) => x.id === c.mentor!.id); c.mentor.near = !!m && angle(m.pos, c.pos) * R < MENTOR.reach; } }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (Math.abs(a.pos.x - b.pos.x) > 0.12 || Math.abs(a.pos.y - b.pos.y) > 0.12) continue; const d = angle(a.pos, b.pos) * R; if (d > SOCIAL.reach) continue;
    const v = bondOf(sim, a.id, b.id), m = SOCIAL.pal[bondLevel(v)]; if (m > a.pal!) a.pal = m; if (m > b.pal!) b.pal = m;
    if (d < SOCIAL.range && a.down <= 0 && b.down <= 0) { const same = a.task?.b !== undefined && a.task.b === b.task?.b, fun = (a.task?.kind === 'party' || a.task?.kind === 'attend') && a.task.kind === b.task?.kind; if (slow || fun) befriend(sim, a, b, (fun ? SOCIAL.party * dt : 0) + (slow ? (same ? SOCIAL.work : SOCIAL.near) * 5 : 0)); }
  }
  if (!slow) return;
  for (const c of L) { ensureSoul(sim, c); if (c.soul && !c.soul.done) checkDream(sim, c); const m = c.mentor; if (m) { const t = person(sim, m.id); if (!t) c.mentor = undefined; else if (sim.skillLevel(c, m.k) >= Math.max(MENTOR.level, Math.min(5, sim.skillLevel(t, m.k)))) graduate(sim, c); } }
  if (S.auto) { const p = L.find((c) => stage(c) === 'teen' && !c.mentor && c.down <= 0), b = p && !p.did?.teach ? bestMentor(sim, p) : null; if (p && b && Math.max(...Object.values(p.xp)) < 600) setMentor(sim, b.m, p, b.k); }
}

// ------------------------------------------------------------ conversas e aulas
const free = (c: Colonist) => c.down <= 0 && !c.queue.length && c.aboard === undefined && !c.via && (!c.task || c.task.kind === 'stroll' || (c.task.kind === 'play' && c.task.phase === 1 && stage(c) !== 'baby')) && !c.sick;
/** No fim do dia, quem ainda está indo para um trabalho de mãos vazias também para e conversa. */
const pausable = (c: Colonist) => c.down <= 0 && !c.queue.length && c.aboard === undefined && !c.via && !c.sick && !isKid(c) && !!c.task && !c.task.order && c.task.phase === 0 && ['gather', 'operate', 'research', 'study', 'repair', 'collect', 'fossil', 'sew'].includes(c.task.kind) && !Object.values(c.inv).some((n) => (n ?? 0) > 0);
/** Dois lugares frente a frente, perto de quem já está ali. */
function meet(sim: Sim, b: V3): [V3, V3] | null {
  const P = sim.planet, fill = sim.s.env.hydro / 100, ok = (d: V3) => { const c = P.grid.cellAt(d); return P.passable(c, fill) && P.depth(c, fill) < 0.05; };
  for (let k = 0; k < 8; k++) { const m = offsetBearing(b, k * 2.4, (1.1 + k * 0.5) / R), n = offsetBearing(m, k * 2.4, 1.15 / R); if (ok(m) && ok(n)) return [n, m]; } return null;
}
/** Procura companhia: ao anoitecer, ou quando não há nada urgente. */
export function chatTask(sim: Sim, c: Colonist): Task | null {
  if (!c.soul || danger(sim) || stage(c) === 'baby' || (c.talk ?? 0) > sim.s.time) return null; const eve = sim.dayPhase > 0.6 && sim.dayPhase < 0.8; if (!eve && c.idle < 3.5) return null;
  let best: Colonist | null = null, bs = 0; for (const o of sim.s.colonists) { if (o === c || !o.soul || stage(o) === 'baby' || (o.talk ?? 0) > sim.s.time || (sim.s.peace.list.length && madAt(sim, c.id) && madAt(sim, c.id) === madAt(sim, o.id)) || !(free(o) || (eve && pausable(o)))) continue; const d = angle(o.pos, c.pos) * R; if (d > 34) continue; const v = 1.4 - d / 34 + bondOf(sim, c.id, o.id) / 70 + (c.soul?.like === o.soul?.like ? 0.3 : 0); if (v > bs) { bs = v; best = o; } }
  if (!best) return null; const o: Colonist = best, at = meet(sim, o.pos); if (!at) return null;
  const n = Math.floor(sim.s.time) + num(c.id), a = c.soul!, b = o.soul!, topic: LikeId = hash01(n, 1) < 0.42 ? a.like : hash01(n, 2) < 0.5 ? b.like : LIKES[Math.floor(hash01(n, 3) * LIKES.length) % LIKES.length].id;
  o.task = { kind: 'chat', dir: at[1], who: c.id, topic, phase: 0, t: 0 }; o.path = undefined; o.pathKey = undefined; return { kind: 'chat', dir: at[0], who: o.id, topic, phase: 0, t: 0, how: 'talk' };
}
export function chatStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const o = sim.s.colonists.find((x) => x.id === t.who); if (!o || o.task?.kind !== 'chat' || o.task.who !== c.id) return 'done'; t.t += dt;
  if (!t.phase) { const w = walk(sim, c, t.dir!, 0.4, dt); if (w === 'blocked' || t.t > 26) return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  face(c, o.pos); if (o.task.phase !== 1) { c.anim = 'idle'; return t.t > 22 ? 'done' : 'run'; }
  // Quem propôs a conversa marca o tempo dos dois: um fala, o outro escuta.
  const lead = t.how === 'talk'; if (lead && (t.dur = (t.dur ?? 0) + dt) >= SOCIAL.chat) { finish(sim, c, o, t.topic as LikeId); o.task = null; return 'done'; }
  const turn = Math.floor((lead ? t.dur! : o.task.dur ?? 0) / 2.4) % 2 === (lead ? 0 : 1); c.anim = turn ? 'talk' : isKid(c) ? 'sit' : 'idle'; return 'run';
}
function finish(sim: Sim, a: Colonist, b: Colonist, topic: LikeId) {
  const A = a.soul!, B = b.soul!, l = LIKE[topic], bad = A.not === topic || B.not === topic, both = A.like === topic && B.like === topic, same = A.like === B.like;
  a.talk = b.talk = sim.s.time + 150 + hash01(num(a.id), Math.floor(sim.s.time)) * 120; befriend(sim, a, b, SOCIAL.gain * (both ? SOCIAL.same * 1.2 : same || A.like === topic || B.like === topic ? SOCIAL.same : 1) * (bad ? SOCIAL.bad : 1));
  for (const c of [a, b]) { c.needs.rest = Math.min(100, c.needs.rest + 5); }
  if (both && hash01(num(a.id) + num(b.id), Math.floor(sim.s.time)) < 0.5) tale(sim, [a.id, b.id], `${a.name} e ${b.name} ${l.chat}.`, l.icon);
  else if (bad && hash01(num(b.id), Math.floor(sim.s.time)) < 0.35) { const x = A.not === topic ? a : b, y = x === a ? b : a; tale(sim, [a.id, b.id], `${y.name} falou de ${l.name.replace(/^o /, '')} por muito tempo. ${x.name} contou as pedras do chão.`, l.icon); }
}
/** Hora da aula: o aprendiz procura o mestre quando os dois podem parar. */
export function lessonTask(sim: Sim, c: Colonist): Task | null {
  const m = c.mentor; if (!m || sim.s.time - m.t < MENTOR.every || danger(sim) || sim.dayPhase > 0.72) return null; const o = sim.s.colonists.find((x) => x.id === m.id); if (!o || o.down > 0 || o.sick || o.aboard !== undefined || o.via || o.queue.length || o.task?.order || o.task?.kind === 'care' || o.task?.kind === 'lesson' || angle(o.pos, c.pos) * R > 60) return null;
  if (Object.values(o.inv).some((n) => (n ?? 0) > 0)) return null; const at = meet(sim, o.pos); if (!at) return null; m.t = sim.s.time;
  o.task = { kind: 'lesson', dir: at[1], who: c.id, topic: m.k, phase: 0, t: 0 }; o.path = undefined; o.pathKey = undefined; return { kind: 'lesson', dir: at[0], who: o.id, topic: m.k, phase: 0, t: 0, how: 'inspect' };
}
export function lessonStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const o = sim.s.colonists.find((x) => x.id === t.who); if (!o || o.task?.kind !== 'lesson' || o.task.who !== c.id) return 'done'; t.t += dt;
  if (!t.phase) { const w = walk(sim, c, t.dir!, 0.4, dt); if (w === 'blocked' || t.t > 45) return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  face(c, o.pos); if (o.task.phase !== 1) { c.anim = 'idle'; return t.t > 40 ? 'done' : 'run'; } const pupil = t.how === 'inspect', k = t.topic as SkillKey;
  c.anim = pupil ? 'inspect' : 'talk'; if (!pupil) return 'run'; t.dur = (t.dur ?? 0) + dt; if (t.dur < MENTOR.secs) return 'run';
  c.xp[k] += MENTOR.xp * prod(c, (x) => x.learn) * prod(o, (x) => x.teach) * (isElder(o) ? 1.4 : 1); o.xp[k] += MENTOR.xp * 0.15; befriend(sim, c, o, 2.4); o.task = null; return 'done';
}
