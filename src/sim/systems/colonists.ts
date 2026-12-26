import { bookStep, chestStep, readStep, readTask } from './library';
import { dialStep } from './sundial';
import { haven, lensStep, raiseStep } from './lens';
import { homeRest } from './homes';
import { floorSpeed, floorView } from './floors';
import { gazeStep, gazeTask } from './wonders';
import { FROST } from '../../data/waters';
import { iced, skateNow, skateStep } from './frost';
import { sowCrop, tendStep } from './soil';
import { paddleTask } from './canoe';
import { angle, clamp, moveAlong, tangentTo, type V3 } from '../../core/math';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import { BUILDINGS, RECIPES } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, NeedKey, SkillKey, Task } from '../state';
import { bagKg, bagN, carryKg, NODE_TIME, NODE_YIELD, pack, pickJob, siteMissing, siteReady, wants } from './jobs';
import { canCycle, endCycle, outputCap, outputTotal, overLimit, startCycle } from './production';
import { addResearch, labFor } from './research';
import { openScene } from './exploration';
import { STAGE } from '../../data/people';
import { DISEASE } from '../../data/diseases';
import { eats, isKid, stage } from './population';
import { addStudy, studyTarget, vaccinate, vaccineFor } from './health';
import { danger, kidNext, pickUp, play, strollTask } from './kids';
import { sfx } from './seasons';
import { comfort } from './decor';
import { iceLock } from './ice';
import { isRobot } from './robots';
import { ROBOT } from '../../data/robots';
import { board, planRide, riding } from './cable';
import { aboardStep, boardTask } from './balloon';
import { greetTask } from './legends';
import { HONEY } from './hives';
import { joy, partyStep, partyTask } from './feast';
import { diveTask } from './sub';
import { enterTask } from './vaults';
import { HURT } from '../../data/jeep';
import { FAMILY } from '../../data/family';
import { chatStep, chatTask, did, learning, lessonStep, lessonTask, traitTire, traitWalk } from './social';
import { attendStep, attendTask, happy } from './family';
import { dressStep, dressTask, sewStep, wearFx } from './clothes';
import { pace } from './council';
import { digStep, fossilStep } from './fossils';
import { shapeStep } from './shape';
import { soakStep, soakTask } from './springs';
import { snowSlow } from './poles';
import { flareProof, shielded } from './shield';
import { tripTask } from './jeep';
import { LIFE } from '../../data/life';
import { collapse, critStep, grieving, listenStep, storyStep, storyTask } from './life';
import { followStep, meetStep, pilotStep } from './pilot';
import { copyStep, decodeStep } from './lang';
import { mendStep, unearthStep } from './giant';
import { aidStep, callPace, douseStep, drillStep, lostStep, pumpStep, seekStep } from './rescue';

const WALK = 4.5;
export type Res = 'run' | 'done' | 'fail';

/** Eficiência conforme a pior necessidade, a saúde e a doença que a pessoa carrega. */
export function efficiency(c: Colonist): number {
  if (isRobot(c)) return 1;
  const n = Math.min(c.needs.food, c.needs.water, c.needs.energy, c.needs.rest, c.needs.temp);
  return (0.45 + 0.55 * clamp(n / 35) * clamp(0.5 + c.health / 120)) * (c.sick ? DISEASE[c.sick.id].slow : 1) * (c.sweet ? HONEY.work : 1) * (c.pal ?? 1) * (c.hurt ? HURT[c.hurt.id].work : 1);
}

export function updateColonists(sim: Sim, dt: number) {
  for (const c of sim.s.colonists) {
    if (c.crit) { critStep(sim, c, dt); continue; }
    needs(sim, c, dt);
    if (c.down > 0) { recover(sim, c, dt); continue; }
    if (c.aboard !== undefined) { aboardStep(c); continue; }
    if (c.via?.ph === 2 && riding(sim, c)) continue;
    if (c.lost) { lostStep(sim, c, dt); continue; }
    if (sim.pilot?.id === c.id) { pilotStep(sim, c, dt); continue; }
    if (c.inside > 0) c.inside = Math.max(0, c.inside - dt);
    if (c.retry && c.retry > 0) c.retry -= dt;
    // Autocuidado interrompe qualquer coisa quando a necessidade é urgente.
    if (c.task?.kind !== 'care' && c.task?.kind !== 'meet' && needsCare(sim, c, false)) startCare(sim, c);
    if (c.task?.kind === 'stroll' && Math.floor(c.task.t) !== Math.floor((c.task.t += dt))) { const j = c.queue.shift() ?? pickJob(sim, c); if (j) { c.task = j; c.path = undefined; c.pathKey = undefined; } }
    if (!c.task) next(sim, c, dt);
    if (!c.task) { c.anim = 'idle'; c.idle += dt; continue; }
    c.idle = 0;
    const t = c.task, res = run(sim, c, t, dt);
    if (res !== 'run' && c.task === t) {
      if (res === 'fail') c.retry = 1.5;
      c.task = null; c.path = undefined; c.pathKey = undefined;
    }
  }
}

