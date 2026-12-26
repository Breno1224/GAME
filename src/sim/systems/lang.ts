import { angle, offsetBearing, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { GLYPHS, INSCRIPTIONS, LANG, LETTERS, PLACE_NAME, TWIN, wordsOf, type InscDef } from '../../data/glyphs';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, LangS, Task } from '../state';
import { face, reachOf, walk, type Res } from './colonists';
import { giveBone } from './fossils';
import { knowPart } from './giant';
import { addRelic } from './museum';

/** Língua antiga: pedras escritas, sinais que viram letras e frases que mudam a colônia. */
export const blankLang = (): LangS => ({ key: '', guess: {}, sure: [], stones: [], copied: [], read: [], study: 0 });
export function placeStones(sim: Sim) {
  const P = sim.planet, L = sim.s.lang, rng = new Rng(sim.def.gen.seed + 9090), l = LETTERS.split(''); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (!L.key) L.key = l.join('');
  for (const q of [{ id: TWIN.id, ring: TWIN.ring }, ...INSCRIPTIONS[sim.def.id].filter((x) => x.ring)]) {
    if (L.stones.some((x) => x.id === q.id)) continue; const [a, b] = q.ring!;
    for (let t = 0; t < 900; t++) {
      const slack = 1 + t / 500, d = offsetBearing(P.base, rng.range(0, 6.283), rng.range(a / Math.sqrt(slack), b * Math.sqrt(slack)) / R), c = P.grid.cellAt(d); if (!P.reach[c] || P.steep[c] || P.obst[c] || P.finalDepth(c) > -0.4 || P.slopeIn(d, 2.5) > 0.9 * slack) continue;
      if (P.pois.some((p) => angle(p.dir, d) * R < (p.def.radius ?? 5) + 5) || sim.s.vaults.some((v) => angle(v.d, d) * R < 10) || sim.s.volcanoes.some((v) => angle(v.d, d) * R < 18) || L.stones.some((x) => angle(x.d, d) * R < 15) || sim.s.fossils.sites.some((x) => angle(x.d, d) * R < 7) || sim.s.springs.some((x) => angle(x.d, d) * R < 8)) continue;
      if (sim.s.buildings.some((o) => angle(o.dir, d) * R < BUILDINGS[o.type].radius + 3) || sim.s.nodes.some((n) => n.amount > 0 && Math.abs(n.dir.x - d.x) < 0.04 && angle(n.dir, d) * R < 3) || sim.s.life.gone.some((g) => angle(g.dir, d) * R < 3)) continue;
      L.stones.push({ id: q.id, d: { x: d.x, y: d.y, z: d.z }, known: false }); break;
    }
  }
}
/** Um lugar plano, seco e livre entre duas distâncias da base, longe de tudo o que já existe. */
export function freeSpot(sim: Sim, rng: Rng, [a, b]: [number, number], r: number, others: V3[], ok?: (d: V3) => boolean): V3 | null {
  const P = sim.planet, s = sim.s; for (let t = 0; t < 1200; t++) {
    const slack = 1 + t / 600, d = offsetBearing(P.base, rng.range(0, 6.283), rng.range(a / Math.sqrt(slack), b * Math.sqrt(slack)) / R), c = P.grid.cellAt(d); if (!P.reach[c] || P.steep[c] || P.obst[c] || P.finalDepth(c) > -0.4 || P.slopeIn(d, r + 0.6) > 0.9 * slack || (ok && !ok(d))) continue; const far = (q: V3 | undefined | null, m: number) => !q || angle(q, d) * R > m + r;
    if (P.pois.some((p) => !far(p.dir, (p.def.radius ?? 5) + 3)) || s.vaults.some((v) => !far(v.d, 8)) || s.volcanoes.some((v) => !far(v.d, 16)) || s.lang.stones.some((x) => !far(x.d, 5)) || s.fossils.sites.some((x) => !far(x.d, 5)) || s.springs.some((x) => !far(x.d, 6)) || others.some((x) => !far(x, 14)) || Object.values(s.giant.parts).some((q) => !far(q?.d, 6)) || !far(s.giant.d, 10) || !far(s.sundial.d, 7)) continue;
    if (s.buildings.some((o) => !far(o.dir, BUILDINGS[o.type].radius + 2)) || s.nodes.some((n) => n.amount > 0 && Math.abs(n.dir.x - d.x) < 0.05 && !far(n.dir, 1.2)) || s.life.gone.some((g) => !far(g.dir, 2)) || s.library.chests.some((q) => !far(q.d, 6))) continue; let wet = false; for (const q of P.grid.within(d, (r + 1.5) / R)) if (P.finalDepth(q) > -0.25) { wet = true; break; } if (!wet) return { x: d.x, y: d.y, z: d.z };
  } return null;
}
export const inscOf = (sim: Sim, id: string): InscDef | undefined => INSCRIPTIONS[sim.def.id].find((x) => x.id === id);
export const stoneOf = (sim: Sim, id: string) => sim.s.lang.stones.find((x) => x.id === id);
export const textOf = (sim: Sim, id: string) => (id === TWIN.id ? TWIN.text : inscOf(sim, id)?.text ?? '');
export const glyphOf = (sim: Sim, letter: string) => sim.s.lang.key.indexOf(letter);
/** A frase em sinais, palavra por palavra. */
export const cipher = (sim: Sim, id: string): number[][] => wordsOf(textOf(sim, id)).map((w) => [...w].map((x) => glyphOf(sim, x)));
export const letterAt = (sim: Sim, g: number): string | null => { const L = sim.s.lang; return L.sure.includes(g) ? L.key[g] : L.guess[g] ?? null; };
/** Quantas vezes cada sinal aparece no que já foi copiado: letras comuns aparecem mais. */
export function countOf(sim: Sim): number[] { const n = GLYPHS.map(() => 0); for (const id of sim.s.lang.copied) for (const w of cipher(sim, id)) for (const g of w) n[g]++; return n; }
export const pendingInsc = (sim: Sim) => sim.s.lang.copied.filter((id) => !sim.s.lang.read.includes(id));
export const partOf = (sim: Sim, id: string) => { const all = new Set(cipher(sim, id).flat()); return all.size ? [...all].filter((g) => sim.s.lang.sure.includes(g)).length / all.size : 0; };

