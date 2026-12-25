import type { EnvState } from '../sim/state';

/** Vida que volta sozinha conforme o planeta melhora, de 0 (ausente) a 1 (abundante). */
export type WildId = 'fish' | 'frog' | 'butterfly' | 'insect' | 'bird' | 'flower';
export type Wild = Record<WildId, number>;
export interface WildDef { id: WildId; name: string; desc: string; help: string; first: string; needs: { key: keyof EnvState; from: number; full: number; text: string }[] }
export const WILD: WildDef[] = [
  { id: 'insect', name: 'Insetos', desc: 'Abelhas, besouros e libélulas onde há verde.', help: 'Polinizam: colheitas até 15% maiores.', first: 'Os primeiros insetos voltaram', needs: [{ key: 'veg', from: 3, full: 26, text: 'Vegetação a partir de 3%' }] },
  { id: 'flower', name: 'Campos de flores', desc: 'Manchas de flores que se abrem na terra curada.', help: 'Alimentam insetos e borboletas. As crianças adoram.', first: 'Um campo de flores se abriu', needs: [{ key: 'veg', from: 5, full: 34, text: 'Vegetação a partir de 5%' }, { key: 'soil', from: 12, full: 40, text: 'Solo a partir de 12%' }] },
  { id: 'butterfly', name: 'Borboletas', desc: 'Seguem as flores.', help: 'Aceleram a rebrota dos arbustos.', first: 'Borboletas foram vistas sobre as flores', needs: [{ key: 'veg', from: 7, full: 34, text: 'Vegetação a partir de 7%' }, { key: 'soil', from: 14, full: 44, text: 'Solo a partir de 14%' }] },
  { id: 'bird', name: 'Aves', desc: 'Bandos que cruzam a região e pousam perto da água.', help: 'Espalham sementes: a vegetação avança mais rápido.', first: 'Um bando de aves cruzou o céu', needs: [{ key: 'veg', from: 11, full: 40, text: 'Vegetação a partir de 11%' }, { key: 'air', from: 34, full: 62, text: 'Ar a partir de 34%' }] },
  { id: 'fish', name: 'Peixes', desc: 'Cardumes nos rios, lagos e mares.', help: 'Água viva se limpa sozinha, devagar.', first: 'Há peixes no rio', needs: [{ key: 'hydro', from: 13, full: 45, text: 'Hidrosfera a partir de 13%' }, { key: 'waterQ', from: 34, full: 66, text: 'Água a partir de 34%' }] },
  { id: 'frog', name: 'Sapos', desc: 'Coaxam nas margens ao anoitecer.', help: 'Comem mosquitos e reduzem o risco da Febre da lagoa.', first: 'Sapos coaxam na margem', needs: [{ key: 'hydro', from: 15, full: 45, text: 'Hidrosfera a partir de 15%' }, { key: 'veg', from: 10, full: 34, text: 'Vegetação a partir de 10%' }] },
];
export const WILD_IDS = WILD.map((w) => w.id);
/** Quanto o ambiente atual sustenta de cada forma de vida. */
export const wildTarget = (d: WildDef, e: EnvState): number => Math.min(...d.needs.map((n) => (e[n.key] < n.from ? 0 : 0.12 + 0.88 * Math.min(1, (e[n.key] - n.from) / (n.full - n.from)))));
