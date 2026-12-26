import { nursery } from './grove';
import { GROVE } from '../../data/waters';
import { angle, clamp, moveAlong, offsetBearing, smoothstep, tangentTo, type V3 } from '../../core/math';
import { hash01 } from '../../core/rng';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import { BUILDINGS } from '../../data/buildings';
import { BOAT, BOAT_NAMES, ISLES, POST, POST_COST, type BoatRole, type IsleDef } from '../../data/sea';
import { R, type Planet } from '../planet/planet';
import { isleRelic, rollRelic } from './museum';
import type { Sim } from '../sim';
import { CORAL } from '../../data/deep';
import { coralSum } from './sub';
import type { Boat, Building } from '../state';
import { reveal } from './exploration';
import { sfx } from './seasons';

export interface Isle { i: number; def: IsleDef; shore: V3; center: V3; cells: number }
/** Um lago precisa ter este tamanho (em células) para valer um porto. */
const BODY = 90;
/** Nível do mar em que a primeira ilha já precisa estar cercada de água. */
const EARLY = 0.1;
const fillOf = (sim: Sim) => Math.round(sim.s.env.hydro / 2) / 50;
const verOf = (sim: Sim) => (sim.ice ? sim.ice.version : 0) * 64 + (sim.seaV % 64);
export const seaRegion = (sim: Sim, c: number) => sim.seaNav.region(c, fillOf(sim), verOf(sim));

/**
 * Ilhas dos mares que a base alcança a pé. Onde a geração deixou poucas, ergue montes de areia no meio da água.
 * Só depende do planeta, então dá sempre o mesmo resultado.
 */
