import { ARK, ARK_END, ARK_ENDS, ARK_IDS, ARK_LOG, ARK_LOGS, ARK_NAME, ARK_NEWS, ARK_PARTS, ARK_ROOMS, ARK_THINGS, type ArkEnd, type ArkRoom, type ArkThing } from '../../data/ark';
import type { Bag, ResId } from '../../data/resources';
import { listed } from '../../core/text';
import { makePuzzle, rotate, solved } from '../puzzles';
import type { MultKey } from '../../data/techs';
import type { Sim } from '../sim';
import type { ArkS, Colonist } from '../state';
import { findBook } from './library';
import { addRelic } from './museum';
import { drop, fitToFly } from './orbit';

/** Nave-mãe: viagem de abordagem, portas, luz, coisas para achar e o destino que ela vai ter. */
export const blankArk = (): ArkS => ({ known: false, ph: 'none', t: 0, crew: [], trips: 0, at: 'n_eclusa', seen: [], open: [], lit: [], took: [], cells: 0, puz: null, main: false, end: null, hold: {}, spot: 0, news: 0, nt: 0 });
export const arkName = (sim: Sim) => ARK_NAME[sim.def.id];
/** A nave ainda está no céu: nem desmontada, nem a caminho de outro mundo. */
export const arkThere = (sim: Sim) => { const A = sim.s.ark; return A.known && (!A.end || A.end === 'farol' || A.ph === 'in'); };
export const arkFolk = (sim: Sim): Colonist[] => sim.s.ark.crew;
export function whyNoArk(sim: Sim, ids: string[]): string | null {
  if (!ids.length) return 'Escolha quem vai'; if (ids.length > ARK.seats) return `A nave de abordagem leva até ${ARK.seats} pessoas`;
  if (sim.adults.length - ids.length < ARK.stay) return `Pelo menos ${ARK.stay} pessoas adultas precisam ficar`;
  return ids.some((id) => { const c = sim.s.colonists.find((x) => x.id === id); return !c || !fitToFly(c); }) ? 'Alguém não está em condições de voar' : null;
}
/** Fim da subida do foguete: a tripulação segue para a nave-mãe. */
export function departArk(sim: Sim, crew: Colonist[]) { const A = sim.s.ark; A.crew = crew; A.ph = 'go'; A.t = 0; A.at = 'n_eclusa'; A.trips++; sim.bus.emit('ark', { what: 'go' }); }

