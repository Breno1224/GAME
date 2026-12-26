import { angle, clamp, moveAlong, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { BUILDINGS } from '../../data/buildings';
import { GIANT as K, PART, PARTS, PART_IDS, type PartId } from '../../data/giant';
import type { Bag, ResId } from '../../data/resources';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, GiantS, GiantTask, Task } from '../state';
import { face, plantable, walk, type Res } from './colonists';
import { bagN, NODE_NAME, NODE_YIELD } from './jobs';
import { finishShape, shapeSpot, thirsty } from './shape';

/** O gigante: achar as partes, trazer, consertar, acordar e pôr para trabalhar. */
const m = (a: V3, b: V3) => angle(a, b) * R;
const thrift = (sim: Sim) => (sim.s.asters.perks.includes('joints') ? 0.6 : 1);
export const blankGiant = (): GiantS => ({ d: null, known: false, ph: 'lost', t: 0, parts: {}, name: K.name, pos: { x: 0, y: 1, z: 0 }, fwd: { x: 1, y: 0, z: 0 }, home: null, q: 60, task: null, queue: [], act: 'idle', load: {}, auto: true, did: { built: 0, moved: 0, dug: 0, sown: 0, fires: 0 } });
function site(sim: Sim, rng: Rng, ring: [number, number], room: number, taken: V3[]): V3 | null {
  const P = sim.planet; for (let t = 0; t < 1400; t++) {
    const slack = 1 + t / 500, d = offsetBearing(P.base, rng.range(0, 6.283), rng.range(ring[0] / Math.sqrt(slack), ring[1] * Math.sqrt(slack)) / R), c = P.grid.cellAt(d); if (!P.reach[c] || P.steep[c] || P.obst[c] || P.finalDepth(c) > -0.6 || P.slopeIn(d, room) > 1.1 * slack) continue;
    if (P.pois.some((p) => m(p.dir, d) < (p.def.radius ?? 5) + room + 3) || taken.some((q) => m(q, d) < room + 9) || sim.s.buildings.some((b) => m(b.dir, d) < BUILDINGS[b.type].radius + room + 1)) continue;
    if (sim.s.nodes.some((n) => n.amount > 0 && Math.abs(n.dir.x - d.x) < 0.05 && m(n.dir, d) < room + 1)) continue; return { x: d.x, y: d.y, z: d.z };
  } return null;
}
export function placeGiant(sim: Sim) {
  const G = sim.s.giant, rng = new Rng(sim.def.gen.seed + 7777), taken = [...sim.s.vaults.map((v) => v.d), ...sim.s.volcanoes.map((v) => v.d), ...sim.s.fossils.sites.map((v) => v.d), ...sim.s.lang.stones.map((v) => v.d), ...sim.s.springs.map((v) => v.d), ...sim.s.life.gone.map((v) => v.dir)];
  if (!G.d) { G.d = site(sim, rng, K.body, 5.5, taken); if (G.d) { G.pos = { ...G.d }; G.fwd = tangentTo(G.d, sim.planet.base); taken.push(G.d); } } else taken.push(G.d);
  for (const p of PARTS) if (!G.parts[p.id]) { const d = site(sim, rng, p.ring, 2.6, taken); if (d) { G.parts[p.id] = { d, st: 0, w: 0 }; taken.push(d); } }
}
const part = (sim: Sim, id: PartId) => sim.s.giant.parts[id];
export const fitted = (sim: Sim) => PART_IDS.filter((id) => part(sim, id)?.st === 4).length;
/** A inscrição foi lida, ou alguém passou por cima: agora se sabe onde está. */
export function knowPart(sim: Sim, id: PartId) {
  const G = sim.s.giant, p = part(sim, id); if (!p || p.st > 0) return; p.st = 1; G.known = true; if (G.ph === 'lost') G.ph = 'parts'; sim.toast('find', `${PART[id].name} do gigante: lugar marcado no mapa`, p.d, 'giant'); sim.once('giant:part'); sim.bus.emit('giant', { what: 'part', dir: p.d });
}
function found(sim: Sim) { const G = sim.s.giant; if (G.known || !G.d) return; G.known = true; if (G.ph === 'lost') G.ph = 'parts'; sim.toast('find', 'Um ombro de cerâmica, enorme, aparece na terra. Tem um corpo inteiro ali', G.d, 'giant'); sim.once('giant:found'); }

