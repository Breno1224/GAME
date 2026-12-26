import { floorCare } from './floors';
import { angle, clamp } from '../../core/math';
import { DISEASE, DISEASES, OUTBREAK } from '../../data/diseases';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, DiseaseS } from '../state';
import { isKid, stage } from './population';

export const blankDiseases = (): Record<string, DiseaseS> => Object.fromEntries(DISEASES.map((d) => [d.id, { seen: false, study: 0, doses: 0, cases: 0 }]));
export const studied = (sim: Sim, id: string) => (sim.s.health.dis[id]?.study ?? 0) >= 1;
export const guarded = (sim: Sim, c: Colonist, id: string) => !!c.immune[id] || (c.resist[id] ?? 0) > sim.s.time;
/** Quem ainda precisa da vacina. Quem está com a própria doença espera sarar. */
export const lacks = (sim: Sim, id: string) => sim.s.colonists.filter((c) => !c.immune[id] && c.sick?.id !== id);
/** Doses que faltam produzir: uma por pessoa sem imunidade. */
export const doseGap = (sim: Sim, id: string) => (studied(sim, id) ? lacks(sim, id).length - sim.s.health.dis[id].doses : 0);
export const riskOf = (sim: Sim, id: string) => Math.max(0, DISEASE[id].risk(sim.s.env, sim.s.wild, Math.min(1, sim.eventPower('sandstorm'))));

/** A doença que o laboratório deve estudar agora: a escolhida pelo jogador ou a com mais casos. */
export function studyTarget(sim: Sim): string | null {
  const H = sim.s.health, open = (id: string) => H.dis[id]?.seen && H.dis[id].study < 1;
  if (H.focus && open(H.focus)) return H.focus;
  const l = DISEASES.filter((d) => open(d.id)).sort((a, b) => H.dis[b.id].study - H.dis[a.id].study || H.dis[b.id].cases - H.dis[a.id].cases);
  return l[0]?.id ?? null;
}
export function addStudy(sim: Sim, id: string, n: number) {
  const d = sim.s.health.dis[id]; if (d.study >= 1) return;
  d.study = Math.min(1, d.study + n / DISEASE[id].study);
  if (d.study < 1) return;
  sim.toast('good', `${DISEASE[id].name} estudada: a vacina já pode ser produzida`, undefined, 'cross');
  sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `decifrou a doença ${DISEASE[id].name}` });
  sim.bus.emit('studied', { disease: id }); sim.once('studied');
  for (const b of sim.active('medlab')) pickVaccine(sim, b);
}
/** Troca a produção para a vacina mais necessária quando a bancada está livre. */
export function pickVaccine(sim: Sim, b: Building) {
  if (b.busy || (b.recipe && doseGap(sim, b.recipe.slice(3)) > 0)) return;
  const best = DISEASES.map((d) => ({ id: d.id, n: doseGap(sim, d.id) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n)[0];
  if (best) { if (b.recipe) sim.setRecipe(b, 'vx_' + best.id); else b.recipe = 'vx_' + best.id; }
}

export function infect(sim: Sim, c: Colonist, id: string): boolean {
  if (c.sick || c.down > 0 || guarded(sim, c, id)) return false;
  const def = DISEASE[id], d = sim.s.health.dis[id], first = !d.seen;
  c.sick = { id, t: 0, dur: def.dur * sim.rng.range(0.85, 1.2) }; d.seen = true; d.cases++;
  sim.toast('warn', `${c.name} pegou ${def.name}`, c.pos, 'cross');
  sim.bus.emit('sick', { id: c.id, disease: id });
  if (first) sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `registrou o primeiro caso de ${def.name}` });
  sim.once('sick'); sim.once('sick:' + id);
  return true;
}
export function cure(sim: Sim, c: Colonist) {
  const id = c.sick?.id; if (!id) return;
  c.sick = null; c.resist[id] = sim.s.time + 1500;
  sim.toast('good', `${c.name} sarou`, c.pos, 'heart');
}
export function vaccinate(sim: Sim, c: Colonist, id: string): boolean {
  const d = sim.s.health.dis[id]; if (d.doses < 1 || c.immune[id]) return false;
  d.doses--; c.immune[id] = 'vac';
  if (!lacks(sim, id).length) sim.toast('good', `Toda a colônia está imune: ${DISEASE[id].name}`, undefined, 'cross');
  sim.once('vaccine'); return true;
}
/** Próxima vacina que esta pessoa pode tomar agora, ou null. */
export function vaccineFor(sim: Sim, c: Colonist): string | null {
  for (const d of DISEASES) if (sim.s.health.dis[d.id].doses >= 1 && !c.immune[d.id] && c.sick?.id !== d.id) {
    // Não chama mais gente do que há doses.
    const going = sim.s.colonists.filter((x) => x !== c && x.task?.kind === 'vaccine' && x.task.poi === d.id).length;
    if (going < sim.s.health.dis[d.id].doses) return d.id;
  }
  return null;
}
/** Manda vacinar todos os que ainda não têm imunidade, até onde as doses alcançam. */
export function callVaccine(sim: Sim, id: string): number {
  const lab = sim.active('medlab')[0]; if (!lab) return 0; let n = Math.floor(sim.s.health.dis[id].doses), k = 0;
  for (const c of lacks(sim, id)) { if (n <= 0) break; if (c.down > 0 || c.task?.kind === 'vaccine') continue; c.task = { kind: 'vaccine', b: lab.id, poi: id, phase: 0, t: 0 }; c.path = undefined; c.pathKey = undefined; n--; k++; }
  return k;
}

