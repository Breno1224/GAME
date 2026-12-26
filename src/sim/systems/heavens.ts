import { angle, clamp, cross, dot, frame, moveAlong, norm, offsetBearing, tangentTo, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { CHART, COMET, FIGURES, STARS, type FigureDef } from '../../data/sky';
import { CONTACT_IDS } from '../../data/trade';
import type { CampaignId } from '../../data/campaigns/types';
import type { Bag, ResId } from '../../data/resources';
import type { Sim } from '../sim';
import type { CometS, HeavenS } from '../state';
import { addRelic } from './museum';
import { drop } from './orbit';
import { discover } from './trade';

const DAY = 480;
export const blankHeaven = (): HeavenS => ({ stars: {}, found: [], own: [], moon: '', comet: '', pet: 0 });
export const blankComet = (): CometS => ({ n: 0, at: 0, got: 0, told: -1, probe: null });

// ------------------------------------------------------------ sol, lua e cometa
/** Ângulo do sol no plano leste–zênite da base: 0 nasce, π/2 a pino, π se põe. */
export const sunAngle = (p: number) => (p < 0.64 ? (p / 0.64) * Math.PI : Math.PI + ((p - 0.64) / 0.36) * Math.PI);
const mix = (f: ReturnType<typeof frame>, u: number, e: number, n: number): V3 => norm({ x: f.up.x * u + f.east.x * e + f.north.x * n, y: f.up.y * u + f.east.y * e + f.north.y * n, z: f.up.z * u + f.east.z * e + f.north.z * n });
/** Direção do sol em uma hora qualquer do dia. */
export function sunAt(sim: Sim, p: number): V3 { const a = sunAngle(p); return mix(frame(sim.planet.base), Math.sin(a) * 0.95, Math.cos(a), 0.45); }
export function sunDir(sim: Sim): V3 { const a = sunAngle(sim.dayPhase); return mix(frame(sim.planet.base), Math.sin(a) * 0.95, Math.cos(a), 0.45); }

/** Passagem do cometa: `u` vai de 0 a 1; fora disso ele está longe demais para ser visto. */
export function cometNow(sim: Sim, t = sim.s.time): { u: number; d: V3; dist: number; aim: number } | null {
  const C = sim.s.comet, u = (t - C.at) / COMET.secs; if (!C.at || u < 0 || u > 1) return null;
  const g = new Rng(sim.def.gen.seed + 700 + C.n * 13), az = g.range(0, 6.283), m = offsetBearing(sim.planet.base, az + 1.5708, 0.42), k = tangentTo(m, offsetBearing(sim.planet.base, az, 1.2)), a = (u - 0.5) * 3.3;
  return { u, d: moveAlong(m, k, a), dist: COMET.near + (COMET.far - COMET.near) * Math.abs(2 * u - 1) ** 1.7, aim: clamp(1 - Math.abs(u - 0.5) / COMET.window) };
}
/** Início da passagem `n`: o ponto mais próximo cai sempre no meio de uma noite. */
const passAt = (n: number) => (COMET.first + n * COMET.every - 1 + 0.82) * DAY - 40 - COMET.secs / 2;
/** Segundos até a próxima passagem (0 se já está passando) e até a janela de lançamento. */
export function cometIn(sim: Sim) { const C = sim.s.comet, t = sim.s.time, mid = C.at + COMET.secs / 2, w = COMET.window * COMET.secs; return { pass: Math.max(0, C.at - t), open: Math.max(0, mid - w - t), left: Math.max(0, mid + w - t) }; }
export const cometName = (sim: Sim) => sim.s.sky.comet || COMET.name;
export function sendProbe(sim: Sim) { sim.s.comet.probe = { t: 0, q: Math.max(0.12, cometNow(sim)?.aim ?? 0) }; }
function probeHome(sim: Sim, q: number) {
  const s = sim.s, k = (r: number[]) => Math.round(r[0] + (r[1] - r[0]) * q), bag: Bag = { stardust: k(COMET.dust), rawWater: k(COMET.ice) }, cr = k(COMET.crystal); if (cr) bag.crystal = cr;
  s.comet.got++; s.comet.probe = null; s.env.hydro = Math.min(100, s.env.hydro + 0.6 + 1.2 * q); drop(sim, bag); sim.count('gathered', 'stardust', bag.stardust!); addRelic(sim, 'y_comet'); sim.once('comet:got');
  sim.toast('good', `Sonda de volta com ${bag.stardust} de poeira estelar. ${q > 0.8 ? 'Pontaria perfeita!' : q > 0.45 ? 'Boa pontaria.' : 'Passou de raspão: no meio da janela rende mais.'}`, undefined, 'comet');
  s.stats.timeline.push({ t: Math.round(s.time), what: `trouxe um pedaço do ${s.sky.comet || 'cometa'}` });
}
/** Uma vez por segundo: agenda e anuncia o cometa e recolhe a sonda. */
export function updateHeavens(sim: Sim, dt: number) {
  const s = sim.s, C = s.comet;
  if (!C.at) { while (passAt(C.n) < s.time + 30) C.n++; C.at = passAt(C.n); }
  if (C.probe && (C.probe.t += dt) >= COMET.trip) probeHome(sim, C.probe.q);
  if (s.time > C.at + COMET.secs && !C.probe) { C.n++; C.at = passAt(C.n); }
  if (s.time >= C.at && C.told !== C.n) { C.told = C.n; sim.toast('find', s.sky.comet ? `${s.sky.comet} voltou! Dá para ver a cauda daqui.` : 'Um cometa está cruzando o céu!', undefined, 'comet'); sim.once('comet'); sim.bus.emit('sky', { what: 'comet' }); }
}

// ------------------------------------------------------------ estrelas
export interface Star { i: number; d: V3; m: number; c: number; fig?: string; home?: CampaignId }
export interface Heaven { stars: Star[]; figs: { def: FigureDef; c: V3; s: number[] }[] }
const cache = new WeakMap<Sim, Heaven>();
/** O céu do planeta: as figuras antigas, as três colônias e estrelas comuns. Depende só da semente. */
export function heaven(sim: Sim): Heaven {
  const got = cache.get(sim); if (got) return got;
  const g = new Rng(sim.def.gen.seed + 4242), up = sim.planet.base, stars: Star[] = [], figs: Heaven['figs'] = [], add = (d: V3, m: number, c: number, more: Partial<Star> = {}) => { stars.push({ i: stars.length, d, m, c, ...more }); return stars.length - 1; };
  FIGURES[sim.def.id].forEach((def, k) => {
    // Visto de dentro: "para cima" na figura aponta para o alto do céu.
    const c = offsetBearing(up, (k / 5) * 6.283 + g.range(-0.12, 0.12), g.range(0.72, 0.98)), u = tangentTo(c, up), r = cross(c, u), rot = g.range(-0.35, 0.35), z = g.range(0.17, 0.2), cs = Math.cos(rot), sn = Math.sin(rot);
    const s = def.pts.map(([x, y]) => { const X = x * cs - y * sn, Y = x * sn + y * cs, L = Math.hypot(X, Y) || 1e-6; return add(moveAlong(c, norm({ x: r.x * X + u.x * Y, y: r.y * X + u.y * Y, z: r.z * X + u.z * Y }), L * z), g.range(0.66, 1), g.int(0, 4), { fig: def.id }); });
    figs.push({ def, c, s });
  });
  for (const id of CONTACT_IDS) if (id !== sim.def.id) for (let k = 0; k < 400; k++) { const d = offsetBearing(up, g.range(0, 6.283), g.range(0.1, 1.15)); if (figs.some((f) => angle(f.c, d) < 0.32) || stars.some((s) => s.home && angle(s.d, d) < 0.5)) continue; add(d, 0.72, 5, { home: id }); break; }
  for (let k = 0; k < 9000 && stars.length < STARS.count; k++) {
    const y = g.range(-1, 1), a = g.range(0, 6.283), q = Math.sqrt(1 - y * y), d = { x: q * Math.cos(a), y, z: q * Math.sin(a) }, near = figs.some((f) => angle(f.c, d) < 0.26);
    if (stars.some((s) => Math.abs(s.d.y - y) < 0.09 && angle(s.d, d) < (s.fig ? 0.062 : STARS.sep))) continue; add(d, near ? g.range(0.12, 0.42) : g.range(0.12, 0.8) ** 1.3, g.int(0, 4));
  }
  const out = { stars, figs }; cache.set(sim, out); return out;
}
export const starName = (sim: Sim, i: number) => { const s = heaven(sim).stars[i], n = sim.s.sky.stars[i]; return n || (s?.home && sim.s.trade.who[s.home]?.known ? sim.homeName(s.home) : `Estrela ${String.fromCharCode(65 + (i % 26))}-${String(i + 1).padStart(3, '0')}`); };
/** Nome digitado por alguém: sem controles nem espaços sobrando, em tamanho de etiqueta. */
export const cleanName = (t: string, max = STARS.nameMax) => t.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
export function nameStar(sim: Sim, i: number, name: string) { const S = sim.s.sky, n = cleanName(name); if (!heaven(sim).stars[i]) return; if (!n) delete S.stars[i]; else if (S.stars[i] || Object.keys(S.stars).length < STARS.names) { S.stars[i] = n; sim.once('star'); } sim.bus.emit('sky', { what: 'name' }); }
export function nameSky(sim: Sim, what: 'moon' | 'comet', name: string) { const n = cleanName(name); if (sim.s.sky[what] === n) return; sim.s.sky[what] = n; if (n) sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `deu nome ${what === 'moon' ? 'à lua' : 'ao cometa'}: ${n}` }); if (n && what === 'moon') sim.once('moon:name'); sim.bus.emit('sky', { what: 'name' }); }

