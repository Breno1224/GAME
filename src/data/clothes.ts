import type { SkillKey } from '../sim/state';
import type { Bag } from './resources';

/** Ateliê: roupas, chapéus e cores. Cada peça serve para alguma coisa, além de ficar bonita. */
export type SuitId = 'field' | 'wool' | 'overall' | 'coat' | 'poncho' | 'party' | 'vest' | 'flower';
export type HatId = 'straw' | 'beanie' | 'beret' | 'helmet' | 'wreath' | 'cap' | 'goggles' | 'bow';
/** Traje, cor do traje, detalhe, chapéu e cor do chapéu (índices em `DYES`). */
export interface Fit { suit: SuitId; c: number; d: number; hat: HatId | null; h: number }
export interface WearFx { cold?: number; heat?: number; thirst?: number; storm?: number; hurt?: number; joy?: number; skill?: Partial<Record<SkillKey, number>> }
export interface SuitDef { id: SuitId; name: string; desc: string; fx: WearFx; gain: string; cost: Bag }
export interface HatDef { id: HatId; name: string; fx: WearFx; gain: string; cost: Bag; kid?: boolean }
export const SUITS: SuitDef[] = [
  { id: 'field', name: 'Traje de campo', desc: 'O de sempre, agora na cor que quiser.', fx: {}, gain: 'Serve para tudo', cost: { fiber: 4 } },
  { id: 'wool', name: 'Casaco de lã', desc: 'Gola alta, botões de madeira e bolsos fundos.', fx: { cold: 0.55 }, gain: 'Perde calor 45% mais devagar', cost: { fiber: 12 } },
  { id: 'poncho', name: 'Poncho', desc: 'Um pano só, com um furo no lugar certo.', fx: { heat: 0.6, storm: 0.5 }, gain: 'Aguenta calor e poeira', cost: { fiber: 10 } },
  { id: 'overall', name: 'Macacão de oficina', desc: 'Tem um bolso só para o lápis que sempre some.', fx: { skill: { craft: 1.06, build: 1.06 } }, gain: '+6% em obras e oficina', cost: { fiber: 9, parts: 1 } },
  { id: 'coat', name: 'Jaleco', desc: 'Branco por cinco minutos.', fx: { skill: { research: 1.08 } }, gain: '+8% em pesquisa', cost: { fiber: 9, glass: 1 } },
  { id: 'vest', name: 'Colete de viagem', desc: 'Doze bolsos. Onze têm bússola.', fx: { hurt: 0.6, skill: { gather: 1.05 } }, gain: 'Menos machucados em viagem, +5% em coleta', cost: { fiber: 10, parts: 2 } },
  { id: 'flower', name: 'Avental florido', desc: 'Cada flor foi bordada por uma pessoa diferente.', fx: { skill: { farm: 1.08 } }, gain: '+8% em cultivo', cost: { fiber: 9, seeds: 2 } },
  { id: 'party', name: 'Roupa de festa', desc: 'Para casamentos, formaturas e terças-feiras.', fx: { joy: 1.5 }, gain: 'Alegrias duram 50% mais', cost: { fiber: 12, glass: 2, honey: 1 } },
];
export const SUIT = Object.fromEntries(SUITS.map((s) => [s.id, s])) as Record<SuitId, SuitDef>;
export const HATS: HatDef[] = [
  { id: 'straw', name: 'Chapéu de palha', fx: { thirst: 0.88 }, gain: 'Sente 12% menos sede', cost: { fiber: 5 }, kid: true }, { id: 'beanie', name: 'Gorro', fx: { cold: 0.8 }, gain: 'Perde calor 20% mais devagar', cost: { fiber: 4 }, kid: true },
  { id: 'beret', name: 'Boina', fx: { skill: { research: 1.03 } }, gain: '+3% em pesquisa e muito charme', cost: { fiber: 4 }, kid: true }, { id: 'helmet', name: 'Capacete de obra', fx: { skill: { build: 1.05 }, hurt: 0.85 }, gain: '+5% em obras', cost: { plates: 1, fiber: 1 } },
  { id: 'wreath', name: 'Coroa de flores', fx: { skill: { farm: 1.04 } }, gain: '+4% em cultivo', cost: { seeds: 4, fiber: 2 }, kid: true }, { id: 'cap', name: 'Boné', fx: { thirst: 0.94 }, gain: 'Sente 6% menos sede', cost: { fiber: 3 }, kid: true },
  { id: 'goggles', name: 'Óculos de aviador', fx: { storm: 0.6 }, gain: 'A poeira incomoda menos', cost: { glass: 1, fiber: 1 }, kid: true }, { id: 'bow', name: 'Laço', fx: { joy: 1.15 }, gain: 'Alegrias duram 15% mais', cost: { fiber: 2 }, kid: true },
];
export const HAT = Object.fromEntries(HATS.map((s) => [s.id, s])) as Record<HatId, HatDef>;
export const DYES = ['#e9ecea', '#2f3e52', '#c8493f', '#e2832f', '#f0c03e', '#6fa843', '#2f8f7c', '#3d86c6', '#6a5bc4', '#c662a0', '#7a5238', '#c9b48c'];
export const DYE_NAMES = ['Branco', 'Azul-noite', 'Vermelho', 'Laranja', 'Amarelo', 'Verde', 'Verde-água', 'Azul', 'Violeta', 'Rosa', 'Marrom', 'Areia'];
/** Segundos de costura por encomenda e quantas cabem na fila. */
export const SEW = { time: 22, max: 12 };
export const fitOk = (f: unknown): f is Fit => { const x = f as Fit; return !!x && !!SUIT[x.suit] && (x.hat === null || !!HAT[x.hat]) && [x.c, x.d, x.h].every((n) => Number.isInteger(n) && n >= 0 && n < DYES.length); };
