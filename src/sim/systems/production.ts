import { floorPower } from './floors';
import { groveK } from './grove';
import { cropTime, harvest } from './soil';
import { RECIPES, BUILDINGS, levelPower, levelSpeed, type Recipe } from '../../data/buildings';
import type { ResId } from '../../data/resources';
import { stopped } from './rescue';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { NODE_YIELD } from './jobs';
import { doseGap } from './health';
import { DISEASE } from '../../data/diseases';
import { sfx } from './seasons';
import { ash, stationAt } from './volcano';
import { addRobot, robotCap } from './robots';
import { hiveRate, pollination } from './hives';
import { SHAPING } from '../../data/shape';
import { watered } from './shape';
import { toStudy } from './fossils';

/** Ciclos guardados na entrada: uns dois minutos e meio de trabalho, para o carregador não viver na estrada. */
export const bufferCycles = (b: Building) => (b.type === 'planetCore' || b.type === 'bioCenter' || b.type === 'robotBay' ? 1 : b.recipe ? Math.min(10, Math.max(4, Math.ceil(150 / RECIPES[b.recipe].time))) : 4);
export const inputRoom = (b: Building, r: ResId, perCycle: number) => Math.max(0, perCycle * bufferCycles(b) - (b.in[r] ?? 0));
export const outputTotal = (b: Building) => Object.values(b.out).reduce((s, n) => s + (n ?? 0), 0);
export const outputCap = (b: Building) => { const rc = b.recipe ? RECIPES[b.recipe] : null; const n = rc ? Object.values(rc.out).reduce((s, x) => s + (x ?? 0), 0) : 0; return Math.max(24, n * 8) * (1 + (b.level - 1) * 0.5); };

/** Limite de estoque definido pelo jogador para o que esta máquina produz. */
/** O limite só impede começar outro ciclo: o que já está na máquina termina, senão ela travaria pela metade. */
export function overLimit(sim: Sim, b: Building): boolean {
  if (b.busy) return false;
  const vx = b.recipe ? RECIPES[b.recipe].vaccine : undefined; if (vx) return doseGap(sim, vx) <= 0;
  if (b.recipe && RECIPES[b.recipe].robot) return sim.s.robots.length >= robotCap(sim);
  if (!b.limit || !b.recipe) return false;
  const outs = b.type === 'drill' ? drillOut(sim, b) : (Object.keys(RECIPES[b.recipe].out) as ResId[]);
  return outs.length > 0 && sim.s.stock[outs[0]] >= b.limit; // o primeiro produto é o principal
}
/** Limites iniciais: a colônia não gasta tudo em um item só. O jogador muda no painel da máquina. */
export const DEFAULT_LIMIT: Partial<Record<Building['type'], number>> = { workshop: 30, sawmill: 60, drill: 90, smelter: 50, factory: 40, refinery: 40, batteryPlant: 24, field: 90, greenhouse: 110, composter: 40, hive: 60 };
export function drillOut(sim: Sim, b: Building): ResId[] { const n = b.node !== undefined && b.node >= 0 ? sim.s.nodes[b.node] : null; return n && n.amount > 0 ? [NODE_YIELD[n.type][0]] : []; }
export const canCycle = (sim: Sim, b: Building): boolean => {
  if (!b.recipe) return false;
  const rc = RECIPES[b.recipe];
  if (rc.minHydro && sim.s.env.hydro < rc.minHydro) return false;
  return (Object.entries(rc.in) as [ResId, number][]).every(([r, n]) => (b.in[r] ?? 0) >= n);
};
export const recipeTime = (sim: Sim, b: Building, rc: Recipe) => rc.time / (sim.speedOf(b) * sim.mult('speed'));

