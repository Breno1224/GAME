import { nearX, river } from './canoe';
import { angle, clamp, type V3 } from '../../core/math';
import { R } from '../planet/planet';
import { flowOf, type Fall } from '../planet/falls';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { reveal } from './exploration';

/** Distâncias: usina até a queda, roda até o rio, e até onde a cachoeira alegra a vila. */
export const FALLS = { hydro: 12, river: 3.4, charm: 115, clean: 0.09 };
export const fillNow = (sim: Sim) => sim.s.env.hydro / 100;
/** Vazão agora, de 0 a 1. No planeta gelado, uma queda ainda congelada não corre. */
export const fallFlow = (sim: Sim, f: Fall) => (sim.ice && !sim.ice.melted(f.cell) ? 0 : flowOf(f, fillNow(sim)));
export const fallFrozen = (sim: Sim, f: Fall) => !!sim.ice && !sim.ice.melted(f.cell) && flowOf(f, fillNow(sim)) > 0.1;
export const fallSeen = (sim: Sim, f: Fall) => !!sim.explored[f.cell];
export function fallNear(sim: Sim, d: V3, r = FALLS.hydro): Fall | null { let best: Fall | null = null, bd = r; for (const f of sim.planet.falls) { const L = Math.min(angle(f.lip, d), angle(f.pool, d)) * R; if (L < bd) { bd = L; best = f; } } return best; }
/** Célula de rio mais funda ao alcance de uma roda d'água. */
export function riverNear(sim: Sim, d: V3): number {
  const P = sim.planet; let best = -1, bs = -1e9; for (const c of P.grid.within(d, FALLS.river / R)) { if (P.wKind[c] !== 3 || P.finalDepth(c) < 0.22) continue; const s = P.finalDepth(c) - angle(P.grid.dir(c), d) * R * 0.4; if (s > bs) { bs = s; best = c; } } return best;
}
/** Motivo para não caber aqui, ou null. */
export function whyNoWater(sim: Sim, kind: 'river' | 'fall' | 'coast', d: V3, type?: string): string | null {
  if (type === 'canoeDock') { const r = river(sim); if (!r) return 'Nenhum rio daqui dá para descer'; const q = nearX(r, d); return q.far > 8 ? 'Precisa ficar na margem do rio da vila' : q.x > r.len - 4 ? 'Perto demais do fim da descida' : null; }
  if (kind === 'coast') { const P = sim.planet; let sea = 0; for (const c of P.grid.within(d, 8 / R)) if (P.wKind[c] === 1 && P.finalDepth(c) > 0.2) sea++; return sea < 6 ? 'Precisa ficar na beira do mar' : P.finalDepth(P.grid.cellAt(d)) > 0.5 ? 'O viveiro fica na areia, não dentro da água' : null; }
  if (kind === 'fall') return fallNear(sim, d) ? null : 'Longe de uma cachoeira (até 12 m)';
  return riverNear(sim, d) >= 0 ? null : 'Precisa ficar na margem de um rio';
}
/** Rendimento de uma máquina movida a água, de 0 a perto de 1,6 conforme a altura da queda. */
export function waterPower(sim: Sim, b: Building): number {
  if (b.type === 'hydro') { const f = fallNear(sim, b.dir); return f ? fallFlow(sim, f) * clamp(f.drop / 4.2, 0.6, 1.6) : 0; }
  const P = sim.planet, c = b.dock ? P.grid.cellAt(b.dock) : riverNear(sim, b.dir); if (c < 0 || (sim.ice && !sim.ice.melted(c))) return 0;
  return clamp((P.depth(c, fillNow(sim)) - 0.05) / 0.3);
}
/** Rendimento de uma obra ainda não feita: agora e com os rios cheios. */
export function waterGuess(sim: Sim, type: 'hydro' | 'waterWheel', d: V3): { now: number; full: number } {
  if (type === 'hydro') { const f = fallNear(sim, d); if (!f) return { now: 0, full: 0 }; const k = clamp(f.drop / 4.2, 0.6, 1.6); return { now: fallFlow(sim, f) * k, full: k }; }
  const P = sim.planet, c = riverNear(sim, d); if (c < 0) return { now: 0, full: 0 }; return { now: sim.ice && !sim.ice.melted(c) ? 0 : clamp((P.depth(c, fillNow(sim)) - 0.05) / 0.3), full: clamp((P.finalDepth(c) - 0.05) / 0.3) };
}
/** Aconchego: ouvir água caindo da janela. */
export const fallCharm = (sim: Sim) => sim.planet.falls.reduce((s, f) => s + (f.dist < FALLS.charm ? 6 * fallFlow(sim, f) : 0), 0);

/** Quem aprende a usar a água sabe onde procurar: sem nenhuma cachoeira no mapa, a mais próxima aparece. */
export function scoutFall(sim: Sim) {
  const l = sim.planet.falls; if (!l.length || l.some((f) => fallSeen(sim, f))) return; const f = [...l].sort((a, b) => a.dist - b.dist)[0]; reveal(sim, f.lip, 22); reveal(sim, f.pool, 18); sim.toast('find', `Os mapas antigos mostram uma cachoeira: ${f.name}`, f.lip, 'fall');
}
export function updateFalls(sim: Sim, dt: number) {
  const s = sim.s; let run = 0;
  for (const f of sim.planet.falls) {
    const k = fallFlow(sim, f); run += k; if (k < 0.35 || s.falls.includes(f.i) || !fallSeen(sim, f)) continue;
    s.falls.push(f.i); s.stats.timeline.push({ t: Math.round(s.time), what: `viu correr a ${f.name}` });
    sim.toast('find', `${f.name} voltou a correr: ${f.drop.toFixed(1).replace('.', ',')} m de queda`, f.lip, 'fall'); sim.bus.emit('fall', { i: f.i }); sim.once('fall');
  }
  // A queda enche a água de ar, e a água se limpa um pouco sozinha.
  if (run > 0 && s.env.waterQ < 95) s.env.waterQ = Math.min(95, s.env.waterQ + (run * FALLS.clean * dt) / 60);
}
