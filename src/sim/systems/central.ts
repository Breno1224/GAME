import { restPlace } from './colonists';
import { angle, type V3 } from '../../core/math';
import { BUILDINGS, type BId } from '../../data/buildings';
import { CAM_BUILDINGS, CENTRAL, type CamGroup } from '../../data/central';
import { LEGEND } from '../../data/legends';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, Task } from '../state';
import { heightOf } from './floors';
import { isAdult } from './population';

/** Uma câmera é só um texto: `auto`, `plaza`, `planet`, `c:alex`, `b:12`, `l:whale`, `v:0`, `giant`. O que ela mostra sai do mundo de agora. */
export interface CamView { key: string; d: V3; dist: number; name: string; sub: string; alert?: boolean; c?: Colonist; b?: Building }
export const blankCentral = () => ({ cams: ['auto', 'plaza', 'c:alex', 'c:maya', 'b:any', 'planet'] as string[], helped: 0 });
export const central = (sim: Sim): Building | undefined => sim.s.buildings.find((b) => b.type === 'command' && b.state === 'active' && b.hp > 0);
/** Sem energia as telas apagam. */
export const centralOn = (sim: Sim): boolean => { const b = central(sim); return !!b && !b.paused && b.pw > 0.05; };
export const centralMult = (sim: Sim, k: MultKey) => ((k === 'speed' || k === 'gather') && centralOn(sim) ? CENTRAL[k] : 1);
export const centralWarn = (sim: Sim) => (centralOn(sim) ? CENTRAL.warn : 1);

