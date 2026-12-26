import type { ArkS } from '../state';

export const blankArk = (): ArkS => ({ known: false, ph: 'none', t: 0, crew: [], trips: 0, at: 'eclusa', seen: [], lit: [], took: [], cells: 0, puz: null, main: false, end: null, told: 0 });
