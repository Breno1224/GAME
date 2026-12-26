import { bottleKw } from './eye';
import { mistSun } from './wonders';
import { angle, type V3 } from '../../core/math';
import { BUILDINGS, levelSpeed, linkRange, type BId } from '../../data/buildings';
import { R } from '../planet/planet';
import { stopped } from './rescue';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { demandOf } from './production';
import { sfx } from './seasons';
import { ash, nearVolcano } from './volcano';
import { VOLCANO } from '../../data/volcano';
import { beamKw } from './orbit';
import { windPower } from './wind';
import { waterPower } from './falls';
import { geyserPower } from './springs';

export interface Net { id: number; supply: number; demand: number; stored: number; cap: number; ids: number[] }

/** Agrupa as construções elétricas por proximidade e guarda os cabos (árvore geradora mínima). */
export function rebuildNets(sim: Sim) {
  sim.netDirty = false;
  const nodes = sim.s.buildings.filter((b) => { const d = BUILDINGS[b.type]; return b.state === 'active' && (d.use || d.gen || d.storeKJ || b.type === 'pylon'); });
  const edges: [number, number, number][] = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i], b = nodes[j], gap = angle(a.dir, b.dir) * R - BUILDINGS[a.type].radius - BUILDINGS[b.type].radius;
    if (gap <= Math.max(linkRange(a.type), linkRange(b.type))) edges.push([gap, i, j]);
  }
  edges.sort((a, b) => a[0] - b[0]);
  const parent = nodes.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  sim.cables = [];
  for (const [, i, j] of edges) { const a = find(i), b = find(j); if (a !== b) { parent[a] = b; sim.cables.push([nodes[i].id, nodes[j].id]); } }
  const old = sim.nets, stored = new Map<number, number>();
  // A carga acompanha as baterias quando a rede muda de forma.
  for (const n of old) { const per = n.cap > 0 ? n.stored / n.cap : 0; for (const id of n.ids) stored.set(id, per); }
  const map = new Map<number, Net>();
  sim.nets = [];
  nodes.forEach((b, i) => {
    const r = find(i); let n = map.get(r);
    if (!n) { n = { id: sim.nets.length, supply: 0, demand: 0, stored: 0, cap: 0, ids: [] }; map.set(r, n); sim.nets.push(n); }
    n.ids.push(b.id); b.net = n.id;
    const cap = (BUILDINGS[b.type].storeKJ ?? 0) * levelSpeed(b.level);
    n.cap += cap; n.stored += cap * (stored.get(b.id) ?? b.fuel ?? (b.type === 'capsule' ? 0.8 : 0.2));
  });
}

export function genOf(sim: Sim, b: Building): number {
  const d = BUILDINGS[b.type]; if (!d.gen || b.state !== 'active' || b.hp <= 0 || b.paused || stopped(b)) return 0;
  const k = d.gen * levelSpeed(b.level) * (sim.eventPower('blackout') > 0.1 && d.genKind !== 'steady' ? 0.35 : 1);
  switch (d.genKind) {
    case 'sun': return k * (sim.tech('selenite') ? 1.25 : 1) * (sim.s.orbit.junk.length ? 1 : 1.1) * sfx(sim, 'sun') * (1 - 0.72 * ash(sim)) * (1 - 0.7 * Math.min(1, sim.eventPower('blizzard'))) * sim.daylight * mistSun(sim) * (0.72 + 0.28 * Math.min(1, sim.s.env.air / 70)) * (1 - 0.8 * Math.min(1, sim.eventPower('sandstorm'))) * (1 + 0.4 * sim.eventPower('flare'));
    case 'wind': return k * windPower(sim, b);
    case 'water': return k * waterPower(sim, b);
    case 'fuel': case 'fusion': { const has = d.fuel!.some((f) => (b.in[f.res] ?? 0) > 0) || (b.cycle ?? 0) > 0; return has ? k : 0; }
    default: return b.type === 'geyserPlant' ? k * geyserPower(sim, b) : b.type === 'powerPlant' && nearVolcano(sim, b.dir, VOLCANO.geo) ? k * VOLCANO.geoBonus : k;
  }
}

