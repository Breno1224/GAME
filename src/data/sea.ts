import type { Bag, ResId } from './resources';

export type BoatRole = 'fish' | 'isle' | 'clean';
export const BOAT_ROLES: Record<BoatRole, { name: string; desc: string; icon: string }> = {
  fish: { name: 'Pescar', icon: 'fish', desc: 'Traz comida. Rende mais com muitos peixes e no verão.' },
  isle: { name: 'Ilhas', icon: 'map', desc: 'Descobre ilhas, leva material para postos e busca o que eles produzem.' },
  clean: { name: 'Limpar', icon: 'drop', desc: 'Recolhe lixo e óleo: melhora a qualidade da água e traz sucata.' },
};
export const BOAT_NAMES = ['Teimosa', 'Maré Mansa', 'Boa Volta', 'Pingo', 'Estrela d’Água', 'Sardinha', 'Canoa Quebrada', 'Vento Sul', 'Marola'];
export const BOAT = { speed: 6.2, kg: 26, rest: 5, work: { fish: 16, isle: 14, clean: 14 } };
export const POST_COST: Bag = { planks: 20, plates: 8, parts: 6 };
/** Ritmo e teto do que um posto junta sozinho. */
export const POST = { every: 24, max: 24 };

export interface IsleDef { name: string; text: string; gain: Bag; res: ResId }
/** As ilhas aparecem nesta ordem, da mais próxima à mais distante. */
export const ISLES: IsleDef[] = [
  { name: 'Ilha do Bule', res: 'wood', text: 'Um acampamento de pescadores. O bule ainda está sobre a pedra, com a tampa virada para baixo, como quem volta logo.', gain: { wood: 30, fiber: 20, seeds: 8 } },
  { name: 'Ilha das Duas Redes', res: 'crystal', text: 'Duas redes penduradas lado a lado. Uma tem remendos azuis, a outra tem remendos feitos por quem estava aprendendo.', gain: { crystal: 10, parts: 6 } },
  { name: 'Ilhota do Rádio', res: 'copper', text: 'Um radioamador morava aqui. O caderno lista cada voz que ele ouviu na última semana. A lista vai ficando curta.', gain: { electronics: 12, battery: 4, copper: 20 } },
  { name: 'Ilha Horta', res: 'seeds', text: 'Terraços plantados à mão, de cima a baixo. O mato venceu, mas as sementes ficaram.', gain: { seeds: 34, compost: 12, food: 12 } },
  { name: 'Recife Partido', res: 'aluminum', text: 'Um cargueiro cortado ao meio. Metade da carga era brinquedo.', gain: { alloy: 8, aluminum: 30, polymer: 8 } },
  { name: 'Ilha do Último Banco', res: 'stone', text: 'Um banco de madeira virado para o oeste e mais nada. Alguém trouxe este banco até aqui só para ver o sol se pôr.', gain: { core: 1, glass: 12, planks: 16 } },
];
