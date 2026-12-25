import type { EnvState, NeedKey } from '../sim/state';
import type { Wild } from './wild';

export interface DiseaseDef {
  id: string; name: string; color: string;
  desc: string; cause: string; prevent: string;
  /** Chance por segundo de passar para quem está a menos de 4 m. Zero = não passa de pessoa para pessoa. */
  spread: number;
  /** Duração sem tratamento, em segundos. */
  dur: number;
  /** Multiplica o ritmo de trabalho e de caminhada. */
  slow: number;
  /** Saúde perdida por segundo, até um piso: ninguém morre de doença, mas pode precisar de resgate. */
  drain: number;
  /** Necessidades que caem mais rápido enquanto dura. */
  needs: Partial<Record<NeedKey, number>>;
  /** Segundos de estudo em um laboratório médico. */
  study: number;
  /** Peso do surto conforme o planeta: a colônia adoece do que o ambiente oferece. */
  risk: (e: EnvState, w: Wild, storm: number) => number;
}
const c01 = (x: number) => Math.max(0, Math.min(1, x));
export const DISEASES: DiseaseDef[] = [
  { id: 'dust', name: 'Febre da poeira', color: '#e0a35a', desc: 'Tosse seca e febre. A poeira fina passa pelos filtros gastos do capacete.', cause: 'Ar sujo e tempestades de areia', prevent: 'Purificar a atmosfera e cobrir o solo de verde.',
    spread: 0.004, dur: 260, slow: 0.68, drain: 0.1, needs: { energy: 1.8, water: 1.3 }, study: 150, risk: (e, _w, storm) => c01((62 - e.air) / 45) + storm * 0.8 },
  { id: 'swamp', name: 'Mal da água turva', color: '#9ab85a', desc: 'Dores e muita sede. Os micróbios das poças sobreviveram a tudo.', cause: 'Água contaminada', prevent: 'Purificar a água dos aquíferos.',
    spread: 0.0015, dur: 300, slow: 0.72, drain: 0.12, needs: { water: 2.4, food: 1.5 }, study: 170, risk: (e) => c01((58 - e.waterQ) / 46) * 0.8 },
  { id: 'spore', name: 'Gripe dos esporos', color: '#7fc97a', desc: 'Espirros sem fim. Fungos que dormiam no solo acordam junto com o verde.', cause: 'Vegetação jovem espalhando esporos', prevent: 'Diminui quando a mata amadurece e a biodiversidade sobe.',
    spread: 0.007, dur: 240, slow: 0.7, drain: 0.08, needs: { rest: 1.9, energy: 1.4 }, study: 190, risk: (e) => c01((e.veg - 4) / 14) * c01((62 - e.bio) / 40) },
  { id: 'lagoon', name: 'Febre da lagoa', color: '#6fa8e0', desc: 'Calafrios à noite. Vem com os mosquitos da água parada.', cause: 'Mosquitos das margens, quando os rios voltam', prevent: 'Sapos comem mosquitos: quanto mais sapos, menor o risco.',
    spread: 0, dur: 320, slow: 0.62, drain: 0.13, needs: { rest: 1.6, temp: 2, water: 1.4 }, study: 210, risk: (e, w) => c01((e.hydro - 14) / 16) * (1 - 0.75 * w.frog) * 0.9 },
];
export const DISEASE = Object.fromEntries(DISEASES.map((d) => [d.id, d])) as Record<string, DiseaseDef>;
export const OUTBREAK = { first: 13 * 60, every: [380, 620] as [number, number] };
