import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';

/** Cometa: a primeira visita, de quantos em quantos dias volta, quanto dura e que parte da passagem dá para alcançar com um foguete. */
export const COMET = {
  first: 4, every: 6, secs: 560,
  /** Metade da largura da janela, em fração da passagem: 0,5 é o ponto mais próximo. */
  window: 0.2,
  near: 330, far: 980, name: 'Cometa sem nome',
  /** Segundos entre soltar a sonda e ela voltar com a cápsula. */
  trip: 22,
  /** Carga mínima e máxima da sonda, conforme a pontaria. */
  dust: [3, 9], ice: [14, 36], crystal: [0, 3],
};
/** Observação: quanto cada figura antiga acelera a pesquisa. */
export const CHART = { research: 0.03, reward: { crystal: 2, electronics: 3 } as Bag, last: { crystal: 6, solarcell: 4, stardust: 2 } as Bag };
export const STARS = { count: 250, sep: 0.075, names: 40, own: 12, ownStars: 12, nameMax: 22 };

/** Desenho de uma constelação antiga: pontos no quadrado de -1 a 1 (y para cima) e os traços entre eles. */
export interface FigureDef { id: string; name: string; pts: [number, number][]; lines: [number, number][]; text: string }
const f = (id: string, name: string, pts: [number, number][], lines: [number, number][], text: string): FigureDef => ({ id, name, pts, lines, text });