export function findIsles(sim: Sim): Isle[] {
  const P = sim.planet, g = P.grid, n = g.count, nbr = g.nbr, wet = (c: number) => P.wKind[c] === 1 && P.finalDepth(c) >= 0.75, WANT = ISLES.length;
  // Bacias de mar e a margem de cada uma mais próxima da base.
  const zone = new Int32Array(n), size: number[] = [0], shore: { c: number; a: number }[] = [{ c: -1, a: 9 }];
  for (let i = 0; i < n; i++) {
    if (zone[i] || !wet(i)) continue; const id = size.length, q = [i]; zone[i] = id; let best = { c: -1, a: 9 };
    for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const m = nbr[q[h] * 6 + k]; if (m < 0 || zone[m]) continue; if (wet(m)) { zone[m] = id; q.push(m); } else if (P.reach[m]) { const a = angle(g.dir(m), P.base); if (a < best.a) best = { c: m, a }; } }
    size.push(q.length); shore.push(best);
  }
  const seas = size.map((s, id) => ({ id, s, a: shore[id].a, c: shore[id].c })).filter((x) => x.s >= 900 && x.a * R < 170).sort((a, b) => a.a - b.a).slice(0, 3);
  if (!seas.length) return [];
  const quota = seas.length === 1 ? [WANT] : seas.length === 2 ? [4, 2] : [3, 2, 1], out: { shore: V3; center: V3; cells: number; dist: number }[] = [];
  // Distância de cada célula de água até a terra, em células.
  const deep = new Uint8Array(n); { let ring: number[] = []; for (let c = 0; c < n; c++) if (zone[c]) for (let k = 0; k < 6; k++) { const m = nbr[c * 6 + k]; if (m >= 0 && !zone[m]) { deep[c] = 1; ring.push(c); break; } } for (let d = 2; d < 14 && ring.length; d++) { const nx: number[] = []; for (const c of ring) for (let k = 0; k < 6; k++) { const m = nbr[c * 6 + k]; if (m >= 0 && zone[m] && !deep[m]) { deep[m] = d; nx.push(m); } } ring = nx; } }
  // Ilhas naturais: terra seca cujo contorno toca a bacia e que não se liga à base.
  const seen = new Uint8Array(n), flood = (c0: number) => { const q = [c0]; seen[c0] = 1; for (let i = 0; i < q.length; i++) for (let k = 0; k < 6; k++) { const m = nbr[q[i] * 6 + k]; if (m >= 0 && !seen[m] && !wet(m)) { seen[m] = 1; q.push(m); } } return q; };
  flood(P.baseCell); const natural: { q: number[]; id: number }[] = [];
  for (let c = 0; c < n; c++) if (!seen[c] && !wet(c)) { const q = flood(c); if (q.length < 14 || q.length > 6000 || !q.some((m) => P.h[m] > 0.15)) continue; let id = 0; for (const m of q) { for (let k = 0; k < 6 && !id; k++) { const z = nbr[m * 6 + k]; if (z >= 0) id = zone[z]; } if (id) break; } natural.push({ q, id }); }
  const add = (cells: number[], from: V3) => {
    let s = -1, sd = 9, x = 0, y = 0, z = 0; for (const m of cells) { const d = g.dir(m); x += d.x; y += d.y; z += d.z; if (P.h[m] < 0.02 || P.h[m] > 1.6) continue; const a = angle(d, from); if (a < sd) { sd = a; s = m; } }
    if (s < 0) return; const l = Math.hypot(x, y, z); out.push({ shore: g.dir(s), center: { x: x / l, y: y / l, z: z / l }, cells: cells.length, dist: angle(g.dir(s), P.base) });
  };
  seas.forEach((sea, si) => {
    const from = g.dir(sea.c), mine = natural.filter((x) => x.id === sea.id).map((x) => ({ q: x.q, a: angle(g.dir(x.q[0]), from) })).filter((x) => x.a * R < 110).sort((a, b) => a.a - b.a).slice(0, quota[si]); for (const x of mine) add(x.q, from);
    // Completa com montes, afastados da margem e uns dos outros.
    const cand: { c: number; s: number }[] = []; for (let c = 0; c < n; c++) if (zone[c] === sea.id && deep[c] >= 6) { const L = angle(g.dir(c), from) * R; if (L > 14 && L < 120) cand.push({ c, s: L * 0.5 - Math.min(9, deep[c]) * 1.5 + ((c * 7919) % 97) * 0.12 }); }
    cand.sort((a, b) => a.s - b.s); let left = quota[si] - mine.length;
    for (const { c } of cand) { if (left <= 0) break; const d = g.dir(c); if (out.some((o) => angle(o.center, d) * R < 19)) continue; add(mound(P, d, 4.6 + ((c * 31) % 17) / 10), from); left--; }
  });
  // O primeiro mar que enche perto da base também tem o que descobrir, mesmo com o oceano ainda baixo.
  const early = new Int32Array(n), pools: { q: number[]; a: number; c: number }[] = [], low = (c: number) => zone[c] > 0 && P.depth(c, EARLY) >= 0.95;
  for (let i = 0; i < n; i++) { if (early[i] || !low(i)) continue; const q = [i]; early[i] = 1; let a = 9, near = i; for (let h = 0; h < q.length; h++) { const x = angle(g.dir(q[h]), P.base); if (x < a) { a = x; near = q[h]; } for (let k = 0; k < 6; k++) { const m = nbr[q[h] * 6 + k]; if (m >= 0 && !early[m] && low(m)) { early[m] = 1; q.push(m); } } } if (q.length >= 260 && a * R < 130 && g.within(g.dir(near), 26 / R).some((m) => P.reach[m])) pools.push({ q, a, c: near }); }
  const pool = pools.sort((a, b) => a.a - b.a)[0];
  if (pool) {
    const inside = new Set(pool.q), has = out.filter((o) => g.within(o.shore, 6 / R).some((c) => inside.has(c))).length, from = g.dir(pool.c), room = (c: number) => { const d = g.dir(c); let r = 15; for (const m of g.within(d, 14 / R)) if (!inside.has(m)) r = Math.min(r, angle(g.dir(m), d) * R); return r; };
    const spots = pool.q.map((c) => ({ c, r: room(c) })).filter((x) => x.r >= 7.5).sort((a, b) => b.r - a.r || a.c - b.c); let left = (pool.q.length > 600 ? 2 : 1) - has;
    for (const { c } of spots) { if (left <= 0) break; const d = g.dir(c); if (out.some((o) => angle(o.center, d) * R < 19)) continue; add(mound(P, d, 4.2), from); left--; }
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, WANT).map((o, i) => ({ i, def: ISLES[i], shore: o.shore, center: o.center, cells: o.cells }));
}
/** Ergue um monte acima do nível do mar e devolve as células secas. */
function mound(P: Planet, d: V3, r: number): number[] {
  const g = P.grid, cells = g.within(d, (r + 1.5) / R), dry: number[] = [];
  for (const c of cells) { const t = angle(g.dir(c), d) * R / r, k = 1 - smoothstep(0.35, 1.15, t + (hash01(c, 23) - 0.5) * 0.14), top = 1.5 + (hash01(c, 29) - 0.5) * 0.3; P.h[c] += (Math.max(P.h[c], top) - P.h[c]) * k; P.dirtyCells.add(c); if (P.h[c] > 0) dry.push(c); }
  P.computeSteep(cells); return dry;
}
/** Água funda mais próxima deste ponto da margem, em um corpo d'água de verdade. */
export function dockAt(sim: Sim, d: V3, reach = 8.5): V3 | null {
  const g = sim.planet.grid; seaRegion(sim, 0); const big = sim.seaNav.sizes();
  for (const c of [...g.within(d, reach / R)].sort((a, b) => angle(g.dir(a), d) - angle(g.dir(b), d))) { const z = seaRegion(sim, c); if (z && big[z] >= BODY) return g.dir(c); }
  return null;
}
/** Regras de terreno próprias do porto; null se puder. */
export function whyNoHarbor(sim: Sim, d: V3): string | null {
  const P = sim.planet, c = P.grid.cellAt(d), fd = P.finalDepth(c);
  if (fd > 0.5) return 'O porto fica na margem, não dentro da água';
  let sea = false; for (const q of P.grid.within(d, 8.5 / R)) if (P.finalDepth(q) > 0.9) { sea = true; break; }
  if (!sea) return 'Precisa ficar na margem de água funda';
  if (!dockAt(sim, d)) return sim.ice && !sim.ice.melted(c) ? 'A água aqui ainda é gelo' : 'A água ainda não voltou o bastante aqui';
  return null;
}
export const boatsMax = (b: Building) => (BUILDINGS[b.type].boats ?? 0) + b.level - 1;
export function addBoat(sim: Sim, b: Building) {
  const s = sim.s, name = BOAT_NAMES[s.boats.length % BOAT_NAMES.length], roles: BoatRole[] = ['fish', 'isle', 'clean'], mine = s.boats.filter((x) => x.hub === b.id).length;
  const at = b.dock ?? b.dir; s.boats.push({ id: s.nextId++, hub: b.id, name, role: fishy(sim) || mine ? roles[mine % 3] : 'clean', pos: { ...at }, fwd: tangentTo(b.dir, at), phase: 'dock', t: 3 + mine * 2, to: null, cargo: {} });
}
/** Quanto peixe há para pescar, de 0 a 1. */
/** Vida no mar: peixes que voltaram e recifes replantados. */
export const fishy = (sim: Sim) => Math.max(sim.s.wild.fish, (sim.s.species.fish ?? 0) / 100) + (sim.s.wild.fish > 0.04 ? coralSum(sim) * CORAL.fish : 0) + nursery(sim) * GROVE.fish;
const rough = (sim: Sim) => sim.s.events.active.some((e) => e.warn < 8 && ['sandstorm', 'lightning', 'blizzard', 'acid', 'eruption', 'meteors'].includes(e.id) && (e.id !== 'eruption' || e.strong));

