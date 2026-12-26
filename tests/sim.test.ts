import { describe, expect, it } from 'vitest';
import { angle, offsetBearing } from '../src/core/math';
import { BUILDINGS, BUILD_ORDER, RECIPES } from '../src/data/buildings';
import { CAMPAIGNS, CAMPAIGN_IDS } from '../src/data/campaigns';
import { RES_IDS } from '../src/data/resources';
import { TECHS } from '../src/data/techs';
import { deserialize, serialize } from '../src/sim/save';
import { R } from '../src/sim/planet/planet';
import { Sim } from '../src/sim/sim';
import type { BId } from '../src/data/buildings';
import { updateEnvironment } from '../src/sim/systems/environment';
import { finishTech } from '../src/sim/systems/research';

const fresh = () => { const s = new Sim('eden'); s.headless = true; s.begin(); return s; };
const run = (s: Sim, secs: number) => { for (let i = 0; i < secs * 10; i++) s.step(); };
/** Ergue de imediato uma construção perto da base. */
const put = (s: Sim, t: BId) => { for (let r = 8; r < 44; r += 1.7) for (let k = 0; k < 24; k++) { const d = offsetBearing(s.planet.base, k * 0.262, r / R); if (!s.whyNot(t, d)) return s.place(t, d, 0, true)!; } throw new Error('sem lugar para ' + t); };

describe('conteúdo', () => {
  it('todo recurso é obtido e usado em algum lugar', () => {
    const use = new Set<string>(), made = new Set<string>();
    for (const b of Object.values(BUILDINGS)) { Object.keys(b.cost).forEach((r) => use.add(r)); b.fuel?.forEach((f) => use.add(f.res)); }
    for (const r of Object.values(RECIPES)) { Object.keys(r.in).forEach((x) => use.add(x)); Object.keys(r.out).forEach((x) => made.add(x)); }
    for (const t of Object.values(TECHS)) Object.keys(t.cost).forEach((x) => use.add(x));
    use.add('honey'); // vai direto para a mesa, sem receita: tests/nature.test.ts confere a colherada
    for (const x of ['wood', 'stone', 'sand', 'soil', 'fiber', 'seeds', 'iron', 'copper', 'aluminum', 'silicon', 'coal', 'crystal', 'rawWater', 'selenite', 'stardust', 'iridium']) made.add(x); // selenita vem da lua; poeira estelar, do cometa; irídio, dos asteroides (tests/moon, feasts e asteroids)
    expect(RES_IDS.filter((r) => !use.has(r))).toEqual([]);
    expect(RES_IDS.filter((r) => !made.has(r))).toEqual([]);
  });
  it('toda construção é liberada por alguma pesquisa existente', () => {
    for (const id of BUILD_ORDER) { const t = BUILDINGS[id].tech; if (t) expect(TECHS[t]?.unlocks, id).toContain(id); }
  });
  it('descobertas exigidas existem em todas as campanhas', () => {
    for (const c of CAMPAIGN_IDS) {
      const got = new Set(CAMPAIGNS[c].pois.flatMap((p) => [...(p.discover ?? []), ...p.steps.flatMap((s) => s.choices.map((x) => x.discover ?? ''))]));
      for (const t of Object.values(TECHS)) if (t.need && (!t.ice || CAMPAIGNS[c].ice)) expect(got.has(t.need), `${c}: ${t.need}`).toBe(true);
    }
  });
});

describe('colonos', () => {
  it('obedecem à fila na ordem dada', () => {
    const s = fresh(), c = s.s.colonists[0], a = offsetBearing(s.planet.base, 0.3, 12 / R), b = offsetBearing(s.planet.base, 2.4, 12 / R);
    s.order(c, { kind: 'move', dir: a }); s.order(c, { kind: 'move', dir: b }, true);
    run(s, 0.2); expect(c.queue.length).toBe(1);
    run(s, 8); expect(angle(c.pos, b)).toBeLessThan(4 / R); // depois de um tempo sem ordem, passeia
  });
  it('coletam o que foi marcado e levam ao estoque', () => {
    const s = fresh(), i = s.s.nodes.map((n, k) => ({ n, k })).filter((x) => x.n.type === 'tree').sort((p, q) => angle(p.n.dir, s.planet.base) - angle(q.n.dir, s.planet.base))[0].k;
    s.s.nodes[i].marked = true; run(s, 60);
    expect(s.s.stock.wood).toBeGreaterThan(4);
  });
  it('cuidam de si antes de desmaiar', () => {
    const s = fresh(); for (const c of s.s.colonists) c.needs.water = 15;
    const w = s.s.stock.water; run(s, 50);
    expect(s.s.stock.water).toBeLessThan(w);
    for (const c of s.s.colonists) { expect(c.needs.water).toBeGreaterThan(50); expect(c.down).toBeLessThanOrEqual(0); }
  });
});