/** As cinco figuras que a civilização de cada planeta via no céu. */
export const FIGURES: Record<CampaignId, FigureDef[]> = {
  eden: [
    f('e_seed', 'A Semente', [[0, -0.9], [0, -0.1], [-0.6, 0.5], [0.6, 0.6], [0.1, 0.95]], [[0, 1], [1, 2], [1, 3], [3, 4], [2, 4]], 'Aparecia na época de plantar. Quando a Hélice trocou o calendário das sementes pelo das metas, as crianças continuaram olhando para cima.'),
    f('e_light', 'O Farol', [[-0.5, -0.9], [0.5, -0.9], [-0.28, 0.35], [0.28, 0.35], [0, 0.95], [0.95, 0.6]], [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [3, 5]], 'A ponta da luz indica o antigo litoral. Muito barco voltou para casa sem bússola, só com esta.'),
    f('e_boat', 'O Barco de Bento', [[-0.95, -0.25], [0.9, -0.25], [0.55, -0.8], [-0.6, -0.8], [0, -0.25], [0, 0.9], [0.7, 0.05]], [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 4]], 'Em cartas antigas chama-se só "O Barco". Alguém acrescentou "de Bento" a lápis, com letra de quem esperava.'),
    f('e_goat', 'A Cabra', [[-0.85, 0.35], [-0.5, 0.75], [-0.35, 0.3], [0.6, 0.25], [0.85, 0.65], [-0.3, -0.8], [0.6, -0.8]], [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [2, 5], [3, 6]], 'Diz a lenda que mandava nas outras constelações. Olhando bem, é a única que está de queixo erguido.'),
    f('e_scale', 'A Balança', [[0, 0.95], [-0.8, 0.45], [0.8, 0.6], [-0.8, -0.35], [0.8, -0.15], [0, -0.9]], [[0, 1], [0, 2], [1, 3], [2, 4], [0, 5]], 'Um prato mais baixo que o outro. Os antigos diziam que ela se nivela quando o mundo está em paz com ele mesmo.'),
  ],
  nexus: [
    f('n_table', 'A Mesa Comprida', [[-0.95, 0.2], [-0.3, 0.3], [0.35, 0.22], [0.95, 0.3], [-0.85, -0.75], [0.9, -0.7]], [[0, 1], [1, 2], [2, 3], [0, 4], [3, 5]], 'Os dois lados da guerra davam a ela o mesmo nome. É um dos sete acordos que nunca foram quebrados.'),
    f('n_cards', 'As Quatro Cartas', [[-0.9, 0.5], [-0.4, 0.8], [0.15, 0.85], [0.7, 0.65], [0, -0.85]], [[0, 4], [1, 4], [2, 4], [3, 4], [0, 1], [1, 2], [2, 3]], 'Kael e Dione combinavam os encontros por ela: quando a última carta tocava o horizonte, era hora do jogo.'),
    f('n_bridge', 'A Ponte Quebrada', [[-0.95, -0.35], [-0.6, 0.35], [-0.12, 0.6], [0.35, 0.55], [0.7, 0.25], [0.95, -0.4]], [[0, 1], [1, 2], [3, 4], [4, 5], [0, 5]], 'Falta um traço no meio. Todo mapa do céu, dos dois exércitos, deixa o buraco no mesmo lugar.'),
    f('n_spoon', 'A Colher de Dália', [[-0.75, -0.85], [-0.1, -0.1], [0.3, 0.3], [0.85, 0.35], [0.8, 0.85], [0.25, 0.85]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2]], 'Batizada pelos ouvintes de um programa de receitas. O pedido chegou por carta, assinado por quarenta e uma pessoas de um porão.'),
    f('n_dove', 'O Pássaro Sem Lado', [[-0.95, 0.55], [-0.35, 0.2], [0, 0.5], [0.4, 0.15], [0.95, 0.6], [0.05, -0.75]], [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [3, 5]], 'Visto do norte, voa para o sul. Visto do sul, voa para o norte. Nenhum general conseguiu pôr em bandeira.'),
  ],
  helios: [
    f('h_dog', 'Quarenta', [[-0.95, 0.15], [-0.6, 0.6], [-0.35, 0.2], [0.55, 0.2], [0.95, 0.7], [-0.3, -0.7], [0.5, -0.7]], [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [2, 5], [3, 6]], 'Um cachorro sem dono que ganhou um menino e, depois, um pedaço de céu. O rabo é a estrela mais brilhante.'),
    f('h_shield', 'O Escudo', [[-0.7, 0.8], [0.7, 0.8], [0.75, 0], [0, -0.95], [-0.75, 0]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], 'Foi a primeira constelação a sumir quando o ar ficou fino demais. Voltou a aparecer antes de vocês chegarem. Ninguém sabe como.'),
    f('h_glass', 'A Ampulheta', [[-0.6, 0.9], [0.6, 0.9], [0, 0], [-0.6, -0.9], [0.6, -0.9]], [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4]], 'A estrela do meio pisca de oitenta e um em oitenta e um segundos. Os astrônomos mediram três vezes, porque não acreditaram.'),
    f('h_can', 'O Regador', [[-0.55, -0.7], [0.4, -0.7], [0.4, 0.25], [-0.55, 0.25], [0.95, 0.75], [-0.95, 0.5]], [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [3, 5], [5, 0]], 'Fica sempre acima da Estufa Selada. Ou a Estufa foi construída debaixo dele. As duas coisas são bonitas.'),
    f('h_kite', 'A Pipa', [[0, 0.95], [0.6, 0.3], [0, -0.3], [-0.6, 0.3], [0.25, -0.65], [-0.1, -0.95]], [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5]], 'Quando o vento ainda existia, as crianças soltavam pipa até a de baixo parecer amarrada na de cima.'),
  ],
  boreas: [
    f('b_crown', 'A Coroa', [[-0.95, -0.4], [-0.75, 0.6], [-0.35, -0.05], [0, 0.85], [0.35, -0.05], [0.75, 0.6], [0.95, -0.4]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]], 'Doze estrelas, dizem as cartas. Contamos sete. As outras cinco eram os espelhos, e viraram de costas.'),
    f('b_train', 'O Trem das Seis', [[-0.95, -0.3], [-0.95, 0.35], [-0.3, 0.35], [0.35, 0.35], [0.95, 0.1], [0.95, -0.3]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], 'Cruza o céu inteiro em uma noite e chega sempre na mesma hora. O trem de verdade se orgulhava da semelhança.'),
    f('b_bear', 'O Bicho de Guarda', [[-0.55, 0.9], [0.5, 0.95], [0, 0.45], [-0.6, -0.2], [0.6, -0.2], [0, -0.9]], [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5]], 'Fica virado para a porta do inverno. As crianças de Dormitório escolheram os próprios bichos por causa dele.'),
    f('b_blanket', 'O Cobertor', [[-0.85, 0.7], [0.8, 0.85], [0.9, -0.55], [0.1, -0.85], [-0.8, -0.6]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], 'Quando ele cobre o horizonte, a noite vai ser longa. O conselho antigo é simples: ponha água para ferver.'),
    f('b_candle', 'A Vela', [[-0.3, -0.9], [0.3, -0.9], [0.3, 0.2], [-0.3, 0.2], [0, 0.55], [0.12, 0.95]], [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [2, 4], [4, 5]], 'A única que Noor riscou no calendário do farol. Uma por noite, durante nove mil e três noites.'),
  ],
};
/** Nomes que o jogo sugere para uma estrela nova. */
export const STAR_NAMES = ['Lamparina', 'Beira-Mar', 'Primeira', 'Teimosa', 'Vaga-Lume', 'Dona Clara', 'Grão', 'Companheira', 'Anzol', 'Sossego', 'Pitanga', 'Meia-Noite', 'Alfinete', 'Boa Sorte', 'Saudade', 'Nortinho', 'Faísca', 'Caramelo', 'Vigia', 'Sereno', 'Andorinha', 'Cristal', 'Horizonte', 'Mirante'];
export const MOON_NAMES: Record<CampaignId, string[]> = { eden: ['Alva', 'Mãe-da-Lua', 'Jangada'], nexus: ['Trégua', 'Prata', 'Lanterna'], helios: ['Sombra', 'Escudeira', 'Areia'], boreas: ['Travesseiro', 'Branca', 'Guardiã'] };
export const COMET_NAMES = ['Rabo-de-Fogo', 'Visita', 'Correio', 'Pressa', 'Véu', 'Andarilho'];
