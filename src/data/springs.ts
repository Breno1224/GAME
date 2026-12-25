/** Fontes termais e gêiseres. */
export const SPRINGS = {
  /** Fontes e gêiseres por vulcão, e a que nasce mais perto da vila. */ pools: 2, geysers: 2, home: [34, 62] as [number, number],
  /** Raio da poça, alcance da casa de banho e da usina. */ r: 2.1, bath: 9, plant: 8,
  /** Segundos entre os jatos e quanto dura cada um. */ every: 46, burst: 9,
  /** Potência da usina, com o que cada jato acrescenta. */ kw: 34, jet: 0.45,
  /** Banho: duração e quanto descansa por segundo. */ soak: 16, rest: 2.4,
};
export const POOL_NAMES = ['Poço da Chaleira', 'Banho da Vó', 'Caldeirão Manso', 'Olho Morno', 'Piscina do Vapor', 'Água Boa', 'Panela de Pedra'];
export const GEYSER_NAMES = ['Velho Pontual', 'Assobio', 'Espirro', 'Chafariz Bravo', 'Dona Pressão', 'Susto', 'Apito'];
