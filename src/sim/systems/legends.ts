import { angle, clamp, moveAlong, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { AGAIN, BLESS, LEGEND, LEGENDS, TRAIL, type LegendDef, type LegendId } from '../../data/legends';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, LegendS, Task } from '../state';
import { face, walk, type Res } from './colonists';
import { restoration } from './environment';
import { reveal } from './exploration';
import { fallFlow } from './falls';
import { addRelic } from './museum';
import { isAdult } from './population';
import { seaRegion } from './sea';
import { did } from './social';

const SPEED = { land: 2.7, sea: 4.4, sky: 7.6 };
/** Distância em que a pessoa para: perto o bastante para a mão, longe o bastante para o susto. */
export const MEET = { land: 5.2, sea: 1.6, sky: 5.5 };
export const legendsOf = (sim: Sim): LegendDef[] => LEGENDS.filter((l) => !l.only || l.only === sim.def.id);
export const legendAt = (sim: Sim, id: LegendId) => sim.s.legends.find((l) => l.id === id);
export const ready = (sim: Sim, d: LegendDef) => { const e = sim.s.env; return restoration(sim) >= d.rest && e.hydro >= (d.hydro ?? 0) && e.veg >= (d.veg ?? 0); };
/** Quanto falta para ela aparecer, de 0 a 1. */
export function near(sim: Sim, d: LegendDef): number { const e = sim.s.env; return clamp(Math.min(restoration(sim) / d.rest, d.hydro ? e.hydro / d.hydro : 1, d.veg ? e.veg / d.veg : 1)); }
export const blessing = (sim: Sim, k: MultKey) => { const b = sim.s.bless; if (!b || b.until <= sim.s.time) return 1; const g = LEGEND[b.id].gift; return g.k === k ? g.v : 1; };
const landZone = (sim: Sim, d: V3) => sim.nav.region(sim.planet.grid.cellAt(d), sim.s.env.hydro / 100, sim.navV);
const homeZone = (sim: Sim) => { for (const c of sim.planet.grid.within(sim.planet.base, 9 / R)) { const z = sim.nav.region(c, sim.s.env.hydro / 100, sim.navV); if (z) return z; } return 0; };
const clearOf = (sim: Sim, d: V3, r: number) => !sim.s.buildings.some((b) => b.type !== 'path' && angle(b.dir, d) * R < r);

