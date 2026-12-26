import type { PartId } from './glyphs';
import type { Bag } from './resources';

export type { PartId };
export type GiantAct = 'idle' | 'walk' | 'lift' | 'hammer' | 'dig' | 'sow' | 'spray' | 'sit' | 'wave';
/** Baobá, a máquina que ergueu as primeiras cidades. Metros, segundos de jogo e pontos de carga. */
export const GIANT = {
  name: 'Baobá', tall: 13, body: [40, 66] as [number, number], /** Desenterrar, instalar e quantas pessoas podem ajudar juntas. */ dig: 55, fit: 34, hands: 3, tow: 0.62,
  /** Passo do gigante e quanto ele enxerga à frente. */ speed: 4.6, turn: 1.7, wake: 15,
  /** Carga gasta andando e trabalhando, e ganha sentado de dia e de noite. */ walk: 0.2, work: 0.34, sun: 1.1, night: 0.4, low: 18,
  /** Quanto carrega por viagem, força de obra (uma pessoa vale 1), terra por segundo e fogo por segundo. */ load: 80, build: 6, shape: 6, scoop: 45, fire: 0.17, pump: 0.15,
  /** Semeadura: sementes por punhado, punhados e alcance. */ sow: { seeds: 2, n: 7, r: 13 },
};
export interface PartDef { id: PartId; name: string; the: string; ring: [number, number]; cost: Bag; tip: string }
export const PARTS: PartDef[] = [
  { id: 'legs', name: 'Pernas', the: 'as pernas', ring: [34, 58], cost: { plates: 10, parts: 6 }, tip: 'Dois pés do tamanho de uma mesa. A areia guardou bem as juntas.' },
  { id: 'arms', name: 'Braços', the: 'os braços', ring: [54, 84], cost: { plates: 8, pipes: 6, parts: 4 }, tip: 'As mãos ainda se fecham com cuidado, como quem segura um ovo.' },
  { id: 'head', name: 'Cabeça', the: 'a cabeça', ring: [68, 104], cost: { electronics: 8, glass: 6 }, tip: 'Um olho só, grande e calmo. Acompanha quem passa.' },
  { id: 'heart', name: 'Coração', the: 'o coração', ring: [88, 138], cost: { battery: 8, crystal: 2, alloy: 2 }, tip: 'O reator está morno. Depois de tanto tempo, está morno.' },
  { id: 'pack', name: 'Mochila', the: 'a mochila', ring: [106, 170], cost: { alloy: 4, electronics: 6, seeds: 8 }, tip: 'Painéis, tanque de água e um canteiro. Tem uma árvore pequena crescendo nele.' },
];
export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartDef>;
export const PART_IDS = PARTS.map((p) => p.id);