function next(sim: Sim, c: Colonist, dt: number) {
  if (bagN(c.inv) > 0) { c.task = { kind: 'deposit', phase: 0, t: 0 }; return; }
  if (sim.s.feast.on && (c.task = partyTask(sim, c))) return;
  if (sim.s.family.on && (c.task = attendTask(sim, c))) return;
  if (c.queue.length) { c.task = c.queue.shift()!; return; }
  if (c.retry && c.retry > 0) return;
  // Reavalia com folga: escolher tarefa é barato, mas não precisa ser a cada passo.
  if (c.idle > 0 && Math.floor(c.idle / 0.5) === Math.floor((c.idle - dt) / 0.5)) return;
  if (needsCare(sim, c, true)) { startCare(sim, c); return; }
  if (sim.s.health.auto) { const v = vaccineFor(sim, c), lab = v ? sim.active('medlab')[0] : undefined; if (v && lab) { c.task = { kind: 'vaccine', b: lab.id, poi: v, phase: 0, t: 0 }; return; } }
  if ((c.task = dressTask(sim, c) ?? lessonTask(sim, c) ?? gazeTask(sim, c) ?? skateNow(sim, c) ?? soakTask(sim, c) ?? readTask(sim, c))) return;
  // No fim do dia a conversa vem antes do trabalho; no resto, só quando não há o que fazer.
  if (sim.dayPhase > 0.56 && sim.dayPhase < 0.8 && (c.task = storyTask(sim, c) ?? (sim.dayPhase > 0.6 ? chatTask(sim, c) : null))) return;
  c.task = isKid(c) ? kidNext(sim, c) : pickJob(sim, c) ?? chatTask(sim, c);
  // Sem nada para fazer, dá uma volta pela base em vez de congelar no lugar.
  if (!c.task && c.idle > 7) c.task = strollTask(sim, c);
}