// ------------------------------------------------------------ lá dentro
export const lightsOn = (sim: Sim, r: ArkRoom) => { const A = sim.s.ark; return A.main || A.lit.includes(r) || r === 'n_ponte' || r === 'n_livros'; };
export const thingsIn = (sim: Sim, r: ArkRoom): ArkThing[] => { const A = sim.s.ark; return ARK_THINGS[r].filter((q) => (q.k === 'light' ? !lightsOn(sim, r) : q.k === 'power' ? !A.main : q.k === 'helm' ? !A.end : q.k === 'log' || q.k === 'hatch' || q.k === 'look' ? true : !A.took.includes(q.id))); };
export const doorOpen = (sim: Sim, r: ArkRoom) => { const A = sim.s.ark; return A.main || ARK_ROOMS[r].cost === 0 || A.open.includes(r); };
/** Por que esta porta não abre agora. */
export function whyNoDoor(sim: Sim, r: ArkRoom): string | null {
  const A = sim.s.ark, k = ARK_ROOMS[r].cost; if (A.ph !== 'in') return 'Ninguém a bordo'; if (doorOpen(sim, r)) return null;
  if (k === 'main') return 'Só abre com a força da nave: procure a casa de máquinas'; return A.cells < k ? `Precisa de ${k} ${k > 1 ? 'células' : 'célula'} de energia, você tem ${A.cells}` : null;
}
/** Passa para outra sala, gastando as células se a porta estiver sem energia. */
export function goRoom(sim: Sim, r: ArkRoom): string | null {
  const w = whyNoDoor(sim, r), A = sim.s.ark; if (w) return w; if (!doorOpen(sim, r)) { A.cells -= ARK_ROOMS[r].cost as number; A.open.push(r); sim.bus.emit('ark', { what: 'door' }); }
  A.at = r; if (!A.seen.includes(r)) { A.seen.push(r); if (r === 'n_jardim') sim.once('ark:garden'); if (r === 'n_ponte') { sim.once('ark:bridge'); addRelic(sim, 'k_ark'); } if (r === 'n_corredor') sim.once('ark:hall'); if (A.seen.length === ARK_IDS.length) sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `andou por todas as salas da ${arkName(sim)}` }); } return null;
}
const keep = (h: Bag, b: Bag) => { for (const [r, n] of Object.entries(b) as [ResId, number][]) h[r] = (h[r] ?? 0) + n; };
/** Usa uma coisa da sala. Devolve o que a pessoa repara, quando há o que dizer. */
export function useThing(sim: Sim, id: string): { ok: boolean; say?: string } {
  const s = sim.s, A = s.ark, r = A.at as ArkRoom, q = A.ph === 'in' ? thingsIn(sim, r).find((x) => x.id === id) : undefined; if (!q) return { ok: false };
  switch (q.k) {
    case 'light': A.lit.push(r); sim.bus.emit('ark', { what: 'light' }); return { ok: true };
    case 'log': if (!A.took.includes(id)) { A.took.push(id); s.logs.push(logEntry(sim, id)); if (ARK_LOGS.every((l) => A.took.includes(l.id))) { addRelic(sim, 'k_shoe'); sim.toast('find', 'Os nove registros da nave estão lidos. O museu ganhou uma peça', undefined, 'ark'); } } return { ok: true };
    case 'cell': A.took.push(id); A.cells++; sim.bus.emit('ark', { what: 'cell' }); return { ok: true, say: `Célula de energia: ${A.cells} ${A.cells > 1 ? 'na mochila' : 'na mochila. Abre portas sem luz'}` };
    case 'loot': A.took.push(id); keep(A.hold, q.gain!); if (q.vax) for (const d of Object.values(s.health.dis)) if (d.seen) d.doses += q.vax; return { ok: true, say: q.say };
    case 'book': A.took.push(id); findBook(sim, 'worlds'); return { ok: true, say: 'Capa roxa, páginas gastas nas pontas. Alguém leu isto muitas vezes.' };
    case 'power': A.puz ??= makePuzzle({ kind: 'power', size: ARK.board }, sim.def.gen.seed + 733); return { ok: true };
    default: return { ok: true, say: q.say };
  }
}
export function logEntry(sim: Sim, id: string) { const l = ARK_LOG[id]; return { poi: `ark_${id}`, place: `Nave-mãe ${arkName(sim)}`, title: l.title, author: l.by, text: typeof l.text === 'string' ? l.text : l.text[sim.def.id], t: Math.round(sim.s.time) }; }
/** Gira uma placa do quadro de força. Com tudo aceso, a nave acorda. */
export function turnPlate(sim: Sim, i: number): boolean {
  const A = sim.s.ark; if (A.ph !== 'in' || A.puz?.kind !== 'power' || A.main) return false; rotate(A.puz, i); if (!solved(A.puz)) return false;
  A.main = true; A.puz = null; sim.toast('good', `A ${arkName(sim)} acordou: luz e ar em todas as salas, portas destrancadas`, undefined, 'ark'); sim.once('ark:main'); sim.bus.emit('ark', { what: 'main' }); return true;
}
/** Escolhe o destino da nave, uma vez só. */
export function decideArk(sim: Sim, id: ArkEnd): boolean {
  const s = sim.s, A = s.ark; if (A.ph !== 'in' || A.end || !A.main) return false; A.end = id; const E = ARK_END[id]; sim.toast('good', E.after, undefined, E.icon); s.stats.timeline.push({ t: Math.round(s.time), what: { farol: `acendeu o farol da ${arkName(sim)}`, oficina: `trouxe a ${arkName(sim)} para casa, peça por peça`, viagem: `deixou a ${arkName(sim)} seguir viagem` }[id] });
  s.logs.push({ poi: 'ark_end', place: `Nave-mãe ${arkName(sim)}`, title: E.name, author: listed(A.crew.map((c) => c.name)), text: E.after, t: Math.round(s.time) }); if (id === 'oficina') keep(A.hold, ARK_PARTS); sim.once('ark:' + id); sim.bus.emit('ark', { what: 'end' }); return true;
}
/** Todo mundo volta de cápsula, com o que juntou. */
export function arkHome(sim: Sim): boolean { const A = sim.s.ark; if (A.ph !== 'in') return false; const who = A.crew, bag = A.hold; A.crew = []; A.hold = {}; A.ph = 'none'; A.at = 'n_eclusa'; drop(sim, bag, who, ARK.back); sim.bus.emit('ark', { what: 'home' }); return true; }

// ------------------------------------------------------------ o tempo passa
export function updateArk(sim: Sim, dt: number) {
  const s = sim.s, A = s.ark; if (!A.known) { const S = s.orbit.station; if (S?.crew.length && S.mods.includes('dome')) { A.spot += dt; if (A.spot > ARK.spot) { A.known = true; sim.toast('find', `Da cúpula da ${S.name}, alguém notou um ponto que não pisca: a nave-mãe`, undefined, 'ark'); sim.once('ark'); } } return; }
  if (A.ph === 'go') { A.t += dt; if (A.t >= ARK.go) { A.ph = 'in'; A.t = 0; if (!A.seen.includes('n_eclusa')) A.seen.push('n_eclusa'); sim.toast('good', `${listed(A.crew.map((c) => c.name))} na eclusa da ${arkName(sim)}. Entre pelo painel Nave-mãe`, undefined, 'ark'); sim.once('ark:in'); sim.bus.emit('ark', { what: 'in' }); } }
  if (A.end === 'viagem' && A.news < ARK_NEWS.length) { A.nt += dt; if (A.nt > 700) { A.nt = 0; sim.toast('info', ARK_NEWS[A.news++], undefined, 'radio'); } }
}
export function arkMult(sim: Sim, k: MultKey): number { const e = sim.s.ark.end; return e === 'oficina' && k === 'build' ? 1.08 : e === 'viagem' ? (k === 'research' ? 1.08 : k === 'rest' ? 1.06 : 1) : 1; }
/** Energia do farol, recebida pela antena da plataforma. */
export const arkBeam = (sim: Sim) => (sim.s.ark.end === 'farol' ? ARK.beam : 0);
export { ARK_ENDS };
