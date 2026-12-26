export type ResId =
  | 'wood' | 'stone' | 'sand' | 'rawWater' | 'water' | 'soil' | 'fiber' | 'seeds'
  | 'iron' | 'copper' | 'aluminum' | 'silicon' | 'coal' | 'crystal'
  | 'planks' | 'bricks' | 'plates' | 'electronics' | 'glass' | 'parts' | 'battery' | 'pipes'
  | 'polymer' | 'alloy' | 'solarcell' | 'magnet' | 'filter' | 'core'
  | 'food' | 'compost' | 'honey' | 'selenite' | 'stardust' | 'iridium';

export type ResCat = 'natural' | 'mineral' | 'processado' | 'avancado' | 'vital';
export type Bag = Partial<Record<ResId, number>>;

export interface ResDef {
  id: ResId; name: string; cat: ResCat;
  /** Peso por unidade (kg): limita o que cada colono carrega. */
  kg: number;
  store: 'solid' | 'fluid';
  color: string; desc: string;
}

const r = (id: ResId, name: string, cat: ResCat, kg: number, color: string, desc: string, store: 'solid' | 'fluid' = 'solid'): ResDef =>
  ({ id, name, cat, kg, color, desc, store });

export const RESOURCES: Record<ResId, ResDef> = {
  water: r('water', 'Água potável', 'vital', 1, '#5cc8f2', 'Consumida pelos colonos, pelas plantações e por máquinas ambientais.', 'fluid'),
  food: r('food', 'Alimento', 'vital', 1, '#e9b44c', 'Mantém a equipe trabalhando e sustenta espécies reintroduzidas.'),
  honey: r('honey', 'Mel', 'vital', 1, '#f2a51f', 'Uma colherada na refeição: quem come trabalha 12% mais rápido por cinco minutos, e doentes saram antes.'),
  wood: r('wood', 'Madeira', 'natural', 2, '#a9744a', 'Retirada das árvores mortas. Combustível e matéria-prima das tábuas.'),
  stone: r('stone', 'Pedra', 'natural', 3, '#9a9a98', 'Base das fundações.'),
  sand: r('sand', 'Areia', 'natural', 2, '#dcc58f', 'Vira vidro na fundição.'),
  rawWater: r('rawWater', 'Água bruta', 'natural', 1, '#7f9a6a', 'Contaminada. Precisa ser purificada antes do consumo.', 'fluid'),
  soil: r('soil', 'Terra', 'natural', 2, '#7a5236', 'Usada em tijolos e na compostagem.'),
  fiber: r('fiber', 'Fibras vegetais', 'natural', 0.5, '#b9b06a', 'De arbustos secos. Tecidos, filtros e composto.'),
  seeds: r('seeds', 'Sementes', 'natural', 0.1, '#d9a066', 'Adormecidas no solo morto. Tudo recomeça por elas.'),
  iron: r('iron', 'Minério de ferro', 'mineral', 3, '#b5654a', 'Fundido em placas metálicas.'),
  copper: r('copper', 'Cobre', 'mineral', 3, '#d98a4e', 'Condutor dos componentes eletrônicos e magnéticos.'),
  aluminum: r('aluminum', 'Alumínio', 'mineral', 2, '#c3ccd4', 'Leve. Baterias e ligas especiais.'),
  silicon: r('silicon', 'Silício', 'mineral', 2, '#8d93b8', 'Circuitos e células fotovoltaicas.'),
  coal: r('coal', 'Carvão', 'mineral', 2, '#4a4a50', 'Calor para a fundição. O mesmo que queimou este mundo.'),
  crystal: r('crystal', 'Cristais energéticos', 'mineral', 1, '#a98bff', 'Raros e distantes. Coração dos núcleos de energia.'),
  planks: r('planks', 'Tábuas', 'processado', 2, '#cf9a62', 'Estrutura das construções básicas.'),
  bricks: r('bricks', 'Tijolos', 'processado', 3, '#c0694a', 'Paredes que resistem ao calor.'),
  plates: r('plates', 'Placas metálicas', 'processado', 3, '#aab6c0', 'Estrutura industrial.'),
  electronics: r('electronics', 'Componentes eletrônicos', 'processado', 0.5, '#58c48a', 'Controle de máquinas e pesquisa.'),
  glass: r('glass', 'Vidro', 'processado', 2, '#a6e3e9', 'Estufas, painéis e laboratórios.'),
  parts: r('parts', 'Peças mecânicas', 'processado', 2, '#8f9aa5', 'Engrenagens, eixos e motores.'),
  battery: r('battery', 'Baterias', 'processado', 2, '#e6d84a', 'Guardam a energia do dia para a noite.'),
  pipes: r('pipes', 'Tubulações', 'processado', 2, '#7fb0c9', 'Conduzem água e gases.'),
  polymer: r('polymer', 'Polímeros', 'avancado', 1, '#e58fb5', 'Vedação, isolamento e membranas.'),
  alloy: r('alloy', 'Ligas especiais', 'avancado', 3, '#d3dbe6', 'Resistem a campos e temperaturas extremas.'),
  solarcell: r('solarcell', 'Células fotovoltaicas', 'avancado', 1, '#3f6fd8', 'Transformam luz em energia.'),
  magnet: r('magnet', 'Componentes magnéticos', 'avancado', 2, '#e0566f', 'Bobinas supercondutoras.'),
  filter: r('filter', 'Filtros atmosféricos', 'avancado', 1, '#dfe7df', 'Retêm partículas e gases tóxicos.'),
  core: r('core', 'Núcleos de energia', 'avancado', 4, '#7ef0d2', 'Energia densa e estável. Alimentam a engenharia planetária.'),
  selenite: r('selenite', 'Selenita', 'avancado', 1, '#cfe6ff', 'Cristal da lua. Guarda a luz do dia e devolve à noite. Só existe lá em cima.'),
  stardust: r('stardust', 'Poeira estelar', 'avancado', 0.5, '#ffd9f2', 'Trazida da cauda de um cometa. Tem os ingredientes de quase tudo, inclusive de nós.'),
  iridium: r('iridium', 'Irídio', 'avancado', 2, '#ffe6a3', 'Metal raro que só chega de asteroide. Não enferruja, não derrete e não tem pressa.'),
  compost: r('compost', 'Composto orgânico', 'processado', 1, '#5b4a2c', 'Devolve vida microbiana ao solo.'),
};
export const RES_IDS = Object.keys(RESOURCES) as ResId[];
export const CAT_NAMES: Record<ResCat, string> = {
  vital: 'Vitais', natural: 'Naturais', mineral: 'Minerais', processado: 'Processados', avancado: 'Avançados',
};
export const isFluid = (id: ResId) => RESOURCES[id].store === 'fluid';
