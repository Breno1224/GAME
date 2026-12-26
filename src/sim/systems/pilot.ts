import { angle, clamp, moveAlong, tangentTo, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { HURT } from '../../data/jeep';
import { STORIES } from '../../data/life';
import { STAGE } from '../../data/people';
import { AGAIN, BABY, FINE, GO, HELLO, HELLO_BABY, HELLO_ELDER, HELLO_KID, HURTS, ILL, LOW, NOFOOD, NOGO, NOREST, OKREST, ON, PLAY, SAD, THANKS, TOPICS, YUM, type TopicId } from '../../data/talk';
import { DREAM, LIKE } from '../../data/traits';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, Task } from '../state';
import { toStudy } from './fossils';
import { studyTarget } from './health';
import { efficiency, face, reachOf, restPlace, run, walk, type Res } from './colonists';
import { bagN, carryKg, bagKg } from './jobs';
import { grieving } from './life';
import { isKid, stage } from './population';
import { snowSlow } from './poles';
import { befriend, traitWalk } from './social';

/** Andar pela vila: uma pessoa passa a obedecer ao jogador de perto. O resto do mundo segue vivendo. */
export const FOOT = { walk: 3.5, run: 6.4, wade: 0.95, pals: 3, tag: 150 };
const m = (a: V3, b: V3) => angle(a, b) * R;
/** Coisas baixas por onde se passa. */
const FLAT = new Set(['path', 'field', 'garden', 'cableStation', 'solar', 'pylon', 'lamp', 'banner', 'bench', 'moonLamp', 'bath']);
export const whyNoPilot = (c: Colonist): string | null => (c.crit || c.down > 0 ? `${c.name} não consegue ficar de pé agora` : c.lost ? `${c.name} se perdeu e espera ajuda` : c.aboard !== undefined || c.via?.ph === 2 ? `${c.name} está em viagem` : stage(c) === 'baby' ? 'Bebês ainda não andam sozinhos' : null);
export function takeOver(sim: Sim, id: string) { const c = sim.s.colonists.find((x) => x.id === id); if (c) { if (c.task && bagN(c.inv) === 0) sim.drop(c); c.task = null; c.queue = []; c.inside = 0; c.anim = 'idle'; } sim.pilot = { id, v: null, run: false }; }
export function letGo(sim: Sim) { const p = sim.pilot; sim.pilot = null; const c = sim.s.colonists.find((x) => x.id === p?.id); if (c) { if (c.task?.order !== true) c.task = null; c.inside = 0; c.idle = 0; } for (const o of sim.s.colonists) if (o.task?.kind === 'follow' || o.task?.kind === 'meet') o.task = null; }
export const pilotOf = (sim: Sim): Colonist | null => sim.s.colonists.find((c) => c.id === sim.pilot?.id) ?? null;

