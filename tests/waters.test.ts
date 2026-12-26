import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { CARES, CROP, CROPS, SOIL, type CareId } from '../src/data/soil';
import { CANOE, FROST } from '../src/data/waters';
import { R } from '../src/sim/planet/planet';
import { choose, launchRun, medal, river, riverFill, whyNoRun } from '../src/sim/systems/canoe';
import { iced, rink, updateFrost } from '../src/sim/systems/frost';
import { floodCut, groveSpots, nursery } from '../src/sim/systems/grove';
import { whyNoWater } from '../src/sim/systems/falls';
import { advise, care, harvest, landOf, netOf, turnOf, updateSoil, vigor, yieldOf } from '../src/sim/systems/soil';
import type { Sim } from '../src/sim/sim';
import { seasonCount } from '../src/sim/systems/seasons';
import { finishTech } from '../src/sim/systems/research';
import { clean, fresh, has, people, put, reload, rich, run } from './kit';

const vila = (n = 6, id = 'eden') => { const s: Sim = clean(fresh(id as never)); rich(s); people(s, n); s.s.env.hydro = 100; finishTech(s, 'livingSoil'); finishTech(s, 'wetlands'); run(s, 4); return s; };
/** Pula o tempo até a estação pedida, com o planeta já vivo. */
const to = (s: Sim, k: number) => { while (seasonCount(s) % 4 !== k) s.s.time += 720; s.s.season = { n: seasonCount(s), v: 2 }; };
const calm = (s: ReturnType<typeof vila>) => { for (const c of s.s.colonists) { for (const k of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[k] = 100; c.health = 100; } };

describe('solo vivo', () => {
  it('antes da tecnologia o campo é o de sempre', () => { const s = clean(fresh()); rich(s); const b = put(s, 'field'); expect(harvest(s, b, { food: 8 })).toEqual({ out: { food: 8 }, k: 1 }); expect(b.land).toBeUndefined(); });
  it('repetir cansa, trocar ajuda, e trevo devolve o que o trigo levou', () => {
    const s = vila(), b = put(s, 'field'), l = landOf(b); l.past = ['wheat']; expect(turnOf(l, 'wheat')).toBe(SOIL.same); expect(turnOf(l, 'bean')).toBe(SOIL.turn); l.past = ['wheat', 'bean']; expect(turnOf(l, 'clover')).toBe(SOIL.turn2);
    l.past = []; l.n = 0.6; l.crop = 'wheat'; const a = l.n; harvest(s, b, {}); const m = l.n; expect(m).toBeLessThan(a); l.crop = 'clover'; harvest(s, b, {}); expect(l.n).toBeGreaterThan(m + 0.2);
  });
  it('o rodízio automático rende mais que plantar sempre trigo', () => {
    const go = (auto: boolean) => { const s = vila(), b = put(s, 'field'), l = landOf(b); let food = 0; for (let i = 0; i < 24; i++) { l.crop = auto ? advise(l) : 'wheat'; const h = harvest(s, b, {}); food += (h.out.food ?? 0) * h.k; for (let k = 0; k < 120; k++) updateSoil(s, 1); } return { food, v: vigor(l) }; };
    const a = go(true), b = go(false); expect(a.food).toBeGreaterThan(b.food * 1.1); expect(a.v).toBeGreaterThan(b.v + 0.2);
  });
  it('os quatro cuidados são feitos por alguém e mudam a terra', () => {
    const s = vila(), b = put(s, 'field'), l = landOf(b); for (const k of Object.keys(CARES) as CareId[]) { l.n = 0.2; l.w = 0.1; l.f = 0.1; l.straw = 0; expect(care(s, b, k), k).toBe(true); expect(care(s, b, k)).toBe(false); for (let i = 0; i < 40 && l.todo; i++) { calm(s); run(s, 3); } expect(l.todo, k).toBeNull(); expect(k === 'compost' ? l.n : k === 'worms' ? l.w : k === 'fungi' ? l.f : l.straw).toBeGreaterThan(k === 'straw' ? s.s.time : 0.35); }
  });
  it('fungos ligam campos vizinhos e dividem nutrientes', () => {
    const s = vila(), a = put(s, 'field'), b = put(s, 'field'); landOf(a).f = landOf(b).f = 0.8; a.land!.n = 0.9; b.land!.n = 0.1; if (angle(a.dir, b.dir) * R < SOIL.net) { expect(netOf(s, a)).toContain(b); const d = a.land!.n - b.land!.n; for (let i = 0; i < 100; i++) { s.s.time++; updateSoil(s, 1); } expect(a.land!.n - b.land!.n).toBeLessThan(d * 0.6); }
  });
  it('terra boa rende bem mais que terra cansada, e toda cultura tem uso', () => { const s = vila(), b = put(s, 'field'), l = landOf(b); Object.assign(l, { n: 1, w: 1, f: 1 }); const hi = yieldOf(l, 'root'); Object.assign(l, { n: 0, w: 0, f: 0 }); expect(hi / yieldOf(l, 'root')).toBeGreaterThan(1.8); for (const c of CROPS) expect(CROP[c.id].out.food + c.out.seeds + c.out.fiber).toBeGreaterThan(12); });
});
describe('lagos congelados', () => {
  it('no frio fecham, dão passagem e patinação; no calor abrem e ninguém fica no meio', () => {
    const s = vila(8), F = s.s.frost, c = s.planet.grid.cellAt(s.planet.lake); expect(s.planet.wKind[c]).toBe(2); expect(iced(s, c)).toBe(false); to(s, 3); for (let i = 0; i < 400 && !F.firm; i++) { s.s.events.active = []; updateFrost(s, 1); } if (!F.firm) { F.k = 1; F.firm = true; s.navV++; }
    expect(iced(s, c)).toBe(true); const q = rink(s)!; expect(q).toBeTruthy(); expect(q.r).toBeGreaterThan(2); const far = s.nav.find(s.planet.base, q.at, 2, 1, s.navV); expect(far).toBeTruthy();
    const p = s.s.colonists[0]; calm(s); s.order(p, { kind: 'skate', dir: q.at, order: true, phase: 0 } as never); let seen = false; for (let i = 0; i < 200 && !seen; i++) { calm(s); F.k = 1; run(s, 0.5); seen = p.anim === 'skate'; } expect(seen).toBe(true); expect(s.planet.wKind[s.planet.grid.cellAt(p.pos)]).toBe(2);
    to(s, 1); for (let i = 0; i < 80; i++) updateFrost(s, 1); expect(F.firm).toBe(false); for (let i = 0; i < 20; i++) { calm(s); run(s, 1); } expect(s.planet.wKind[s.planet.grid.cellAt(p.pos)] === 2 && s.planet.depth(s.planet.grid.cellAt(p.pos), 1) > 0.5).toBe(false); expect(FROST.melt).toBeLessThan(FROST.grow);
  });
});
describe('manguezal', () => {
  it('só na beira do mar; a mata cresce, traz peixe e segura a cheia', () => {
    const s = vila(), P = s.planet, g = P.grid; expect(whyNoWater(s, 'coast', P.base)).toMatch(/mar/); let at = -1; for (const c of g.within(P.base, 1.2)) if (P.wKind[c] !== 1 && !whyNoWater(s, 'coast', g.dir(c)) && P.finalDepth(c) < 0) { at = c; break; } expect(at).toBeGreaterThan(0);
    const b = s.place('mangrove', g.dir(at), 0, true)!; expect(groveSpots(s, b).length).toBeGreaterThan(6); expect(nursery(s)).toBeLessThan(0.1); const w = floodCut(s, b.dir); b.grove = 1; expect(nursery(s)).toBe(1); expect(floodCut(s, b.dir)).toBeLessThan(w - 0.6); expect(floodCut(s, { x: -b.dir.x, y: -b.dir.y, z: -b.dir.z })).toBe(1);
  });
});
describe('rios navegáveis', () => {
  for (const id of ['eden', 'nexus', 'helios', 'boreas']) it(`há rio com corredeiras em ${id}`, () => { const s = vila(2, id), r = river(s)!; expect(r).toBeTruthy(); expect(r.len).toBeGreaterThan(40); expect(r.rapids.length).toBeGreaterThanOrEqual(2); for (const p of r.pts) expect(s.planet.wKind[s.planet.grid.cellAt(p)]).toBeGreaterThanOrEqual(1); expect(river(s)).toBe(r); });
  const dock = (s: ReturnType<typeof vila>) => { const b = put(s, 'canoeDock'); run(s, 2); return b; };
  it('a dupla embarca, sobe, desce as corredeiras e volta com o que achou', () => {
    const s = vila(6); dock(s); expect(riverFill(s)).toBeGreaterThan(0.8); expect(whyNoRun(s)).toBeNull(); expect(launchRun(s)).toBeNull(); const C = s.s.canoe!, was = s.s.stock.wood; let picks = 0, max = 0;
    for (let i = 0; i < 1500 && (C.ph !== 'dock' || i < 3); i++) { calm(s); s.s.events.active = []; if (C.ph === 'rapid' && C.pick === null) { choose(s, C.lanes.indexOf('tongue')); picks++; } max = Math.max(max, s.s.colonists.filter((c) => c.aboard !== undefined).length); run(s, 0.5); }
    expect(picks).toBe(river(s)!.rapids.length); expect(max).toBe(2); expect(C.runs).toBe(1); expect(C.clean).toBe(1); expect(C.hull).toBeGreaterThan(90); expect(medal(s)).toBe(1); expect(s.s.colonists.every((c) => c.aboard === undefined)).toBe(true); expect(has(s, 'k_paddle')).toBe(true); expect(s.s.stock.wood).toBeGreaterThanOrEqual(was);
  });
  it('bater em todas as pedras vira a canoa, e as pessoas nadam até a margem', () => {
    const s = vila(6); dock(s); launchRun(s); const C = s.s.canoe!; C.hull = 100; let over = false; for (let i = 0; i < 1500 && !over; i++) { calm(s); s.s.events.active = []; if (C.ph === 'rapid') { C.hull = Math.min(C.hull, 30); if (C.pick === null) choose(s, C.lanes.indexOf('rock')); } run(s, 0.5); over = s.s.seen.includes('canoe:over'); } expect(over).toBe(true); expect(C.ph).toBe('dock'); for (const c of s.s.colonists) { expect(c.aboard).toBeUndefined(); expect(c.down).toBe(0); }
  });
  it('a balsa traz carga sozinha', () => { const s = vila(4); const b = dock(s); s.explored.fill(1); let i = 0; for (; i < 700 && s.s.canoe!.raft.trips < 1; i++) { calm(s); s.s.events.active = []; for (const k of ['wood', 'stone', 'fiber', 'sand', 'soil'] as const) s.s.stock[k] = 0; run(s, 1); } expect(b.state).toBe('active'); expect(s.s.canoe!.raft.trips).toBeGreaterThan(0); expect(s.s.canoe!.raft.got).toBeGreaterThan(4); expect(s.s.canoe!.raft.got).toBeLessThanOrEqual(CANOE.hold * 3); });
  it('salva no meio da descida', () => { const s = vila(6); dock(s); launchRun(s); for (let i = 0; i < 60; i++) { calm(s); run(s, 1); } const r = reload(s); expect(r.s.canoe).toEqual(s.s.canoe); expect(r.s.turns).toBe(false); });
});
