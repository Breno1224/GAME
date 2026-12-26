import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';
import type { MultKey } from './techs';

/** A escrita antiga: 23 sinais, um para cada letra. A ordem muda de planeta para planeta. */
export const LETTERS = 'ABCDEFGHIJLMNOPQRSTUVXZ';
/** Traços em um quadro de 24 por 24. Servem para a tela e para as pedras. */
export const GLYPHS: string[] = [
  'M12 4v16M12 4l6 5', 'M5 19L12 5l7 14', 'M6 10V6h12v4M12 6v13M8 19h8', 'M6 12a6 6 0 1012 0a6 6 0 10-12 0', 'M6 5v14h12M13 5v8', 'M6 19V10a6 6 0 0112 0v9', 'M5 7q7 9 14 0M12 12v8', 'M6 8l12 11M18 8L6 19M12 4v4',
  'M7 4v16M17 4v16M7 8h10M7 16h10', 'M5 12h14M10 6l-5 6 5 6', 'M12 4l7 8-7 8-7-8z', 'M4 16q4-12 8 0t8 0', 'M6 5h12v8H6zM12 13v7', 'M12 20v-7M8 9a4 4 0 108 0a4 4 0 10-8 0', 'M6 19L18 5M6 5h6M12 19h6', 'M5 6q14 0 14 13M5 13q7 0 7 6',
  'M12 4v16M5 8l7 5 7-5', 'M5 5l6 7-6 7M13 5l6 7-6 7', 'M5 5h14M5 19h14M12 5v14M8 12h8', 'M18 6a8 8 0 100 12M11 12a1 1 0 102 0a1 1 0 10-2 0', 'M6 5v14M18 5v14M6 5q6 9 12 0', 'M12 4v6M5 20q0-10 7-10t7 10', 'M5 9h14M5 15h14M10 4L8 20',
];
export type PartId = 'legs' | 'arms' | 'head' | 'heart' | 'pack';
export type LangGain = { part: PartId } | { bag: Bag } | { mult: MultKey; v: number; say: string } | { relic: string; bag: Bag } | { bones: number };
/** De onde vem a inscrição: uma pedra no campo ou um lugar que precisa ser aberto antes. */
export interface InscDef { id: string; text: string; from: 'stone' | 'vault' | 'deep' | 'moon'; ring?: [number, number]; gain: LangGain; /** O que a ÍRIS anota depois da leitura. */ note: string }
export const LANG = { /** Segundos de copiar uma pedra, de bancada por letra e a cada quantas histórias um sinal aparece. */ copy: 7, study: 80, tale: 3, near: 11, end: { k: 'research' as MultKey, v: 1.1 } };
/** Pedra de duas vozes: a mesma frase nas duas escritas. Dá as primeiras letras. */
export const TWIN = { id: 'twin', text: 'Água e sol', ring: [17, 27] as [number, number] };

