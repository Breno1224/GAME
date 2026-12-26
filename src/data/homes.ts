import type { Bag } from './resources';
import type { LikeId } from './traits';

/** Decorar por dentro: cores, móveis e quadros de cada casa. O gosto de quem mora ali decide se ficou bom. */
export const HOMES = {
  /** Descanso a mais na própria casa, com tudo do gosto da pessoa. */ rest: 0.35, /** Trabalho a mais de quem mora em um lugar que ama. */ work: 0.06, /** Dias de alegria ao atender um pedido. */ joy: 1.2,
  /** Dias entre pedidos. */ every: [1.3, 2.4] as [number, number], /** Pedidos abertos ao mesmo tempo. */ max: 2, /** Primeiro dia com pedidos. */ from: 4, /** Quanto a casa bonita acalma quem mora nela, na conta das brigas. */ calm: 0.7,
};
export type HueId = 'sand' | 'white' | 'sky' | 'sea' | 'leaf' | 'sun' | 'rose' | 'plum';
/** Tintas: parede de cima, rodapé e fachada. A primeira é a original. */
export const HUES: { id: HueId; name: string; wall: string; low: string; front: string; dot: string }[] = [
  { id: 'sand', name: 'Areia', wall: '#cdb896', low: '#8d6b4c', front: '#f1ead9', dot: '#d8c39d' },
  { id: 'white', name: 'Cal', wall: '#e8e6dd', low: '#9aa5a4', front: '#ffffff', dot: '#f3f1ea' },
  { id: 'sky', name: 'Céu', wall: '#a9cadb', low: '#5b7f95', front: '#bfdcea', dot: '#9cc8e2' },
  { id: 'sea', name: 'Mar', wall: '#7fb3ad', low: '#3c6a68', front: '#8cc4bc', dot: '#5fa9a0' },
  { id: 'leaf', name: 'Folha', wall: '#a9bd86', low: '#5f7547', front: '#bcd19a', dot: '#93b56a' },
  { id: 'sun', name: 'Sol', wall: '#e6c47c', low: '#a8763c', front: '#f4d68e', dot: '#f0c255' },
  { id: 'rose', name: 'Romã', wall: '#d59d8c', low: '#8f4f42', front: '#e8ad9b', dot: '#d97f69' },
  { id: 'plum', name: 'Ameixa', wall: '#a493b8', low: '#5f4d76', front: '#c0afd2', dot: '#8f78ad' },
];
export const FLOORS_IN: { id: string; name: string; c: string }[] = [{ id: 'oak', name: 'Tábua', c: '#7a5a40' }, { id: 'pale', name: 'Tábua clara', c: '#b08c62' }, { id: 'dark', name: 'Tábua escura', c: '#4a352a' }, { id: 'clay', name: 'Barro', c: '#a5614a' }, { id: 'slate', name: 'Ardósia', c: '#5b666b' }];
export const RUGS: { id: string; name: string; a: string; b: string }[] = [{ id: 'brick', name: 'Tijolo', a: '#a4553f', b: '#e6c27c' }, { id: 'deep', name: 'Maré', a: '#2f6474', b: '#a8dbe0' }, { id: 'moss', name: 'Musgo', a: '#5d7a45', b: '#d8e0a2' }, { id: 'night', name: 'Noite', a: '#3a3f63', b: '#c9b8ec' }, { id: 'snow', name: 'Lã crua', a: '#d9d2c2', b: '#a98f70' }, { id: 'none', name: 'Sem tapete', a: '', b: '' }];
export const LAMPS_IN: { id: string; name: string; light: string }[] = [{ id: 'pendant', name: 'Pendente', light: '#ffc98a' }, { id: 'paper', name: 'Lanterna de papel', light: '#ffe2b0' }, { id: 'string', name: 'Fio de luzes', light: '#ffbd7a' }, { id: 'brass', name: 'Lustre de latão', light: '#ffd9a0' }];

