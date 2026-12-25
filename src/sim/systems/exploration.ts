import { angle, type V3 } from '../../core/math';
import type { ResId } from '../../data/resources';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist } from '../state';
import type { Choice, PoiDef } from '../../data/campaigns/types';
import { poiRelic } from './museum';

export const SIGHT = 25;
const lastCell = new WeakMap<Colonist, number>();

export function reveal(sim: Sim, d: V3, r: number) {
  for (const c of sim.planet.grid.within(d, r / R)) sim.explored[c] = 1;
}
export function setPoi(sim: Sim, id: string, st: 'signal' | 'known' | 'done') {
  const cur = sim.s.pois[id], rank = { hidden: 0, signal: 1, known: 2, done: 3 };
  if (cur === undefined || rank[st] <= rank[cur]) return;
  sim.s.pois[id] = st; sim.bus.emit('poi', { id, state: st });
}
export function updateExploration(sim: Sim) {
  for (const c of sim.s.colonists) {
    const cell = sim.planet.grid.cellAt(c.pos), l = lastCell.get(c);
    if (l !== undefined && angle(sim.planet.grid.dir(l), c.pos) * R < 3) continue;
    lastCell.set(c, cell); reveal(sim, c.pos, SIGHT);
  }
  for (const p of sim.planet.pois) {
    const st = sim.s.pois[p.def.id];
    if ((st === 'hidden' || st === 'signal') && sim.explored[p.cell]) {
      setPoi(sim, p.def.id, 'known');
      sim.toast('find', `Local descoberto: ${p.def.name}`, p.dir);
    }
  }
}
export function openScene(sim: Sim, id: string, c: Colonist) {
  sim.s.scene = { poi: id, step: 0, who: c.id };
  sim.bus.emit('scene', { scene: sim.s.scene });
}
export const poiDef = (sim: Sim, id: string): PoiDef => sim.def.pois.find((p) => p.id === id)!;
const here = (sim: Sim, id: string) => sim.s.colonists.some((c) => c.id === id && c.down <= 0);
export function choiceLock(sim: Sim, ch: Choice, who: string): string | null {
  if (ch.need && !sim.has(ch.need)) return 'Faltam recursos';
  if (ch.who && ch.who !== who && !here(sim, ch.who)) {
    // Se a única saída da cena é de quem está longe (ou no espaço), quem chegou resolve sozinho.
    const sc = sim.s.scene, all = sc ? poiDef(sim, sc.poi).steps[sc.step].choices : [];
    return all.some((x) => x !== ch && (!x.who || x.who === who || here(sim, x.who)) && (!x.need || sim.has(x.need))) ? 'Indisponível' : null;
  }
  return null;
}
export function choose(sim: Sim, i: number) {
  const sc = sim.s.scene; if (!sc || sc.result) return;
  const ch = poiDef(sim, sc.poi).steps[sc.step].choices[i];
  if (!ch || choiceLock(sim, ch, sc.who)) return;
  if (ch.need) sim.pay(ch.need);
  if (ch.gain) sim.give(ch.gain);
  if (ch.hurt) { const c = sim.s.colonists.find((x) => x.id === ch.who) ?? sim.s.colonists.find((x) => x.id === sc.who)!; c.health = Math.max(12, c.health - ch.hurt); }
  if (ch.discover) discover(sim, ch.discover);
  sc.result = { text: ch.result, gain: ch.gain, hurt: ch.hurt };
  sim.bus.emit('scene', { scene: sc });
}
export function continueScene(sim: Sim) {
  const sc = sim.s.scene; if (!sc || !sc.result) return;
  const def = poiDef(sim, sc.poi);
  if (sc.step + 1 < def.steps.length) { sc.step++; sc.result = undefined; sim.bus.emit('scene', { scene: sc }); return; }
  sim.s.scene = null;
  if (def.gain) sim.give(def.gain);
  for (const d of def.discover ?? []) discover(sim, d);
  if (def.log) sim.s.logs.push({ poi: def.id, place: def.name, ...def.log, t: Math.round(sim.s.time) });
  setPoi(sim, def.id, 'done'); poiRelic(sim, def.id);
  for (const r of def.reveal ?? []) setPoi(sim, r, 'signal');
  sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `explorou ${def.name}` });
  if (def.after) sim.say(def.after);
  sim.bus.emit('scene', { scene: null });
}
export const FIND_NAMES: Record<string, string> = {
  bp_carbon: 'Projeto de captura de carbono', bp_magnet: 'Plantas do gerador magnético', bp_drones: 'Firmware dos drones', dna_bank: 'Banco genético da Arca',
  bp_core: 'Plantas do Núcleo planetário', bp_mirror: 'Sequência dos espelhos da Coroa', orbital_map: 'Mapa orbital',
};
export function discover(sim: Sim, id: string) {
  if (sim.s.finds.includes(id)) return;
  sim.s.finds.push(id); sim.bus.emit('find', { id });
  if (id === 'orbital_map') for (const p of sim.planet.pois) setPoi(sim, p.def.id, 'signal');
  sim.toast('find', `Descoberta: ${FIND_NAMES[id] ?? id}`);
}
export const gainText = (g?: Partial<Record<ResId, number>>) => g;
