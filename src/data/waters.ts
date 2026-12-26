import type { Bag } from './resources';

/** Lagos congelados, manguezal e canoas. */
export const FROST = {
  /** Segundos de frio até o gelo fechar, e do primeiro calor até abrir. */ grow: 95, melt: 42, /** Espessura em que já se pode pisar. */ firm: 0.62, thin: 0.5,
  /** Patinação: distância do lago à vila, duração, velocidade e quem cabe. */ reach: 75, time: 46, speed: 4.3, max: 12, walk: 0.9, rest: 0.6,
};
export const GROVE = {
  /** Árvores no máximo, raio pela costa, segundos até a mata fechar. */ trees: 46, r: 26, time: 620,
  /** Proteção contra a cheia: raio e força com a mata fechada. */ guard: 48, block: 0.88, /** Mais peixe para os barcos. */ fish: 0.3, /** Mar mais limpo, por segundo. */ clean: 0.0011,
};
export const CANOE = {
  crew: 2, /** Descida mais curta que vale a viagem (m). */ min: 64, up: 3.4, down: 5.6, board: 70, /** Segundos para escolher o lado, e quanto a canoa apanha. */ pick: 11, hit: 34, /** Corredeiras por descida. */ rapids: 4, gap: 11, /** Colheita da balsa. */ hold: 26, reach: 11, raft: 2.6, load: 7, rest: 90,
  names: ['Libélula', 'Folha Seca', 'Rema-Rema', 'Peixe-Lua'], rapidNames: ['Boca do Sapo', 'Cotovelo', 'Três Marias', 'Garganta Curta', 'Rabo de Raposa', 'Tobogã', 'Pedra do Susto', 'Curva da Avó'],
};
export type LaneKind = 'tongue' | 'rock' | 'loot';
/** O desenho da água dá a pista: quem aprende a ler desce sem bater. */
export const LANES: Record<LaneKind, { name: string; clue: string }> = {
  tongue: { name: 'Língua lisa', clue: 'A água faz um V liso apontando para baixo' },
  rock: { name: 'Pedra escondida', clue: 'Um calombo e espuma logo depois dele' },
  loot: { name: 'Galhada', clue: 'Água lenta, com troncos e coisas presas' },
};
export const RUN_LOOT: Bag[] = [{ wood: 8, fiber: 6 }, { seeds: 6, fiber: 8 }, { stone: 9, crystal: 1 }, { wood: 6, crystal: 2 }, { iron: 8, wood: 5 }, { food: 9, seeds: 4 }];
