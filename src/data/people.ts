import type { JobCat, SkillKey } from '../sim/state';
import type { Bag } from './resources';
import type { Fit } from './clothes';

/** Limite da civilização nesta versão. */
export const POP_MAX = 50;
export const FOUNDERS = ['alex', 'maya'] as const;
export const RECRUITS = ['lia', 'teo'] as const;

export type HairStyle = 'short' | 'long' | 'bun' | 'curly' | 'buzz' | 'braid' | 'bob' | 'tuft';
export const HAIR_STYLES: HairStyle[] = ['short', 'long', 'bun', 'curly', 'buzz', 'braid', 'bob', 'tuft'];
/** Aparência: a mesma ficha alimenta o modelo 3D e o retrato. */
export interface Look { skin: string; hair: string; style: HairStyle; trim: string; eyes: string; /** Roupa feita no ateliê; sem ela, o traje de campo. */ fit?: Fit; /** Marcas da idade, de 0 a 1 (ver `aged`). */ old?: number }
export interface PersonDef { id: string; name: string; role: string; about: string; look: Look; apt: Record<SkillKey, number>; prio: Record<JobCat, number> }

export const PEOPLE: Record<string, PersonDef> = {
  alex: { id: 'alex', name: 'Alex', role: 'Engenharia e construção', about: 'Conserta qualquer coisa que tenha parafuso.',
    look: { skin: '#c98d66', hair: '#33241c', style: 'short', trim: '#ff8a3c', eyes: '#3d5a4a' },
    apt: { build: 1.35, craft: 1.3, gather: 1.1, research: 0.85, farm: 0.85 }, prio: { build: 3, haul: 2, craft: 3, research: 1, farm: 1, gather: 2, repair: 3, health: 1 } },
  maya: { id: 'maya', name: 'Maya', role: 'Biologia e recuperação ambiental', about: 'Conversa com sementes. Elas costumam responder.',
    look: { skin: '#8a5a3f', hair: '#1d1512', style: 'long', trim: '#35cbb5', eyes: '#3a2415' },
    apt: { build: 0.9, craft: 0.9, gather: 1, research: 1.35, farm: 1.4 }, prio: { build: 2, haul: 2, craft: 1, research: 3, farm: 3, gather: 2, repair: 1, health: 3 } },
  lia: { id: 'lia', name: 'Lia', role: 'Medicina e pesquisa', about: 'Já enfrentou três surtos em estações orbitais. Não perdeu ninguém.',
    look: { skin: '#e2b08a', hair: '#7a3b1f', style: 'bun', trim: '#8f7bff', eyes: '#356a8a' },
    apt: { build: 0.85, craft: 1, gather: 0.95, research: 1.45, farm: 1.15 }, prio: { build: 1, haul: 2, craft: 1, research: 3, farm: 2, gather: 1, repair: 1, health: 3 } },
  teo: { id: 'teo', name: 'Téo', role: 'Mineração e logística', about: 'Nunca para de assobiar, nem com a mochila cheia.',
    look: { skin: '#5e3c2a', hair: '#15100d', style: 'curly', trim: '#ffcf3f', eyes: '#2a1a12' },
    apt: { build: 1.1, craft: 0.95, gather: 1.4, research: 0.8, farm: 1 }, prio: { build: 2, haul: 3, craft: 2, research: 1, farm: 1, gather: 3, repair: 2, health: 1 } },
};
/** O que a colônia separa para receber cada pessoa e o tempo de viagem até o pouso. */
export const RECRUIT_COST: Bag = { water: 10, food: 10 };
export const TRAVEL = 50;

// ------------------------------------------------------------ crescimento
export type Stage = 'baby' | 'child' | 'teen' | 'adult' | 'elder';
/** 1 h 20 min de jogo do nascimento à vida adulta. */
export const GROW = 80 * 60;
export interface StageDef { id: Stage; name: string; from: number; desc: string; /** Fração da velocidade de trabalho e do consumo de um adulto. */ work: number; eat: number; walk: number }
export const STAGES: StageDef[] = [
  { id: 'baby', name: 'Bebê', from: 0, desc: 'Engatinha, brinca e dorme perto de casa.', work: 0, eat: 0.3, walk: 0.26 },
  { id: 'child', name: 'Criança', from: 15 * 60, desc: 'Brinca pela base e traz para casa as coisas pequenas que encontra.', work: 0, eat: 0.5, walk: 0.8 },
  { id: 'teen', name: 'Adolescente', from: 45 * 60, desc: 'Começa a ajudar: coleta, transporta e cuida das plantações, mais devagar que um adulto.', work: 0.6, eat: 0.85, walk: 0.95 },
  { id: 'adult', name: 'Pessoa adulta', from: GROW, desc: 'Faz todos os trabalhos da colônia.', work: 1, eat: 1, walk: 1 },
];
/** A velhice não depende do crescimento, e sim da idade em anos (`src/data/life.ts`). */
export const ELDER: StageDef = { id: 'elder', name: 'Pessoa idosa', from: GROW, desc: 'Trabalha com calma, ensina melhor que ninguém e conta histórias para as crianças.', work: 0.72, eat: 0.85, walk: 0.8 };
export const STAGE = Object.fromEntries([...STAGES, ELDER].map((s) => [s.id, s])) as Record<Stage, StageDef>;
export const stageOf = (grow: number): Stage => { let r: Stage = 'baby'; for (const s of STAGES) if (grow >= s.from) r = s.id; return r; };

// ------------------------------------------------------------ famílias
export const CHILD = {
  /** Enxoval e reserva de comida separados no início da espera. */
  cost: { food: 10, water: 10, fiber: 6 } as Bag,
  /** Espera até o nascimento e intervalo mínimo entre filhos, em segundos. */
  wait: 240, rest: 180,
};
/** Chance de nascer com imunidade a uma doença, conforme quantos dos pais são imunes (vacina ou nascença). */
export const INHERIT = [0, 0.4, 0.8];

export const NAMES = ['Luna', 'Davi', 'Iara', 'Caio', 'Nina', 'Enzo', 'Cora', 'Ravi', 'Flora', 'Noah', 'Lis', 'Otto', 'Maré', 'Aurora', 'Raul', 'Jade', 'Ícaro', 'Mel', 'Gael', 'Bia', 'Tom', 'Rosa', 'Ivo', 'Zoe', 'Léo', 'Clara', 'Rudá', 'Estela', 'Bento', 'Sol', 'Kauê', 'Ada', 'Yuri', 'Serena', 'Hugo', 'Nilo', 'Dora', 'Ciro', 'Uma', 'Alma', 'Igor', 'Lua', 'Pablo', 'Marina', 'Tito', 'Olga', 'Joca', 'Vera', 'Simão', 'Eva', 'Duda'];
export const TRIMS = ['#ff8a3c', '#35cbb5', '#8f7bff', '#ffcf3f', '#ff6f91', '#5aa9ff', '#8bd450', '#f27059', '#4fd1c5', '#e08bff', '#ffa94d', '#7fb7ff'];
export const HAIRS = ['#15100d', '#33241c', '#5a3521', '#7a3b1f', '#a8622b', '#c99a55', '#2a2320'];
export const EYES = ['#3a2415', '#2a1a12', '#3d5a4a', '#356a8a', '#6a4a24'];
export const ROLE_BY_SKILL: Record<SkillKey, string> = { build: 'Construção', craft: 'Oficina e indústria', gather: 'Coleta e mineração', research: 'Pesquisa', farm: 'Cultivo e biologia' };