// ---------------------------------------------------------------- necessidades
function needs(sim: Sim, c: Colonist, dt: number) {
  const n = c.needs, ill = c.sick ? DISEASE[c.sick.id].needs : {}, k = sim.def.needsRate * eats(c), busy = c.anim !== 'idle' && c.anim !== 'rest', out = c.inside <= 0, cozy = 1 - 0.16 * comfort(sim);
  const dec = (key: NeedKey, mins: number) => { n[key] = Math.max(0, n[key] - (100 / (mins * 60)) * dt * k * (ill[key] ?? 1)); };
  if (c.sweet) c.sweet = Math.max(0, c.sweet - dt);
  if (c.anim !== 'rest') {
    dec('food', 17 / cozy); dec('water', (sim.eventPower('heatwave') > 0 ? 7 : 11.5) / sfx(sim, 'thirst') / wearFx(c, 'thirst')); dec('rest', (busy ? 14 : 19) / cozy / traitTire(c));
    if (busy) dec('energy', c.anim === 'walk' ? 17 : 10); else n.energy = Math.min(100, n.energy + dt * 1.6);
  }
  if (out && haven(sim, c.pos)) { n.temp = Math.min(100, n.temp + dt * 1.2); n.energy = Math.min(100, n.energy + dt * 0.4); } else if (out) {
    const T = sim.ambientAt(c.pos), hot = T - 34, cold = 4 - T;
    const stress = Math.max(hot, cold);
    if (stress > 0) n.temp = Math.max(0, n.temp - dt * stress * 0.0135 * k * sim.mult('cold') * wearFx(c, cold > hot ? 'cold' : 'heat')); else n.temp = Math.min(100, n.temp + dt * 1.2);
    if (sim.storm > 0.2 && !shielded(sim, c.pos)) { const w = 0.12 * wearFx(c, 'storm'); n.water = Math.max(0, n.water - dt * w); n.energy = Math.max(0, n.energy - dt * w); }
    const rad = radAt(sim, c.pos);
    if (rad > 45) c.health = Math.max(0, c.health - dt * (rad - 45) * 0.012);
  }
  const zero = (Object.keys(n) as NeedKey[]).filter((q) => n[q] <= 0).length;
  if (zero) c.health = Math.max(0, c.health - dt * 0.55 * zero);
  else if (c.health < 100) c.health = Math.min(100, c.health + dt * (out ? 0.12 : 1.4) * sim.nurse);
  if (c.health <= 0 && c.down <= 0) {
    const grave = collapse(sim, c); if (!grave) c.down = 28; c.anim = 'down'; c.queue = []; c.task = null; c.path = undefined; c.inv = {}; c.via = undefined; c.up = undefined;
    if (grave) { sim.toast('bad', `${c.name} está em estado grave! Alguém precisa chegar logo.`, c.pos, 'band'); sim.once('crit'); } else sim.toast('bad', `${c.name} desmaiou. A cápsula ativou o resgate de emergência.`, c.pos);
  }
}
/** Radiação sentida no ponto: média global mais zonas contaminadas. */
export function radAt(sim: Sim, d: V3): number {
  const P = sim.planet, z = sim.def.look.contam * P.contam[P.grid.cellAt(d)];
  return sim.s.env.rad * (0.35 + z * 1.1) + (sim.eventPower('flare') > 0 && !flareProof(sim, d) ? sim.eventPower('flare') * 30 : 0);
}
function recover(sim: Sim, c: Colonist, dt: number) {
  c.down -= dt; c.anim = 'down';
  if (c.down > 0) return;
  const cap = sim.s.buildings.find((b) => b.type === 'capsule')!;
  c.pos = moveAlong(cap.dir, tangentTo(cap.dir, c.pos), (BUILDINGS.capsule.radius + 1.6) / R);
  c.health = 55; for (const k of Object.keys(c.needs) as NeedKey[]) c.needs[k] = Math.max(c.needs[k], 45);
  c.anim = 'idle';
}
function needsCare(sim: Sim, c: Colonist, relaxed: boolean): boolean {
  if (isKid(c) && danger(sim)) return true; // criança não fica na tempestade
  if (relaxed && c.sick && (c.health < 65 || sim.active('medlab').length)) return true;
  const n = c.needs, s = sim.s.stock, lim = relaxed ? 48 : 22;
  return (n.food < lim && s.food >= 1) || (n.water < lim && s.water >= 1) || n.energy < (relaxed ? 40 : 14) || n.rest < (relaxed ? 40 : 14) || n.temp < (relaxed ? 46 : 20) || c.health < (relaxed ? 60 : 30);
}
function startCare(sim: Sim, c: Colonist) {
  // A tarefa interrompida volta para o começo da fila.
  if (c.task && c.task.kind !== 'deposit' && c.task.order) c.queue.unshift({ ...c.task, phase: 0, t: 0 });
  const best = restPlace(sim, c);
  c.path = undefined; c.pathKey = undefined;
  c.task = best ? { kind: 'care', b: best.id, phase: 0, t: 0 } : null;
}

/** Onde descansar: perto, sem lotar; doentes vão para o laboratório médico. */
export function restPlace(sim: Sim, c: Colonist): Building | undefined {
  let best: Building | undefined, bs = 1e9;
  for (const b of sim.s.buildings) if (BUILDINGS[b.type].rest && b.state === 'active' && !b.fire && (b.type !== 'medlab' || c.sick)) {
    let d = angle(b.dir, c.pos) * R + (b.type === 'capsule' ? 22 : b.type === 'medlab' ? -80 : 0) - (c.home === b.id ? 14 : 0);
    for (const o of sim.s.colonists) if (o !== c && o.task?.kind === 'care' && o.task.b === b.id) d += 5;
    if (d < bs) { bs = d; best = b; }
  }
  return best;
}

