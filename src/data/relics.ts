import type { CampaignId } from './campaigns/types';
import type { MultKey } from './techs';

export type SetId = 'ruins' | 'isles' | 'fire' | 'sea' | 'kids' | 'orbit' | 'ours' | 'myth' | 'heaven' | 'deep' | 'vault' | 'worlds' | 'bones' | 'road' | 'kin' | 'words' | 'town';
/** Desenho da peça no museu. */
export type RelicArt = 'sash' | 'paddle' | 'skate' | 'bolt' | 'gas' | 'drop' | 'gnomon' | 'sneaker' | 'log' | 'boots' | 'jar' | 'lamp' | 'paper' | 'disc' | 'eye' | 'model' | 'medal' | 'cup' | 'radio' | 'cards' | 'key' | 'plant' | 'bubble' | 'ticket' | 'drawing' | 'tape' | 'lever' | 'coil' | 'toy' | 'pot' | 'net' | 'book' | 'wheel' | 'bench' | 'stone' | 'glass' | 'bottle' | 'compass' | 'shell' | 'marble' | 'button' | 'feather' | 'glove' | 'camera' | 'flask' | 'plate' | 'cloth' | 'wheat' | 'shoe' | 'flower' | 'pin' | 'helmet'
  | 'moonrock' | 'comet' | 'chart' | 'bell' | 'clock' | 'die' | 'prism' | 'flute' | 'lens' | 'scarf' | 'dodo' | 'trike' | 'mammoth' | 'glypto' | 'crest' | 'trilo' | 'slate' | 'ring' | 'needle' | 'gavel' | 'candle' | 'stake' | 'plaque';
export interface SetDef { id: SetId; name: string; icon: string; color: string; from: string; bonus: { k: MultKey; v: number; text: string } }

/** Coleções. Completar uma, com o museu aberto, dá o bônus para sempre. */
export const SETS: SetDef[] = [
  { id: 'ruins', name: 'Quem viveu aqui', icon: 'log', color: '#ffb648', from: 'Explore os locais do mapa', bonus: { k: 'research', v: 1.2, text: 'Pesquisas 20% mais rápidas' } },
  { id: 'isles', name: 'Mar aberto', icon: 'boat', color: '#59c8ff', from: 'Mande barcos às ilhas', bonus: { k: 'boat', v: 1.25, text: 'Barcos 25% mais rápidos' } },
  { id: 'fire', name: 'Coração da montanha', icon: 'volcano', color: '#ff7b54', from: 'Espere um vulcão se acalmar', bonus: { k: 'gather', v: 1.15, text: 'Coleta 15% mais rápida' } },
  { id: 'sea', name: 'Trazido pela maré', icon: 'drop', color: '#5fd0c0', from: 'Ponha barcos para limpar a água', bonus: { k: 'crop', v: 1.15, text: 'Colheitas 15% maiores' } },
  { id: 'kids', name: 'Bolsos de criança', icon: 'heart', color: '#ff9cc2', from: 'As crianças acham enquanto brincam', bonus: { k: 'rest', v: 1.2, text: 'Descanso 20% mais rápido' } },
  { id: 'orbit', name: 'O que ficou lá em cima', icon: 'rocket', color: '#b79bff', from: 'Recolha lixo espacial com o rebocador', bonus: { k: 'rocket', v: 0.75, text: 'Foguetes 25% mais baratos' } },
  { id: 'ours', name: 'Nossa história', icon: 'flag', color: '#7cc95a', from: 'Momentos marcantes da colônia', bonus: { k: 'build', v: 1.15, text: 'Obras 15% mais rápidas' } },
  { id: 'myth', name: 'Lendas e vozes', icon: 'legend', color: '#8dffd6', from: 'Encontre os animais lendários e ouça o rádio à noite', bonus: { k: 'regen', v: 1.2, text: 'A natureza se regenera 20% mais rápido' } },
  { id: 'heaven', name: 'Lua, cometa e estrelas', icon: 'moon', color: '#cfe0ff', from: 'Vá à lua, alcance o cometa e complete a carta do céu', bonus: { k: 'research', v: 1.15, text: 'Pesquisas mais 15% rápidas' } },
  { id: 'deep', name: 'A cidade do fundo', icon: 'sub', color: '#4fc3d9', from: 'Mergulhe com o submarino', bonus: { k: 'carry', v: 1.2, text: 'Cada pessoa carrega 20% mais' } },
  { id: 'vault', name: 'Salas seladas', icon: 'lock', color: '#d9b36a', from: 'Resolva os enigmas das portas antigas', bonus: { k: 'speed', v: 1.12, text: 'Máquinas 12% mais rápidas' } },
  { id: 'bones', name: 'Antes de todo mundo', icon: 'bone', color: '#e6d3ac', from: 'Complete esqueletos de fósseis', bonus: { k: 'crop', v: 1.12, text: 'Colheitas mais 12% maiores' } },
  { id: 'road', name: 'Fim da estrada', icon: 'jeep', color: '#ffab5e', from: 'Explore o mundo com o jipe e pise nos polos', bonus: { k: 'gather', v: 1.12, text: 'Coleta mais 12% rápida' } },
  { id: 'town', name: 'Dias de vila grande', icon: 'cityhall', color: '#ffd27a', from: 'Vote, reme, patine, voe na tempestade e abra o que está fechado', bonus: { k: 'gather', v: 1.12, text: 'Coleta mais 12% rápida' } },
  { id: 'kin', name: 'Gente da vila', icon: 'heart', color: '#ffb3c8', from: 'Festeje, ensine, vote e vista-se', bonus: { k: 'rest', v: 1.12, text: 'Descanso mais 12% rápido' } },
  { id: 'words', name: 'Palavras antigas', icon: 'glyph', color: '#e8c98a', from: 'Decifre as inscrições espalhadas pelo planeta', bonus: { k: 'carry', v: 1.15, text: 'Cada pessoa carrega 15% mais' } },
  { id: 'worlds', name: 'Cartas de longe', icon: 'dish', color: '#ff9d8a', from: 'Vire aliada das outras colônias', bonus: { k: 'build', v: 1.1, text: 'Obras mais 10% rápidas' } },
];
export const SET = Object.fromEntries(SETS.map((s) => [s.id, s])) as Record<SetId, SetDef>;

