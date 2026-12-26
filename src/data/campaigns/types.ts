import type { Bag, ResId } from '../resources';
import type { BId, EnvKey } from '../buildings';

export type CampaignId = 'eden' | 'nexus' | 'helios' | 'boreas';
export type Who = 'alex' | 'maya' | 'lia' | 'teo' | 'iris' | 'log' | 'jacira' | 'baltazar' | 'sefa' | 'runa';
export interface Line { who: Who; text: string; /** Escrito antes de partir: lido do diário de quem não está mais aqui. */ past?: true }

export type NodeType =
  | 'tree' | 'bush' | 'rock' | 'sand' | 'soil' | 'iron' | 'copper' | 'aluminum' | 'silicon' | 'coal' | 'crystal' | 'scrap' | 'puddle' | 'ice';

export interface PlanetGen {
  seed: number;
  /** Deslocamento do nível continental: maior = mais terra. */
  land: number;
  mountain: number;
  terrace: number;
  craters: number;
  /** Nível inicial da hidrosfera (0–100). */
  dryFloor: number;
}

export interface PlanetLook {
  dirtA: string; dirtB: string; rock: string; sand: string; seabed: string;
  grassA: string; grassB: string; forest: string; flower: string[];
  skyDead: string; skyAlive: string; dust: string; dustAmount: number;
  waterDead: string; waterAlive: string;
  sun: string; limbDead: string; limbAlive: string;
  /** Intensidade de manchas de contaminação luminosa (Nexus). */
  contam: number; contamColor: string;
}

export interface EnvSpec {
  init: Record<Exclude<EnvKey, 'rad'>, number>;
  tIdeal: number;
  /** Radiação de base (0–100) sem nenhuma proteção. */
  radBase: number;
  /** Oscilação térmica diária (°C) sem atmosfera. */
  swing: number;
  magDecay: number;
  pressLeak: number;
}

export interface Choice {
  label: string;
  need?: Bag;
  who?: 'alex' | 'maya';
  result: string;
  gain?: Bag;
  hurt?: number;
  discover?: string;
}
export interface PoiStep { text: string; choices: Choice[] }
export interface PoiDef {
  id: string; name: string; kind: 'pod' | 'mine' | 'ruins' | 'station' | 'lab' | 'military' | 'satellite' | 'vault' | 'complex' | 'lighthouse' | 'train' | 'school' | 'mirror' | 'reactor' | 'sleepers';
  bearing: number; dist: number;
  radius?: number;
  /** Segundos de investigação no local. */
  time: number;
  steps: PoiStep[];
  gain?: Bag;
  discover?: string[];
  log?: { title: string; author: string; text: string };
  after?: Line[];
  reveal?: string[];
  /** Sinal visível no mapa desde o início. */
  known?: boolean;
  needTech?: string;
  /** Zona perigosa: radiação ou calor por segundo de permanência. */
  hazard?: number;
  /** Preso no gelo: só se entra com o chão descongelado em volta ou com o planeta derretido até este ponto (0–100). */
  frozen?: number;
}

export type Objective =
  | { k: 'gather'; res: ResId; n: number }
  | { k: 'produce'; res: ResId; n: number }
  | { k: 'build'; id: BId; n: number }
  | { k: 'total'; n: number }
  | { k: 'tech'; id: string }
  | { k: 'explore'; id: string }
  | { k: 'env'; key: EnvKey; v: number }
  | { k: 'run'; id: BId; secs: number }
  | { k: 'links'; n: number }
  | { k: 'power'; kw: number }
  | { k: 'species'; n: number }
  | { k: 'level'; id: BId; n: number }
  | { k: 'thaw'; v: number }
  | { k: 'orbit' }
  | { k: 'core' };

export interface Mission {
  id: string; title: string; brief: string;
  goals: { o: Objective; text?: string }[];
  intro: Line[]; outro: Line[];
  reward?: Bag;
  tip?: string;
}

export type EventId = 'sandstorm' | 'heatwave' | 'lightning' | 'acid' | 'meteors' | 'flare' | 'leak' | 'blackout' | 'blizzard' | 'eruption' | 'flood';

export interface CampaignDef {
  id: CampaignId; name: string; difficulty: 'Fácil' | 'Normal' | 'Difícil';
  tagline: string; story: string; objective: string;
  traits: string[];
  status: string;
  gen: PlanetGen; look: PlanetLook; env: EnvSpec;
  nodes: { near: Partial<Record<NodeType, number>>; far: Partial<Record<NodeType, number>>; amount: number };
  start: Bag;
  pois: PoiDef[];
  missions: Mission[];
  events: { pool: { id: EventId; w: number }[]; first: number; every: [number, number]; power: number };
  intro: Line[];
  chatter: { when: string; lines: Line[] }[];
  ending: { title: string; text: string[]; next: string };
  needsRate: number;
  /** Vulcões ativos no continente da base. */
  volcanoes: number;
  /** Mundo congelado: neve e gelo cobrem tudo até o calor voltar. */
  ice?: boolean;
}