// ---------------------------------------------------------------- movimento
export function walk(sim: Sim, c: Colonist, to: V3, reach: number, dt: number): 'moving' | 'there' | 'blocked' {
  const key = `${to.x.toFixed(4)},${to.y.toFixed(4)},${to.z.toFixed(4)},${reach.toFixed(1)}`, fill = sim.s.env.hydro / 100;
  if (angle(c.pos, to) * R <= reach) { c.path = undefined; c.pathKey = undefined; c.via = undefined; face(c, to); return 'there'; }
  if (c.via && c.via.key !== key) c.via = undefined;
  if (c.via) { // vai até a estação, espera a cabine e deixa o cabo fazer o resto
    const st = sim.b(c.via.from); if (!st) { c.via = undefined; return 'moving'; } if (c.via.ph === 1) { board(sim, c); return 'moving'; }
    const w = go(sim, c, st.dir, reachOf(st), dt, key + '*', false); if (w === 'there' && c.via) c.via.ph = 1; else if (w === 'blocked') c.via = undefined; return 'moving';
  }
  return go(sim, c, to, reach, dt, key, true);
}
function go(sim: Sim, c: Colonist, to: V3, reach: number, dt: number, key: string, ride: boolean): 'moving' | 'there' | 'blocked' {
  const fill = sim.s.env.hydro / 100; if (angle(c.pos, to) * R <= reach) { c.path = undefined; c.pathKey = undefined; face(c, to); return 'there'; }
  if (c.pathKey !== key || c.navV !== sim.navV || !c.path) {
    if (sim.routes <= 0) { c.anim = 'idle'; return 'moving'; } // poucas rotas por passo: com muita gente, a conta se espalha
    sim.routes--; c.path = sim.nav.find(c.pos, to, reach, fill, sim.navV); c.pathKey = key; c.navV = sim.navV;
    if (ride && sim.s.lines.length && planRide(sim, c, to, reach, c.path, key)) { c.path = undefined; c.pathKey = undefined; return 'moving'; }
  }
  if (!c.path) return 'blocked';
  if (!c.path.length) { c.path = undefined; c.pathKey = undefined; return 'there'; }
  const P = sim.planet, cell = P.grid.cellAt(c.pos), wet = iced(sim, cell) ? FROST.walk : P.depth(cell, fill) > 0.05 ? 0.62 : 1;
  const load = 1 - 0.18 * clamp(bagKg(c.inv) / carryKg(sim, c));
  let step = (isRobot(c) ? ROBOT.walk * (c.bat <= 0 ? 0.35 : 1) : 1) * (sim.paved.size && sim.paved.has(cell) ? 1.3 : 1) * WALK * STAGE[stage(c)].walk * traitWalk(c) * (c.hurt ? HURT[c.hurt.id].walk : 1) * snowSlow(sim, c.pos) * callPace(sim, c) * (0.6 + 0.4 * efficiency(c)) * wet * load * (1 - 0.28 * clamp(sim.eventPower('sandstorm') + sim.eventPower('blizzard'))) * dt;
  sim.s.stats.walked += step;
  c.anim = bagN(c.inv) ? 'carry' : 'walk';
  while (step > 0 && c.path.length) {
    const p = c.path[0], d = angle(c.pos, p) * R;
    if (d <= step + 1e-4) { if (d > 1e-3) c.fwd = tangentTo(c.pos, p); c.pos = p; c.path.shift(); step -= d; }
    else { const t = tangentTo(c.pos, p); c.pos = moveAlong(c.pos, t, step / R); c.fwd = tangentTo(c.pos, p); step = 0; }
  }
  return c.path.length || angle(c.pos, to) * R > reach + 1.6 ? 'moving' : 'there';
}
export const face = (c: Colonist, to: V3) => { if (angle(c.pos, to) > 1e-4) c.fwd = tangentTo(c.pos, to); };
export const reachOf = (b: Building) => BUILDINGS[b.type].radius + (b.lift ? 11 : 1.7);
const gain = (c: Colonist, k: SkillKey, dt: number) => { c.xp[k] += dt * learning(c, k); };