/** Uma máquina tenta trabalhar? (sem considerar energia) */
function wantsToRun(sim: Sim, b: Building): boolean {
  const rc = b.recipe ? RECIPES[b.recipe] : null;
  const def = BUILDINGS[b.type];
  if (b.state !== 'active') return false;
  if (b.paused) { b.status = 'paused'; return false; }
  if (b.hp <= 0) { b.status = 'broken'; return false; }
  if (b.type === 'launchPad') { const f = sim.s.orbit.rocket?.phase === 'fuel'; b.status = f ? 'ok' : 'idle'; return f; }
  if (b.type === 'viveiro') { b.status = 'ok'; const F = sim.s.fossils; return !!F.egg || F.pups.length > 0 || !!toStudy(sim); }
  if (!rc) { b.status = 'ok'; return !!def.use && (!!def.shield || !!def.drones || !!def.boats || !!def.decor || !!def.research || !!def.on || b.type === 'medlab'); }
  if (b.busy) return true;
  if (rc.robot && sim.s.robots.length >= robotCap(sim)) { b.status = 'done'; return sim.s.robots.some((r) => r.task?.kind === 'charge' && r.task.phase === 1 && r.hub === b.id); }
  if (b.type === 'planetCore') { if (sim.s.core.wave >= 1) { b.status = 'done'; return false; } if (!sim.s.core.on) { b.status = 'cond'; return false; } return true; }
  if (outputTotal(b) >= outputCap(b)) { b.status = 'full'; return false; }
  if (overLimit(sim, b)) { b.status = 'limit'; return false; }
  if (b.type === 'drill') {
    if (b.node === undefined || b.node < 0 || sim.s.nodes[b.node].amount <= 0) b.node = sim.depositNear(b.dir);
    if (b.node < 0) { b.status = 'noDeposit'; return false; }
    return true;
  }
  if (rc.species && (sim.s.species[rc.species] ?? 0) >= 1) { b.status = 'done'; return false; }
  if (rc.minHydro && sim.s.env.hydro < rc.minHydro) { b.status = 'cond'; return false; }
  if (!canCycle(sim, b)) { b.status = 'noInput'; return false; }
  return true;
}
export function demandOf(sim: Sim, b: Building): number {
  const def = BUILDINGS[b.type];
  if (!def.use || b.state !== 'active') return 0;
  const rc = b.recipe ? RECIPES[b.recipe] : null;
  if (b.type === 'medlab') return !b.paused && b.hp > 0 ? def.use * levelPower(b.level) * floorPower(b) * (sim.s.colonists.some((c) => c.task?.b === b.id && c.task.phase === 1) ? 1 : 0.1) : 0;
  if (!wantsToRun(sim, b)) return 0;
  // Bancadas só gastam enquanto alguém trabalha nelas.
  if ((rc?.manual || (def.research && !def.drones && b.type !== 'workshop')) && !sim.s.colonists.some((c) => c.task?.b === b.id && c.task.phase === 1)) return def.use * 0.1;
  return def.use * levelPower(b.level) * floorPower(b);
}

export function startCycle(b: Building) {
  const rc = RECIPES[b.recipe!];
  for (const [r, n] of Object.entries(rc.in) as [ResId, number][]) { b.in[r] = (b.in[r] ?? 0) - n; if (b.in[r]! <= 0) delete b.in[r]; }
  b.busy = true; b.cycle = 0;
}
export function endCycle(sim: Sim, b: Building) {
  const rc = RECIPES[b.recipe!];
  b.busy = false; b.cycle = 0;
  const put = (r: ResId, n: number) => { b.out[r] = (b.out[r] ?? 0) + n; sim.count('produced', r, n); };
  if (b.type === 'drill') {
    const n = b.node !== undefined && b.node >= 0 ? sim.s.nodes[b.node] : null;
    if (n && n.amount > 0) { n.amount--; put(NODE_YIELD[n.type][0], 1); if (n.amount <= 0) sim.nodeGone(b.node!); }
  } else { const crop = b.type === 'field' ? harvest(sim, b, rc.out) : null; for (const [r, n] of Object.entries(crop?.out ?? rc.out) as [ResId, number][]) {
    let k = n;
    if (b.type === 'field') k = Math.max(1, Math.round(n * crop!.k * sim.mult('crop') * (r === 'food' ? sfx(sim, 'yield') : 1) * (1 + 0.15 * sim.s.wild.insect) * (0.8 + 0.7 * Math.min(1, sim.s.env.soil / 60)) * levelSpeed(b.level) * pollination(sim, b) * (watered(sim, b.id, b.dir) ? SHAPING.field : 1)));
    else if (b.type === 'greenhouse') { const q = n * pollination(sim, b); k = Math.floor(q) + (q % 1 > 0 && sim.rng.chance(q % 1) ? 1 : 0); }
    put(r, k);
  } }
  if (rc.vaccine) { sim.s.health.dis[rc.vaccine].doses += rc.doses ?? 1; sim.toast('info', `${rc.doses} doses prontas: ${DISEASE[rc.vaccine].name}`, b.dir, 'cross'); }
  if (rc.robot) addRobot(sim, b);
  if (rc.species) { sim.s.species[rc.species] = 1; sim.bus.emit('species', { id: rc.species }); sim.once('species:' + rc.species); }
  sim.bus.emit('cycle', { b });
}

