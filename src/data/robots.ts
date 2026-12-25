import type { Bag } from './resources';
import type { JobCat } from '../sim/state';

export type RobotRole = 'carry' | 'plant' | 'repair' | 'build' | 'gather';
export const ROBOT_ROLES: Record<RobotRole, { name: string; desc: string; icon: string; color: string; prio: Partial<Record<JobCat, number>> }> = {
  carry: { name: 'Carregar', icon: 'box', color: '#ffb648', desc: 'Abastece máquinas e guarda a produção.', prio: { haul: 3 } },
  plant: { name: 'Plantar', icon: 'leaf', color: '#7ed957', desc: 'Semeia, colhe e, no tempo livre, planta mudas em volta da base.', prio: { farm: 3 } },
  repair: { name: 'Consertar', icon: 'wrench', color: '#6fd3ff', desc: 'Conserta o que se desgasta, antes de quebrar.', prio: { repair: 3, build: 1 } },
  build: { name: 'Construir', icon: 'build', color: '#ff8f5a', desc: 'Leva material às obras e ergue construções.', prio: { build: 3, haul: 1 } },
  gather: { name: 'Coletar', icon: 'hand', color: '#d59bff', desc: 'Coleta o que estiver marcado ou abaixo da meta.', prio: { gather: 3 } },
};
export const ROBOT_IDS = Object.keys(ROBOT_ROLES) as RobotRole[];
export const ROBOT_NAMES = ['Faísca', 'Rebite', 'Mola', 'Tampinha', 'Pixel', 'Porca', 'Bolota', 'Fusível', 'Arruela', 'Latinha', 'Biela', 'Pistão', 'Parafuso', 'Zumbido', 'Botão', 'Dobradiça'];
export const ROBOT_COST: Bag = { plates: 5, parts: 8, electronics: 6, battery: 2 };
export const ROBOT = {
  /** Robôs por oficina no nível 1 e a mais por nível. */
  cap: 3, capLevel: 2, max: 12,
  /** Força e passo em relação a uma pessoa adulta. */
  skill: 0.72, walk: 0.86,
  /** Bateria: segundos de trabalho e de recarga. */
  work: 330, charge: 32, low: 16,
  /** Mudas que a equipe de robôs mantém plantadas, no máximo. */
  plants: 90,
};
