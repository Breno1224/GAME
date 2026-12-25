import { angle, moveAlong, tangentTo } from '../../core/math';
import { isFluid, type Bag, type ResId } from '../../data/resources';
import { BUILDINGS, RECIPES } from '../../data/buildings';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Drone, Link } from '../state';
import { bagN, pack, siteMissing, spare, wants } from './jobs';
import { takeOut } from './colonists';
import { inputRoom } from './production';

const BELT = { every: 0.62, speed: 3.6 }, PIPE = { every: 0.24, speed: 7 };
export const DRONE_KG = 16, DRONE_RANGE = 75;

/** Recurso que o destino aceita receber agora por esta ligação. */
function accepts(sim: Sim, l: Link, to: Building, r: ResId): boolean {
  if (isFluid(r) !== (l.kind === 'pipe')) return false;
  const moving = l.items.filter((i) => i.res === r).length;
  if (sim.isStore(to)) return sim.s.stock[r] + moving + (to.type === 'cableStation' ? to.in[r] ?? 0 : 0) < sim.capOf(r);
  const def = BUILDINGS[to.type];
  if (def.fuel?.some((f) => f.res === r)) return (to.in[r] ?? 0) + moving < 12;
  const n = to.recipe ? RECIPES[to.recipe].in[r] : undefined;
  return !!n && inputRoom(to, r, n) - moving > 0;
}
function updateLink(sim: Sim, l: Link, dt: number) {
  const from = sim.b(l.from), to = sim.b(l.to); if (!from || !to) return;
  const K = l.kind === 'belt' ? BELT : PIPE;
  let limit = l.len;
  for (const it of l.items) { // o primeiro da fila é o mais adiantado
    it.s = Math.min(limit, it.s + K.speed * dt); limit = it.s - 0.75;
  }
  const head = l.items[0];
  if (head && head.s >= l.len - 0.01) {
    if (sim.isStore(to)) { if (sim.storeAt(to, head.res, 1) > 0) l.items.shift(); }
    else { const n = (to.recipe && RECIPES[to.recipe].in[head.res]) || 0; const fuel = BUILDINGS[to.type].fuel?.some((f) => f.res === head.res);
      if (fuel || inputRoom(to, head.res, n || 1) > 0 && n) { to.in[head.res] = (to.in[head.res] ?? 0) + 1; l.items.shift(); }
      else if (!n) { sim.addStock(head.res, 1); l.items.shift(); } }
  }
  l.acc += dt;
  if (l.acc < K.every) return;
  const tail = l.items[l.items.length - 1];
  if (tail && tail.s < 0.75) return;
  let pick: ResId | null = null;
  if (sim.isStore(from)) {
    // Do depósito, leva o insumo mais escasso no destino.
    const w = sim.isStore(to) ? {} : (Object.keys(BUILDINGS[to.type].fuel ? wantsFuel(to) : to.recipe ? RECIPES[to.recipe].in : {}) as ResId[]).reduce((o, r) => { if (spare(sim, to, r) >= 1 && accepts(sim, l, to, r)) o[r] = (to.in[r] ?? 0) + l.items.filter((i) => i.res === r).length; return o; }, {} as Bag);
    let lo = 1e9; for (const [r, n] of Object.entries(w) as [ResId, number][]) if (n < lo) { lo = n; pick = r; }
    if (pick) sim.s.stock[pick] -= 1;
  } else for (const r of Object.keys(from.out) as ResId[]) if ((from.out[r] ?? 0) >= 1 && accepts(sim, l, to, r)) { from.out[r]! -= 1; if (from.out[r]! <= 0) delete from.out[r]; pick = r; break; }
  if (pick) { l.items.push({ res: pick, s: 0 }); l.acc = 0; }
}
const wantsFuel = (b: Building): Bag => Object.fromEntries(BUILDINGS[b.type].fuel!.map((f) => [f.res, 1])) as Bag;