export type FurnId = 'plant' | 'chair' | 'tank' | 'scope' | 'piano' | 'easel' | 'clock' | 'hammock' | 'globe' | 'pantry' | 'perch' | 'toys' | 'stove' | 'rainjar';
export interface FurnDef { id: FurnId; name: string; cost: Bag; likes: LikeId[]; /** Crianças adoram, seja qual for o gosto. */ kid?: boolean; love: string }
export const FURN: FurnDef[] = [
  { id: 'plant', name: 'Vaso grande', cost: { wood: 2, soil: 2 }, likes: ['flowers'], love: 'Já dei nome para ela. Não conto qual.' },
  { id: 'chair', name: 'Poltrona e livros', cost: { planks: 3, fiber: 4 }, likes: ['stories', 'quiet'], love: 'Ninguém me chame até o fim do capítulo.' },
  { id: 'tank', name: 'Aquário', cost: { glass: 3, water: 6 }, likes: ['sea', 'beasts'], love: 'O menor deles me segue com o olho. Somos amigos.' },
  { id: 'scope', name: 'Luneta', cost: { glass: 2, plates: 2 }, likes: ['stars', 'heights'], love: 'Dá para ver a noite chegando antes de todo mundo.' },
  { id: 'piano', name: 'Pianola', cost: { planks: 5, parts: 1 }, likes: ['music'], love: 'Só sei uma música. Vocês vão gostar muito dessa música.' },
  { id: 'easel', name: 'Cavalete', cost: { planks: 2, fiber: 3 }, likes: ['flowers', 'heights'], love: 'O planeta posa bem. Fica parado.' },
  { id: 'clock', name: 'Relógio de pêndulo', cost: { planks: 3, parts: 2 }, likes: ['gears', 'quiet'], love: 'Atrasa quatro minutos por dia. É o charme dele.' },
  { id: 'hammock', name: 'Rede', cost: { fiber: 7, wood: 2 }, likes: ['rain', 'quiet'], love: 'Chuva lá fora, rede aqui dentro. Acabou, venci.' },
  { id: 'globe', name: 'Globo do planeta', cost: { bricks: 2, plates: 1 }, likes: ['snow', 'heights', 'sea'], love: 'Já marquei com o dedo aonde vamos depois.' },
  { id: 'pantry', name: 'Armário de conservas', cost: { planks: 4, glass: 2 }, likes: ['food'], love: 'Doze potes. Onze, agora.' },
  { id: 'perch', name: 'Poleiro com sino', cost: { wood: 4, copper: 1 }, likes: ['beasts', 'music'], love: 'Veio um passarinho hoje cedo. Tocou o sino e foi embora.' },
  { id: 'toys', name: 'Baú de brinquedos', cost: { planks: 3, fiber: 2 }, likes: ['stories'], kid: true, love: 'Tem um foguete! Tem DOIS foguetes!' },
  { id: 'stove', name: 'Lareira de ferro', cost: { plates: 3, bricks: 3 }, likes: ['snow', 'food', 'rain'], love: 'Agora pode nevar à vontade.' },
  { id: 'rainjar', name: 'Barômetro de vidro', cost: { glass: 2, copper: 1 }, likes: ['rain', 'gears'], love: 'Diz que chove na quinta. Ele nunca errou uma quinta.' },
];
export const FURN_OF = Object.fromEntries(FURN.map((f) => [f.id, f])) as Record<FurnId, FurnDef>;