describe('produção, energia e logística', () => {
  it('máquina sem energia para; com energia produz sozinha', () => {
    const s = fresh(); finishTech(s, 'sawmill'); s.s.colonists.forEach((c) => { for (const k in c.prio) c.prio[k as 'build'] = 0; });
    const b = put(s, 'sawmill'); b.in = { wood: 12 };
    run(s, 40); const slow = (s.s.stats.produced.planks ?? 0);
    const g = put(s, 'generator'); g.in = { coal: 10 }; b.in = { wood: 12 }; b.out = {};
    run(s, 40);
    expect((s.s.stats.produced.planks ?? 0) - slow).toBeGreaterThanOrEqual(12);
  });
  it('esteira leva do depósito à máquina sem ninguém', () => {
    const s = fresh(); finishTech(s, 'sawmill'); finishTech(s, 'conveyors');
    s.s.colonists.forEach((c) => { for (const k in c.prio) c.prio[k as 'build'] = 0; });
    const d = put(s, 'depot'), b = put(s, 'sawmill'); s.give({ wood: 60, planks: 30, parts: 30 });
    const l = s.link('belt', d, b); expect(l).toBeTruthy();
    const w = s.s.stock.wood; run(s, 25);
    expect(s.s.stock.wood).toBeLessThan(w);
  });
  it('recusa ligação que não teria nada para levar', () => {
    const s = fresh(); finishTech(s, 'sawmill'); finishTech(s, 'conveyors'); s.give({ wood: 60, planks: 30, parts: 30 });
    const d = put(s, 'depot'), c = put(s, 'collector'), b = put(s, 'sawmill');
    expect(s.planLink('belt', d, c).why).toMatch(/Nada sólido/);
    expect(s.planLink('belt', d, b).why).toBeNull(); expect(s.planLink('belt', b, d).why).toBeNull();
  });
  it('máquinas não bebem a reserva da equipe', () => {
    const s = fresh(); finishTech(s, 'soil'); put(s, 'soilStation'); s.s.stock.water = 14; s.s.stock.compost = 30; s.s.stock.food = 40;
    for (const c of s.s.colonists) for (const k in c.needs) c.needs[k as 'food'] = 100;
    run(s, 30); expect(s.s.stock.water).toBeGreaterThan(12);
  });
});

describe('ambiente', () => {
  it('pressão depende do campo magnético', () => {
    const lab = (mag: number) => { const s = fresh(), b = put(s, 'atmoCore'); b.recipe = 'ac'; b.run = 1; for (let i = 0; i < 900; i++) { s.s.env.mag = mag; updateEnvironment(s, 1); } return s.s.env.press; };
    expect(lab(100)).toBeGreaterThan(lab(10) + 4);
  });
});

describe('salvamento', () => {
  it('retoma exatamente de onde parou', () => {
    const a = fresh(); a.s.nodes[3].marked = true; a.place('shelter', offsetBearing(a.planet.base, 1, 14 / R), 0.4); run(a, 90);
    const b = deserialize(JSON.parse(JSON.stringify(serialize(a)))); b.headless = true;
    expect(b.s.time).toBeCloseTo(a.s.time, 5); expect(b.s.stock).toEqual(a.s.stock); expect(b.s.buildings.length).toBe(a.s.buildings.length);
    expect(b.explored.reduce((x: number, y: number) => x + y, 0)).toBe(a.explored.reduce((x: number, y: number) => x + y, 0));
    run(a, 60); run(b, 60);
    expect(b.s.buildings.length).toBe(a.s.buildings.length); expect(Math.abs((b.s.stock.wood ?? 0) - (a.s.stock.wood ?? 0))).toBeLessThan(14);
  });
});
