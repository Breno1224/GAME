import { describe, expect, it } from 'vitest';
import { angle, offsetBearing } from '../src/core/math';
import { CAMPAIGNS } from '../src/data/campaigns';
import { ECHOES, LENS, WAS } from '../src/data/lens';
import { BOOKS } from '../src/data/library';
import { DIAL, SIGNS } from '../src/data/sundial';
import { INTACT, PROPS } from '../src/render/models/before';
import { armillary, chest, dialBase, dialCrown, dialDisc, dialPost, dialRing, gnomon } from '../src/render/models/old';
import { R } from '../src/sim/planet/planet';
import { spare } from '../src/sim/systems/jobs';
import { dialAt, echoNear, echoesOf, haven, keep, lensMult, pastMix, raise, restored, wearer, whole, whyNoLens, whyNoRaise, yearText } from '../src/sim/systems/lens';
import { bookK, bookMult, findBook, finishBook, library } from '../src/sim/systems/library';
import { crownAt, dialHour, noShadow, shadowAt, signNow, turnCrown } from '../src/sim/systems/sundial';
import { clean, fresh, has, put, reload, rich, run, spot } from './kit';

const IDS = Object.keys(CAMPAIGNS) as (keyof typeof CAMPAIGNS)[], fin = (k: { geo(): { getAttribute(n: string): { array: ArrayLike<number> }; dispose(): void } }) => { const g = k.geo(), a = g.getAttribute('position').array; let ok = a.length > 30; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) ok = false; g.dispose(); return ok; };
const full = (id: (typeof IDS)[number]) => { const s = clean(fresh(id)); rich(s); return s; };
const until = (s: ReturnType<typeof fresh>, p: number) => { for (let i = 0; i < 5000 && Math.abs(s.dayPhase - p) > 0.0015; i++) s.s.time += 0.5; };

