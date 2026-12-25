import { describe, expect, it } from 'vitest';
import { angle, offsetBearing, type V3 } from '../src/core/math';
import { EXT, EXTINCT, FOSSIL, SP_IDS } from '../src/data/fossils';
import { CHAPTERS } from '../src/data/guide';
import { POLES } from '../src/data/poles';
import { SHAPING, SHAPE_IDS } from '../src/data/shape';
import { SPRINGS } from '../src/data/springs';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import { VOLCANO } from '../src/data/volcano';
import { R } from '../src/sim/planet/planet';
import { finishTech } from '../src/sim/systems/research';
import { genOf } from '../src/sim/systems/power';
import { bonesOf, cluesOf, giveBone, hatch, rightOnes, setFree, studiedSp, wildBio, wildMult, whyNoEgg, whyNoFree } from '../src/sim/systems/fossils';
import { chapterDone, guideCount, guideMult, pagesOf, record, starsOf } from '../src/sim/systems/guide';
import { poleDir, polarCold, snowAt, snowLine } from '../src/sim/systems/poles';
import { cancelShape, damCount, planShape, startShape, watered, type ShapePlan } from '../src/sim/systems/shape';
import { jetOf, nextJet, springNear, whyNoSpring } from '../src/sim/systems/springs';
import type { Sim } from '../src/sim/sim';
import { clean, fresh, has, people, put, reload, rich, run } from './kit';