/** Mar de verdade mais próximo da base: célula funda e a região dela. */
function seaSpot(sim: Sim, z0 = 0, r = 150): V3 | null {
  const P = sim.planet, g = P.grid, fill = sim.s.env.hydro / 100; seaRegion(sim, 0); const big = sim.seaNav.sizes();
  for (let k = 0; k < 60; k++) { const d = offsetBearing(P.base, sim.rng.range(0, 6.283), sim.rng.range(22, 30 + (r * k) / 60) / R), c = g.cellAt(d), z = seaRegion(sim, c); if (z && (z0 ? z === z0 : big[z] >= 320) && P.depth(c, fill) > 1.5) return d; }
  return null;
}
function landSpot(sim: Sim, r0: number, r1: number, from = sim.planet.base): V3 | null {
  const z = homeZone(sim), P = sim.planet; for (let k = 0; k < 24; k++) { const d = offsetBearing(from, sim.rng.range(0, 6.283), sim.rng.range(r0, r1) / R), c = P.grid.cellAt(d); if (landZone(sim, d) === z && z && P.depth(c, sim.s.env.hydro / 100) < 0.02 && clearOf(sim, d, 8)) return d; }
  return null;
}
function appear(sim: Sim, d: LegendDef) {
  const at = d.realm === 'land' ? landSpot(sim, 30, 58) : d.realm === 'sea' ? seaSpot(sim) : offsetBearing(sim.planet.base, sim.rng.range(0, 6.283), 60 / R); if (!at) return;
  const s = sim.s; s.legends.push({ id: d.id, t: Math.round(s.time), pos: at, fwd: tangentTo(at, sim.planet.base), alt: d.realm === 'sky' ? 22 : 0, phase: 'roam', wait: 0, to: null, bond: 0, next: 0, trail: [] });
  s.stats.timeline.push({ t: Math.round(s.time), what: `viu ${d.name}, ${d.title}` }); reveal(sim, at, 20);
  sim.toast('find', `${d.name} apareceu: ${d.title}`, at, 'legend'); sim.bus.emit('legend', { id: d.id, what: 'seen' }); sim.say(d.seen);
}
/** Próximo passeio: cachoeiras, flores, a beira da vila. */
function wander(sim: Sim, l: LegendS, d: LegendDef): V3 | null {
  const g = sim.rng, P = sim.planet; if (d.realm === 'sea') return seaSpot(sim, seaRegion(sim, P.grid.cellAt(l.pos)), 150);
  const falls = P.falls.filter((f) => f.dist < 130 && fallFlow(sim, f) > 0.4);
  if (d.realm === 'sky') return falls.length && g.chance(0.25) ? g.pick(falls).lip : offsetBearing(P.base, g.range(0, 6.283), g.range(12, 74) / R);
  if (falls.length && g.chance(0.2)) { const q = landSpot(sim, 4, 12, g.pick(falls).pool); if (q) return q; }
  return landSpot(sim, l.bond >= 2 ? 15 : 24, l.bond >= 1 ? 48 : 68);
}
function step(sim: Sim, l: LegendS, d: LegendDef, dt: number): boolean {
  if (!l.to) return true; const sp = SPEED[d.realm] * (l.phase === 'come' ? 1.5 : 1) * dt;
  if (d.realm === 'sky') { // plana em curvas largas: vira devagar, nunca para
    const L = angle(l.pos, l.to) * R, want = L > 0.05 ? tangentTo(l.pos, l.to) : l.fwd, k = Math.min(1, dt * (l.phase === 'come' ? 1.6 : 0.55)); let f = { x: l.fwd.x + (want.x - l.fwd.x) * k, y: l.fwd.y + (want.y - l.fwd.y) * k, z: l.fwd.z + (want.z - l.fwd.z) * k };
    if (Math.hypot(f.x, f.y, f.z) < 0.05) f = want; const n = tangentTo(l.pos, moveAlong(l.pos, norm(f, l.pos), 0.01)), slow = l.phase === 'come' && L < 14 ? Math.max(0.25, L / 14) : 1; l.pos = moveAlong(l.pos, n, (sp * slow) / R); l.fwd = tangentTo(l.pos, moveAlong(l.pos, n, 0.01)); return L < (l.phase === 'come' ? 1.6 : 9);
  }
  if (l.path === undefined || (l.path === null && sim.rng.chance(0.2))) l.path = d.realm === 'sea' ? sim.seaNav.find(l.pos, l.to, 1.4, Math.round(sim.s.env.hydro / 2) / 50, (sim.ice ? sim.ice.version : 0) * 64 + (sim.seaV % 64)) : sim.nav.find(l.pos, l.to, 1.6, sim.s.env.hydro / 100, sim.navV);
  if (!l.path) { l.to = null; return true; } let left = sp;
  while (left > 0 && l.path.length) { const p = l.path[0], q = angle(l.pos, p) * R; if (q <= left + 1e-4) { if (q > 1e-3) l.fwd = tangentTo(l.pos, p); l.pos = p; l.path.shift(); left -= q; } else { const t = tangentTo(l.pos, p); l.pos = moveAlong(l.pos, t, left / R); l.fwd = tangentTo(l.pos, p); left = 0; } }
  if (d.realm === 'land') { const last = l.trail[l.trail.length - 1]; if (!last || angle(last, l.pos) * R > TRAIL.step) { l.trail.push({ ...l.pos }); if (l.trail.length > TRAIL.max) l.trail.shift(); sim.life.dirty = true; } }
  return !l.path.length;
}
const norm = (f: V3, up: V3): V3 => { const k = f.x * up.x + f.y * up.y + f.z * up.z, x = f.x - up.x * k, y = f.y - up.y * k, z = f.z - up.z * k, n = Math.hypot(x, y, z) || 1; return { x: x / n, y: y / n, z: z / n }; };

