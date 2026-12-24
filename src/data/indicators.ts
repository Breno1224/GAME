import type { EnvKey } from './buildings';
export interface IndDef { key: EnvKey; name: string; short: string; unit: string; dec: number; desc: string; low?: boolean; max: number; good: number }
/** `low`: quanto menor, melhor. `good`: valor considerado recuperado. */
export const INDICATORS: IndDef[] = [
  { key: 'mag', name: 'Campo magnético', short: 'Campo magn.', unit: '%', dec: 0, max: 100, good: 80, desc: 'O escudo do planeta. Sem ele, o vento estelar arranca a atmosfera e a radiação chega ao solo.' },
  { key: 'press', name: 'Pressão atmosférica', short: 'Pressão', unit: '%', dec: 0, max: 100, good: 88, desc: 'Quanto ar o planeta consegue segurar. Limitada pelo campo magnético.' },
  { key: 'air', name: 'Qualidade atmosférica', short: 'Qualidade do ar', unit: '%', dec: 0, max: 100, good: 75, desc: 'Poeira, toxinas e gases de efeito estufa. Solo exposto volta a sujar o ar.' },
  { key: 'o2', name: 'Concentração de oxigênio', short: 'Oxigênio', unit: '%', dec: 1, max: 21, good: 19, desc: 'Precisa de pressão para se manter. Vegetação produz de graça.' },
  { key: 'temp', name: 'Temperatura global', short: 'Temperatura', unit: '°C', dec: 1, max: 60, good: 26, low: true, desc: 'Aproxima-se do ideal com ar limpo, água, vegetação e regulação térmica.' },
  { key: 'waterQ', name: 'Qualidade da água', short: 'Qual. da água', unit: '%', dec: 0, max: 100, good: 70, desc: 'Ar sujo produz chuva ácida e limita a limpeza dos aquíferos.' },
  { key: 'hydro', name: 'Hidrosfera', short: 'Hidrosfera', unit: '%', dec: 0, max: 100, good: 75, desc: 'Volume de rios, lagos e oceanos. Calor demais evapora, pressão de menos também.' },
  { key: 'soil', name: 'Fertilidade do solo', short: 'Solo', unit: '%', dec: 0, max: 100, good: 60, desc: 'Exige água limpa e temperatura suportável. Raízes seguram o que foi conquistado.' },
  { key: 'bio', name: 'Biodiversidade', short: 'Biodiversidade', unit: '%', dec: 0, max: 100, good: 55, desc: 'Vegetação mais fauna. Responde a tudo o que está acima.' },
  { key: 'rad', name: 'Nível de radiação', short: 'Radiação', unit: '%', dec: 0, max: 100, good: 15, low: true, desc: 'Diminui com campo magnético forte e oxigênio na alta atmosfera.' },
];
export const IND = Object.fromEntries(INDICATORS.map((i) => [i.key, i])) as Record<EnvKey, IndDef>;
export const stateName = (p: number) => (p < 0.12 ? 'Crítico' : p < 0.35 ? 'Degradado' : p < 0.65 ? 'Em recuperação' : p < 0.98 ? 'Estável' : 'Recuperado');
