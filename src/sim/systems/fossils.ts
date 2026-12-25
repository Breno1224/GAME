import { angle, clamp, offsetBearing, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { EXT, EXTINCT, FOSSIL, NEST, PIECES, SP_IDS, type NestKey, type SpId } from '../../data/fossils';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, FossilS, Task } from '../state';
import { face, reachOf, walk, type Res } from './colonists';
import { addRelic } from './museum';

export const blankFossils = (): FossilS => ({ sites: [], bones: {}, study: {}, egg: null, pups: [], live: {}, tries: {}, knows: {} });
const KEYS = Object.keys(NEST) as NestKey[];
/** Sítios espalhados pelo planeta, uns perto da vila e outros longe. Não mexe no relevo nem nas jazidas. */
export function placeFossils(sim: Sim) {
  const P = sim.planet, F = sim.s.fossils, rng = new Rng(sim.def.gen.seed + 4242), order = [...SP_IDS].sort(() => rng.next() - 0.5), rings: [number, number][] = [[30, 44], [44, 62], [56, 80], [70, 100], [85, 120], [95, 135], [110, 160], [120, 190], [140, 220]];
  for (let i = 0; i < FOSSIL.sites; i++) for (let t = 0; t < 400; t++) {
    const d = offsetBearing(P.base, rng.range(0, 6.283), rng.range(...rings[i]) / R), c = P.grid.cellAt(d); if (!P.reach[c] || P.steep[c] || P.obst[c] || P.finalDepth(c) > -0.5) continue;
    if (P.pois.some((p) => angle(p.dir, d) * R < (p.def.radius ?? 5) + 6) || sim.s.vaults.some((v) => angle(v.d, d) * R < 12) || sim.s.volcanoes.some((v) => angle(v.d, d) * R < 20) || F.sites.some((x) => angle(x.d, d) * R < 18) || sim.s.springs.some((x) => angle(x.d, d) * R < 9) || sim.s.buildings.some((b) => angle(b.dir, d) * R < BUILDINGS[b.type].radius + 4) || sim.s.nodes.some((n) => n.amount > 0 && Math.abs(n.dir.x - d.x) < 0.04 && angle(n.dir, d) * R < 3.4)) continue;
    F.sites.push({ id: i, d: { x: d.x, y: d.y, z: d.z }, sp: order[i % order.length], left: 3, known: false }); break;
  }
}
export const bonesOf = (sim: Sim, sp: SpId) => sim.s.fossils.bones[sp] ?? 0;
export const whole = (sim: Sim, sp: SpId) => bonesOf(sim, sp) >= FOSSIL.parts;
export const studiedSp = (sim: Sim, sp: SpId) => (sim.s.fossils.study[sp] ?? 0) >= 1;
export const cluesOf = (sim: Sim, sp: SpId) => Math.min(3, Math.floor((sim.s.fossils.study[sp] ?? 0) * 3 + 1e-6));
export const liveOf = (sim: Sim, sp: SpId) => sim.s.fossils.live[sp] ?? 0;
export const viveiro = (sim: Sim) => sim.active('viveiro')[0];
function addBone(sim: Sim, sp: SpId, at?: V3) {
  const F = sim.s.fossils, n = (F.bones[sp] = bonesOf(sim, sp) + 1), D = EXT[sp]; sim.toast('find', `Fóssil: ${PIECES[Math.min(2, n - 1)].toLowerCase()} de ${n >= FOSSIL.parts || F.study[sp] ? D.name : 'um bicho desconhecido'}`, at, 'bone'); sim.once('fossil'); sim.bus.emit('fossil', { what: 'bone', sp });
  if (n === FOSSIL.parts) { addRelic(sim, 'b_' + sp); sim.toast('good', `Esqueleto completo: ${D.name}. O viveiro já pode estudar.`, at, 'bone'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `montou o esqueleto de ${D.name}` }); sim.once('skeleton'); }
}
/** Um osso que faltava, trazido de viagem ou achado por acaso. Devolve o nome da peça. */
export function giveBone(sim: Sim, at?: V3): string | null { const l = SP_IDS.filter((x) => !whole(sim, x)); if (!l.length) return null; const near = l.filter((x) => bonesOf(sim, x) > 0), sp = sim.rng.pick(near.length && sim.rng.chance(0.6) ? near : l); addBone(sim, sp, at); return PIECES[Math.min(2, bonesOf(sim, sp) - 1)]; }
export function digStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const q = sim.s.fossils.sites.find((x) => x.id === t.node); if (!q || q.left <= 0) return 'done'; if (!t.phase) { const w = walk(sim, c, q.d, 2.2, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, q.d); c.anim = t.t % 6 < 3.4 ? 'inspect' : 'dig'; t.t += dt * sim.skill(c, 'gather') * eff; c.xp.gather += dt; c.xp.research += dt * 0.4; if (t.t < FOSSIL.dig) return 'run'; t.t = 0; q.left--;
  if (whole(sim, q.sp)) giveBone(sim, q.d) ?? sim.give({ crystal: 1, stone: 6 }); else addBone(sim, q.sp, q.d); if (q.left <= 0) { sim.toast('info', 'Este sítio não tem mais nada para contar', q.d, 'bone'); return 'done'; } return 'run';
}

