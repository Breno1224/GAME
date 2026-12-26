import { enterEye } from './eye';
import { angle, clamp, dot, frame, moveAlong, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { BALLOON, BALLOON_NAMES } from '../../data/balloon';
import { RESOURCES, type ResId } from '../../data/resources';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Balloon, Building, Colonist, Task } from '../state';
import { reachOf, walk, type Res } from './colonists';
import { openScene } from './exploration';
import { iceLock } from './ice';
import { bagKg, bagN, NODE_YIELD } from './jobs';
import { isAdult } from './population';
import { reachIsle } from './sea';
import { windBearing } from './wind';
import { did } from './social';

export const seatsOf = (hub: Building) => BALLOON.seats + hub.level - 1;
export const kgOf = (hub: Building) => BALLOON.kg * hub.level;
const rough = (sim: Sim) => sim.s.events.active.some((e) => e.warn < 6 && ['sandstorm', 'lightning', 'blizzard', 'acid', 'eruption', 'meteors'].includes(e.id));
export const flying = (b: Balloon) => b.phase !== 'dock' && b.phase !== 'board';
export const crewOf = (sim: Sim, b: Balloon) => b.crew.map((id) => sim.s.colonists.find((c) => c.id === id)).filter((c): c is Colonist => !!c);
export function addBalloon(sim: Sim, hub: Building) {
  const s = sim.s; s.balloons.push({ id: s.nextId++, hub: hub.id, name: BALLOON_NAMES[s.balloons.length % BALLOON_NAMES.length], pos: { ...hub.dir }, fwd: tangentTo(hub.dir, offsetBearing(hub.dir, 1, 0.05)), alt: 0, phase: 'dock', t: 0, fuel: 60, to: null, goal: 'home', crew: [], hold: {} });
}
/** Segundos de voo até o campo, com folga para descer. */
const back = (sim: Sim, b: Balloon, from: V3) => { const hub = sim.b(b.hub); return hub ? (angle(from, hub.dir) * R) / (BALLOON.speed * 0.85) + 14 : 0; };
export const airLeft = (b: Balloon) => (b.fuel / 100) * BALLOON.air;
/** O tanque dá para ir até lá e voltar? */
export const inRange = (sim: Sim, b: Balloon, to: V3) => airLeft(b) > (angle(b.pos, to) * R) / (BALLOON.speed * 0.85) + back(sim, b, to);
export function whyNoFlight(sim: Sim, b: Balloon): string | null {
  const hub = sim.b(b.hub); if (!hub || hub.state !== 'active') return 'Campo em obras'; if (flying(b)) return null;
  if (hub.paused) return 'Campo pausado'; if (hub.hp <= 0) return 'Campo danificado'; if (rough(sim)) return 'Esperando o tempo abrir';
  if (b.fuel < 24) return sim.s.stock.wood < 1 ? 'Falta lenha' : 'Enchendo o tanque';
  return free(sim).length || b.crew.length ? null : 'Ninguém livre para pilotar';
}
const free = (sim: Sim) => sim.s.colonists.filter((c) => isAdult(c) && c.down <= 0 && c.aboard === undefined && !c.sick && c.health > 40 && !['greet', 'fly', 'dive', 'enter'].includes(c.task?.kind ?? ''));
/** O balão pode pousar aqui? */
export function whyNoLanding(sim: Sim, d: V3): string | null {
  const P = sim.planet, c = P.grid.cellAt(d); if (P.depth(c, sim.s.env.hydro / 100) > 0.05) return 'Não dá para pousar na água';
  if (P.steep[c] || P.slopeIn(d, 1.6) > 2.6) return 'Terreno muito inclinado para pousar'; if (sim.s.buildings.some((b) => angle(b.dir, d) * R < 4.5)) return 'Muito perto de uma construção';
  if (sim.s.volcanoes.some((v) => angle(v.d, d) * R < 13)) return 'Perto demais do vulcão'; return null;
}
/** Dá uma ordem de voo. No chão, chama a tripulação; no ar, só muda o rumo. Devolve o motivo se não puder. */
export function flight(sim: Sim, b: Balloon, goal: Balloon['goal'], to: V3 | null, who: string[] = []): string | null {
  const hub = sim.b(b.hub); if (!hub) return 'Sem campo de pouso'; const w = goal === 'eye' ? null : whyNoFlight(sim, b); if (w) return w; if (goal === 'eye' && !free(sim).length) return 'Ninguém livre para pilotar';
  if (goal === 'home') to = hub.dir; if (goal === 'tour' && !to) { to = darkSpot(sim, b); if (!to) return 'Nada de novo ao alcance: o mapa em volta já está claro'; }
  if (!to) return 'Escolha um destino'; if (goal !== 'home' && !inRange(sim, b, to)) return 'A lenha não dá para ir tão longe e voltar';
  if (goal === 'land') { const l = whyNoLanding(sim, to); if (l) return l; }
  b.goal = goal; b.to = { ...to }; b.why = undefined;
  if (flying(b)) { b.phase = b.alt < BALLOON.alt * 0.9 ? 'rise' : 'fly'; b.t = 0; return null; }
  if (goal === 'home') { for (const c of crewOf(sim, b)) leave(sim, c); b.crew = []; b.phase = 'dock'; return null; }
  const f = free(sim).sort((x, y) => angle(x.pos, hub.dir) - angle(y.pos, hub.dir)), pick = [...f.filter((c) => who.includes(c.id)), ...f.filter((c) => !who.includes(c.id))].slice(0, Math.max(1, Math.min(seatsOf(hub), who.length || 1)));
  for (const c of pick) if (!b.crew.includes(c.id)) { b.crew.push(c.id); sim.order(c, { kind: 'fly', b: b.id }); }
  b.seen = 0; b.phase = 'board'; b.t = 0; return null;
}
/** Lugar escuro do mapa que vale a viagem. */
function darkSpot(sim: Sim, b: Balloon): V3 | null {
  const g = sim.planet.grid; let best: V3 | null = null, bs = 0.12;
  for (const [n, r0, r1] of [[34, 24, 70], [30, 70, 170], [30, 170, 330]] as const) {
    for (let k = 0; k < n; k++) { const d = offsetBearing(b.pos, sim.rng.range(0, 6.283), sim.rng.range(r0, r1) / R); if (!inRange(sim, b, d)) continue; let dark = 0; for (let j = 0; j < 9; j++) if (!sim.explored[g.cellAt(j ? offsetBearing(d, j * 0.785, (j % 2 ? 11 : 22) / R) : d)]) dark++; const q = dark / 9 - (angle(b.pos, d) * R) / 900; if (q > bs) { bs = q; best = d; } }
    if (best) return best;
  }
  return best;
}
function leave(sim: Sim, c: Colonist, at?: V3) {
  c.aboard = undefined; c.up = undefined; if (at) c.pos = at; if (c.task?.kind === 'fly') sim.drop(c); c.queue = c.queue.filter((t) => t.kind !== 'fly'); c.anim = 'idle';
}
/** Tarefa de quem foi chamado: ir até o cesto e embarcar. */
export function boardTask(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.s.balloons.find((x) => x.id === t.b), hub = b && sim.b(b.hub); if (!b || !hub || !b.crew.includes(c.id) || b.phase !== 'board') return 'done';
  const w = walk(sim, c, hub.dir, reachOf(hub), dt); if (w === 'blocked') { b.crew = b.crew.filter((x) => x !== c.id); return 'fail'; }
  if (w === 'there') { if (bagN(c.inv)) { for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) b.hold[r] = (b.hold[r] ?? 0) + n; c.inv = {}; } c.aboard = b.id; } return 'run';
}
/** Pessoa embarcada: come do farnel e não desmaia lá em cima. */
export function aboardStep(c: Colonist) { const n = c.needs; for (const k of ['food', 'water', 'energy', 'rest', 'temp'] as const) n[k] = Math.max(n[k], 34); c.health = Math.max(c.health, 30); }