/** Pede um posto na ilha: o material sai do estoque e viaja no próximo barco livre. */
export function orderPost(sim: Sim, i: number): boolean {
  const o = sim.s.isles[i]; if (!o?.done || o.post || !sim.has(POST_COST)) return false;
  sim.pay(POST_COST); o.post = 1; return true;
}
function spot(sim: Sim, b: Boat, hub: Building): V3 | null {
  const g = sim.planet.grid, z = seaRegion(sim, g.cellAt(b.pos)); if (!z) return null;
  for (let k = 0; k < 14; k++) { const d = offsetBearing(hub.dir, sim.rng.range(0, 6.283), sim.rng.range(k < 8 ? 16 : 5, k < 8 ? 52 : 18) / R); if (seaRegion(sim, g.cellAt(d)) === z) return d; }
  return null;
}
/** A ilha fica no mar desta região? */
const isleIn = (sim: Sim, q: Isle, z: number) => z > 0 && sim.planet.grid.within(q.shore, 6 / R).some((c) => seaRegion(sim, c) === z);
/** Ilhas do mar que banha este ponto da margem. */
export function islesFrom(sim: Sim, d: V3): number { const at = dockAt(sim, d, 13), z = at ? seaRegion(sim, sim.planet.grid.cellAt(at)) : 0; return z ? sim.isles.filter((q) => isleIn(sim, q, z)).length : 0; }
/** Melhor margem para um porto perto da base: a mais próxima em um mar com ilhas ou, sem isso, a mais próxima. */
export function harborSpot(sim: Sim): V3 | null {
  const P = sim.planet, g = P.grid; seaRegion(sim, 0); const big = sim.seaNav.sizes(), near = new Uint8Array(g.count); let ring: number[] = [];
  // Só vale olhar terra a poucos passos de um mar de verdade.
  for (let c = 0; c < g.count; c++) { const z = seaRegion(sim, c); if (z && big[z] >= BODY) { near[c] = 1; ring.push(c); } } if (!ring.length) return null;
  for (let k = 0; k < 9; k++) { const nx: number[] = []; for (const c of ring) for (let i = 0; i < 6; i++) { const m = g.nbr[c * 6 + i]; if (m >= 0 && !near[m]) { near[m] = 1; nx.push(m); } } ring = nx; }
  const cells = g.within(P.base, 1.5).filter((c) => near[c] && sim.explored[c] && P.finalDepth(c) <= 0.5 && P.finalDepth(c) > -5).map((c) => ({ c, a: angle(g.dir(c), P.base) })).sort((a, b) => a.a - b.a);
  let first: V3 | null = null, tries = 0;
  for (const { c } of cells) { const d = g.dir(c); if (whyNoHarbor(sim, d)) continue; if (tries++ > 700) break; if (sim.whyNot('harbor', d)) continue; first ??= d; if (islesFrom(sim, d) > 0) return d; }
  return first;
}
/** Portos de onde dá para chegar a esta ilha agora. */
export const harborFor = (sim: Sim, i: number) => sim.active('harbor').find((h) => h.dock && isleIn(sim, sim.isles[i], seaRegion(sim, sim.planet.grid.cellAt(h.dock))));
/** Próxima ilha a visitar: posto a montar, ilha nova, ou posto cheio. */
function isleFor(sim: Sim, b: Boat): number {
  const s = sim.s, z = seaRegion(sim, sim.planet.grid.cellAt(b.pos)), taken = new Set(s.boats.filter((x) => x !== b && x.phase !== 'dock' && x.isle !== undefined).map((x) => x.isle)); let best = -1, bs = 0;
  sim.isles.forEach((q, i) => {
    const o = s.isles[i]; if (!o || taken.has(i) || !isleIn(sim, q, z)) return;
    const w = o.post === 1 ? 50 : !o.done ? 40 : o.post === 2 && o.store >= 8 ? 20 + o.store * 0.4 : o.done && !o.post ? 6 : 0; if (!w) return;
    const v = w - angle(q.shore, b.pos) * R * 0.05; if (v > bs) { bs = v; best = i; }
  });
  return best;
}
function plan(sim: Sim, b: Boat, hub: Building) {
  const fill = fillOf(sim), ver = verOf(sim); b.path = undefined; b.isle = undefined;
  if (!hub.dock) return void (b.why = 'Sem água funda no porto');
  if (!seaRegion(sim, sim.planet.grid.cellAt(hub.dock))) return void (b.why = sim.ice ? 'O mar em volta está congelado' : 'A água baixou demais');
  if (rough(sim)) return void (b.why = 'Esperando o mar acalmar');
  if (hub.paused) return void (b.why = 'Porto pausado');
  if (hub.pw < 0.2) return void (b.why = 'Porto sem energia');
  if (b.role === 'fish') { if (fishy(sim) < 0.04) return void (b.why = 'Ainda não há peixes'); if (sim.s.stock.food >= sim.capOf('food')) return void (b.why = 'Estoque de comida cheio'); }
  let to: V3 | null = null, reach = 1.2;
  if (b.role === 'isle') { const i = isleFor(sim, b); if (i < 0) return void (b.why = sim.isles.some((_, k) => harborFor(sim, k)?.id === hub.id) ? 'Nenhuma ilha precisa de visita agora' : 'Este mar não tem ilhas'); b.isle = i; to = sim.isles[i].shore; reach = 6; } else to = spot(sim, b, hub);
  if (!to) return void (b.why = 'Procurando um bom ponto');
  const path = sim.seaNav.find(b.pos, to, reach, fill, ver);
  if (!path) { if (b.isle !== undefined) { b.why = 'Sem rota por água até a ilha'; b.isle = undefined; } return; }
  b.why = undefined; b.to = to; b.path = path; b.phase = 'out'; b.t = 0; sim.bus.emit('boat', { id: b.id, what: 'out' });
}
function sail(sim: Sim, b: Boat, dt: number): boolean {
  if (!b.path?.length) return true;
  let step = BOAT.speed * sim.mult('boat') * (0.8 + 0.2 * clamp(sim.wind)) * dt;
  while (step > 0 && b.path.length) {
    const p = b.path[0], d = angle(b.pos, p) * R;
    if (d <= step) { if (d > 1e-3) b.fwd = tangentTo(b.pos, p); b.pos = p; b.path.shift(); step -= d; } else { const t = tangentTo(b.pos, p); b.pos = moveAlong(b.pos, t, step / R); b.fwd = tangentTo(b.pos, p); step = 0; }
  }
  return !b.path.length;
}
function load(sim: Sim, b: Boat, r: ResId, n: number) { void sim; let kg = 0; for (const [q, m] of Object.entries(b.cargo) as [ResId, number][]) kg += RESOURCES[q].kg * m; const k = Math.min(n, Math.floor((BOAT.kg - kg) / RESOURCES[r].kg)); if (k > 0) b.cargo[r] = (b.cargo[r] ?? 0) + k; return k; }
/** Primeira visita a uma ilha, de barco ou de balão. */
export function reachIsle(sim: Sim, i: number, by: string) {
  const s = sim.s, q = sim.isles[i], o = s.isles[i]; if (o.done) return; o.done = true; reveal(sim, q.center, 24); reveal(sim, q.shore, 18); sim.give(q.def.gain);
  s.logs.push({ poi: `isle${q.i}`, place: 'Mar aberto', title: q.def.name, author: `Diário de bordo, ${by}`, text: q.def.text, t: Math.round(s.time) });
  s.stats.timeline.push({ t: Math.round(s.time), what: `chegou à ${q.def.name}` });
  sim.toast('find', `${by} chegou à ${q.def.name}`, q.shore, 'map'); sim.once('isle'); sim.bus.emit('isle', { i: q.i }); isleRelic(sim, q.i);
}
function finishWork(sim: Sim, b: Boat) {
  const s = sim.s;
  if (b.role === 'fish' && b.isle === undefined) { const n = Math.round((4 + 9 * fishy(sim)) * (sim.s.season && sfx(sim, 'sun') > 1.1 ? 1.2 : 1)); sim.count('gathered', 'food', load(sim, b, 'food', n)); }
  else if (b.isle === undefined) { s.env.waterQ = Math.min(100, s.env.waterQ + 0.35); rollRelic(sim, 'sea'); load(sim, b, 'rawWater', 6); load(sim, b, sim.rng.pick(['parts', 'plates', 'fiber', 'polymer'] as ResId[]), sim.rng.int(1, 3)); }
  else {
    const q = sim.isles[b.isle], o = s.isles[b.isle];
    if (!o.done) reachIsle(sim, q.i, b.name);
    else if (o.post === 1) { o.post = 2; o.t = 0; o.store = 0; sim.toast('good', `Posto montado na ${q.def.name}`, q.shore, 'map'); s.stats.timeline.push({ t: Math.round(s.time), what: `montou um posto na ${q.def.name}` }); sim.once('post'); sim.bus.emit('isle', { i: q.i }); }
    else if (o.post === 2) o.store -= load(sim, b, q.def.res, Math.floor(o.store)); else load(sim, b, q.def.res, 3);
  }
}
function updateBoat(sim: Sim, b: Boat, dt: number) {
  const hub = sim.b(b.hub); if (!hub) return;
  if (b.phase === 'dock') { b.t -= dt; if (b.t <= 0 && hub.state === 'active') { b.t = 2.5; plan(sim, b, hub); } return; }
  // Rotas não vão no salvamento: refaz a partir de onde o barco está.
  if (!b.path && (b.phase === 'out' || b.phase === 'back')) {
    const goal = b.phase === 'out' ? b.to : hub.dock ?? null, p = goal && sim.seaNav.find(b.pos, goal, b.phase === 'out' && b.isle !== undefined ? 6 : 1.2, fillOf(sim), verOf(sim));
    if (!p) { // sem água de volta: o rádio chama o guincho do porto
      for (const [r, n] of Object.entries(b.cargo) as [ResId, number][]) sim.addStock(r, n); b.cargo = {}; b.pos = { ...(hub.dock ?? hub.dir) }; b.phase = 'dock'; b.t = 6; b.isle = undefined; return;
    }
    b.path = p;
  }
  if (b.phase === 'out') { if (sail(sim, b, dt)) { b.phase = 'work'; b.t = BOAT.work[b.isle !== undefined ? 'isle' : b.role]; if (b.isle !== undefined) b.fwd = tangentTo(b.pos, sim.isles[b.isle].shore); } return; }
  if (b.phase === 'work') { b.t -= dt; if (b.t <= 0) { finishWork(sim, b); b.phase = 'back'; b.path = undefined; } return; }
  if (sail(sim, b, dt)) {
    for (const [r, n] of Object.entries(b.cargo) as [ResId, number][]) { sim.addStock(r, n); sim.bus.emit('gained', { res: r, n, dir: hub.dir }); }
    b.cargo = {} as Bag; b.phase = 'dock'; b.t = BOAT.rest; b.isle = undefined; b.fwd = tangentTo(hub.dir, b.pos); sim.bus.emit('boat', { id: b.id, what: 'back' });
  }
}
export function updateSea(sim: Sim, dt: number) {
  const s = sim.s; if (!s.boats.length && !s.isles.some((o) => o.post === 2)) return;
  for (const b of s.boats) updateBoat(sim, b, dt);
  s.isles.forEach((o) => { if (o.post === 2 && o.store < POST.max) { o.t += dt; if (o.t >= POST.every) { o.t -= POST.every; o.store++; } } });
}
/** Troca a função; quem está no mar termina a viagem antes. */
export function setBoatRole(b: Boat, role: BoatRole) { b.role = role; b.why = undefined; if (b.phase === 'dock') b.t = Math.min(b.t, 1); }