export function updateLegends(sim: Sim, dt: number) {
  const s = sim.s;
  if (Math.floor(s.time / 5) !== Math.floor((s.time - dt) / 5)) for (const d of legendsOf(sim)) if (!legendAt(sim, d.id) && ready(sim, d)) { appear(sim, d); break; }
  for (const l of s.legends) {
    const d = LEGEND[l.id], alt = d.realm !== 'sky' ? 0 : l.phase === 'greet' || (l.phase === 'come' && (!l.to || angle(l.pos, l.to) * R < 9)) ? 0 : l.phase === 'come' ? 7 : 17 + Math.sin(s.time * 0.11) * 5; l.alt += (alt - l.alt) * Math.min(1, dt * (alt < 1 ? 1.1 : 0.7));
    if (l.phase === 'greet') { const c = s.colonists.find((x) => x.id === l.who); if (c) l.fwd = tangentTo(l.pos, c.pos); l.wait -= dt; if (l.wait <= 0 && !(c?.task?.kind === 'greet')) { l.phase = 'roam'; l.to = null; l.who = undefined; } continue; }
    if (l.phase === 'come') { l.wait -= dt; const c = s.colonists.find((x) => x.id === l.who); if (l.wait <= 0 || !c || (c.task?.kind !== 'greet' && !c.queue.some((q) => q.kind === 'greet'))) { l.phase = 'roam'; l.to = null; l.path = undefined; l.who = undefined; continue; } if (l.to && step(sim, l, d, dt)) { l.to = null; l.path = undefined; } if (!l.to && c) l.fwd = tangentTo(l.pos, c.pos); continue; }
    if (l.phase === 'rest') { l.wait -= dt; if (l.wait <= 0) { l.phase = 'roam'; l.to = null; } continue; }
    if (!l.to) { l.to = wander(sim, l, d); l.path = undefined; if (!l.to) { l.phase = 'rest'; l.wait = 6; } continue; }
    if (step(sim, l, d, dt)) { l.to = null; l.path = undefined; if (d.realm !== 'sky') { l.phase = 'rest'; l.wait = d.realm === 'sea' ? sim.rng.range(3, 9) : sim.daylight > 0 ? sim.rng.range(9, 24) : sim.rng.range(30, 70); } }
  }
}