function seat(sim: Sim, b: Balloon) {
  crewOf(sim, b).forEach((c, i) => { if (c.aboard !== b.id) return; const F = frame(b.pos);
    if (b.phase === 'work') { const a = i * 2.4 + 0.8 + Math.floor(sim.s.time / 9 + i * 3) * 1.1, r = 3.2 + ((i * 7 + Math.floor(sim.s.time / 9)) % 3) * 1.4; const p = offsetBearing(b.pos, a, r / R); c.pos = p; c.up = undefined; c.fwd = tangentTo(p, offsetBearing(b.pos, a, (r + 3) / R)); c.anim = bagKg(b.hold) >= 1 || b.t > 2 ? (i % 2 ? 'pick' : 'dig') : 'inspect'; return; }
    const s = i ? (i % 2 ? 0.42 : -0.42) : 0, e = F.east; c.pos = i ? moveAlong(b.pos, e, s / R) : { ...b.pos }; c.up = b.alt + 0.62; c.fwd = i % 2 ? tangentTo(b.pos, offsetBearing(b.pos, sim.s.time * 0.2, 0.05)) : b.fwd; c.anim = b.phase === 'hover' ? 'inspect' : b.alt > 3 && b.phase === 'rise' ? 'wave' : 'idle'; });
}
function look(sim: Sim, b: Balloon) { const g = sim.planet.grid, r = BALLOON.sight * clamp(b.alt / BALLOON.alt, 0.5, 1); let n = 0; for (const c of g.within(b.pos, r / R)) if (!sim.explored[c]) { sim.explored[c] = 1; n++; } b.seen = (b.seen ?? 0) + n; }
/** Trabalho no chão: ruínas e ilhas primeiro, depois o que houver de matéria-prima em volta. */
function work(sim: Sim, b: Balloon, hub: Building, dt: number) {
  const who = crewOf(sim, b).filter((c) => c.aboard === b.id); b.t += dt; if (!who.length) return;
  const isle = sim.isles.findIndex((q, i) => !sim.s.isles[i].done && (angle(q.center, b.pos) * R < 20 || angle(q.shore, b.pos) * R < 12)); if (isle >= 0 && b.t > 3) { reachIsle(sim, isle, b.name); return; }
  const poi = sim.planet.pois.find((p) => sim.s.pois[p.def.id] !== 'done' && angle(p.dir, b.pos) * R < BALLOON.reach && !iceLock(sim, p.def.id));
  if (poi) { b.why = `Explorando ${poi.def.name}`; if (b.t > Math.min(9, poi.def.time) && !sim.s.scene) { b.t = 0; openScene(sim, poi.def.id, who[0]); } return; }
  b.why = undefined; const step = Math.floor(b.t / BALLOON.every) - Math.floor((b.t - dt) / BALLOON.every); if (!step) return;
  for (let k = 0; k < who.length * step; k++) {
    let best = -1, bs = -1; sim.s.nodes.forEach((n, i) => { if (n.amount <= 0 || Math.abs(n.dir.x - b.pos.x) > 0.2 || angle(n.dir, b.pos) * R > BALLOON.reach) return; const r = NODE_YIELD[n.type][0], lack = 1 - sim.s.stock[r] / Math.max(1, sim.capOf(r)); if (lack > bs) { bs = lack; best = i; } });
    const n = best >= 0 ? sim.s.nodes[best] : null, r = n && NODE_YIELD[n.type][n.k++ % NODE_YIELD[n.type].length];
    if (!n || !r || bagKg(b.hold) + RESOURCES[r].kg > kgOf(hub)) { b.goal = 'home'; b.to = { ...hub.dir }; b.phase = 'rise'; b.t = 0; return; }
    n.amount--; b.hold[r] = (b.hold[r] ?? 0) + 1; sim.count('gathered', r, 1); sim.bus.emit('gained', { res: r, n: 1, dir: n.dir }); if (n.amount <= 0) sim.nodeGone(best);
  }
}
function arrive(sim: Sim, b: Balloon) {
  if (b.goal === 'eye') { enterEye(sim, b); return; } if (b.goal === 'home') { b.phase = 'down'; return; } if (b.goal === 'look') { b.phase = 'hover'; b.t = 0; return; }
  if (b.goal === 'land') { const w = whyNoLanding(sim, b.pos); if (w) { sim.toast('warn', `${b.name}: ${w.toLowerCase()}`, b.pos, 'balloon'); b.phase = 'hover'; } else b.phase = 'land'; return; }
  const next = darkSpot(sim, b); if (next) b.to = next; else { b.goal = 'home'; b.to = { ...sim.b(b.hub)!.dir }; }
}
function home(sim: Sim, b: Balloon, hub: Building) {
  const n = bagN(b.hold); for (const [r, k] of Object.entries(b.hold) as [ResId, number][]) sim.addStock(r, k); b.hold = {};
  crewOf(sim, b).forEach((c) => leave(sim, c, sim.beside(hub))); b.crew = []; b.phase = 'dock'; b.alt = 0; b.t = 0; b.to = null; b.pos = { ...hub.dir };
  const pct = ((b.seen ?? 0) / sim.planet.grid.count) * 100, t = [pct >= 0.1 ? `${pct.toFixed(1).replace('.', ',')}% do planeta revelado` : '', n ? `${n} itens no cesto` : ''].filter(Boolean).join(' e ');
  sim.toast('good', `${b.name} voltou${t ? `: ${t}` : ''}`, hub.dir, 'balloon'); sim.bus.emit('balloon', { id: b.id, what: 'back' });
}
export function updateBalloons(sim: Sim, dt: number) {
  for (const b of sim.s.balloons) {
    const hub = sim.b(b.hub); if (!hub || hub.state !== 'active') continue; b.t += dt;
    if (b.phase === 'dock') { if (b.fuel < 100 && !hub.paused && sim.s.stock.wood >= 1) { const k = Math.min(100 - b.fuel, (100 / BALLOON.refill) * dt); b.fuel += k; sim.s.stock.wood = Math.max(0, sim.s.stock.wood - (k / 100) * BALLOON.wood); } b.pos = { ...hub.dir }; b.alt = 0; continue; }
    if (b.phase === 'board') {
      const crew = crewOf(sim, b).filter((c) => c.aboard === b.id || c.task?.kind === 'fly' || c.queue.some((q) => q.kind === 'fly')); b.crew = crew.map((c) => c.id);
      if (!crew.length) { b.phase = 'dock'; b.why = 'O embarque foi cancelado'; continue; } const on = crew.filter((c) => c.aboard === b.id).length;
      if (on === crew.length || (on && b.t > 70)) { b.crew = crew.filter((c) => c.aboard === b.id).map((c) => c.id); for (const c of crew) if (c.aboard !== b.id) leave(sim, c); b.phase = 'rise'; b.t = 0; sim.bus.emit('balloon', { id: b.id, what: 'up' }); sim.once('balloon'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `voou no balão ${b.name}` }); }
      seat(sim, b); continue;
    }
    const storm = rough(sim); if (b.phase !== 'work') { b.fuel = Math.max(0, b.fuel - (100 / BALLOON.air) * dt * (storm ? 1.3 : 1) * (b.phase === 'hover' ? 0.7 : 1)); }
    // A lenha manda: guarda sempre o bastante para voltar.
    if (b.goal !== 'home' && b.goal !== 'eye' && (b.phase === 'fly' || b.phase === 'hover' || b.phase === 'rise') && (airLeft(b) < back(sim, b, b.pos) + 4 || (storm && b.goal === 'tour'))) { b.goal = 'home'; b.to = { ...hub.dir }; if (b.phase === 'hover') b.phase = 'fly'; sim.toast('info', `${b.name} está voltando: ${storm ? 'o tempo fechou' : 'a lenha está acabando'}`, b.pos, 'balloon'); }
    if (b.phase === 'rise') { b.alt = Math.min(BALLOON.alt, b.alt + BALLOON.rise * dt); if (b.alt >= BALLOON.alt) { b.phase = 'fly'; b.t = 0; for (const c of crewOf(sim, b)) did(sim, c, 'fly'); } }
    else if (b.phase === 'fly' && b.to) {
      const L = angle(b.pos, b.to) * R, t = L > 0.01 ? tangentTo(b.pos, b.to) : b.fwd, F = frame(b.pos), a = windBearing(sim), tail = dot(t, { x: F.north.x * Math.cos(a) + F.east.x * Math.sin(a), y: F.north.y * Math.cos(a) + F.east.y * Math.sin(a), z: F.north.z * Math.cos(a) + F.east.z * Math.sin(a) });
      const step = BALLOON.speed * (1 + 0.26 * tail * Math.min(1, sim.wind)) * (storm ? 0.8 : 1) * dt; if (L <= step + 0.4) { b.pos = { ...b.to }; arrive(sim, b); } else { b.pos = moveAlong(b.pos, t, step / R); b.fwd = tangentTo(b.pos, b.to); }
      if (Math.floor(b.t * 2) !== Math.floor((b.t - dt) * 2)) look(sim, b);
    } else if (b.phase === 'land') { b.alt = Math.max(0, b.alt - BALLOON.rise * 0.8 * dt); if (b.alt <= 0) { b.phase = 'work'; b.t = 0; sim.bus.emit('balloon', { id: b.id, what: 'down' }); } }
    else if (b.phase === 'work') work(sim, b, hub, dt);
    else if (b.phase === 'down') { b.alt = Math.max(0, b.alt - BALLOON.rise * 0.8 * dt); if (b.alt <= 0) { home(sim, b, hub); continue; } }
    seat(sim, b);
  }
}
/** O campo saiu do lugar com o balão no ar: a cápsula recolhe a tripulação. */
export function padLost(sim: Sim, hub: Building) { const base = sim.s.buildings.find((x) => x.type === 'capsule')!; for (const b of sim.s.balloons.filter((x) => x.hub === hub.id)) { sim.give(b.hold); for (const c of crewOf(sim, b)) leave(sim, c, c.aboard !== undefined ? sim.beside(base) : undefined); } sim.s.balloons = sim.s.balloons.filter((x) => x.hub !== hub.id); }
