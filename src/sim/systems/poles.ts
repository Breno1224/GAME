import { listed } from '../../core/text';
import { angle, clamp, offsetBearing, smoothstep, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { POLES, POLE_NAME, POLE_TALE } from '../../data/poles';
import type { NodeType } from '../../data/campaigns/types';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist } from '../state';
import { addRelic } from './museum';

/** Onde a neve começa: seno da latitude. Mundos quentes guardam só o miolo da calota. */
export const snowLine = (sim: Sim) => { const t = sim.s.env.temp; return POLES.from + (POLES.hot - POLES.from) * smoothstep(14, 58, t); };
/** Neve neste ponto, de 0 a 1. */
export function snowAt(sim: Sim, d: V3): number { const y = Math.abs(d.y); if (y < POLES.from) return 0; const l = snowLine(sim); return smoothstep(l, l + POLES.band, y); }
export const polarCold = (sim: Sim, d: V3) => POLES.cold * snowAt(sim, d);
/** Pinguins: voltam à beira da neve quando dá para respirar e o mar tem água. */
export const penguins = (sim: Sim) => { const e = sim.s.env; return smoothstep(9, 15, e.o2) * smoothstep(10, 26, e.hydro); };
export const poleDir = (k: 'n' | 's'): V3 => ({ x: 0, y: k === 'n' ? 1 : -1, z: 0 });
/** Gelo antigo e cristais nas calotas: entram no fim da lista, depois das jazidas dos vulcões. */
export function placePolar(sim: Sim) {
  const P = sim.planet, rng = new Rng(sim.def.gen.seed + 909), add = (type: NodeType, k: 'n' | 's', amount: number) => { for (let t = 0; t < 60; t++) { const d = offsetBearing(poleDir(k), rng.range(0, 6.283), rng.range(10, 52) / R), c = P.grid.cellAt(d); if (P.steep[c] || P.finalDepth(c) > -0.25 || P.obst[c] || sim.s.nodes.some((n) => angle(n.dir, d) * R < 4)) continue; sim.s.nodes.push({ type, dir: { x: d.x, y: d.y, z: d.z }, cell: c, amount, max: amount, marked: false, k: 0 }); return; } };
  for (const k of ['n', 's'] as const) { for (let i = 0; i < 6; i++) add('ice', k, 60); for (let i = 0; i < 2; i++) add('crystal', k, 40); }
}
export function reachPole(sim: Sim, k: 'n' | 's', who: Colonist[]) {
  const S = sim.s; if (S.poles[k]) return; S.poles[k] = Math.round(S.time); const by = listed(who.map((c) => c.name)); S.logs.push({ poi: `pole_${k}`, place: POLE_NAME[k], title: `Bandeira no ${POLE_NAME[k]}`, author: by, text: POLE_TALE[k], t: Math.round(S.time) }); S.stats.timeline.push({ t: Math.round(S.time), what: `fincou uma bandeira no ${POLE_NAME[k]}` });
  sim.toast('find', `${by}: bandeira fincada no ${POLE_NAME[k]}`, poleDir(k), 'snow'); addRelic(sim, k === 'n' ? 't_north' : 't_south'); sim.once('pole'); sim.bus.emit('pole', { k });
}
/** Uma vez por segundo: quem chega a pé também conta. */
export function updatePoles(sim: Sim, near: (c: Colonist) => void) { for (const c of sim.s.colonists) { const y = Math.abs(c.pos.y); if (y < POLES.from) continue; if (snowAt(sim, c.pos) > 0.4) near(c); const k = c.pos.y > 0 ? 'n' : 's'; if (!sim.s.poles[k] && angle(c.pos, poleDir(k)) * R < POLES.reach) reachPole(sim, k, [c]); } }
export const snowSlow = (sim: Sim, d: V3) => 1 - (1 - POLES.walk) * clamp(snowAt(sim, d));
