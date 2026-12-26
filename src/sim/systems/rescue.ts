import { floodCut } from './grove';
import { angle, clamp, moveAlong, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { LIFE } from '../../data/life';
import { CALLS, FIELD, RESCUE, type CallKind } from '../../data/rescue';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, CallS, Colonist, RescueS, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { isDecor } from './decor';
import { hurt as wear } from './events';
import { danger } from './kids';
import { blow, saved } from './life';
import { isAdult, isElder, isKid } from './population';
import { befriend, tale } from './social';
import { shielded } from './shield';

export const blankRescue = (): RescueS => ({ team: [], calls: [], drill: null, last: 0, auto: true, saved: 0, fires: 0, pumped: 0, found: 0 });
const m = (a: V3, b: V3) => angle(a, b) * R, F = RESCUE.fire, W = RESCUE.flood, L = RESCUE.lost;

// ------------------------------------------------------------ equipe
export const post = (sim: Sim) => sim.active('rescuePost').sort((a, b) => b.level - a.level)[0] as Building | undefined;
export const seats = (sim: Sim) => { const p = post(sim); return p ? RESCUE.size[p.level] : 0; };
export const inTeam = (sim: Sim, c: Colonist) => sim.s.rescue.team.includes(c.id) && !!post(sim);
export const teamOf = (sim: Sim) => sim.s.rescue.team.map((id) => sim.s.colonists.find((c) => c.id === id)).filter((c): c is Colonist => !!c);
export function whyNoTeam(sim: Sim, c: Colonist): string | null {
  if (!post(sim)) return 'Construa o Posto de resgate'; if (sim.s.rescue.team.includes(c.id)) return 'Já é da equipe'; if (!isAdult(c)) return 'Só pessoas adultas'; if (isElder(c)) return 'Já correu bastante na vida'; if (sim.s.rescue.team.length >= seats(sim)) return `A equipe tem ${seats(sim)} vagas`; return null;
}
export function join(sim: Sim, c: Colonist): boolean { if (whyNoTeam(sim, c)) return false; sim.s.rescue.team.push(c.id); if (sim.s.rescue.team.length === 1) sim.once('team'); return true; }
export function leaveTeam(sim: Sim, id: string) { sim.s.rescue.team = sim.s.rescue.team.filter((x) => x !== id); }
/** Quem a vila escolheria: mais saúde e disposição, com as funções divididas. */
export function fillTeam(sim: Sim) { const l = sim.s.colonists.filter((c) => !whyNoTeam(sim, c)).sort((a, b) => score(b) - score(a)); for (const c of l) if (!join(sim, c)) break; }
const score = (c: Colonist) => (c.resq ?? 0) * 2 + (c.soul?.traits.includes('brave') ? 1 : 0) + (c.soul?.traits.includes('calm') ? 0.6 : 0) - (c.years ?? 30) / 60 - (c.hurt ? 1 : 0);
/** Pressa de quem está atendendo um chamado. */
export function callPace(sim: Sim, c: Colonist): number { const k = c.task?.kind; if (k !== 'aid' && k !== 'douse' && k !== 'pump' && k !== 'seek') return 1; return inTeam(sim, c) ? RESCUE.fast + RESCUE.train * (c.resq ?? 0) : RESCUE.run; }

// ------------------------------------------------------------ fogo, água e tempestade
const burns = (b: Building) => b.state === 'active' && b.type !== 'capsule' && b.type !== 'shieldTower' && !isDecor(b.type) && !BUILDINGS[b.type].offshore && !BUILDINGS[b.type].water && b.hp > 0;
export function ignite(sim: Sim, b: Building, why: string): boolean {
  if (!burns(b) || b.fire || (b.wet ?? 0) > 0.2) return false; b.fire = F.start; b.why = why; sim.toast('bad', `Fogo em ${BUILDINGS[b.type].name}: ${why}`, b.dir, 'fire'); sim.once('fire'); sim.bus.emit('rescue', { what: 'fire', dir: b.dir }); return true;
}
/** Construções baixas perto da água correm risco na cheia. Devolve a altura que falta, ou nulo. */
export function floodRisk(sim: Sim, b: Building): number | null {
  const def = BUILDINGS[b.type], P = sim.planet, fill = sim.s.env.hydro / 100; if (b.state !== 'active' || def.offshore || def.water || b.lift || b.type === 'harbor' || b.type === 'capsule' || isDecor(b.type)) return null; const h = P.heightAt(b.dir); let best: number | null = null;
  for (const c of P.grid.within(b.dir, W.near / R)) if (P.depth(c, fill) > 0.15) { const up = h - P.waterLevel(c, fill); if (up < W.rise && (best === null || up < best)) best = up; } return best;
}
/** Peso da cheia no sorteio dos desastres: só existe com rio de volta e casa na beira. */
export const floodWeight = (sim: Sim) => { if (sim.ice || sim.s.env.hydro < 10) return 0; const n = sim.s.buildings.filter((b) => floodRisk(sim, b) !== null).length; return n ? Math.min(1.6, 0.5 + n * 0.12) : 0; };
export const stopped = (b: Building) => (b.fire ?? 0) > 0.25 || (b.wet ?? 0) > W.stop;

function updateFire(sim: Sim, b: Building, dt: number) {
  const rain = sim.eventPower('acid') + sim.eventPower('flood') + sim.eventPower('blizzard'); b.fire = Math.min(1, b.fire! + (F.grow - rain * 0.012) * dt); if (b.fire <= 0) { quench(sim, b); return; }
  wear(sim, b, F.hurt * b.fire * dt); if (b.hp <= 0) { b.fire = undefined; sim.toast('bad', `${BUILDINGS[b.type].name} queimou por dentro. Precisa de reparo.`, b.dir, 'fire'); return; }
  for (const c of sim.s.colonists) { if (c.task?.b === b.id && c.task.kind !== 'douse') sim.drop(c); if (c.down <= 0 && m(c.pos, b.dir) < BUILDINGS[b.type].radius + 0.9 && b.fire > 0.3) blow(sim, c, 'fire', F.burn * b.fire * dt * (c.task?.kind === 'douse' ? 0.3 : 1)); }
  if (b.fire > F.leap && sim.rng.chance(F.spread * dt)) { const o = sim.s.buildings.filter((x) => x !== b && burns(x) && !x.fire && m(x.dir, b.dir) < BUILDINGS[x.type].radius + BUILDINGS[b.type].radius + F.near); if (o.length) ignite(sim, sim.rng.pick(o), 'o vento trouxe a faísca'); }
}
function quench(sim: Sim, b: Building) { b.fire = undefined; sim.s.rescue.fires++; sim.toast('good', `Fogo apagado em ${BUILDINGS[b.type].name}`, b.dir, 'drop'); sim.bus.emit('rescue', { what: 'out', dir: b.dir }); }
/** Quem está longe de casa numa tempestade pode perder o rumo. */
function updateLost(sim: Sim, dt: number) {
  const s = sim.s, P = Math.max(sim.eventPower('sandstorm'), sim.eventPower('blizzard')); for (const c of s.colonists) {
    if (c.lost) { c.lost.t += dt; const near = s.buildings.some((b) => b.state === 'active' && m(b.dir, c.pos) < BUILDINGS[b.type].radius + L.home); if (near || c.down > 0 || c.aboard !== undefined) { if (near) sim.toast('info', `${c.name} avistou uma luz e achou o caminho`, c.pos, 'eye'); c.lost = undefined; } else if (P <= 0 && (c.lost.after = (c.lost.after ?? 0) + dt) > L.after) { c.lost = undefined; sim.toast('info', `O tempo abriu e ${c.name} achou o caminho de volta`, c.pos, 'eye'); } continue; }
    if (P < 0.45 || s.orbit.map >= 1 || c.down > 0 || c.inside > 0 || c.aboard !== undefined || c.via || c.grow < 900 || ['trip', 'aid', 'seek', 'fly', 'dive', 'enter', 'explore'].includes(c.task?.kind ?? '') || shielded(sim, c.pos)) continue;
    if (s.buildings.some((b) => m(b.dir, c.pos) < BUILDINGS[b.type].radius + L.far) || !sim.rng.chance(L.chance * P * dt)) continue;
    c.lost = { t: 0, to: null }; c.queue = []; sim.drop(c); sim.toast('warn', `${c.name} se perdeu na tempestade`, c.pos, 'eye'); sim.once('lost'); sim.bus.emit('rescue', { what: 'lost', dir: c.pos });
  }
}
/** Anda em círculos, para, acena. */
export function lostStep(sim: Sim, c: Colonist, dt: number) {
  const q = c.lost!, beat = Math.floor(q.t / 8) % 3; if (beat === 0) { q.to = null; c.anim = 'wave'; return; } if (!q.to) { const d = offsetBearing(c.pos, sim.rng.range(0, 6.28), sim.rng.range(6, 13) / R), cell = sim.planet.grid.cellAt(d); if (!sim.planet.passable(cell, sim.s.env.hydro / 100) || sim.planet.depth(cell, sim.s.env.hydro / 100) > 0.05) { c.anim = 'idle'; return; } q.to = d; }
  if (walk(sim, c, q.to, 0.8, dt) !== 'moving') q.to = null; if (!q.to) c.anim = 'wave';
}

// ------------------------------------------------------------ chamados
/** Uma vez por segundo: perigos, lista de chamados e quem vai atender. */
export function updateRescue(sim: Sim, dt: number) {
  const s = sim.s, Q = s.rescue, rise = sim.eventPower('flood');
  for (const b of s.buildings) {
    if (b.fire) updateFire(sim, b, dt); if (b.state !== 'active') continue;
    if (rise > 0.05 && (Math.floor(s.time) + b.id) % 3 === 0) { const r = floodRisk(sim, b); if (r !== null) { const was = b.wet ?? 0; b.wet = Math.min(1, was + W.fill * 3 * dt * rise * (r < 1.2 ? 1.4 : 1) * floodCut(sim, b.dir)); if (was < W.stop && b.wet >= W.stop) { sim.toast('warn', `${BUILDINGS[b.type].name} alagou`, b.dir, 'drop'); sim.once('flooded'); } } }
    if (b.wet) { if (rise <= 0.05) b.wet = Math.max(0, b.wet - W.dry * dt); if (b.wet > W.stop) wear(sim, b, W.hurt * b.wet * dt); if (b.wet <= 0) b.wet = undefined; }
    if (b.run > 0 && b.hp < F.hp && !b.fire && (BUILDINGS[b.type].use || BUILDINGS[b.type].gen) && sim.rng.chance((F.worn / 60) * dt)) ignite(sim, b, 'máquina sem manutenção');
  }
  updateLost(sim, dt); for (const id of [...Q.team]) if (!s.colonists.some((c) => c.id === id) && !s.jeep?.crew.some((c) => c.id === id) && !s.moon.crew.some((c) => c.id === id) && !s.orbit.station?.crew.some((c) => c.id === id) && !s.orbit.rocket?.aboard?.some((c) => c.id === id)) { const still = s.life.gone.some((g) => g.id === id); if (still) leaveTeam(sim, id); }
  for (const c of teamOf(sim)) if (isElder(c)) { leaveTeam(sim, c.id); sim.toast('info', `${c.name} deixou a equipe de resgate depois de muitos chamados`, c.pos, 'cane'); }
  sync(sim, dt); for (const q of Q.calls) send(sim, q); updateDrill(sim, dt);
}
/** A lista de chamados sai do estado do mundo: nada fica preso nela. */
function sync(sim: Sim, dt: number) {
  const s = sim.s, Q = s.rescue, now: Omit<CallS, 'id' | 't'>[] = []; for (const c of s.colonists) { if (c.crit) now.push({ k: 'hurt', who: c.id, dir: c.pos, lv: c.crit.t / c.crit.dur }); if (c.lost) now.push({ k: 'lost', who: c.id, dir: c.pos, lv: Math.min(1, c.lost.t / 120) }); }
  for (const b of s.buildings) { if (b.fire) now.push({ k: 'fire', b: b.id, dir: b.dir, lv: b.fire }); if ((b.wet ?? 0) > W.stop) now.push({ k: 'flood', b: b.id, dir: b.dir, lv: b.wet! }); }
  const rank: Record<CallKind, number> = { hurt: 0, fire: 1, lost: 2, flood: 3 }; Q.calls = now.map((n) => { const old = Q.calls.find((q) => q.k === n.k && q.who === n.who && q.b === n.b); return old ? Object.assign(old, n, { t: old.t + dt }) : { ...n, id: s.nextId++, t: 0 }; }).sort((a, b) => rank[a.k] - rank[b.k] || b.lv - a.lv);
}
export const onCall = (sim: Sim, q: CallS) => sim.s.colonists.filter((c) => c.task?.kind === FIELD[q.k] && (q.who ? c.task.who === q.who : c.task.b === q.b));
/** Manda quem estiver mais perto; a equipe vem primeiro, mesmo de longe. */
function send(sim: Sim, q: CallS) {
  const need = CALLS[q.k].need + (q.k === 'fire' && q.lv > 0.5 ? 1 : 0), at = onCall(sim, q); if (at.length >= need) return; if (q.k === 'flood' && sim.eventPower('flood') > 0.3) return;
  const grave = q.k === 'hurt', reach = q.k === 'lost' ? 400 : 150, ok = sim.s.colonists.filter((c) => {
    if (c.id === q.who || isKid(c) || !isAdult(c) || c.down > 0 || c.lost || c.aboard !== undefined || c.via?.ph === 2 || ['aid', 'douse', 'pump', 'seek', 'trip', 'fly', 'dive', 'enter'].includes(c.task?.kind ?? '')) return false; const t = inTeam(sim, c);
    if (c.health < 34 || (c.task?.kind === 'care' && Math.min(c.needs.water, c.needs.food, c.needs.temp) < 18)) return false; if (isElder(c) && !grave) return false; if (!t && !grave && (c.task?.order || m(c.pos, q.dir) > reach)) return false; return true;
  }).map((c) => ({ c, v: m(c.pos, q.dir) - (inTeam(sim, c) ? 70 + 60 * (c.resq ?? 0) : 0) + (isElder(c) ? 60 : 0) + (c.hurt ? 25 : 0) })).sort((a, b) => a.v - b.v);
  for (const { c } of ok.slice(0, need - at.length)) { if (c.task?.order) c.queue.unshift({ ...c.task, phase: 0, t: 0 }); sim.drop(c); c.inside = 0; c.task = { kind: FIELD[q.k] as Task['kind'], who: q.who, b: q.b, phase: 0, t: 0 }; }
}
/** Manda alguém escolhido pelo jogador para o chamado. */
export function dispatch(sim: Sim, q: CallS, c: Colonist) { sim.drop(c); c.queue = []; c.task = { kind: FIELD[q.k] as Task['kind'], who: q.who, b: q.b, phase: 0, t: 0, order: true }; }

/** Socorre, põe na maca e leva para um leito. */
export function aidStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const v = sim.s.colonists.find((x) => x.id === t.who); if (!v?.crit) return 'done'; const pro = inTeam(sim, c), tr = c.resq ?? 0;
  if (!t.phase) { const w = walk(sim, c, v.pos, 1.15, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; t.t = 0; } return 'run'; }
  if (v.crit.by && v.crit.by !== c.id) return 'done'; v.crit.by = c.id; v.crit.held = pro ? 0.001 : LIFE.carry;
  if (t.phase === 1) { c.anim = 'pick'; face(c, v.pos); t.t += dt; if (t.t < (pro ? RESCUE.aid[0] + (RESCUE.aid[1] - RESCUE.aid[0]) * tr : LIFE.aid)) return 'run'; t.phase = 2; t.t = 0; const b = bed(sim, c.pos); t.b = b.id; }
  const b = sim.b(t.b) ?? bed(sim, c.pos), w = walk(sim, c, b.dir, BUILDINGS[b.type].radius + 1.7, dt); v.pos = moveAlong(c.pos, c.fwd, 0.6 / R); v.fwd = tangentTo(v.pos, c.pos); v.up = 0.72; if (w === 'moving') { c.anim = 'bear'; return 'run'; }
  if (w === 'blocked') { v.up = undefined; return 'fail'; } v.up = undefined; saved(sim, v, c.pos, c); c.xp.farm += 12; return 'done';
}
const bed = (sim: Sim, d: V3): Building => { let best = sim.s.buildings.find((b) => b.type === 'capsule')!, bd = 1e9; for (const b of sim.s.buildings) if (b.state === 'active' && !b.fire && (BUILDINGS[b.type].rest || b.type === 'rescuePost')) { const v = m(b.dir, d) - (b.type === 'medlab' || b.type === 'rescuePost' ? 25 : 0); if (v < bd) { bd = v; best = b; } } return best; };
/** Apaga o fogo com água, ou com areia quando ela falta. */
export function douseStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b); if (!b?.fire) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, BUILDINGS[b.type].radius + 2.7, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  if (c.health < 26) return 'fail'; face(c, b.dir); c.anim = 'spray'; const wet = sim.s.stock.water >= F.water * dt; if (wet) sim.s.stock.water -= F.water * dt; t.how = wet ? undefined : 'dig'; if (!wet) c.anim = 'dig';
  b.fire -= (inTeam(sim, c) ? F.crew + F.train * (c.resq ?? 0) : F.douse) * (wet ? 1 : F.sand) * dt; if (b.fire <= 0) { quench(sim, b); if (inTeam(sim, c)) c.resq = Math.min(1, (c.resq ?? 0) + 0.04); return 'done'; } return 'run';
}
export function pumpStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b); if (!b?.wet) return 'done'; if (!t.phase) { const w = walk(sim, c, b.dir, BUILDINGS[b.type].radius + 1.9, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, b.dir); c.anim = 'work'; b.wet -= (inTeam(sim, c) ? W.crew + W.train * (c.resq ?? 0) : W.pump) * dt; if (b.wet <= 0.02) { b.wet = undefined; sim.s.rescue.pumped++; sim.toast('good', `${BUILDINGS[b.type].name} está seca de novo`, b.dir, 'drop'); return 'done'; } return 'run';
}
/** Segue o sinal até quem se perdeu e indica o caminho. */
export function seekStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const v = sim.s.colonists.find((x) => x.id === t.who); if (!v?.lost) return 'done'; const w = walk(sim, c, v.pos, 2.4, dt); if (w === 'blocked') return 'fail'; if (w === 'moving') return 'run';
  v.lost = undefined; sim.s.rescue.found++; befriend(sim, v, c, 8); face(c, v.pos); face(v, c.pos); sim.toast('good', `${c.name} achou ${v.name}`, v.pos, 'eye'); tale(sim, [c.id, v.id], `${c.name} achou ${v.name} no meio da tempestade. Voltaram de mãos dadas, por segurança. E porque sim.`, 'eye'); sim.once('found');
  const home = sim.nearestStore(v.pos) ?? sim.s.buildings[0]; for (const x of [v, c]) if (!x.task || x === c) { x.task = null; x.queue.unshift({ kind: 'move', dir: offsetBearing(home.dir, x === v ? 0.4 : 0.7, (BUILDINGS[home.type].radius + 2) / R), phase: 0, t: 0 }); } return 'done';
}

