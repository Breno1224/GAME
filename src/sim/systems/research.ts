import { scoutFall } from './falls';
import { BUILDINGS } from '../../data/buildings';
import { TECHS, TECH_IDS } from '../../data/techs';
import type { Sim } from '../sim';
import type { Building } from '../state';

/** Motivo pelo qual uma tecnologia ainda não pode ser pesquisada. */
export function techLock(sim: Sim, id: string): string | null {
  const t = TECHS[id];
  if (sim.tech(id)) return 'Concluída';
  if (!sim.techExists(id)) return 'Não existe neste planeta';
  const miss = t.req.filter((r) => !sim.tech(r));
  if (miss.length) return `Exige ${miss.map((m) => TECHS[m].name).join(' e ')}`;
  if (t.need && !sim.s.finds.includes(t.need)) return 'Exige uma descoberta: explore o planeta';
  if (t.level >= 3 && !sim.active('lab').length) return 'Exige uma Estação de pesquisa';
  if (t.level >= 4 && !sim.active('lab').some((b) => b.level >= 2)) return 'Exige Estação de pesquisa nível 2';
  if (!sim.active('lab').length && !sim.active('workshop').length) return 'Exige uma Oficina';
  return null;
}
/** Esta bancada pode avançar a pesquisa atual? */
export function labFor(sim: Sim, b: Building): boolean {
  const r = sim.s.research; if (!r || !r.paid || b.paused || b.hp <= 0) return false;
  const lv = TECHS[r.id].level;
  if (b.type === 'workshop') return lv <= 2 && !sim.active('lab').length;
  return !!BUILDINGS[b.type].research && (lv < 4 || b.level >= 2);
}
export function startResearch(sim: Sim, id: string): boolean {
  if (techLock(sim, id)) return false;
  const s = sim.s;
  if (s.research && s.research.id !== id) { if (s.research.paid) { if (!s.techQueue.includes(id)) s.techQueue.push(id); return true; } }
  s.research = { id, done: 0, paid: false };
  s.techQueue = s.techQueue.filter((x) => x !== id);
  tryPay(sim);
  return true;
}
function tryPay(sim: Sim) {
  const r = sim.s.research; if (!r || r.paid) return;
  if (sim.has(TECHS[r.id].cost)) { sim.pay(TECHS[r.id].cost); r.paid = true; }
}
export function addResearch(sim: Sim, n: number) {
  const r = sim.s.research; if (!r || !r.paid) return;
  r.done += n * sim.mult('research');
  if (r.done >= TECHS[r.id].time) finishTech(sim, r.id);
}
export function finishTech(sim: Sim, id: string) {
  const s = sim.s; if (sim.tech(id)) return;
  s.techs.push(id); s.research = null; if (id === 'hydro') scoutFall(sim);
  s.stats.timeline.push({ t: Math.round(s.time), what: `pesquisou ${TECHS[id].name}` });
  for (const b of s.buildings) if (!b.recipe && BUILDINGS[b.type].recipes) b.recipe = sim.recipesOf(b.type)[0]?.id ?? null;
  sim.life.dirty = true;
  sim.bus.emit('tech', { id });
  sim.toast('good', `Pesquisa concluída: ${TECHS[id].name}`, undefined, 'lab');
}
export function updateResearch(sim: Sim) {
  const s = sim.s;
  if (!s.research) while (s.techQueue.length) { const id = s.techQueue.shift()!; if (!techLock(sim, id)) { startResearch(sim, id); break; } }
  tryPay(sim);
  // Estações melhoradas seguem processando dados mesmo sem ninguém na bancada.
  const r = s.research; if (!r?.paid) return;
  for (const b of sim.active('lab')) if (b.level >= 2 && b.pw > 0.5 && labFor(sim, b)) { addResearch(sim, 0.5 * 0.22 * (b.level - 1)); if (!s.research) break; }
}
export const availableTechs = (sim: Sim) => TECH_IDS.filter((id) => !techLock(sim, id));
