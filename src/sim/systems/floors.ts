import { BUILDINGS } from '../../data/buildings';
import { TALL, TOWERS, floorCost } from '../../data/floors';
import type { Bag } from '../../data/resources';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { reveal } from './exploration';

/** Prédios altos: um andar por vez, sempre sobre o mesmo chão. */
type B = Pick<Building, 'type' | 'floors'>;
export const floorsOf = (b: B) => b.floors ?? 0;
export const canTower = (b: B) => !!TOWERS[b.type];
/** Altura total, com os andares. */
export const heightOf = (b: B) => BUILDINGS[b.type].height + floorsOf(b) * TALL.h;
export const floorBeds = (b: B) => (TOWERS[b.type]?.beds ?? 0) * floorsOf(b);
export const floorCap = (b: B) => (TOWERS[b.type]?.cap ?? 0) * floorsOf(b);
export const floorSpeed = (b: B) => 1 + (TOWERS[b.type]?.speed ?? 0) * floorsOf(b);
export const floorCare = (b: B) => (TOWERS[b.type]?.care ?? 0) * floorsOf(b);
export const floorPower = (b: B) => 1 + (TOWERS[b.type]?.power ?? 0) * floorsOf(b);
/** Quanto o vento maltrata a mais. */
export const floorSway = (b: B) => 1 + TALL.sway * floorsOf(b);
export const floorView = (b: B) => 1 + (TOWERS[b.type]?.beds ? TALL.view * floorsOf(b) : 0);
/** Tudo o que já foi gasto em andares. */
export const floorSpent = (b: B): Bag => { const o: Bag = {}; for (let i = 0; i < floorsOf(b); i++) for (const [r, n] of Object.entries(floorCost(i)) as [keyof Bag, number][]) o[r] = (o[r] ?? 0) + n; return o; };
export function whyNoFloor(sim: Sim, b: Building): string | null {
  if (!canTower(b)) return 'Esta construção não aceita andares'; if (b.state !== 'active') return 'Obra em andamento'; if (b.up) return 'Já há uma obra aqui'; if (floorsOf(b) >= TALL.max) return 'Altura máxima';
  if (!sim.tech('highrise')) return 'Exige a tecnologia Prédios altos'; if (floorsOf(b) >= 2 && !sim.tech('alloys')) return 'O terceiro andar exige Ligas especiais'; return b.hp < 50 ? 'Repare a construção antes' : null;
}
export function addFloor(sim: Sim, b: Building): boolean { if (whyNoFloor(sim, b)) return false; b.up = { got: {}, cost: floorCost(floorsOf(b)), progress: 0, floor: true, time: TALL.time }; return true; }
export function floorBuilt(sim: Sim, b: Building) {
  b.floors = floorsOf(b) + 1; b.up = undefined; b.hp = 100; sim.netDirty = true; reveal(sim, b.dir, 26 + b.floors * TALL.far); sim.bus.emit('upgraded', { b });
  sim.toast('good', `${BUILDINGS[b.type].name} com ${b.floors + 1} andares: mais ${TOWERS[b.type]!.gain}`, b.dir, b.type); if (b.floors === 1) sim.once('floor'); if (b.floors === TALL.max) { sim.once('floor:top'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `ergueu ${BUILDINGS[b.type].name} de ${b.floors + 1} andares` }); }
}
/** O prédio mais alto da vila, que o raio encontra primeiro. */
export const tallest = (sim: Sim): Building | null => { let t: Building | null = null; for (const b of sim.s.buildings) if (b.state === 'active' && floorsOf(b) > 0 && (!t || heightOf(b) > heightOf(t))) t = b; return t; };
