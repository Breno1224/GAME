/** Neve nos polos. A calota encolhe em mundos quentes e nunca some. */
export const POLES = {
  /** Seno da latitude em que a neve começa, com o planeta fresco e muito quente. */ from: 0.77, hot: 0.93, band: 0.05,
  /** Quanto o ar esfria no meio da calota e o quanto a neve atrapalha a caminhada. */ cold: 24, walk: 0.8,
  /** Chegar até este ponto (m) conta como pisar no polo. */ reach: 14,
};
export const POLE_NAME = { n: 'Polo Norte', s: 'Polo Sul' } as const;
export const POLE_TALE = {
  n: 'No ponto exato em que todos os caminhos apontam para o sul, fincaram uma estaca listrada. Alguém deu uma volta em torno dela e declarou ter dado a volta ao mundo.',
  s: 'O vento apagava as pegadas antes do passo seguinte. Fincaram a estaca, ficaram um minuto em silêncio, e o silêncio de lá é o maior que existe.',
} as const;
