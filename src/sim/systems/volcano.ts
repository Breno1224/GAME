import { angle, clamp, offsetBearing, smoothstep, type V3 } from '../../core/math';
import { Rng, hash01 } from '../../core/rng';
import { VOLCANO as K, VOLCANO_NAMES } from '../../data/volcano';
import type { NodeType } from '../../data/campaigns/types';
import { BUILDINGS } from '../../data/buildings';
import { RESCUE } from '../../data/rescue';
import { R, type Planet } from '../planet/planet';
import type { Sim } from '../sim';
import type { ActiveEvent, Building, Flow, NodeS, VolcanoS } from '../state';
import { leakAt, shielded } from './shield';
import { hurt } from './events';
import { blow } from './life';
import { sky } from './orbit';
import { ignite } from './rescue';
import { fireRelic } from './museum';

const HOT = 0.35;
/** Lugares possíveis para um vulcão, do melhor para o pior. Não depende do salvamento. */
export function volcanoSites(P: Planet, seed: number): V3[] {
  const rng = new Rng(seed + 101), out: { d: V3; s: number }[] = [];
  for (let ring = 58; ring <= 124; ring += 6) for (let j = 0; j < 40; j++) {
    const d = offsetBearing(P.base, (j / 40) * 6.283 + ring, ring / R), c = P.grid.cellAt(d), noise = rng.next() * 6;
    if (!P.reach[c] || P.finalDepth(c) > -1) continue;
    if (P.pois.some((p) => angle(p.dir, d) * R < K.radius + (p.def.radius ?? 5) + 5)) continue;
    let ok = true, hi = -9, lo = 99;
    for (let k = 0; k < 18 && ok; k++) for (const r of [5, 10, K.radius + 1]) { const q = P.grid.cellAt(offsetBearing(d, (k / 18) * 6.283, r / R)); if (P.finalDepth(q) > -0.5) { ok = false; break; } hi = Math.max(hi, P.h[q]); lo = Math.min(lo, P.h[q]); }
    if (ok) out.push({ d, s: noise + ring * 0.16 + (hi - lo) * 0.7 });
  }
  return out.sort((a, b) => a.s - b.s).map((x) => x.d);
}
/** Ergue a montanha com a cratera no topo. */
export function raiseCone(P: Planet, d: V3) {
  const g = P.grid, cells = g.within(d, (K.radius + 1.5) / R); let base = 0, n = 0;
  for (const c of cells) { const r = angle(g.dir(c), d) * R; if (r > K.radius - 3) { base += P.h[c]; n++; } } base = n ? base / n : P.heightAt(d);
  for (const c of cells) {
    const r = angle(g.dir(c), d) * R, t = r / K.radius; if (t >= 1.05) continue;
    const rough = (hash01(c, 19) - 0.5) * 0.35 * smoothstep(1, 0.5, t), body = base + K.height * Math.pow(Math.max(0, 1 - t), 1.18) + rough;
    const rim = base + K.height * Math.pow(1 - K.crater / K.radius, 1.18), h = r < K.crater ? rim - 1.5 * (1 - (r / K.crater) ** 2) : body, k = 1 - smoothstep(0.88, 1.05, t);
    P.h[c] = P.h[c] + (Math.max(h, r < K.crater ? h : P.h[c]) - P.h[c]) * k; P.dirtyCells.add(c);
  }
  P.computeSteep(cells);
  for (const c of g.within(d, (K.crater + 0.8) / R)) P.obst[c]++;
}
const ORE: NodeType[] = ['crystal', 'iron', 'copper', 'crystal', 'aluminum', 'silicon', 'crystal', 'coal'];
const ORES = 8;
/** Escolhe os vulcões (ou retoma os salvos), molda o terreno e deixa as jazidas adormecidas ao pé deles. */
export function setupVolcanoes(sim: Sim) {
  const P = sim.planet, s = sim.s, want = sim.def.volcanoes;
  if (s.volcanoes.length < want) {
    const far = (d: V3) => s.buildings.every((b) => angle(b.dir, d) * R > K.radius + 7) && s.volcanoes.every((v) => angle(v.d, d) * R > 62);
    for (const d of volcanoSites(P, sim.def.gen.seed)) { if (s.volcanoes.length >= want) break; if (far(d)) s.volcanoes.push(fresh(sim, d, s.volcanoes.length)); }
  }
  sim.oreAt = s.nodes.length;
  for (const v of s.volcanoes) {
    raiseCone(P, v.d);
    for (const n of s.nodes) if (Math.abs(n.dir.x - v.d.x) < 0.14 && angle(n.dir, v.d) * R < K.radius - 0.5) { n.amount = 0; n.max = 0; }
    for (let k = 0; k < ORES; k++) {
      const d = offsetBearing(v.d, (k / ORES) * 6.283 + hash01(P.grid.cellAt(v.d), k) * 0.5, (K.radius + 2.5 + hash01(k, P.grid.cellAt(v.d)) * 5) / R), type = ORE[k], max = type === 'crystal' ? 46 : 160;
      s.nodes.push({ type, dir: d, cell: P.grid.cellAt(d), amount: 0, max, marked: false, k: 0 } satisfies NodeS);
    }
  }
}
function fresh(sim: Sim, d: V3, i: number): VolcanoS {
  const r = new Rng(sim.def.gen.seed + 200 + i);
  return { d: { x: d.x, y: d.y, z: d.z }, name: VOLCANO_NAMES[sim.def.id]?.[i] ?? `Vulcão ${i + 1}`, p: r.range(-0.02, 0.08) + i * -0.2, at: 0.5 + i * 0.1, warm: 0, flows: [], count: 0 };
}
/** Estação sismológica ligada perto deste vulcão. */
export const stationAt = (sim: Sim, v: VolcanoS) => sim.s.buildings.find((b) => b.type === 'seismo' && b.state === 'active' && b.hp > 0 && !b.paused && b.pw > 0.3 && angle(b.dir, v.d) * R < K.station);
export const relieved = (sim: Sim, v: VolcanoS) => { const b = stationAt(sim, v); return !!b && b.run > 0.2; };
export const nearVolcano = (sim: Sim, d: V3, r: number) => sim.s.volcanoes.some((v) => angle(v.d, d) * R < r);
/** Cinza no ar, de 0 a 1: escurece o sol e suja o céu da região inteira. */
export function ash(sim: Sim): number {
  let a = 0; for (const e of sim.s.events.active) if (e.id === 'eruption' && e.warn <= 0) a = Math.max(a, clamp(Math.min(e.t / 8, (e.dur - e.t) / 10)) * (e.strong ? 1 : 0.38));
  return a * (sim.hasRunning('climate') ? 0.7 : 1);
}
export const eruption = (sim: Sim, i: number) => sim.s.events.active.find((e) => e.id === 'eruption' && e.vol === i);