const vila = (n = 4) => { const s = clean(fresh()); rich(s); people(s, n); return s; };
const calm = (s: Sim) => { for (const c of s.s.colonists) { for (const k of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[k] = 100; c.health = 100; } };
/** Primeiro ponto do planeta onde a obra dá certo. */
const seek = (s: Sim, f: (d: V3) => ShapePlan, step = 3): ShapePlan => { const g = s.planet.grid; for (let r = 16; r < 230; r += step) for (let k = 0; k < 40; k++) { const p = f(g.dir(g.cellAt(offsetBearing(s.planet.base, k * 0.157, r / R)))); if (!p.why) return p; } throw new Error('sem lugar para a obra'); };

describe('polos', () => {
  it('a neve cobre os dois polos em todos os planetas, faz frio e recua com o calor', () => {
    for (const c of CAMPAIGN_IDS) { const s = fresh(c); for (const k of ['n', 's'] as const) { expect(snowAt(s, poleDir(k)), `${c} ${k}`).toBeGreaterThan(0.9); expect(polarCold(s, poleDir(k))).toBeGreaterThan(POLES.cold * 0.9); } expect(snowAt(s, s.planet.base), c).toBe(0); }
    const s = fresh(); s.s.env.temp = 14; const a = snowLine(s); s.s.env.temp = 60; expect(snowLine(s)).toBeGreaterThan(a);
  });
  it('há gelo e cristais nas calotas, e quem chega a pé finca a bandeira', () => {
    const s = vila(); const l = s.s.nodes.filter((n) => Math.abs(n.dir.y) > 0.9 && n.max > 0); expect(l.filter((n) => n.type === 'ice').length).toBeGreaterThanOrEqual(6); expect(l.filter((n) => n.type === 'crystal').length).toBeGreaterThanOrEqual(2);
    const c = s.s.colonists[0]; c.pos = offsetBearing(poleDir('n'), 1, 8 / R); calm(s); run(s, 2); expect(s.s.poles.n).toBeGreaterThan(0); expect(s.s.poles.s).toBeUndefined(); expect(has(s, 't_north')).toBe(true); expect(s.s.logs.some((q) => q.poi === 'pole_n')).toBe(true); expect(reload(s).s.poles.n).toBe(s.s.poles.n);
  });
  it('as jazidas guardadas continuam as mesmas depois de carregar', () => { const s = vila(), i = s.s.nodes.findIndex((n) => Math.abs(n.dir.y) > 0.9 && n.type === 'ice'); s.s.nodes[i].amount = 7; const b = reload(s); expect(b.s.nodes.length).toBe(s.s.nodes.length); expect(b.s.nodes[i].amount).toBe(7); expect(b.oreAt).toBe(s.oreAt); });
});

describe('fontes termais e gêiseres', () => {
  it('todo planeta tem uma fonte perto da vila e gêiseres, fora de obras e ruínas', () => {
    for (const c of CAMPAIGN_IDS) { const s = fresh(c), l = s.s.springs, home = l.filter((q) => q.k === 'pool' && angle(q.d, s.planet.base) * R < SPRINGS.home[1] + 1); expect(home.length, c).toBeGreaterThanOrEqual(1); expect(l.filter((q) => q.k === 'geyser').length, c).toBeGreaterThanOrEqual(1); for (const q of l) { expect(s.planet.pois.every((p) => angle(p.dir, q.d) * R > 8)).toBe(true); expect(s.s.volcanoes.every((v) => angle(v.d, q.d) * R > VOLCANO.radius)).toBe(true); } }
  });
  it('a usina rende perto do gêiser, mais ainda durante o jato', () => {
    const s = vila(); finishTech(s, 'hotsprings'); const q = s.s.springs.find((x) => x.k === 'geyser')!; q.known = true; let at: V3 | null = null; for (let k = 0; k < 60 && !at; k++) { const d = offsetBearing(q.d, k * 0.4, (5 + k * 0.05) / R); if (!s.whyNot('geyserPlant', d)) at = d; } expect(at).toBeTruthy(); expect(whyNoSpring(s, 'geyserPlant', s.planet.base)).toMatch(/Longe/); expect(s.whyNot('bath', q.d)).toMatch(/gêiser/);
    const b = s.place('geyserPlant', at!, 0, true)!; run(s, 1); let lo = 1e9, hi = 0; for (let i = 0; i < 80; i++) { s.s.time += 1; const g = genOf(s, b); lo = Math.min(lo, g); hi = Math.max(hi, g); } expect(lo).toBeCloseTo(SPRINGS.kw); expect(hi).toBeGreaterThan(SPRINGS.kw * 1.3); expect(jetOf(s, q)).toBeGreaterThanOrEqual(0); expect(nextJet(s, q)).toBeLessThan(80);
  });
  it('cansados, no fim da tarde, vão para a água e saem descansados', () => {
    const s = vila(); finishTech(s, 'hotsprings'); const q = s.s.springs.find((x) => x.k === 'pool')!; q.known = true; for (const c of s.s.colonists) c.pos = offsetBearing(q.d, 1, 9 / R); s.s.time = 4.55 * 480 - 40; calm(s); for (const c of s.s.colonists) c.needs.rest = 60; let soak = 0; for (let i = 0; i < 40; i++) { run(s, 1); soak = Math.max(soak, s.s.colonists.filter((c) => c.anim === 'soak').length); } expect(soak).toBeGreaterThanOrEqual(2); expect(s.s.colonists.some((c) => (c.joy ?? 0) > s.s.time)).toBe(true); expect(springNear(s, q.d, 'pool', 3)).toBe(q);
  });
});

describe('moldar o terreno', () => {
  it('sem a pesquisa não há obra; canal leva água, rega o campo e continua lá depois de carregar', () => {
    const s = vila(6); expect(planShape(s, 'dig', s.planet.base).why).toMatch(/Pesquise/); finishTech(s, 'earthworks'); s.s.env.hydro = 100; const g = s.planet.grid; let src: V3 | null = null, p: ShapePlan | null = null;
    for (let r = 16; r < 200 && !p; r += 3) for (let k = 0; k < 40 && !p; k++) { const d = offsetBearing(s.planet.base, k * 0.157, r / R), a = planShape(s, 'canal', d); if (a.why) continue; for (let j = 0; j < 12; j++) { const q = planShape(s, 'canal', offsetBearing(a.line[0], j * 0.52, 18 / R), a.line[0]); if (!q.why) { p = q; src = a.line[0]; break; } } }
    expect(p, 'algum canal cabe no planeta').toBeTruthy(); const end = p!.line.at(-1)!, before = s.planet.finalDepth(g.cellAt(end)); expect(before).toBeLessThan(0); const o = startShape(s, p!)!; for (const c of s.s.colonists) c.pos = { ...src! }; for (let i = 0; i < 260 && !s.s.shapes.at(-1)!.done; i++) { calm(s); run(s, 1); } expect(o.done).toBe(true); expect(s.planet.finalDepth(g.cellAt(end))).toBeGreaterThan(0.3); expect(watered(s, 9999, offsetBearing(end, 2, 6 / R))).toBe(true);
    const b = reload(s); let gap = 0; for (let i = 0; i < b.planet.h.length; i++) gap = Math.max(gap, Math.abs(b.planet.h[i] - s.planet.h[i])); expect(gap).toBeLessThan(1e-4); expect(b.planet.finalDepth(g.cellAt(end))).toBeCloseTo(s.planet.finalDepth(g.cellAt(end)), 3);
  });
  it('represa e lagoa cabem em boa parte dos rios, não só em um ponto de sorte', () => {
    for (const c of ['eden', 'helios'] as const) { const s = fresh(c); finishTech(s, 'earthworks'); rich(s); const P = s.planet, n = { dam: 0, lake: 0 }, ok = { dam: 0, lake: 0 };
      [...P.grid.within(P.base, 0.5)].filter((x) => P.wKind[x] === 3).forEach((x, i) => { if (i % 4) return; const d = P.grid.dir(x); n.dam++; if (!planShape(s, 'dam', d).why) ok.dam++; n.lake++; if (!planShape(s, 'lake', offsetBearing(d, i, 8 / R)).why) ok.lake++; });
      expect(ok.dam / n.dam, c + ' represa').toBeGreaterThan(0.3); expect(ok.lake / n.lake, c + ' lagoa').toBeGreaterThan(0.12); }
  });
  it('cavar, erguer, aplainar, lagoa e represa têm lugar, custo e efeito; dá para desistir', () => {
    const s = vila(6); finishTech(s, 'earthworks'); s.s.env.hydro = 100; const g = s.planet.grid; expect(SHAPE_IDS.length).toBe(6);
    for (const k of ['dig', 'raise', 'level', 'lake', 'dam'] as const) {
      const p = seek(s, (d) => planShape(s, k, d), k === 'dam' ? 1.2 : 3), c = g.cellAt(p.op!.d), h0 = s.planet.h[c], w0 = s.planet.finalDepth(c), stone = s.s.stock.stone, o = startShape(s, p)!; if (k === 'dam') expect(s.s.stock.stone).toBeLessThan(stone); o.p = 0.999; s.s.colonists[0].pos = offsetBearing(o.d, 0, 2 / R); s.order(s.s.colonists[0], { kind: 'shape', node: o.id }); calm(s); for (let i = 0; i < 20 && !o.done; i++) run(s, 1); expect(o.done, k).toBe(true);
      const h1 = s.planet.h[c], w1 = s.planet.finalDepth(c); if (k === 'dig') expect(h1).toBeLessThan(h0 - SHAPING.step * 0.7); if (k === 'raise') expect(h1).toBeGreaterThan(h0 + SHAPING.step * 0.7); if (k === 'lake') expect(w1).toBeGreaterThan(Math.max(0.8, w0)); if (k === 'dam') { expect(damCount(s)).toBe(1); expect(o.wet!.length).toBeGreaterThan(10); }
    }
    const p = seek(s, (d) => planShape(s, 'raise', d)), soil = s.s.stock.soil, o = startShape(s, p)!; expect(s.s.stock.soil).toBeLessThan(soil); cancelShape(s, o.id); expect(s.s.stock.soil).toBe(soil); const b = reload(s); for (let i = 0; i < b.planet.h.length; i += 7) expect(Math.abs(b.planet.h[i] - s.planet.h[i])).toBeLessThan(1e-4); expect(b.s.shapes.map((x) => x.k)).toEqual(s.s.shapes.map((x) => x.k));
  });
});

describe('fósseis e viveiro', () => {
  it('há sítios em todo planeta e cada espécie tem três pistas e uma receita', () => { for (const c of CAMPAIGN_IDS) expect(fresh(c).s.fossils.sites.length, c).toBeGreaterThanOrEqual(7); for (const d of EXTINCT) { expect(d.clues.length).toBe(3); expect(rightOnes(d.id, d.nest)).toBe(3); } expect(new Set(EXTINCT.map((d) => JSON.stringify(d.nest))).size).toBe(6); });
  it('escavar, estudar, chocar, criar e soltar', () => {
    const s = vila(5); finishTech(s, 'paleo'); const q = s.s.fossils.sites[0]; q.known = true; s.s.colonists[0].pos = offsetBearing(q.d, 0, 3 / R); s.order(s.s.colonists[0], { kind: 'excavate', node: q.id }); for (let i = 0; i < 160 && q.left > 0; i++) { calm(s); run(s, 1); } const sp = q.sp; expect(q.left).toBe(0); expect(bonesOf(s, sp)).toBe(3); expect(has(s, 'b_' + sp)).toBe(true); expect(whyNoEgg(s, sp)).toMatch(/Viveiro/);
    const b = put(s, 'viveiro', 14); put(s, 'powerPlant', 16); run(s, 2); expect(whyNoEgg(s, sp)).toMatch(/estudo/); for (let i = 0; i < 260 && !studiedSp(s, sp); i++) { calm(s); run(s, 1); } expect(cluesOf(s, sp)).toBe(3); expect(b.pw).toBeGreaterThan(0.5);
    const D = EXT[sp], wrong = { ...D.nest, heat: ((D.nest.heat + 1) % 3) as 0 }; expect(hatch(s, sp, wrong)).toBe(true); expect(whyNoEgg(s, sp)).toMatch(/ocupada/); run(s, FOSSIL.egg + 3); expect(s.s.fossils.tries[sp]![0].n).toBe(2); expect(s.s.fossils.pups.length).toBe(0); s.s.stock.crystal = 50; expect(hatch(s, sp, D.nest)).toBe(true); run(s, FOSSIL.egg + 3); expect(s.s.fossils.pups[0].sp).toBe(sp); expect(whyNoFree(s, sp)).toMatch(/crescendo/);
    s.s.fossils.pups[0].t = 0.9999; run(s, 2); Object.assign(s.s.env, { veg: 2, soil: 2, press: 4, hydro: 2, air: 5, waterQ: 5, bio: 1 }); expect(whyNoFree(s, sp)).toBeTruthy(); Object.assign(s.s.env, { veg: 60, soil: 60, press: 90, hydro: 60, air: 80, waterQ: 80, bio: 50 }); expect(setFree(s, sp)).toBe(true); expect(whyNoEgg(s, sp)).toMatch(/natureza/); s.s.fossils.live[sp] = 1; expect(wildMult(s, D.bonus.k)).toBeCloseTo(D.bonus.v); expect(wildBio(s)).toBeCloseTo(D.bio); expect(reload(s).s.fossils.live[sp]).toBe(1);
  });
  it('ossos achados em viagem completam o que falta', () => { const s = vila(); for (let i = 0; i < SP_IDS.length * 3; i++) expect(giveBone(s)).toBeTruthy(); expect(giveBone(s)).toBeNull(); });
});

describe('guia de animais e plantas', () => {
  it('nota da foto depende da distância e do enquadramento; capítulo completo dá bônus', () => {
    expect(starsOf(5, 2, 0.05)).toBe(3); expect(starsOf(200, 1, 0)).toBe(0); expect(starsOf(5, 2, 0.95)).toBe(0); const s = vila(), l = pagesOf(s); expect(l.length).toBeGreaterThanOrEqual(24); expect(record(s, l[0].id, 1, 'a')).toBe('new'); expect(record(s, l[0].id, 1, 'b')).toBeNull(); expect(record(s, l[0].id, 3, 'c')).toBe('better'); expect(s.s.guide[l[0].id].img).toBe('c'); expect(guideCount(s)).toBe(1);
    const ch = CHAPTERS.find((c) => c.id === 'plants')!; expect(guideMult(s, ch.bonus.k)).toBe(1); for (const p of pagesOf(s, 'plants')) record(s, p.id, 2); expect(chapterDone(s, 'plants')).toBe(true); expect(guideMult(s, ch.bonus.k)).toBeCloseTo(ch.bonus.v); for (const p of l) record(s, p.id, 2); expect(has(s, 'k_guide')).toBe(true);
  });
  it('cada página tem nome, dica e curiosidade; Boreas tem as suas', () => { for (const c of CAMPAIGN_IDS) for (const p of pagesOf(fresh(c))) { expect(p.name.length).toBeGreaterThan(2); expect(p.hint.length).toBeGreaterThan(5); expect(p.facts.length).toBeGreaterThanOrEqual(2); } });
});
