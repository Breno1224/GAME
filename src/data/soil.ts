import type { Bag } from './resources';

/** Solo vivo: o que cada cultura tira e devolve, e os cuidados que a terra aceita. */
export type CropId = 'wheat' | 'bean' | 'root' | 'squash' | 'clover';
export interface CropDef { id: CropId; name: string; icon: string; c: string; leaf: string; say: string; out: { food: number; seeds: number; fiber: number }; time: number; /** O que muda na terra a cada colheita. */ n: number; w: number; f: number }
export const CROPS: CropDef[] = [
  { id: 'wheat', name: 'Trigo', icon: 'leafy', c: '#e8c35a', leaf: '#8fae4a', say: 'Rende bem e cansa a terra', out: { food: 8, seeds: 3, fiber: 5 }, time: 1, n: -0.16, w: -0.02, f: 0 },
  { id: 'bean', name: 'Feijão-estrela', icon: 'leaf', c: '#b7f0a0', leaf: '#5fae5a', say: 'Devolve nutrientes à terra', out: { food: 6, seeds: 5, fiber: 3 }, time: 0.95, n: 0.16, w: 0.02, f: 0.05 },
  { id: 'root', name: 'Raiz-doce', icon: 'food', c: '#ff9a5a', leaf: '#6fbf6a', say: 'Pesa no prato e afofa o chão', out: { food: 10, seeds: 2, fiber: 2 }, time: 1.12, n: -0.13, w: 0.08, f: -0.04 },
  { id: 'squash', name: 'Abóbora-lua', icon: 'moon', c: '#ffc24a', leaf: '#4f9a5a', say: 'As folhas largas guardam a umidade', out: { food: 9, seeds: 4, fiber: 3 }, time: 1.08, n: -0.09, w: 0.03, f: 0.03 },
  { id: 'clover', name: 'Trevo azul', icon: 'flower', c: '#8fb4ff', leaf: '#5fbf8a', say: 'Quase não enche o prato: é a terra que come', out: { food: 2, seeds: 4, fiber: 11 }, time: 0.8, n: 0.24, w: 0.12, f: 0.12 },
];
export const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c])) as Record<CropId, CropDef>;
export const SOIL = {
  /** Terra no dia em que a colônia aprende a olhar para ela. */ first: { n: 0.5, w: 0.15, f: 0.1 },
  /** Quanto a vida do solo muda a colheita: de `lo` a `hi`. */ lo: 0.86, hi: 1.7,
  /** Repetir a cultura, trocar, e trocar duas vezes seguidas. */ same: 0.88, turn: 1.08, turn2: 1.18, tired: 0.08,
  /** Raio em que os fungos ligam um campo a outro (m) e força mínima dos fios. */ net: 24, link: 0.4, share: 0.004,
  /** Palha: duração em segundos. */ straw: 960, work: 5, grow: 1 / 700,
};
export type CareId = 'compost' | 'worms' | 'straw' | 'fungi';
export const CARES: Record<CareId, { name: string; icon: string; cost: Bag; say: string }> = {
  compost: { name: 'Espalhar composto', icon: 'bucket', cost: { compost: 2 }, say: 'Nutrientes na hora' },
  worms: { name: 'Soltar minhocas', icon: 'worm', cost: { compost: 1, soil: 4 }, say: 'Abrem túneis, a raiz desce mais' },
  straw: { name: 'Cobrir com palha', icon: 'straw', cost: { fiber: 10 }, say: 'Dois dias de sombra e umidade' },
  fungi: { name: 'Semear fungos', icon: 'tree', cost: { wood: 5, fiber: 4 }, say: 'Fios que ligam um campo ao outro' },
};
