/** Vulcões: a pressão sobe com o tempo e escolhe o tamanho da erupção. */
export const VOLCANO = {
  /** Segundos para a pressão ir de 0 a 1 sem alívio. */
  fill: 2200,
  /** Acima disto, a erupção é forte. */
  strongAt: 0.85,
  /** Com poço de alívio ligado: ritmo da pressão e teto. */
  relief: 0.4, reliefMax: 0.66,
  /** Aviso antes da erupção, sem e com estação sismológica. */
  warn: 45, warnStation: 120,
  dur: { light: 55, strong: 110 },
  /** Medidas da montanha, em unidades. */
  radius: 16, height: 9.5, crater: 3.4,
  /** Alcance das pedras e comprimento dos rios de lava. */
  bombs: { light: 30, strong: 62 }, flow: { light: 13, strong: 34 }, flows: { light: 1, strong: 3 },
  /** Alcance da estação sismológica e do calor aproveitado pela central geotérmica. */
  station: 75, geo: 45, geoBonus: 1.5,
};
export const VOLCANO_NAMES: Record<string, string[]> = { eden: ['Monte Cinza', 'Pico Torto'], nexus: ['A Caldeira', 'Monte Enxofre'], helios: ['Monte Pulso', 'Coroa Partida'], boreas: ['Monte Vigília', 'Boca do Inverno'] };