/** Escolhe uma letra para um sinal. Palavras certas de três letras ou mais se acendem e ficam. */
export function assign(sim: Sim, g: number, letter: string | null): 'ok' | 'word' | 'read' | 'no' {
  const L = sim.s.lang; if (L.sure.includes(g) || (letter && L.sure.some((x) => L.key[x] === letter))) return 'no'; if (letter) for (const k of Object.keys(L.guess)) if (L.guess[+k] === letter) delete L.guess[+k];
  if (letter) L.guess[g] = letter; else delete L.guess[g]; return check(sim, g);
}
function check(sim: Sim, g?: number): 'ok' | 'word' | 'read' {
  const L = sim.s.lang, right = (x: number) => letterAt(sim, x) === L.key[x]; let out: 'ok' | 'word' | 'read' = 'ok';
  for (const id of pendingInsc(sim)) { const ws = cipher(sim, id), all = ws.every((w) => w.every(right)); for (const w of ws) if ((all || w.length > 2) && w.every(right) && (g === undefined || w.includes(g) || all)) for (const x of w) if (!L.sure.includes(x)) { L.sure.push(x); delete L.guess[x]; out = 'word'; } }
  for (const id of pendingInsc(sim)) if (cipher(sim, id).every((w) => w.every((x) => L.sure.includes(x)))) { solve(sim, id); out = 'read'; } if (out === 'word') sim.bus.emit('lang', { what: 'word' }); return out;
}
/** Um sinal certo, vindo do laboratório ou de uma história. Devolve a letra. */
export function reveal(sim: Sim, by: string): string | null {
  const L = sim.s.lang, pend = pendingInsc(sim), n = GLYPHS.map(() => 0); for (const id of pend.length ? pend : INSCRIPTIONS[sim.def.id].map((x) => x.id)) for (const w of cipher(sim, id)) for (const g of w) n[g]++;
  const g = n.map((v, i) => ({ v, i })).filter((x) => x.v > 0 && !L.sure.includes(x.i)).sort((a, b) => b.v - a.v)[0]?.i; if (g === undefined) return null; const letter = L.key[g]; for (const k of Object.keys(L.guess)) if (L.guess[+k] === letter) delete L.guess[+k]; delete L.guess[g]; L.sure.push(g);
  sim.toast('good', `${by}: um sinal da escrita antiga é a letra ${letter}`, undefined, 'glyph'); check(sim); return letter;
}
export function copy(sim: Sim, id: string) {
  const L = sim.s.lang; if (L.copied.includes(id)) return; L.copied.push(id); const at = stoneOf(sim, id)?.d; if (at) stoneOf(sim, id)!.known = true;
  if (id === TWIN.id) { L.read.push(id); for (const x of new Set(wordsOf(TWIN.text).join(''))) { const g = glyphOf(sim, x); if (!L.sure.includes(g)) { L.sure.push(g); delete L.guess[g]; } } sim.toast('find', 'Pedra de duas vozes: a mesma frase em duas escritas. Primeiras letras aprendidas', at, 'glyph'); sim.once('lang:twin'); }
  else { sim.toast('find', `Inscrição copiada: ${PLACE_NAME[inscOf(sim, id)!.from].toLowerCase()}`, at, 'glyph'); sim.once('lang:copy'); } sim.bus.emit('lang', { what: 'copy', id }); check(sim);
}
function solve(sim: Sim, id: string) {
  const s = sim.s, L = s.lang, D = inscOf(sim, id); if (!D || L.read.includes(id)) return; L.read.push(id); const G = D.gain, at = stoneOf(sim, id)?.d;
  if ('bag' in G) sim.give(G.bag); if ('relic' in G) addRelic(sim, G.relic); if ('bones' in G) for (let i = 0; i < G.bones; i++) giveBone(sim, at); if ('part' in G) knowPart(sim, G.part);
  s.logs.push({ poi: 'lang_' + id, place: 'Escrita antiga', title: `“${D.text}”`, author: PLACE_NAME[D.from], text: D.note, t: Math.round(s.time) }); sim.toast('find', `Decifrado: “${D.text}”`, at, 'glyph'); sim.once('lang:read'); sim.bus.emit('lang', { what: 'read', id });
  if (done(sim) && !s.seen.includes('lang:end')) { s.stats.timeline.push({ t: Math.round(s.time), what: 'leu a última pedra escrita' }); addRelic(sim, 'l_pen'); sim.once('lang:end'); }
}
/** Todas as pedras do campo lidas. */
export const done = (sim: Sim) => INSCRIPTIONS[sim.def.id].every((x) => x.from !== 'stone' || sim.s.lang.read.includes(x.id));
export function langMult(sim: Sim, k: MultKey): number { const L = sim.s.lang; if (!L.read.length) return 1; let m = 1; for (const x of INSCRIPTIONS[sim.def.id]) if ('mult' in x.gain && x.gain.mult === k && L.read.includes(x.id)) m *= x.gain.v; return k === LANG.end.k && done(sim) ? m * LANG.end.v : m; }

