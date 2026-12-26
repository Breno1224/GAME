import type { Bag, ResId } from './resources';

/** Tipos de asteroide. `mix` é o peso de cada recurso a cada unidade minerada. */
export type RockKind = 'ferrous' | 'carbon' | 'ice' | 'crystal' | 'noble' | 'wreck';
export interface RockDef { id: RockKind; name: string; color: string; dark: string; desc: string; /** Peso no sorteio. */ w: number; mix: [ResId, number][]; glow?: string }
export const ROCK: Record<RockKind, RockDef> = {
  ferrous: { id: 'ferrous', name: 'Ferroso', color: '#9c6a52', dark: '#5c3d33', w: 5, desc: 'Metal puro misturado com pedra. Pesado, comum e sempre bem-vindo.', mix: [['iron', 5], ['copper', 3], ['aluminum', 2], ['alloy', 1], ['iridium', 0.7]] },
  carbon: { id: 'carbon', name: 'Carbonáceo', color: '#55504e', dark: '#2f2c2d', w: 4, desc: 'Escuro como carvão, porque é quase isso. Guarda os ingredientes da vida desde antes dos planetas.', mix: [['coal', 4], ['polymer', 2], ['silicon', 3], ['stardust', 0.25], ['iridium', 0.4]] },
  ice: { id: 'ice', name: 'Gelado', color: '#bfe3ef', dark: '#7fb0c9', glow: '#d8f6ff', w: 4, desc: 'Uma bola de gelo sujo. Minerado, vira água. Derretido na atmosfera, vira chuva.', mix: [['rawWater', 8], ['crystal', 0.6], ['iridium', 0.2]] },
  crystal: { id: 'crystal', name: 'Cristalino', color: '#8c7fae', dark: '#4d4668', glow: '#b99cff', w: 2, desc: 'Veios de cristal energético à mostra. Cintila quando gira.', mix: [['crystal', 3], ['silicon', 4], ['iridium', 0.8]] },
  noble: { id: 'noble', name: 'Nobre', color: '#c9b27a', dark: '#6f5b36', glow: '#ffe6a3', w: 1.3, desc: 'O miolo de um planeta que não chegou a ser. Irídio que nenhuma mina da superfície alcança.', mix: [['iridium', 3], ['magnet', 1.4], ['alloy', 3], ['copper', 2]] },
  wreck: { id: 'wreck', name: 'Nave à deriva', color: '#8d9aa3', dark: '#4a555c', glow: '#ff9c5a', w: 1, desc: 'Não é pedra. É um casco antigo, sem luz nas janelas, dando voltas há mais de um século.', mix: [['plates', 3], ['parts', 3], ['electronics', 2], ['battery', 1], ['iridium', 0.6]] },
};
export const ROCK_KINDS = Object.keys(ROCK) as RockKind[];
export const ROCK_NAMES = ['Bigorna', 'Migalha', 'Vagalume', 'Trovoada', 'Caroço', 'Sereno', 'Batata', 'Farol', 'Pandeiro', 'Teimosia', 'Garoa', 'Botão', 'Cometinha', 'Marmita', 'Relíquia', 'Dorminhoco', 'Pipoca', 'Lamparina', 'Bandoleiro', 'Travesseiro', 'Estribilho', 'Gangorra', 'Cadeado', 'Tamborim', 'Saudade', 'Alfinete', 'Barganha', 'Rabugice'];
export const SIZE_NAMES = ['', 'pequeno', 'médio', 'grande'];

export const ASTER = {
  /** Quantos passam ao mesmo tempo, com e sem observatório; intervalo entre um e outro; quanto tempo ficam ao alcance. */
  pass: { max: 3, scope: 4, every: [70, 170] as [number, number], stay: [420, 900] as [number, number] },
  /** Unidades de minério e raio do desenho, por tamanho. */
  units: [0, 44, 76, 120], radius: [0, 2.1, 3, 4.1],
  /** Viagem de ida (segundos), pega e altitude máxima do desenho. */
  far: [40, 95] as [number, number], grab: 14, deep: 330,
  /** Risco de a rocha escapar, por tamanho; quanto pesa o giro dela; o que ajuda. */
  risk: [0, 0.1, 0.18, 0.28], spin: 0.16, scope: 0.7, crew: 0.75, soft: { time: 1.7, risk: 0.35 },
  /** Combustível da nave, em capturas; com gente na estação, uma volta a cada tantos segundos. */
  fuel: 6, refuel: 150,
  /** Asteroides estacionados ao mesmo tempo e altitude de cada vaga. */
  slots: 2, alt: [86, 101],
  /** Segundos por unidade: só com a nave, e quanto cada broca e cada tripulante soma. */
  dig: 7.5, rig: 1.4, hand: 0.12, rigs: 2,
  /** Unidades em cada cápsula. */
  pod: 24,
  /** Gelo na atmosfera: pontos de água no planeta por unidade, e ritmo do derretimento em relação à mineração. */
  melt: { hydro: 0.045, air: 0.01, speed: 1.5 },
  /** Rota de colisão: primeira vez, intervalo, aviso (dobrado com satélite meteorológico até o teto) e estrago. */
  threat: { first: [900, 1400] as [number, number], every: [1700, 2800] as [number, number], warn: 240, sky: 380, near: [15, 27] as [number, number], blast: 13, hit: 72, shield: 26, person: 30, ore: 40, push: 0.55 },
};

export type PerkId = 'nozzle' | 'picks' | 'dome' | 'joints' | 'gears';
export interface PerkDef { id: PerkId; name: string; icon: string; color: string; cost: Bag; desc: string; effect: string }
/** O que o irídio permite fazer. Cada peça é feita uma vez e vale para sempre. */
export const PERKS: PerkDef[] = [
  { id: 'picks', name: 'Pontas de irídio', icon: 'drill', color: '#ffb648', cost: { iridium: 6, parts: 8 }, desc: 'Picaretas que não perdem o fio.', effect: 'Coleta 15% mais rápida.' },
  { id: 'nozzle', name: 'Bicos de foguete', icon: 'rocket', color: '#ff9c7a', cost: { iridium: 8, alloy: 6 }, desc: 'Aguentam a chama sem derreter, viagem após viagem.', effect: 'Foguetes custam 20% menos.' },
  { id: 'dome', name: 'Antenas de irídio', icon: 'shield', color: '#6fd8ff', cost: { iridium: 12, magnet: 4 }, desc: 'As torres de proteção passam a segurar um campo mais largo.', effect: 'Cúpulas 18% maiores e um terço a menos de dano passando por elas.' },
  { id: 'joints', name: 'Juntas do gigante', icon: 'giant', color: '#7ef5a2', cost: { iridium: 10, alloy: 8 }, desc: 'Os joelhos dele rangiam havia séculos. Agora sussurram.', effect: 'O gigante gasta 40% menos energia.' },
  { id: 'gears', name: 'Engrenagens eternas', icon: 'gear', color: '#b79bff', cost: { iridium: 14, parts: 12 }, desc: 'Sem folga, sem graxa, sem pressa.', effect: 'Máquinas trabalham 8% mais rápido.' },
];
export const PERK = Object.fromEntries(PERKS.map((p) => [p.id, p])) as Record<PerkId, PerkDef>;