/** Um passo por segundo: surtos, contágio, evolução e cura. */
export function updateHealth(sim: Sim, dt: number) {
  const s = sim.s, H = s.health, g = sim.rng;
  if (s.time >= H.next) {
    H.next = s.time + g.range(...OUTBREAK.every) * clamp(6 / (s.colonists.length + 2), 0.75, 1.5);
    if (!s.core.on && !s.ended || g.chance(0.35)) {
      const w = DISEASES.map((d) => ({ id: d.id, w: riskOf(sim, d.id) * (H.dis[d.id].cases ? 1 : 1.6) })), tot = w.reduce((a, x) => a + x.w, 0);
      // Em um mundo curado o risco total encolhe e muitas janelas passam sem surto.
      if (tot > 0.05 && g.chance(Math.min(1, tot * 1.6))) {
        let r = g.next() * tot; const id = (w.find((x) => (r -= x.w) <= 0) ?? w[0]).id;
        const at = s.colonists.filter((c) => !c.sick && c.down <= 0 && !guarded(sim, c, id) && stage(c) !== 'baby');
        // Colônia maior, surto maior.
        for (let k = 0; k <= Math.floor(s.colonists.length / 9) && at.length; k++) infect(sim, at.splice(Math.floor(g.next() * at.length), 1)[0], id);
      }
    }
  }
  for (const c of s.colonists) {
    if (!c.sick) continue;
    const def = DISEASE[c.sick.id], lab = c.inside > 0 && c.task?.kind === 'care' ? sim.b(c.task.b) : undefined, resting = !!lab && c.anim === 'rest';
    const care = resting ? (lab!.type === 'medlab' && lab!.pw > 0.05 ? 3 + (lab!.level - 1) * 0.75 + floorCare(lab!) : 1.6) : 1;
    c.sick.t += dt * care * (c.sweet ? 1.3 : 1) * sim.nurse;
    if (!resting) c.health = Math.max(Math.min(c.health, isKid(c) ? 45 : 24), c.health - def.drain * dt);
    if (c.sick.t >= c.sick.dur) { cure(sim, c); continue; }
    // Contágio: quem está recolhido não passa a doença adiante.
    if (def.spread && c.inside <= 0) for (const o of s.colonists) if (o !== c && !o.sick && o.inside <= 0 && Math.abs(o.pos.x - c.pos.x) < 0.04 && angle(o.pos, c.pos) * R < 4 && g.chance(def.spread * dt)) infect(sim, o, def.id);
  }
}
