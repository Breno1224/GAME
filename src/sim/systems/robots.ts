import { angle, moveAlong, offsetBearing, tangentTo } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { GROW, PEOPLE } from '../../data/people';
import { ROBOT, ROBOT_IDS, ROBOT_NAMES, ROBOT_ROLES, type RobotRole } from '../../data/robots';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, JobCat, Robot, Task } from '../state';
import { bagN, pickJob } from './jobs';
import { plantable, reachOf, run, walk } from './colonists';
import { riding } from './cable';

export const isRobot = (c: Colonist): c is Robot => (c as Robot).bat !== undefined;
export const robotCap = (sim: Sim) => Math.min(ROBOT.max, sim.active('robotBay').reduce((n, b) => n + ROBOT.cap + (b.level - 1) * ROBOT.capLevel, 0));
const PRIO0: Record<JobCat, number> = { build: 0, haul: 0, craft: 0, research: 0, farm: 0, gather: 0, repair: 0, health: 0 };

export function setRobotRole(r: Robot, mode: RobotRole) { r.mode = mode; r.prio = { ...PRIO0, ...ROBOT_ROLES[mode].prio }; r.role = ROBOT_ROLES[mode].name; r.queue = []; if (r.task && r.task.kind !== 'charge' && r.task.kind !== 'deposit') { r.task = null; r.path = undefined; r.pathKey = undefined; } }
/** Um robô sai da oficina. Sem escolha do jogador, assume a função que ninguém tem ainda. */
export function addRobot(sim: Sim, b: Building, mode?: RobotRole): Robot {
  const s = sim.s, at = moveAlong(b.dir, tangentTo(b.dir, sim.planet.base), reachOf(b) / R), used = new Set(s.robots.map((r) => r.name)), n = s.nextId++;
  const base = sim.blank(`r${n}`, ROBOT_NAMES.find((x) => !used.has(x)) ?? `R-${n}`, at);
  const r: Robot = { ...base, look: { ...PEOPLE.alex.look }, apt: { build: ROBOT.skill, craft: ROBOT.skill, gather: ROBOT.skill, research: 0.1, farm: ROBOT.skill }, grow: GROW, hub: b.id, mode: 'carry', bat: 100, needs: { food: 100, water: 100, rest: 100, energy: 100, temp: 100 } };
  const need = ROBOT_IDS.map((k) => ({ k, n: s.robots.filter((q) => q.mode === k).length })).sort((a, c) => a.n - c.n)[0].k;
  setRobotRole(r, mode ?? need); s.robots.push(r);
  s.stats.timeline.push({ t: Math.round(s.time), what: `montou ${r.name}, robô ajudante` });
  sim.toast('good', `${r.name} está pronto: função ${ROBOT_ROLES[r.mode].name.toLowerCase()}`, at, 'robot'); sim.once('robot'); sim.bus.emit('robot', { id: r.id });
  return r;
}
export function dropRobot(sim: Sim, r: Robot) { sim.give(r.inv); sim.s.robots = sim.s.robots.filter((x) => x !== r); sim.addStock('parts', 4); sim.addStock('electronics', 3); }
function bay(sim: Sim, r: Robot): Building | undefined { const own = sim.b(r.hub); if (own?.state === 'active') return own; const b = sim.active('robotBay').sort((a, c) => angle(a.dir, r.pos) - angle(c.dir, r.pos))[0]; if (b) r.hub = b.id; return b; }
/** Sem lavoura para cuidar, planta mudas em volta da base. */
function sapling(sim: Sim, r: Robot): Task | null {
  const s = sim.s; if (r.mode !== 'plant' || s.stock.seeds < 16 || s.stock.water < 22 || s.plants.length >= ROBOT.plants) return null;
  for (let k = 0; k < 6; k++) {
    const d = offsetBearing(sim.planet.base, sim.rng.range(0, 6.283), sim.rng.range(10, 44) / R), c = sim.planet.grid.cellAt(d);
    if (sim.planet.finalDepth(c) > -0.2 || sim.planet.obst[c] || sim.planet.steep[c] || !plantable(sim, d)) continue;
    if (s.plants.some((p) => angle(p.d, d) * R < 5.5) || s.buildings.some((b) => angle(b.dir, d) * R < BUILDINGS[b.type].radius + 1.6)) continue;
    return { kind: 'plant', dir: d, phase: 0, t: 0 };
  }
  return null;
}
function charge(sim: Sim, r: Robot, t: Task, dt: number): 'run' | 'done' | 'fail' {
  const b = bay(sim, r); if (!b) return 'fail';
  if (t.phase === 0) { const w = walk(sim, r, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  r.anim = 'rest'; const pw = b.paused || b.hp <= 0 ? 0 : b.pw; if (pw > 0.05) { r.bat = Math.min(100, r.bat + (100 / ROBOT.charge) * dt * pw * sim.speedOf(b)); b.status = 'ok'; }
  return r.bat >= 99.5 ? 'done' : 'run';
}
export function updateRobots(sim: Sim, dt: number) {
  for (const r of sim.s.robots) {
    if (r.via?.ph === 2 && riding(sim, r)) continue;
    r.health = 100; r.down = 0; if (r.retry && r.retry > 0) r.retry -= dt;
    const busy = r.task && r.task.kind !== 'charge'; if (busy) r.bat = Math.max(0, r.bat - (100 / ROBOT.work) * dt);
    if (r.bat <= 0 && r.task?.kind !== 'charge') { r.task = { kind: 'charge', phase: 0, t: 0 }; r.path = undefined; r.pathKey = undefined; }
    if (!r.task) {
      r.anim = 'idle'; r.idle += dt;
      if (bagN(r.inv) > 0) r.task = { kind: 'deposit', phase: 0, t: 0 };
      else if (r.bat < ROBOT.low || (r.bat < 70 && r.idle > 4)) r.task = { kind: 'charge', phase: 0, t: 0 };
      else if (r.queue.length) r.task = r.queue.shift()!;
      else if (!(r.retry && r.retry > 0) && Math.floor(r.idle / 0.8) !== Math.floor((r.idle - dt) / 0.8)) r.task = pickJob(sim, r) ?? (r.idle > 3 ? sapling(sim, r) : null);
      if (!r.task) continue;
    }
    r.idle = 0;
    const t = r.task, res = t.kind === 'charge' ? charge(sim, r, t, dt) : run(sim, r, t, dt);
    if (res !== 'run' && r.task === t) { if (res === 'fail') r.retry = 2; r.task = null; r.path = undefined; r.pathKey = undefined; }
  }
}