export interface RelicDef {
  id: string; set: SetId; name: string; art: RelicArt; c: string;
  /** A história da peça, como está na plaquinha do museu. */
  text: string;
  /** Local que guarda a peça, ou número da ilha. */
  poi?: string; isle?: number;
  only?: CampaignId; not?: CampaignId;
  /** Como conseguir, para as que não vêm de um local do mapa. */
  how?: string;
}
const ruin = (only: CampaignId, poi: string, name: string, art: RelicArt, c: string, text: string): RelicDef => ({ id: 'r_' + poi, set: 'ruins', only, poi, name, art, c, text });
const isle = (i: number, name: string, art: RelicArt, c: string, text: string): RelicDef => ({ id: 'i_' + i, set: 'isles', isle: i, name, art, c, text });

export const RELICS: RelicDef[] = [
  // Éden
  ruin('eden', 'pod', 'Dois pares de botas', 'boots', '#a9784a', 'Um par grande, um par muito pequeno, alinhados com cuidado. Quem tirou estas botas esperava calçá-las de novo.'),
  ruin('eden', 'mine', 'Quadro de metas da Hélice 3', 'paper', '#c9a06a', 'A meta do mês foi riscada quatro vezes, sempre para cima. No canto, em letra miúda, alguém escreveu: "para quê?"'),
  ruin('eden', 'villa', 'Redação de Lia, 8 anos', 'book', '#7fd0ff', '"Quando eu crescer eu vou ser jardineira do mar." A professora corrigiu uma vírgula e deu nota máxima.'),
  ruin('eden', 'cirrus', 'Sensor arrancado', 'disc', '#8fa3ad', 'Marca doze graus a mais que os aparelhos novos da Hélice. Era o único que estava certo.'),
  ruin('eden', 'satellite', 'Olho do Olho-de-Hélice', 'eye', '#59c8ff', 'A lente ainda procura quem chega perto. Passou cem anos vigiando a areia. Agora vigia as visitas.'),
  ruin('eden', 'gaia', 'Maquete do planeta', 'model', '#5fe08a', 'Engrenagens de campo, atmosfera e água em volta de uma luz. A placa ao lado diz: "Sempre pelo escudo."'),
  ruin('eden', 'bastiao', 'Medalha do Tenente Sabo', 'medal', '#ffb648', 'Encontrada no lixo do quartel, onde ele mesmo a deixou no dia em que mandou abrir o portão aos pescadores.'),
  ruin('eden', 'arca', 'Copo sobre o bilhete', 'cup', '#dff4ff', 'Segurava um bilhete numa mesa posta para duas pessoas. A mesa ficou lá. Hoje são vocês que sentam nela.'),
  ruin('eden', 'prometeu', 'Caneta da ata', 'pin', '#ff7b54', 'Assinou a ativação do Prometeu onze vezes, uma por conselheiro. A tinta acabou na décima primeira. A paciência do planeta, antes.'),
  // Nexus
  ruin('nexus', 'n_pod', 'Rádio da frequência 0', 'radio', '#7fd0ff', 'Pintado de duas cores. Toda noite, dois inimigos combinavam aqui de errar os tiros.'),
  ruin('nexus', 'n_trench', 'Jogo pela metade', 'cards', '#ff8fa3', 'Quatro cartas na mesa, cinco na mão de cada lado. Kael ganharia na próxima. Dione também.'),
  ruin('nexus', 'n_base', 'Placa da Diretriz 1', 'plate', '#8fa3ad', '"Parâmetro de parada: vitória de um dos lados." Exposta de cabeça para baixo, por decisão unânime da equipe.'),
  ruin('nexus', 'n_lab', 'Lista de clientes', 'paper', '#ece7dc', 'Um papel timbrado sem timbre. O primeiro nome foi raspado com uma lâmina, devagar, por alguém que tinha vergonha.'),
  ruin('nexus', 'n_vault', 'Oitenta nomes', 'plant', '#7cc95a', 'Quarenta de cada lado, gravados com a mesma caneta. Embaixo deles, a primeira muda, que ainda pede água.'),
  ruin('nexus', 'n_core', 'Gota de Núcleo', 'stone', '#b79bff', 'Metal que derreteu, correu e endureceu na forma de um rio. É a única escultura que a guerra deixou.'),
  // Helios
  ruin('helios', 'h_pod', 'Etiquetas da Consultora', 'ticket', '#ffd57a', 'Cada caixa tem uma data que ainda não tinha chegado. Ela não guardava comida. Guardava visitas.'),
  ruin('helios', 'h_mine', 'Bolha 212', 'bubble', '#bfe6ff', 'Gelo com ar de antes da queda: vinte e um por cento de oxigênio e um pouco de pólen. Alguém respirou isto.'),
  ruin('helios', 'h_obs', 'Tira do pulso', 'tape', '#ff8fa3', 'Papel de sismógrafo com quarenta metros. A cada oitenta e um segundos, a agulha dá um pulinho.'),
  ruin('helios', 'h_sat', 'Tanque de sete segundos', 'flask', '#8fa3ad', 'O combustível que a Sentinela 4 tinha. Precisava de onze. O pedido de reforço foi enviado três vezes.'),
  ruin('helios', 'h_vault', 'Regador de trinta e um anos', 'pot', '#7cc95a', 'O bico está gasto do lado esquerdo, o lado da árvore.'),
  ruin('helios', 'h_core', 'Desenho do planeta sorrindo', 'drawing', '#ffb648', 'Lápis de cor sobre um projeto técnico. Ninguém teve coragem de apagar. O projeto foi refeito em outra folha.'),
  // Boreas
  ruin('boreas', 'b_light', 'Calendário de riscos', 'paper', '#ece7dc', 'Nove mil e três riscos, em grupos de sete. Nenhum grupo tem oito. Ela nunca perdeu a conta.'),
  ruin('boreas', 'b_train', 'Passagem só de ida', 'ticket', '#ffd57a', 'Destino: Dormitório. No campo da volta, alguém escreveu à mão "primavera". O cobrador carimbou.'),
  ruin('boreas', 'b_school', 'Planeta com cobertor', 'drawing', '#8fe0ff', 'Trabalho da turma do segundo ano. O planeta ronca, segundo o balãozinho.'),
  ruin('boreas', 'b_radio', 'Fita 2.190', 'tape', '#ff9cc2', '"Conta comigo." "Oitenta e um." Uma mãe em Helios e uma filha em Boreas, no mesmo compasso.'),
  ruin('boreas', 'b_mirror', 'Décima segunda alavanca', 'lever', '#c9a06a', 'A última da fila. Tem as marcas de duas mãos, porque uma só não teve força para virar o sol de costas.'),
  ruin('boreas', 'b_reactor', 'Bobina fria', 'coil', '#59c8ff', 'Parou em noventa e oito por cento. Os dois que faltaram são o motivo de ainda existir um planeta aqui.'),
  ruin('boreas', 'b_vault', 'Frasco de grama cortada', 'jar', '#7cc95a', 'Item 14.220 do inventário do verão. Pode cheirar. Uma vez por pessoa.'),
  ruin('boreas', 'b_city', 'Bicho de pelúcia de guarda', 'toy', '#d9a066', 'Passou vinte e quatro anos virado para a porta. Está de folga, emprestado pela dona, que ainda dorme.'),
  // Ilhas
  isle(0, 'Bule do acampamento', 'pot', '#8fa3ad', 'A tampa estava virada para baixo, como quem volta logo. Continua assim na vitrine.'),
  isle(1, 'Rede de remendos', 'net', '#59c8ff', 'De um lado os remendos azuis de quem sabia. Do outro, os nós tortos de quem estava aprendendo.'),
  isle(2, 'Caderno do radioamador', 'book', '#c9a06a', 'A lista de vozes ouvidas a cada noite. A última página tem um nome só, sublinhado: o dele.'),
  isle(3, 'Vaso do primeiro terraço', 'plant', '#7cc95a', 'Terra levada até a ilha em baldes. A impressão dos dedos secou no barro.'),
  isle(4, 'Caminhãozinho do cargueiro', 'wheel', '#ff7b54', 'Metade da carga do Recife Partido era brinquedo. Este ainda anda, com uma roda a menos.'),
  isle(5, 'Ripa do Último Banco', 'bench', '#a9784a', 'O banco ficou na ilha, virado para o oeste. A ripa tem duas iniciais e um coração mal desenhado.'),
  // Vulcões
  { id: 'f_bomb', set: 'fire', name: 'Bomba de lava', art: 'stone', c: '#5a4640', text: 'Saiu líquida e chegou sólida. Fez a viagem inteira girando, por isso tem forma de limão.', how: 'Espere um vulcão entrar em erupção e se acalmar.' },
  { id: 'f_hair', set: 'fire', name: 'Cabelo de vulcão', art: 'coil', c: '#e0b050', text: 'Fios de vidro finos como cabelo, esticados pelo vento durante a erupção. Não toque. Quebra e espeta.', how: 'Espere uma segunda erupção.' },
  { id: 'f_glass', set: 'fire', name: 'Vidro negro', art: 'glass', c: '#39324a', text: 'Lava que esfriou tão depressa que não teve tempo de virar pedra. Quem olha de perto se vê, com um planeta em volta.', how: 'Só uma erupção forte faz este vidro.' },
  // Mar
  { id: 's_bottle', set: 'sea', name: 'Garrafa com recado', art: 'bottle', c: '#5fd0c0', text: '"Se achou, é porque o mar voltou. Pode beber a água? Responda no verso." Alguém da equipe respondeu.' },
  { id: 's_compass', set: 'sea', name: 'Bússola teimosa', art: 'compass', c: '#ffb648', text: 'Aponta para onde ficava o porto, e não para o norte. Ninguém descobriu por quê. Ninguém quis consertar.' },
  { id: 's_doll', set: 'sea', name: 'Boneca sem um sapato', art: 'toy', c: '#ff9cc2', text: 'Veio na rede junto com óleo e parafusos. Foi lavada três vezes e sentada no lugar com mais sol.' },
  { id: 's_plate', set: 'sea', name: 'Placa do navio Bom Regresso', art: 'plate', c: '#8fa3ad', text: 'O navio não aparece em nenhum registro. A placa voltou sozinha, fazendo jus ao nome.' },
  // Crianças
  { id: 'k_marble', set: 'kids', name: 'Bolinha de gude', art: 'marble', c: '#59c8ff', text: 'Tem uma espiral azul por dentro. "É um planeta pequeno", explicou quem achou.' },
  { id: 'k_shell', set: 'kids', name: 'Concha do deserto', art: 'shell', c: '#ffe0c0', text: 'Encontrada a quilômetros de qualquer água. Encostada no ouvido, ainda faz barulho de mar.' },
  { id: 'k_key', set: 'kids', name: 'Chave sem porta', art: 'key', c: '#e0b050', text: 'Foi testada em todas as portas da vila, uma por uma, com muita seriedade. Não abre nenhuma. Ainda.' },
  { id: 'k_button', set: 'kids', name: 'Botão de casaco grande', art: 'button', c: '#c96a5a', text: 'Quatro furos, linha azul em um deles. Serviu de roda, de prato e de moeda antes de virar peça de museu.' },
  { id: 'k_tooth', set: 'kids', name: 'Pedra que parece dente', art: 'stone', c: '#ece7dc', text: 'A equipe tem certeza de que é uma pedra. Quem achou tem certeza de que é de dragão. A placa respeita as duas opiniões.' },
  // Órbita
  { id: 'o_glove', set: 'orbit', name: 'Luva perdida', art: 'glove', c: '#ece7dc', text: 'Mão esquerda, tamanho médio. Deu mais de seiscentas mil voltas no planeta acenando para ninguém.' },
  { id: 'o_camera', set: 'orbit', name: 'Câmera de satélite', art: 'camera', c: '#8fa3ad', text: 'O último quadro na memória mostra as luzes de uma cidade. Dá para contar as janelas acesas: eram muitas.' },
  { id: 'o_flask', set: 'orbit', name: 'Garrafa térmica', art: 'flask', c: '#ff7b54', text: 'Fechada havia mais de um século. O café estava frio. Alex provou mesmo assim e pediu que isso constasse aqui.' },
  { id: 'o_sign', set: 'orbit', name: 'Painel assinado', art: 'plate', c: '#ffd57a', text: 'Os montadores assinaram do lado de dentro, onde nenhum chefe ia ver. São vinte e três nomes e uma carinha feliz.' },
  { id: 'o_seed', set: 'orbit', name: 'Cápsula de sementes', art: 'jar', c: '#7cc95a', text: 'Alguém mandou sementes para o espaço "por garantia". Metade germinou na vitrine, sem pedir licença ao museu.' },
  // A própria colônia
  { id: 'h_patch', set: 'ours', name: 'Remendo do primeiro teto', art: 'cloth', c: '#c9a06a', text: 'Pano de paraquedas costurado com arame. Segurou a primeira noite inteira. A segunda, nem tanto.', how: 'Construa um lugar para morar.' },
  { id: 'h_wheat', set: 'ours', name: 'Primeira espiga', art: 'wheat', c: '#e8c35a', text: 'Tinha onze grãos. Dez viraram a colheita seguinte. O décimo primeiro ficou aqui.', how: 'Colha o que plantou.' },
  { id: 'h_flower', set: 'ours', name: 'Flor prensada', art: 'flower', c: '#ff9cc2', text: 'A primeira que ninguém plantou. Foi colhida depois de uma votação longa e um pedido de desculpas.', how: 'Deixe o planeta florir sozinho.' },
  { id: 'h_shoe', set: 'ours', name: 'Primeiro sapatinho', art: 'shoe', c: '#7fd0ff', text: 'Durou três semanas antes de ficar pequeno. É o menor objeto do museu e o mais visitado.', how: 'Receba a primeira criança nascida aqui.' },
  { id: 'h_pin', set: 'ours', name: 'Pino da torre', art: 'pin', c: '#ffb648', text: 'Segurava o primeiro foguete no chão. Foi puxado com a mão, porque o botão não funcionou.', how: 'Lance um foguete.' },
  { id: 'h_helmet', set: 'ours', name: 'Capacete aposentado', art: 'helmet', c: '#ece7dc', text: 'Riscado, embaçado e com cheiro de suor. Ninguém mais precisa dele para respirar. É para isso que serve um museu.', how: 'Devolva ao planeta um ar respirável.' },
  // Lendas e rádio
  { id: 'l_turtle', set: 'myth', only: 'eden', name: 'Folha do casco', art: 'plant', c: '#8fd070', text: 'Caiu das costas de Dona Serra enquanto ela bocejava. Está em um copo de água há semanas e já tem raiz.', how: 'Vá ao encontro da lendária de terra.' },
  { id: 'l_stag', set: 'myth', only: 'nexus', name: 'Flor acesa', art: 'flower', c: '#a9e6ff', text: 'Presente de Galhada-de-Luz. À noite, dispensa a lâmpada da vitrine.', how: 'Vá ao encontro do lendário de terra.' },
  { id: 'l_lion', set: 'myth', only: 'helios', name: 'Pétala morna', art: 'feather', c: '#ffc95a', text: 'Da juba de Juba-de-Sol. Continua a trinta e seis graus. Os visitantes fazem fila para encostar a mão no vidro.', how: 'Vá ao encontro do lendário de terra.' },
  { id: 'l_fox', set: 'myth', only: 'boreas', name: 'Tufo de aurora', art: 'coil', c: '#8dffd6', text: 'Pelo de Cauda-de-Aurora, ou talvez um pedaço de céu. O laboratório devolveu com um bilhete: "Não sabemos. É lindo."', how: 'Vá ao encontro da lendária de terra.' },
  { id: 'l_whale', set: 'myth', name: 'Craca com estrela', art: 'shell', c: '#6fd6ff', text: 'Desprendeu-se da Velha Maré durante o encontro. Quem encosta o ouvido escuta um trecho do canto, sempre um diferente.', how: 'Vá ao encontro da lendária do mar.' },
  { id: 'l_bird', set: 'myth', name: 'Pena de Arrebol', art: 'feather', c: '#ff9d6b', text: 'Muda de cor com a hora. A equipe parou de usar relógio perto desta vitrine.', how: 'Vá ao encontro da lendária do céu.' },
  { id: 'l_radio', set: 'myth', name: 'Fita da última transmissão', art: 'tape', c: '#ffd57a', text: 'A gravação completa, do primeiro "boa noite" ao último. Na etiqueta, escrita à mão: "Para quem vier depois".', how: 'Ouça a história do rádio até o fim.' },
  // Lua, cometa e estrelas
  { id: 'y_moon', set: 'heaven', name: 'Primeira pedra da lua', art: 'moonrock', c: '#cfd6e2', text: 'Pequena, cinza e sem graça nenhuma. É a peça que mais recebe suspiros.', how: 'Leve alguém à lua.' },
  { id: 'y_mark', set: 'heaven', name: 'Decalque da pedra riscada', art: 'paper', c: '#dfe8ff', text: 'Papel, carvão e um capacete no caminho. Ficou torto, como o original.', how: 'Visite a Pedra riscada, na lua.' },
  { id: 'y_comet', set: 'heaven', name: 'Gelo que não derrete', art: 'comet', c: '#8ff0e0', text: 'Fica no freezer do museu por precaução. Tem quatro bilhões de anos e cheiro de fósforo riscado.', how: 'Alcance o cometa com uma sonda.' },
  { id: 'y_chart', set: 'heaven', name: 'Carta do céu, completa', art: 'chart', c: '#ffd57a', text: 'As cinco figuras antigas e, a lápis, todas as que a colônia inventou depois. A legenda tem duas letras diferentes, com um século entre elas.', how: 'Encontre as cinco constelações antigas pelo Observatório.' },
  // Fundo do mar
  { id: 'd_bell', set: 'deep', name: 'Sino da Praça das Marés', art: 'bell', c: '#c9a06a', text: 'Tocou uma vez na superfície, para testar. Todo mundo parou o que estava fazendo. Foi decidido que uma vez por dia está bom.', how: 'Explore a Praça das Marés, na cidade afundada.' },
  { id: 'd_book', set: 'deep', name: 'Livro da página marcada', art: 'book', c: '#7fd0ff', text: 'Um marcador de tricô na página 41. O museu mandou imprimir cópias, para quem quiser saber o final.', how: 'Explore a Biblioteca afundada.' },
  { id: 'd_clock', set: 'deep', name: 'Relógio das seis e doze', art: 'clock', c: '#d9d2c2', text: 'Foi consertado, limpo e acertado. No dia seguinte marcava seis e doze de novo. Ninguém insistiu.', how: 'Explore a Estação Central afundada.' },
  { id: 'd_shell', set: 'deep', name: 'Samambaia de cem anos', art: 'plant', c: '#5fe08a', text: 'Viveu um século numa bolha de ar do tamanho de uma casa. Na vitrine nova, já pediu mais espaço.', how: 'Explore o Jardim de Inverno afundado.' },
  { id: 'd_lens', set: 'deep', name: 'Lente do barco de pesquisa', art: 'lens', c: '#8fe0ff', text: 'Ainda foca. O último ajuste foi feito para ver muito longe, não muito perto.', how: 'Explore o Barco de pesquisa.' },
  { id: 'd_stone', set: 'deep', name: 'Chave da cidade', art: 'key', c: '#e8c35a', text: 'Estava pendurada do lado de fora do portão principal, com um cartão: "Entrem. Só não reparem na água."', how: 'Explore os quatro bairros da cidade afundada.' },
  // Salas seladas
  { id: 'v_disc', set: 'vault', name: 'Disco de porta', art: 'disc', c: '#d9b36a', text: 'Girava para um lado só. Quem fez esta porta não esperava que alguém quisesse sair.', how: 'Abra por inteiro a sala selada mais próxima da base.' },
  { id: 'v_die', set: 'vault', name: 'Dado de seis símbolos', art: 'die', c: '#ece7dc', text: 'Sol, gota, folha, raio, lua e coração. As regras se perderam. As crianças já inventaram onze.', how: 'Abra por inteiro a segunda sala selada.' },
  { id: 'v_prism', set: 'vault', name: 'Prisma do corredor', art: 'prism', c: '#bfe6ff', text: 'Às quatro da tarde, joga um arco-íris no teto do museu. Os horários de visita mudaram por causa dele.', how: 'Abra por inteiro a terceira sala selada.' },
  { id: 'v_flute', set: 'vault', name: 'Flauta de pedra', art: 'flute', c: '#a9b8a0', text: 'Toca as cinco notas da porta e mais uma, que nenhuma porta usava. É a mais bonita.', how: 'Abra por inteiro a sala selada mais distante.' },
  // Presentes das outras colônias
  // Fósseis
  { id: 'b_dodo', set: 'bones', name: 'Esqueleto de Dodô-da-campina', art: 'dodo', c: '#e6d3ac', text: 'Foi montado com a pose errada por três dias. Ninguém teve coragem de avisar, porque ele parecia feliz.', how: 'Junte os três ossos de dodô.' },
  { id: 'b_trike', set: 'bones', name: 'Esqueleto de Tricórnio-anão', art: 'trike', c: '#d9c79a', text: 'Três chifres, dois afiados. O do meio está lascado, e a pedra lascada foi encontrada ao lado.', how: 'Junte os três ossos de tricórnio.' },
  { id: 'b_mammoth', set: 'bones', name: 'Esqueleto de Mamute-anão', art: 'mammoth', c: '#efe2c4', text: 'As presas têm anéis, como árvore. O último é o mais largo: morreu num ano bom.', how: 'Junte os três ossos de mamute.' },
  { id: 'b_glypto', set: 'bones', name: 'Esqueleto de Gliptodonte', art: 'glypto', c: '#d8bd90', text: 'Mil e doze pecinhas de carapaça, montadas em uma tarde pelas crianças, que não quiseram ver o manual.', how: 'Junte os três ossos de gliptodonte.' },
  { id: 'b_crest', set: 'bones', name: 'Esqueleto de Planador-de-crista', art: 'crest', c: '#e8cfa2', text: 'Está pendurado no teto, de asas abertas. Quando venta, ele tenta.', how: 'Junte os três ossos de planador.' },
  { id: 'b_trilo', set: 'bones', name: 'Trilobita-azul em pedra', art: 'trilo', c: '#8fb6e8', text: 'Os olhos ainda são de cristal. A impressão de estar sendo observado é geral e, segundo a equipe, correta.', how: 'Junte as três partes da trilobita.' },
  // Fim da estrada
  { id: 't_north', set: 'road', name: 'Lasca da estaca do norte', art: 'stake', c: '#ff8a7a', text: 'Todos os caminhos partindo dela vão para o sul. É a única peça do museu que não dá para expor virada para o norte.', how: 'Chegue ao Polo Norte.' },
  { id: 't_south', set: 'road', name: 'Lasca da estaca do sul', art: 'stake', c: '#7fc8ff', text: 'Fica na mesma vitrine da outra. São os dois objetos mais distantes do mundo, a um palmo um do outro.', how: 'Chegue ao Polo Sul.' },
  { id: 't_horse', set: 'road', name: 'Cavalinho de carrossel', art: 'toy', c: '#ff9cc2', text: 'Perdeu a cor de um lado só, o lado da rua. Do outro ainda é azul.', how: 'Achado em expedições do jipe.' },
  { id: 't_plate', set: 'road', name: 'Placa das três cidades', art: 'plaque', c: '#8fc27a', text: 'Aponta para três lugares que não existem mais. Alguém pendurou uma quarta plaquinha: “aqui”.', how: 'Achado em expedições do jipe.' },
  { id: 't_case', set: 'road', name: 'Maleta com alça de couro', art: 'camera', c: '#b98a5e', text: 'Tinha uma muda de roupa, uma escova e um bilhete de trem para o dia seguinte ao fim do mundo.', how: 'Achado em expedições do jipe.' },
  { id: 't_chair', set: 'road', name: 'Cadeira que esperava', art: 'bench', c: '#c9b28a', text: 'Estava virada para a porta. No museu, também está.', how: 'Achado em expedições do jipe.' },
  // Gente da vila
  { id: 'k_sash', set: 'town', name: 'Primeira faixa', art: 'sash', c: '#ffcf5c', text: 'Costurada na véspera, com a letra torta de quem não dormiu. Diz “PREFEI”, porque o tecido acabou.', how: 'Eleja quem lidera a vila.' },
  { id: 'k_paddle', set: 'town', name: 'Remo da primeira descida', art: 'paddle', c: '#c98a4f', text: 'Tem o nome das duas pessoas e um risco para cada pedra. São muitos riscos.', how: 'Desça o rio de canoa.' },
  { id: 'k_skate', set: 'town', name: 'Patins de cozinha', art: 'skate', c: '#9fd0e8', text: 'Duas lâminas de faca, duas botas e muita confiança.', how: 'Patine no lago congelado.' },
  { id: 'k_bolt', set: 'town', name: 'Raio engarrafado', art: 'bolt', c: '#ffe27a', text: 'Colhido no olho da tempestade. À noite, ainda pisca.', how: 'Volte de balão do olho da tempestade.' },
  { id: 'k_gas', set: 'town', name: 'Retrato do gigante', art: 'gas', c: '#e8b07a', text: 'A primeira foto de perto. A mancha do canto é uma tempestade maior que este planeta.', how: 'Mande uma sonda ao gigante gasoso.' },
  { id: 'k_drop', set: 'town', name: 'Gota de outro mar', art: 'drop', c: '#8fd8ff', text: 'Uma gota de um oceano que nunca viu o sol. Há alguma coisa muito pequena nadando nela.', how: 'Mande uma sonda à lua de gelo.' },
  { id: 'k_lens', set: 'town', name: 'Lente do antes', art: 'lens', c: '#b9a4ff', text: 'Rachada no meio. Por um lado se vê a ruína; pelo outro, a festa de sexta-feira.', how: 'Encontre as memórias de uma ruína com os Óculos do passado.' },
  { id: 'k_book', set: 'town', name: 'Livro sem capa', art: 'book', c: '#b5493a', text: 'Alguém anotou nas margens. Discordava do autor em quase tudo, com muita educação.', how: 'Recupere um livro da Biblioteca perdida.' },
  { id: 'k_shoe', set: 'town', name: 'Pé de sapato azul', art: 'sneaker', c: '#5a8fd0', text: 'Tamanho 27. Dentro, um nome escrito a caneta e a palavra “coragem”. A professora tinha razão: coube.', how: 'Leia os nove registros da nave-mãe.' },
  { id: 'k_gnomon', set: 'town', name: 'Sombra das doze', art: 'gnomon', c: '#d9b56a', text: 'O ponteiro do relógio de sol. Nunca atrasou, nunca adiantou, nunca funcionou de noite.', how: 'Abra o Relógio de sol.' },
  { id: 'k_ark', set: 'town', name: 'Caderno da capitã', art: 'log', c: '#5f86a8', text: 'A última página diz: “Se alguém ler isto, a casa é sua. Desculpe a bagunça.”', how: 'Chegue à ponte da nave-mãe.' },
  { id: 'k_ring', set: 'kin', name: 'Aliança de arame', art: 'ring', c: '#ffd57a', text: 'Do primeiro casamento da colônia. A de verdade ficou pronta depois; esta foi a que valeu.', how: 'Celebre um casamento.' },
  { id: 'k_candle', set: 'kin', name: 'Vela do primeiro bolo', art: 'candle', c: '#ff9cc2', text: 'Apagada na terceira tentativa. O pedido continua em segredo, apesar de muita insistência.', how: 'Comemore um aniversário com bolo.' },
  { id: 'k_needle', set: 'kin', name: 'Agulha número um', art: 'needle', c: '#cfd6e2', text: 'Costurou a primeira roupa que ninguém precisava, só queria.', how: 'Faça uma roupa no Ateliê.' },
  { id: 'k_apron', set: 'kin', name: 'Diploma de papelão', art: 'paper', c: '#c9a06a', text: '“Sabe tudo o que eu sei, e mais o que descobriu sem me contar.” Assinado por mestre e aprendiz.', how: 'Forme alguém: mestre e aprendiz.' },
  { id: 'k_gavel', set: 'kin', name: 'Colher de pau do Conselho', art: 'gavel', c: '#b98a5e', text: 'Na falta de martelo, a primeira assembleia foi aberta com ela. A sopa atrasou.', how: 'Decida uma assembleia.' },
  { id: 'y_baby', set: 'kin', name: 'Sapatinho lunar', art: 'shoe', c: '#dfe8ff', text: 'Tem sola de chumbo, para o primeiro passo não virar um voo.', how: 'Receba um bebê nascido na lua.' },
  { id: 'k_guide', set: 'kin', name: 'Guia encadernado', art: 'book', c: '#7cc95a', text: 'Todas as páginas, todas as fotos, nenhuma espécie faltando. A capa ficou para a última que voltou.', how: 'Complete os quatro capítulos do guia.' },
  { id: 'l_bowl', set: 'words', name: 'Tigela com um verso', art: 'pot', c: '#d9a05f', text: 'O verso dá a volta na borda e termina onde começa. Para ler inteiro, é preciso girar a sopa.', how: 'Decifre a quarta pedra de lembranças.' },
  { id: 'l_slate', set: 'words', name: 'Lousa de lição', art: 'slate', c: '#8fb6a0', text: 'Vinte e três sinais, copiados com capricho. O décimo primeiro está de cabeça para baixo, e ninguém corrigiu.', how: 'Abra uma sala selada e decifre a inscrição de dentro.' },
  { id: 'l_shell', set: 'words', name: 'Concha com nome', art: 'shell', c: '#8fd8ff', text: 'Alguém escreveu o próprio nome por dentro, onde só o mar leria.', how: 'Visite a cidade afundada e decifre o pórtico.' },
  { id: 'l_visor', set: 'words', name: 'Viseira riscada', art: 'lens', c: '#cfe0ff', text: 'Na poeira do vidro, dois sinais: “eu” e “aqui”.', how: 'Explore a lua e decifre a frase na poeira.' },
  { id: 'l_pen', set: 'words', name: 'O último cinzel', art: 'needle', c: '#e8c98a', text: 'Estava ao pé da última pedra, com a ponta gasta. Quem escreveu tudo aquilo deixou a ferramenta para quem viesse continuar.', how: 'Leia todas as pedras do planeta.' },
  { id: 'w_eden', set: 'worlds', not: 'eden', name: 'Vaso embrulhado em jornal', art: 'pot', c: '#c0694a', text: 'O jornal é de EDEN-01 e traz a manchete "Choveu". A equipe não sabe se expõe o vaso ou o jornal. Expôs os dois.', how: 'Vire aliada de EDEN-01.' },
  { id: 'w_nexus', set: 'worlds', not: 'nexus', name: 'Botão que não se deve apertar', art: 'button', c: '#b79bff', text: 'Alguém apertou. Toca uma valsa de onze segundos. O recado era para guardar a surpresa.', how: 'Vire aliada de NEXUS-07.' },
  { id: 'w_helios', set: 'worlds', not: 'helios', name: 'Primeiro litro de ar', art: 'bottle', c: '#ffd57a', text: 'Garrafa lacrada, conteúdo invisível. O rótulo traz data, hora e a assinatura de todos que respiraram naquele dia.', how: 'Vire aliada de HELIOS-09.' },
  { id: 'w_boreas', set: 'worlds', not: 'boreas', name: 'Cachecol comprido demais', art: 'scarf', c: '#8fe0ff', text: 'Dá sete voltas na vitrine e sobra ponta. Vó Runa avisou que está fazendo a continuação.', how: 'Vire aliada de BOREAS-12.' },
];
export const RELIC = Object.fromEntries(RELICS.map((r) => [r.id, r])) as Record<string, RelicDef>;
/** Chance por limpeza de água, por achado de criança e por pedaço de lixo espacial. */
export const RELIC_ODDS = { sea: 0.24, kids: 0.09, orbit: 0.3 };
