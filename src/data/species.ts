import type { EnvState } from '../sim/state';
export interface SpeciesDef { id: string; name: string; desc: string; weight: number; needs: { key: keyof EnvState; min?: number; max?: number; text: string }[] }
export const SPECIES: SpeciesDef[] = [
  { id: 'insect', name: 'Polinizadores', desc: 'Abelhas-de-areia e borboletas. Aceleram toda a vegetação.', weight: 10, needs: [{ key: 'veg', min: 8, text: 'Vegetação ≥ 8%' }, { key: 'temp', max: 47, text: 'Temperatura ≤ 47 °C' }] },
  { id: 'bird', name: 'Garças-do-sal', desc: 'Espalham sementes por onde passam.', weight: 12, needs: [{ key: 'veg', min: 16, text: 'Vegetação ≥ 16%' }, { key: 'air', min: 42, text: 'Qualidade do ar ≥ 42%' }, { key: 'o2', min: 12.5, text: 'Oxigênio ≥ 12,5%' }] },
  { id: 'hare', name: 'Lebres-da-duna', desc: 'Pequenos herbívoros que arejam o solo.', weight: 12, needs: [{ key: 'veg', min: 22, text: 'Vegetação ≥ 22%' }, { key: 'temp', max: 42, text: 'Temperatura ≤ 42 °C' }] },
  { id: 'fish', name: 'Peixes de água doce', desc: 'Voltam quando a água fica funda e limpa.', weight: 12, needs: [{ key: 'hydro', min: 35, text: 'Hidrosfera ≥ 35%' }, { key: 'waterQ', min: 40, text: 'Qualidade da água ≥ 40%' }] },
  { id: 'deer', name: 'Cervos-âmbar', desc: 'Teimosos. O sinal de que o ecossistema se sustenta.', weight: 14, needs: [{ key: 'veg', min: 34, text: 'Vegetação ≥ 34%' }, { key: 'o2', min: 15, text: 'Oxigênio ≥ 15%' }, { key: 'press', min: 74, text: 'Pressão ≥ 74%' }] },
];
export const speciesOk = (d: SpeciesDef, e: EnvState) => d.needs.every((n) => (n.min === undefined || e[n.key] >= n.min) && (n.max === undefined || e[n.key] <= n.max));