// ------------------------------------------------------------ resgate das partes
export function whyNoFetch(sim: Sim, id: PartId): string | null { const p = part(sim, id); return !p || p.st === 0 ? 'Decifre a pedra que conta onde está' : p.st >= 3 ? 'Já está junto do corpo' : p.go ? 'A equipe já está cuidando disso' : null; }
export function fetchPart(sim: Sim, id: PartId): boolean { if (whyNoFetch(sim, id)) return false; part(sim, id)!.go = true; return true; }
export function whyNoFit(sim: Sim, id: PartId): string | null { const p = part(sim, id); return !p || p.st < 3 ? 'A parte ainda não chegou' : p.st === 4 ? 'Já instalada' : p.paid ? 'Conserto em andamento' : !sim.has(PART[id].cost) ? 'Faltam materiais' : null; }
export function fitPart(sim: Sim, id: PartId): boolean { if (whyNoFit(sim, id)) return false; const p = part(sim, id)!; sim.pay(PART[id].cost); p.paid = true; p.w = 0; return true; }
/** Trabalho que espera gente: usado pela escolha de tarefas. */
export function giantJobs(sim: Sim): { kind: 'unearth' | 'mend'; id: PartId; d: V3 }[] {
  const G = sim.s.giant, out: { kind: 'unearth' | 'mend'; id: PartId; d: V3 }[] = []; if (G.ph !== 'parts' || !G.d) return out; for (const id of PART_IDS) { const p = part(sim, id); if (!p) continue; if ((p.st === 1 || p.st === 2) && p.go) { const n = sim.s.colonists.filter((c) => c.task?.kind === 'unearth' && c.task.poi === id).length; if (n < (p.st === 2 ? 1 : K.hands)) out.push({ kind: 'unearth', id, d: p.d }); } if (p.st === 3 && p.paid && sim.s.colonists.filter((c) => c.task?.kind === 'mend' && c.task.poi === id).length < K.hands) out.push({ kind: 'mend', id, d: G.d }); } return out;
}
export function unearthStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const G = sim.s.giant, id = t.poi as PartId, p = part(sim, id); if (!p || !G.d || p.st > 2) return 'done';
  if (p.st === 1) { const w = walk(sim, c, p.d, 2.9, dt); if (w === 'blocked') return 'fail'; if (w === 'moving') return 'run'; face(c, p.d); c.anim = 'dig'; c.xp.gather += dt; p.w += (dt * sim.skill(c, 'gather') * eff) / K.dig; if (p.w >= 1) { p.st = 2; p.w = 0; sim.toast('good', `${PART[id].name} fora da terra. Agora é levar até o corpo`, p.d, 'giant'); } return 'run'; }
  if (p.by && p.by !== c.id && sim.s.colonists.some((o) => o.id === p.by && o.task?.kind === 'unearth' && o.task.poi === id)) return 'done'; p.by = c.id;
  if (!t.phase) { const w = walk(sim, c, p.d, 1.9, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  // Trenó flutuante: a pessoa puxa, a parte vem atrás.
  const w = walk(sim, c, G.d, 6.2, dt); if (w === 'blocked') { t.t += dt; return t.t > 4 ? 'fail' : 'run'; } const back = m(p.d, c.pos); if (back > 2.3) p.d = moveAlong(p.d, tangentTo(p.d, c.pos), (back - 2.3) / R); if (w === 'moving') { c.anim = 'bear'; return 'run'; }
  p.st = 3; p.by = undefined; const i = PART_IDS.indexOf(id); p.d = offsetBearing(G.d, 0.6 + i * 1.18, 6.6 / R); sim.toast('good', `${PART[id].name} junto do corpo`, p.d, 'giant'); return 'done';
}
export function mendStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const G = sim.s.giant, id = t.poi as PartId, p = part(sim, id); if (!p || !G.d || p.st !== 3 || !p.paid) return 'done'; if (!t.phase) { const w = walk(sim, c, offsetBearing(G.d, c.id.length + (c.id.charCodeAt(c.id.length - 1) % 7) * 0.9, 4.6 / R), 0.9, dt); if (w === 'blocked') return 'fail'; if (w === 'there') t.phase = 1; return 'run'; }
  face(c, G.d); c.anim = 'build'; c.xp.build += dt; p.w += (dt * sim.skill(c, 'build') * eff) / K.fit; if (p.w < 1) return 'run'; p.st = 4; p.w = 1; const n = fitted(sim); sim.toast('good', n < PART_IDS.length ? `${PART[id].name} no lugar: ${n} de ${PART_IDS.length}` : 'O gigante está inteiro. Falta acordar', G.d, 'giant'); sim.bus.emit('giant', { what: 'fit', dir: G.d }); if (n === PART_IDS.length) sim.once('giant:whole'); return 'done';
}
export const whyNoWake = (sim: Sim): string | null => { const G = sim.s.giant; return G.ph === 'awake' || G.ph === 'waking' ? 'Já acordou' : fitted(sim) < PART_IDS.length ? `Faltam ${PART_IDS.length - fitted(sim)} partes` : null; };
export function wake(sim: Sim): boolean { const G = sim.s.giant; if (whyNoWake(sim) || !G.d) return false; G.ph = 'waking'; G.t = 0; G.pos = { ...G.d }; G.fwd = tangentTo(G.d, sim.planet.base); sim.bus.emit('giant', { what: 'wake', dir: G.d }); return true; }