export function updateProduction(sim: Sim, dt: number) {
  for (const b of sim.s.buildings) {
    if (b.state !== 'active') continue;
    if (b.fire || b.wet) if (stopped(b)) { b.run = 0; b.status = b.fire ? 'fire' : 'wet'; continue; }
    const def = BUILDINGS[b.type], rc = b.recipe ? RECIPES[b.recipe] : null;
    if (def.gen) { b.run = b.pw; continue; }
    if (!rc) { b.run = def.use ? (wantsToRun(sim, b) ? b.pw : 0) : 0; if (def.use && !b.paused && b.pw < 0.5) b.status = 'noPower'; continue; }
    if (b.type === 'field') { growField(sim, b, rc, dt); continue; }
    if (rc.manual) { // avança pelas mãos do operador, em colonists.ts
      const op = sim.s.colonists.some((c) => c.task?.b === b.id && (c.task.kind === 'operate' || c.task.kind === 'study') && c.task.phase === 1);
      b.run = op ? 1 : 0; if (op && b.type === 'medlab') { b.status = b.pw < 0.05 ? 'noPower' : 'ok'; continue; }
      if (b.paused) b.status = 'paused'; else if (!op) b.status = overLimit(sim, b) ? 'limit' : outputTotal(b) >= outputCap(b) ? 'full' : canCycle(sim, b) || b.busy ? 'noStaff' : 'noInput';
      continue;
    }
    if (!wantsToRun(sim, b)) { b.run = 0; continue; }
    const pw = def.use ? b.pw : b.type === 'hive' ? hiveRate(sim, b) : b.type === 'mangrove' ? 0.12 + 0.88 * groveK(b) : 1;
    if (pw < 0.05) { b.status = def.use ? 'noPower' : 'idle'; b.run = 0; continue; }
    if (!b.busy && rc.robot && overLimit(sim, b)) { b.status = 'done'; b.run = pw; continue; } // só recarregando
    if (!b.busy) startCycle(b);
    b.status = 'ok'; b.run = pw;
    b.cycle += (dt / recipeTime(sim, b, rc)) * pw;
    sim.s.stats.run[b.type] = (sim.s.stats.run[b.type] ?? 0) + dt * pw;
    if (def.heal) heal(sim, b, rc, dt * pw);
    if (b.cycle >= 1 && b.type !== 'planetCore') endCycle(sim, b);
  }
}
/** Regeneração local: a intensidade cresce com o tempo de operação, até o teto do estágio de vegetação. */
function heal(sim: Sim, b: Building, rc: Recipe, dt: number) {
  const max = Math.min(rc.veg ?? 0.35, Math.max(sim.vegStage, 0.2));
  if (max > b.healMax) b.healMax = max;
  if (b.heal < b.healMax) b.heal = Math.min(b.healMax, b.heal + dt * 0.0042 * sim.speedOf(b) * sim.mult('regen'));
}
function growField(sim: Sim, b: Building, rc: Recipe, dt: number) {
  b.run = b.stage === 'growing' ? 1 : 0;
  b.status = b.paused ? 'paused' : b.stage === 'growing' ? 'ok' : b.stage === 'ready' ? 'noStaff' : canCycle(sim, b) ? 'noStaff' : 'noInput';
  if (b.stage !== 'growing') return;
  if (sim.ice && !sim.ice.soft(b.dir)) { b.status = 'cond'; b.run = 0; return; } // o chão voltou a congelar
  const heat = (sim.eventPower('heatwave') > 0.3 || sim.eventPower('acid') > 0.3 || sim.eventPower('blizzard') > 0.3 ? 0.35 : 1) * sfx(sim, 'crop') * (1 - 0.5 * ash(sim));
  b.cycle = Math.min(1, b.cycle + (dt / (rc.time * cropTime(sim, b))) * heat * levelSpeed(b.level) * (sim.daylight > 0 ? 1.15 : 0.7));
  heal(sim, b, { ...rc, veg: 0.3 }, dt * 0.6);
  if (b.cycle >= 1) b.stage = 'ready';
}
