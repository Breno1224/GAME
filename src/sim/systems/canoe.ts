import { add, angle, clamp, norm, offsetBearing, scale, tangentTo, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import type { Bag, ResId } from '../../data/resources';
import { CANOE, RUN_LOOT, type LaneKind } from '../../data/waters';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { CanoeS, Colonist, Task } from '../state';
import { reachOf, walk, type Res } from './colonists';
import { rejoice } from './family';
import { bagN, NODE_YIELD } from './jobs';
import { isAdult } from './population';
import { addRelic } from './museum';
import { befriend, tale, traitsOf } from './social';

/** Rios navegáveis: o caminho da nascente à foz, as corredeiras, a canoa e a balsa de carga. */
export interface River { pts: V3[]; /** Metros acumulados até cada ponto. */ at: number[]; len: number; lv: number[]; rapids: { x: number; name: string; fall: boolean; steep: number }[] }
const memo = new WeakMap<object, River | null>();
export function river(sim: Sim): River | null {
  const P = sim.planet; if (memo.has(P)) return memo.get(P)!; const out = trace(sim); memo.set(P, out); return out;
}
function trace(sim: Sim): River | null {
  const P = sim.planet, g = P.grid, L0 = g.cellAt(P.lake), start = P.wKind[L0] === 2 ? L0 : g.within(P.lake, 9 / R).find((c) => P.wKind[c] === 2); if (start === undefined) return null;
  const nb = (c: number) => [0, 1, 2, 3, 4, 5].map((k) => g.nbr[c * 6 + k]).filter((m) => m >= 0), body = new Set([start]), q = [start]; for (let i = 0; i < q.length; i++) for (const m of nb(q[i])) if (!body.has(m) && P.wKind[m] >= 2) { body.add(m); q.push(m); }
  const run = q.filter((c) => P.wKind[c] === 3), mouths = run.filter((c) => nb(c).some((m) => P.wKind[m] === 1)), end = (mouths.length ? mouths : run).reduce((a, c) => (a < 0 || P.wHigh[c] < P.wHigh[a] ? c : a), -1); if (end < 0) return null;
  /** Caminhos a partir de uma célula, preferindo o meio do canal; guarda o comprimento de verdade. */
  const flow = (from: number, ok: (c: number) => boolean, toll: (c: number) => number) => { const cost = new Map([[from, 0]]), len = new Map([[from, 0]]), prev = new Map<number, number>(), open = new Set([from]); while (open.size) { let c = -1, b = 1e9; for (const o of open) if (cost.get(o)! < b) { b = cost.get(o)!; c = o; } open.delete(c); for (const m of nb(c)) { if (!ok(m)) continue; const l = angle(g.dir(c), g.dir(m)) * R, w = b + l * toll(m); if (w < (cost.get(m) ?? 1e9) - 1e-9) { cost.set(m, w); len.set(m, len.get(c)! + l); prev.set(m, c); open.add(m); } } } return { len, path: (c: number) => { const p = [c]; while (prev.has(p[p.length - 1])) p.push(prev.get(p[p.length - 1])!); return p; } }; };
  // Da foz para cima: a nascente é o ponto mais distante por dentro da água.
  const up = flow(end, (c) => body.has(c), (c) => 1 + 1.4 / (0.2 + clamp(P.finalDepth(c), 0, 1.4))); let src = end; for (const c of run) if ((up.len.get(c) ?? 0) > up.len.get(src)!) src = c; if (up.len.get(src)! < CANOE.min) for (const c of q) if ((up.len.get(c) ?? 0) > up.len.get(src)!) src = c; const cells = up.path(src), had = up.len.get(src)!;
  // Rio curto: a descida continua pela costa, em água rasa, até uma enseada perto da vila.
  if (had < CANOE.min && mouths.length) { const sea = flow(end, (c) => c === end || (P.wKind[c] === 1 && P.finalDepth(c) > 0.02 && angle(g.dir(c), P.base) * R < 130), (c) => (P.finalDepth(c) > 2.6 ? 2.4 : P.finalDepth(c) < 0.4 ? 3 : 1)); const need = Math.min(CANOE.min - had, Math.max(...sea.len.values()) - 2); let to = end, bs = 1e9; for (const [c, l] of sea.len) if (l >= need && l < need + 5) { const v = angle(g.dir(c), P.base) * R; if (v < bs) { bs = v; to = c; } } cells.push(...sea.path(to).reverse().slice(1)); }
  if (cells.length < 8) return null; let pts = cells.map((c) => g.dir(c)); for (let t = 0; t < 3; t++) pts = pts.map((p, i) => (i && i < pts.length - 1 ? norm(add(scale(p, 2), add(pts[i - 1], pts[i + 1]))) : p));
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + angle(pts[i - 1], pts[i]) * R); let m = 1e9; const lv = cells.map((c) => (m = Math.min(m, P.wHigh[c]))), len = at[at.length - 1], idx = (x: number) => { const i = at.findIndex((v) => v >= x); return i < 0 ? at.length - 1 : i; }, gap = Math.max(CANOE.gap, len / 7);
  const cand: { x: number; s: number }[] = []; for (let x = 8; x < len - 6; x += 1.5) cand.push({ x, s: (P.wKind[cells[idx(x)]] === 2 ? -9 : 0) + lv[idx(x - 3)] - lv[idx(x + 3)] + hash01(Math.round(x), 3) * 0.05 });
  const rapids: River['rapids'] = []; for (const c of cand.sort((a, b) => b.s - a.s)) { if (rapids.length >= CANOE.rapids || c.s < -1) break; if (rapids.every((r) => Math.abs(r.x - c.x) >= gap)) rapids.push({ x: c.x, name: '', fall: c.s > 1.2, steep: clamp(c.s / 1.5) }); } rapids.sort((a, b) => a.x - b.x).forEach((r, i) => (r.name = CANOE.rapidNames[(sim.def.gen.seed + i * 3) % CANOE.rapidNames.length]));
  return { pts, at, len, lv, rapids };
}
/** Ponto do rio a `x` metros da nascente, com o rumo da correnteza. */
export function along(r: River, x: number): { d: V3; f: V3; i: number } { const v = clamp(x / r.len) * r.len; let i = 1; while (i < r.at.length - 1 && r.at[i] < v) i++; const k = clamp((v - r.at[i - 1]) / Math.max(1e-6, r.at[i] - r.at[i - 1])), a = r.pts[i - 1], b = r.pts[i]; const d = norm(add(scale(a, 1 - k), scale(b, k))); return { d, f: tangentTo(d, r.pts[Math.min(r.pts.length - 1, i + 1)]), i }; }
export const nearX = (r: River, d: V3) => { let b = 9, x = 0; r.pts.forEach((p, i) => { const a = angle(p, d); if (a < b) { b = a; x = r.at[i]; } }); return { x, far: b * R }; };
export const canoeHub = (sim: Sim) => sim.s.buildings.find((b) => b.type === 'canoeDock' && b.state === 'active');
/** Quanto do rio já tem água, de 0 a 1. */
export function riverFill(sim: Sim): number { const r = river(sim); if (!r) return 0; const P = sim.planet, f = sim.s.env.hydro / 100; let n = 0, k = 0; for (let i = 0; i < r.pts.length; i += 3) { n++; if (P.depth(P.grid.cellAt(r.pts[i]), f) > 0.12) k++; } return k / n; }
export const blankCanoe = (hub: number): CanoeS => ({ hub, name: CANOE.names[hub % CANOE.names.length], ph: 'dock', x: 0, t: 0, hull: 100, crew: [], rap: -1, lanes: [], pick: null, loot: {}, hits: 0, runs: 0, clean: 0, best: null, took: 0, say: [], raft: { on: true, x: 0, ph: 'dock', t: 0, hold: {}, node: -1, trips: 0, got: 0 } });
const rough = (sim: Sim) => sim.s.events.active.some((e) => e.warn < 6 && ['sandstorm', 'lightning', 'blizzard', 'acid', 'meteors', 'flood', 'hurricane'].includes(e.id));
const free = (sim: Sim) => sim.s.colonists.filter((c) => isAdult(c) && c.down <= 0 && c.aboard === undefined && !c.sick && !c.hurt && c.health > 40 && !['greet', 'fly', 'dive', 'enter', 'paddle', 'aid', 'douse'].includes(c.task?.kind ?? ''));
export const paddlers = (sim: Sim) => (sim.s.canoe?.crew ?? []).map((id) => sim.s.colonists.find((c) => c.id === id)).filter((c): c is Colonist => !!c);
/** Mão boa para o remo: os jeitos ajudam. */
export const steer = (l: Colonist[]) => clamp(0.52 + l.reduce((a, c) => a + 0.05 + traitsOf(c).reduce((b, t) => b + (['nimble', 'brave', 'calm', 'strong'].includes(t.id) ? 0.09 : 0), 0), 0), 0, 0.96);
const shut = (sim: Sim): string | null => (riverFill(sim) < 0.8 ? 'O rio ainda está raso demais' : sim.s.frost.firm ? 'O lago está congelado' : sim.ice && !sim.ice.melted(sim.planet.grid.cellAt(sim.planet.lake)) ? 'O rio ainda é gelo' : null);
export function whyNoRun(sim: Sim): string | null { const C = sim.s.canoe, h = canoeHub(sim); if (!C || !h) return 'Construa um Atracadouro de canoas na margem do rio'; if (C.ph !== 'dock') return 'A canoa está na água'; const w = shut(sim); if (w) return w; if (rough(sim)) return 'Esperando o tempo abrir'; if (C.hull < 70) return 'Remendando o casco'; return free(sim).length ? null : 'Ninguém livre para remar'; }
export function launchRun(sim: Sim, who: string[] = []): string | null {
  const w = whyNoRun(sim); if (w) return w; const C = sim.s.canoe!, h = canoeHub(sim)!, f = free(sim).sort((a, b) => (who.includes(b.id) ? 9 : 0) - (who.includes(a.id) ? 9 : 0) || steer([b]) - angle(b.pos, h.dir) * 0.6 - steer([a]) + angle(a.pos, h.dir) * 0.6).slice(0, CANOE.crew); Object.assign(C, { ph: 'board', t: 0, crew: f.map((c) => c.id), loot: {}, hits: 0, rap: -1, pick: null, took: 0, say: [] }); for (const c of f) sim.order(c, { kind: 'paddle', b: h.id }); return null;
}
export function paddleTask(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const C = sim.s.canoe, h = canoeHub(sim); if (!C || !h || C.ph !== 'board' || !C.crew.includes(c.id)) return 'done'; const w = walk(sim, c, h.dir, reachOf(h), dt); if (w === 'blocked') { C.crew = C.crew.filter((x) => x !== c.id); return 'fail'; } if (w === 'there') { for (const [r, n] of Object.entries(c.inv) as [ResId, number][]) sim.addStock(r, n); c.inv = {}; c.aboard = h.id; } return 'run';
}
function land(sim: Sim, at: V3) { for (const c of paddlers(sim)) { c.aboard = undefined; c.up = undefined; c.pos = { ...at }; if (c.task?.kind === 'paddle') sim.drop(c); c.queue = c.queue.filter((t) => t.kind !== 'paddle'); c.anim = 'idle'; } const C = sim.s.canoe!; C.crew = []; }
/** Os três caminhos de uma corredeira: um liso, um com pedra, um com coisas presas. */
export function lanesOf(sim: Sim, i: number): LaneKind[] { const l: LaneKind[] = ['tongue', 'rock', 'loot'], n = sim.s.canoe!.runs * 7 + i * 3 + sim.def.gen.seed; for (let k = 2; k > 0; k--) { const j = Math.floor(hash01(n, k + 11) * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } return l; }
export function choose(sim: Sim, lane: number) { const C = sim.s.canoe; if (C?.ph === 'rapid' && C.pick === null) C.pick = lane; }
function shoot(sim: Sim) {
  const C = sim.s.canoe!, r = river(sim)!, q = r.rapids[C.rap], crew = paddlers(sim), s = steer(crew), n = C.runs * 13 + C.rap; let k = C.pick; const own = k !== null; if (k === null) k = hash01(n, 5) < s ? C.lanes.indexOf('tongue') : Math.floor(hash01(n, 6) * 3); const what = C.lanes[k], give = (b: Bag) => { for (const [x, m] of Object.entries(b) as [ResId, number][]) C.loot[x] = (C.loot[x] ?? 0) + m; };
  if (what === 'rock') { C.hits++; C.hull = Math.max(0, C.hull - CANOE.hit * (q.fall ? 1.3 : 1)); C.say.push(`${q.name}: a pedra ganhou`); sim.bus.emit('canoe', { what: 'hit' }); for (const c of crew) c.needs.temp = Math.max(20, c.needs.temp - 8); }
  else if (what === 'loot') { const ok = hash01(n, 8) < s + (own ? 0.12 : 0); if (ok) { give(RUN_LOOT[Math.floor(hash01(n, 9) * RUN_LOOT.length) % RUN_LOOT.length]); C.say.push(`${q.name}: encheram o fundo da canoa`); sim.bus.emit('canoe', { what: 'loot' }); } else { C.hits++; C.hull = Math.max(0, C.hull - CANOE.hit * 0.5); C.say.push(`${q.name}: a galhada segurou a canoa`); sim.bus.emit('canoe', { what: 'hit' }); } }
  else { give({ wood: 3, fiber: 2 }); C.say.push(`${q.name}: passaram pelo meio do V`); sim.bus.emit('canoe', { what: 'clean' }); } C.x = q.x + 4; C.ph = 'run'; C.pick = null;
}
/** Medalhas: descidas sem bater nenhuma vez. */
export const medal = (sim: Sim) => { const n = sim.s.canoe?.clean ?? 0; return n >= 6 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0; };
export const paddleMult = (sim: Sim, k: string) => (k === 'boat' || k === 'carry' ? 1 + medal(sim) * (k === 'boat' ? 0.05 : 0.02) : 1);
export function updateCanoe(sim: Sim, dt: number) {
  const h = canoeHub(sim); if (!h) { if (sim.s.canoe?.crew.length) land(sim, sim.planet.base); return; } const r = river(sim); if (!r) return; const C = (sim.s.canoe ??= blankCanoe(h.id)), home = nearX(r, h.dir).x; if (C.hub !== h.id) C.hub = h.id; C.t += dt; const crew = paddlers(sim);
  if (C.ph === 'dock') { C.x = home; C.hull = Math.min(100, C.hull + 0.9 * dt); }
  else if (C.ph === 'board') { C.x = home; const on = crew.filter((c) => c.aboard === h.id); if (!crew.length) C.ph = 'dock'; else if (on.length === crew.length || (on.length && C.t > CANOE.board)) { for (const c of crew) if (c.aboard !== h.id) { c.queue = c.queue.filter((t) => t.kind !== 'paddle'); if (c.task?.kind === 'paddle') sim.drop(c); } C.crew = on.map((c) => c.id); C.ph = 'up'; C.t = 0; sim.toast('info', `${on.map((c) => c.name).join(' e ')} remando rio acima na ${C.name}`, h.dir, 'canoe'); sim.once('canoe:go'); } }
  else {
    if (!crew.length) { C.ph = 'dock'; return; } C.took += dt;
    if (C.ph === 'up') { C.x -= CANOE.up * dt * 1.6; if (C.x <= 1) { C.x = 1; C.ph = 'run'; C.took = 0; } }
    else if (C.ph === 'run') { C.x += CANOE.down * (1 + 0.25 * Math.sin(C.x * 0.3)) * dt; const i = r.rapids.findIndex((q, k) => k > C.rap && C.x >= q.x - 4); if (i >= 0) { C.rap = i; C.lanes = lanesOf(sim, i); C.pick = null; C.ph = 'rapid'; C.t = 0; C.x = r.rapids[i].x - 4; sim.bus.emit('canoe', { what: 'rapid' }); sim.once('rapid'); } if (C.x >= r.len - 1) { C.ph = 'home'; C.took = Math.round(C.took); finish(sim, crew); } }
    else if (C.ph === 'rapid') { C.x += 0.18 * dt; if (C.pick !== null ? C.t > 1.2 : C.t >= CANOE.pick) shoot(sim); if (C.hull <= 0) { const at = sim.nav.freeNear(along(r, C.x).d, sim.s.env.hydro / 100, 26); for (const c of crew) { c.needs.temp = Math.max(10, c.needs.temp - 25); c.needs.energy = Math.max(10, c.needs.energy - 20); } C.loot = {}; C.ph = 'dock'; C.runs++; sim.toast('warn', `A ${C.name} virou! ${crew.map((c) => c.name).join(' e ')} nadaram até a margem`, along(r, C.x).d, 'canoe'); sim.once('canoe:over'); land(sim, at >= 0 ? sim.planet.grid.dir(at) : h.dir); return; } }
    else { const k = Math.sign(home - C.x); C.x += k * CANOE.up * 1.5 * dt; if (Math.abs(C.x - home) < 1) { for (const [x, n] of Object.entries(C.loot) as [ResId, number][]) sim.addStock(x, n); C.ph = 'dock'; land(sim, sim.planet.grid.dir(Math.max(0, sim.nav.freeNear(offsetBearing(h.dir, 0, 0), sim.s.env.hydro / 100, 16)))); } }
    const p = along(r, C.x), up = surface(sim, p.d) - sim.planet.heightAt(p.d); paddlers(sim).forEach((c, i) => { const o = norm(add(p.d, scale(p.f, ((i ? -0.55 : 0.5) * (C.ph === 'up' || (C.ph === 'home' && home < C.x) ? -1 : 1)) / R))); c.pos = o; c.up = up + 0.12; c.fwd = C.ph === 'up' || (C.ph === 'home' && home < C.x) ? scale(p.f, -1) : p.f; c.inside = 0; c.anim = C.ph === 'rapid' ? 'sit' : 'paddle'; });
  }
  raft(sim, r, home, dt);
}
export const surface = (sim: Sim, d: V3) => { const P = sim.planet, c = P.grid.cellAt(d); return P.waterLevel(c, sim.s.env.hydro / 100); };
function finish(sim: Sim, crew: Colonist[]) {
  const C = sim.s.canoe!; C.runs++; const ok = C.hits === 0, was = medal(sim); if (ok) C.clean++; const first = C.best === null; if (C.best === null || C.took < C.best) C.best = C.took; rejoice(sim, crew, 0.7); if (crew[1]) befriend(sim, crew[0], crew[1], ok ? 9 : 6); tale(sim, crew.map((c) => c.id), ok ? `Desceram o rio inteiro na ${C.name} sem encostar em uma pedra.` : `Desceram o rio na ${C.name}. ${C.say.find((s) => /pedra|galhada/.test(s)) ?? ''}.`, 'canoe');
  if (first) addRelic(sim, 'k_paddle'); sim.toast('good', ok ? `Descida limpa! ${C.name} chegou à foz sem bater` : `A ${C.name} chegou à foz`, undefined, 'canoe'); if (medal(sim) > was) sim.once('canoe:medal' + medal(sim)); sim.once('canoe:end');
}
/** A balsa de carga desce e sobe sozinha, presa ao cabo guia, juntando o que há nas margens. */
function raft(sim: Sim, r: River, home: number, dt: number) {
  const C = sim.s.canoe!, F = C.raft, S = sim.s, hub = canoeHub(sim)!, cap = CANOE.hold * hub.level; if (F.ph === 'dock') { F.x = home; F.t -= dt; if (!F.on || F.t > 0 || shut(sim) || rough(sim) || hub.paused || hub.hp <= 0) return; F.node = pickNode(sim, r, home); if (F.node < 0) { F.t = 30; return; } F.ph = 'go'; return; }
  if (F.ph === 'go') { const n = S.nodes[F.node]; if (!n || n.amount <= 0) { F.node = bagN(F.hold) < cap ? pickNode(sim, r, F.x) : -1; if (F.node < 0) F.ph = 'home'; return; } const x = nearX(r, n.dir).x, d = x - F.x; if (Math.abs(d) < 0.8) { F.ph = 'load'; F.t = CANOE.load; } else F.x += Math.sign(d) * Math.min(Math.abs(d), CANOE.raft * (d > 0 ? 1.35 : 1) * dt); return; }
  if (F.ph === 'load') { F.t -= dt; if (F.t > 0) return; const n = S.nodes[F.node], k = n ? Math.min(Math.ceil(n.amount), 6, cap - bagN(F.hold)) : 0; if (n && k > 0) { const y = NODE_YIELD[n.type][0]; n.amount -= k; F.hold[y] = (F.hold[y] ?? 0) + k; if (n.amount <= 0) sim.nodeGone(F.node); } F.node = bagN(F.hold) < cap ? pickNode(sim, r, F.x) : -1; F.ph = F.node < 0 ? 'home' : 'go'; return; }
  const d = home - F.x; F.x += Math.sign(d) * Math.min(Math.abs(d), CANOE.raft * 1.2 * dt); if (Math.abs(d) < 0.8) { let n = 0; for (const [x, m] of Object.entries(F.hold) as [ResId, number][]) { sim.addStock(x, m); sim.count('gathered', x, m); n += m; } F.hold = {}; F.got += n; F.trips++; F.ph = 'dock'; F.t = CANOE.rest; if (n) { sim.toast('info', `A balsa trouxe ${n} de carga pelo rio`, hub.dir, 'canoe'); sim.once('raft'); } }
}
function pickNode(sim: Sim, r: River, x: number): number { let b = -1, bs = 1e9; sim.s.nodes.forEach((n, i) => { if (n.amount <= 0 || (n.type as string) === 'relic') return; const y = NODE_YIELD[n.type][0]; if (sim.s.stock[y] >= sim.capOf(y) * 0.95) return; const q = nearX(r, n.dir); if (q.far > CANOE.reach || !sim.explored[sim.planet.grid.cellAt(n.dir)]) return; const v = Math.abs(q.x - x) + q.far; if (v < bs) { bs = v; b = i; } }); return b; }