// ------------------------------------------------------------ treino
export const drillWait = (sim: Sim) => Math.max(0, sim.s.rescue.last + RESCUE.every * 480 - sim.s.time);
export function whyNoDrill(sim: Sim, forced = false): string | null {
  const Q = sim.s.rescue; if (!post(sim)) return 'Construa o Posto de resgate'; if (teamOf(sim).length < 1) return 'A equipe está vazia'; if (Q.drill) return 'Treino em andamento'; if (Q.calls.length) return 'Há um chamado agora'; if (danger(sim)) return 'Espere o tempo abrir'; if (sim.dayPhase > 0.62) return 'O treino é de dia';
  if (sim.s.time < Q.last + (forced ? 240 : RESCUE.every * 480) && Q.last > 0) return 'A equipe ainda está descansando do último treino'; return null;
}
/** Pontos do circuito em volta do posto. */
export const course = (b: Building, i: number): V3 => offsetBearing(b.dir, i * 1.26 + b.rot, (BUILDINGS.rescuePost.radius + 3.2) / R);
export function startDrill(sim: Sim, forced = false): boolean {
  if (whyNoDrill(sim, forced)) return false; const b = post(sim)!; sim.s.rescue.drill = { t: 0, b: b.id }; sim.s.rescue.last = Math.round(sim.s.time); for (const c of teamOf(sim)) if (c.down <= 0 && c.aboard === undefined && !c.sick && !c.via && !c.task?.order && c.task?.kind !== 'care') { sim.drop(c); c.task = { kind: 'drill', b: b.id, phase: 0, t: 0 }; }
  sim.toast('info', 'A equipe de resgate começou o treino', b.dir, 'rescuePost'); return true;
}
function updateDrill(sim: Sim, dt: number) {
  const Q = sim.s.rescue, D = Q.drill; for (const c of teamOf(sim)) if (c.resq) c.resq = Math.max(0, c.resq - (RESCUE.fade / 480) * dt); if (!D) { if (Q.auto && teamOf(sim).length > 1 && sim.dayPhase > 0.06 && sim.dayPhase < 0.4 && !sim.s.family.on && !sim.s.feast.on) startDrill(sim); return; }
  D.t += dt; if (Q.calls.length) { Q.drill = null; Q.last = 0; return; } const l = sim.s.colonists.filter((c) => c.task?.kind === 'drill'); if (!l.length || D.t > RESCUE.drill * 3) Q.drill = null;
}
export function drillStep(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const b = sim.b(t.b), D = sim.s.rescue.drill; if (!b || !D) return 'done'; const i = Math.max(0, sim.s.rescue.team.indexOf(c.id)), st = Math.floor(t.phase / 2), go = course(b, i + st); t.dur = (t.dur ?? 0) + dt; if (t.dur > RESCUE.drill * 2.6) return 'fail';
  if (t.phase % 2 === 0) { const w = walk(sim, c, go, 0.6, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase++; t.t = 0; } return 'run'; }
  c.anim = (['spray', 'pick', 'jump', 'bear'] as const)[(i + st) % 4]; if (c.anim === 'spray') face(c, b.dir); t.t += dt; if (t.t < RESCUE.drill / 5) return 'run'; t.phase++; if (t.phase < 10) return 'run';
  c.resq = Math.min(1, (c.resq ?? 0) + RESCUE.gain * (1 + 0.15 * (b.level - 1))); for (const o of teamOf(sim)) if (o !== c && m(o.pos, c.pos) < 12) befriend(sim, c, o, 0.8); return 'done';
}
export const ready = (sim: Sim) => { const l = teamOf(sim); return l.length ? clamp(l.reduce((a, c) => a + (c.resq ?? 0), 0) / l.length) : 0; };
