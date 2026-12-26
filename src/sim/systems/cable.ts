import { heightOf } from './floors';
import { angle, cross, moveAlong, slerp, smoothstep, tangentTo, type V3 } from '../../core/math';
import { CABLE, cableCost } from '../../data/cable';
import { BUILDINGS } from '../../data/buildings';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import { R, type Planet } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, CableLine, Colonist } from '../state';

export interface CableShape { len: number; /** Altura do cabo acima do raio do planeta, a cada 2 m. */ h: number[]; towers: { t: number; h: number; ground: number }[] }
/** Forma do cabo: sai baixo da estação, sobe por cima do relevo e dos telhados, apoiado em torres, com uma barriga leve em cada vão. */
export function cableShape(P: Planet, a: V3, b: V3, roof: (d: V3) => number = () => 0): CableShape {
  const len = angle(a, b) * R, n = Math.max(2, Math.ceil(len / 2)), g: number[] = [], need: number[] = [];
  for (let i = 0; i <= n; i++) { const d = slerp(a, b, i / n), c = P.grid.cellAt(d), e = i === 0 || i === n; g.push(P.heightAt(d)); const w = Math.min(i, n - i) * (len / n), k = smoothstep(0, CABLE.ramp, w); need.push(e ? P.heightAt(d) + CABLE.top : Math.max(P.heightAt(d) + roof(d) * k, P.finalDepth(c) > 0.1 ? P.wHigh[c] : -99) + CABLE.top + (CABLE.clear - CABLE.top) * k); }
  // Corda esticada por cima dos obstáculos: só os pontos que ela toca viram apoio.
  const up: number[] = []; for (let i = 0; i <= n; i++) { while (up.length > 1) { const p = up[up.length - 2], q = up[up.length - 1]; if ((need[q] - need[p]) * (i - p) <= (need[i] - need[p]) * (q - p)) up.pop(); else break; } up.push(i); }
  const sup: { i: number; h: number }[] = [];
  up.forEach((i, k) => { if (k) { const p = up[k - 1], L = ((i - p) / n) * len, m = Math.ceil(L / CABLE.span); for (let j = 1; j < m; j++) { const q = Math.round(p + ((i - p) * j) / m); sup.push({ i: q, h: need[p] + ((need[i] - need[p]) * (q - p)) / (i - p) }); } } sup.push({ i, h: need[i] }); });
  const h: number[] = [];
  for (let k = 0; k < sup.length - 1; k++) { const p = sup[k], q = sup[k + 1], L = ((q.i - p.i) / n) * len, sag = Math.min(1.7, (L * L) / 850); for (let i = p.i; i < q.i; i++) { const t = (i - p.i) / (q.i - p.i); h[i] = p.h + (q.h - p.h) * t - 4 * sag * t * (1 - t); } }
  h[n] = sup[sup.length - 1].h;
  return { len, h, towers: sup.slice(1, -1).map((s) => ({ t: s.i / n, h: s.h, ground: g[s.i] })) };
}
const shapes = new WeakMap<Sim, { key: string; m: Map<number, CableShape> }>();
/** Muda quando uma obra nova pode obrigar o cabo a subir. */
export const shapeKey = (sim: Sim) => `${sim.s.buildings.length}:${sim.s.buildings[sim.s.buildings.length - 1]?.id}`;
export function shapeOf(sim: Sim, l: CableLine): CableShape {
  const key = shapeKey(sim); let q = shapes.get(sim); if (!q || q.key !== key) shapes.set(sim, (q = { key, m: new Map() })); let s = q.m.get(l.id); if (s) return s;
  const roof = (d: V3) => { let h = 0; for (const b of sim.s.buildings) { const D = BUILDINGS[b.type]; if (b.type !== 'cableStation' && D.height > 1 && Math.abs(b.dir.x - d.x) < 0.08 && angle(b.dir, d) * R < D.radius + 1.8) h = Math.max(h, heightOf(b) + (b.lift ?? 0) - 1.2); } return Math.min(h, 11); };
  q.m.set(l.id, (s = cableShape(sim.planet, sim.b(l.a)!.dir, sim.b(l.b)!.dir, roof))); return s;
}
export const cableH = (s: CableShape, t: number) => { const x = Math.max(0, Math.min(1, t)) * (s.h.length - 1), i = Math.min(s.h.length - 2, Math.floor(x)); return s.h[i] + (s.h[i + 1] - s.h[i]) * (x - i); };
/** Posição de uma cabine (0 ou 1) no cabo, de 0 (estação a) a 1 (estação b). */
export const cabAt = (l: CableLine, cab: 0 | 1) => (cab ? 1 - l.p : l.p);

