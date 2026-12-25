import type { LivingSeason } from './seasons';
import type { MultKey } from './techs';
import type { Bag } from './resources';
import type { Line } from './campaigns/types';

/** Festas: começam com o planeta metade curado e voltam a cada 30 dias, sempre ao cair da noite. */
export const FEAST = {
  need: 0.5, every: 30,
  /** Hora do dia (0 a 1) em que começa, e até que hora ainda dá para marcar a primeira para hoje. */
  from: 0.6, prep: 0.25,
  secs: 150, gather: 24, show: 52,
  /** Quanto a boa lembrança acelera o trabalho de todo mundo. */
  joy: 1.08,
  /** Amizade que os fogos rendem com cada colônia que os vê de longe. */
  wave: 6,
};
export interface FeastDef { id: LivingSeason; name: string; icon: string; color: string; lights: string[]; desc: string; deco: string; open: Line[]; end: string }
export const FEAST_ORDER: LivingSeason[] = ['spring', 'summer', 'autumn', 'winter'];
export const FEASTS: Record<LivingSeason, FeastDef> = {
  spring: { id: 'spring', name: 'Festa das Flores', icon: 'flower', color: '#ff9cc2', lights: ['#ff9cc2', '#ffe08a', '#b9f08a'], desc: 'Todo mundo leva uma flor para a praça. Quem não achar, leva uma desenhada.', deco: 'Pétalas no ar e guirlandas nas casas.',
    open: [{ who: 'maya', text: 'Pendurei flor em tudo que ficou parado. Inclusive no Alex.' }, { who: 'alex', text: 'Eu estava medindo um cano.' }], end: 'Sobrou uma pétala no chão da praça. Ninguém varreu.' },
  summer: { id: 'summer', name: 'Noite das Lanternas', icon: 'sun', color: '#ffb648', lights: ['#ffb648', '#ff7b54', '#ffe08a'], desc: 'O dia mais comprido termina com a noite mais iluminada. Cada pessoa acende uma lanterna.', deco: 'Lanternas subindo devagar até sumir entre as estrelas.',
    open: [{ who: 'alex', text: 'Cada lanterna é por alguém que a gente não conheceu.' }, { who: 'maya', text: 'Então faz mais. Faz um monte.' }], end: 'As lanternas subiram até virar estrela. Uma ficou presa no poste, e está ótima lá.' },
  autumn: { id: 'autumn', name: 'Festa da Colheita', icon: 'leafy', color: '#ff9d4f', lights: ['#ff9d4f', '#ffd57a', '#d9724a'], desc: 'Mesa comprida, panela grande e lugar sobrando para quem chegar.', deco: 'Folhas douradas dançando com o vento.',
    open: [{ who: 'maya', text: 'Regra da mesa: quem plantou senta, quem não plantou lava a louça.' }, { who: 'iris', text: 'Informo que não tenho mãos. Lamento muito.' }], end: 'Não sobrou nada nas panelas. Foi o melhor elogio da noite.' },
  winter: { id: 'winter', name: 'Festa das Luzes', icon: 'snow', color: '#8fe0ff', lights: ['#8fe0ff', '#ffffff', '#c7b6ff'], desc: 'Na noite mais fria, a vila inteira acende ao mesmo tempo.', deco: 'Flocos brilhando em volta das luzes.',
    open: [{ who: 'iris', text: 'Pico de consumo de energia às dezoito horas. Causa: beleza. Autorizado.' }, { who: 'alex', text: 'Ela aprendeu isso sozinha, eu juro.' }], end: 'As luzes ficaram acesas até de manhã. A ÍRIS disse que foi esquecimento.' },
};

export type MenuId = 'simple' | 'rich';
export interface MenuDef { id: MenuId; name: string; desc: string; /** Por pessoa. */ per: Bag; /** Dias de bônus. */ days: number }
export const MENUS: MenuDef[] = [
  { id: 'simple', name: 'Mesa simples', desc: 'Sopa, pão e conversa. O bônus dura 1 dia.', per: { food: 1, water: 1 }, days: 1 },
  { id: 'rich', name: 'Banquete', desc: 'Tudo o que a horta deu, com mel. O bônus dura 3 dias.', per: { food: 3, water: 2, honey: 0.5 }, days: 3 },
];
export type ShowId = 'dance' | 'stories' | 'sparks';
export interface ShowDef { id: ShowId; name: string; icon: string; desc: string; cost: Bag; k?: MultKey; v?: number; gain: string }
export const SHOWS: ShowDef[] = [
  { id: 'dance', name: 'Roda de dança', icon: 'music', desc: 'Pandeiro, palma e nenhum talento obrigatório.', cost: {}, k: 'gather', v: 1.15, gain: 'Coleta 15% mais rápida' },
  { id: 'stories', name: 'Histórias na fogueira', icon: 'book', desc: 'Uma fogueira grande e a pergunta de sempre: "já contei essa?"', cost: { wood: 12 }, k: 'research', v: 1.25, gain: 'Pesquisa 25% mais rápida' },
  { id: 'sparks', name: 'Fogos de artifício', icon: 'spark', desc: 'Dá para ver de outro planeta. Literalmente.', cost: { coal: 8, copper: 4 }, k: 'regen', v: 1.1, gain: 'Natureza 10% mais forte e amizade com as outras colônias' },
];
export const MENU = Object.fromEntries(MENUS.map((m) => [m.id, m])) as Record<MenuId, MenuDef>;
export const SHOW = Object.fromEntries(SHOWS.map((m) => [m.id, m])) as Record<ShowId, ShowDef>;
