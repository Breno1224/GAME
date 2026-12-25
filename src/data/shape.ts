import type { Bag } from './resources';

/** Moldar o terreno. */
export type ShapeKind = 'canal' | 'lake' | 'dam' | 'dig' | 'raise' | 'level';
export interface ShapeDef { id: ShapeKind; name: string; icon: string; desc: string; hint: string; r: number; /** Segundos de trabalho (no canal, por metro). */ work: number; cost: Bag; gain: Bag }
export const SHAPES: Record<ShapeKind, ShapeDef> = {
  canal: { id: 'canal', name: 'Canal', icon: 'canal', desc: 'Leva água de um rio, lago ou mar até onde falta.', hint: 'na beira de um rio, lago ou mar', r: 1.7, work: 1.7, cost: {}, gain: { soil: 0.5 } },
  lake: { id: 'lake', name: 'Lago', icon: 'drop', desc: 'Abre uma lagoa ligada a um rio ou canal.', hint: 'ao lado de um rio ou canal', r: 6, work: 42, cost: {}, gain: { soil: 16, stone: 6 } },
  dam: { id: 'dam', name: 'Represa', icon: 'dam', desc: 'Fecha um rio e guarda a água atrás dela. A rega chega mais longe e os mares enchem mais rápido.', hint: 'no meio de um rio', r: 10, work: 52, cost: { stone: 22, soil: 14 }, gain: {} },
  dig: { id: 'dig', name: 'Cavar', icon: 'down', desc: 'Abaixa o chão quase dois metros.', hint: 'onde quer cavar', r: 4, work: 20, cost: {}, gain: { soil: 10, stone: 4 } },
  raise: { id: 'raise', name: 'Elevar', icon: 'up', desc: 'Ergue um morrinho de quase dois metros.', hint: 'onde quer erguer', r: 4, work: 20, cost: { soil: 12 }, gain: {} },
  level: { id: 'level', name: 'Aplainar', icon: 'level', desc: 'Deixa o chão plano para construir.', hint: 'no centro da área', r: 6.5, work: 22, cost: {}, gain: { soil: 3 } },
};
export const SHAPE_IDS = Object.keys(SHAPES) as ShapeKind[];
export const SHAPING = {
  /** Obras por partida, tamanho máximo de um canal e até quanto se cava morro acima. */ max: 48, canal: 52, cut: 3.4,
  /** Altura de cavar e elevar, fundo do lago, quanto a represa sobe a água. */ step: 1.8, deep: 2.2, dam: 1.7,
  /** Rega: distância da água e quanto o campo ganha. */ wet: 11, field: 1.25,
  /** Segundos para encher e até onde o verde acompanha a água. */ fill: 14, green: 7,
};