export function updateVolcanoes(sim: Sim, dt: number) {
  const s = sim.s, calm = s.ended || s.core.on;
  s.volcanoes.forEach((v, i) => {
    cool(sim, v, dt);
    v.warm = Math.max(0, v.warm - dt / 520);
    const e = eruption(sim, i); if (e) { if (e.warn <= 0) erupt(sim, v, i, e, dt); return; }
    if (calm) return;
    const rel = relieved(sim, v), was = v.p;
    v.p = rel && v.p > K.reliefMax ? Math.max(K.reliefMax, v.p - dt / 900) : Math.min(1.02, v.p + (dt / K.fill) * (rel ? K.relief : 1));
    if (rel && v.at > K.reliefMax - 0.02) v.at = K.reliefMax - 0.03;
    if (was < v.at * 0.8 && v.p >= v.at * 0.8 && stationAt(sim, v)) sim.toast('info', `${v.name}: a pressão está subindo`, v.d, 'volcano');
    // Um desastre por vez: a montanha espera a tempestade passar.
    if (v.p >= v.at && !s.events.active.length) begin(sim, v, i);
  });
}
/** Começa a contagem. `strong` força o tamanho (usado nos testes). */
export function begin(sim: Sim, v: VolcanoS, i: number, strong = v.p >= K.strongAt) {
  const near = !!stationAt(sim, v), st = near || sky(sim), warn = near ? K.warnStation : st ? Math.round(K.warn * 1.6) : K.warn;
  const e: ActiveEvent = { id: 'eruption', t: 0, dur: strong ? K.dur.strong : K.dur.light, warn, warn0: warn, dir: v.d, vol: i, strong, known: st, hit: 2 };
  sim.s.events.active.push(e); sim.bus.emit('event', { e, phase: 'warn' });
  sim.toast('warn', st ? `${v.name}: erupção ${strong ? 'forte' : 'leve'} em ${warn} s` : `${v.name} está tremendo: erupção em ${warn} s`, v.d, 'volcano');
  sim.once('volcano:signs');
}
function erupt(sim: Sim, v: VolcanoS, i: number, e: ActiveEvent, dt: number) {
  const s = sim.s, big = !!e.strong;
  if (e.hit === 2) { // primeiro instante
    // Rios de lava descem pela encosta, cada um para um lado.
    const a0 = sim.rng.range(0, 6.283), n = big ? K.flows.strong : K.flows.light;
    for (let k = 0; k < n; k++) v.flows.push(path(sim, v, a0 + (k / n) * 6.283 + sim.rng.range(-0.4, 0.4), big ? K.flow.strong : K.flow.light));
    while (v.flows.length > 7) { const f = v.flows.shift()!; if (f.heat > HOT) wall(sim, f, 0, f.n, -1); }
    v.warm = big ? 1 : 0.35; e.hit = 1.5; sim.once(big ? 'volcano:strong' : 'volcano:light');
    if (sim.ice) s.env.temp += big ? 3.5 : 1.2; // um vulcão é a fornalha que o gelo não esperava
    sim.bus.emit('lava', { v: i });
  }
  for (const f of v.flows) if (f.heat === 1 && f.n < f.c.length) {
    const was = f.n; f.n = Math.min(f.c.length, f.n + dt * (f.c.length / (e.dur * 0.6)));
    if (Math.floor(f.n) > Math.floor(was)) { wall(sim, f, Math.floor(was), Math.floor(f.n), 1); if (Math.floor(f.n) % 4 === 0) sim.navV++; }
  }
  // Pedras incandescentes
  e.hit = (e.hit ?? 0) - dt;
  if (e.hit <= 0) { e.hit = big ? sim.rng.range(1.7, 3.2) : sim.rng.range(5, 9); bomb(sim, v, big); }
  burn(sim, v, dt);
  // Cinza: desgasta o que está perto e entra no ar.
  for (const b of s.buildings) if (b.state === 'active' && b.type !== 'capsule' && b.type !== 'shieldTower' && angle(b.dir, v.d) * R < (big ? 70 : 38)) hurt(sim, b, dt * (big ? 0.26 : 0.12) * leakAt(sim, b.dir));
}
/** Chamado quando a erupção termina: a montanha esvazia e deixa presentes. */
export function settle(sim: Sim, e: ActiveEvent) {
  const s = sim.s, v = s.volcanoes[e.vol ?? 0]; if (!v) return; const big = !!e.strong;
  v.count++; v.last = { t: Math.round(s.time), strong: big };
  v.p = big ? 0 : Math.max(0, v.p - 0.42); v.at = sim.rng.chance(0.45) ? 1 : v.p + sim.rng.range(0.38, 0.55);
  for (const f of v.flows) if (f.heat === 1) f.heat = 0.999;
  // Minério novo ao pé da montanha.
  let k = big ? 5 : 2;
  s.nodes.forEach((n, i) => { if (k <= 0 || n.amount > 0 || i < sim.oreAt || i >= sim.oreAt + s.volcanoes.length * ORES || angle(n.dir, v.d) * R > K.radius + 10 || sim.planet.steep[n.cell] || sim.planet.finalDepth(n.cell) > -0.2) return; n.amount = Math.round(n.max * sim.rng.range(0.7, 1)); sim.planet.obst[n.cell]++; k--; sim.bus.emit('nodeBack', { i }); });
  sim.navV++;
  s.env.soil = Math.min(100, s.env.soil + (big ? 5 : 2));
  s.stats.timeline.push({ t: Math.round(s.time), what: `viu ${v.name} entrar em erupção ${big ? 'forte' : 'leve'}` });
  fireRelic(sim, big); sim.toast('find', `${v.name} se acalmou. A cinza adubou o solo e trouxe minério à superfície.`, v.d, 'volcano');
}
/** Descida mais íngreme a partir da borda da cratera, com um pouco de teimosia. */
function path(sim: Sim, v: VolcanoS, a: number, len: number): Flow {
  const P = sim.planet, g = P.grid, out: number[] = [], seen = new Set<number>(), fill = s01(sim); let c = g.cellAt(offsetBearing(v.d, a, (K.crater - 0.4) / R));
  const aim = offsetBearing(v.d, a, (len + 14) / R);
  for (let i = 0; i < len / 1.32; i++) {
    out.push(c); seen.add(c); if (P.depth(c, fill) > 0.3) break; // entrou na água: vira pedra e vapor
    let best = -1, bs = 1e9;
    for (let k = 0; k < 6; k++) { const n = g.nbr[c * 6 + k]; if (n < 0 || seen.has(n)) continue; const q = P.h[n] - P.h[c] + (angle(g.dir(n), aim) * R) * 0.42 + sim.rng.range(0, 0.5); if (q < bs) { bs = q; best = n; } }
    if (best < 0) break; c = best;
  }
  return { c: out, n: 0, heat: 1 };
}
const s01 = (sim: Sim) => sim.s.env.hydro / 100;
/** Lava quente fecha a passagem; fria, vira chão. */
function wall(sim: Sim, f: Flow, a: number, b: number, k: 1 | -1) { const o = sim.planet.obst; for (let i = a; i < Math.min(b, f.c.length); i++) o[f.c[i]] = Math.max(0, o[f.c[i]] + k); }
/** Ao carregar: refaz os bloqueios da lava que ainda estava quente. */
export function restoreLava(sim: Sim) { for (const v of sim.s.volcanoes) for (const f of v.flows) if (f.heat > HOT) wall(sim, f, 0, Math.floor(f.n), 1); }
function cool(sim: Sim, v: VolcanoS, dt: number) {
  for (const f of v.flows) if (f.heat < 1 && f.heat > 0) {
    const was = f.heat; f.heat = Math.max(0, f.heat - dt / 95);
    if (was > HOT && f.heat <= HOT) {
      wall(sim, f, 0, Math.floor(f.n), -1); sim.navV++;
      // Terra vulcânica: ao longo do rio frio nasce verde mais cedo.
      for (let i = 5; i < f.n; i += 7) if (sim.s.plants.length < 400) sim.s.plants.push({ d: sim.planet.grid.dir(f.c[i]), r: 4.6, s: Math.max(0.3, sim.vegStage * 0.8) });
      sim.life.dirty = true;
    }
  }
}
function burn(sim: Sim, v: VolcanoS, dt: number) {
  const g = sim.planet.grid;
  for (const f of v.flows) if (f.heat > 0.8) for (let i = 2; i < f.n; i += 2) {
    const d = g.dir(f.c[i]);
    for (const b of sim.s.buildings) if (Math.abs(b.dir.x - d.x) < 0.06 && angle(b.dir, d) * R < BUILDINGS[b.type].radius + 1.3) melt(sim, b, dt * 2.4);
    for (const c of sim.crew) if (c.down <= 0 && Math.abs(c.pos.x - d.x) < 0.03 && angle(c.pos, d) * R < 1.9) blow(sim, c, 'lava', dt * 9);
  }
}
function melt(sim: Sim, b: Building, n: number) { if (b.state === 'active' && b.type !== 'capsule') hurt(sim, b, n); }
function bomb(sim: Sim, v: VolcanoS, big: boolean) {
  const s = sim.s, toBase = big && sim.rng.chance(0.3), dir = toBase ? offsetBearing(sim.planet.base, sim.rng.range(0, 6.283), sim.rng.range(5, 42) / R) : offsetBearing(v.d, sim.rng.range(0, 6.283), sim.rng.range(K.radius * 0.7, big ? K.bombs.strong : K.bombs.light) / R), blocked = shielded(sim, dir);
  sim.bus.emit('bomb', { from: v.d, dir, blocked, big });
  if (blocked) return;
  for (const b of s.buildings) if (b.state === 'active' && b.type !== 'capsule' && angle(b.dir, dir) * R < BUILDINGS[b.type].radius + 1.4) { hurt(sim, b, big ? 34 : 20); if (sim.rng.chance(RESCUE.fire.bomb * (big ? 1 : 0.5))) ignite(sim, b, 'uma pedra em brasa caiu do vulcão'); }
  for (const c of sim.crew) if (c.inside <= 0 && c.down <= 0 && angle(c.pos, dir) * R < 3) blow(sim, c, 'rock', big ? 26 : 16);
}
