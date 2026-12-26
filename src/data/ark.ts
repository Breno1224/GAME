import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';

/** Nave-mãe: de onde saíram as cápsulas. Está vazia, no escuro, e se explora a pé, sala por sala. */
export type ArkRoom = 'n_eclusa' | 'n_corredor' | 'n_dormitorio' | 'n_enfermaria' | 'n_escola' | 'n_jardim' | 'n_livros' | 'n_maquinas' | 'n_ponte';
export const ARK = {
  /** Quantas pessoas a nave de abordagem leva e quantas adultas precisam ficar na vila. */
  seats: 3, stay: 2,
  /** Segundos de viagem na ida e tempo da cápsula na volta. */
  go: 50, back: 14,
  /** Segundos com gente na cúpula da estação até alguém notar a nave. */
  spot: 90,
  /** Placas por lado no quadro de força. */
  board: 4,
  /** Energia que o farol manda para a plataforma, em kW. */
  beam: 45,
};
export const ARK_NAME: Record<CampaignId, string> = { eden: 'Sabiá', nexus: 'Trégua', helios: 'Andorinha', boreas: 'Lamparina' };
export interface ArkRoomDef { name: string; icon: string; /** Células de energia para abrir a porta; `main` só abre com a força da nave. */ cost: number | 'main'; /** Lugar no desenho da nave: coluna e linha. */ map: [number, number, number, number]; /** Porta no corredor: posição em x, ou um dos lados. */ door?: number | 'l' | 'r'; dim: string }
export const ARK_ROOMS: Record<ArkRoom, ArkRoomDef> = {
  n_eclusa: { name: 'Eclusa', icon: 'door', cost: 0, map: [18, 62, 30, 34], door: 'l', dim: 'Trajes pendurados em fila. Faltam quase todos.' },
  n_corredor: { name: 'Corredor central', icon: 'walk', cost: 0, map: [52, 68, 172, 22], dim: 'Trilhos no chão, setas nas paredes e um silêncio de escola em janeiro.' },
  n_dormitorio: { name: 'Dormitório', icon: 'bed', cost: 0, map: [52, 32, 40, 32], door: -5, dim: 'Beliches arrumados. Quem saiu daqui não saiu correndo.' },
  n_enfermaria: { name: 'Enfermaria', icon: 'heart', cost: 1, map: [96, 32, 40, 32], door: -3, dim: 'Duas macas e um cheiro de limpeza que durou mais do que a limpeza.' },
  n_escola: { name: 'Escola', icon: 'book', cost: 1, map: [140, 32, 40, 32], door: -1, dim: 'Carteiras pequenas, presas no chão. O quadro ainda está escrito.' },
  n_jardim: { name: 'Jardim', icon: 'leaf', cost: 1, map: [52, 94, 54, 34], door: 1, dim: 'Ninguém rega há anos. O jardim não ficou sabendo.' },
  n_livros: { name: 'Sala de leitura', icon: 'sofa', cost: 'main', map: [110, 94, 42, 34], door: 3, dim: 'Poltronas viradas para a janela. Uma marcada com uma fita.' },
  n_maquinas: { name: 'Casa de máquinas', icon: 'gear', cost: 2, map: [156, 94, 68, 34], door: 5, dim: 'O motor é do tamanho de uma igreja e está limpo como um.' },
  n_ponte: { name: 'Ponte de comando', icon: 'planet', cost: 'main', map: [228, 58, 44, 42], door: 'r', dim: 'Uma janela, uma cadeira vazia e o planeta inteiro do outro lado.' },
};
export const ARK_IDS = Object.keys(ARK_ROOMS) as ArkRoom[];
export type ArkUse = 'light' | 'log' | 'cell' | 'loot' | 'book' | 'power' | 'helm' | 'hatch' | 'look';
export interface ArkThing { id: string; k: ArkUse; x: number; z: number; ry: number; label: string; gain?: Bag; /** Doses de cada vacina de doença já conhecida. */ vax?: number; /** O que a pessoa repara ao mexer aqui. */ say?: string }
const PI = Math.PI, sw = (x: number, z: number, ry = PI): ArkThing => ({ id: 'light', k: 'light', x, z, ry, label: 'Ligar a luz de emergência' });
/** O que há em cada sala. Os lugares batem com o desenho em `src/render/models/arkrooms.ts`. */
export const ARK_THINGS: Record<ArkRoom, ArkThing[]> = {
  n_eclusa: [sw(1.5, -1.95), { id: 'l_eclusa', k: 'log', x: 0.1, z: -1.95, ry: PI, label: 'Ler o aviso na parede' }, { id: 'c_eclusa', k: 'cell', x: -1.9, z: -1.7, ry: PI, label: 'Pegar a célula de energia' }, { id: 'g_trajes', k: 'loot', x: -2.55, z: -0.7, ry: -PI / 2, label: 'Guardar os trajes', gain: { polymer: 14, fiber: 20 }, say: 'Dois trajes velhos. O tecido ainda serve.' }, { id: 'hatch', k: 'hatch', x: -2.75, z: 1.2, ry: -PI / 2, label: 'Voltar para casa' }],
  n_corredor: [sw(-6.1, -1.35), { id: 'l_corredor', k: 'log', x: 0, z: -1.45, ry: PI, label: 'Ler o mural de recados' }],
  n_dormitorio: [sw(3.4, -1.9), { id: 'l_dormitorio', k: 'log', x: -0.35, z: -1.35, ry: PI, label: 'Abrir o caderno de Noé' }, { id: 'c_dormitorio', k: 'cell', x: -3.2, z: 0.75, ry: -PI / 2, label: 'Pegar a célula da luminária' }, { id: 'g_mantas', k: 'loot', x: 1.3, z: -1.05, ry: PI, label: 'Dobrar as mantas', gain: { fiber: 40, polymer: 6 }, say: 'Quarenta mantas dobradas do mesmo jeito. Alguém caprichou.' }],
  n_enfermaria: [sw(3.35, -1.75), { id: 'l_enfermaria', k: 'log', x: 2.05, z: -1.45, ry: PI, label: 'Ler a última ficha' }, { id: 'c_enfermaria', k: 'cell', x: -3.15, z: 0.6, ry: -PI / 2, label: 'Pegar a célula do aparelho' }, { id: 'g_remedios', k: 'loot', x: 0.45, z: -1.45, ry: PI, label: 'Levar os remédios', gain: { filter: 6, polymer: 6 }, vax: 2, say: 'Remédios, filtros e uma caixa de vacinas ainda gelada. Duas doses de cada, das que vocês já conhecem.' }],
  n_escola: [sw(3.75, -1.85), { id: 'l_escola', k: 'log', x: 0.1, z: -1.75, ry: PI, label: 'Ler o quadro' }, { id: 'c_escola', k: 'cell', x: -3.5, z: 0.75, ry: -PI / 2, label: 'Pegar a célula do projetor' }, { id: 'g_globo', k: 'loot', x: 2.45, z: -1.6, ry: PI, label: 'Desmontar o globo quebrado', gain: { electronics: 12, glass: 8 }, say: 'O globo ainda gira, um pouco torto. Os mares estão onde deviam.' }],
  n_jardim: [sw(3.95, -2.0), { id: 'l_jardim', k: 'log', x: 1.95, z: -1.95, ry: PI, label: 'Ler a prancheta' }, { id: 'c_jardim', k: 'cell', x: -3.95, z: 1.55, ry: -PI / 2, label: 'Pegar a célula da bomba' }, { id: 'g_sementes', k: 'loot', x: 0.2, z: -0.65, ry: PI, label: 'Colher sementes e frutas', gain: { seeds: 45, food: 40 }, say: 'As vagens abriram sozinhas. Tem semente até no teto.' }],
  n_livros: [{ id: 'worlds', k: 'book', x: 0.55, z: 0.25, ry: PI, label: 'Pegar o livro da mesa' }, { id: 'l_livros', k: 'log', x: -2.1, z: -1.5, ry: PI, label: 'Ler o livro de visitas' }],
  n_maquinas: [sw(3.75, -1.75), { id: 'power', k: 'power', x: 2.1, z: -1.55, ry: PI, label: 'Abrir o quadro de força' }, { id: 'l_maquinas', k: 'log', x: -3.7, z: 1.1, ry: -PI / 2, label: 'Ler o diário das máquinas' }, { id: 'g_pecas', k: 'loot', x: 3.65, z: 0.5, ry: PI / 2, label: 'Separar peças de reserva', gain: { alloy: 14, parts: 20, battery: 6 }, say: 'Tudo etiquetado, tudo em ordem alfabética, inclusive os panos.' }],
  n_ponte: [{ id: 'helm', k: 'helm', x: 0, z: -0.35, ry: PI, label: 'Decidir o destino da nave' }, { id: 'l_ponte', k: 'log', x: -3.0, z: -1.15, ry: PI, label: 'Ouvir a última gravação' }, { id: 'view', k: 'look', x: 2.9, z: -1.15, ry: PI, label: 'Olhar pela janela', say: 'Dá para ver a vila daqui. É um pontinho. É o pontinho mais bonito que existe.' }],
};
export interface ArkLog { id: string; title: string; by: string; text: string | Record<CampaignId, string> }
export const ARK_LOGS: ArkLog[] = [
  { id: 'l_eclusa', title: 'Aviso na eclusa', by: 'Letra de forma, caneta grossa', text: 'QUEM SAIR POR ÚLTIMO, APAGUE A LUZ. Embaixo, em outra letra: “Apaguei. Mas deixei uma célula carregada ao lado dos trajes, caso alguém volte com saudade.”' },
  { id: 'l_corredor', title: 'Mural de recados', by: 'Várias mãos', text: 'Troca-se um turno de limpeza por qualquer coisa que não seja limpeza. Procura-se meia azul, valor sentimental. Coral às quintas, faltam graves. Votação de amanhã: passar direto ou parar aqui. Tragam cadeira.' },
  { id: 'l_dormitorio', title: 'Caderno de Noé', by: 'Noé, 9 anos', text: 'Hoje contei as camas vazias: onze. Ontem eram sete. A minha irmã foi na cápsula de terça e disse que lá embaixo venta. Eu nunca vi vento. Perguntei se dói. Ela disse que faz cócegas.' },
  { id: 'l_enfermaria', title: 'Última ficha', by: 'Turno da noite', text: 'Ninguém está doente de nada que tenha nome. Dormem mal, comem pouco e melhoram sempre que a janela dá para o planeta. Receita: descer. Efeitos colaterais: joelho ralado, sol na cara, possível felicidade.' },
  { id: 'l_escola', title: 'Escrito no quadro', by: 'Turma de segunda à tarde', text: 'O que vou levar na cápsula: um cobertor, uma pedra que já é minha, o meu nome escrito dentro do sapato, a receita do pão, coragem (a professora disse que cabe). Vinte e duas respostas. Ninguém escreveu “a nave”.' },
  { id: 'l_jardim', title: 'Prancheta do jardim', by: 'Quem cuidava das plantas', text: 'As mudas não estão esperando um mundo melhor. Estão esperando este, com um pouco mais de paciência. Deixei a água no automático e a porta encostada. Se alguém encontrar isto verde, me deve um café.' },
  { id: 'l_livros', title: 'Livro de visitas', by: 'Sala de leitura', text: 'Página 1: “Não tirem os livros da ordem.” Página 2: “Que ordem?” Página 88: “Levem os livros. Um em cada cápsula, assim ninguém chega lá embaixo sem ter com quem conversar.” Página 89: “Deixei um. Vocês vão saber qual.”' },
  { id: 'l_maquinas', title: 'Diário das máquinas', by: 'Chefia de manutenção', text: 'O motor principal está perfeito. As ordens eram passar direto por mundos quebrados e procurar um inteiro. Votamos três vezes. Na terceira, ninguém levantou a mão para seguir viagem, nem eu, que passei a vida cuidando do motor.' },
  { id: 'l_ponte', title: 'Última gravação da ponte', by: 'Comando da nave', text: {
    eden: 'Paramos sobre um mundo sem chuva. A ordem dizia: não pousar. As cápsulas desceram de duas em duas, durante um ano. A última leva duas pessoas que ainda dormem. Vão acordar com o chão quente e uma floresta morta em volta. Se estiverem ouvindo isto, então plantaram alguma coisa. Obrigado por terem parado.',
    nexus: 'Lá embaixo, dois exércitos deixaram as armas ligadas e foram embora. A ordem dizia: não pousar. Mandamos as cápsulas para longe das manchas verdes, de duas em duas. A última leva duas pessoas que ainda dormem. Se estiverem ouvindo isto, então alguém desligou o que precisava ser desligado. Obrigado por terem parado.',
    helios: 'Trinta e um graus negativos e quase nenhum ar. A ordem dizia, em maiúsculas: não pousar. Votamos mesmo assim. As cápsulas desceram de duas em duas, a última com duas pessoas que ainda dormem. Se estiverem ouvindo isto, então dá para respirar aí embaixo, ou quase. Obrigado por terem parado.',
    boreas: 'O mar inteiro é uma pedra branca, com uma luz piscando na beira. A ordem dizia: não pousar. Só que uma luz acesa é um convite. As cápsulas desceram de duas em duas, a última com duas pessoas que ainda dormem. Se estiverem ouvindo isto, então a luz continua acesa. Obrigado por terem parado.',
  } },
];
export const ARK_LOG = Object.fromEntries(ARK_LOGS.map((l) => [l.id, l])) as Record<string, ArkLog>;
export type ArkEnd = 'farol' | 'oficina' | 'viagem';
export const ARK_ENDS: { id: ArkEnd; name: string; icon: string; c: string; text: string; gain: string; after: string }[] = [
  { id: 'farol', name: 'Acender o farol', icon: 'bulb', c: '#ffd27a', text: 'A nave fica onde está, com todas as luzes acesas. Quem passar por aqui vai saber que este mundo tem gente.', gain: `${ARK.beam} kW para a plataforma de lançamento, sempre`, after: 'Todas as janelas se acenderam de uma vez. Da vila, parece uma estrela que resolveu morar perto.' },
  { id: 'oficina', name: 'Levar para casa', icon: 'wrench', c: '#8fd0ff', text: 'Desmontar com cuidado e descer tudo em cápsulas: chapas, vidros, parafusos. A nave vira telhado, ponte e panela.', gain: 'Uma montanha de material e obras 8% mais rápidas', after: 'A última chapa desceu ao pôr do sol. Agora a nave está em toda parte, segurando as casas.' },
  { id: 'viagem', name: 'Deixar seguir viagem', icon: 'rocket', c: '#b7a6ff', text: 'Encher o jardim de sementes, gravar um recado e ligar o motor que nunca foi ligado. Alguém, em algum mundo, vai precisar.', gain: 'Pesquisa 8% mais rápida e descanso que rende 6% mais, com notícias da viagem', after: 'O motor funcionou na primeira tentativa. Ela ficou três minutos cruzando o céu, sem pressa de sumir.' },
];
export const ARK_END = Object.fromEntries(ARK_ENDS.map((e) => [e.id, e])) as Record<ArkEnd, (typeof ARK_ENDS)[number]>;
export const ARK_PARTS: Bag = { alloy: 70, plates: 80, glass: 40, electronics: 40, parts: 60, polymer: 40 };
/** Notícias que a nave manda depois de seguir viagem, uma a cada poucos dias. */
export const ARK_NEWS = ['A nave passou pelo último satélite e mandou um “até logo” em código.', 'Recado da nave: o jardim floresceu na curva. Ninguém viu, mas ficou gravado.', 'Recado da nave: um mundo pequeno à frente, com nuvens. As sementes estão prontas.', 'Recado da nave: pousaram as três primeiras mudas. O recado de vocês tocou ao amanhecer de lá.'];
/** Por onde a nave passa, bem acima dos satélites. */
export const ARK_ORB = { inc: 0.62, node: 1.1, ph: 2.2, alt: 112 };
