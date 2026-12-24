import type { V3 } from '../core/math';
import type { Bag, ResId } from '../data/resources';
import type { BId } from '../data/buildings';
import type { CampaignId, EventId, Line } from '../data/campaigns/types';

export type JobCat = 'build' | 'haul' | 'craft' | 'research' | 'farm' | 'gather' | 'repair';
export const JOB_NAMES: Record<JobCat, string> = {
  build: 'Construir', haul: 'Transportar', craft: 'Operar oficina', research: 'Pesquisar', farm: 'Cultivar', gather: 'Coletar', repair: 'Reparar',
};
export type TaskKind = 'move' | 'gather' | 'build' | 'haul' | 'collect' | 'operate' | 'research' | 'repair' | 'explore' | 'plant' | 'care' | 'deposit';

export interface Task {
  kind: TaskKind;
  /** Construção, jazida ou local alvo (id numérico) ou ponto de interesse (texto). */
  b?: number; node?: number; poi?: string; dir?: V3;
  bag?: Bag;
  phase: number; t: number;
  /** Ordem direta do jogador: tem precedência e repete até o fim. */
  order?: boolean;
}
export type NeedKey = 'food' | 'water' | 'energy' | 'rest' | 'temp';
export const NEED_NAMES: Record<NeedKey, string> = { food: 'Alimentação', water: 'Água', energy: 'Energia', rest: 'Descanso', temp: 'Temperatura corporal' };
export type SkillKey = 'build' | 'craft' | 'gather' | 'research' | 'farm';
export const SKILL_NAMES: Record<SkillKey, string> = { build: 'Construção', craft: 'Engenharia', gather: 'Coleta', research: 'Pesquisa', farm: 'Biologia' };

export interface Colonist {
  id: 'alex' | 'maya'; name: string; role: string;
  pos: V3; fwd: V3;
  needs: Record<NeedKey, number>;
  health: number;
  inv: Bag;
  task: Task | null; queue: Task[];
  prio: Record<JobCat, number>;
  xp: Record<SkillKey, number>;
  /** Animação corrente, lida pelo visual. */
  anim: 'idle' | 'walk' | 'chop' | 'mine' | 'dig' | 'build' | 'work' | 'plant' | 'carry' | 'rest' | 'down' | 'inspect';
  inside: number;
  down: number;
  idle: number;
  // transitório
  path?: V3[] | null; pathKey?: string; navV?: number; retry?: number;
}

export type BStatus = 'site' | 'ok' | 'idle' | 'paused' | 'noPower' | 'noInput' | 'full' | 'limit' | 'noDeposit' | 'noStaff' | 'cond' | 'broken' | 'done';
export interface Building {
  id: number; type: BId; dir: V3; rot: number; level: number;
  state: 'site' | 'active';
  progress: number;
  got: Bag; cost: Bag;
  /** Melhoria em andamento: a construção segue funcionando. */
  up?: { got: Bag; cost: Bag; progress: number };
  hp: number;
  recipe: string | null; paused: boolean; prio: 1 | 2 | 3;
  limit: number;
  in: Bag; out: Bag;
  cycle: number; busy: boolean;
  stage?: 'empty' | 'growing' | 'ready';
  node?: number;
  fuel?: number;
  heal: number; healMax: number;
  status: BStatus;
  pw: number; net: number;
  run: number;
}
export interface Link { id: number; kind: 'belt' | 'pipe'; from: number; to: number; pts: V3[]; len: number; acc: number; items: { res: ResId; s: number }[] }
export interface Drone { id: number; hub: number; pos: V3; alt: number; job: { kind: 'haul' | 'collect'; b: number; bag: Bag } | null; phase: number; t: number; cargo: Bag }
export interface NodeS { type: import('../data/campaigns/types').NodeType; dir: V3; cell: number; amount: number; max: number; marked: boolean; k: number }
export interface EnvState { temp: number; air: number; o2: number; press: number; mag: number; waterQ: number; hydro: number; soil: number; bio: number; rad: number; veg: number; cool: number }
export interface ActiveEvent { id: EventId; t: number; dur: number; warn: number; dir?: V3; hit?: number }
export interface Scene { poi: string; step: number; who: 'alex' | 'maya'; result?: { text: string; gain?: Bag; hurt?: number } }
export type PoiState = 'hidden' | 'signal' | 'known' | 'done';
export interface LogEntry { poi: string; place: string; title: string; author: string; text: string; t: number }

export interface GameState {
  v: 1; campaign: CampaignId; time: number; nextId: number; rng: number;
  stock: Record<ResId, number>;
  targets: Bag;
  colonists: Colonist[];
  buildings: Building[];
  links: Link[];
  drones: Drone[];
  nodes: NodeS[];
  flat: { d: V3; r: number; h: number }[];
  plants: { d: V3; r: number; s: number }[];
  env: EnvState;
  techs: string[]; research: { id: string; done: number; paid: boolean } | null; techQueue: string[];
  finds: string[];
  pois: Record<string, PoiState>;
  scene: Scene | null;
  logs: LogEntry[];
  mission: number; missionDone: boolean; goals: number[]; missionT: number;
  species: Record<string, number>;
  events: { active: ActiveEvent[]; next: number };
  seen: string[];
  stats: {
    gathered: Bag; produced: Bag; built: Partial<Record<BId, number>>; run: Partial<Record<BId, number>>;
    walked: number; maxKw: number; orbit: boolean; timeline: { t: number; what: string }[];
  };
  core: { on: boolean; wave: number };
  ended: boolean;
  history: Line[];
}

export interface SimEvents {
  toast: { kind: 'info' | 'good' | 'warn' | 'bad' | 'find'; text: string; dir?: V3; icon?: string };
  dialogue: { lines: Line[] };
  gained: { res: ResId; n: number; dir: V3 };
  hit: { dir: V3; kind: string };
  built: { b: Building };
  placed: { b: Building };
  removed: { b: Building };
  upgraded: { b: Building };
  linked: { l: Link };
  unlinked: { l: Link };
  nodeGone: { i: number };
  nodeBack: { i: number };
  tech: { id: string };
  find: { id: string };
  poi: { id: string; state: PoiState };
  scene: { scene: Scene | null };
  mission: { index: number; phase: 'start' | 'done' };
  event: { e: ActiveEvent; phase: 'warn' | 'start' | 'end' };
  strike: { dir: V3; kind: 'lightning' | 'meteor'; blocked: boolean };
  species: { id: string };
  coreOn: { dir: V3 };
  ended: object;
  cycle: { b: Building };
  terrain: object;
}
