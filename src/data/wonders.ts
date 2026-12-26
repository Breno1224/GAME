import type { MultKey } from './techs';

/** Fenômenos raros do céu, e a fuga do balão pelo olho da tempestade. */
export type WonderId = 'shower' | 'bow' | 'mist';
export interface WonderDef { id: WonderId; name: string; icon: string; c: string; /** Fração do dia em que pode começar. */ when: [number, number]; dur: number; /** Água e ar mínimos, em %. */ hydro: number; air: number; say: string; tip: string; joy: string }
export const WONDERS: WonderDef[] = [
  { id: 'shower', name: 'Chuva de meteoros', icon: 'meteor', c: '#ffd9a0', when: [0.66, 0.9], dur: 90, hydro: 0, air: 4, say: 'Nenhuma cai aqui: todas queimam lá no alto', tip: 'Dá tempo de fazer um pedido', joy: 'viu estrelas caindo' },
  { id: 'bow', name: 'Arco-íris duplo', icon: 'rainbow', c: '#a8f0c8', when: [0.12, 0.5], dur: 85, hydro: 22, air: 22, say: 'O segundo arco tem as cores na ordem contrária', tip: 'A vila inteira para e olha junto', joy: 'viu um arco-íris duplo' },
  { id: 'mist', name: 'Neblina', icon: 'fog', c: '#d8e6ea', when: [0.0, 0.1], dur: 130, hydro: 10, air: 8, say: 'As casas flutuam e os passos ficam mais baixos', tip: 'O orvalho enche os baldes, mas os painéis cochilam', joy: 'andou na neblina' },
];
export const WONDER = Object.fromEntries(WONDERS.map((w) => [w.id, w])) as Record<WonderId, WonderDef>;
export const RARE = { /** Segundos entre um fenômeno e outro. */ first: 420, gap: [560, 980] as const, /** Neblina: água por segundo e sol que sobra. */ dew: 0.16, dim: 0.6, /** Arco-íris: colheita do dia. */ bow: 1.12, /** Pedido à estrela, em segundos. */ wish: 480 };
export type WishId = 'plenty' | 'health' | 'spark';
export const WISHES: Record<WishId, { name: string; icon: string; text: string; k: MultKey; v: number }> = {
  plenty: { name: 'Mesa farta', icon: 'food', text: 'Coleta e colheita rendem 12% mais por um dia', k: 'crop', v: 1.12 },
  health: { name: 'Sono bom', icon: 'heart', text: 'Todos descansam 25% mais rápido por um dia', k: 'rest', v: 1.25 },
  spark: { name: 'Uma boa ideia', icon: 'bulb', text: 'Pesquisas 18% mais rápidas por um dia', k: 'research', v: 1.18 },
};
/** Olho da tempestade: subir com o balão pelo canal de ar calmo, colhendo raios. */
export const EYE = {
  /** Distância da vila até o olho (m), segundos lá dentro, e tempo de voo que a tempestade espera. */ far: 58, time: 42, wait: 170, /** Carga por segundo no canal; perto da borda rende mais. */ gain: 2.3, wall: 1.5, /** Lona gasta por segundo fora do canal. */ wear: 13, /** Subida: empurrão, freio e balanço do ar. */ push: 1.9, drag: 2.1, gust: 0.32,
  /** Garrafa cheia: kW e segundos por ponto de carga. */ kw: 46, secs: 4.2, /** Quanto a tempestade perde de força por carga cheia. */ calm: 0.45, fuel: 0.5,
  storms: ['sandstorm', 'lightning', 'blizzard'] as const,
};
