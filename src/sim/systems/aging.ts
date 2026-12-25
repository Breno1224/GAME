import { clamp } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { AGING as K, PAINTS } from '../../data/aging';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building } from '../state';
import { isDecor } from './decor';
import { thawPct } from './ice';

/** Enfeites, lavouras e obras em andamento não mudam de cara. */
export const ages = (b: Building) => !isDecor(b.type) && b.type !== 'field' && b.state === 'active';
/** Quanto de vida existe em volta deste prédio, de 0 (deserto) a 1 (jardim). */
export function lookTarget(sim: Sim, b: Building): number {
  const veg = sim.s.env.veg / 100; let near = veg;
  if (!sim.headless) { let n = 0, sum = 0; for (const c of sim.planet.grid.within(b.dir, (BUILDINGS[b.type].radius + K.reach) / R)) { n++; sum += sim.life.life[c]; } if (n) near = sum / n; }
  // Ar limpo e água também lavam a poeira das paredes, antes de qualquer planta chegar.
  const clean = clamp((sim.s.env.air - 40) / 50) * 0.18 + clamp(sim.s.env.hydro / 60) * 0.12;
  // Em um mundo gelado, a geada só sai das paredes conforme o planeta descongela.
  return clamp(near * 0.72 + veg * 0.3 + clean * (sim.ice ? thawPct(sim) / 100 : 1));
}
export const stageOf = (look = 0): 0 | 1 | 2 => (look >= K.green ? 2 : look >= K.clean ? 1 : 0);
/** Desgaste que um prédio coberto de verde evita. */
export const spared = (b: Building) => 1 - K.guard * clamp(((b.look ?? 0) - K.green) / 0.15 + 0.3 * +((b.look ?? 0) >= K.green));
export const hasRoof = (b: Building) => !!BUILDINGS[b.type].beds && b.type !== 'capsule' && stageOf(b.look) === 2;
/** Aconchego que os prédios verdes somam à vila. */
export function greenCharm(sim: Sim): number { let n = 0; for (const b of sim.s.buildings) if (ages(b) && stageOf(b.look) === 2) n++; return Math.min(K.charmMax, n * K.charm); }

/** A cada cinco segundos: a aparência segue, devagar, a vida em volta. */
export function updateAging(sim: Sim, dt: number) {
  for (const b of sim.s.buildings) {
    if (!ages(b)) continue; const to = lookTarget(sim, b), was = b.look ?? 0, v = to > was ? Math.min(to, was + dt / K.grow) : Math.max(to, was - dt / K.fade); b.look = v;
    const a = stageOf(was), z = stageOf(v);
    // Assim que a poeira sai, cada casa ganha uma cor; depois, quem escolhe é você.
    if (z > 0 && b.paint === undefined && BUILDINGS[b.type].beds && b.type !== 'capsule') b.paint = 1 + (b.id % (PAINTS.length - 1));
    if (z > a) { sim.bus.emit('look', { b, stage: z }); sim.once(z === 2 ? 'look:green' : 'look:clean'); }
    if (hasRoof(b) && (b.roof = (b.roof ?? 0) + dt * b.level) >= K.roof) { b.roof = 0; if (sim.addStock('food', 1)) sim.count('produced', 'food', 1); }
  }
}
