import type { EventId, Line } from './campaigns/types';

/** Duração de uma estação, em segundos de jogo (um dia e meio). O ano tem quatro. */
export const SEASON = 720;
/** O clima do planeta decide o ano de um mundo doente; curado, todo mundo volta a ter as quatro estações. */
export type Climate = 'hot' | 'cold';
/** 0 = morto, 1 = em recuperação, 2 = vivo. */
export type Vitality = 0 | 1 | 2;
export const VITALITY = ['Planeta morto', 'Planeta em recuperação', 'Planeta vivo'];
/** Restauração mínima para cada fase. */
export const VITAL_AT = [0, 0.3, 0.62];

export interface SeasonFx {
  /** Crescimento dos campos e tamanho da colheita. */
  crop: number; yield: number;
  sun: number; wind: number;
  /** Graus somados ao ar livre. */
  temp: number;
  /** Consumo de água da equipe. */
  thirst: number;
  /** Ritmo da vegetação. */
  regen: number;
  /** Pontos de hidrosfera por minuto, quando já há água correndo. */
  hydro: number;
  /** Intervalo entre desastres: maior que 1, mais calmaria. */
  calm: number;
  /** Quanto de insetos, flores, borboletas e sapos continua ativo. */
  fauna: number;
}
export const NO_FX: SeasonFx = { crop: 1, yield: 1, sun: 1, wind: 1, temp: 0, thirst: 1, regen: 1, hydro: 0, calm: 1, fauna: 1 };
export type Fall = 'dust' | 'snow' | 'leaves' | 'petals' | 'rain' | 'pollen';
export interface SeasonLook {
  /** Neve no chão, folhas de outono e flores a mais, de 0 a 1. */
  snow?: number; leaf?: number; bloom?: number;
  /** O que cai ou flutua no ar. */
  fall?: Fall;
  sky?: [string, number];
}
export interface SeasonDef { id: string; name: string; icon: 'sun' | 'wind' | 'leafy' | 'snow' | 'rain' | 'flower' | 'moon'; desc: string; fx: Partial<SeasonFx>; events?: Partial<Record<EventId, number>>; look: SeasonLook; say?: Line[] }

