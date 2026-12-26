import type { MultKey } from '../../data/techs';
import { FAR, FARD, FARS, type FarId, type ToolId } from '../../data/far';
import type { Sim } from '../sim';
import type { FarS } from '../state';
import { rejoice } from './family';
import { addRelic } from './museum';
import { addResearch } from './research';

/** Sondas distantes: viajam sozinhas, param em três lugares, e a energia não dá para olhar tudo de uma vez. */
export const farKey = (to: FarId, stage: number, k: ToolId) => `${to}.${FARD[to].stages[stage].id}.${k}`;
export const probeTo = (sim: Sim, to: FarId) => sim.s.far.list.find((p) => p.to === to && p.ph !== 'end');
export const foundOf = (sim: Sim, to: FarId) => sim.s.far.found.filter((k) => k.startsWith(to + '.'));
export function sendFar(sim: Sim, to: FarId) { sim.s.far.list = sim.s.far.list.filter((p) => p.to !== to); sim.s.far.list.push({ to, ph: 'cruise', t: 0, stage: 0, e: 100, sig: null }); sim.once('far'); }
export function whyNoTool(sim: Sim, p: FarS, k: ToolId): string | null { if (p.ph !== 'there') return 'A sonda ainda está viajando'; if (p.sig) return 'Esperando o sinal chegar'; if (sim.s.far.found.includes(farKey(p.to, p.stage, k))) return 'Já descoberto'; return p.e < FAR.tool ? 'Sem energia para isso' : null; }
export function useTool(sim: Sim, p: FarS, k: ToolId): boolean { if (whyNoTool(sim, p, k)) return false; p.e -= FAR.tool; p.sig = { k, t: FAR.signal }; return true; }
export function whyNoMove(sim: Sim, p: FarS): string | null { return p.ph !== 'there' ? 'A sonda ainda está viajando' : p.sig ? 'Esperando o sinal chegar' : p.stage < 2 && p.e < FAR.move ? 'Sem energia para a manobra' : null; }
/** Próxima parada; depois da última, a sonda se despede. */
export function moveOn(sim: Sim, p: FarS): boolean {
  if (whyNoMove(sim, p)) return false; if (p.stage < 2) { p.stage++; p.e -= FAR.move; sim.bus.emit('far', { to: p.to, what: 'move' }); return true; }
  p.ph = 'end'; sim.s.far.n++; sim.toast('info', p.to === 'giant' ? 'A sonda mandou o último sinal de dentro das nuvens' : 'A sonda desligou a luz para não incomodar ninguém', undefined, 'probe'); sim.bus.emit('far', { to: p.to, what: 'end' }); return true;
}
export function farMult(sim: Sim, k: MultKey): number { const n = sim.s.far.found.length; if (!n) return 1; let m = k === 'research' ? 1 + n * FAR.keep : 1; for (const f of FARS) if (f.prize.k === k && foundOf(sim, f.id).length === 9) m *= f.prize.v; return m; }
/** Uma vez por segundo. */
export function updateFar(sim: Sim, dt: number) {
  for (const p of sim.s.far.list) {
    p.t += dt; const d = FARD[p.to]; if (p.ph === 'cruise' && p.t >= FAR.cruise) { p.ph = 'there'; p.t = 0; sim.toast('find', `A sonda chegou a ${d.name}. Veja no painel Órbita`, undefined, 'probe'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `viu ${d.name} de perto` }); addRelic(sim, d.relic); sim.once('far:' + p.to); sim.bus.emit('far', { to: p.to, what: 'there' }); }
    if (p.sig) { p.sig.t -= dt; if (p.sig.t <= 0) { const k = farKey(p.to, p.stage, p.sig.k), f = d.stages[p.stage].finds[p.sig.k]; p.sig = null; sim.s.far.found.push(k); sim.s.far.last = k; addResearch(sim, FAR.sci); rejoice(sim, sim.s.colonists, 0.12); sim.toast('find', `${d.name}: ${f.name}`, undefined, 'probe'); sim.bus.emit('far', { to: p.to, what: 'found' }); if (foundOf(sim, p.to).length === 9) { sim.toast('good', `Tudo descoberto em ${d.name}. ${d.prize.text}`, undefined, 'probe'); sim.once('far:all'); } if (k === 'ice.under.cam') sim.once('far:life'); } }
  }
}
