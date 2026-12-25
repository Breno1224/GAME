import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';

/** Salas seladas: quatro por planeta, duas portas em cada. Cada porta é um enigma; atrás dela, um pedaço de quem viveu ali. */
export type PuzzleKind = 'power' | 'code' | 'light' | 'echo';
export interface DoorDef { kind: PuzzleKind; size: number }
export interface VaultDef { id: string; doors: [DoorDef, DoorDef]; /** Distância da base. */ dist: [number, number]; gain: [Bag, Bag]; relic: string }
export const VAULT_R = 4.2;
export const VAULTS: VaultDef[] = [
  { id: 'v1', doors: [{ kind: 'power', size: 4 }, { kind: 'echo', size: 5 }], dist: [38, 62], gain: [{ parts: 4, plates: 6 }, { electronics: 6, crystal: 1 }], relic: 'v_disc' },
  { id: 'v2', doors: [{ kind: 'code', size: 3 }, { kind: 'light', size: 5 }], dist: [58, 92], gain: [{ glass: 8, pipes: 6 }, { crystal: 3, battery: 4 }], relic: 'v_die' },
  { id: 'v3', doors: [{ kind: 'light', size: 6 }, { kind: 'power', size: 5 }], dist: [84, 128], gain: [{ alloy: 4, polymer: 4 }, { solarcell: 5, magnet: 3 }], relic: 'v_prism' },
  { id: 'v4', doors: [{ kind: 'echo', size: 7 }, { kind: 'code', size: 4 }], dist: [115, 175], gain: [{ crystal: 4, filter: 4 }, { alloy: 10, crystal: 5 }], relic: 'v_flute' },
];
export const VAULT = Object.fromEntries(VAULTS.map((v) => [v.id, v])) as Record<string, VaultDef>;
export const PUZZLE_TEXT: Record<PuzzleKind, { name: string; icon: string; how: string }> = {
  power: { name: 'Porta de energia', icon: 'bolt', how: 'Toque nas placas para girar. Leve a corrente da fonte até todas as luzes.' },
  code: { name: 'Fechadura de símbolos', icon: 'lock', how: 'Escolha os símbolos e teste. Ponto cheio: símbolo certo no lugar certo. Ponto vazio: existe, mas em outro lugar. Nenhum símbolo se repete.' },
  light: { name: 'Sala dos espelhos', icon: 'sun', how: 'Toque nos espelhos para virar. O raio precisa acender todos os cristais.' },
  echo: { name: 'Pedras que cantam', icon: 'music', how: 'Ouça a melodia e repita na mesma ordem. Cada acerto acrescenta uma nota.' },
};
/** Símbolos da fechadura: a escrita que todos os planetas usavam nas portas. */
export const SYMBOLS = ['sun', 'drop', 'leafy', 'bolt', 'moon', 'heart'] as const;

