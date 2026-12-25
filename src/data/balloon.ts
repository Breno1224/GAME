import type { Bag } from './resources';

export const BALLOON = {
  /** Metros por segundo com vento médio, altitude de cruzeiro e o quanto se enxerga lá de cima. */
  speed: 8.2, alt: 17, sight: 34, rise: 3.4,
  /** Segundos de voo com o tanque cheio e lenha que enche o tanque. */
  air: 300, wood: 16, refill: 34,
  /** Lugares no nível 1 e carga em quilos. */
  seats: 2, kg: 90,
  /** Alcance da coleta e da exploração depois do pouso; segundos por unidade coletada por pessoa. */
  reach: 26, every: 1.3,
};
export const BALLOON_NAMES = ['Paina', 'Suspiro', 'Nuvem Mansa', 'Terceiro Sol'];
export const BALLOON_COST: Bag = { fiber: 34, planks: 16, parts: 4 };
