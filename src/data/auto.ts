import type { Bag, ResId } from './resources';

/** Reserva que a coleta automática mantém de cada matéria-prima, do modo enxuto ao farto. */
export const AUTO_KEEP: Partial<Record<ResId, [number, number, number]>> = {
  wood: [20, 40, 80], stone: [15, 30, 60], fiber: [15, 30, 55], soil: [12, 25, 45], sand: [8, 20, 40], seeds: [8, 14, 24],
  iron: [12, 30, 60], coal: [12, 30, 60], copper: [6, 20, 40], silicon: [6, 18, 36], aluminum: [4, 16, 36], crystal: [0, 4, 10],
};
export const AUTO_LEVELS = [
  { name: 'Só o básico', desc: 'Pouca reserva, mais gente livre para construir.' },
  { name: 'Equilibrado', desc: 'Reserva para duas ou três obras seguidas.' },
  { name: 'Despensa cheia', desc: 'Estoque farto de tudo que há em volta.' },
];
/** Matérias que só entram na lista depois que alguém já sabe usá-las. */
export const AUTO_AFTER: Partial<Record<ResId, string[]>> = { sand: ['tools', 'smelting'], copper: ['smelting', 'solar'], silicon: ['smelting', 'solar'], aluminum: ['solar', 'batteries'], crystal: ['magnetism', 'cores'] };
export type AutoS = { on: boolean; lvl: 0 | 1 | 2; keep: Bag };