/** Quadros: formas simples, em uma tela de 0 a 1. A mesma lista vira pintura na parede e desenho no botão. */
export type Shape = [k: 'r' | 'o' | 't', x: number, y: number, w: number, h: number, c: string];
export interface ArtDef { id: string; name: string; likes: LikeId[]; bg: string; s: Shape[]; love: string }
export const ARTS: ArtDef[] = [
  { id: 'wave', name: 'A primeira onda', likes: ['sea'], bg: '#f2d9a8', s: [['o', 0.72, 0.7, 0.2, 0.2, '#e8774f'], ['r', 0.5, 0.24, 1, 0.48, '#2f7f8f'], ['o', 0.28, 0.42, 0.42, 0.34, '#4fa9b3'], ['o', 0.6, 0.38, 0.34, 0.24, '#7fd0cf'], ['r', 0.5, 0.07, 1, 0.12, '#e6cf9a']], love: 'Fecho o olho e a parede faz barulho de mar.' },
  { id: 'night', name: 'Mapa da noite', likes: ['stars'], bg: '#1f2a4a', s: [['o', 0.24, 0.74, 0.08, 0.08, '#fff3c4'], ['o', 0.44, 0.6, 0.06, 0.06, '#fff3c4'], ['o', 0.62, 0.72, 0.09, 0.09, '#ffd98a'], ['o', 0.8, 0.5, 0.06, 0.06, '#fff3c4'], ['r', 0.34, 0.67, 0.22, 0.012, '#7f93cf'], ['r', 0.53, 0.66, 0.2, 0.012, '#7f93cf'], ['t', 0.5, 0.16, 0.9, 0.32, '#0f1730']], love: 'Achei a minha estrela. Fica perto do prego.' },
  { id: 'peak', name: 'Dois picos', likes: ['heights', 'snow'], bg: '#c9dfe6', s: [['t', 0.34, 0.38, 0.6, 0.62, '#6f86a0'], ['t', 0.68, 0.32, 0.56, 0.5, '#8aa0b5'], ['t', 0.34, 0.62, 0.18, 0.16, '#ffffff'], ['t', 0.68, 0.51, 0.15, 0.12, '#ffffff'], ['r', 0.5, 0.05, 1, 0.1, '#58704f']], love: 'Aquele da esquerda. Um dia eu subo aquele da esquerda.' },
  { id: 'bloom', name: 'Três flores', likes: ['flowers'], bg: '#f3ead6', s: [['r', 0.28, 0.3, 0.03, 0.4, '#5f8a45'], ['r', 0.52, 0.34, 0.03, 0.5, '#5f8a45'], ['r', 0.76, 0.27, 0.03, 0.36, '#5f8a45'], ['o', 0.28, 0.56, 0.22, 0.22, '#e8774f'], ['o', 0.52, 0.66, 0.26, 0.26, '#d9a0c8'], ['o', 0.76, 0.5, 0.2, 0.2, '#f0c255'], ['o', 0.52, 0.66, 0.09, 0.09, '#7a4a6a']], love: 'Flor que não precisa de água. Alguém pensou em mim.' },
  { id: 'cog', name: 'Diagrama impossível', likes: ['gears'], bg: '#e9dfc4', s: [['o', 0.36, 0.54, 0.44, 0.44, '#8a6a42'], ['o', 0.36, 0.54, 0.26, 0.26, '#e9dfc4'], ['o', 0.68, 0.4, 0.32, 0.32, '#5f7f7a'], ['o', 0.68, 0.4, 0.14, 0.14, '#e9dfc4'], ['r', 0.36, 0.78, 0.08, 0.08, '#8a6a42'], ['r', 0.36, 0.3, 0.08, 0.08, '#8a6a42'], ['r', 0.86, 0.4, 0.07, 0.07, '#5f7f7a']], love: 'Isto não giraria nunca. Olhei a noite toda. Genial.' },
  { id: 'cat', name: 'O bicho que passou', likes: ['beasts'], bg: '#e6c9a8', s: [['o', 0.52, 0.36, 0.5, 0.36, '#4a3b33'], ['o', 0.28, 0.58, 0.26, 0.26, '#4a3b33'], ['t', 0.2, 0.74, 0.1, 0.14, '#4a3b33'], ['t', 0.35, 0.74, 0.1, 0.14, '#4a3b33'], ['o', 0.24, 0.6, 0.04, 0.05, '#ffd15c'], ['o', 0.32, 0.6, 0.04, 0.05, '#ffd15c'], ['r', 0.82, 0.52, 0.05, 0.4, '#4a3b33'], ['r', 0.5, 0.08, 1, 0.12, '#b0835a']], love: 'Ele sabe que está sendo pintado. Olha a cara.' },
  { id: 'rainy', name: 'Janela com chuva', likes: ['rain'], bg: '#8fa3b0', s: [['o', 0.3, 0.8, 0.4, 0.24, '#5f7180'], ['o', 0.6, 0.84, 0.5, 0.26, '#6d808f'], ['r', 0.2, 0.44, 0.02, 0.22, '#dcecf5'], ['r', 0.36, 0.34, 0.02, 0.22, '#dcecf5'], ['r', 0.52, 0.5, 0.02, 0.22, '#dcecf5'], ['r', 0.68, 0.32, 0.02, 0.22, '#dcecf5'], ['r', 0.84, 0.46, 0.02, 0.22, '#dcecf5'], ['r', 0.5, 0.07, 1, 0.14, '#4f6a4a']], love: 'O quadro mais relaxante que já me deixou com vontade de cobertor.' },
  { id: 'tune', name: 'Refrão', likes: ['music'], bg: '#33304a', s: [['r', 0.5, 0.3, 0.86, 0.014, '#cbbfe6'], ['r', 0.5, 0.42, 0.86, 0.014, '#cbbfe6'], ['r', 0.5, 0.54, 0.86, 0.014, '#cbbfe6'], ['r', 0.5, 0.66, 0.86, 0.014, '#cbbfe6'], ['o', 0.26, 0.36, 0.13, 0.1, '#ff9d6e'], ['r', 0.315, 0.54, 0.018, 0.34, '#ff9d6e'], ['o', 0.52, 0.48, 0.13, 0.1, '#7ef0d2'], ['r', 0.575, 0.66, 0.018, 0.34, '#7ef0d2'], ['o', 0.76, 0.42, 0.13, 0.1, '#ffd15c'], ['r', 0.815, 0.6, 0.018, 0.34, '#ffd15c']], love: 'Li a partitura. É a música do Rudá. Mentira, é melhor.' },
  { id: 'soup', name: 'Natureza com sopa', likes: ['food'], bg: '#7d4a3a', s: [['r', 0.5, 0.12, 1, 0.24, '#c99a62'], ['o', 0.46, 0.36, 0.5, 0.3, '#ece3cf'], ['o', 0.46, 0.44, 0.42, 0.14, '#e8883f'], ['o', 0.38, 0.45, 0.07, 0.05, '#7fa65a'], ['o', 0.54, 0.44, 0.07, 0.05, '#7fa65a'], ['r', 0.82, 0.32, 0.03, 0.36, '#cfd6d8'], ['r', 0.4, 0.68, 0.02, 0.16, '#e6cfc2'], ['r', 0.52, 0.7, 0.02, 0.18, '#e6cfc2']], love: 'Deu fome às três da tarde e às três da manhã. Obra-prima.' },
  { id: 'line', name: 'Quase nada', likes: ['quiet'], bg: '#ebe6da', s: [['r', 0.5, 0.42, 0.7, 0.014, '#5a5a55'], ['o', 0.66, 0.6, 0.1, 0.1, '#c9604a']], love: 'Finalmente, um quadro que me deixa em paz.' },
  { id: 'ship', name: 'O dia da chegada', likes: ['stories'], bg: '#f0b27a', s: [['o', 0.5, 0.02, 1.3, 0.5, '#8f4a35'], ['t', 0.5, 0.74, 0.16, 0.2, '#efe6d2'], ['r', 0.5, 0.52, 0.16, 0.26, '#efe6d2'], ['o', 0.5, 0.56, 0.08, 0.08, '#3f7d8f'], ['t', 0.5, 0.31, 0.12, -0.18, '#ffd15c'], ['o', 0.16, 0.84, 0.05, 0.05, '#fff3d8'], ['o', 0.84, 0.8, 0.04, 0.04, '#fff3d8']], love: 'Foi assim mesmo. Só que com mais gritos.' },
];
export const ART_OF = Object.fromEntries(ARTS.map((a) => [a.id, a])) as Record<string, ArtDef>;
export const ART_COST: Bag = { planks: 1, fiber: 2 };
export const LAMP_COST: Bag = { glass: 1, copper: 1 };
export const RUG_COST: Bag = { fiber: 3 };
export const PAINT_COST: Bag = { sand: 1, seeds: 1 };
export const FLOOR_COST: Bag = { planks: 4 };
/** O que as pessoas dizem quando a mudança não é para elas. */
export const MEH = ['Bonito. Não é a minha cara, mas é bonito.', 'Fica bem com o resto.', 'Gostei. Acho. Gostei.', 'Combina com alguém desta casa.'];
export const YUCK = ['Vou me acostumar. Um dia.', 'Dá para virar para a parede?', 'É muito… presente.', 'Tudo bem, eu durmo de olho fechado.'];
export const HUE_LOVE = 'É a minha cor. Como adivinharam?';
