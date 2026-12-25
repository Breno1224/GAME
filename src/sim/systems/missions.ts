import { RESOURCES } from '../../data/resources';
import { BUILDINGS } from '../../data/buildings';
import { TECHS } from '../../data/techs';
import { IND } from '../../data/indicators';
import type { Mission, Objective } from '../../data/campaigns/types';
import type { Sim } from '../sim';
import { startOf } from './environment';
import { setPoi } from './exploration';
import { thawPct } from './ice';
import { isDecor } from './decor';

/** Valor atual e meta de um objetivo. */
export function measure(sim: Sim, o: Objective): [number, number] {
  const s = sim.s;
  switch (o.k) {
    case 'gather': return [s.stats.gathered[o.res] ?? 0, o.n];
    case 'produce': return [s.stats.produced[o.res] ?? 0, o.n];
    case 'build': return [Math.max(sim.active(o.id).length, Math.min(o.n, s.stats.built[o.id] ?? 0)), o.n];
    case 'total': return [s.buildings.filter((b) => b.state === 'active' && b.type !== 'capsule' && b.type !== 'pylon' && !isDecor(b.type)).length, o.n];
    case 'tech': return [sim.tech(o.id) ? 1 : 0, 1];
    case 'explore': return [s.pois[o.id] === 'done' ? 1 : 0, 1];
    case 'env': { const d = IND[o.key], v = s.env[o.key]; if (!d.low) return [v, o.v]; const v0 = startOf(sim.def, o.key); return [Math.max(0, v0 - v), Math.max(0.1, v0 - o.v)]; }
    case 'run': return [s.stats.run[o.id] ?? 0, o.secs];
    case 'links': return [s.links.length, o.n];
    case 'power': return [s.stats.maxKw, o.kw];
    case 'species': return [Object.keys(s.species).length, o.n];
    case 'level': return [Math.max(0, ...sim.active(o.id).map((b) => b.level)), o.n];
    case 'thaw': return [thawPct(sim), o.v];
    case 'orbit': return [s.stats.orbit ? 1 : 0, 1];
    case 'core': return [s.core.wave, 1];
  }
}
export function goalText(sim: Sim, o: Objective): string {
  switch (o.k) {
    case 'gather': return `Colete ${RESOURCES[o.res].name.toLowerCase()}`;
    case 'produce': return `Produza ${RESOURCES[o.res].name.toLowerCase()}`;
    case 'build': return `Construa: ${BUILDINGS[o.id].name}`;
    case 'total': return 'Construções ativas na colônia';
    case 'tech': return `Pesquise: ${TECHS[o.id].name}`;
    case 'explore': { const p = sim.def.pois.find((x) => x.id === o.id)!; return `Explore: ${p.name}`; }
    case 'env': return `${IND[o.key].name}: ${IND[o.key].low ? 'até' : ''} ${o.v}${IND[o.key].unit === '%' ? '%' : ' ' + IND[o.key].unit}`.replace('  ', ' ');
    case 'run': return `Opere: ${BUILDINGS[o.id].name}`;
    case 'links': return 'Instale esteiras ou tubulações';
    case 'power': return 'Gere energia na rede (kW)';
    case 'species': return 'Reintroduza espécies';
    case 'level': return `Melhore: ${BUILDINGS[o.id].name} (nível ${o.n})`;
    case 'thaw': return `Derreta o gelo do planeta: ${o.v}%`;
    case 'orbit': return 'Afaste a câmera até ver o planeta inteiro';
    case 'core': return 'Sincronize o Núcleo planetário';
  }
}
export const currentMission = (sim: Sim): Mission | undefined => sim.def.missions[sim.s.mission];

export function startMission(sim: Sim, i: number) {
  const s = sim.s, m = sim.def.missions[i];
  s.mission = i; s.missionT = 0; s.missionDone = false; s.goals = m ? m.goals.map(() => 0) : [];
  if (!m) return;
  for (const g of m.goals) if (g.o.k === 'explore') setPoi(sim, g.o.id, 'signal');
  sim.say(m.intro);
  sim.bus.emit('mission', { index: i, phase: 'start' });
}
export function checkMissions(sim: Sim) {
  const s = sim.s, m = currentMission(sim); if (!m || s.missionDone) return;
  let all = true;
  m.goals.forEach((g, i) => {
    const [v, n] = measure(sim, g.o), k = Math.min(1, v / n), was = s.goals[i];
    // Objetivo cumprido não volta atrás.
    s.goals[i] = was >= 1 ? 1 : k;
    if (was < 1 && k >= 1) sim.toast('good', `Objetivo cumprido: ${g.text ?? goalText(sim, g.o)}`);
    if (s.goals[i] < 1) all = false;
  });
  if (!all) return;
  s.missionDone = true;
  s.stats.timeline.push({ t: Math.round(s.time), what: `concluiu a missão ${s.mission + 1}: ${m.title}` });
  if (m.reward) sim.give(m.reward);
  sim.say(m.outro);
  sim.bus.emit('mission', { index: s.mission, phase: 'done' });
  if (s.mission + 1 < sim.def.missions.length) startMission(sim, s.mission + 1);
}