// ------------------------------------------------------------ observatório
export const observatory = (sim: Sim) => sim.s.buildings.find((b) => b.type === 'observatory' && b.state === 'active');
export const starry = (sim: Sim) => sim.dayPhase >= 0.6 || sim.dayPhase < 0.02;
/** Por que não dá para descobrir coisas novas agora. A carta do céu continua aberta. */
export function whyNoStars(sim: Sim): string | null {
  const b = observatory(sim); if (!b) return 'Construa o Observatório'; if (b.paused) return 'Observatório pausado'; if (b.hp <= 0) return 'Observatório danificado'; if (b.pw < 0.2) return 'Observatório sem energia';
  if (!starry(sim)) return 'De dia só dá para ver a carta. As estrelas aparecem ao cair da noite.';
  return sim.storm + sim.eventPower('blizzard') + sim.eventPower('acid') + sim.ash > 0.35 ? 'Nuvens demais: espere o tempo abrir' : null;
}
/** Confere as estrelas escolhidas com uma carta antiga: quantas pertencem a ela, e se está completa. */
export function matchFigure(sim: Sim, id: string, pick: number[]): { ok: number; bad: number; done: boolean } { const f = heaven(sim).figs.find((x) => x.def.id === id)!, ok = pick.filter((i) => f.s.includes(i)).length; return { ok, bad: pick.length - ok, done: ok === f.s.length && pick.length === ok }; }
export function findFigure(sim: Sim, id: string, pick: number[]): boolean {
  const s = sim.s, S = s.sky; if (whyNoStars(sim) || S.found.includes(id) || !matchFigure(sim, id, pick).done) return false;
  const def = heaven(sim).figs.find((x) => x.def.id === id)!.def; S.found.push(id); sim.give(CHART.reward);
  s.logs.push({ poi: `sky_${id}`, place: 'Céu', title: def.name, author: 'Carta antiga', text: def.text, t: Math.round(s.time) });
  sim.toast('find', `Constelação encontrada: ${def.name}. Pesquisa ${Math.round(CHART.research * 100 * S.found.length)}% mais rápida.`, undefined, 'telescope'); sim.once('chart'); sim.bus.emit('sky', { what: 'figure' });
  if (S.found.length >= FIGURES[sim.def.id].length) { sim.give(CHART.last); addRelic(sim, 'y_chart'); s.stats.timeline.push({ t: Math.round(s.time), what: 'completou a carta antiga do céu' }); sim.once('chart:all'); }
  return true;
}
export const chartMult = (sim: Sim) => 1 + CHART.research * sim.s.sky.found.length;
/** Uma estrela que pisca no ritmo de um rádio: é outra colônia. */
export function answerStar(sim: Sim, i: number): boolean { const h = heaven(sim).stars[i]?.home; return !!h && !whyNoStars(sim) && discover(sim, h, 'star'); }
/** Constelação inventada pela colônia: pares de estrelas ligados. */
export function addOwn(sim: Sim, name: string, lines: [number, number][]): boolean {
  const S = sim.s.sky, n = cleanName(name), N = heaven(sim).stars.length, ok = lines.filter(([a, b]) => a !== b && a >= 0 && b >= 0 && a < N && b < N).slice(0, 24); if (!n || !ok.length || S.own.length >= STARS.own) return false;
  S.own.push({ id: sim.s.nextId++, name: n, lines: ok }); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `desenhou no céu: ${n}` }); sim.once('own'); sim.bus.emit('sky', { what: 'figure' }); return true;
}
export function dropOwn(sim: Sim, id: number) { sim.s.sky.own = sim.s.sky.own.filter((x) => x.id !== id); sim.bus.emit('sky', { what: 'figure' }); }
export { dot, type ResId };