export interface VaultTale { name: string; who: string; seal: string; rooms: [string, string] }
export const VAULT_TALES: Record<CampaignId, [VaultTale, VaultTale, VaultTale, VaultTale]> = {
  eden: [
    { name: 'Casa do Relojoeiro', who: 'Amaro, relojoeiro', seal: 'A porta tem um mostrador sem ponteiros.', rooms: [
      'Trinta relógios na parede, todos parados na mesma hora: a hora do jantar. "Nesta casa", diz a placa, "ninguém come sozinho."',
      'Na oficina dos fundos, Amaro consertava de graça relógios de criança. Há uma caixa com quarenta deles, prontos, com nome e um doce velho amarrado em cada um.'] },
    { name: 'Escola dos Ventos', who: 'Professora Inês', seal: 'Marcas de altura sobem pelo batente, com nomes e datas.', rooms: [
      'O quadro ainda tem a lição do dia: "Se cada um de nós plantar uma árvore por ano, quantas teremos quando vocês forem avós?" A conta está certa. A resposta foi sublinhada com força.',
      'No armário, as redações sobre o futuro. Quase todas têm carros voadores. Uma tem só um rio, desenhado com muito azul. Nota dez, com um coração.'] },
    { name: 'Cofre das Abelhas', who: 'Irmãs Tavares, apicultoras', seal: 'A cera em volta da porta ainda tem cheiro de laranjeira.', rooms: [
      'Prateleiras de potes vazios, lavados e secos. A última colheita foi dada, não vendida: há uma lista de duzentos nomes e nenhum preço.',
      'No fundo, uma colmeia de vidro embrulhada em veludo. "As abelhas foram para o norte. Vamos atrás. Se voltarem antes de nós, sirvam água com açúcar."'] },
    { name: 'Sala do Conselho Menor', who: 'Onze conselheiros e uma faxineira', seal: 'Onze maçanetas. Só a décima segunda abre.', rooms: [
      'As atas mostram a votação que ligou as máquinas: onze a zero. Presa com fita, uma folha à parte: "Eu não voto, só limpo. Mas, se perguntassem, eu diria não. Assinado, Lourdes."',
      'Lourdes voltou depois que todos foram embora e guardou aqui sementes, mapas e um pedido de desculpas em nome dos onze. O dela é o único retrato na parede. Alguém o pendurou torto. Agora está reto.'] },
  ],
  nexus: [
    { name: 'Lavanderia Dois Lados', who: 'Madame Orla', seal: 'Duas portas idênticas dão na mesma sala.', rooms: [
      'Uniformes das duas cores secando no mesmo varal. A dona trocava os botões de propósito. "Que se confundam", bordou ela num pano de prato.',
      'No balcão, os achados dos bolsos: cartas de amor, dentes de leite, um anel. Todos com etiqueta e a mesma instrução: "devolver sem perguntar de que lado".'] },
    { name: 'Teatro do Porão', who: 'Companhia do Apagão', seal: 'Um cartaz desbotado: "Hoje, se der".', rooms: [
      'A plateia tem noventa lugares e nenhum numerado. O roteiro pede que o público traga a própria vela. Na última página há marcas de cera de umas cem pessoas.',
      'A peça era sempre a mesma: dois generais trocam de casa por engano e ninguém percebe a diferença. Ficou nove anos em cartaz. Os dois generais assistiram, em noites diferentes.'] },
    { name: 'Hospital da Fronteira', who: 'Doutor Lev e enfermeira Anaí', seal: 'Na porta, uma linha vermelha pintada e depois raspada.', rooms: [
      'Os leitos ficam alternados: um de cada lado. "Assim conversam", explica o caderno. "Quem conversa sara mais depressa. Não é ciência. Ainda."',
      'A última página tem uma conta: 1.912 altas, metade de cada exército. Embaixo: "Total de inimigos atendidos: zero".'] },
    { name: 'Arquivo dos Nomes', who: 'Tomás, carteiro', seal: 'Uma fenda para cartas, gasta pelo uso.', rooms: [
      'Milhares de cartas que a guerra não deixou chegar, em ordem de saudade: primeiro as de mãe.',
      'Tomás as leu em voz alta, uma por noite, para que alguém as escutasse. A última gaveta está vazia, com um recado: "Acabaram. Se vier gente nova, escrevam. Sinto falta."'] },
  ],
  helios: [
    { name: 'Oficina de Sombrinhas', who: 'Seu Otelo', seal: 'O teto é um guarda-sol de pedra.', rooms: [
      'Quando o sol ficou forte demais, Otelo parou de fazer guarda-chuvas e começou a fazer sombra. Entregou onze mil sombrinhas. A maior cobria uma escola.',
      'A última encomenda não foi buscada: uma sombrinha minúscula, com o recado "para o cachorro do menino que grava coisas".'] },
    { name: 'Casa do Eco', who: 'Coral do Meio-Dia', seal: 'A porta responde quando alguém fala.', rooms: [
      'O coral ensaiava aqui embaixo, onde o som dava sete voltas. Vinte e seis cadeiras em círculo e, no centro, um banquinho para quem chegasse atrasado.',
      'O último ensaio está gravado nas paredes: cantaram tão perto da pedra que o pó desenhou as ondas. A ÍRIS consegue tocar o desenho. Tocou. Ninguém falou nada por um bom tempo.'] },
    { name: 'Depósito de Água Emprestada', who: 'Cooperativa Gota', seal: 'Uma régua marca o nível de todos os anos.', rooms: [
      'Cada família deixava aqui o que não bebia. No caderno, ninguém anotava quanto deixou, só quanto pegou, com vergonha e sempre a menos do que foi.',
      'No fundo, o tanque de reserva, lacrado: "Para quem vier quando não houver mais ninguém. Bebam sem culpa. Foi para isso."'] },
    { name: 'Observatório da Avó', who: 'Celeste, astrônoma', seal: 'Um olho mágico aponta para cima, não para fora.', rooms: [
      'Celeste calculou a data da queda com um ano de antecedência. Não acreditaram. Ela então comprou lápis de cor e passou o ano ensinando crianças a gostar do céu, para que não tivessem medo dele.',
      'O último desenho dela mostra o planeta sem escudo e, em volta, pessoas de mãos dadas no lugar dele. Embaixo: "plano B".'] },
  ],
  boreas: [
    { name: 'Padaria do Primeiro Trem', who: 'Família Bragi', seal: 'O forno frio ainda tem uma marca de mão na tampa.', rooms: [
      'O pão saía às cinco para embarcar às seis. Na noite em que os espelhos viraram, assaram tudo o que havia na farinha e distribuíram de porta em porta, ainda no escuro.',
      'A massa-mãe foi guardada em um pote dentro de outro pote dentro de um cobertor. A etiqueta diz: "Alimentar uma vez por semana. Conversar também." Está viva.'] },
    { name: 'Clube dos Verões Curtos', who: 'Sigrid, presidente', seal: 'Roupas de banho penduradas ao lado de casacos de pele.', rooms: [
      'Boreas tinha nove dias de verão por ano, e o Clube existia para não desperdiçar nenhum. A programação do último: "Dia 1: chegar ao mar. Dias 2 a 9: não sair".',
      'Sigrid deixou as boias cheias. Todas. "Quando descongelar, ninguém vai ter paciência para soprar."'] },
    { name: 'Correio do Gelo', who: 'Einar e onze cachorros', seal: 'Doze tigelas em fila. Onze têm nome.', rooms: [
      'Einar entregava cartas de trenó. Um mapa mostra a rota e, em cada parada, o nome do cachorro que preferia aquela casa.',
      'A décima segunda tigela era dele. Na parede: "Não troquei de emprego porque eles nunca aceitariam outro carteiro". No canil, onze camas arrumadas e nenhuma pressa. Foram todos juntos para Dormitório.'] },
    { name: 'Câmara do Último Verão', who: 'Os Doze da Coroa', seal: 'Doze fechaduras, uma só chave: a paciência.', rooms: [
      'Aqui os doze guardiões votaram se deviam apagar o próprio sol para esfriar o reator. As cédulas estão em um pote: doze vezes sim, com doze letras tremidas.',
      'Na sala de dentro, cada um deixou uma coisa quente para quem acordasse: um cobertor, uma receita, uma piada. A piada é muito ruim. Ela sozinha já esquentaria o planeta.'] },
  ],
};
/** O que a rede de salas conta, quando as quatro foram abertas. */
export const VAULT_END: Record<CampaignId, string> = {
  eden: 'Quatro salas, quatro pessoas que disseram não em voz baixa. Juntas, elas guardaram o que os onze esqueceram: que um planeta é feito de quem cuida dele.',
  nexus: 'Lavadeira, atores, enfermeira, carteiro. Os generais têm estátuas. Estes têm portas que ainda abrem.',
  helios: 'Sombra, música, água e coragem. Quando o céu caiu, foi isto que ficou de pé.',
  boreas: 'Pão, verão, cartas e uma piada. Eles não tinham certeza de que alguém acordaria. Arrumaram a casa mesmo assim.',
};
