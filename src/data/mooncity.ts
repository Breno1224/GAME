import type { Bag } from './resources';
import type { MultKey } from './techs';

/** Cidade na lua: oito terrenos em volta da base. Cada nave de cúpulas traz dois kits; o resto é selenita de lá. */
export type DomeId = 'lhome' | 'lgarden' | 'lplaza' | 'llab' | 'lforge' | 'lbeacon';
export interface DomeDef { id: DomeId; name: string; short: string; icon: string; color: string; desc: string; effect: string; cost: Bag; max: number }
export const CITY = {
  slots: 8, ring: 12.2, kits: 2,
  /** Segundos de obra (somando a equipe), camas por cúpula-lar, assentos da nave com a tecnologia e camas da casa original. */ work: 60, beds: 4, seats: 4,
  /** Ar que um jardim sustenta, em pessoas; comida e ligas por minuto; pesquisa por pessoa livre. */ breathe: 6, food: 3, forge: 1, research: 0.11,
  /** Cúpulas prontas para cada nome, e a festa a cada lua cheia. */ ranks: [[1, 'Acampamento lunar'], [3, 'Vila lunar'], [6, 'Cidade lunar']] as [number, string][],
  /** Bônus da cidade completa. */ full: { k: 'research' as MultKey, v: 1.1 },
};
export const DOMES: Record<DomeId, DomeDef> = {
  lhome: { id: 'lhome', name: 'Cúpula-lar', short: 'Lar', icon: 'bed', color: '#ffd9a0', max: 4, cost: { selenite: 8 }, desc: 'Quatro camas, uma cozinha e uma cortina, porque lá o dia dura uma semana.', effect: 'Mais 4 pessoas podem morar na lua. Conta também como cama da colônia.' },
  lgarden: { id: 'lgarden', name: 'Jardim lunar', short: 'Jardim', icon: 'leaf', color: '#8fe07a', max: 2, cost: { selenite: 10 }, desc: 'Grama de verdade, descalço de verdade. As borboletas voam em câmera lenta.', effect: 'Ar para 6 pessoas e comida para o depósito da base.' },
  lplaza: { id: 'lplaza', name: 'Praça da Janela', short: 'Praça', icon: 'planet', color: '#8fd0ff', max: 1, cost: { selenite: 14 }, desc: 'Um teto inteiro de vidro com o planeta no meio, como um lustre.', effect: 'Permite famílias na lua e faz festa a cada lua cheia: alegria aqui e lá.' },
  llab: { id: 'llab', name: 'Laboratório de cristal', short: 'Laboratório', icon: 'lab', color: '#b79bff', max: 1, cost: { selenite: 12 }, desc: 'Paredes de selenita, silêncio perfeito e zero vento.', effect: 'Quem estiver sem tarefa na lua faz a pesquisa avançar.' },
  lforge: { id: 'lforge', name: 'Fundição solar', short: 'Fundição', icon: 'smelter', color: '#ffb648', max: 1, cost: { selenite: 12 }, desc: 'Um espelho, um cadinho e um sol que não se põe por quatro dias.', effect: 'Produz ligas e cristais para o depósito da base.' },
  lbeacon: { id: 'lbeacon', name: 'Farol lunar', short: 'Farol', icon: 'light', color: '#fff2b0', max: 1, cost: { selenite: 16 }, desc: 'Pisca duas vezes por noite na direção da vila. Quer dizer “estamos bem”.', effect: 'Dá para ver da vila: todos descansam 10% mais rápido.' },
};
export const DOME_IDS = Object.keys(DOMES) as DomeId[];