export function copyStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const q = stoneOf(sim, t.poi!); if (!q || sim.s.lang.copied.includes(q.id)) return 'done'; if (!t.phase) { const w = walk(sim, c, q.d, 1.5, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  face(c, q.d); c.anim = 'inspect'; t.t += dt; if (t.t < LANG.copy) return 'run'; copy(sim, q.id); c.xp.research += 10; return 'done';
}
/** Bancada: comparar sinais até um deles fazer sentido. */
export const desk = (sim: Sim) => sim.active('lab')[0] ?? sim.active('workshop')[0];
export const whyNoDecode = (sim: Sim): string | null => (!desk(sim) ? 'Construa uma Oficina ou uma Estação de pesquisa' : !pendingInsc(sim).length ? 'Nada copiado esperando leitura' : null);
export function decodeStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const b = sim.b(t.b), L = sim.s.lang; if (!b || b.state !== 'active' || !pendingInsc(sim).length) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  face(c, b.dir); c.anim = t.t % 9 < 6 ? 'inspect' : 'work'; t.t += dt; c.xp.research += dt; L.study += (dt * sim.skill(c, 'research') * eff) / LANG.study; if (L.study >= 1) { L.study = 0; reveal(sim, `${c.name} comparou as cópias`); if (!t.order) return 'done'; } return !t.order && t.t > 45 ? 'done' : 'run';
}
export function updateLang(sim: Sim) {
  const s = sim.s, L = s.lang; for (const q of L.stones) if (!q.known && s.time > 60 && sim.explored[sim.planet.grid.cellAt(q.d)] && s.colonists.some((c) => angle(c.pos, q.d) * R < LANG.near)) { q.known = true; sim.toast('find', q.id === TWIN.id ? 'Uma pedra com duas escritas, lado a lado' : 'Pedra escrita encontrada', q.d, 'glyph'); sim.once('lang:stone'); }
  if (L.copied.length < INSCRIPTIONS[sim.def.id].length + 1) { if (s.vaults.some((v) => v.open > 0)) copy(sim, 'vault'); if (Object.keys(s.deep).length) copy(sim, 'deep'); if (s.moon.done.length) copy(sim, 'moon'); }
}
export type { V3 };