const wall = (sim: Sim, d: V3): V3 | null => { for (const b of sim.s.buildings) { if (FLAT.has(b.type) || Math.abs(b.dir.x - d.x) > 0.09 || Math.abs(b.dir.z - d.z) > 0.09) continue; const lim = BUILDINGS[b.type].radius * 0.84 + 0.28; if (m(b.dir, d) < lim) return moveAlong(b.dir, tangentTo(b.dir, d), lim / R); } return null; };
const shut = (sim: Sim, d: V3) => { const P = sim.planet, c = P.grid.cellAt(d); return !!P.obst[c] || !!P.steep[c] || P.depth(c, sim.s.env.hydro / 100) > FOOT.wade; };
/** Anda na direção pedida e escorrega ao encostar em casas, barrancos e água funda. */
export function tread(sim: Sim, c: Colonist, v: V3, dt: number, fast: boolean, pace = 1): boolean {
  const P = sim.planet, up = c.pos, wet = P.depth(P.grid.cellAt(up), sim.s.env.hydro / 100) > 0.05 ? 0.66 : 1, load = 1 - 0.2 * clamp(bagKg(c.inv) / carryKg(sim, c)), step = ((fast ? FOOT.run : FOOT.walk) * pace * (0.75 + 0.25 * STAGE[stage(c)].walk) * traitWalk(c) * (c.hurt ? HURT[c.hurt.id].walk : 1) * snowSlow(sim, c.pos) * (0.7 + 0.3 * efficiency(c)) * wet * load * dt) / R, free = shut(sim, up);
  const s = { x: up.y * v.z - up.z * v.y, y: up.z * v.x - up.x * v.z, z: up.x * v.y - up.y * v.x }; for (const a of [0, 0.7, -0.7, 1.25, -1.25]) {
    const cs = Math.cos(a), sn = Math.sin(a), t = { x: v.x * cs + s.x * sn, y: v.y * cs + s.y * sn, z: v.z * cs + s.z * sn }; let d = moveAlong(up, t, step * (a ? cs * 0.9 + 0.05 : 1)); const w = wall(sim, d); if (w) d = w; if (!free && shut(sim, d)) continue; c.fwd = v; c.pos = d; sim.s.stats.walked += step * R; c.anim = bagN(c.inv) ? 'carry' : 'walk'; return true;
  } c.fwd = v; c.anim = 'idle'; return false;
}
/** Um passo da pessoa conduzida. */
export function pilotStep(sim: Sim, c: Colonist, dt: number) {
  const p = sim.pilot!; c.idle = 0; if (c.retry) c.retry = 0; if (p.room !== undefined) { const b = sim.b(p.room); if (!b || b.fire || b.state !== 'active') p.room = undefined; }
  if (p.v) p.sit = false; if (p.v && p.room === undefined) { if (c.task) { sim.drop(c); c.queue = []; } c.inside = 0; tread(sim, c, p.v, dt, p.run); return; }
  if (p.room === undefined) c.inside = 0; if (!c.task && c.queue.length) c.task = c.queue.shift()!; const t = c.task; if (!t || (!t.order && (t.kind !== 'chat' || p.room !== undefined || !!p.talk))) { c.task = null; c.anim = p.sit ? 'sit' : 'idle'; if (p.sit) { c.needs.rest = Math.min(100, c.needs.rest + dt * 0.9); c.needs.energy = Math.min(100, c.needs.energy + dt * 0.3); } return; } p.sit = false;
  // Com as mãos cheias, quem decide para onde levar é o jogador.
  if (t.kind === 'gather' && t.phase === 2) { c.task = null; c.anim = 'idle'; return; }
  const r = run(sim, c, t, dt); if (r !== 'run' && c.task === t) { c.task = null; c.path = undefined; c.pathKey = undefined; c.inside = 0; if (r === 'fail') sim.bus.emit('pilot', { what: 'fail' }); }
}
/** O trabalho que um prédio pede de quem chega perto. */
export function workOf(sim: Sim, c: Colonist, b: Building): { t: Omit<Task, 'phase' | 't'>; label: string; icon: string } | null {
  const D = BUILDINGS[b.type], can = (k: Task['kind']) => sim.canDo(c, k), rc = b.recipe ? (D.recipes ?? []).find((r) => r.id === b.recipe) : null; if (b.fire) return isKid(c) ? null : { t: { kind: 'douse', b: b.id }, label: 'Apagar o fogo', icon: 'fire' }; if (b.wet) return isKid(c) ? null : { t: { kind: 'pump', b: b.id }, label: 'Bombear a água', icon: 'bucket' };
  if (b.state === 'site' || b.up) return can('build') ? { t: { kind: 'build', b: b.id }, label: b.up ? 'Trabalhar na melhoria' : 'Trabalhar na obra', icon: 'build' } : null; if (b.hp < 95) return can('repair') ? { t: { kind: 'repair', b: b.id }, label: 'Consertar', icon: 'wrench' } : null;
  if (D.research && sim.s.research?.paid && can('research')) return { t: { kind: 'research', b: b.id }, label: 'Pesquisar', icon: 'lab' }; if (b.type === 'medlab' && studyTarget(sim) && can('study')) return { t: { kind: 'study', b: b.id }, label: 'Estudar a doença', icon: 'virus' }; if (b.type === 'library' && sim.s.library.torn.length && can('book')) return { t: { kind: 'book', b: b.id }, label: 'Restaurar um livro', icon: 'book' }; if (b.type === 'viveiro' && toStudy(sim) && can('fossil')) return { t: { kind: 'fossil', b: b.id }, label: 'Estudar os fósseis', icon: 'bone' };
  if (rc?.manual && can('operate')) return { t: { kind: 'operate', b: b.id }, label: b.type === 'field' ? (b.stage === 'ready' ? 'Colher' : 'Semear e cuidar') : `Produzir: ${rc.name.toLowerCase()}`, icon: b.type === 'field' ? 'leaf' : 'gear' }; if (Object.values(b.out).some((n) => (n ?? 0) >= 1) && can('collect')) return { t: { kind: 'collect', b: b.id }, label: 'Recolher a produção', icon: 'box' }; return null;
}
export const stowable = (sim: Sim, c: Colonist) => bagN(c.inv) > 0 && sim.s.buildings.some((b) => sim.isStore(b) && b.state === 'active' && m(b.dir, c.pos) < reachOf(b) + 1.2);
export function stow(sim: Sim, c: Colonist) { sim.give(c.inv); c.inv = {}; }
/** Come e bebe do depósito. */
export function snack(sim: Sim, c: Colonist): string { const s = sim.s.stock; if (s.food < 3 && s.water < 3) return 'A despensa está vazia.'; const a = Math.min(4, Math.floor(s.food)), b = Math.min(3, Math.floor(s.water)); s.food -= a; s.water -= b; c.needs.food = Math.min(100, c.needs.food + a * 11); c.needs.water = Math.min(100, c.needs.water + b * 13); return a ? 'Pão, sopa e água fresca. Melhor do que parece.' : 'Só água hoje. Mas geladinha.'; }