const giant: InscDef[] = [
  { id: 'legs', text: 'Os pés do gigante dormem sob a areia', from: 'stone', ring: [32, 48], gain: { part: 'legs' }, note: 'Gigante, no singular. Prefiro acreditar que é metáfora. O radar discorda.' },
  { id: 'arms', text: 'Os braços descansam longe do corpo', from: 'stone', ring: [50, 74], gain: { part: 'arms' }, note: 'Separaram as partes de propósito. Quem guarda uma máquina assim não quer que ela seja ligada com raiva.' },
  { id: 'head', text: 'A cabeça ainda olha para as estrelas', from: 'stone', ring: [68, 98], gain: { part: 'head' }, note: 'Os sensores dela ainda respondem. Baixinho, mas respondem.' },
  { id: 'heart', text: 'Guardamos o coração onde ninguém briga', from: 'stone', ring: [92, 135], gain: { part: 'heart' }, note: 'É o reator. Chamaram de coração, e eu também vou chamar.' },
  { id: 'pack', text: 'Quem junta as partes ganha um amigo', from: 'stone', ring: [120, 180], gain: { part: 'pack' }, note: 'Não diz arma, nem máquina, nem ferramenta. Diz amigo.' },
];
const places: InscDef[] = [
  { id: 'vault', text: 'Toda porta foi feita para abrir', from: 'vault', gain: { relic: 'l_slate', bag: { crystal: 2 } }, note: 'Estava riscado do lado de dentro da sala selada, na altura de uma criança.' },
  { id: 'deep', text: 'O mar guarda o que a terra esquece', from: 'deep', gain: { relic: 'l_shell', bag: { alloy: 6 } }, note: 'Copiado do pórtico da cidade afundada, com o submarino balançando.' },
  { id: 'moon', text: 'Daqui não se vê nenhuma fronteira', from: 'moon', gain: { relic: 'l_visor', bag: { crystal: 4, alloy: 4 } }, note: 'Escrito na poeira da lua com um dedo de luva. Sem vento, vai durar mais do que nós.' },
];
const lore = (l: [string, string][]): InscDef[] => ([[0, [38, 58]], [1, [56, 84]], [2, [76, 112]], [3, [100, 150]], [4, [128, 195]]] as [number, [number, number]][]).map(([i, ring]) => ({ id: 'l' + i, text: l[i][0], note: l[i][1], from: 'stone', ring, gain: ([{ bag: { seeds: 12, fiber: 10, planks: 6 } }, { mult: 'crop', v: 1.08, say: 'Colheitas 8% maiores' }, { bones: 2 }, { relic: 'l_bowl', bag: { glass: 10, electronics: 6 } }, { mult: 'regen', v: 1.1, say: 'A natureza se regenera 10% mais rápido' }] as LangGain[])[i] }));
export const INSCRIPTIONS: Record<CampaignId, InscDef[]> = {
  eden: [...giant, ...lore([
    ['Plante antes de partir', 'Atrás da pedra havia uma caixa de sementes. Alguém seguiu o próprio conselho.'], ['Quem cuida da água cuida de todos', 'Junto da frase, um desenho de como abrir sulcos entre as fileiras. Já mandei para a horta.'],
    ['Aqui dorme quem viveu antes de nós', 'Eles também achavam ossos. Marcaram o lugar com respeito, e anotaram onde havia mais.'], ['Dançamos aqui a última festa', 'Vestígios de lanternas, um pote de vidro e pegadas em círculo.'], ['A chuva volta quando a pressa acaba', 'É poesia, mas a conta fecha: solo parado segura mais água.']]), ...places],
  nexus: [...giant, ...lore([
    ['Deixamos ferramentas para vocês', 'Uma caixa selada com cuidado. Vocês, no caso, somos nós.'], ['Cada gota passa por muitas mãos', 'Um esquema de irrigação por gotejamento, desenhado com régua.'],
    ['Cavamos fundo e achamos outros', 'Outros, aqui, quer dizer ossos. Eles registraram a posição de cada um.'], ['Faltou luz e vimos as estrelas', 'Pela data, foi a noite do primeiro apagão. Parece que gostaram.'], ['A máquina não sabia dizer chega', 'Vem com uma lista do que desligar primeiro. A terra agradece.']]), ...places],
  helios: [...giant, ...lore([
    ['A sombra é a nossa moeda', 'Debaixo da pedra, à sombra, fibras e sementes perfeitamente secas.'], ['Siga o vento até a água', 'Mostra como plantar atrás de muros para o vento não levar a umidade.'],
    ['O sol guarda o que enterramos', 'Areia quente conserva bem. Eles anotaram onde viram ossos grandes.'], ['Canta quem chega ao poço', 'Há sulcos de corda na pedra e um copo de vidro esquecido.'], ['O sol não é inimigo da semente', 'É a pressa que é. Está escrito logo abaixo, em letra miúda.']]), ...places],
  boreas: [...giant, ...lore([
    ['Acenda o fogo para quem vem', 'Lenha, fibra e sementes, embrulhadas para durar um inverno. Durou centenas.'], ['Ninguém dorme sem cobertor aqui', 'O desenho mostra canteiros cobertos com palha. Funciona até hoje.'],
    ['O gelo também é memória', 'Marcaram no mapa cada coisa antiga que o gelo mostrou e escondeu de novo.'], ['Debaixo da neve há verão', 'Uma redoma de vidro com uma flor seca dentro. A cor ainda está lá.'], ['A primavera sabe o caminho', 'Só pede que ninguém pise antes da hora. Anotado.']]), ...places],
};
export const PLACE_NAME = { stone: 'Pedra escrita', vault: 'Sala selada', deep: 'Cidade afundada', moon: 'Superfície da lua' };
/** Só letras do alfabeto antigo, palavra por palavra. */
export const wordsOf = (t: string): string[] => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().split(/[^A-Z]+/).filter(Boolean);
