import { angle } from '../../core/math';
import { hash01, Rng } from '../../core/rng';
import { BOOK, BOOKS, LIB, type BookFx } from '../../data/library';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, LibraryS, Task } from '../state';
import { danger } from './kids';
import { face, reachOf, walk, type Res } from './colonists';
import { freeSpot } from './lang';
import { addRelic } from './museum';
import { isKid, stage } from './population';

/** Biblioteca perdida: baús para desenterrar, livros para restaurar e uma prateleira que ensina. */
export const blankLibrary = (): LibraryS => ({ chests: [], torn: [], read: [], work: {} });
export function placeChests(sim: Sim) {
  const L = sim.s.library, rng = new Rng(sim.def.gen.seed + 4141); for (const b of BOOKS) { if (!b.ring || L.chests.some((q) => q.id === b.id)) continue; const d = freeSpot(sim, rng, b.ring, 2, L.chests.map((q) => q.d)); if (d) L.chests.push({ id: b.id, d, known: false, open: false }); }
}
export const library = (sim: Sim) => sim.s.buildings.find((b) => b.type === 'library' && b.state === 'active' && b.hp > 0);
export const chestOf = (sim: Sim, id: string) => sim.s.library.chests.find((q) => q.id === id);
export const hasBook = (sim: Sim, id: string) => sim.s.library.read.includes(id) || sim.s.library.torn.includes(id);
export const booksIn = (sim: Sim) => sim.s.library.read.length + sim.s.library.torn.length;
/** Um livro chega às mãos da colônia, ainda rasgado. */
export function findBook(sim: Sim, id: string, at?: { x: number; y: number; z: number }) {
  const b = BOOK[id]; if (!b || hasBook(sim, id)) return; sim.s.library.torn.push(id); addRelic(sim, 'k_book'); sim.toast('find', `Livro encontrado: “${b.title}”${library(sim) ? '. Falta restaurar' : '. Construa a Biblioteca para restaurar'}`, at, 'book'); sim.once('book'); sim.bus.emit('book', { id, what: 'find' });
}
export function chestStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const q = chestOf(sim, t.poi!); if (!q || q.open) return 'done'; if (!t.phase) { const w = walk(sim, c, q.d, 1.3, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  face(c, q.d); c.anim = 'work'; t.t += dt; if (t.t < LIB.dig) return 'run'; q.open = q.known = true; c.xp.gather += 10; sim.give(LIB.loot[Math.floor(hash01(BOOKS.findIndex((b) => b.id === q.id), sim.def.gen.seed) * LIB.loot.length)]); findBook(sim, q.id, q.d); return 'done';
}
/** O livro que está sendo restaurado: o mais adiantado primeiro. */
export const mending = (sim: Sim): string | null => { const L = sim.s.library; return [...L.torn].sort((a, b) => (L.work[b] ?? 0) - (L.work[a] ?? 0))[0] ?? null; };
export function bookStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const b = sim.b(t.b), id = mending(sim), L = sim.s.library; if (!b || b.state !== 'active' || b.paused || !id) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, b.dir); c.anim = 'work'; c.inside = 0.4; b.status = 'ok'; c.xp.research += dt * 0.7; L.work[id] = (L.work[id] ?? 0) + (dt * sim.skill(c, 'research') * eff) / LIB.mend; if (L.work[id] >= 1) finishBook(sim, id); return 'run';
}
export function finishBook(sim: Sim, id: string) {
  const L = sim.s.library, b = BOOK[id]; if (!b || L.read.includes(id)) return; L.torn = L.torn.filter((x) => x !== id); delete L.work[id]; L.read.push(id); sim.toast('good', `“${b.title}” restaurado. ${b.gain}`, library(sim)?.dir, 'book'); sim.once('book:read'); sim.bus.emit('book', { id, what: 'read' });
  if (L.read.length === BOOKS.length) { sim.give(LIB.all); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: 'completou a Biblioteca perdida' }); sim.once('book:all'); }
}
/** Folga com um livro na mão: quem lê aprende um pouco e sai contente. */
export function readTask(sim: Sim, c: Colonist): Task | null {
  const b = library(sim); if (!b || !sim.s.library.read.length || stage(c) === 'baby' || danger(sim) || c.sick || c.hurt || sim.s.time < (c.readAt ?? 0) || sim.s.colonists.filter((o) => o.task?.kind === 'read').length >= LIB.seats) return null; c.readAt = sim.s.time + LIB.every * (0.8 + hash01(c.id.charCodeAt(0) + c.id.length, Math.floor(sim.s.time)) * 0.6); return { kind: 'read', b: b.id, phase: 0, t: 0 };
}
export function readStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b); if (!b || b.state !== 'active') return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  c.inside = 0.4; c.anim = 'sit'; t.t += dt; c.needs.rest = Math.min(100, c.needs.rest + dt * 0.9); if (t.t < LIB.read) return 'run'; c.joy = Math.max(c.joy ?? 0, sim.s.time + LIB.joy); c.xp.research += LIB.xp * (isKid(c) ? 1.6 : 1); return 'done';
}
/** Uma vez por segundo: baús vistos de perto e livros que chegam por outros caminhos. */
export function updateLibrary(sim: Sim) {
  const s = sim.s; for (const q of s.library.chests) if (!q.known && s.time > 90 && sim.explored[sim.planet.grid.cellAt(q.d)] && s.colonists.some((c) => angle(c.pos, q.d) * R < LIB.near)) { q.known = true; sim.toast('find', 'Um baú enterrado, com cheiro de papel velho', q.d, 'book'); sim.once('book:chest'); }
  if (s.vaults.some((v) => v.open > 0)) findBook(sim, 'party'); if (Object.keys(s.deep).length) findBook(sim, 'currents'); if (s.orbit.junk.length < s.orbit.junk0) findBook(sim, 'omens');
}
export function bookMult(sim: Sim, k: MultKey): number { let m = 1; for (const id of sim.s.library.read) { const q = BOOK[id]?.fx.mult; if (q && q[0] === k) m *= q[1]; } return m; }
export const bookK = (sim: Sim, k: Exclude<keyof BookFx, 'mult'>): number => { const b = sim.s.library.read.map((id) => BOOK[id]?.fx[k]).find((v) => v !== undefined); return b ?? (k === 'charm' ? 0 : 1); };