export function updatePower(sim: Sim, dt: number) {
  if (sim.netDirty) rebuildNets(sim);
  let total = 0;
  for (const net of sim.nets) {
    const bs = net.ids.map((id) => sim.b(id)!).filter(Boolean);
    net.supply = 0; net.demand = 0;
    const loads: { b: Building; kw: number }[] = [];
    const burners: { b: Building; kw: number }[] = [];
    for (const b of bs) {
      const d = BUILDINGS[b.type];
      if (d.gen) {
        const g = genOf(sim, b);
        if (d.fuel) { if (g > 0) burners.push({ b, kw: g }); else { b.pw = 0; b.status = b.paused ? 'paused' : 'noInput'; } }
        else { net.supply += g; b.pw = Math.min(1, g / d.gen); b.status = b.paused ? 'paused' : 'ok'; }
      }
      net.supply += beamKw(sim, b) + bottleKw(sim, b);
      const kw = demandOf(sim, b); if (kw > 0) loads.push({ b, kw });
      net.demand += kw;
    }
    // Queima combustível só quando falta energia ou carga nas baterias.
    burners.sort((a, b) => (a.b.type === 'fusion' ? -1 : 1) - (b.b.type === 'fusion' ? -1 : 1));
    for (const { b, kw } of burners) {
      const need = !!BUILDINGS[b.type].always || net.demand > net.supply + 0.01 || net.stored < net.cap * 0.85;
      b.pw = need ? 1 : 0; b.status = need ? 'ok' : 'idle';
      if (!need) continue;
      net.supply += kw;
      b.cycle -= dt;
      if (b.cycle <= 0) { const f = BUILDINGS[b.type].fuel!.find((x) => (b.in[x.res] ?? 0) >= 1); if (f) { b.in[f.res]! -= 1; if (b.in[f.res]! <= 0) delete b.in[f.res]; b.cycle += f.secs; } else b.cycle = 0; }
    }
    total += net.supply;
    let energy = net.supply * dt + net.stored;
    loads.sort((a, b) => b.b.prio - a.b.prio || (BUILDINGS[a.b.type].use! - BUILDINGS[b.b.type].use!));
    for (const { b, kw } of loads) {
      const need = kw * dt; const k = energy >= need ? 1 : energy > 0 ? energy / need : 0;
      b.pw = k; energy -= need * k;
    }
    for (const b of bs) if (BUILDINGS[b.type].use && !loads.some((l) => l.b === b)) b.pw = energy > 0 ? 1 : 0;
    net.stored = Math.max(0, Math.min(net.cap, energy));
    const per = net.cap ? net.stored / net.cap : 0;
    for (const b of bs) if (BUILDINGS[b.type].storeKJ) b.fuel = per; // persistido no save
  }
  sim.s.stats.maxKw = Math.max(sim.s.stats.maxKw, total);
}
/** Quantas torres de transmissão faltam para um ponto alcançar a rede da vila. Zero quando já alcança. */
export function towersTo(sim: Sim, d: V3, type: BId): number {
  const cap = sim.s.buildings.find((b) => b.type === 'capsule'), main = sim.nets.find((n) => cap && n.ids.includes(cap.id)) ?? [...sim.nets].sort((a, b) => b.ids.length - a.ids.length)[0]; if (!main) return 0;
  let best = Infinity; const P = linkRange('pylon'), rad = BUILDINGS[type].radius; for (const id of main.ids) { const b = sim.b(id); if (!b) continue; const gap = angle(b.dir, d) * R - BUILDINGS[b.type].radius - rad; if (gap <= Math.max(linkRange(b.type), linkRange(type))) return 0; best = Math.min(best, gap); }
  return best === Infinity ? 0 : Math.max(1, Math.ceil((best - P) / (P + BUILDINGS.pylon.radius * 2)));
}
export const powerTotals = (sim: Sim) => sim.nets.reduce((a, n) => ({ supply: a.supply + n.supply, demand: a.demand + n.demand, stored: a.stored + n.stored, cap: a.cap + n.cap }), { supply: 0, demand: 0, stored: 0, cap: 0 });
