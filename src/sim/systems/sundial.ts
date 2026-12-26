import { angle, cross, dot, frame, moveAlong, norm, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { DIAL, DIAL_TALE, NIGHT_CLUE, SIGNS } from '../../data/sundial';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, SundialS, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { stormy } from './wonders';
import { sunAt } from './heavens';
import { freeSpot } from './lang';
import { addRelic } from './museum';
import { isKid, stage } from './population';

/** Relógio de sol: um mecanismo que só cede na hora certa, de verdade, com alguém lá para girar a coroa. */
export const blankSundial = (): SundialS => ({ d: null, known: false, signs: [], locks: 0, jam: 0, tries: 0 });
export function placeSundial(sim: Sim) {
  const S = sim.s.sundial, rng = new Rng(sim.def.gen.seed + 6262); if (!S.d) S.d = freeSpot(sim, rng, DIAL.dist, DIAL.r + 0.8, [], (d) => fits(sim, d)) ?? freeSpot(sim, rng, [24, 96], DIAL.r + 0.8, [], (d) => fits(sim, d)); if (S.signs.length) return;
  // Uma charada da manhã e uma da tarde; o resto dos desenhos se embaralha em volta.
  const am = SIGNS.map((s, i) => (s.am ? i : -1)).filter((i) => i >= 0), pm = SIGNS.map((s, i) => (s.pm ? i : -1)).filter((i) => i >= 0), a = am[Math.floor(rng.next() * am.length)], b = pm[Math.floor(rng.next() * pm.length)], ha = 1 + Math.floor(rng.next() * 3), hb = 7 + Math.floor(rng.next() * 3), rest = SIGNS.map((_, i) => i).filter((i) => i !== a && i !== b);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } const l: number[] = []; for (let h = 0; h < DIAL.hours; h++) l.push(h === ha ? a : h === hb ? b : rest.pop()!); S.signs = l; S.want = [ha, hb];
}
export const dialHour = (i: number) => DIAL.first + i * DIAL.step;
/** O disco fica no plano em que o sol passeia: assim a sombra gira por igual o dia todo. `z` é para onde ele olha. */
export function dialBasis(sim: Sim, d: V3): { x: V3; y: V3; z: V3 } { const z = frame(sim.planet.base).north, k = dot(d, z), y = norm({ x: d.x - z.x * k, y: d.y - z.y * k, z: d.z - z.z * k }); return { x: cross(y, z), y, z }; }
const phaseOf = (hour: number) => ((hour - 6 + 24) % 24) / 24;
/** Lugares onde o disco não tomba para a frente e o sol alcança todos os desenhos. */
const fits = (sim: Sim, d: V3) => { const t = dot(d, frame(sim.planet.base).north); if (t < -0.14 || t > 0.5) return false; for (let i = 0; i < DIAL.hours; i++) if (dot(sunAt(sim, phaseOf(dialHour(i))), d) < 0.07) return false; return true; };
/** Onde fica a coroa, no chão em frente ao disco. */
export const crownAt = (sim: Sim): V3 => { const d = sim.s.sundial.d!, n = frame(sim.planet.base).north, k = dot(d, n); return moveAlong(d, norm({ x: n.x - d.x * k, y: n.y - d.y * k, z: n.z - d.z * k }), DIAL.stand / R); };
/** Para onde aponta a sombra no disco a uma certa hora (ângulo a partir do alto, para a direita); nula quando não há sol. */
export function shadowAt(sim: Sim, hour: number): number | null {
  const d = sim.s.sundial.d; if (!d) return null; const p = phaseOf(hour), s = sunAt(sim, p), b = dialBasis(sim, d); return p >= 0.63 || p <= 0.01 || dot(s, d) < 0.02 ? null : Math.atan2(-dot(s, b.x), -dot(s, b.y));
}
export const shadowNow = (sim: Sim) => (stormy(sim) ? null : shadowAt(sim, sim.hour));
/** Desenho sob a sombra agora (posição no mostrador), ou −1. */
export function signNow(sim: Sim): number { if (shadowNow(sim) === null) return -1; const i = Math.round((sim.hour - DIAL.first) / DIAL.step); return i >= 0 && i < DIAL.hours && Math.abs(sim.hour - dialHour(i)) <= DIAL.slack ? i : -1; }
/** Noite fechada: nenhuma sombra. Tempestade de dia não vale. */
export const noShadow = (sim: Sim) => sim.dayPhase > 0.655 && sim.dayPhase < 0.985;
export const clueOf = (sim: Sim, lock = sim.s.sundial.locks): string => { const S = sim.s.sundial; return lock >= 2 ? NIGHT_CLUE : (lock === 0 ? SIGNS[S.signs[S.want![0]]].am : SIGNS[S.signs[S.want![1]]].pm) ?? ''; };
export const dialMan = (sim: Sim): Colonist | null => { const d = sim.s.sundial.d; return d ? sim.s.colonists.find((c) => stage(c) !== 'baby' && c.down <= 0 && c.aboard === undefined && angle(c.pos, crownAt(sim)) * R < 2.8) ?? null : null; };
export function whyNoTurn(sim: Sim): string | null { const S = sim.s.sundial; if (!S.d || !S.known) return 'Ainda não encontrado'; if (S.locks >= 3) return 'O relógio já está aberto'; if (sim.s.time < S.jam) return `A coroa emperrou: ${Math.ceil(S.jam - sim.s.time)} s`; return null; }
/** Gira a coroa agora. */
export function turnCrown(sim: Sim): 'open' | 'no' | 'wait' {
  const S = sim.s.sundial; if (whyNoTurn(sim)) return 'wait'; const ok = S.locks >= 2 ? noShadow(sim) : signNow(sim) === S.want![S.locks]; S.tries++; if (!ok) { S.jam = sim.s.time + DIAL.jam; sim.toast('info', 'A coroa deu um tranco e voltou. Não era a hora', S.d!, 'sundial'); sim.once('dial:no'); sim.bus.emit('dial', { ok: false }); return 'no'; }
  sim.toast('good', DIAL_TALE[S.locks], S.d!, 'sundial'); S.locks++; sim.once('dial:' + S.locks); sim.bus.emit('dial', { ok: true }); if (S.locks >= 3) { sim.give(DIAL.gain); addRelic(sim, 'k_gnomon'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: 'abriu o Relógio de sol' }); sim.s.ark.known = true; } return 'open';
}
/** Combinar uma hora: a pessoa vai, espera a sombra chegar ao desenho escolhido (−1 é nenhuma sombra) e gira a coroa. */
export function dialStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const S = sim.s.sundial, d = S.d; if (!d || S.locks >= 3 || isKidAlone(c)) return 'done'; if (!t.phase) { const w = walk(sim, c, crownAt(sim), 1.1, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  face(c, crownAt(sim)); const due = t.node === undefined ? true : t.node < 0 ? noShadow(sim) : signNow(sim) === t.node && Math.abs(sim.hour - dialHour(t.node)) < 0.3; if (t.phase === 1) { c.anim = c.needs.rest < 45 ? 'sit' : 'idle'; t.t += dt; if (due && sim.s.time >= S.jam) { t.phase = 2; t.t = 0; } return t.t > DIAL.wait ? 'done' : 'run'; }
  c.anim = 'work'; t.t += dt; if (t.t < DIAL.turn) return 'run'; turnCrown(sim); c.xp.research += 12; return 'done';
}
const isKidAlone = (c: Colonist) => isKid(c) && stage(c) === 'baby';
export function updateSundial(sim: Sim) { const S = sim.s.sundial, d = S.d; if (d && !S.known && sim.s.time > 90 && sim.explored[sim.planet.grid.cellAt(d)] && sim.s.colonists.some((c) => angle(c.pos, d) * R < DIAL.near)) { S.known = true; sim.toast('find', 'Um mostrador de pedra enorme, com uma coroa no meio', d, 'sundial'); sim.once('dial'); } }
export const dialMult = (sim: Sim, k: MultKey) => (sim.s.sundial.locks >= 3 && k === DIAL.mult.k ? DIAL.mult.v : 1);
