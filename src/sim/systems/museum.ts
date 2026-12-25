import { RELIC, RELICS, RELIC_ODDS, SETS, type RelicDef, type SetId } from '../../data/relics';
import type { MultKey } from '../../data/techs';
import type { Sim } from '../sim';

/** Peças que existem neste planeta: as ruínas são de cada um, o resto é comum. */
const own = new WeakMap<Sim, RelicDef[]>();
export function relicsOf(sim: Sim, set?: SetId): RelicDef[] {
  let l = own.get(sim); if (!l) { l = RELICS.filter((r) => (!r.only || r.only === sim.def.id) && r.not !== sim.def.id && (r.isle === undefined || r.isle < sim.isles.length)); own.set(sim, l); }
  return set ? l.filter((r) => r.set === set) : l;
}
export const hasRelic = (sim: Sim, id: string) => sim.s.relics.some((r) => r.id === id);
export const setDone = (sim: Sim, set: SetId) => { const l = relicsOf(sim, set); return l.length > 0 && l.every((r) => hasRelic(sim, r.id)); };
export const museumOpen = (sim: Sim) => sim.s.buildings.some((b) => b.type === 'museum' && b.state === 'active' && b.hp > 0);

/** O que as coleções completas ensinam: vale enquanto o museu estiver de pé. */
export function museumMult(sim: Sim, k: MultKey): number {
  if (!sim.s.relics.length) return 1; let c = memo.get(sim);
  // Lido por toda a equipe a cada passo: refaz a conta uma vez por segundo.
  if (!c || c.n !== sim.s.relics.length || Math.abs(sim.s.time - c.t) >= 1) { c = { t: sim.s.time, n: sim.s.relics.length, m: {} }; if (museumOpen(sim)) for (const x of SETS) if (setDone(sim, x.id)) c.m[x.bonus.k] = (c.m[x.bonus.k] ?? 1) * x.bonus.v; memo.set(sim, c); }
  return c.m[k] ?? 1;
}
const memo = new WeakMap<Sim, { t: number; n: number; m: Partial<Record<MultKey, number>> }>();
/** Guarda uma peça nova. `quiet` serve para completar salvamentos de versões antigas. */
export function addRelic(sim: Sim, id: string, quiet = false): boolean {
  const r = RELIC[id]; if (!r || hasRelic(sim, id) || (r.only && r.only !== sim.def.id) || r.not === sim.def.id) return false;
  sim.s.relics.push({ id, t: Math.round(sim.s.time) }); if (quiet) return true;
  const open = museumOpen(sim), whole = setDone(sim, r.set), set = SETS.find((x) => x.id === r.set)!;
  sim.toast('find', `Para o museu: ${r.name}`, undefined, 'museum'); sim.bus.emit('relic', { id });
  sim.once('relic');
  if (whole) { sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `completou a coleção "${set.name}"` }); sim.toast('good', open ? `Coleção completa: ${set.name}. ${set.bonus.text}.` : `Coleção completa: ${set.name}. Construa o Museu para receber o bônus.`, undefined, 'museum'); sim.once('set'); }
  return true;
}
/** Sorteia uma peça que ainda falta nesta coleção. `sure` garante o achado. */
export function rollRelic(sim: Sim, set: 'sea' | 'kids' | 'orbit', sure = false): boolean {
  const left = relicsOf(sim, set).filter((r) => !hasRelic(sim, r.id)); if (!left.length || (!sure && !sim.rng.chance(RELIC_ODDS[set]))) return false;
  return addRelic(sim, sim.rng.pick(left).id);
}
export const poiRelic = (sim: Sim, poi: string, quiet = false) => { const r = relicsOf(sim, 'ruins').find((x) => x.poi === poi); return !!r && addRelic(sim, r.id, quiet); };
export const isleRelic = (sim: Sim, i: number, quiet = false) => { const r = relicsOf(sim, 'isles').find((x) => x.isle === i); return !!r && addRelic(sim, r.id, quiet); };
/** Uma erupção deixa uma peça; o vidro negro só nasce das fortes. */
export function fireRelic(sim: Sim, strong: boolean) { for (const id of strong ? ['f_glass', 'f_bomb', 'f_hair'] : ['f_bomb', 'f_hair']) if (addRelic(sim, id)) return; }

/** Momentos da própria colônia. Lê o estado, então vale também para partidas antigas. */
export function checkOurs(sim: Sim, quiet = false) {
  // No começo do jogo, o guia fala sozinho.
  if (!quiet && sim.s.time < 480) return;
  const s = sim.s, st = s.stats, mark = (id: string, ok: boolean) => { if (ok && !hasRelic(sim, id)) addRelic(sim, id, quiet); };
  mark('h_patch', !!(st.built.shelter || st.built.home)); mark('h_wheat', (st.produced.food ?? 0) >= 8); mark('h_flower', s.wild.flower >= 0.04);
  mark('h_shoe', s.pop.born > 0); mark('h_pin', s.orbit.launches > 0); mark('h_helmet', sim.helmetsOff);
}
/** Partidas de antes do museu: tudo o que já foi explorado conta. */
export function backfill(sim: Sim) {
  for (const [id, st] of Object.entries(sim.s.pois)) if (st === 'done') poiRelic(sim, id, true);
  sim.s.isles.forEach((o, i) => { if (o.done) isleRelic(sim, i, true); });
  let n = 0, big = false; for (const v of sim.s.volcanoes) { n += v.count; big ||= !!v.last?.strong; }
  if (n > 0) addRelic(sim, 'f_bomb', true); if (n > 1) addRelic(sim, 'f_hair', true); if (big) addRelic(sim, 'f_glass', true);
  checkOurs(sim, true);
}
/** Aconchego que o museu dá à vila: quanto mais cheio, melhor o passeio. */
export const museumCharm = (sim: Sim) => sim.s.relics.length * 0.4;