// ---------------------------------------------------------------- tarefas
export function run(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const eff = efficiency(c) * joy(sim) * pace(sim) * (happy(sim, c) ? FAMILY.boost : 1) * (grieving(sim, c) ? LIFE.sad : 1);
  switch (t.kind) {
    case 'party': return partyStep(sim, c, t, dt);
    case 'dive': return diveTask(sim, c, t, dt);
    case 'enter': return enterTask(sim, c, t, dt);
    case 'chat': return chatStep(sim, c, t, dt);
    case 'lesson': return lessonStep(sim, c, t, dt);
    case 'attend': return attendStep(sim, c, t, dt);
    case 'sew': return sewStep(sim, c, t, dt, eff);
    case 'dress': return dressStep(sim, c, t, dt);
    case 'excavate': return digStep(sim, c, t, dt, eff);
    case 'fossil': return fossilStep(sim, c, t, dt, eff);
    case 'shape': return shapeStep(sim, c, t, dt, eff);
    case 'soak': return soakStep(sim, c, t, dt); case 'skate': return skateStep(sim, c, t, dt); case 'tend': return tendStep(sim, c, t, dt); case 'paddle': return paddleTask(sim, c, t, dt); case 'gaze': return gazeStep(sim, c, t, dt); case 'lens': return lensStep(sim, c, t, dt); case 'chest': return chestStep(sim, c, t, dt); case 'book': return bookStep(sim, c, t, dt, eff); case 'read': return readStep(sim, c, t, dt); case 'dial': return dialStep(sim, c, t, dt); case 'raise': return raiseStep(sim, c, t, dt, eff);
    case 'trip': return tripTask(sim, c, dt);
    case 'aid': return aidStep(sim, c, t, dt); case 'douse': return douseStep(sim, c, t, dt); case 'pump': return pumpStep(sim, c, t, dt); case 'seek': return seekStep(sim, c, t, dt); case 'drill': return drillStep(sim, c, t, dt);
    case 'meet': return meetStep(sim, c, t); case 'follow': return followStep(sim, c, t, dt);
    case 'copy': return copyStep(sim, c, t, dt); case 'decode': return decodeStep(sim, c, t, dt, eff); case 'unearth': return unearthStep(sim, c, t, dt, eff); case 'mend': return mendStep(sim, c, t, dt, eff);
    case 'story': return storyStep(sim, c, t, dt); case 'listen': return listenStep(sim, c, t, dt);
    case 'move': { const w = walk(sim, c, t.dir!, 1.1, dt); return w === 'moving' ? 'run' : w === 'there' ? 'done' : fail(sim, c, 'Sem caminho até o destino'); }
    case 'deposit': return deposit(sim, c, dt) ;
    case 'gather': return gather(sim, c, t, dt, eff);
    case 'build': return build(sim, c, t, dt, eff);
    case 'haul': return haul(sim, c, t, dt);
    case 'collect': return collect(sim, c, t, dt);
    case 'operate': return operate(sim, c, t, dt, eff);
    case 'research': {
      const b = sim.b(t.b); if (!b || b.state !== 'active' || !labFor(sim, b)) return 'done';
      if (t.phase === 0) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
      c.anim = 'work'; face(c, b.dir); t.t += dt;
      if (BUILDINGS[b.type].use && b.pw < 0.1 && t.t > 1.5) { b.status = 'noPower'; return 'done'; }
      addResearch(sim, dt * BUILDINGS[b.type].research! * (1 + (b.level - 1) * 0.4) * floorSpeed(b) * sim.skill(c, 'research') * eff);
      gain(c, 'research', dt);
      return !t.order && t.t > 45 ? 'done' : 'run';
    }
    case 'repair': {
      const b = sim.b(t.b); if (!b || b.hp >= 100) return 'done';
      if (t.phase === 0) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.bag = {}; } return 'run'; }
      c.anim = 'build'; face(c, b.dir); gain(c, 'build', dt);
      t.t -= dt;
      if (t.t <= 0) { // a cada 20 pontos consome um material simples
        const mat = ([['parts', 1], ['planks', 1], ['wood', 2]] as [ResId, number][]).find(([r, n]) => sim.s.stock[r] >= n);
        if (mat) sim.s.stock[mat[0]] -= mat[1];
        t.t = mat ? 3.2 : 7;
      }
      b.hp = Math.min(100, b.hp + dt * 6.5 * sim.skill(c, 'build') * eff);
      return b.hp >= 100 ? 'done' : 'run';
    }
    case 'plant': {
      if (t.phase === 0) { const w = walk(sim, c, t.dir!, 1.2, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { if (sim.s.stock.seeds < 2 || sim.s.stock.water < 1) return fail(sim, c, 'Faltam sementes ou água para plantar'); t.phase = 1; } return 'run'; }
      c.anim = 'plant'; t.t += dt * sim.skill(c, 'farm') * eff; gain(c, 'farm', dt);
      if (t.t < 5) return 'run';
      sim.s.stock.seeds -= 2; sim.s.stock.water -= 1;
      if (plantable(sim, t.dir!)) { sim.s.plants.push({ d: t.dir!, r: 4.2, s: Math.max(0.35, sim.vegStage) }); sim.life.dirty = true; did(sim, c, 'forest'); sim.toast('good', `${c.name} plantou uma muda`, t.dir); }
      else sim.toast('warn', 'As sementes não vingaram: o solo ainda está morto aqui', t.dir);
      return 'done';
    }
    case 'explore': {
      const site = sim.planet.pois.find((p) => p.def.id === t.poi); if (!site || sim.s.pois[t.poi!] === 'done') return 'done';
      if (t.phase === 0) { const w = walk(sim, c, site.dir, (site.def.radius ?? 5) + 1.6, dt); if (w === 'blocked') return fail(sim, c, 'Sem caminho até o local'); if (w === 'there') { const ice = iceLock(sim, t.poi!); if (ice) { sim.toast('warn', `${site.def.name}: preso no gelo. Acenda um Braseiro ao lado.`, site.dir, 'snow'); return 'done'; } t.phase = 1; } return 'run'; }
      c.anim = 'inspect'; face(c, site.dir); t.t += dt * eff;
      if (site.def.hazard) c.health = Math.max(5, c.health - site.def.hazard * dt * (sim.s.env.rad / 60));
      if (t.t < site.def.time) return 'run';
      openScene(sim, t.poi!, c);
      return 'done';
    }
    case 'care': return care(sim, c, t, dt);
    case 'study': {
      const b = sim.b(t.b), id = studyTarget(sim); if (!b || b.state !== 'active' || b.paused || !id) return 'done';
      if (t.phase === 0) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
      c.anim = 'work'; face(c, b.dir); t.t += dt;
      if (b.pw < 0.05 && t.t > 1.5) { b.status = 'noPower'; return t.order ? 'run' : 'done'; }
      addStudy(sim, id, dt * sim.skill(c, 'research') * eff * sim.speedOf(b)); gain(c, 'research', dt);
      return !t.order && t.t > 50 ? 'done' : 'run';
    }
    case 'vaccine': {
      const b = sim.b(t.b); if (!b || b.state !== 'active' || c.immune[t.poi!] || sim.s.health.dis[t.poi!].doses < 1) return 'done';
      if (t.phase === 0) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
      c.anim = 'idle'; face(c, b.dir); t.t += dt; if (t.t < 3) return 'run';
      vaccinate(sim, c, t.poi!); return 'done';
    }
    case 'charge': return 'done';
    case 'fly': return boardTask(sim, c, t, dt);
    case 'greet': return greetTask(sim, c, t, dt);
    case 'play': return play(sim, c, t, dt);
    case 'pickup': return pickUp(sim, c, t, dt);
    case 'stroll': { const w = t.phase ? 'there' : walk(sim, c, t.dir!, 1, dt); if (w === 'blocked') return 'fail'; if (w === 'moving') return 'run'; if (!t.phase) { t.phase = 1; t.dur = t.t + 4; } c.anim = 'idle'; return t.t > t.dur! ? 'done' : 'run'; }
  }
}
export function plantable(sim: Sim, d: V3): boolean {
  const c = sim.planet.grid.cellAt(d);
  return sim.life.targetAt(c) > 0.1 || sim.s.env.soil > 18;
}
function fail(sim: Sim, c: Colonist, why: string): Res { sim.toast('warn', `${c.name}: ${why.charAt(0).toLowerCase()}${why.slice(1)}`, c.pos); return 'fail'; }

