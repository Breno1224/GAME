import type { Bag } from './resources';
import type { LikeId } from './traits';

/** Aniversários e casamentos. O aniversário volta a cada volta da lua. */
export const FAMILY = {
  /** Dias entre um aniversário e outro. */ every: 8,
  /** Hora do bolo (fração do dia) e até quando ainda dá tempo. */ from: 0.5, to: 0.62,
  /** Segundos: aniversário, casamento e quando chovem as pétalas. */ bday: 28, wed: 56, vows: 24, petals: 38,
  /** Quantas pessoas no aniversário e de até que distância. */ guests: 9, near: 60,
  /** Dias de alegria e quanto se rende a mais. */ joy: 1, gift: 2, boost: 1.06,
  album: 60, pics: 14,
};
export type PlaceId = 'plaza' | 'sea' | 'field';
export const PLACES: Record<PlaceId, { name: string; icon: string; text: string }> = {
  plaza: { name: 'Na praça', icon: 'users', text: 'No centro da vila, perto de todo mundo' },
  sea: { name: 'Na beira d\'água', icon: 'boat', text: 'Na margem mais próxima, com o barulho das ondas' },
  field: { name: 'No campo', icon: 'leafy', text: 'Onde o verde voltou com mais força' },
};
/** Preço do casamento, por convidado e fixo. */
export const WED: { simple: { per: Bag; fix: Bag }; rich: { per: Bag; fix: Bag } } = {
  simple: { per: { food: 0.8, water: 0.6 }, fix: { fiber: 8, seeds: 6 } }, rich: { per: { food: 1.6, water: 1, honey: 0.3 }, fix: { fiber: 14, seeds: 12, glass: 4 } },
};
export interface GiftDef { id: string; name: string; icon: string; cost: Bag; likes: LikeId[] }
/** Presentes: quem ganha algo de que gosta fica feliz pelo dobro do tempo. */
export const GIFTS: GiftDef[] = [
  { id: 'bouquet', name: 'Buquê', icon: 'leafy', cost: { seeds: 4, fiber: 2 }, likes: ['flowers', 'rain'] }, { id: 'honey', name: 'Pote de mel', icon: 'hive', cost: { honey: 3 }, likes: ['food', 'beasts'] },
  { id: 'toy', name: 'Bicho de corda', icon: 'gear', cost: { parts: 3 }, likes: ['gears', 'beasts'] }, { id: 'lute', name: 'Violinha', icon: 'music', cost: { planks: 4, fiber: 2 }, likes: ['music', 'stories'] },
  { id: 'book', name: 'Caderno costurado', icon: 'log', cost: { fiber: 6 }, likes: ['stories', 'quiet'] }, { id: 'glass', name: 'Luneta de bolso', icon: 'telescope', cost: { glass: 3, parts: 1 }, likes: ['stars', 'heights', 'sea'] },
  { id: 'globe', name: 'Globo de neve', icon: 'snow', cost: { glass: 2, water: 2 }, likes: ['snow', 'quiet', 'rain'] },
];
export const WISHES = ['pediu que o próximo ano seja igualzinho', 'apagou as velas em três tentativas', 'não quis contar o que pediu', 'dividiu o bolo em fatias tortas e justas', 'ganhou um abraço coletivo', 'disse que não precisava, e chorou um pouco', 'fez um discurso de quatro palavras'];
export const VOWS = ['Prometeram dividir a última caneca de água.', 'As alianças foram feitas de uma peça da cápsula.', 'O vento levou o discurso embora. Eles improvisaram, e ficou melhor.', 'Alguém chorou antes da hora. Depois, todo mundo.', 'A promessa foi curta: “amanhã também”.'];