// ------------------------------------------------------------ conversa
const pickOf = <T>(l: T[], c: Colonist, sim: Sim, k: number): T => l[Math.floor(hash01(c.id.length * 31 + c.id.charCodeAt(c.id.length - 1) + Math.floor(sim.s.time / 45), k) * l.length) % l.length];
/** Quem pode parar para conversar. */
export const whyNoTalk = (sim: Sim, o: Colonist): string | null => (o.crit || o.down > 0 ? `${o.name} precisa de socorro` : o.aboard !== undefined || o.via?.ph === 2 || o.lost ? `${o.name} não pode parar agora` : ['aid', 'douse', 'pump', 'seek', 'attend'].includes(o.task?.kind ?? '') ? `${o.name} está no meio de algo importante` : null);
export function meet(sim: Sim, c: Colonist, o: Colonist): string {
  if (o.task?.kind !== 'meet') { if (o.task && !['chat', 'stroll', 'follow', 'story', 'listen'].includes(o.task.kind)) o.queue.unshift(o.task); o.inside = 0; o.task = { kind: 'meet', who: c.id, phase: 0, t: 0 }; o.path = undefined; o.pathKey = undefined; } face(c, o.pos); face(o, c.pos); const st = stage(o); sim.once('walk:talk');
  if (st === 'baby') return pickOf(HELLO_BABY, o, sim, 1); if (st === 'child') return pickOf(HELLO_KID, o, sim, 2); if (st === 'elder') return pickOf(HELLO_ELDER, o, sim, 3); const t = o.soul?.traits[Math.floor(sim.s.time / 60) % Math.max(1, o.soul.traits.length)]; return pickOf((t && HELLO[t]) || ['Oi! Que bom ver você por aqui.'], o, sim, 4);
}
export function topicsFor(sim: Sim, c: Colonist, o: Colonist): { id: TopicId; ask: string; icon: string }[] {
  const st = stage(o); return TOPICS.filter((t) => (st === 'baby' ? t.id === 'how' || t.id === 'play' : t.id === 'story' ? st === 'elder' : t.id === 'play' ? st === 'child' : t.id === 'dream' || t.id === 'like' ? !!o.soul && st !== 'child' : t.id === 'praise' ? st !== 'child' : t.id === 'follow' ? o.task?.kind !== 'follow' && !isKid(c) : t.id === 'do' ? st !== 'child' : true)).map((t) => ({ id: t.id, icon: t.id === 'like' && o.soul ? LIKE[o.soul.like].icon : t.icon, ask: t.ask.replace('{like}', o.soul ? LIKE[o.soul.like].name : '') }));
}
/** Uma fala e o que ela muda. `doing` é a descrição do que a pessoa fazia. */
export function talkAbout(sim: Sim, c: Colonist, o: Colonist, k: TopicId, doing: string): { say: string; up: boolean } {
  const s = sim.s, day = `${c.id}:${o.id}:${k}:${sim.day}`, first = !talked.has(day); if (first) { if (talked.size > 400) talked.clear(); talked.add(day); } const bond = (n: number) => { if (first && o.soul && c.soul) befriend(sim, c, o, n); return first; }, cheer = (n: number) => { if (first) o.needs.rest = Math.min(100, o.needs.rest + n); }; if (stage(o) === 'baby') { bond(2); return { say: BABY, up: first }; }
  switch (k) {
    case 'how': { const low = (Object.entries(o.needs) as [string, number][]).sort((a, b) => a[1] - b[1])[0], up = bond(1.5); return { say: o.sick ? ILL : o.hurt ? HURTS : grieving(sim, o) ? SAD : low[1] < 34 ? LOW[low[0]] : pickOf(FINE, o, sim, 5), up }; }
    case 'do': return { say: `${doing}. ${o.task?.order ? 'Alguém pediu, e pedido é pedido.' : o.queue.length ? 'E ainda tem mais uma coisa depois.' : 'Quer dar uma olhada?'}`, up: bond(1) };
    case 'like': { const same = c.soul?.like === o.soul?.like; return { say: pickOf(ON[o.soul!.like], o, sim, 6), up: bond(same ? 5 : 3) }; }
    case 'dream': { const d = DREAM[o.soul!.dream], ok = o.soul!.done; return { say: ok ? `Já aconteceu: ${d.name.toLowerCase()}. Ainda penso nisso quando vou dormir.` : `${d.name}. ${d.how}`, up: bond(3) }; }
    case 'praise': cheer(8); return { say: first ? pickOf(THANKS, o, sim, 7) : AGAIN, up: bond(4) };
    case 'gift': if (s.stock.food < 8) return { say: NOFOOD, up: false }; s.stock.food -= 2; o.needs.food = Math.min(100, o.needs.food + 16); c.needs.food = Math.min(100, c.needs.food + 10); return { say: pickOf(YUM, o, sim, 8), up: bond(4) };
    case 'rest': { if (Math.min(o.needs.rest, o.needs.energy, o.needs.food) > 78) return { say: NOREST, up: false }; const b = restPlace(sim, o); if (b) o.queue.unshift({ kind: 'care', b: b.id, phase: 0, t: 0 }); return { say: pickOf(OKREST, o, sim, 9), up: bond(2) }; }
    case 'story': { cheer(4); const q = pickOf(STORIES, o, sim, 10); s.life.told++; c.needs.rest = Math.min(100, c.needs.rest + 8); return { say: q.text.replaceAll('{a}', o.name).replaceAll('{k}', c.name), up: bond(5) }; }
    case 'play': cheer(10); o.queue.unshift({ kind: 'follow', who: c.id, phase: 0, t: 0, dur: 40 }); return { say: pickOf(PLAY, o, sim, 11), up: bond(5) };
    case 'follow': { if (['build', 'operate', 'research', 'study'].includes(o.queue[0]?.kind ?? '') && o.queue[0]?.order) return { say: NOGO, up: false }; if (s.colonists.filter((x) => x.task?.kind === 'follow').length >= FOOT.pals) return { say: 'Já tem gente demais nesta fila. Vou depois.', up: false }; o.queue = [{ kind: 'follow', who: c.id, phase: 0, t: 0, dur: FOOT.tag }]; return { say: pickOf(GO, o, sim, 12), up: bond(2) }; }
  }
}
const talked = new Set<string>();
export function meetStep(sim: Sim, c: Colonist, t: Task): Res { const o = pilotOf(sim); if (!o || o.id !== t.who || (sim.pilot?.room === undefined && m(o.pos, c.pos) > 6) || sim.pilot?.talk !== c.id) return 'done'; face(c, o.pos); c.anim = sim.pilot.says ? 'talk' : 'idle'; return 'run'; }
/** Vai junto de quem está sendo conduzido. */
export function followStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const o = pilotOf(sim); t.t += dt; if (!o || o.id !== t.who || t.t > (t.dur ?? FOOT.tag) || Math.min(c.needs.food, c.needs.water, c.needs.energy) < 14) return 'done'; const d = m(o.pos, c.pos), n = (c.id.charCodeAt(c.id.length - 1) % 3) * 0.7; if (d < 2.3 + n) { face(c, o.pos); c.anim = isKid(c) ? 'jump' : 'idle'; return 'run'; }
  if (d > 26) { const w = walk(sim, c, o.pos, 6, dt); return w === 'blocked' ? 'fail' : 'run'; } if (!tread(sim, c, tangentTo(c.pos, o.pos), dt, d > 5, d > 9 ? 1.25 : 1)) return walk(sim, c, o.pos, 3, dt) === 'blocked' ? 'fail' : 'run'; return 'run';
}
