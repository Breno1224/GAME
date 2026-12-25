import { INDICATORS } from '../../data/indicators';
import type { Sim } from '../sim';
import type { Snap } from '../state';
import { restoration, startOf } from './environment';
import { thawPct } from './ice';

/** Retratos do planeta ao longo da partida: a cada quatro minutos de jogo, com raleio quando ficam muitos. */
export const SNAP_EVERY = 240, SNAP_MAX = 26, MAP_W = 64, MAP_H = 32;
const cellsOf = new WeakMap<object, Int32Array>();
/** Célula da grade em cada ponto do mapa pequeno (projeção equirretangular). */
export function mapCells(sim: Sim): Int32Array {
  const g = sim.planet.grid; let a = cellsOf.get(g); if (a) return a; a = new Int32Array(MAP_W * MAP_H);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) { const la = Math.PI * (0.5 - (y + 0.5) / MAP_H), lo = 2 * Math.PI * ((x + 0.5) / MAP_W), c = Math.cos(la); a[y * MAP_W + x] = g.cellAt({ x: Math.cos(lo) * c, y: Math.sin(la), z: Math.sin(lo) * c }); }
  cellsOf.set(g, a); return a;
}
/** Sequências repetidas viram letra + contagem: um planeta morto cabe em poucas letras. */
export function packLife(v: ArrayLike<number>): string { let out = '', cur = '', n = 0; const end = () => { if (n) out += cur + (n > 1 ? n.toString(10) : '') + ''; }; for (let i = 0; i < v.length; i++) { const k = String.fromCharCode(97 + Math.min(15, Math.max(0, Math.round(v[i] * 15)))); if (k === cur) n++; else { end(); cur = k; n = 1; } } end(); return out; }
export function unpackLife(s: string): Float32Array { const out = new Float32Array(MAP_W * MAP_H); let i = 0; for (const m of s.matchAll(/([a-p])(\d*)/g)) { const n = m[2] ? +m[2] : 1, v = (m[1].charCodeAt(0) - 97) / 15; out.fill(v, i, i + n); i += n; } return out; }

export function takeSnap(sim: Sim): Snap {
  const s = sim.s, cells = mapCells(sim), life = new Float32Array(cells.length); if (!sim.headless) cells.forEach((c, i) => { life[i] = sim.life.life[c]; });
  const env: Record<string, number> = {}; for (const [k, v] of Object.entries(s.env)) env[k] = Math.round(v * 10) / 10;
  return { t: Math.round(s.time), env, green: Math.round(sim.life.green * 1000) / 1000, rest: Math.round(restoration(sim) * 1000) / 1000, pop: s.colonists.length, blds: s.buildings.filter((b) => b.state === 'active').length, thaw: sim.ice ? Math.round(thawPct(sim) * 10) / 10 : undefined, life: packLife(life) };
}
/** O pouso, refeito a partir da campanha: serve às partidas que começaram antes deste histórico existir. */
export function firstSnap(sim: Sim): Snap {
  const env: Record<string, number> = { veg: 0, cool: 0 }; for (const i of INDICATORS) env[i.key] = Math.round(startOf(sim.def, i.key) * 10) / 10;
  return { t: 0, env, green: 0, rest: 0, pop: 2, blds: 1, thaw: sim.ice ? 0 : undefined, life: packLife(new Float32Array(MAP_W * MAP_H)) };
}
export function record(sim: Sim) {
  const p = sim.s.past; if (!p.length) p.push(firstSnap(sim));
  if (sim.s.time - p[p.length - 1].t < SNAP_EVERY - 0.5) return;
  p.push(takeSnap(sim));
  // Muitos retratos: apaga um a cada dois do meio, guardando o primeiro e os recentes.
  if (p.length > SNAP_MAX) sim.s.past = p.filter((_, i) => i === 0 || i >= p.length - 4 || i % 2 === 0);
}