/** Onde a pessoa espera: na areia, com água funda ao lado, ou em um descampado perto da vila. */
function meeting(sim: Sim, l: LegendS, d: LegendDef): { at: V3; stop: V3 } | null {
  const P = sim.planet, g = P.grid; if (d.realm === 'land') return { at: l.pos, stop: l.pos }; if (d.realm === 'sky') { const at = landSpot(sim, 14, 28); return at ? { at, stop: at } : null; }
  const z = seaRegion(sim, g.cellAt(l.pos)), home = homeZone(sim), fill = sim.s.env.hydro / 100; let best: { at: V3; stop: V3 } | null = null, bd = 9;
  for (const c of g.within(P.base, 150 / R)) { if (seaRegion(sim, c) !== z || P.depth(c, fill) < 1.1) continue; const a = angle(g.dir(c), P.base); if (a >= bd) continue; const land = g.within(g.dir(c), 5.5 / R).find((k) => sim.nav.region(k, fill, sim.navV) === home && P.depth(k, fill) < 0.02); if (land !== undefined) { bd = a; best = { at: g.dir(land), stop: g.dir(c) }; } }
  return best;
}
export function whyNoGreet(sim: Sim, l: LegendS): string | null {
  if (l.phase === 'greet') return 'O encontro está acontecendo'; if (l.phase === 'come') return 'Alguém já está a caminho'; if (l.next > sim.s.time) { const m = Math.ceil((l.next - sim.s.time) / 60); return `Precisa de sossego por mais ${m} min`; }
  return sim.s.colonists.some((c) => isAdult(c) && c.down <= 0 && c.aboard === undefined && !c.via) ? null : 'Ninguém livre para ir';
}
/** Manda alguém ao encontro dela, sem pressa e de mãos vazias. */
export function greet(sim: Sim, id: LegendId, who?: string): string | null {
  const l = legendAt(sim, id), d = LEGEND[id]; if (!l) return 'Ela ainda não apareceu'; const w = whyNoGreet(sim, l); if (w) return w; const m = meeting(sim, l, d); if (!m) return d.realm === 'sea' ? 'Nenhuma praia da vila encosta na água dela' : 'Não há um descampado por perto';
  const free = sim.s.colonists.filter((c) => isAdult(c) && c.down <= 0 && c.aboard === undefined && !c.via), c = free.find((x) => x.id === who) ?? free.sort((a, b) => angle(a.pos, m.at) - angle(b.pos, m.at))[0]; if (!c) return 'Ninguém livre para ir';
  sim.order(c, { kind: 'greet', poi: id, dir: { ...m.at } }); l.who = c.id; l.phase = 'come'; l.wait = 150; l.to = d.realm === 'land' ? null : { ...m.stop }; l.path = undefined; return null;
}
export function greetTask(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const id = t.poi as LegendId, l = legendAt(sim, id), d = LEGEND[id]; if (!l || l.who !== c.id) return 'done';
  if (t.phase === 0) { const w = walk(sim, c, d.realm === 'land' ? l.pos : t.dir!, MEET[d.realm], dt); if (w === 'blocked') { l.phase = 'roam'; l.who = undefined; return 'fail'; } if (w === 'there') t.phase = 1; return 'run'; }
  face(c, l.pos); if (t.phase === 1) { c.anim = 'wave'; if (l.to || (d.realm === 'sky' && l.alt > 0.6)) return 'run'; l.phase = 'greet'; l.wait = 10; t.phase = 2; t.t = 0; return 'run'; }
  t.t += dt; c.anim = t.t < 2.5 ? 'wave' : t.t < 8 ? 'inspect' : 'jump'; if (t.t < 9.5) return 'run'; gift(sim, l, d, c); did(sim, c, 'legend'); return 'done';
}
function gift(sim: Sim, l: LegendS, d: LegendDef, c: Colonist) {
  const s = sim.s, first = l.bond === 0; l.bond = Math.min(3, l.bond + 1); l.next = s.time + AGAIN; if (d.gift.bag) sim.give(d.gift.bag); s.bless = { id: d.id, until: s.time + BLESS };
  if (d.id === 'stag') for (const x of s.colonists) { if (x.sick) { x.resist[x.sick.id] = s.time + 900; x.sick = null; } x.health = 100; }
  if (d.id === 'whale') s.env.waterQ = Math.min(100, s.env.waterQ + 3); if (d.id === 'turtle') s.env.soil = Math.min(100, s.env.soil + 2);
  if (d.id === 'bird') { let at: V3 | null = null; for (let k = 0; k < 60; k++) { const q = offsetBearing(sim.planet.base, sim.rng.range(0, 6.283), sim.rng.range(30, 380) / R); if (!sim.explored[sim.planet.grid.cellAt(q)]) { at = q; break; } } if (at) reveal(sim, at, 46); }
  for (const k of ['energy', 'rest'] as const) c.needs[k] = 100;
  if (first) { sim.say(d.greet); addRelic(sim, `l_${d.id}`); s.stats.timeline.push({ t: Math.round(s.time), what: `ganhou a confiança de ${d.name}` }); }
  sim.toast('good', `Bênção de ${d.name}: ${d.gift.text.charAt(0).toLowerCase()}${d.gift.text.slice(1)} por ${BLESS / 60} min`, l.pos, 'legend'); sim.bus.emit('legend', { id: d.id, what: 'greet' });
}