const ok = (b: Building | undefined) => !!b && b.state === 'active' && !b.paused && b.hp > 0;
/** Ritmo: sem energia, a manivela de emergência leva as cabines devagar até a estação. */
export const cableRate = (sim: Sim, l: CableLine) => { const a = sim.b(l.a), b = sim.b(l.b); return ok(a) && ok(b) && Math.max(a!.pw, b!.pw) > 0.2 ? 1 : 0.22; };
export const linesOf = (sim: Sim, b: Building) => sim.s.lines.filter((l) => l.a === b.id || l.b === b.id);

/** Saltos de cabo até uma estação vizinha de um depósito (0 = já é vizinha). Fora do mapa = sem ligação. */
const hops = new WeakMap<Sim, { t: number; key: string; m: Map<number, number> }>();
export function hopsOf(sim: Sim): Map<number, number> {
  const s = sim.s, key = `${s.lines.length}:${s.buildings.length}`, old = hops.get(sim); if (old && old.key === key && Math.abs(s.time - old.t) < 2) return old.m;
  const m = new Map<number, number>(), q: number[] = [], st = s.buildings.filter((b) => b.type === 'cableStation' && b.state === 'active');
  for (const b of st) if (s.buildings.some((x) => x.state === 'active' && BUILDINGS[x.type].cap && angle(x.dir, b.dir) * R < CABLE.store)) { m.set(b.id, 0); q.push(b.id); }
  for (let i = 0; i < q.length; i++) for (const l of s.lines) { const o = l.a === q[i] ? l.b : l.b === q[i] ? l.a : -1; if (o >= 0 && !m.has(o) && cableRate(sim, l) === 1) { m.set(o, m.get(q[i])! + 1); q.push(o); } }
  hops.set(sim, { t: s.time, key, m }); return m;
}
/** Estação longe da vila, ligada por cabo a um depósito: recebe e entrega materiais. */
export const isOutpost = (sim: Sim, b: Building) => b.type === 'cableStation' && b.state === 'active' && (hopsOf(sim).get(b.id) ?? 0) > 0;

export function planCable(sim: Sim, a: Building, b: Building): { len: number; cost: Bag; why: string | null } {
  const bad = (why: string) => ({ len: 0, cost: {}, why }); if (!sim.tech('cableway')) return bad('Pesquise Teleférico');
  if (a === b || a.type !== 'cableStation' || b.type !== 'cableStation') return bad('Escolha outra estação de teleférico');
  if (a.state !== 'active' || b.state !== 'active') return bad('Obra em andamento');
  if (sim.s.lines.some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id))) return bad('Estas estações já estão ligadas');
  if (linesOf(sim, a).length > 2 || linesOf(sim, b).length > 2) return bad('Cada estação aceita até três cabos');
  const len = angle(a.dir, b.dir) * R, cost = cableCost(len); return { len, cost, why: len > CABLE.max ? `Distância maior que ${CABLE.max} m` : len < 12 ? 'Perto demais: vá a pé' : sim.has(cost) ? null : 'Faltam materiais' };
}
export function addCable(sim: Sim, a: Building, b: Building): CableLine | null {
  const p = planCable(sim, a, b); if (p.why) return null; sim.pay(p.cost);
  const l: CableLine = { id: sim.s.nextId++, a: a.id, b: b.id, len: p.len, p: 0, dir: 1, wait: CABLE.dwell, hold: [{}, {}] };
  sim.s.lines.push(l); sim.navV++; sim.bus.emit('cable', { id: l.id }); sim.once('cable'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: 'ligou um teleférico' }); return l;
}
export function cutCable(sim: Sim, l: CableLine, refund = true) {
  for (const h of l.hold) sim.give(h); if (refund) for (const [r, n] of Object.entries(cableCost(l.len)) as [ResId, number][]) sim.addStock(r, Math.floor(n * 0.6));
  for (const c of sim.crew) if (c.via?.line === l.id) { if (c.via.ph === 2) { const st = sim.b(c.via.from) ?? sim.b(c.via.to); if (st) c.pos = sim.beside(st); c.up = undefined; } c.via = undefined; c.path = undefined; c.pathKey = undefined; }
  sim.s.lines = sim.s.lines.filter((x) => x !== l); shapes.get(sim)?.m.delete(l.id); sim.navV++; sim.bus.emit('cable', { id: l.id });
}