describe('Óculos do passado', () => {
  it('toda ruína tem três lembranças em ordem alcançável, uma idade e um modelo inteiro', () => {
    for (const id of IDS) { const s = fresh(id); for (const p of s.planet.pois) { const l = ECHOES[p.def.id]; expect(l, p.def.id).toHaveLength(3); if (WAS[p.def.id]) expect(WAS[p.def.id][0]).toBeLessThanOrEqual(LENS.span); expect(new Set(l.map((e) => e.y)).size).toBe(3); for (const [i, e] of l.entries()) { expect(e.y).toBeGreaterThanOrEqual(0); expect(e.y).toBeLessThanOrEqual(LENS.span); expect(echoNear(p.def.id, dialAt(e.y))).toMatchObject({ i }); expect(echoNear(p.def.id, dialAt(e.y))!.sharp).toBeGreaterThan(0.9); expect(e.text).not.toMatch(/undefined|\bneon\b/); } } }
  }, 30000);
  it('todo cenário tem malha finita', () => { for (const [k, f] of [...Object.entries(INTACT), ...Object.entries(PROPS)]) expect(fin(f()), k).toBe(true); });
  it('o botão vai de hoje ao passado sem buracos', () => {
    const s = fresh('eden'); expect(yearText(s, 0)).toBe('Hoje'); expect(yearText(s, LENS.fall)).toBe('O último dia'); expect(yearText(s, 1)).toBe('30 anos antes da queda'); for (let k = 0; k <= 1; k += 0.01) { const m = pastMix('villa', k); expect(m.ruin + m.whole + m.field).toBeGreaterThan(0.98); expect(m.ruin + m.whole + m.field).toBeLessThan(1.02); }
  });
  it('alguém leva os óculos, guarda as três lembranças e o lugar é reerguido', () => {
    const s = full('eden'), p = s.planet.pois.find((q) => q.def.id === 'villa')!, id = 'villa'; s.s.pois[id] = 'done'; expect(whyNoLens(s, id)).toMatch(/Pesquise/); s.s.techs.push('lens'); expect(whyNoLens(s, id)).toBeNull(); const c = s.s.colonists[0]; c.pos = offsetBearing(p.dir, 1.6, ((p.def.radius ?? 5) + 14) / R); let came = 0; s.bus.on('lens', ({ what }) => { if (what === 'there') came++; });
    s.order(c, { kind: 'lens', poi: id }); run(s, 40); expect(came).toBe(1); expect(wearer(s, id)?.id).toBe(c.id); const m0 = s.mult('research'); expect(whyNoRaise(s, id)).toMatch(/lembranças/); for (const i of echoesOf(id).keys()) { expect(keep(s, id, i)).toBe(true); expect(keep(s, id, i)).toBe(false); } expect(whole(s, id)).toBe(true); expect(has(s, 'k_lens')).toBe(true); expect(lensMult(s, 'research')).toBeCloseTo(LENS.study); expect(s.mult('research')).toBeGreaterThan(m0);
    rich(s); const b0 = s.s.stock.bricks; expect(whyNoRaise(s, id)).toBeNull(); expect(raise(s, id, [c])).toBe(true); expect(s.s.stock.bricks).toBe(b0 - LENS.cost.bricks!); let t0 = 0; while (!restored(s, id) && t0++ < 60) run(s, 10); expect(restored(s, id)).toBe(true); expect(haven(s, p.dir)).toBe(true); const t = reload(s); expect(t.s.lens.up).toContain(id); expect(t.s.lens.found[id]).toHaveLength(3);
  }, 30000);
});
describe('Biblioteca perdida', () => {
  it('os oito baús têm lugar em todo planeta e doze livros têm origem', () => { expect(BOOKS).toHaveLength(12); expect(new Set(BOOKS.map((b) => b.id)).size).toBe(12); for (const id of IDS) { const s = fresh(id); expect(s.s.library.chests, id).toHaveLength(8); for (const q of s.s.library.chests) { const d = angle(q.d, s.planet.base) * R, r = BOOKS.find((b) => b.id === q.id)!.ring!; expect(d).toBeGreaterThan(r[0] * 0.55); expect(d).toBeLessThan(r[1] * 1.05); } } }, 30000);
  it('desenterrar, restaurar na bancada e aprender', () => {
    const s = full('eden'), q = s.s.library.chests[0], c = s.s.colonists[0]; c.pos = offsetBearing(q.d, 1, 8 / R); s.order(c, { kind: 'chest', poi: q.id }); run(s, 40); expect(q.open).toBe(true); expect(s.s.library.torn).toContain(q.id); expect(has(s, 'k_book')).toBe(true); const m0 = s.mult('crop'); const b = put(s, 'library')!; expect(library(s)?.id).toBe(b.id); c.pos = { ...b.dir }; s.order(c, { kind: 'book', b: b.id }); s.s.library.torn = [q.id]; run(s, 110); expect(s.s.library.read).toEqual([q.id]); expect(s.mult('crop')).toBeCloseTo(m0 * 1.06, 4); expect(reload(s).s.library.read).toEqual([q.id]);
  }, 30000);
  it('cada livro muda alguma coisa de verdade e a estante cheia dá um prêmio', () => { const s = clean(fresh('nexus')); for (const b of BOOKS) { findBook(s, b.id); finishBook(s, b.id); if (b.fx.mult) expect(bookMult(s, b.fx.mult[0])).toBeCloseTo(b.fx.mult[1]); else { const k = Object.keys(b.fx)[0] as 'nurse'; expect(bookK(s, k)).toBe(b.fx[k]); } } expect(s.s.library.torn).toHaveLength(0); expect(s.s.stock.core).toBeGreaterThan(0); });
  it('quem está de folga aparece para ler', () => { const s = full('eden'); findBook(s, 'garden'); finishBook(s, 'garden'); const b = put(s, 'library')!; for (const c of s.s.colonists) { c.pos = { ...b.dir }; for (const k of Object.keys(c.prio) as (keyof typeof c.prio)[]) c.prio[k] = 0; } let seen = false; for (let i = 0; i < 60 && !seen; i++) { run(s, 1); seen = s.s.colonists.some((c) => c.task?.kind === 'read'); } expect(seen).toBe(true); });
});
describe('Relógio de sol', () => {
  it('existe em todo planeta, com sombras em lugares diferentes a cada hora', () => { for (const id of IDS) { const s = fresh(id), D = s.s.sundial; expect(D.d, id).toBeTruthy(); expect(D.signs).toHaveLength(DIAL.hours); expect(new Set(D.signs).size).toBe(DIAL.hours); expect(SIGNS[D.signs[D.want![0]]].am).toBeTruthy(); expect(SIGNS[D.signs[D.want![1]]].pm).toBeTruthy(); const a = D.signs.map((_, i) => shadowAt(s, dialHour(i))); for (const x of a) expect(x, `${id} ${a.map((q) => q?.toFixed(2))}`).not.toBeNull(); for (let i = 1; i < a.length; i++) { const d = Math.abs(Math.atan2(Math.sin(a[i]! - a[i - 1]!), Math.cos(a[i]! - a[i - 1]!))); expect(d, `${id} ${i} ${a.map((q) => q?.toFixed(2))}`).toBeGreaterThan(0.15); } } }, 30000);
  it('só cede na hora certa: manhã, tarde e noite', () => {
    const s = clean(fresh('eden')), D = s.s.sundial; D.known = true; until(s, (dialHour(D.want![0] + 2) - 6) / 24); expect(turnCrown(s)).toBe('no'); expect(D.locks).toBe(0); expect(turnCrown(s)).toBe('wait'); s.s.time += 480 - 2 * 20; until(s, (dialHour(D.want![0]) - 6) / 24); expect(signNow(s)).toBe(D.want![0]); expect(turnCrown(s)).toBe('open'); until(s, (dialHour(D.want![1]) - 6) / 24); expect(turnCrown(s)).toBe('open'); expect(noShadow(s)).toBe(false); expect(turnCrown(s)).toBe('no'); until(s, 0.8); expect(turnCrown(s)).toBe('open'); expect(D.locks).toBe(3); expect(has(s, 'k_gnomon')).toBe(true); expect(s.s.ark.known).toBe(true); expect(s.mult('rest')).toBeGreaterThan(1.07);
  });
  it('quem combina a hora espera a sombra e gira sozinho', () => { const s = full('eden'), D = s.s.sundial, c = s.s.colonists[0]; D.known = true; c.pos = offsetBearing(crownAt(s), 1, 3 / R); until(s, (dialHour(D.want![0]) - 1.2 - 6 + 24) % 24 / 24); s.order(c, { kind: 'dial', node: D.want![0] }); run(s, 60); expect(D.locks).toBe(1); expect(reload(s).s.sundial.locks).toBe(1); }, 20000);
  it('as peças têm malha finita e nada se constrói em cima', () => { for (const k of [chest(true), chest(false), dialBase(2.6), dialDisc(), dialRing(), dialPost(), dialCrown(), gnomon(), armillary()]) expect(fin(k)).toBe(true); const s = full('eden'); s.explored.fill(1); expect(s.whyNot('depot', s.s.sundial.d!)).toBeTruthy(); expect(spot(s, 'depot')).toBeTruthy(); });
});
describe('Quem espera material não fica esperando para sempre', () => {
  it('pesquisa parada reserva o que falta, e o arbusto dá semente quando a fibra enche', () => {
    const s = clean(fresh()); rich(s); const b = put(s, 'reforest', undefined); b.recipe = 'v_grass'; s.s.stock.seeds = 18; expect(spare(s, b, 'seeds')).toBe(13); s.s.research = { id: 'terraform', done: 0, paid: false }; expect(spare(s, b, 'seeds')).toBeLessThan(0); s.s.research.paid = true; expect(spare(s, b, 'seeds')).toBe(13);
    const c = s.s.colonists[0], i = s.s.nodes.findIndex((n) => n.type === 'bush' && n.amount > 6), n = s.s.nodes[i]; s.s.stock.fiber = s.capOf('fiber'); s.s.stock.seeds = 0; c.pos = { ...n.dir }; c.inv = {}; s.order(c, { kind: 'gather', node: i }); const g0 = s.s.stats.gathered?.seeds ?? 0; for (let k = 0; k < 60 && s.s.stats.gathered.seeds === undefined; k++) { c.needs = { food: 90, water: 90, energy: 90, rest: 90, temp: 90 }; run(s, 1); } expect(s.s.stats.gathered.seeds ?? 0).toBeGreaterThan(g0); expect(s.s.stats.gathered.fiber ?? 0).toBe(0);
  });
});
