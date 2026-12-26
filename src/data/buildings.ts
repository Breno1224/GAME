import type { CampaignId } from './campaigns/types';
import type { Bag, ResId } from './resources';
import { DISEASES } from './diseases';
import { ROBOT_COST } from './robots';

export type EnvKey = 'temp' | 'air' | 'o2' | 'press' | 'mag' | 'waterQ' | 'hydro' | 'soil' | 'bio' | 'rad';
/** Efeito por minuto de operação plena, em pontos do indicador. `cool` é capacidade de regulação térmica. */
export type EnvFx = Partial<Record<'air' | 'o2' | 'press' | 'mag' | 'waterQ' | 'hydro' | 'soil' | 'bio' | 'cool', number>>;

export interface Recipe {
  id: string; name: string; in: Bag; out: Bag;
  /** Segundos por ciclo no nível 1. */
  time: number;
  tech?: string;
  env?: EnvFx;
  /** Exige um colono (operar, semear, colher). */
  manual?: boolean;
  desc?: string;
  species?: string;
  /** Estágio máximo de vegetação plantado por este ciclo. */
  veg?: number;
  minHydro?: number;
  /** Produz doses de vacina contra esta doença, depois de estudada. */
  vaccine?: string; doses?: number;
  /** Monta um robô ajudante. */
  robot?: boolean;
}

export type BCat = 'basicas' | 'industriais' | 'ambientais' | 'avancadas' | 'logistica' | 'decoracao';
export const BCAT_NAMES: Record<BCat, string> = {
  basicas: 'Básicas', industriais: 'Industriais', ambientais: 'Ambientais', avancadas: 'Avançadas', logistica: 'Energia e logística', decoracao: 'Decoração',
};

export type BId =
  | 'capsule' | 'shelter' | 'home' | 'medlab' | 'depot' | 'workshop' | 'collector' | 'field' | 'generator' | 'lab'
  | 'sawmill' | 'drill' | 'smelter' | 'factory' | 'refinery' | 'batteryPlant' | 'powerPlant'
  | 'purifier' | 'airPurifier' | 'o2gen' | 'soilStation' | 'composter' | 'greenhouse' | 'reforest' | 'tempControl' | 'carbon' | 'condenser' | 'tank'
  | 'magGen' | 'atmoCore' | 'terraTower' | 'fusion' | 'climate' | 'bioCenter' | 'planetCore'
  | 'solar' | 'wind' | 'bank' | 'pylon' | 'droneHub' | 'shieldTower'
  | 'launchPad' | 'museum'
  | 'windBig' | 'waterWheel' | 'hydro' | 'hive' | 'balloonPad' | 'cableStation' | 'antenna'
  | 'harbor' | 'robotBay' | 'seismo' | 'brazier' | 'heatTower' | 'sunMirror'
  | 'observatory' | 'relay' | 'moonLamp' | 'starGarden' | 'skyStone' | 'pergola' | 'teapot' | 'chime' | 'sauna'
  | 'atelier' | 'viveiro' | 'garage' | 'hall' | 'geyserPlant' | 'bath' | 'rescuePost' | 'cityhall' | 'command' | 'mangrove' | 'canoeDock' | 'library'
  | 'path' | 'garden' | 'bench' | 'lamp' | 'banner' | 'statue' | 'fountain' | 'playground';

export interface BDef {
  id: BId; name: string; cat: BCat; desc: string;
  cost: Bag;
  /** Segundos de trabalho de um colono para erguer. */
  time: number;
  radius: number; height: number;
  tech?: string;
  /** Potência em kW: positiva consome, em `gen` produz. */
  use?: number;
  gen?: number;
  genKind?: 'fuel' | 'sun' | 'wind' | 'steady' | 'fusion' | 'water';
  fuel?: { res: ResId; secs: number }[];
  storeKJ?: number;
  recipes?: Recipe[];
  /** Colonos necessários para operar. */
  staff?: number;
  cap?: number; capFluid?: number;
  /** Alcance (unidades) do efeito local sobre o solo e a vegetação. */
  heal?: number;
  /** Alcance de proteção contra eventos. */
  shield?: number;
  cooling?: number;
  drones?: number;
  /** Camas: limitam quantas pessoas a colônia recebe. */
  beds?: number;
  /** Lugar onde a equipe descansa e se trata; o valor é o ritmo de recuperação. */
  rest?: number;
  research?: number;
  maxLevel?: number;
  unique?: boolean;
  noBuild?: boolean;
  hint?: string;
  /** Pontos de aconchego de um enfeite. */
  decor?: number;
  /** Alcance do degelo em volta, nos planetas congelados. */
  warm?: number;
  /** Só existe em planetas congelados. */
  ice?: boolean;
  /** Gasta energia o tempo todo, mesmo sem receita. */
  on?: boolean;
  /** Queima combustível mesmo sem a rede pedir energia. */
  always?: boolean;
  /** Pode ficar em água rasa, perto da margem. */
  offshore?: boolean;
  /** Alcance da polinização: campos e estufas até aqui rendem mais. */
  pollen?: number;
  /** Precisa de água corrente por perto: margem de rio ou cachoeira. */
  water?: 'river' | 'fall' | 'coast';
  /** Projeto que só outra colônia ensina, quando vira aliada. */
  gift?: CampaignId;
  /** Barcos atracados no nível 1. */
  boats?: number;
}

const R = (id: string, name: string, time: number, inp: Bag, out: Bag, extra: Partial<Recipe> = {}): Recipe => ({ id, name, time, in: inp, out, ...extra });

