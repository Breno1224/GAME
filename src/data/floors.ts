import type { Bag } from './resources';
import type { BId } from './buildings';

/** Andares: a construção cresce para cima, no mesmo pedaço de chão. */
export interface TowerDef { /** O que cada andar traz, para a ficha. */ gain: string; beds?: number; /** Fração do espaço original. */ cap?: number; /** Ritmo a mais por andar. */ speed?: number; care?: number; power?: number; say: string }
export const TALL = {
  max: 3, /** Altura de um andar (m). */ h: 1.9, /** Segundos de obra. */ time: 30, /** Estrago a mais das tempestades por andar, sem cúpula. */ sway: 0.16, /** Chance de o raio procurar o prédio mais alto. */ rod: 0.4, /** Descanso a mais por andar, pela vista. */ view: 0.05, /** Raio extra do mapa revelado por andar (m). */ far: 14,
};
export const TOWERS: Partial<Record<BId, TowerDef>> = {
  home: { gain: '5 camas', beds: 5, say: 'Varanda em cada andar e a mesma horta no quintal.' },
  depot: { gain: '60% do espaço original', cap: 0.6, say: 'Um guincho na ponta e tudo etiquetado por altura.' },
  workshop: { gain: '30% de ritmo', speed: 0.3, power: 0.25, say: 'Bancadas em cima, forno embaixo, e o chá no meio.' },
  lab: { gain: '30% de pesquisa', speed: 0.3, power: 0.25, say: 'Quanto mais alto, melhor a antena escuta.' },
  medlab: { gain: '20% de cuidado e de estudo', speed: 0.2, care: 0.6, power: 0.2, say: 'Quartos com janela: metade do remédio.' },
  greenhouse: { gain: '45% de colheita', speed: 0.45, power: 0.3, say: 'Fazenda em pé. A alface de cima se acha.' },
};
/** Materiais do andar: cada um pede mais reforço que o anterior. */
export const floorCost = (n: number): Bag => ({ planks: 10 + n * 4, bricks: 12 + n * 4, plates: 4 + n * 4, ...(n >= 1 ? { glass: 4 } : {}), ...(n >= 2 ? { alloy: 4 } : {}) });