/** Carga esperando na estação segue para o lado mais perto de um depósito. */
function swap(sim: Sim, l: CableLine, cab: 0 | 1, at: Building, other: Building) {
  const m = hopsOf(sim), h = l.hold[cab], here = m.get(at.id), there = m.get(other.id);
  for (const [r, n] of Object.entries(h) as [ResId, number][]) { if (!here) { sim.addStock(r, n); sim.bus.emit('gained', { res: r, n, dir: at.dir }); } else at.in[r] = (at.in[r] ?? 0) + n; delete h[r]; }
  if (there === undefined || (here !== undefined && there >= here)) return; let kg = CABLE.kg;
  for (const [r, n] of Object.entries(at.in) as [ResId, number][]) { const k = Math.min(Math.floor(n), Math.floor(kg / RESOURCES[r].kg)); if (k <= 0) continue; h[r] = (h[r] ?? 0) + k; kg -= k * RESOURCES[r].kg; at.in[r]! -= k; if (at.in[r]! < 0.01) delete at.in[r]; }
}
export function updateCable(sim: Sim, dt: number) {
  for (const l of sim.s.lines) {
    const a = sim.b(l.a), b = sim.b(l.b); if (!a || !b) continue; const k = cableRate(sim, l);
    if (l.wait > 0) { l.wait -= dt * (k < 1 ? 0.5 : 1); continue; }
    l.p += (l.dir * CABLE.speed * k * dt) / l.len;
    if (l.p >= 1 || l.p <= 0) { l.p = l.p >= 1 ? 1 : 0; l.dir = l.p ? -1 : 1; l.wait = CABLE.dwell; swap(sim, l, 0, l.p ? b : a, l.p ? a : b); swap(sim, l, 1, l.p ? a : b, l.p ? b : a); }
  }
}

