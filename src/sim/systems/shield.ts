import { angle, norm, type V3 } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { SHIELD } from '../../data/shield';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building } from '../state';

/** Um campo: as torres que o sustentam, com o raio de cada uma já somado o ganho do grupo. */
export interface Field { id: string; towers: { id: number; d: V3; r: number }[]; at: V3; /** Valor no ponto mais alto. */ peak: number; /** Dano que passa. */ leak: number }
type Tower = { id: number; d: V3; r: number };

const B = SHIELD.blend;
/** Metros até a borda do campo: positivo dentro, negativo fora. A soma suave une torres vizinhas sem emenda. */
export function fieldAt(f: { towers: Tower[] }, d: V3): number {
  let top = -1e9; const v = f.towers.map((t) => { const x = t.r - angle(t.d, d) * R; if (x > top) top = x; return x; });
  if (top < -40) return top; let s = 0; for (const x of v) s += Math.exp((x - top) / B); return top + B * Math.log(s);
}
/** Altura da cúpula acima do chão em um ponto do campo. */
export const domeHeight = (f: Field, v: number) => (v <= 0 ? 0 : SHIELD.tall * Math.sqrt(Math.max(0, 2 * f.peak * v - v * v)));

const reach = (b: { level: number }) => BUILDINGS.shieldTower.shield! * (1 + (b.level - 1) * SHIELD.level);
/** Junta as torres em campos. Quem cresce pode encostar em outro campo, então repete até ninguém mais se tocar. */
export function mergeFields(list: { id: number; dir: V3; level: number }[], k = 1): Field[] {
  const T = list.map((b) => ({ id: b.id, d: b.dir, r0: reach(b) * k, r: reach(b) * k })), root = T.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let turn = 0; turn < T.length + 1; turn++) {
    let joined = false;
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = find(i), b = find(j); if (a !== b && angle(T[i].d, T[j].d) * R < T[i].r + T[j].r + B * 1.1) { root[Math.max(a, b)] = Math.min(a, b); joined = true; } }
    if (turn && !joined) break;
    const n = new Map<number, number>(); T.forEach((_, i) => n.set(find(i), (n.get(find(i)) ?? 0) + 1));
    T.forEach((t, i) => { t.r = t.r0 * (1 + Math.min(SHIELD.growMax, SHIELD.grow * (n.get(find(i))! - 1))); });
  }
  const by = new Map<number, Tower[]>(); T.forEach((t, i) => { const k = find(i); by.set(k, [...(by.get(k) ?? []), { id: t.id, d: t.d, r: t.r }]); });
  return [...by.values()].map((towers) => {
    const at = norm(towers.reduce((a, t) => ({ x: a.x + t.d.x * t.r, y: a.y + t.d.y * t.r, z: a.z + t.d.z * t.r }), { x: 0, y: 0, z: 0 })), f: Field = { id: towers.map((t) => `${t.id}:${t.r.toFixed(1)}`).join(), towers, at, peak: 0, leak: Math.max(SHIELD.min, (SHIELD.leak * (k > 1 ? 0.67 : 1)) / (1 + SHIELD.more * (towers.length - 1))) };
    f.peak = Math.max(fieldAt(f, at), ...towers.map((t) => fieldAt(f, t.d))); return f;
  });
}
export const towerOn = (b: Building) => b.type === 'shieldTower' && b.state === 'active' && b.pw > 0.3 && !b.paused;
/** Antenas de irídio alargam o campo de todas as torres. */
export const gain = (sim: Sim) => (sim.s.asters.perks.includes('dome') ? 1.18 : 1);
/** Campos ligados agora, refeitos duas vezes por segundo. */
export function fields(sim: Sim): Field[] {
  const k = Math.floor(sim.s.time * 2), C = sim.shieldCache; if (C && C.k === k && C.n === sim.s.buildings.length) return C.list;
  const on = sim.s.buildings.filter(towerOn), key = on.map((b) => b.id + ':' + b.level).join(), list = C && C.key === key ? C.list : mergeFields(on, gain(sim));
  sim.shieldCache = { k, n: sim.s.buildings.length, key, list }; return list;
}
/** Campo que cobre o ponto, se houver. */
export function shieldOver(sim: Sim, d: V3): Field | null { for (const f of fields(sim)) if (fieldAt(f, d) > 0) return f; return null; }
export const shielded = (sim: Sim, d: V3): boolean => !!shieldOver(sim, d);
/** Fração do dano de uma tempestade que chega ao ponto. */
export const leakAt = (sim: Sim, d: V3): number => shieldOver(sim, d)?.leak ?? 1;
/** O campo é forte o bastante para barrar a radiação solar? */
export const flareProof = (sim: Sim, d: V3): boolean => (shieldOver(sim, d)?.towers.length ?? 0) >= SHIELD.flare;
/** Campo de uma torre, ligado ou não, para a ficha e para a prévia de construção. */
export function fieldOf(sim: Sim, b: Building): Field | undefined { return (towerOn(b) ? fields(sim) : mergeFields([...sim.s.buildings.filter(towerOn), b], gain(sim))).find((f) => f.towers.some((t) => t.id === b.id)); }
/** Área coberta (m²), contada numa grade de 4 m. */
export function fieldArea(sim: Sim, f: Field): number {
  const g = sim.planet.grid, far = Math.max(...f.towers.map((t) => angle(t.d, f.at) * R + t.r)) + B; let n = 0; const cell = (4 * Math.PI * R * R) / g.count;
  for (const c of g.within(f.at, far / R)) if (fieldAt(f, g.dir(c)) > 0) n++; return n * cell;
}