/** As quatro estações de um planeta vivo, na ordem do ano. */
export type LivingSeason = 'spring' | 'summer' | 'autumn' | 'winter';
const alive: SeasonDef[] = [
  { id: 'spring', name: 'Primavera', icon: 'flower', desc: 'Tudo brota ao mesmo tempo. A melhor hora para plantar e reflorestar.', fx: { crop: 1.3, regen: 1.45, hydro: 0.4, fauna: 1.15 }, events: { lightning: 1.4, sandstorm: 0.2, heatwave: 0.3 }, look: { bloom: 1, fall: 'petals' }, say: [{ who: 'maya', text: 'Olha o chão. Isso é primavera de verdade. Eu só conhecia de foto.' }] },
  { id: 'summer', name: 'Verão', icon: 'sun', desc: 'Dias claros e mar cheio de peixe. Painéis rendem mais e a sede também.', fx: { sun: 1.25, crop: 1.1, temp: 4, thirst: 1.15 }, events: { heatwave: 1.6, sandstorm: 0.4 }, look: { bloom: 0.4, fall: 'pollen', sky: ['#5fb8ff', 0.15] }, say: [{ who: 'alex', text: 'Calor bom. Existe calor bom. Precisei atravessar a galáxia para descobrir.' }] },
  { id: 'autumn', name: 'Outono', icon: 'leafy', desc: 'As copas ficam douradas e a colheita é a maior do ano.', fx: { yield: 1.4, wind: 1.15, regen: 0.9, fauna: 0.85 }, events: { sandstorm: 0.4 }, look: { leaf: 1, fall: 'leaves', sky: ['#ffb27a', 0.1] }, say: [{ who: 'maya', text: 'As folhas estão caindo. Ninguém se assuste: desta vez é porque está tudo certo.' }] },
  { id: 'winter', name: 'Inverno', icon: 'snow', desc: 'Neve leve, plantação devagar e noites longas. A terra descansa.', fx: { crop: 0.6, sun: 0.8, temp: -9, thirst: 0.9, regen: 0.7, fauna: 0.35, calm: 1.25 }, events: { heatwave: 0, blizzard: 1.5, sandstorm: 0.2 }, look: { snow: 0.62, leaf: 0.35, fall: 'snow', sky: ['#cfe0f2', 0.2] }, say: [{ who: 'iris', text: 'Precipitação em estado sólido. Nenhum dano previsto. Sugestão da biblioteca: bonecos.' }] },
];
const table: Record<Climate, [SeasonDef[], SeasonDef[]]> = {
  hot: [
    [
      { id: 'dust', name: 'Estação do pó', icon: 'wind', desc: 'O vento levanta o deserto. Turbinas rendem, painéis se cobrem de poeira e as tempestades são mais comuns.', fx: { wind: 1.4, sun: 0.85, crop: 0.95 }, events: { sandstorm: 2.2 }, look: { fall: 'dust', sky: ['#c58a55', 0.22] }, say: [{ who: 'iris', text: 'Este planeta ainda tem estações. A atual poderia se chamar pó.' }] },
      { id: 'furnace', name: 'Fornalha', icon: 'sun', desc: 'O sol castiga: mais energia nos painéis, mais sede e plantação lenta.', fx: { sun: 1.18, temp: 7, crop: 0.78, thirst: 1.2 }, events: { heatwave: 2.4 }, look: { sky: ['#ff9a4a', 0.2] }, say: [{ who: 'alex', text: 'Se a temporada boa é essa, não quero ver a de verdade.' }] },
      { id: 'still', name: 'Calmaria', icon: 'sun', desc: 'O vento some e o céu abre. Poucos desastres: aproveite para construir.', fx: { wind: 0.6, sun: 1.08, crop: 1.1, calm: 1.35 }, look: {} },
      { id: 'drycold', name: 'Frio seco', icon: 'moon', desc: 'Sem ar que segure o calor, as noites congelam. O dia alivia a fornalha, mas o sol rende menos.', fx: { temp: -9, sun: 0.85, crop: 0.9, thirst: 0.85 }, events: { heatwave: 0.1 }, look: { sky: ['#7f8fae', 0.2] } },
    ],
    [
      { id: 'firstrain', name: 'Primeiras chuvas', icon: 'rain', desc: 'O ar já segura água. As plantações crescem depressa e os rios sobem, com raios no pacote.', fx: { crop: 1.28, hydro: 0.7, sun: 0.88, thirst: 0.9, regen: 1.15 }, events: { lightning: 2, sandstorm: 0.5 }, look: { fall: 'rain', bloom: 0.3, sky: ['#8fa3b5', 0.22] }, say: [{ who: 'maya', text: 'Está chovendo. Está chovendo! Deixa os painéis para lá, vem ver!' }] },
      { id: 'drought', name: 'Estiagem', icon: 'sun', desc: 'Semanas sem nuvem. Painéis no máximo, campos com sede.', fx: { sun: 1.2, crop: 0.82, temp: 4, thirst: 1.15 }, events: { heatwave: 1.8 }, look: { leaf: 0.3, sky: ['#ffc78a', 0.14] } },
      { id: 'seedwind', name: 'Ventos de semente', icon: 'wind', desc: 'O vento agora carrega sementes em vez de areia: o verde avança sozinho.', fx: { wind: 1.25, regen: 1.35, crop: 1.05 }, events: { sandstorm: 1.2 }, look: { fall: 'pollen', leaf: 0.15 }, say: [{ who: 'iris', text: 'Analisei a poeira de hoje. Doze por cento são sementes.' }] },
      { id: 'chill', name: 'Friagem', icon: 'moon', desc: 'O primeiro frio de um planeta que voltou a ter ar. Campos lentos, noites longas.', fx: { temp: -6, crop: 0.82, sun: 0.86, regen: 0.85, fauna: 0.7 }, events: { heatwave: 0.1 }, look: { snow: 0.16, sky: ['#a9bccd', 0.18] } },
    ],
  ],
  cold: [
    [
      { id: 'whitewind', name: 'Vento branco', icon: 'wind', desc: 'Neve seca corre rente ao chão. Turbinas rendem mais, o frio morde.', fx: { wind: 1.45, temp: -5, sun: 0.92 }, events: { blizzard: 2.2, sandstorm: 1.6 }, look: { fall: 'snow', snow: 0.3, sky: ['#dfe8f2', 0.2] }, say: [{ who: 'iris', text: 'Vento a noventa por hora, com neve. A neve é a parte boa.' }] },
      { id: 'lowsun', name: 'Sol baixo', icon: 'sun', desc: 'O sol dá a volta no horizonte. É a trégua do ano: mais luz e menos frio.', fx: { sun: 1.18, temp: 6, crop: 1.12, calm: 1.25 }, look: { sky: ['#ffd9a8', 0.14] } },
      { id: 'crack', name: 'Estação dos estalos', icon: 'moon', desc: 'O gelo se parte e o chão reclama. A pressão sobe nos vulcões, mas o ar fica parado.', fx: { wind: 0.7, crop: 1, sun: 1 }, look: { sky: ['#b7c6dd', 0.12] } },
      { id: 'longnight', name: 'Noite longa', icon: 'moon', desc: 'O sol mal aparece. Guarde combustível e fique perto do calor.', fx: { sun: 0.62, temp: -8, crop: 0.82, thirst: 0.9 }, events: { blizzard: 1.5 }, look: { fall: 'snow', snow: 0.2, sky: ['#22304e', 0.35] }, say: [{ who: 'alex', text: 'Que horas são? Não, sério. Alguém sabe?' }] },
    ],
    [
      { id: 'thaw', name: 'Degelo', icon: 'rain', desc: 'A neve vira água. Rios sobem e o solo descoberto aceita plantio.', fx: { hydro: 0.8, crop: 1.22, temp: 4, regen: 1.2 }, look: { bloom: 0.3, fall: 'rain', sky: ['#b9d3e6', 0.14] }, say: [{ who: 'maya', text: 'Escuta. É água pingando. O planeta inteiro está pingando.' }] },
      { id: 'shortsummer', name: 'Verão curto', icon: 'sun', desc: 'Poucas semanas de calor. Tudo o que é vivo tem pressa.', fx: { sun: 1.22, crop: 1.28, temp: 7, regen: 1.3 }, look: { bloom: 0.8, fall: 'pollen' } },
      { id: 'firstfrost', name: 'Primeira geada', icon: 'leafy', desc: 'As folhas mudam de cor da noite para o dia. Colha antes do inverno.', fx: { temp: -3, yield: 1.25, regen: 0.9, wind: 1.15, fauna: 0.8 }, look: { leaf: 0.8, snow: 0.1, fall: 'leaves' } },
      { id: 'mildwinter', name: 'Inverno manso', icon: 'snow', desc: 'Ainda é inverno, mas agora ele tem data para acabar.', fx: { sun: 0.76, temp: -7, crop: 0.72, regen: 0.75, fauna: 0.4 }, events: { blizzard: 1.6 }, look: { snow: 0.55, fall: 'snow', sky: ['#d5e2f0', 0.22] } },
    ],
  ],
};
export const seasonDef = (c: Climate, v: Vitality, i: number): SeasonDef => (v === 2 ? alive : table[c][v])[((i % 4) + 4) % 4];
/** Estação em que a missão pousa: a mais branda de cada clima. */
export const FIRST_SEASON: Record<Climate, number> = { hot: 2, cold: 1 };
