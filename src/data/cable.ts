export const CABLE = {
  /** Vão máximo entre estações e distância entre as torres de apoio, em metros. */
  max: 130, span: 38, clear: 5.6, top: 3.16, ramp: 13,
  speed: 10, dwell: 3.2, seats: 4, kg: 80,
  /** Até onde um depósito conta como vizinho da estação. */
  store: 24,
  /** Distância de cada trilho ao eixo da linha. */
  gap: 1.15,
};
export const cableCost = (len: number) => ({ plates: Math.max(2, Math.round(len / 9)), parts: Math.max(2, Math.round(len / 12)) });