function droneJob(sim: Sim, d: Drone, hub: Building) {
  let best: { b: Building; kind: 'haul' | 'collect'; bag: Bag } | null = null, bs = -1e9;
  const others = sim.s.drones.filter((x) => x !== d && x.job);
  for (const b of sim.s.buildings) {
    const far = angle(b.dir, hub.dir) * R; if (far > DRONE_RANGE * (1 + (hub.level - 1) * 0.2)) continue;
    const near = -angle(b.dir, d.pos) * R * 0.5;
    if (b.state === 'site' || b.up) {
      const bag = pack(sim, siteMissing(sim, b), DRONE_KG);
      if (bagN(bag) && 60 + near > bs) { bs = 60 + near; best = { b, kind: 'haul', bag }; }
    }
    if (b.state !== 'active') continue;
    const w = wants(sim, b);
    for (const r of Object.keys(w) as ResId[]) if (sim.s.links.some((l) => l.to === b.id && sim.isStore(sim.b(l.from)!) && (l.kind === 'pipe') === isFluid(r))) delete w[r];
    const bag = pack(sim, w, DRONE_KG, b);
    const sc = 40 + (b.prio - 2) * 20 + (b.status === 'noInput' ? 25 : 0) + near;
    if (bagN(bag) && sc > bs) { bs = sc; best = { b, kind: 'haul', bag }; }
    const n = (Object.keys(b.out) as ResId[]).filter((r) => sim.s.stock[r] < sim.capOf(r) && !sim.s.links.some((l) => l.from === b.id && (l.kind === 'pipe') === isFluid(r))).reduce((q, r) => q + Math.floor(b.out[r] ?? 0), 0);
    if (n >= 4 && !others.some((o) => o.job!.kind === 'collect' && o.job!.b === b.id) && !sim.crew.some((c) => c.task?.kind === 'collect' && c.task.b === b.id)) {
      const s2 = 30 + Math.min(20, n) + near; if (s2 > bs) { bs = s2; best = { b, kind: 'collect', bag: {} }; }
    }
  }
  if (best) { d.job = { kind: best.kind, b: best.b.id, bag: best.bag }; d.phase = 0; }
}
function fly(sim: Sim, d: Drone, to: { x: number; y: number; z: number }, dt: number): boolean {
  const dist = angle(d.pos, to) * R, step = 9.5 * dt;
  d.alt += ((dist > 3 ? 7 : 3.2) - d.alt) * Math.min(1, dt * 2.2);
  if (dist <= Math.max(0.6, step)) return true;
  d.pos = moveAlong(d.pos, tangentTo(d.pos, to), step / R);
  return false;
}
function updateDrone(sim: Sim, d: Drone, dt: number) {
  const hub = sim.b(d.hub); if (!hub) return;
  const on = hub.pw > 0.3 && !hub.paused && sim.eventPower('sandstorm') < 0.75;
  if (!d.job) {
    if (fly(sim, d, moveAlong(hub.dir, sim.frame(hub.dir).north, (((d.id % 3) - 1) * 1.5) / R), dt)) d.alt += (2.7 - d.alt) * Math.min(1, dt * 3);
    d.t -= dt; if (d.t <= 0 && on) { d.t = 0.7; droneJob(sim, d, hub); }
    return;
  }
  const b = sim.b(d.job.b);
  if (!b) { sim.give(d.cargo); d.cargo = {}; d.job = null; return; }
  if (d.job.kind === 'haul') {
    if (d.phase === 0) { const st = sim.nearestStore(d.pos)!; if (fly(sim, d, st.dir, dt)) { const want = b.state === 'site' || b.up ? siteMissing(sim, b, d) : wants(sim, b, d); const got = pack(sim, want, DRONE_KG, b.state === 'site' || b.up ? undefined : b); if (!bagN(got)) { d.job = null; return; } sim.pay(got); d.cargo = got; d.job.bag = { ...got }; d.phase = 1; } return; }
    if (!fly(sim, d, b.dir, dt)) return;
    const site = b.state === 'site' ? b : b.up;
    for (const [r, n] of Object.entries(d.cargo) as [ResId, number][]) {
      if (site && (site.cost[r] ?? 0) - (site.got[r] ?? 0) > 0) { const k = Math.min(n, site.cost[r]! - (site.got[r] ?? 0)); site.got[r] = (site.got[r] ?? 0) + k; sim.addStock(r, n - k); }
      else if (b.state === 'active' && b.recipe && (RECIPES[b.recipe].in[r] || BUILDINGS[b.type].fuel)) b.in[r] = (b.in[r] ?? 0) + n;
      else if (b.state === 'active' && BUILDINGS[b.type].fuel) b.in[r] = (b.in[r] ?? 0) + n;
      else sim.addStock(r, n);
    }
    d.cargo = {}; d.job = null; d.t = 0.2; return;
  }
  if (d.phase === 0) { if (fly(sim, d, b.dir, dt)) { d.cargo = takeOut(sim, b, DRONE_KG); if (!bagN(d.cargo)) d.job = null; else d.phase = 1; } return; }
  const st = sim.nearestStore(d.pos)!;
  if (fly(sim, d, st.dir, dt)) { for (const [r, n] of Object.entries(d.cargo) as [ResId, number][]) sim.storeAt(st, r, n); d.cargo = {}; d.job = null; d.t = 0.2; }
}
export function updateLogistics(sim: Sim, dt: number) {
  for (const l of sim.s.links) updateLink(sim, l, dt);
  for (const d of sim.s.drones) updateDrone(sim, d, dt);
}