/** Vale a pena ir de teleférico? Escolhe a primeira linha da viagem, comparando com o caminho a pé. */
export function planRide(sim: Sim, c: Colonist, to: V3, reach: number, path: V3[] | null, key: string): boolean {
  const s = sim.s; if (!s.lines.length || c.via) return false; if (c.rode?.key !== key) c.rode = undefined; const WALK = 4.3, fill = s.env.hydro / 100, zone = (d: V3, r: number) => { for (const x of sim.planet.grid.within(d, r / R)) { const z = sim.nav.region(x, fill, sim.navV); if (z) return z; } return 0; };
  let direct = Infinity; if (path) { direct = 0; let p = c.pos; for (const q of path) { direct += angle(p, q) * R; p = q; } direct /= WALK; if (direct < 7) return false; }
  const st = s.buildings.filter((b) => b.type === 'cableStation' && b.state === 'active' && linesOf(sim, b).length), zs = new Map(st.map((b) => [b.id, zone(b.dir, BUILDINGS.cableStation.radius + 2)])), z0 = zone(c.pos, 3), z1 = zone(to, reach + 1);
  const foot = (a: V3, za: number, b: V3, zb: number) => (za && za === zb ? (angle(a, b) * R * 1.18) / WALK : Infinity);
  // Dijkstra miúdo entre estações: cada passo é uma linha de cabo ou uma caminhada entre estações.
  const cost = new Map<number, number>(), first = new Map<number, { line: number; from: number; to: number } | null>(), open = new Set<number>();
  for (const b of st) { const w = foot(c.pos, z0, b.dir, zs.get(b.id)!); if (w < Infinity) { cost.set(b.id, w); first.set(b.id, null); open.add(b.id); } }
  while (open.size) {
    let u = -1; for (const i of open) if (u < 0 || cost.get(i)! < cost.get(u)!) u = i; open.delete(u); const bu = sim.b(u)!, f = first.get(u)!;
    const relax = (v: number, w: number, leg: { line: number; from: number; to: number } | null) => { const n = cost.get(u)! + w; if (n < (cost.get(v) ?? Infinity)) { cost.set(v, n); first.set(v, leg); open.add(v); } };
    for (const l of linesOf(sim, bu)) if (cableRate(sim, l) === 1 && !c.rode?.lines.includes(l.id)) { const v = l.a === u ? l.b : l.a; relax(v, l.len / CABLE.speed + CABLE.dwell * 1.6 + 1, f ?? { line: l.id, from: u, to: v }); }
    if (f) for (const b of st) if (b.id !== u) { const w = foot(bu.dir, zs.get(u)!, b.dir, zs.get(b.id)!); if (w < Infinity) relax(b.id, w, f); }
  }
  let best: { line: number; from: number; to: number } | null = null, bt = direct * 0.9;
  for (const b of st) { const f = first.get(b.id); if (!f) continue; const t = cost.get(b.id)! + foot(b.dir, zs.get(b.id)!, to, z1); if (t < bt) { bt = t; best = f; } }
  if (!best) return false; c.via = { ...best, ph: 0, cab: 0, key }; return true;
}
/** Espera na estação até a cabine encostar. Devolve true enquanto a pessoa estiver embarcada ou esperando. */
export function board(sim: Sim, c: Colonist): boolean {
  const v = c.via!, l = sim.s.lines.find((x) => x.id === v.line), st = sim.b(v.from); if (!l || !st || !sim.b(v.to) || cableRate(sim, l) < 1) { c.via = undefined; c.path = undefined; c.pathKey = undefined; return false; }
  c.anim = 'idle'; c.fwd = tangentTo(c.pos, sim.b(v.to)!.dir); const end = l.a === v.from ? 0 : 1; if (l.wait <= 0.2) return true;
  const cab = (l.p === end ? 0 : 1) as 0 | 1; if (sim.crew.filter((x) => x.via?.line === l.id && x.via.ph === 2 && x.via.cab === cab).length >= CABLE.seats) return true;
  v.ph = 2; v.cab = cab; c.rode = { key: v.key, lines: [...(c.rode?.lines ?? []), l.id] }; return true;
}
/** Ponto do outro lado, para o rumo não virar perto do fim da linha. */
const offA = (a: V3, m: V3): V3 => ({ x: 2 * m.x - a.x, y: 2 * m.y - a.y, z: 2 * m.z - a.z });
/** Quem está na cabine só olha a vista: nada interrompe a travessia. */
export function riding(sim: Sim, c: Colonist): boolean {
  const v = c.via; if (!v || v.ph !== 2) return false; const l = sim.s.lines.find((x) => x.id === v.line), a = l && sim.b(l.a), b = l && sim.b(l.b); if (!l || !a || !b) { c.via = undefined; c.up = undefined; return false; }
  const t = cabAt(l, v.cab), sh = shapeOf(sim, l), end = l.a === v.to ? 0 : 1; c.anim = 'sit';
  // As cabines correm em cabos paralelos, uma de cada lado, e quem embarca se espalha por dentro.
  const mid = slerp(a.dir, b.dir, t), k = c.id.charCodeAt(c.id.length - 1), side = cross(mid, tangentTo(mid, t < 0.5 ? b.dir : offA(a.dir, mid))); c.pos = moveAlong(moveAlong(mid, side, ((v.cab ? -1 : 1) * CABLE.gap + ((k % 2) - 0.5) * 0.5) / R), tangentTo(mid, b.dir), (t < 0.97 ? ((k >> 1) % 2) - 0.5 : 0) / R); c.up = Math.max(0.2, cableH(sh, t) - sim.planet.heightAt(c.pos) - 2.5); c.fwd = tangentTo(c.pos, sim.b(v.to)!.dir);
  if (l.wait > 0 && t === end) { const st = sim.b(v.to)!; c.pos = sim.beside(st); c.up = undefined; c.via = undefined; c.path = undefined; c.pathKey = undefined; c.anim = 'idle'; return false; }
  return true;
}
