import { angle, offsetBearing, type V3 } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import type { ResId } from '../../data/resources';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, Task } from '../state';
import { deposit, face, walk, type Res } from './colonists';
import { rollRelic } from './museum';
import { NODE_YIELD } from './jobs';
import { isKid, stage } from './population';

const HARM = ['sandstorm', 'acid', 'lightning', 'meteors', 'flare', 'blizzard', 'eruption'];
export const danger = (sim: Sim) => sim.s.events.active.some((e) => e.warn < 6 && HARM.includes(e.id));
/** O centro da vida das crianças: a moradia mais próxima. */
function homeOf(sim: Sim, c: Colonist): Building {
  let best = sim.s.buildings[0], bd = 1e9;
  for (const b of sim.s.buildings) if (b.state === 'active' && BUILDINGS[b.type].beds) { const d = angle(b.dir, c.pos) + (b.type === 'capsule' ? 0.12 : 0); if (d < bd) { bd = d; best = b; } }
  return best;
}
function spotNear(sim: Sim, d: V3, r0: number, r1: number): V3 | null {
  const P = sim.planet, fill = sim.s.env.hydro / 100;
  for (let k = 0; k < 10; k++) { const q = offsetBearing(d, sim.rng.range(0, 6.283), sim.rng.range(r0, r1) / R), c = P.grid.cellAt(q); if (P.passable(c, fill) && P.depth(c, fill) < 0.05) return q; }
  return null;
}
export function strollTask(sim: Sim, c: Colonist): Task | null { const d = spotNear(sim, sim.planet.base, 6, 15); void c; return d ? { kind: 'stroll', dir: d, phase: 0, t: 0 } : null; }

/** O que uma criança resolve fazer: brincar, juntar-se às outras ou catar alguma coisa pequena. */
export function kidNext(sim: Sim, c: Colonist): Task | null {
  const g = sim.rng, home = homeOf(sim, c), r = BUILDINGS[home.type].radius + 1.2, baby = stage(c) === 'baby';
  if (!baby && g.chance(0.4)) { const n = trinket(sim, c, home.dir); if (n >= 0) return { kind: 'pickup', node: n, phase: 0, t: 0 }; }
  const pals = baby ? [] : sim.s.colonists.filter((o) => o !== c && stage(o) === 'child' && o.task?.kind === 'play' && angle(o.pos, home.dir) * R < 26);
  const park = baby ? undefined : sim.s.buildings.filter((b) => (b.type === 'playground' || b.type === 'fountain') && b.state === 'active' && angle(b.dir, home.dir) * R < 45).sort((a, b) => (a.type === 'playground' ? 0 : 1) - (b.type === 'playground' ? 0 : 1))[0];
  const at = park && g.chance(0.6) ? spotNear(sim, park.dir, BUILDINGS[park.type].radius + 0.6, BUILDINGS[park.type].radius + 2.6) : pals.length && g.chance(0.55) ? spotNear(sim, g.pick(pals).pos, 1.4, 2.6) : spotNear(sim, home.dir, r, r + (baby ? 3.5 : 13));
  if (!at) return null;
  const how = baby ? (g.chance(0.6) ? 'sit' : 'crawl') : g.pick(['ball', 'ball', 'jump', 'jump', 'sit', 'wave'] as const);
  return { kind: 'play', dir: at, how, dur: g.range(7, baby ? 20 : 14), phase: 0, t: 0 };
}
/** Coisas pequenas ao alcance: gravetos, fibras, pedrinhas, sucata miúda. */
function trinket(sim: Sim, c: Colonist, home: V3): number {
  const l: number[] = [];
  sim.s.nodes.forEach((n, i) => { if (n.amount >= 2 && ['bush', 'tree', 'rock', 'scrap', 'soil'].includes(n.type) && Math.abs(n.dir.x - home.x) < 0.2 && sim.explored[n.cell] && angle(n.dir, home) * R < 28 && NODE_YIELD[n.type].some((r) => sim.s.stock[r] < sim.capOf(r))) l.push(i); });
  void c; return l.length ? sim.rng.pick(l) : -1;
}
export function play(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  if (t.phase === 0) {
    const w = walk(sim, c, t.dir!, 0.6, dt); if (w === 'blocked') return 'fail';
    if (stage(c) === 'baby' && c.anim === 'walk') c.anim = 'crawl';
    if (w === 'there') t.phase = 1; return 'run';
  }
  c.anim = t.how ?? 'jump'; if (c.anim === 'crawl') c.anim = 'sit';
  t.t += dt;
  // Olha para quem estiver brincando por perto.
  if (Math.floor(t.t / 2) !== Math.floor((t.t - dt) / 2)) { const o = sim.s.colonists.find((x) => x !== c && isKid(x) && angle(x.pos, c.pos) * R < 4); if (o) face(c, o.pos); }
  return t.t > (t.dur ?? 8) ? 'done' : 'run';
}
/** Vai até a coisa, agacha, guarda no bolso e leva ao depósito. */
export function pickUp(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const n = sim.s.nodes[t.node!];
  if (t.phase === 0) { if (n.amount < 2) return 'done'; const w = walk(sim, c, n.dir, 1.7, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  if (t.phase === 1) {
    c.anim = 'pick'; face(c, n.dir); t.t += dt; if (t.t < 2.6) return 'run';
    for (let k = 0; k < 2 && n.amount >= 2; k++) { const y = NODE_YIELD[n.type], r = y[n.k++ % y.length] as ResId; n.amount--; c.inv[r] = (c.inv[r] ?? 0) + 1; sim.count('gathered', r, 1); sim.bus.emit('gained', { res: r, n: 1, dir: n.dir }); }
    rollRelic(sim, 'kids'); t.phase = 2; return 'run';
  }
  return deposit(sim, c, dt);
}
