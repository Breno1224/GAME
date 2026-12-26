/** Socorro: incêndios, enchentes, gente perdida e feridos. Distâncias em metros, tempos em segundos de jogo. */
export const RESCUE = {
  /** Vagas na equipe por nível do Posto de resgate. */ size: [0, 3, 5, 8],
  /** Treino: intervalo em dias, duração, quanto cada um soma e quanto do treino some por dia parado. */ every: 3, drill: 30, gain: 0.26, fade: 0.012,
  /** Pressa a caminho de um chamado: qualquer pessoa, da equipe e a mais com treino completo. */ run: 1.12, fast: 1.45, train: 0.55,
  /** Primeiros socorros da equipe, sem e com treino. */ aid: [6, 3],
  fire: {
    /** Começo, crescimento por segundo, estrago por segundo e a partir de quanto passa para o vizinho. */ start: 0.12, grow: 0.0085, hurt: 0.85, leap: 0.72, near: 6, spread: 0.02, burn: 0.7,
    /** Quanto cada pessoa apaga por segundo: sem treino, da equipe e a mais com treino. Água por segundo; sem água, usa areia e rende menos. */ douse: 0.03, crew: 0.07, train: 0.06, water: 0.45, sand: 0.45,
    /** Chance de um raio direto, uma pedra de vulcão ou uma máquina quase quebrada pegar fogo (esta última por minuto). */ bolt: 0.2, bomb: 0.4, worn: 0.05, hp: 35,
  },
  flood: { /** Altura sobre a água que ainda alaga e distância da margem. */ rise: 3, near: 26, fill: 0.022, stop: 0.35, hurt: 0.16, dry: 0.0035, pump: 0.028, crew: 0.06, train: 0.04 },
  lost: { /** Longe de qualquer construção, na tempestade: chance por segundo. */ far: 26, chance: 0.016, home: 13, after: 50 },
};
export type CallKind = 'hurt' | 'fire' | 'flood' | 'lost';
export const CALLS: Record<CallKind, { name: string; icon: string; c: string; need: number; tip: string }> = {
  hurt: { name: 'Ferimento grave', icon: 'band', c: '#ff7a6a', need: 1, tip: 'Alguém precisa chegar antes que o tempo acabe.' },
  fire: { name: 'Incêndio', icon: 'fire', c: '#ff9a3c', need: 2, tip: 'O fogo cresce, para a máquina e passa para os vizinhos.' },
  flood: { name: 'Alagamento', icon: 'drop', c: '#5ab8ff', need: 2, tip: 'Com água dentro, a construção para até alguém bombear.' },
  lost: { name: 'Perdido na tempestade', icon: 'eye', c: '#ffd45e', need: 1, tip: 'Sem enxergar, a pessoa anda em círculos até alguém achar.' },
};
export const FIELD: Record<CallKind, string> = { hurt: 'aid', fire: 'douse', flood: 'pump', lost: 'seek' };
