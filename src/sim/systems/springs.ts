import { angle, clamp, offsetBearing, type V3 } from '../../core/math';
import { Rng, hash01 } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { GEYSER_NAMES, POOL_NAMES, SPRINGS as K } from '../../data/springs';
import { VOLCANO } from '../../data/volcano';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, SpringS, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { danger } from './kids';
import { isKid, stage } from './population';

/** Escolhe os lugares uma vez por partida: em volta dos vulcões, e uma fonte a uma caminhada da vila. */
export function placeSprings(sim: Sim) {
  const P = sim.planet, L = sim.s.springs, rng = new Rng(sim.def.gen.seed + 3131), names = { pool: [...POOL_NAMES].sort(() => rng.next() - 0.5), geyser: [...GEYSER_NAMES].sort(() => rng.next() - 0.5) };
  const put = (k: SpringS['k'], from: V3, a: number, b: number) => { for (let t = 0; t < 500; t++) {
    const d = offsetBearing(from, rng.range(0, 6.283), rng.range(a, b) / R), c = P.grid.cellAt(d); if (!P.reach[c] || P.finalDepth(c) > -0.5 || P.slopeIn(d, K.r) > 1.3 || P.obst[c]) continue;
    if (L.some((q) => angle(q.d, d) * R < 12) || sim.s.volcanoes.some((v) => angle(v.d, d) * R < VOLCANO.radius + 5) || P.pois.some((p) => angle(p.dir, d) * R < (p.def.radius ?? 5) + 6) || sim.s.vaults.some((v) => angle(v.d, d) * R < 13) || sim.s.buildings.some((q) => angle(q.dir, d) * R < BUILDINGS[q.type].radius + 5) || sim.s.nodes.some((n) => n.amount > 0 && Math.abs(n.dir.x - d.x) < 0.05 && angle(n.dir, d) * R < 4.5)) continue;
    L.push({ id: L.length, k, d: { x: d.x, y: d.y, z: d.z }, name: names[k].pop() ?? 'Sem nome', known: false }); return; } };
  put('pool', P.base, ...K.home); for (const v of sim.s.volcanoes) { for (let i = 0; i < K.geysers; i++) put('geyser', v.d, VOLCANO.radius + 6, VOLCANO.radius + 24); for (let i = 0; i < K.pools; i++) put('pool', v.d, VOLCANO.radius + 6, VOLCANO.radius + 28); }
  if (!L.some((q) => q.k === 'geyser')) put('geyser', P.base, 60, 95);
}
/** O miolo da fonte não é chão. */
export function blockSprings(sim: Sim) { for (const q of sim.s.springs) { const P = sim.planet; if (q.k === 'geyser') for (const c of P.grid.within(q.d, 1.1 / R)) P.obst[c]++; } }
export const springNear = (sim: Sim, d: V3, k: SpringS['k'], r: number, seen = true) => { let best: SpringS | null = null, bd = r; for (const q of sim.s.springs) { if (q.k !== k || (seen && !q.known)) continue; const L = angle(q.d, d) * R; if (L < bd) { bd = L; best = q; } } return best; };
export const whyNoSpring = (sim: Sim, type: Building['type'], d: V3): string | null => { for (const q of sim.s.springs) if (angle(q.d, d) * R < BUILDINGS[type].radius + K.r) return q.k === 'pool' ? 'Em cima de uma fonte termal' : 'Em cima de um gêiser'; return type === 'geyserPlant' && !springNear(sim, d, 'geyser', K.plant) ? `Longe de um gêiser (até ${K.plant} m)` : type === 'bath' && !springNear(sim, d, 'pool', K.bath) ? `Longe de uma fonte termal (até ${K.bath} m)` : null; };
/** Força do jato agora, de 0 a 1. Cada gêiser tem o seu relógio. */
export function jetOf(sim: Sim, q: SpringS, t = sim.s.time): number { const P = K.every * (0.8 + hash01(q.id, 5) * 0.5), x = (t + hash01(q.id, 6) * P) % P; return x < K.burst ? Math.sin((x / K.burst) * Math.PI) ** 0.6 : 0; }
export const nextJet = (sim: Sim, q: SpringS) => { const P = K.every * (0.8 + hash01(q.id, 5) * 0.5), x = (sim.s.time + hash01(q.id, 6) * P) % P; return x < K.burst ? 0 : P - x; };
export const geyserPower = (sim: Sim, b: Building) => { const q = springNear(sim, b.dir, 'geyser', K.plant + 1, false); return q ? 1 + K.jet * jetOf(sim, q) : 0; };
/** A viagem do jipe pode revelar uma fonte distante. */
export function showSpring(sim: Sim) { const q = sim.s.springs.find((x) => !x.known && x.k === 'pool') ?? sim.s.springs.find((x) => !x.known); if (q) seen(sim, q); }
function seen(sim: Sim, q: SpringS) { q.known = true; sim.toast('find', q.k === 'pool' ? `Fonte termal: ${q.name}` : `Gêiser: ${q.name}`, q.d, 'steam'); sim.once(q.k === 'pool' ? 'spring' : 'geyser'); }
/** Uma vez por segundo. */
export function updateSprings(sim: Sim) { for (const q of sim.s.springs) if (!q.known && sim.explored[sim.planet.grid.cellAt(q.d)] && (sim.s.time > 260 || sim.s.colonists.some((c) => angle(c.pos, q.d) * R < 12))) seen(sim, q); }

// ------------------------------------------------------------ banho
/** No fim da tarde, quem está cansado e livre vai para a água quente. */
export function soakTask(sim: Sim, c: Colonist): Task | null {
  if (stage(c) === 'baby' || danger(sim) || sim.dayPhase < 0.45 || sim.dayPhase > 0.82 || (c.needs.rest > 82 && !c.hurt) || (c.bath ?? 0) > sim.s.time) return null; const bath = sim.active('bath')[0], q = springNear(sim, bath?.dir ?? c.pos, 'pool', bath ? K.bath + 2 : 40); if (!q || angle(q.d, c.pos) * R > (bath ? 90 : 40)) return null;
  const n = sim.s.colonists.filter((o) => o.task?.kind === 'soak' && o.task.node === q.id).length; if (n >= 6) return null; return { kind: 'soak', node: q.id, dir: offsetBearing(q.d, n * 1.047 + hash01(q.id, 2) * 6, (K.r * 0.62) / R), phase: 0, t: 0 };
}
export function soakStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const q = sim.s.springs.find((x) => x.id === t.node); if (!q) return 'done'; if (!t.phase) { const w = walk(sim, c, t.dir!, 0.4, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, q.d); c.anim = 'soak'; t.t += dt; const n = c.needs, k = sim.active('bath').length ? 1.7 : 1; n.rest = Math.min(100, n.rest + K.rest * k * dt); n.temp = Math.min(100, n.temp + 3 * dt); n.energy = Math.min(100, n.energy + 1.5 * k * dt); c.health = Math.min(100, c.health + k * dt);
  if (t.t < K.soak * (t.order ? 2 : 1)) return 'run'; c.bath = sim.s.time + 300; if (!isKid(c)) c.joy = Math.max(c.joy ?? 0, sim.s.time + 120 * k); sim.once('soak'); return 'done';
}
export const springCharm = (sim: Sim) => { const q = sim.s.springs.filter((x) => x.known && x.k === 'pool' && angle(x.d, sim.planet.base) * R < 70).length; return clamp(q, 0, 2) * 2; };