const list: BDef[] = [
  { id: 'capsule', name: 'Cápsula de pouso', cat: 'basicas', noBuild: true, unique: true, desc: 'O que restou da viagem. Armazena, abriga em emergência e gera um fio de energia.',
    cost: {}, time: 1, radius: 3.1, height: 4.4, cap: 120, capFluid: 60, gen: 4, genKind: 'steady', storeKJ: 300, maxLevel: 1, beds: 2, rest: 0.5, warm: 17 },
  { id: 'shelter', name: 'Abrigo', cat: 'basicas', desc: 'Dormir, comer, beber e escapar do calor. A equipe se recupera duas vezes mais rápido que na cápsula.',
    cost: { wood: 30, stone: 20, fiber: 10 }, time: 26, radius: 3, height: 3, maxLevel: 3, beds: 4, rest: 1, warm: 9 },
  { id: 'home', name: 'Moradia familiar', cat: 'basicas', desc: 'Casa de verdade, com quintal. Cada uma dá lugar para mais oito pessoas na colônia.',
    cost: { planks: 20, bricks: 14, fiber: 10, glass: 3 }, time: 34, radius: 3.5, height: 4.4, maxLevel: 3, beds: 8, rest: 1.15, warm: 9, hint: 'Melhorar a casa aumenta as camas.' },
  { id: 'medlab', name: 'Laboratório médico', cat: 'basicas', desc: 'Estuda as doenças que aparecem, produz vacinas e trata doentes três vezes mais rápido.',
    cost: { planks: 14, bricks: 10, glass: 6, fiber: 8 }, time: 34, radius: 3.3, height: 4.2, use: 4, staff: 1, rest: 1.2, maxLevel: 3, hint: 'Uma doença só pode ser estudada depois do primeiro caso.',
    recipes: DISEASES.map((d) => R('vx_' + d.id, `Vacina: ${d.name}`, 16, { water: 2, food: 1, glass: 1 }, {}, { manual: true, vaccine: d.id, doses: 3 })) },
  { id: 'atelier', name: 'Ateliê', cat: 'basicas', tech: 'tailoring', maxLevel: 2, desc: 'Agulha, fita métrica e um espelho de corpo inteiro. Escolha a roupa, as cores e o chapéu de cada pessoa; alguém costura e o dono vem buscar.',
    cost: { planks: 12, fiber: 12, parts: 3 }, time: 26, radius: 2.4, height: 3.2, use: 2 },
  { id: 'hall', name: 'Casa do Conselho', cat: 'basicas', unique: true, maxLevel: 1, desc: 'Bancos em roda e uma mesa que ninguém preside. As leis duram o dobro, e três podem valer ao mesmo tempo.',
    cost: { planks: 18, bricks: 12, fiber: 6 }, time: 34, radius: 3.2, height: 4, decor: 12 },
  { id: 'cityhall', name: 'Prefeitura', cat: 'basicas', unique: true, maxLevel: 1, desc: 'Relógio na torre, urna na entrada e uma faixa esperando dono. A vila elege quem lidera, e cada pessoa muda o jeito de viver.',
    cost: { planks: 20, bricks: 18, glass: 6, parts: 4 }, time: 40, radius: 3.3, height: 7.6, use: 1, decor: 14, hint: 'Com três pessoas adultas, a campanha começa assim que as portas abrem.' },
  { id: 'command', name: 'Central de comando', cat: 'basicas', tech: 'command', unique: true, maxLevel: 1, desc: 'Seis telas que filmam a vila de verdade. Escolha quem ou o que acompanhar e mande ajuda sem sair da cadeira. Tempestades são avisadas 60% mais cedo, e oficinas e coletas rendem 6% mais.',
    cost: { plates: 14, glass: 10, electronics: 10, planks: 8 }, time: 40, radius: 3.2, height: 6.4, use: 6 },
  { id: 'garage', name: 'Garagem', cat: 'basicas', tech: 'offroad', unique: true, maxLevel: 1, desc: 'Aqui se monta o jipe anfíbio. Escolha um destino, a equipe e quantos dias; eles voltam com histórias, achados e, às vezes, arranhões.',
    cost: { plates: 12, bricks: 10, parts: 6 }, time: 34, radius: 3, height: 3.4, use: 3 },
  { id: 'rescuePost', name: 'Posto de resgate', cat: 'basicas', tech: 'rescue', unique: true, maxLevel: 3, desc: 'Sirene, macas e uma equipe que corre quando todos param. Atende incêndios, alagamentos, feridos graves e gente perdida na tempestade.',
    cost: { planks: 14, bricks: 8, parts: 4 }, time: 28, radius: 2.8, height: 6.2, use: 1, rest: 0.8, hint: 'Cada nível abre mais vagas na equipe. Treinar deixa todo mundo mais rápido.' },
  { id: 'bath', name: 'Casa de banho', cat: 'basicas', tech: 'hotsprings', maxLevel: 2, desc: 'Deque de madeira, toalhas e silêncio, na beira de uma fonte termal. Descansa quem está cansado e cura machucados três vezes mais rápido.',
    cost: { planks: 14, bricks: 8, pipes: 4 }, time: 28, radius: 2.3, height: 3, rest: 2.2, decor: 12 },
  { id: 'museum', name: 'Museu', cat: 'basicas', unique: true, maxLevel: 1, desc: 'Expõe o que a equipe acha em ruínas, ilhas, vulcões e na órbita. Cada coleção completa ensina algo à colônia para sempre.',
    cost: { planks: 20, bricks: 18, glass: 10 }, time: 34, radius: 3.4, height: 4.7, decor: 5, hint: 'O que já foi encontrado entra em exposição assim que as portas abrem.' },
  { id: 'library', name: 'Biblioteca', cat: 'basicas', unique: true, maxLevel: 1, desc: 'Restaura os livros encontrados pelo planeta e além dele. Cada livro inteiro ensina algo à colônia para sempre, e quem está de folga aparece para ler.',
    cost: { planks: 22, bricks: 14, glass: 6, fiber: 8 }, time: 32, radius: 3.2, height: 5.6, decor: 6, hint: 'Doze livros. Oito estão em baús enterrados; dos outros, só há pistas.' },
  { id: 'antenna', name: 'Antena de rádio', cat: 'basicas', unique: true, maxLevel: 1, desc: 'De dia, só chiado. À noite, vozes de muito longe: uma história em capítulos, recados úteis e música.',
    cost: { planks: 8, parts: 3, electronics: 1 }, time: 14, radius: 1.3, height: 8.4, use: 0.5, hint: 'Sintonize ao anoitecer pelo botão Rádio.' },
  { id: 'depot', name: 'Depósito', cat: 'basicas', desc: 'Amplia o armazenamento e encurta o caminho dos carregamentos.',
    cost: { wood: 24, stone: 12 }, time: 18, radius: 3, height: 3.2, cap: 150, capFluid: 20, maxLevel: 3 },
  { id: 'workshop', name: 'Oficina', cat: 'basicas', desc: 'Bancada manual: tábuas, placas, peças. Também desenvolve pesquisas de nível 1 e 2.',
    cost: { wood: 30, stone: 24, fiber: 6 }, time: 28, radius: 3.2, height: 3.4, use: 2, staff: 1, research: 0.65,
    recipes: [
      R('w_planks', 'Serrar tábuas', 9, { wood: 3 }, { planks: 3 }, { manual: true }),
      R('w_bricks', 'Moldar tijolos', 9, { soil: 2, sand: 1 }, { bricks: 3 }, { manual: true }),
      R('w_plates', 'Forjar placas', 11, { iron: 3, coal: 1 }, { plates: 2 }, { manual: true }),
      R('w_parts', 'Montar peças', 10, { plates: 1 }, { parts: 2 }, { manual: true }),
      R('w_pipes', 'Dobrar tubos', 9, { plates: 1 }, { pipes: 2 }, { manual: true }),
      R('w_elec', 'Soldar eletrônicos', 13, { copper: 2, silicon: 1 }, { electronics: 2 }, { manual: true }),
    ] },
  { id: 'collector', name: 'Coletor de água', cat: 'basicas', desc: 'Condensa o orvalho da madrugada. Pouca água limpa ou bastante água bruta.',
    cost: { wood: 12, fiber: 12, stone: 6 }, time: 16, radius: 2.1, height: 3.6,
    recipes: [
      R('c_water', 'Filtrar orvalho', 6, {}, { water: 1 }, { desc: 'Lento, mas potável.' }),
      R('c_raw', 'Captar água bruta', 6, {}, { rawWater: 3 }, { desc: 'Para purificação e indústria.' }),
    ] },
  { id: 'field', name: 'Campo de cultivo', cat: 'basicas', desc: 'Um colono semeia; a colheita vem depois. Solo recuperado rende mais.',
    cost: { wood: 10, soil: 14, seeds: 2 }, time: 14, radius: 3.2, height: 0.9, heal: 6, staff: 1,
    recipes: [R('f_crop', 'Cultivar alimentos', 55, { water: 3, seeds: 1 }, { food: 8, seeds: 3, fiber: 5 }, { manual: true })] },
  { id: 'lab', name: 'Estação de pesquisa', cat: 'basicas', desc: 'Pesquisa todos os níveis. Os níveis 4 e 5 exigem a estação melhorada.',
    cost: { planks: 18, bricks: 12, glass: 6, electronics: 6 }, time: 36, radius: 3.4, height: 4.6, use: 5, staff: 1, research: 1, maxLevel: 3, hint: 'Vidro e eletrônicos também podem ser salvos de sucata.' },

  { id: 'sawmill', name: 'Serraria', cat: 'industriais', tech: 'sawmill', desc: 'Transforma madeira em tábuas sem ocupar ninguém.',
    cost: { planks: 14, stone: 16, parts: 4 }, time: 26, radius: 3.2, height: 3.2, use: 5, recipes: [R('s_planks', 'Tábuas', 6, { wood: 3 }, { planks: 4 })] },
  { id: 'drill', name: 'Mineradora', cat: 'industriais', tech: 'mining', desc: 'Extrai sozinha a jazida ao lado. Instale a até 7 m de um depósito mineral, pedreira ou duna.',
    cost: { planks: 10, plates: 8, parts: 6 }, time: 26, radius: 2.4, height: 4.4, use: 6, hint: 'Precisa estar perto de uma jazida.',
    recipes: [R('d_mine', 'Extrair jazida', 3.2, {}, {})] },
  { id: 'smelter', name: 'Fundição', cat: 'industriais', tech: 'smelting', desc: 'Placas, vidro, tijolos e, mais tarde, ligas especiais.',
    cost: { bricks: 20, stone: 20, parts: 4 }, time: 32, radius: 3.4, height: 5, use: 7, warm: 13,
    recipes: [
      R('m_plates', 'Placas metálicas', 7, { iron: 3, coal: 1 }, { plates: 3 }),
      R('m_glass', 'Vidro', 7, { sand: 3, coal: 1 }, { glass: 3 }),
      R('m_bricks', 'Tijolos', 6, { soil: 2, sand: 1 }, { bricks: 4 }),
      R('m_coal', 'Carvão vegetal', 8, { wood: 3 }, { coal: 3 }, { desc: 'Quando o veio acaba, a floresta replantada cobre a conta.' }),
      R('m_alloy', 'Ligas especiais', 11, { aluminum: 2, plates: 1, coal: 1 }, { alloy: 2 }, { tech: 'alloys' }),
    ] },
  { id: 'factory', name: 'Fábrica de componentes', cat: 'industriais', tech: 'factory', desc: 'Produção em série de peças, eletrônicos, células, filtros e bobinas.',
    cost: { bricks: 14, plates: 14, parts: 8, electronics: 4 }, time: 38, radius: 3.8, height: 4, use: 9,
    recipes: [
      R('k_parts', 'Peças mecânicas', 6, { plates: 1 }, { parts: 2 }),
      R('k_pipes', 'Tubulações', 6, { plates: 1 }, { pipes: 2 }),
      R('k_elec', 'Componentes eletrônicos', 7, { copper: 1, silicon: 1 }, { electronics: 2 }),
      R('k_cells', 'Células fotovoltaicas', 8, { silicon: 2, glass: 1 }, { solarcell: 2 }, { tech: 'solar' }),
      R('k_filter', 'Filtros atmosféricos', 9, { fiber: 2, polymer: 1 }, { filter: 2 }, { tech: 'air' }),
      R('k_magnet', 'Componentes magnéticos', 11, { copper: 2, alloy: 1 }, { magnet: 2 }, { tech: 'magnetism' }),
    ] },
  { id: 'refinery', name: 'Refinaria', cat: 'industriais', tech: 'refining', desc: 'Extrai polímeros do carvão ou de fibras vegetais.',
    cost: { plates: 14, pipes: 10, parts: 6, bricks: 8 }, time: 36, radius: 3.4, height: 5.2, use: 9,
    recipes: [
      R('r_poly', 'Polímeros de carvão', 8, { coal: 2, rawWater: 1 }, { polymer: 2 }),
      R('r_bio', 'Biopolímeros', 10, { fiber: 4, water: 1 }, { polymer: 2 }, { desc: 'Sem queimar nada.' }),
    ] },
  { id: 'batteryPlant', name: 'Fábrica de baterias', cat: 'industriais', tech: 'batteries', desc: 'Baterias e, com cristais, núcleos de energia.',
    cost: { plates: 12, bricks: 10, electronics: 6, parts: 6 }, time: 34, radius: 3.2, height: 3.6, use: 8,
    recipes: [
      R('b_bat', 'Baterias', 9, { copper: 1, aluminum: 2 }, { battery: 2 }),
      R('b_core', 'Núcleos de energia', 18, { crystal: 3, battery: 1, magnet: 1 }, { core: 1 }, { tech: 'cores' }),
    ] },
  { id: 'powerPlant', name: 'Central de energia', cat: 'industriais', tech: 'geothermal', desc: 'Turbina geotérmica: energia constante, dia e noite, sem combustível.',
    cost: { plates: 24, pipes: 16, bricks: 16, electronics: 8, parts: 10 }, time: 48, radius: 4, height: 5.4, gen: 60, genKind: 'steady', warm: 24, hint: 'A até 45 m de um vulcão, gera 50% mais.' },

  { id: 'purifier', name: 'Estação de purificação de água', cat: 'ambientais', tech: 'waterTech', desc: 'Transforma água contaminada em água limpa e recupera os aquíferos.',
    cost: { plates: 10, pipes: 10, glass: 6, electronics: 3 }, time: 32, radius: 3.2, height: 3.8, use: 8,
    recipes: [
      R('p_clean', 'Purificar água bruta', 8, { rawWater: 5 }, { water: 4 }, { env: { waterQ: 1.5 } }),
      R('p_salt', 'Dessalinizar o oceano', 8, {}, { water: 5 }, { env: { waterQ: 1.1 }, tech: 'oceans', minHydro: 45, desc: 'Exige oceanos em recuperação.' }),
    ] },
  { id: 'airPurifier', name: 'Purificador atmosférico', cat: 'ambientais', tech: 'air', desc: 'Suga poeira e gases tóxicos e devolve ar limpo. Consome filtros.',
    cost: { plates: 14, parts: 6, electronics: 5, filter: 4 }, time: 36, radius: 3.2, height: 7, use: 10,
    recipes: [R('a_clean', 'Filtrar a atmosfera', 45, { filter: 1 }, {}, { env: { air: 1.8 } })] },
  { id: 'o2gen', name: 'Gerador de oxigênio', cat: 'ambientais', tech: 'oxygen', desc: 'Eletrólise em larga escala. Rende pouco enquanto a pressão for baixa.',
    cost: { plates: 14, pipes: 10, glass: 8, electronics: 5 }, time: 36, radius: 3.2, height: 5.4, use: 12,
    recipes: [R('o_split', 'Produzir oxigênio', 16, { water: 3 }, {}, { env: { o2: 0.42, press: 0.4 } })] },
  { id: 'soilStation', name: 'Estação de recuperação do solo', cat: 'ambientais', tech: 'soil', desc: 'Descontamina e fertiliza a terra ao redor. É daqui que o verde parte.',
    cost: { planks: 12, plates: 8, pipes: 6, electronics: 3 }, time: 32, radius: 3, height: 3.8, use: 6, heal: 19,
    recipes: [R('t_soil', 'Regenerar o solo', 18, { compost: 1, water: 2 }, {}, { env: { soil: 1.1 }, veg: 0.5 })] },
  { id: 'mangrove', name: 'Viveiro de mangue', cat: 'ambientais', tech: 'wetlands', water: 'coast', desc: 'Mudas que gostam de lama e sal. A mata se espalha pela costa, vira berçário de peixes e segura a cheia antes que ela chegue às casas.',
    cost: { wood: 10, soil: 14, seeds: 12 }, time: 22, radius: 1.8, height: 2.6, heal: 14, decor: 6, recipes: [R('m_nurse', 'Berçário', 46, {}, { food: 3, fiber: 2 }, { desc: 'Caranguejos, ostras e fibras. Rende conforme a mata cresce.' })], hint: 'Fica na beira do mar. Leva uns dez minutos para fechar.' },
  { id: 'composter', name: 'Composteira', cat: 'ambientais', tech: 'soil', desc: 'Fibras e terra viram composto orgânico. Não usa energia.',
    cost: { wood: 14, planks: 6 }, time: 14, radius: 2, height: 1.8, recipes: [R('q_comp', 'Compostar', 12, { fiber: 3, soil: 2 }, { compost: 3 }), R('q_wood', 'Compostar madeira', 14, { wood: 2, soil: 2 }, { compost: 3 })] },
  { id: 'viveiro', name: 'Viveiro', cat: 'ambientais', tech: 'paleo', unique: true, desc: 'Estuda fósseis, choca ovos impossíveis e cria os filhotes até a hora de soltar. É o único prédio que o museu inveja.',
    cost: { glass: 14, plates: 10, planks: 8, electronics: 6 }, time: 44, radius: 3.4, height: 4, use: 8 },
  { id: 'hive', name: 'Colmeias', cat: 'ambientais', tech: 'bees', desc: 'Caixas de abelhas mansas. Dão mel, espalham flores e aumentam a colheita dos campos e estufas em volta.',
    cost: { planks: 10, fiber: 8, seeds: 4 }, time: 14, radius: 1.8, height: 1.8, heal: 10, pollen: 22, hint: 'Cada colmeia rende 25% a mais nos cultivos a até 22 m, somando no máximo 50%.',
    recipes: [R('bee_honey', 'Juntar mel', 34, {}, { honey: 3 }, { veg: 0.72, env: { bio: 0.06 } })] },
  { id: 'greenhouse', name: 'Estufa', cat: 'ambientais', tech: 'greenhouse', desc: 'Alimento, fibras e sementes o ano todo, sem depender do clima nem de colonos.',
    cost: { glass: 14, plates: 6, pipes: 5, soil: 10 }, time: 30, radius: 3.4, height: 3.8, use: 6, heal: 7,
    recipes: [
      R('g_food', 'Horta', 26, { water: 3 }, { food: 6, seeds: 3, fiber: 3 }),
      R('g_fiber', 'Fibras e sementes', 24, { water: 3 }, { fiber: 9, seeds: 4 }),
    ] },
  { id: 'reforest', name: 'Centro de reflorestamento', cat: 'ambientais', tech: 'reforest', desc: 'Drones semeiam sem parar. Escolha a sucessão: gramíneas, arbustos, árvores, mata nativa.',
    cost: { planks: 20, plates: 10, glass: 8, electronics: 5 }, time: 38, radius: 3.4, height: 4.4, use: 8, heal: 25,
    recipes: [
      R('v_grass', 'Gramíneas pioneiras', 14, { seeds: 2, water: 2 }, {}, { env: { soil: 0.35 }, veg: 0.5 }),
      R('v_shrub', 'Arbustos e flores', 16, { seeds: 3, water: 2 }, { fiber: 2 }, { env: { soil: 0.35, bio: 0.25 }, veg: 0.72, tech: 'reforest' }),
      R('v_tree', 'Bosque', 20, { seeds: 4, water: 3, compost: 1 }, { wood: 3 }, { env: { soil: 0.45, bio: 0.45, o2: 0.05 }, veg: 0.92, tech: 'terraform' }),
      R('v_native', 'Mata nativa', 24, { seeds: 5, water: 4, compost: 2 }, { wood: 4, fiber: 3 }, { env: { soil: 0.6, bio: 0.8, o2: 0.08 }, veg: 1, tech: 'balance' }),
    ] },
  { id: 'tempControl', name: 'Controle de temperatura', cat: 'ambientais', tech: 'thermal', desc: 'Estabiliza o clima ao redor e alivia o calor de quem trabalha perto.',
    cost: { plates: 14, pipes: 12, electronics: 6, polymer: 4 }, time: 34, radius: 3, height: 5.4, use: 14, cooling: 26, warm: 30,
    recipes: [R('h_cool', 'Regular temperatura', 20, { water: 1 }, {}, { env: { cool: 11 } })] },
  { id: 'carbon', name: 'Captura de carbono', cat: 'ambientais', tech: 'carbon', desc: 'Arranca CO₂ do ar e o devolve como carvão sólido. Reverte o efeito estufa.',
    cost: { plates: 16, pipes: 8, filter: 4, electronics: 6 }, time: 38, radius: 3.4, height: 5.8, use: 12,
    recipes: [R('x_co2', 'Capturar CO₂', 24, {}, { coal: 2 }, { env: { air: 0.9, cool: 9 } })] },
  { id: 'condenser', name: 'Estação de condensação', cat: 'ambientais', tech: 'condensation', desc: 'Puxa vapor da atmosfera. Enche reservatórios e, aos poucos, lagos e mares.',
    cost: { plates: 14, pipes: 12, electronics: 5, glass: 4 }, time: 36, radius: 3.4, height: 5.6, use: 11,
    recipes: [R('n_cond', 'Condensar vapor', 8, {}, { rawWater: 6 }, { env: { hydro: 1.3 } })] },
  { id: 'tank', name: 'Reservatório', cat: 'ambientais', tech: 'storage', desc: 'Guarda água potável e bruta.',
    cost: { planks: 10, plates: 6 }, time: 18, radius: 2.2, height: 3.6, capFluid: 160, maxLevel: 3 },

  { id: 'magGen', name: 'Gerador de campo magnético', cat: 'avancadas', tech: 'magnetism', desc: 'Refaz o escudo do planeta. Sem ele, a atmosfera continua escapando.',
    cost: { alloy: 14, magnet: 10, electronics: 10, plates: 16 }, time: 60, radius: 4.4, height: 7.4, use: 28,
    recipes: [R('mg', 'Sustentar campo', 20, {}, {}, { env: { mag: 2 } })] },
  { id: 'atmoCore', name: 'Núcleo de estabilização atmosférica', cat: 'avancadas', tech: 'atmosphere', desc: 'Repõe gases e segura a pressão. Só funciona bem com o campo magnético ativo.',
    cost: { alloy: 16, polymer: 10, filter: 8, core: 1, electronics: 10 }, time: 66, radius: 4.4, height: 8, use: 32,
    recipes: [R('ac', 'Estabilizar atmosfera', 30, { filter: 1 }, {}, { env: { press: 2.6, air: 1.4, o2: 0.16 } })] },
  { id: 'terraTower', name: 'Torre de terraformação', cat: 'avancadas', tech: 'terraform', desc: 'Regenera solo e vegetação em uma área enorme.',
    cost: { alloy: 14, electronics: 10, core: 1, solarcell: 8, pipes: 10 }, time: 64, radius: 4, height: 10, use: 30, heal: 46,
    recipes: [R('tt', 'Terraformar', 24, { compost: 2, water: 3 }, {}, { env: { soil: 1.7, hydro: 0.3, waterQ: 0.35, bio: 0.25 }, veg: 0.92 })] },
  { id: 'fusion', name: 'Reator de fusão', cat: 'avancadas', tech: 'fusion', desc: 'Uma estrela dentro de um anel. Consome cristais ou água em quantidade mínima.',
    cost: { alloy: 18, magnet: 10, core: 2, electronics: 12 }, time: 70, radius: 4.4, height: 6, gen: 180, genKind: 'fusion', fuel: [{ res: 'water', secs: 14 }], warm: 30 },
  { id: 'climate', name: 'Estação de controle climático', cat: 'avancadas', tech: 'climate', desc: 'Semeia nuvens e distribui a chuva. Enfraquece tempestades e ondas de calor.',
    cost: { alloy: 12, polymer: 10, solarcell: 8, electronics: 8, core: 1 }, time: 60, radius: 4, height: 9, use: 24, cooling: 40, warm: 40,
    recipes: [R('cl', 'Conduzir o clima', 22, { water: 2 }, {}, { env: { cool: 26, hydro: 1.1, waterQ: 0.4 } })] },
  { id: 'bioCenter', name: 'Centro de recuperação biológica', cat: 'avancadas', tech: 'species', desc: 'Traz de volta as espécies preservadas na Arca, das menores às maiores.',
    cost: { alloy: 10, glass: 16, polymer: 8, electronics: 12 }, time: 60, radius: 4.4, height: 5.4, use: 18, heal: 14,
    recipes: [
      R('sp_insect', 'Reintroduzir polinizadores', 40, { food: 6, seeds: 6, water: 6 }, {}, { species: 'insect', env: { bio: 0.3 } }),
      R('sp_bird', 'Reintroduzir aves', 48, { food: 12, seeds: 10, water: 8 }, {}, { species: 'bird', env: { bio: 0.3 } }),
      R('sp_hare', 'Reintroduzir lebres-da-duna', 52, { food: 14, fiber: 8, water: 10 }, {}, { species: 'hare', env: { bio: 0.3 } }),
      R('sp_fish', 'Reintroduzir peixes', 52, { food: 14, water: 18 }, {}, { species: 'fish', env: { bio: 0.3 } }),
      R('sp_deer', 'Reintroduzir cervos-âmbar', 60, { food: 20, fiber: 12, water: 14 }, {}, { species: 'deer', env: { bio: 0.4 } }),
    ] },
  { id: 'launchPad', name: 'Plataforma de lançamento', cat: 'avancadas', tech: 'rocketry', unique: true, maxLevel: 2, desc: 'Monta, abastece e lança foguetes: satélites, rebocadores e, no nível 2, os módulos da estação espacial.',
    cost: { plates: 24, bricks: 24, pipes: 10, electronics: 8 }, time: 50, radius: 4.2, height: 8.4, use: 9, hint: 'A água vira combustível com a energia da rede.' },
  { id: 'observatory', name: 'Observatório', cat: 'avancadas', tech: 'astronomy', unique: true, maxLevel: 1, desc: 'A cúpula se abre quando escurece. Procure as constelações antigas, dê nome às estrelas, à lua e ao cometa, e descubra quais pontos de luz são gente.',
    cost: { bricks: 16, glass: 12, electronics: 6, parts: 6 }, time: 40, radius: 3, height: 5.6, use: 3, decor: 3, hint: 'Cada constelação encontrada acelera a pesquisa em 3%.' },
  { id: 'relay', name: 'Antena interplanetária', cat: 'avancadas', tech: 'deepradio', unique: true, maxLevel: 1, desc: 'Fala com as outras três colônias. Compre o que falta, venda o que sobra e atenda pedidos de ajuda. O cargueiro pousa aqui ao lado.',
    cost: { plates: 18, copper: 14, electronics: 8, parts: 6 }, time: 40, radius: 3, height: 7.6, use: 6, on: true, hint: 'Sozinha, ela acha cada colônia em alguns minutos. Pelo Observatório é mais rápido.' },
  { id: 'planetCore', name: 'Núcleo planetário de restauração', cat: 'avancadas', tech: 'planetCore', unique: true, maxLevel: 1, desc: 'Sincroniza todos os sistemas do planeta. Ligado cedo demais, mata. Ligado na hora certa, acorda um mundo.',
    cost: { alloy: 28, core: 3, magnet: 12, electronics: 20, glass: 16, polymer: 14 }, time: 100, radius: 5.6, height: 11, use: 60, heal: 60,
    recipes: [R('pc', 'Sincronizar o planeta', 90, {}, {}, { env: {} })] },

  { id: 'generator', name: 'Gerador simples', cat: 'basicas', desc: 'Queima madeira ou carvão. Resolve a noite de hoje, não o problema de amanhã.',
    cost: { wood: 14, stone: 14, parts: 2 }, time: 18, radius: 2.1, height: 3, gen: 14, genKind: 'fuel', fuel: [{ res: 'coal', secs: 34 }, { res: 'wood', secs: 17 }], warm: 8, hint: 'As peças podem vir da sucata perto da cápsula.' },
  { id: 'solar', name: 'Painel solar', cat: 'logistica', tech: 'solar', desc: 'Energia limpa durante o dia. Tempestades de areia derrubam o rendimento.',
    cost: { plates: 4, glass: 6, electronics: 3 }, time: 18, radius: 2.4, height: 3, gen: 15, genKind: 'sun' },
  { id: 'wind', name: 'Turbina eólica', cat: 'logistica', tech: 'wind', desc: 'Rende mais com vento forte, inclusive à noite e em tempestades.',
    cost: { plates: 8, parts: 6, electronics: 2 }, time: 24, radius: 1.8, height: 10, gen: 13, genKind: 'wind', hint: 'Procure os lugares altos e a beira do mar. Dê espaço: turbinas coladas roubam o vento uma da outra.' },
  { id: 'windBig', name: 'Aerogerador gigante', cat: 'logistica', tech: 'windfarm', offshore: true, desc: 'Três pás de onze metros. Vale por três turbinas comuns e pode ficar no mar raso, onde o vento não encontra nada pela frente.',
    cost: { plates: 18, parts: 12, electronics: 6 }, time: 44, radius: 2.4, height: 21, gen: 42, genKind: 'wind', hint: 'Três ou mais turbinas bem espaçadas formam um parque eólico e rendem até 24% mais.' },
  { id: 'geyserPlant', name: 'Usina do gêiser', cat: 'logistica', tech: 'hotsprings', desc: 'Um capacete de aço sobre o vapor. Energia dia e noite, com um empurrão a mais a cada jato.',
    cost: { pipes: 12, plates: 10, parts: 6, electronics: 3 }, time: 36, radius: 2.4, height: 4, gen: 34, genKind: 'steady' },
  { id: 'waterWheel', name: "Roda d'água", cat: 'logistica', tech: 'hydro', water: 'river', desc: 'O rio empurra, a roda gira. Energia dia e noite, enquanto houver correnteza.',
    cost: { planks: 14, parts: 4, stone: 8 }, time: 20, radius: 2, height: 3.8, gen: 11, genKind: 'water', hint: 'Fica na margem de um rio. Só gira quando a água chega.' },
  { id: 'canoeDock', name: 'Atracadouro de canoas', cat: 'logistica', tech: 'wetlands', water: 'river', unique: true, maxLevel: 3, desc: 'Uma canoa para descer as corredeiras e uma balsa que recolhe materiais nas margens, sem ninguém carregar nada.',
    cost: { planks: 16, fiber: 10, parts: 2 }, time: 24, radius: 2.2, height: 2.4, decor: 4, hint: 'Fica na margem do rio da vila. A balsa trabalha sozinha quando o rio enche.' },
  { id: 'hydro', name: 'Usina da cachoeira', cat: 'logistica', tech: 'hydro', water: 'fall', desc: 'Um tubo desvia parte da queda e devolve logo abaixo. A cachoeira continua inteira, e a turbina não para nunca.',
    cost: { plates: 16, pipes: 14, bricks: 12, electronics: 6 }, time: 44, radius: 2.6, height: 4.4, gen: 46, genKind: 'water', hint: 'Fica a até 12 m de uma cachoeira. Quedas mais altas geram mais.' },
  { id: 'cableStation', name: 'Estação de teleférico', cat: 'logistica', tech: 'cableway', desc: 'Ligue duas estações: as cabines levam gente e carga por cima de rios, penhascos e mar. Longe da vila, a estação também recebe materiais, como um depósito.',
    cost: { planks: 12, plates: 10, parts: 8 }, time: 30, radius: 2.4, height: 7, use: 4, maxLevel: 1, hint: 'Construa duas e use "Ligar cabo". Alcance de 130 m.' },
  { id: 'balloonPad', name: 'Campo de balões', cat: 'logistica', tech: 'balloon', desc: 'Um balão tripulado que voa devagar, revela o mapa e pousa onde ninguém chega a pé. Queima lenha.',
    cost: { fiber: 34, planks: 16, parts: 4 }, time: 30, radius: 3.4, height: 9, maxLevel: 2, hint: 'No nível 2 leva mais uma pessoa e o dobro da carga.' },
  { id: 'bank', name: 'Banco de baterias', cat: 'logistica', tech: 'batteries', desc: 'Guarda o excedente do dia para a noite.',
    cost: { plates: 6, battery: 6, electronics: 2 }, time: 18, radius: 1.9, height: 2.4, storeKJ: 3200 },
  { id: 'pylon', name: 'Torre de transmissão', cat: 'logistica', desc: 'Estende a rede elétrica a locais distantes.',
    cost: { wood: 8, stone: 4 }, time: 8, radius: 1, height: 6, maxLevel: 1 },
  { id: 'droneHub', name: 'Estação de drones', cat: 'logistica', tech: 'drones', desc: 'Três drones assumem os transportes da colônia.',
    cost: { plates: 12, electronics: 10, battery: 6, polymer: 4, solarcell: 4 }, time: 40, radius: 3, height: 3.4, use: 10, drones: 3 },
  { id: 'shieldTower', name: 'Torre de proteção', cat: 'logistica', tech: 'shielding', desc: 'Cúpula que desvia poeira, raios e pequenos meteoritos. Torres próximas se unem em uma só cúpula, maior e mais forte a cada torre.',
    cost: { plates: 10, electronics: 5, parts: 4 }, time: 26, radius: 1.8, height: 6.4, use: 6, shield: 28 },

  { id: 'harbor', name: 'Porto', cat: 'logistica', tech: 'sailing', desc: 'Um barco por nível, com função escolhida por você: pescar, visitar ilhas ou limpar a água.',
    cost: { planks: 24, plates: 8, parts: 8, fiber: 10 }, time: 40, radius: 3.2, height: 4, use: 3, boats: 1, maxLevel: 3, hint: 'Precisa ficar na margem de água funda.' },
  { id: 'robotBay', name: 'Oficina de robôs', cat: 'logistica', tech: 'robots', desc: 'Monta robôs ajudantes e recarrega as baterias deles. Você escolhe a função de cada um: carregar, plantar, consertar, construir ou coletar.',
    cost: { plates: 14, bricks: 10, electronics: 8, parts: 8 }, time: 38, radius: 3.3, height: 4.2, use: 7, maxLevel: 3, hint: 'Três robôs no nível 1, dois a mais por nível.',
    recipes: [R('rb_make', 'Montar robô', 34, ROBOT_COST, {}, { robot: true })] },
  { id: 'seismo', name: 'Estação sismológica', cat: 'ambientais', tech: 'geology', desc: 'Escuta os vulcões a até 75 m: avisa bem antes, diz o tamanho da erupção e solta a pressão aos poucos por um poço de alívio.',
    cost: { plates: 10, pipes: 8, electronics: 6, bricks: 6 }, time: 30, radius: 2.6, height: 5.2, use: 7, maxLevel: 1, hint: 'Com o poço ligado, a erupção nunca chega a ser forte.',
    recipes: [R('sm_vent', 'Aliviar a pressão', 24, { water: 1 }, {})] },
  { id: 'brazier', name: 'Braseiro de degelo', cat: 'ambientais', ice: true, desc: 'Queima madeira ou carvão dia e noite. Derrete o gelo em volta e aquece quem trabalha perto, sem depender de rede elétrica.',
    cost: { stone: 14, wood: 10 }, time: 12, radius: 1.7, height: 2.6, gen: 1.5, genKind: 'fuel', always: true, fuel: [{ res: 'coal', secs: 58 }, { res: 'wood', secs: 30 }], warm: 17, cooling: 15, maxLevel: 2 },
  { id: 'heatTower', name: 'Torre de degelo', cat: 'ambientais', tech: 'smelting', ice: true, desc: 'Serpentinas quentes enterradas no permafrost. Abre um grande círculo de terra úmida e ajuda a aquecer o planeta.',
    cost: { bricks: 12, plates: 8, pipes: 4, parts: 4 }, time: 30, radius: 2.8, height: 6.4, use: 9, warm: 34, cooling: 28,
    recipes: [R('hw', 'Aquecer o solo', 20, {}, {}, { env: { cool: 7 } })] },
  { id: 'sunMirror', name: 'Refletor solar', cat: 'avancadas', tech: 'mirrors', ice: true, desc: 'Conversa com os espelhos antigos em órbita e aponta um deles para cá. É daqui que o calor volta para o planeta inteiro.',
    cost: { alloy: 10, glass: 18, solarcell: 8, electronics: 10 }, time: 56, radius: 4, height: 7.6, use: 20, warm: 52, cooling: 40,
    recipes: [R('sm', 'Apontar o espelho', 22, {}, {}, { env: { cool: 30 } })] },

  { id: 'path', name: 'Caminho de pedra', cat: 'decoracao', desc: 'Toque em um ponto e depois em outro: o caminho se completa sozinho. Quem anda sobre ele vai 30% mais rápido.',
    cost: { stone: 1 }, time: 1, radius: 0.95, height: 0.2, decor: 0.25, maxLevel: 1, hint: 'Uma pedra por laje. Toque em uma laje para retirar.' },
  { id: 'garden', name: 'Canteiro de flores', cat: 'decoracao', desc: 'Terra boa, pedras em volta e flores que alguém rega sem ninguém pedir.',
    cost: { soil: 4, seeds: 2, stone: 3 }, time: 6, radius: 1.3, height: 0.8, decor: 4, maxLevel: 1 },
  { id: 'bench', name: 'Banco de praça', cat: 'decoracao', desc: 'Um lugar para sentar que não é uma caixa de peças.',
    cost: { planks: 3, stone: 1 }, time: 5, radius: 1.1, height: 0.9, decor: 3, maxLevel: 1 },
  { id: 'lamp', name: 'Poste de luz', cat: 'decoracao', desc: 'Acende sozinho ao anoitecer. A vila deixa de sumir no escuro.',
    cost: { planks: 2, glass: 1, parts: 1 }, time: 6, radius: 0.7, height: 3.4, use: 0.2, decor: 3, maxLevel: 1 },
  { id: 'banner', name: 'Mastro da colônia', cat: 'decoracao', desc: 'Uma bandeira costurada com sobras de paraquedas.',
    cost: { wood: 5, fiber: 6 }, time: 6, radius: 0.8, height: 5.2, decor: 4, maxLevel: 1 },
  { id: 'statue', name: 'Estátua dos pioneiros', cat: 'decoracao', desc: 'Duas pessoas, uma pá e uma muda. As proporções são discutíveis, o orgulho não.',
    cost: { stone: 24, plates: 4 }, time: 20, radius: 1.8, height: 4.6, decor: 9, maxLevel: 1 },
  { id: 'fountain', name: 'Fonte', cat: 'decoracao', tech: 'waterTech', desc: 'Água limpa correndo à toa, no melhor sentido. Aves e borboletas passam por aqui.',
    cost: { bricks: 12, pipes: 4, glass: 2, water: 10 }, time: 18, radius: 2.1, height: 2.6, use: 0.6, decor: 10, maxLevel: 1 },
  { id: 'playground', name: 'Parquinho', cat: 'decoracao', desc: 'Balanço, escorregador e uma caixa de areia. A areia é o que mais tem.',
    cost: { planks: 10, parts: 3, sand: 6 }, time: 16, radius: 2.3, height: 2.6, decor: 8, maxLevel: 1, hint: 'As crianças vêm brincar aqui.' },
  { id: 'moonLamp', name: 'Lanterna lunar', cat: 'decoracao', tech: 'lunar', desc: 'Um cristal de selenita num pedestal. Bebe luz de dia e brilha a noite inteira, sem gastar energia.',
    cost: { selenite: 2, stone: 4 }, time: 8, radius: 0.8, height: 2.4, decor: 7, maxLevel: 1 },
  { id: 'skyStone', name: 'Pedra do céu', cat: 'decoracao', tech: 'asteroids', desc: 'Um pedaço de asteroide num pedestal, com veios de irídio. Todo mundo passa a mão nele quando está pensando.',
    cost: { iridium: 2, stone: 8, bricks: 4 }, time: 14, radius: 1.5, height: 2.4, decor: 13, maxLevel: 1 },
  { id: 'starGarden', name: 'Jardim das estrelas', cat: 'decoracao', tech: 'astronomy', desc: 'Flores regadas com poeira de cometa. Acendem quando escurece, e ninguém sabe explicar por quê.',
    cost: { stardust: 2, seeds: 6, stone: 6 }, time: 14, radius: 1.8, height: 1.4, decor: 12, maxLevel: 1 },
  { id: 'pergola', name: 'Pérgola da Jacira', cat: 'decoracao', gift: 'eden', desc: 'Projeto de EDEN-01: madeira, trepadeira e sombra. O manual tem uma folha só: "ponha uma mesa embaixo".',
    cost: { planks: 14, seeds: 6, fiber: 6 }, time: 16, radius: 2.1, height: 3, decor: 12, maxLevel: 1 },
  { id: 'teapot', name: 'Tanque-cafeteira', cat: 'decoracao', gift: 'nexus', desc: 'Projeto de NEXUS-07: um tanque de guerra que agora só dispara café. O canhão é o bico.',
    cost: { plates: 10, parts: 6, water: 10 }, time: 18, radius: 2, height: 2.6, decor: 12, maxLevel: 1 },
  { id: 'chime', name: 'Cristais que cantam', cat: 'decoracao', gift: 'helios', desc: 'Projeto de HELIOS-09: lâminas de cristal que o vento toca. Desafinam ao meio-dia e se acertam à tarde.',
    cost: { crystal: 3, glass: 6, pipes: 2 }, time: 16, radius: 1.5, height: 3.6, decor: 12, maxLevel: 1 },
  { id: 'sauna', name: 'Sauna da Vó Runa', cat: 'decoracao', gift: 'boreas', desc: 'Projeto de BOREAS-12: pedra quente, banco de madeira e uma placa: "deixe as botas e os problemas aqui fora".',
    cost: { planks: 16, stone: 10, coal: 6 }, time: 18, radius: 2, height: 3, decor: 12, maxLevel: 1 },
];

export const BUILDINGS = Object.fromEntries(list.map((b) => [b.id, b])) as Record<BId, BDef>;
export const BUILD_ORDER = list.filter((b) => !b.noBuild).map((b) => b.id);
export const RECIPES: Record<string, Recipe> = Object.fromEntries(list.flatMap((b) => b.recipes ?? []).map((x) => [x.id, x]));

/** Alcance de ligação da rede elétrica, em unidades entre bordas. */
export const linkRange = (id: BId) => (id === 'pylon' ? 34 : 17);
export const upgradeCost = (d: BDef, level: number): Bag => {
  const k = level === 1 ? 0.6 : 1;
  const out: Bag = {};
  for (const [r, n] of Object.entries(d.cost) as [ResId, number][]) if (n * k >= 1) out[r] = Math.ceil(n * k);
  if (level === 1) out.parts = (out.parts ?? 0) + 4;
  else { out.electronics = (out.electronics ?? 0) + 6; out.alloy = (out.alloy ?? 0) + 3; }
  return out;
};
export const levelSpeed = (level: number) => 1 + (level - 1) * 0.5;
export const levelPower = (level: number) => 1 + (level - 1) * 0.3;
