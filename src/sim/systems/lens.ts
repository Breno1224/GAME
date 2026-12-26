import { angle, clamp, type V3 } from '../../core/math';
import { ALWAYS, ECHOES, LENS, SINCE, WAS, type Echo, type PropId } from '../../data/lens';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, LensS, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { addRelic } from './museum';
import { isKid, stage } from './population';

/** Óculos do passado: ver uma ruína inteira, guardar o que aconteceu ali e, se quiser, pôr o lugar de pé outra vez. */
export const blankLens = (): LensS => ({ found: {}, up: [], work: {} });
export const lensTech = (sim: Sim) => sim.s.techs.includes('lens');
export const ruinOf = (sim: Sim, id: string) => sim.planet.pois.find((p) => p.def.id === id);
export const echoesOf = (id: string): Echo[] => ECHOES[id] ?? [];
export const foundIn = (sim: Sim, id: string): number[] => sim.s.lens.found[id] ?? [];
export const whole = (sim: Sim, id: string) => echoesOf(id).length > 0 && foundIn(sim, id).length >= echoesOf(id).length;
export const wholes = (sim: Sim) => sim.planet.pois.filter((p) => whole(sim, p.def.id)).length;
export const restored = (sim: Sim, id: string) => sim.s.lens.up.includes(id);
/** Botão de anos: 0 é hoje, `fall` é a queda, 1 é o ponto mais antigo. */
export const dialAt = (y: number) => LENS.fall + (1 - LENS.fall) * (y / LENS.span);
export const yearsAt = (k: number) => (k < LENS.fall ? -(1 - k / LENS.fall) : ((k - LENS.fall) / (1 - LENS.fall)) * LENS.span);
export function yearText(sim: Sim, k: number): string {
  const y = yearsAt(k); if (k < 0.02) return 'Hoje'; if (y < 0) { const n = Math.round(-y * SINCE[sim.def.id]); return n < 1 ? 'Dias depois da queda' : `${n} ${n === 1 ? 'ano' : 'anos'} depois da queda`; } return y < 0.6 ? 'O último dia' : `${Math.round(y)} ${Math.round(y) === 1 ? 'ano' : 'anos'} antes da queda`;
}
/** Quanto da construção existe nesse ponto do botão (0 a 1), e o que havia no terreno antes dela. */
export function pastMix(id: string, k: number): { ruin: number; whole: number; field: number; prop: PropId } {
  const [built, prop] = WAS[id] ?? ALWAYS, y = yearsAt(k), up = clamp((k / LENS.fall - 0.62) / 0.38), old = built < 0 ? up : clamp((y - built) / 1.4 + 0.5); return { ruin: 1 - up, whole: built < 0 ? 0 : up * (1 - old), field: up * old, prop };
}
/** A lembrança mais perto do ano escolhido e o quanto ela está nítida. */
export function echoNear(id: string, k: number): { i: number; sharp: number } | null {
  if (k < LENS.fall - 0.03) return null; const y = yearsAt(k); let best = -1, d = 99; echoesOf(id).forEach((e, i) => { const q = Math.abs(e.y - y); if (q < d) { d = q; best = i; } }); return best < 0 || d > LENS.tune * 2.4 ? null : { i: best, sharp: clamp(1 - Math.max(0, d - LENS.tune * 0.5) / (LENS.tune * 1.9)) };
}
export const radiusOf = (sim: Sim, id: string) => ruinOf(sim, id)?.def.radius ?? 5;
/** Quem está no lugar e pode usar os óculos. */
export const wearer = (sim: Sim, id: string): Colonist | null => { const p = ruinOf(sim, id); return p ? sim.s.colonists.find((c) => stage(c) !== 'baby' && c.down <= 0 && c.aboard === undefined && angle(c.pos, p.dir) * R < radiusOf(sim, id) + LENS.near) ?? null : null; };
export function whyNoLens(sim: Sim, id: string): string | null {
  if (!lensTech(sim)) return 'Pesquise Óculos do passado'; if (sim.s.pois[id] !== 'done') return 'Explore o lugar primeiro'; if (restored(sim, id)) return 'O lugar já está de pé'; return null;
}
/** Guarda uma lembrança. Devolve falso se ela já estava guardada. */
export function keep(sim: Sim, id: string, i: number): boolean {
  const e = echoesOf(id)[i], l = foundIn(sim, id), p = ruinOf(sim, id); if (!e || !p || l.includes(i)) return false; sim.s.lens.found[id] = [...l, i]; const n = l.length; sim.give(LENS.gain[Math.min(n, 2)]); const who = wearer(sim, id); if (who) { who.xp.research += 14; who.joy = Math.max(who.joy ?? 0, sim.s.time + 120); }
  sim.once('lens'); if (whole(sim, id)) { addRelic(sim, 'k_lens'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `viu ${p.def.name} como era` }); sim.toast('find', `${p.def.name}: três lembranças guardadas. Já dá para reerguer`, p.dir, 'glasses'); sim.once('lens:whole'); if (sim.planet.pois.every((q) => whole(sim, q.def.id))) { sim.give({ crystal: 6, core: 1 }); sim.once('lens:all'); } } sim.bus.emit('lens', { what: 'keep', id }); return true;
}
export const lensMult = (sim: Sim, k: MultKey) => (k === 'research' ? Math.pow(LENS.study, wholes(sim)) : 1);
export function lensStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const p = ruinOf(sim, t.poi!); if (!p || whyNoLens(sim, t.poi!)) return 'done'; if (!t.phase) { const w = walk(sim, c, p.dir, radiusOf(sim, t.poi!) + 2, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; sim.bus.emit('lens', { what: 'there', id: t.poi! }); } return 'run'; }
  face(c, p.dir); c.anim = 'inspect'; t.t += dt; return t.t > LENS.wait ? 'done' : 'run';
}
export function whyNoRaise(sim: Sim, id: string): string | null { if (restored(sim, id)) return 'O lugar já está de pé'; if (!whole(sim, id)) return 'Guarde as três lembranças do lugar'; if (sim.s.lens.work[id] === undefined && !sim.has(LENS.cost)) return 'Faltam materiais'; return null; }
/** Paga e manda gente. Se a obra parou no meio, só manda gente. */
export function raise(sim: Sim, id: string, who: Colonist[]): boolean { if (whyNoRaise(sim, id) || !who.length) return false; if (sim.s.lens.work[id] === undefined) { sim.pay(LENS.cost); sim.s.lens.work[id] = 0; } for (const c of who) sim.order(c, { kind: 'raise', poi: id }); return true; }
export function raiseStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const id = t.poi!, p = ruinOf(sim, id), W = sim.s.lens.work; if (!p || W[id] === undefined || isKid(c)) return 'done'; if (!t.phase) { const w = walk(sim, c, p.dir, radiusOf(sim, id) + 1.4, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, p.dir); c.anim = 'build'; c.xp.build += dt; W[id] += (dt * sim.skill(c, 'build') * eff * sim.mult('build')) / LENS.work; if (W[id] < 1) return 'run'; delete W[id]; sim.s.lens.up.push(id);
  for (const o of sim.s.colonists) if (angle(o.pos, p.dir) * R < LENS.joy) o.joy = Math.max(o.joy ?? 0, sim.s.time + 480); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `reergueu ${p.def.name}` }); sim.toast('good', `${p.def.name} está de pé outra vez`, p.dir, 'glasses'); sim.once('lens:up'); sim.bus.emit('lens', { what: 'up', id }); return 'done';
}
/** Um lugar reerguido abriga quem passa: sem tempestade, sem frio e sem calor. */
export const haven = (sim: Sim, d: V3): boolean => sim.s.lens.up.some((id) => { const p = ruinOf(sim, id); return !!p && angle(p.dir, d) * R < radiusOf(sim, id) + 4; });
export const lensCharm = (sim: Sim) => sim.s.lens.up.length * 1.5;