export function deposit(sim: Sim, c: Colonist, dt: number): Res {
  if (!bagN(c.inv)) return 'done';
  const st = sim.nearestStore(c.pos); if (!st) return 'fail';
  const w = walk(sim, c, st.dir, reachOf(st), dt);
  if (w === 'blocked') { c.inv = {}; return 'fail'; }
  if (w === 'there') { unload(sim, c, st); return 'done'; }
  return 'run';
}
function unload(sim: Sim, c: Colonist, st?: Building) {
  let lost = false;
  for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) if (sim.storeAt(st, r, n) < n) lost = true;
  if (lost) sim.toast('warn', 'Armazém cheio: parte da carga foi descartada. Construa um depósito.');
  c.inv = {};
}
function gather(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const n = sim.s.nodes[t.node!];
  const yields = NODE_YIELD[n.type];
  if (t.phase === 0) {
    if (n.amount <= 0) return 'done';
    if (yields.every((r) => sim.s.stock[r] >= sim.capOf(r))) return fail(sim, c, 'Armazém cheio para este recurso');
    const w = walk(sim, c, n.dir, 2.1, dt);
    if (w === 'blocked') { n.marked = false; return fail(sim, c, 'Recurso inacessível'); }
    if (w === 'there') { t.phase = 1; t.t = 0; }
    return 'run';
  }
  if (t.phase === 1) {
    face(c, n.dir);
    c.anim = n.type === 'tree' ? 'chop' : n.type === 'sand' || n.type === 'soil' || n.type === 'bush' || n.type === 'puddle' ? 'dig' : 'mine';
    // Recurso ainda sob o gelo sai mais devagar.
    t.t += dt * sim.skill(c, 'gather') * sim.mult('gather') * eff * (sim.ice && n.type !== 'ice' && n.type !== 'scrap' && !sim.ice.melted(n.cell) ? 0.72 : 1); gain(c, 'gather', dt);
    const need = NODE_TIME[n.type];
    while (t.t >= need && n.amount > 0) {
      t.t -= need; n.amount--;
      let r = yields[n.k++ % yields.length]; if (sim.s.stock[r] >= sim.capOf(r)) r = yields.find((q) => sim.s.stock[q] < sim.capOf(q)) ?? r; // depósito cheio disso: traz a outra parte
      c.inv[r] = (c.inv[r] ?? 0) + 1; sim.count('gathered', r, 1);
      sim.bus.emit('gained', { res: r, n: 1, dir: n.dir }); sim.bus.emit('hit', { dir: n.dir, kind: n.type });
      if (bagKg(c.inv) + RESOURCES[r].kg > carryKg(sim, c)) break;
    }
    if (n.amount <= 0) sim.nodeGone(t.node!);
    if (n.amount <= 0 || bagKg(c.inv) + RESOURCES[yields[n.k % yields.length]].kg > carryKg(sim, c)) { t.phase = 2; }
    return 'run';
  }
  const st = sim.nearestStore(c.pos); if (!st) return 'fail';
  const w = walk(sim, c, st.dir, reachOf(st), dt);
  if (w === 'blocked') { unload(sim, c); return 'fail'; }
  if (w === 'there') {
    unload(sim, c, st);
    if (n.amount > 0) { if (t.order && !c.queue.length) { t.phase = 0; return 'run'; } return 'done'; }
    // Recurso esgotado sob ordem direta: segue para o vizinho do mesmo tipo.
    if (t.order && !c.queue.length) { const nx = sameNear(sim, t.node!); if (nx >= 0) { t.node = nx; t.phase = 0; return 'run'; } }
    return 'done';
  }
  return 'run';
}
function sameNear(sim: Sim, i: number): number {
  const n = sim.s.nodes[i]; let b = -1, bd = 16;
  sim.s.nodes.forEach((m, j) => { if (m.amount > 0 && m.type === n.type && Math.abs(m.dir.x - n.dir.x) < 0.12) { const d = angle(m.dir, n.dir) * R; if (d < bd) { bd = d; b = j; } } });
  return b;
}
function build(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const b = sim.b(t.b); const site = b && (b.state === 'site' ? b : b.up);
  if (!b || !site) return 'done';
  if (t.phase === 0) { // decidir
    if (bagN(c.inv)) { t.phase = 2; return 'run'; }
    if (siteReady(b)) { t.phase = 3; return 'run'; }
    t.bag = pack(sim, siteMissing(sim, b, c), carryKg(sim, c));
    if (!bagN(t.bag)) return 'done';
    t.phase = 1; return 'run';
  }
  if (t.phase === 1) { // buscar materiais
    const st = sim.nearestStore(c.pos); if (!st) return 'fail';
    const w = walk(sim, c, st.dir, reachOf(st), dt); if (w === 'blocked') return 'fail';
    if (w === 'there') { const got = pack(sim, t.bag!, carryKg(sim, c)); if (!bagN(got)) return 'done'; sim.pay(got); c.inv = got; t.bag = { ...got }; t.phase = 2; }
    return 'run';
  }
  const w = walk(sim, c, b.dir, reachOf(b), dt);
  if (w === 'blocked') return fail(sim, c, 'Obra inacessível');
  if (w === 'moving') return 'run';
  if (t.phase === 2) { // entregar
    for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) {
      const room = Math.max(0, (site.cost[r] ?? 0) - (site.got[r] ?? 0)), k = Math.min(room, n);
      if (k) site.got[r] = (site.got[r] ?? 0) + k;
      if (n - k > 0) sim.addStock(r, n - k);
    }
    c.inv = {}; t.bag = undefined; t.phase = 0;
    return 'run';
  }
  c.anim = 'build'; face(c, b.dir); gain(c, 'build', dt);
  const def = BUILDINGS[b.type], time = b.up?.time ?? def.time * (b.state === 'site' ? 1 : 0.7);
  site.progress += (dt * sim.skill(c, 'build') * sim.mult('build') * eff) / time;
  if (site.progress >= 1) { if (b.state === 'site') sim.finish(b); else sim.finishUpgrade(b); return 'done'; }
  return 'run';
}
function haul(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b); if (!b || b.state !== 'active') return 'done';
  if (t.phase === 0) {
    const st = sim.nearestStore(c.pos); if (!st) return 'fail';
    const w = walk(sim, c, st.dir, reachOf(st), dt); if (w === 'blocked') return 'fail';
    if (w === 'there') {
      // Recalcula na hora: a necessidade pode ter mudado no caminho.
      const got = pack(sim, wants(sim, b, c), carryKg(sim, c), b); if (!bagN(got)) return 'done';
      sim.pay(got); c.inv = got; t.bag = { ...got }; t.phase = 1;
    }
    return 'run';
  }
  const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail';
  if (w === 'there') { for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) b.in[r] = (b.in[r] ?? 0) + n; c.inv = {}; return 'done'; }
  return 'run';
}
/** Retira até o limite de peso da saída de uma máquina. */
export function takeOut(sim: Sim, b: Building, kg: number): Bag {
  const got: Bag = {}; let left = kg;
  for (const r of Object.keys(b.out) as ResId[]) {
    const k = Math.min(Math.floor(b.out[r] ?? 0), Math.floor(left / RESOURCES[r].kg + 1e-6), Math.max(0, sim.capOf(r) - Math.floor(sim.s.stock[r])));
    if (k > 0) { got[r] = k; left -= k * RESOURCES[r].kg; b.out[r]! -= k; if (b.out[r]! <= 0) delete b.out[r]; }
  }
  return got;
}
function collect(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  if (t.phase === 0) {
    const b = sim.b(t.b); if (!b) return 'done';
    const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail';
    if (w === 'there') { c.inv = takeOut(sim, b, carryKg(sim, c)); if (!bagN(c.inv)) return 'done'; t.phase = 1; }
    return 'run';
  }
  return deposit(sim, c, dt);
}
function operate(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const b = sim.b(t.b); const rc = b?.recipe ? RECIPES[b.recipe] : null;
  if (!b || !rc || b.state !== 'active' || b.paused) return 'done';
  if (t.phase === 0) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, b.dir); t.t += dt;
  if (b.type === 'field') {
    c.anim = 'plant'; gain(c, 'farm', dt);
    const need = 4.5 / (sim.skill(c, 'farm') * eff);
    if (b.stage === 'empty') { if (!canCycle(sim, b)) return 'done'; if (t.t >= need) { sowCrop(sim, b); startCycle(b); b.stage = 'growing'; return 'done'; } return 'run'; }
    if (b.stage === 'ready') {
      if (t.t < need) return 'run';
      endCycle(sim, b); b.stage = 'empty'; did(sim, c, 'harvest');
      // Quem colhe já leva a colheita.
      c.inv = takeOut(sim, b, carryKg(sim, c));
      return 'done';
    }
    return 'done';
  }
  if (overLimit(sim, b) || outputTotal(b) >= outputCap(b)) return 'done';
  if (!b.busy) { if (!canCycle(sim, b)) return 'done'; if (t.t > 38 && !t.order) return 'done'; startCycle(b); }
  if (b.pw < 0.05 && t.t > 1.5) { b.status = 'noPower'; return t.order ? 'run' : 'done'; }
  c.anim = 'work'; b.status = 'ok'; gain(c, 'craft', dt);
  b.cycle += (dt * sim.skill(c, 'craft') * eff * sim.speedOf(b)) / rc.time;
  if (b.cycle >= 1) endCycle(sim, b);
  return 'run';
}
function care(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b); if (!b) return 'done';
  if (t.phase === 0) { const w = walk(sim, c, b.dir, reachOf(b), dt); if (w === 'blocked') return 'fail'; if (w === 'there') { if (bagN(c.inv) && sim.isStore(b)) unload(sim, c, b); t.phase = 1; } return 'run'; }
  c.anim = 'rest'; c.inside = 0.4; t.t += dt;
  const k = (BUILDINGS[b.type].rest ?? 0.5) * (1 + (b.level - 1) * 0.35) * floorView(b) * homeRest(c, b) * (1 + 0.4 * comfort(sim)) * sim.mult('rest'), n = c.needs, s = sim.s.stock;
  const up = (key: NeedKey, v: number) => { n[key] = Math.min(100, n[key] + v * dt * k); };
  const eat = (key: 'food' | 'water', per: number) => { if (n[key] < 94 && s[key] >= 1) { const use = Math.min(s[key], dt * 1.3 * k); s[key] -= use; n[key] = Math.min(100, n[key] + use * per); return true; } return false; };
  const hungry = n.food < 90, e = eat('food', 13), d = eat('water', 14);
  // Uma colherada de mel por refeição.
  if (hungry && e && !isRobot(c) && !(c.sweet && c.sweet > HONEY.secs * 0.4) && s.honey >= 1) { s.honey -= 1; c.sweet = HONEY.secs; }
  up('energy', 6.5); up('temp', 8); up('rest', n.rest < 97 ? 4.2 : 0);
  c.health = Math.min(100, c.health + dt * 2.2 * k * (c.sweet ? HONEY.heal : 1));
  const ok = !e && !d && n.energy > 94 && n.temp > 90 && (n.rest > 92 || n.rest > 70 && t.t > 12);
  // Doente em repouso só sai curado; criança espera a tempestade passar.
  if (c.sick && (t.order || b.type === 'medlab' || c.health < 65)) return 'run';
  if (isKid(c) && danger(sim)) return 'run';
  return ok && c.health > 60 ? 'done' : t.t > 70 ? 'done' : 'run';
}