// ------------------------------------------------------------ viveiro
/** A espécie em estudo: esqueleto completo e pistas por revelar. */
export const toStudy = (sim: Sim): SpId | null => { const f = sim.s.fossils.focus; return f && whole(sim, f) && !studiedSp(sim, f) ? f : SP_IDS.find((x) => whole(sim, x) && !studiedSp(sim, x)) ?? null; };
export function fossilStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const b = sim.b(t.b), sp = toStudy(sim), F = sim.s.fossils; if (!b || b.state !== 'active' || b.paused || !sp) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, b.dir); c.anim = 'inspect'; t.t += dt; if (b.pw < 0.05 && t.t > 1.5) { b.status = 'noPower'; return t.order ? 'run' : 'done'; } const was = cluesOf(sim, sp); F.study[sp] = Math.min(1, (F.study[sp] ?? 0) + (dt * sim.skill(c, 'research') * eff * sim.speedOf(b)) / FOSSIL.study); c.xp.research += dt;
  if (cluesOf(sim, sp) > was) sim.toast('info', `Pista sobre ${EXT[sp].name}: ${EXT[sp].clues[was]}`, b.dir, 'bone'); if (studiedSp(sim, sp)) { sim.toast('good', `${EXT[sp].name}: estudo completo. Escolha como montar o ninho no viveiro.`, b.dir, 'bone'); sim.once('fossil:studied'); return 'done'; } return !t.order && t.t > 50 ? 'done' : 'run';
}
export function whyNoEgg(sim: Sim, sp: SpId): string | null { const b = viveiro(sim), F = sim.s.fossils; return !b ? 'Construa o Viveiro' : !whole(sim, sp) ? `Faltam ossos: ${bonesOf(sim, sp)} de ${FOSSIL.parts}` : !studiedSp(sim, sp) ? 'Termine o estudo primeiro' : F.egg ? 'A incubadora está ocupada' : F.pups.some((p) => p.sp === sp) ? 'O filhote ainda está crescendo' : liveOf(sim, sp) > 0 ? 'Já vive solto na natureza' : b.pw < 0.05 ? 'O viveiro está sem energia' : !sim.has(FOSSIL.cost) ? 'Faltam materiais' : null; }
/** Tenta chocar com as três escolhas. Errar custa material, mas diz quantas estavam certas. */
export function hatch(sim: Sim, sp: SpId, nest: Record<NestKey, number>): boolean { if (whyNoEgg(sim, sp)) return false; sim.pay(FOSSIL.cost); sim.s.fossils.egg = { sp, t: 0, nest: { ...nest } }; sim.bus.emit('fossil', { what: 'egg', sp }); return true; }
export const rightOnes = (sp: SpId, nest: Record<string, number>) => KEYS.filter((k) => nest[k] === EXT[sp].nest[k]).length;
export const whyNoFree = (sim: Sim, sp: SpId): string | null => { const p = sim.s.fossils.pups.find((x) => x.sp === sp); return !p ? 'Ainda não nasceu' : p.t < 1 ? 'O filhote ainda está crescendo' : EXT[sp].ok(sim.s.env); };
export function setFree(sim: Sim, sp: SpId): boolean {
  if (whyNoFree(sim, sp)) return false; const F = sim.s.fossils, D = EXT[sp]; F.pups = F.pups.filter((x) => x.sp !== sp); F.live[sp] = 0.08; sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `devolveu ${D.name} à natureza` });
  sim.s.logs.push({ poi: `free_${sp}`, place: 'Viveiro', title: D.name, author: 'Diário da colônia', text: `${D.first} ${D.fact}`, t: Math.round(sim.s.time) }); sim.toast('good', D.first, viveiro(sim)?.dir, 'paw'); sim.once('free'); if (SP_IDS.every((x) => liveOf(sim, x) > 0)) sim.once('free:all'); sim.bus.emit('fossil', { what: 'free', sp }); return true;
}
/** Bônus de cada espécie de volta: cresce junto com a população. */
export function wildMult(sim: Sim, k: MultKey): number { const L = sim.s.fossils.live; let m = 1; for (const id in L) { const D = EXT[id as SpId]; if (D.bonus.k === k) m *= 1 + (D.bonus.v - 1) * clamp(L[id as SpId]! * 1.6); } return m; }
export const wildBio = (sim: Sim) => { let n = 0; for (const [id, v] of Object.entries(sim.s.fossils.live)) n += EXT[id as SpId].bio * v!; return n; };
/** Uma vez por segundo. */
export function updateFossils(sim: Sim, dt: number) {
  const F = sim.s.fossils, b = viveiro(sim), on = !!b && b.pw > 0.05 && !b.paused;
  for (const q of F.sites) if (!q.known && sim.explored[sim.planet.grid.cellAt(q.d)] && sim.s.time > 200 && (sim.s.colonists.some((c) => angle(c.pos, q.d) * R < FOSSIL.near) || (sim.tech('paleo') && angle(q.d, sim.planet.base) * R < 90))) { q.known = true; sim.toast('find', 'Ossos aflorando na terra: um sítio de fósseis', q.d, 'bone'); sim.once('fossil:site'); }
  if (F.egg && on) { F.egg.t = Math.min(1, F.egg.t + dt / FOSSIL.egg); if (F.egg.t >= 1) { const { sp, nest } = F.egg, n = rightOnes(sp, nest), D = EXT[sp]; F.egg = null; (F.tries[sp] ??= []).push({ nest, n }); if (F.tries[sp]!.length > 6) F.tries[sp]!.shift();
    if (n === 3) { F.pups.push({ sp, t: 0 }); sim.toast('good', `Nasceu um filhote de ${D.name}!`, b!.dir, 'egg'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `viu nascer um filhote de ${D.name}` }); sim.once('hatch'); sim.bus.emit('fossil', { what: 'born', sp }); } else { sim.toast('warn', `O ovo não vingou: ${n} de 3 escolhas certas. As pistas ajudam.`, b!.dir, 'egg'); sim.bus.emit('fossil', { what: 'fail', sp }); } } }
  for (const p of F.pups) if (p.t < 1 && on) { p.t = Math.min(1, p.t + dt / (FOSSIL.raise * 480)); if (p.t >= 1) sim.toast('good', `O filhote de ${EXT[p.sp].name} já corre pelo viveiro inteiro. ${EXT[p.sp].ok(sim.s.env) ? 'Falta o planeta ficar pronto para ele.' : 'Está na hora de soltar.'}`, b!.dir, 'paw'); }
  for (const D of EXTINCT) { const v = F.live[D.id]; if (v === undefined || v >= 1) continue; F.live[D.id] = Math.min(1, v + (dt / (FOSSIL.grow * 480)) * (D.ok(sim.s.env) ? 0.15 : 1)); }
}