const DOING: Partial<Record<Colonist['anim'], string>> = { walk: 'Andando', carry: 'Carregando algo', build: 'Na obra', chop: 'Cortando lenha', mine: 'Minerando', dig: 'Cavando', work: 'Na bancada', plant: 'Plantando', rest: 'Descansando', talk: 'Conversando', dance: 'Dançando', skate: 'Patinando', spray: 'Apagando fogo', sit: 'Sentando um pouco', soak: 'No banho quente', inspect: 'Examinando algo', wave: 'Acenando', clap: 'Batendo palmas', ball: 'Jogando bola' };
const ofC = (c: Colonist): CamView => { const bad = c.crit ? 'Ferimento grave' : c.lost ? 'Perdeu o caminho' : c.needs.food < 14 ? 'Com muita fome' : c.needs.water < 14 ? 'Com muita sede' : c.down > 0 ? 'Desmaiou' : null; return { key: 'c:' + c.id, d: c.pos, dist: 15, name: c.name, sub: bad ?? (c.inside > 0 ? 'Lá dentro' : DOING[c.anim] ?? 'Olhando o dia'), alert: !!bad, c }; };
const ofB = (b: Building): CamView => { const D = BUILDINGS[b.type], bad = b.fire ? 'Fogo' : (b.wet ?? 0) > 0.2 ? 'Água por dentro' : b.hp < 45 ? 'Estragos' : null; return { key: 'b:' + b.id, d: b.dir, dist: Math.max(CAM_BUILDINGS[b.type] ?? 20, heightOf(b) * 3), name: D.name, sub: bad ?? (b.state === 'site' ? `Obra em ${Math.round(b.progress * 100)}%` : b.up ? 'Em melhoria' : b.busy ? 'Funcionando' : 'Tudo em ordem'), alert: !!bad, b }; };
/** O que a câmera mostra agora, ou null se o assunto sumiu. */
export function camView(sim: Sim, key: string): CamView | null {
  const s = sim.s, id = key.slice(2); if (key === 'auto') return director(sim);
  if (key === 'plaza') { const h = s.buildings.find((b) => b.type === 'capsule') ?? s.buildings[0]; return h ? { key, d: h.dir, dist: 46, name: 'Praça', sub: `${s.colonists.filter((c) => angle(c.pos, h.dir) * R < 26).length} por perto` } : null; }
  if (key === 'planet') return { key, d: sim.planet.base, dist: 560, name: 'Planeta', sub: 'Visto do satélite' };
  if (key === 'giant') { const G = s.giant; return G.ph === 'awake' || G.ph === 'waking' ? { key, d: G.pos, dist: 40, name: G.name, sub: G.task ? 'Trabalhando' : 'De pé, olhando longe' } : null; }
  if (key === 'b:any') { const b = s.buildings.find((x) => x.type === 'field' && x.state === 'active') ?? s.buildings.find((x) => x.state === 'active' && CAM_BUILDINGS[x.type]); return b ? { ...ofB(b), key } : null; }
  if (key.startsWith('c:')) { const c = s.colonists.find((x) => x.id === id); return c ? ofC(c) : null; } if (key.startsWith('b:')) { const b = sim.b(+id); return b ? ofB(b) : null; }
  if (key.startsWith('l:')) { const l = s.legends.find((x) => x.id === id); return l ? { key, d: l.pos, dist: 44, name: LEGEND[l.id].name, sub: 'Animal lendário' } : null; }
  if (key.startsWith('v:')) { const v = s.volcanoes[+id]; const hot = !!v && s.events.active.some((e) => e.id === 'eruption' || e.id === 'volcano' as never); return v ? { key, d: v.d, dist: 90, name: v.name, sub: hot ? 'Acordado' : v.p > v.at * 0.85 ? 'Fumegando' : 'Quieto', alert: hot } : null; } return null;
}
/** O que mais merece uma câmera agora. Fogo e gente ferida primeiro; depois obra, conversa e quem está fazendo algo bonito. */
export function camRank(sim: Sim): CamView[] {
  const s = sim.s, l: { v: CamView; n: number }[] = []; for (const b of s.buildings) { if (b.type === 'path') continue; if (b.fire || (b.wet ?? 0) > 0.2) l.push({ v: ofB(b), n: 100 }); else if (b.hp < 45) l.push({ v: ofB(b), n: 60 }); else if ((b.state === 'site' || b.up) && s.colonists.some((c) => c.task?.b === b.id && c.anim === 'build')) l.push({ v: ofB(b), n: 34 }); }
  for (const c of s.colonists) { const v = ofC(c); if (v.alert) l.push({ v, n: c.crit ? 98 : 64 }); else if (c.inside > 0) continue; else l.push({ v, n: { dance: 50, skate: 46, talk: 30, clap: 32, soak: 28, wave: 26, ball: 33, plant: 24, build: 25, mine: 18, chop: 18, dig: 19, work: 20 }[c.anim as 'dance'] ?? 8 }); }
  s.volcanoes.forEach((_, i) => { if (camView(sim, 'v:' + i)!.alert) l.push({ v: camView(sim, 'v:' + i)!, n: 90 }); }); for (const q of s.legends) l.push({ v: camView(sim, 'l:' + q.id)!, n: 22 }); return l.sort((a, b) => b.n - a.n).map((x) => x.v);
}
const held = new WeakMap<Sim, { key: string; until: number; last: string[] }>();
function director(sim: Sim): CamView | null {
  const h = held.get(sim), t = sim.s.time, now = h && t < h.until && t >= h.until - CENTRAL.hold - 1 ? camView(sim, h.key) : null; if (now) return now; const l = camRank(sim); if (!l.length) return camView(sim, 'plaza');
  const last = h?.last ?? [], v = l.find((x) => x.alert) ?? l.find((x) => !last.includes(x.key)) ?? l[0]; held.set(sim, { key: v.key, until: t + CENTRAL.hold, last: [v.key, ...last].slice(0, 5) }); return v;
}
/** Tudo o que dá para pôr em uma tela. */
export function camList(sim: Sim): { g: CamGroup; v: CamView }[] {
  const s = sim.s, l: { g: CamGroup; v: CamView }[] = [], add = (g: CamGroup, key: string) => { const v = camView(sim, key); if (v) l.push({ g, v: { ...v, key } }); }; const d = director(sim); l.push({ g: 'especial', v: { key: 'auto', d: d?.d ?? sim.planet.base, dist: 20, name: 'Câmera automática', sub: 'Vai atrás do que acontece' } }); add('especial', 'plaza'); add('especial', 'planet');
  for (const c of s.colonists) add('pessoas', 'c:' + c.id); const seen = new Map<BId, number>(); for (const b of s.buildings) { if (!CAM_BUILDINGS[b.type]) continue; const n = seen.get(b.type) ?? 0; if (n >= 3) continue; seen.set(b.type, n + 1); add('vila', 'b:' + b.id); }
  add('mundo', 'giant'); for (const q of s.legends) add('mundo', 'l:' + q.id); s.volcanoes.forEach((_, i) => add('mundo', 'v:' + i)); return l;
}
export function setCam(sim: Sim, i: number, key: string): boolean { if (i < 0 || i >= CENTRAL.cams || !camView(sim, key)) return false; const l = sim.s.central.cams; while (l.length < CENTRAL.cams) l.push('auto'); l[i] = key; return true; }
/** O que dá para mandar fazer no lugar da tela, e por quê não. */
export function helpFor(sim: Sim, v: CamView): { t: Task; label: string; done: string } | null {
  const b = v.b, c = v.c; if (b) { const x = b.id; return b.fire ? { t: { kind: 'douse', b: x } as Task, label: 'Mandar apagar o fogo', done: 'a caminho do fogo' } : (b.wet ?? 0) > 0.2 ? { t: { kind: 'pump', b: x } as Task, label: 'Mandar escoar a água', done: 'a caminho com baldes' } : b.state === 'site' || b.up ? { t: { kind: 'build', b: x } as Task, label: 'Mandar gente para a obra', done: 'a caminho da obra' } : b.hp < 90 ? { t: { kind: 'repair', b: x } as Task, label: 'Mandar consertar', done: 'a caminho com ferramentas' } : null; }
  if (c) { if (c.crit) return { t: { kind: 'aid', who: c.id } as Task, label: 'Mandar socorro', done: 'correndo para ajudar' }; if (c.lost) return { t: { kind: 'seek', who: c.id } as Task, label: 'Mandar buscar', done: 'saindo para a busca' }; if (Math.min(c.needs.food, c.needs.water, c.needs.rest) < 45 && c.down <= 0) return { t: { kind: 'care' } as Task, label: 'Chamar para descansar', done: 'indo se cuidar' }; } return null;
}
const sent = new WeakMap<Sim, Map<string, number>>();
export function whyNoHelp(sim: Sim, v: CamView): string | null { if (!centralOn(sim)) return 'A Central está sem energia'; const h = helpFor(sim, v); if (!h) return 'Nada para resolver aqui'; if (sim.s.time - (sent.get(sim)?.get(v.key) ?? -99) < CENTRAL.again) return 'O recado já foi dado'; return helpers(sim, v).length ? null : 'Todo mundo está ocupado com algo urgente'; }
/** Quem vai: os mais próximos que podem largar o que fazem. */
export function helpers(sim: Sim, v: CamView): Colonist[] {
  const h = helpFor(sim, v); if (!h) return []; if (h.t.kind === 'care') return v.c && !v.c.task?.order ? [v.c] : []; const busy = ['aid', 'douse', 'pump', 'seek', 'trip', 'fly', 'dive', 'enter', 'attend', h.t.kind];
  return sim.s.colonists.filter((c) => isAdult(c) && c !== v.c && c.down <= 0 && !c.crit && !c.lost && !c.sick && c.aboard === undefined && !c.via && c.id !== sim.pilot?.id && !busy.includes(c.task?.kind ?? '') && sim.canDo(c, h.t.kind)).sort((a, b) => angle(a.pos, v.d) - angle(b.pos, v.d)).slice(0, h.t.kind === 'seek' ? 1 : CENTRAL.help);
}
export function sendHelp(sim: Sim, v: CamView): Colonist[] {
  if (whyNoHelp(sim, v)) return []; const h = helpFor(sim, v)!, l = helpers(sim, v); for (const c of l) sim.order(c, { ...h.t, ...(h.t.kind === 'care' ? { b: restPlace(sim, c)?.id } : {}) }); const m = sent.get(sim) ?? new Map<string, number>(); m.set(v.key, sim.s.time); sent.set(sim, m); sim.s.central.helped += l.length; sim.once('central:help'); return l;
}
