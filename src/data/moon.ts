import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';
import type { V3 } from '../core/math';

/** A lua: um mundo pequeno. Medidas na mesma escala do planeta (raio 150). */
export const MOON = {
  R: 30, D: 395, inc: 0.24,
  /** Dias entre uma lua cheia e outra. */
  days: 8,
  /** Pulos longos: gravidade de um sexto. */
  walk: 5, seats: 2, stay: 2, trip: 24,
  /** Reserva de ar da base (0 a 100): quanto cada pessoa gasta por segundo e quando voltam sozinhas. */
  air: { use: 0.085, hab: 0.55, ice: 30, back: 12, warn: 30 },
  /** Segundos para tirar uma pedra e quanto cabe na mochila de uma pessoa. */
  dig: 6.5, bag: 5, look: 14,
  drill: 34, gun: 14, hold: 60,
  /** Descanso e visão de longe: segundos de ânimo para quem viu o planeta nascer. */
  joy: 480,
};
export type MoonMod = 'moonhab' | 'moondrill' | 'moongun' | 'moongreen';
export type MoonSiteKind = 'ore' | 'ice' | 'old' | 'mark' | 'view';
export interface MoonSiteDef { id: string; kind: MoonSiteKind; name: string; /** Latitude e longitude em graus; (0, 0) olha para o planeta. */ lat: number; lon: number; n?: number; desc: string }
/** A base fica na face que olha para o planeta. */
export const MOON_BASE = { lat: 12, lon: 4 };
export const MOON_SITES: MoonSiteDef[] = [
  { id: 'sel1', kind: 'ore', name: 'Mar de Vidro', lat: 34, lon: -28, n: 45, desc: 'Veio de selenita à flor do chão. Brilha até na sombra.' },
  { id: 'sel2', kind: 'ore', name: 'Cratera do Pingo', lat: -26, lon: 34, n: 55, desc: 'O impacto abriu a lua como quem abre uma romã.' },
  { id: 'sel3', kind: 'ore', name: 'Serra Calada', lat: -8, lon: -72, n: 80, desc: 'A maior jazida, do lado que o planeta quase não vê.' },
  { id: 'ice', kind: 'ice', name: 'Poço da Noite', lat: 76, lon: 20, desc: 'O sol nunca chegou ao fundo desta cratera. O gelo dela vira ar e água.' },
  { id: 'old', kind: 'old', name: 'Módulo antigo', lat: 8, lon: 58, desc: 'Alguém já esteve aqui. A escada ainda está encostada.' },
  { id: 'mark', kind: 'mark', name: 'Pedra riscada', lat: -48, lon: -30, desc: 'Uma pedra em pé, com marcas feitas à mão. Pedra nenhuma fica em pé sozinha.' },
  { id: 'view', kind: 'view', name: 'Mirante', lat: 46, lon: 62, desc: 'Dizem que daqui dá para ver o planeta inteiro nascer.' },
];
const rad = Math.PI / 180;
/** Direção no referencial da lua: +Z aponta para o planeta, +Y é o polo. */
export const moonDir = (lat: number, lon: number): V3 => ({ x: Math.cos(lat * rad) * Math.sin(lon * rad), y: Math.sin(lat * rad), z: Math.cos(lat * rad) * Math.cos(lon * rad) });
export const MOON_SITE = Object.fromEntries(MOON_SITES.map((s) => [s.id, s])) as Record<string, MoonSiteDef>;
export const MOON_GIFT: Bag = { selenite: 6, alloy: 4 };

/** O que a equipe encontra no módulo antigo e na pedra riscada, em cada planeta. */
export const MOON_TALES: Record<CampaignId, { old: [string, string]; mark: [string, string]; view: string }> = {
  eden: {
    old: ['Módulo da Hélice', 'Na parede de dentro, um contrato: a lua inteira, comprada por um valor com muitos zeros. Embaixo, a caneta de um dos tripulantes: "Chegamos. É linda. Não tem dono. Vou dizer que o pouso falhou, para ninguém mais vir."'],
    mark: ['Marcas de pés', 'Dois pares de botas gravados na pedra, um grande e um muito pequeno, e a frase: "Trouxe minha filha. Ela pulou tão alto que eu ri pela primeira vez em um ano."'],
    view: 'O planeta subiu devagar por trás da serra. Ainda tem marrom. Mas dá para tapar o marrom com o dedo mindinho.',
  },
  nexus: {
    old: ['Posto de tiro', 'Um canhão apontado para o planeta, com o cabo de força enrolado e um bilhete preso no gatilho: "Daqui de cima não dá para ver fronteira. Mirei em quem?" Assinado pelos dois artilheiros, um de cada lado.'],
    mark: ['Placar', 'Duas colunas de riscos na pedra, uma para cada lado da guerra. Não é contagem de vitórias. Em cima está escrito: "Dias sem ninguém atirar". A coluna é comprida.'],
    view: 'O planeta subiu inteiro, sem uma linha sequer desenhada nele. Ficaram um tempo procurando onde era a trincheira. Não acharam.',
  },
  helios: {
    old: ['Abrigo de Observação 2', 'A cama está feita. No diário, o último registro: "Contei os impactos daqui. Cada clarão era alguém que não ouviu o aviso. Desço amanhã para ajudar. O foguete só tem combustível para descer. Está ótimo."'],
    mark: ['Relógio de sol', 'Doze riscos em volta de uma pedra em pé. Alguém quis saber que horas eram num lugar onde ninguém o esperava. O das seis tem uma carinha sorrindo.'],
    view: 'O planeta subiu com um fio de ar em volta, fino como casca de cebola. Ontem ele não estava ali.',
  },
  boreas: {
    old: ['Oficina dos espelhos', 'Foi aqui que os doze espelhos foram montados. Na bancada há um décimo terceiro, do tamanho de um prato, com uma etiqueta: "Para a menina do farol ver o próprio rosto."'],
    mark: ['Oitenta e um', 'Oitenta e um riscos em espiral e, no centro, uma pequena concavidade polida. Encostando o capacete ali, dá para sentir a lua bater, bem de leve, como um pulso.'],
    view: 'O planeta subiu branco, com uma mancha azul do tamanho de uma moeda. "Fomos nós", alguém disse. Ninguém respondeu, porque estava todo mundo olhando.',
  },
};
