import { angle, offsetBearing, type V3 } from '../core/math';
import { BUILDINGS, type BId } from '../data/buildings';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import { fallFlow, fallSeen, riverNear, waterGuess } from '../sim/systems/falls';
import { harborSpot } from '../sim/systems/sea';
import { farmAt, windAt } from '../sim/systems/wind';

/** Obras exigentes ganham um botão que leva a câmera a um bom lugar. */
export const FINDERS: Partial<Record<BId, { label: string; icon: string; none: string }>> = {
  harbor: { label: 'Achar margem', icon: 'boat', none: 'Nenhuma margem de água funda nas áreas exploradas. Explore mais ou espere a água subir.' },
  wind: { label: 'Achar vento', icon: 'wind', none: 'Nenhum ponto livre com vento bom nas áreas exploradas.' },
  windBig: { label: 'Achar vento', icon: 'wind', none: 'Nenhum ponto livre com vento bom nas áreas exploradas.' },
  waterWheel: { label: 'Achar rio', icon: 'drop', none: 'Nenhuma margem de rio livre nas áreas exploradas.' },
  hydro: { label: 'Achar cachoeira', icon: 'fall', none: 'Nenhuma cachoeira com espaço livre ao lado nas áreas exploradas.' },
};
/** O melhor lugar livre e conhecido, longe dos que já foram mostrados. */
export function findSpot(sim: Sim, type: BId, seen: V3[]): V3 | null {
  if (type === 'harbor') return seen.length ? null : harborSpot(sim);
  const P = sim.planet, g = P.grid, far = (d: V3) => seen.every((q) => angle(q, d) * R > 14), out: { d: V3; v: number }[] = [];
  if (type === 'hydro') {
    for (const f of P.falls) { if (!fallSeen(sim, f) || !far(f.pool)) continue; for (let k = 0; k < 36; k++) { const d = offsetBearing(f.pool, (k % 12) * 0.5236, (5 + Math.floor(k / 12) * 2.6) / R); out.push({ d, v: waterGuess(sim, 'hydro', d).full + fallFlow(sim, f) * 0.5 - f.dist / 260 - k * 0.0005 }); } }
  } else if (type === 'waterWheel') {
    for (const c of g.within(P.base, 120 / R)) { if (!sim.explored[c] || P.wKind[c] === 3) continue; const d = g.dir(c); if (riverNear(sim, d) < 0 || !far(d)) continue; const q = waterGuess(sim, 'waterWheel', d); out.push({ d, v: q.now + q.full * 0.6 - (angle(d, P.base) * R) / 90 }); }
  } else for (const c of g.within(P.base, 95 / R)) { if (!sim.explored[c] || c % 3) continue; const d = g.dir(c); if (far(d)) out.push({ d, v: windAt(sim, d) - (angle(d, P.base) * R) / 260 }); }
  out.sort((a, b) => b.v - a.v); let best: V3 | null = null, bv = 0;
  // Para o vento, a vizinhança conta: entre os primeiros lugares livres, vence o que rende mais.
  for (let i = 0, ok = 0; i < out.length && i < 700 && ok < (BUILDINGS[type].genKind === 'wind' ? 12 : 1); i++) { const q = out[i]; if (sim.whyNot(type, q.d)) continue; ok++; const v = type === 'wind' || type === 'windBig' ? windAt(sim, q.d) * farmAt(sim, q.d, type).k : 1; if (v > bv) { bv = v; best = q.d; } }
  return best;
}
