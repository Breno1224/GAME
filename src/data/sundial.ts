import type { Bag } from './resources';
import type { MultKey } from './techs';

/** Relógio de sol: três travas, cada uma obedece a uma hora. As duas primeiras querem a sombra em cima do desenho certo; a última, sombra nenhuma. */
export const DIAL = { /** Raio do disco em pé e a que distância dele fica a coroa. */ r: 2.7, stand: 3.1, dist: [44, 78] as [number, number], near: 12, /** Meia hora para cada lado. */ slack: 0.5, /** Coroa emperrada depois de um erro. */ jam: 45, turn: 5, wait: 420, /** Hora do primeiro desenho, intervalo entre eles e quantos são. */ first: 8, step: 1.1, hours: 11, gain: { crystal: 5, alloy: 4 } as Bag, mult: { k: 'rest' as MultKey, v: 1.08 }, text: 'Dormir descansa 8% mais: a vila aprendeu a hora de parar' };
export interface SignDef { id: string; name: string; /** Desenho em um quadro de 24. */ path: string; am?: string; pm?: string }
/** Onze desenhos gravados em volta do mostrador. `am` e `pm` são as charadas possíveis para a manhã e para a tarde. */
export const SIGNS: SignDef[] = [
  { id: 'bird', name: 'Ave', path: 'M3 14q5-1 7-6 3-4 7-2l4 1-3 2q0 7-8 8l-3 4M14 8.500h.1M8 17l-5 1', am: 'Primeiro, a que acorda antes de todos e avisa cantando.' },
  { id: 'seed', name: 'Broto', path: 'M12 21v-9M12 12q0-6-7-7 0 7 7 7zM12 14q0-5 7-6 0 6-7 6z', am: 'Primeiro, quem dormiu na terra e se levantou verde.' },
  { id: 'door', name: 'Porta', path: 'M6 21V5a6 4 0 0112 0v16zM15 13h.1M3 21h18', am: 'Primeiro, a que só serve se alguém abrir de manhã.' },
  { id: 'fish', name: 'Peixe', path: 'M3 12q7-8 14 0-7 8-14 0zM17 12l4-4v8zM7 11h.1' },
  { id: 'crown', name: 'Coroa', path: 'M4 18V7l4 4 4-6 4 6 4-4v11z' },
  { id: 'wheel', name: 'Roda', path: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 4v16M4 12h16M6.500 6.500l11 11M17.500 6.500l-11 11' },
  { id: 'hand', name: 'Mão', path: 'M7 21v-8L5 9l2-1 2 3V4h2v6V3h2v7V4h2v7l1-3 2 .5-2 7.500V21z' },
  { id: 'cup', name: 'Caneca', path: 'M6 8h10v9q0 3-3 3H9q-3 0-3-3zM16 10h3v5h-3M9 5V3M13 5V3', pm: 'Depois, a que se enche quando o trabalho acaba.' },
  { id: 'fire', name: 'Fogueira', path: 'M12 3q5 5 4 10a4 4 0 01-8 0q0-3 2-5 0 3 2 3 1-4 0-8zM5 21l14-3M5 18l14 3', pm: 'Depois, a que junta todo mundo em volta quando esfria.' },
  { id: 'boat', name: 'Barco', path: 'M3 15h18l-3 5H6zM12 13V3l6 8zM10 13V6l-5 7z', pm: 'Depois, o que volta para casa com a tarde nas costas.' },
  { id: 'eye', name: 'Olho', path: 'M2 12q10-9 20 0-10 9-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z' },
];
export const NIGHT_CLUE = 'Por fim, quando não houver sombra nenhuma para seguir.';
export const DIAL_TALE = ['A primeira trava cedeu. A pedra do meio girou um palmo e parou, como quem espera.', 'A segunda trava cedeu. Por baixo do mostrador, algo pesado começou a contar.', 'A terceira trava cedeu no escuro. O centro afundou, e a coroa apontou para um pedaço vazio do céu. Não está vazio.'];