// ------------------------------------------------------------ depois de acordar
/** Canto livre perto da vila, onde ele senta para carregar. */
function nook(sim: Sim): V3 { const P = sim.planet; for (let r = 17; r < 60; r += 2.5) for (let k = 0; k < 20; k++) { const d = offsetBearing(P.base, k * 0.314 + r, r / R), c = P.grid.cellAt(d); if (P.steep[c] || P.finalDepth(c) > -0.5 || P.slopeIn(d, 3.5) > 1.6 || P.pois.some((q) => m(q.dir, d) < 11) || sim.s.buildings.some((b) => m(b.dir, d) < BUILDINGS[b.type].radius + 5) || sim.s.life.gone.some((g) => m(g.dir, d) < 7)) continue; return { x: d.x, y: d.y, z: d.z }; } return { ...sim.s.giant.d! }; }
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
/** Um passo na direção pedida, desviando de casas e de água funda. `skip` é a construção para onde ele vai. */
export function stride(sim: Sim, want: V3, dt: number, pace = 1, skip?: number) {
  const G = sim.s.giant, P = sim.planet, up = G.pos, slow = G.q <= 0 ? 0.4 : 1; let v = { ...want }; const ghost = (G.stuck ?? 0) > 6;
  if (!ghost) for (const b of sim.s.buildings) { if (b.id === skip || BUILDINGS[b.type].water) continue; const lim = BUILDINGS[b.type].radius + 2.7, q = m(b.dir, up); if (q > lim + 3.5) continue; const to = tangentTo(up, b.dir); if (dot(to, want) < -0.3) continue; const k = clamp((lim + 3.5 - q) / 3.5, 0, 1.7), s = cross(up, to), sd = dot(s, want) >= 0 ? 1 : -1; v = { x: v.x - to.x * k + s.x * sd * k, y: v.y - to.y * k + s.y * sd * k, z: v.z - to.z * k + s.z * sd * k }; }
  const flat = (a: V3): V3 => { const k = dot(a, up), n = { x: a.x - up.x * k, y: a.y - up.y * k, z: a.z - up.z * k }, l = Math.hypot(n.x, n.y, n.z) || 1; return { x: n.x / l, y: n.y / l, z: n.z / l }; }; v = flat(v); const f = flat(G.fwd), s = cross(up, f), a = Math.atan2(dot(s, v), dot(f, v)), turn = clamp(a, -K.turn * dt, K.turn * dt), cs = Math.cos(turn), sn = Math.sin(turn); G.fwd = flat({ x: f.x * cs + s.x * sn, y: f.y * cs + s.y * sn, z: f.z * cs + s.z * sn });
  const go = Math.max(0, Math.cos(a)) * K.speed * pace * slow * dt, nx = moveAlong(up, G.fwd, go / R), deep = P.depth(P.grid.cellAt(nx), sim.s.env.hydro / 100); if (deep > 5.5 && !ghost) { G.stuck = (G.stuck ?? 0) + dt; G.fwd = flat({ x: G.fwd.x + s.x * 0.06, y: G.fwd.y + s.y * 0.06, z: G.fwd.z + s.z * 0.06 }); G.act = 'walk'; return; }
  G.pos = nx; G.fwd = flat(G.fwd); G.act = 'walk'; G.q = Math.max(0, G.q - K.walk * thrift(sim) * dt); G.odo = (G.odo ?? 0) + go;
}
function toward(sim: Sim, to: V3, reach: number, dt: number, skip?: number): boolean {
  const G = sim.s.giant, left = m(G.pos, to); if (left <= reach) { G.stuck = 0; G.near = undefined; return true; } if (G.near === undefined || left < G.near - 0.6) { G.near = left; if ((G.stuck ?? 0) < 6) G.stuck = 0; } else G.stuck = (G.stuck ?? 0) + dt; if ((G.stuck ?? 0) > 12) { G.stuck = 0; G.near = undefined; } stride(sim, tangentTo(G.pos, to), dt, 1, skip); return false;
}
const turnTo = (sim: Sim, d: V3) => { const G = sim.s.giant; if (m(G.pos, d) > 0.2) { const t = tangentTo(G.pos, d), k = 0.08; G.fwd = { x: G.fwd.x + (t.x - G.fwd.x) * k, y: G.fwd.y + (t.y - G.fwd.y) * k, z: G.fwd.z + (t.z - G.fwd.z) * k }; } };
const siteOf = (b: Building) => (b.state === 'site' ? b : b.up);
export const lacks = (b: Building): Bag => { const s = siteOf(b), out: Bag = {}; if (s) for (const [r, n] of Object.entries(s.cost) as [ResId, number][]) { const k = n - (s.got[r] ?? 0); if (k > 0) out[r] = k; } return out; };
/** O que ele pode fazer com o que está sob o dedo. */
export function whyNoGiant(sim: Sim, t: GiantTask): string | null {
  const G = sim.s.giant; if (G.ph !== 'awake') return 'O gigante ainda dorme'; if (t.k === 'build') { const b = sim.b(t.b); return !b || !siteOf(b) ? 'Não há obra aqui' : null; } if (t.k === 'clear') { const n = sim.s.nodes[t.node!]; return !n || n.amount <= 0 ? 'Nada para levar daqui' : NODE_YIELD[n.type].every((r) => sim.s.stock[r] >= sim.capOf(r)) ? 'O depósito está cheio disso' : null; }
  if (t.k === 'sow') return sim.s.stock.seeds < K.sow.seeds ? 'Faltam sementes' : null; return null;
}
export function askGiant(sim: Sim, t: GiantTask, queue = false): boolean { const G = sim.s.giant, why = whyNoGiant(sim, t); if (why) { sim.toast('warn', why, undefined, 'giant'); return false; } t.ask = true; if (queue && G.task) G.queue.push(t); else { drop(sim); G.queue = []; G.task = t; } return true; }
/** Larga o que estava fazendo e devolve a carga. */
export function drop(sim: Sim) { const G = sim.s.giant; if (bagN(G.load)) { sim.give(G.load); G.load = {}; } G.task = null; G.act = 'idle'; }
export function updateGiant(sim: Sim, dt: number) {
  const G = sim.s.giant; if (!G.d) return;
  if (G.ph === 'waking') { G.t += dt; if (G.t >= K.wake) { G.ph = 'awake'; G.q = 70; G.act = 'wave'; G.t = 0; G.home = nook(sim); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `acordou ${G.name}, o gigante` }); sim.toast('good', `${G.name} acordou`, G.pos, 'giant'); sim.once('giant:awake'); sim.bus.emit('giant', { what: 'awake', dir: G.pos }); for (const c of sim.s.colonists) c.needs.rest = Math.min(100, c.needs.rest + 15); } return; }
  if (G.ph !== 'awake') return; if (sim.pilot?.id === 'giant') { drive(sim, dt); return; } if (G.t < 6 && G.act === 'wave') { G.t += dt; return; }
  const t = G.task; if (t) { t.t = (t.t ?? 0) + dt; if (work(sim, t, dt)) { G.task = G.queue.shift() ?? null; G.act = 'idle'; G.stuck = 0; G.near = undefined; } return; }
  if (G.auto && G.q > K.low && Math.round(sim.s.time / dt) % 20 === 0) { const n = pick(sim); if (n) { G.task = n; return; } } rest(sim, dt);
}
function rest(sim: Sim, dt: number) {
  const G = sim.s.giant; if (!G.home || sim.s.buildings.some((b) => m(b.dir, G.home!) < BUILDINGS[b.type].radius + 2.6)) G.home = nook(sim); if (m(G.pos, G.home) > 1.2) { toward(sim, G.home, 0.9, dt); return; }
  if (G.act !== 'sit') { G.act = 'sit'; G.fwd = tangentTo(G.pos, sim.planet.base); } G.q = Math.min(100, G.q + (sim.dayPhase < 0.6 ? K.sun : K.night) * dt);
}
/** Sozinho, cuida primeiro do perigo, depois das obras. */
function pick(sim: Sim): GiantTask | null {
  const s = sim.s, G = s.giant, q = s.rescue.calls.find((x) => (x.k === 'fire' || x.k === 'flood') && sim.eventPower('flood') < 0.2); if (q) return { k: 'help', b: q.b }; if (G.q < 45) return null;
  const o = s.shapes.find((x) => !x.done && !thirsty(sim, x)); if (o) return { k: 'shape', id: o.id }; const b = s.buildings.find((x) => { const st = siteOf(x); if (!st || BUILDINGS[x.type].offshore) return false; const l = lacks(x), n = bagN(l); return n === 0 || (n >= 14 && Object.entries(l).some(([r, k]) => s.stock[r as ResId] >= Math.min(k!, 4))); }); return b ? { k: 'build', b: b.id } : null;
}
function work(sim: Sim, t: GiantTask, dt: number): boolean {
  const s = sim.s, G = s.giant, spend = () => (G.q = Math.max(0, G.q - K.work * thrift(sim) * dt)), pw = G.q <= 0 ? 0.35 : 1; if (t.k === 'move') return toward(sim, t.d!, 1.2, dt);
  if (t.k === 'help') { const b = sim.b(t.b); if (!b || (!b.fire && !b.wet)) return true; if (!toward(sim, b.dir, BUILDINGS[b.type].radius + 4.6, dt, b.id)) return false; turnTo(sim, b.dir); G.act = 'spray'; spend(); if (b.fire) { b.fire -= K.fire * pw * dt; if (b.fire <= 0) { b.fire = undefined; G.did.fires++; s.rescue.fires++; sim.toast('good', `${G.name} apagou o fogo em ${BUILDINGS[b.type].name}`, b.dir, 'giant'); sim.bus.emit('rescue', { what: 'out', dir: b.dir }); } } else if (b.wet) { b.wet -= K.pump * pw * dt; if (b.wet <= 0.02) { b.wet = undefined; s.rescue.pumped++; } } return false; }
  if (t.k === 'shape') { const o = s.shapes.find((x) => x.id === t.id); if (!o || o.done) return true; const at = shapeSpot(sim, o); if (!toward(sim, at, 5, dt)) return false; turnTo(sim, at); G.act = 'dig'; spend(); o.p += (dt * K.shape * pw) / o.work; if (o.p >= 1) { finishShape(sim, o); G.did.dug++; return true; } return G.q <= 0 && !t.ask; }
  if (t.k === 'sow') return sow(sim, t, dt, spend);
  if (t.k === 'clear') return clear(sim, t, dt, spend);
  const b = sim.b(t.b), st = b && siteOf(b); if (!b || !st) { if (bagN(G.load)) { sim.give(G.load); G.load = {}; } return true; }
  if (!t.ph) { const l = lacks(b); if (!bagN(l)) { t.ph = 2; return false; } const take: Bag = {}; let room = K.load; for (const [r, n] of Object.entries(l) as [ResId, number][]) { const k = Math.min(n, Math.floor(s.stock[r]), room); if (k > 0) { take[r] = k; room -= k; } } if (!bagN(take)) { if (t.ask && (t.w = (t.w ?? 0) + dt) < 40) { G.act = 'idle'; return false; } return true; }
    const depot = sim.nearestStore(G.pos); if (!depot) return true; if (!toward(sim, depot.dir, BUILDINGS[depot.type].radius + 3.4, dt, depot.id)) return false; turnTo(sim, depot.dir); G.act = 'lift'; t.w = (t.w ?? 0) + dt; if (t.w < 2.6) return false; t.w = 0; sim.pay(take); G.load = take; t.ph = 1; return false; }
  if (!toward(sim, b.dir, BUILDINGS[b.type].radius + 4, dt, b.id)) return false; turnTo(sim, b.dir);
  if (t.ph === 1) { G.act = 'lift'; t.w = (t.w ?? 0) + dt; if (t.w < 2) return false; t.w = 0; for (const [r, n] of Object.entries(G.load) as [ResId, number][]) { const room = Math.max(0, (st.cost[r] ?? 0) - (st.got[r] ?? 0)), k = Math.min(room, n); st.got[r] = (st.got[r] ?? 0) + k; if (n > k) sim.addStock(r, n - k); G.did.moved += k; } G.load = {}; t.ph = bagN(lacks(b)) ? 0 : 2; return false; }
  if (bagN(lacks(b))) { t.ph = 0; return false; } G.act = 'hammer'; spend(); const def = BUILDINGS[b.type], time = b.up?.time ?? def.time * (b.state === 'site' ? 1 : 0.7); st.progress += (dt * K.build * pw * sim.mult('build')) / time; if (st.progress >= 1) { if (b.state === 'site') sim.finish(b); else sim.finishUpgrade(b); G.did.built++; return true; } return false;
}
function clear(sim: Sim, t: GiantTask, dt: number, spend: () => void): boolean {
  const s = sim.s, G = s.giant, n = s.nodes[t.node!]; if (!n) return true; const yields = NODE_YIELD[n.type];
  if (!t.ph) { if (n.amount <= 0 || yields.every((r) => s.stock[r] >= sim.capOf(r))) return true; if (!toward(sim, n.dir, 3.6, dt)) return false; turnTo(sim, n.dir); G.act = 'dig'; spend(); t.w = (t.w ?? 0) + dt; if (t.w < 4) return false; t.w = 0; let k = Math.min(K.scoop, n.amount); while (k-- > 0) { const r = yields[n.k++ % yields.length]; n.amount--; G.load[r] = (G.load[r] ?? 0) + 1; sim.count('gathered', r, 1); } if (n.amount <= 0) { sim.nodeGone(t.node!); if (t.ask) sim.toast('info', `${NODE_NAME[n.type]}: tudo recolhido`, n.dir, 'giant'); } t.ph = 1; return false; }
  const st = sim.nearestStore(G.pos); if (!st) return true; if (!toward(sim, st.dir, BUILDINGS[st.type].radius + 3.4, dt, st.id)) return false; turnTo(sim, st.dir); G.act = 'lift'; t.w = (t.w ?? 0) + dt; if (t.w < 2) return false; t.w = 0; G.did.moved += bagN(G.load); for (const [r, k] of Object.entries(G.load) as [ResId, number][]) { const got = sim.addStock(r, k); if (got > 0) sim.bus.emit('gained', { res: r, n: got, dir: st.dir }); } G.load = {}; t.ph = 0; return n.amount <= 0;
}
function sow(sim: Sim, t: GiantTask, dt: number, spend: () => void): boolean {
  const s = sim.s, G = s.giant; if (!toward(sim, t.d!, 1.6, dt)) return false; G.act = 'sow'; spend(); t.w = (t.w ?? 0) + dt; if (t.w < 1.7) return false; t.w = 0; t.ph = (t.ph ?? 0) + 1; if (s.stock.seeds < K.sow.seeds) return true;
  for (let k = 0; k < 8; k++) { const d = offsetBearing(t.d!, t.ph * 0.9 + k * 0.7, (3 + ((t.ph * 5.3 + k * 3.1) % (K.sow.r - 3))) / R); if (!plantable(sim, d)) continue; s.stock.seeds -= K.sow.seeds; s.plants.push({ d, r: 4.2, s: Math.max(0.35, sim.vegStage) }); sim.life.dirty = true; G.did.sown++; sim.bus.emit('giant', { what: 'sow', dir: d }); break; } return t.ph >= K.sow.n;
}
/** Pilotado: anda para onde o jogador aponta; o trabalho escolhido continua valendo parado. */
function drive(sim: Sim, dt: number) { const G = sim.s.giant, p = sim.pilot!; if (p.v) { if (G.task) drop(sim); stride(sim, p.v, dt, p.run ? 1.35 : 1); return; } if (G.task) { if (work(sim, G.task, dt)) { G.task = null; G.act = 'idle'; } return; } if (G.act === 'walk') G.act = 'idle'; }
export function seekGiant(sim: Sim) {
  const s = sim.s, G = s.giant; if (!G.d || G.ph === 'awake' || s.time < 90) return; const P = sim.planet; if (!G.known && sim.explored[P.grid.cellAt(G.d)] && s.colonists.some((c) => m(c.pos, G.d!) < 15)) found(sim);
  for (const id of PART_IDS) { const p = part(sim, id); if (p?.st === 0 && G.known && s.colonists.some((c) => m(c.pos, p.d) < 5)) knowPart(sim, id); }
}
