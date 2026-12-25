import { describe, expect, it } from 'vitest';
import { angle, offsetBearing, type V3 } from '../src/core/math';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import { AUTO_KEEP } from '../src/data/auto';
import { LEGENDS } from '../src/data/legends';
import { R } from '../src/sim/planet/planet';
import { flowOf } from '../src/sim/planet/falls';
import type { Sim } from '../src/sim/sim';
import { autoKeep, autoStatus, setAuto } from '../src/sim/systems/auto';
import { fallFlow, waterPower } from '../src/sim/systems/falls';
import { hiveRate, HONEY, pollination } from '../src/sim/systems/hives';
import { demand } from '../src/sim/systems/jobs';
import { greet, legendAt, legendsOf, ready, whyNoGreet } from '../src/sim/systems/legends';
import { hasRelic } from '../src/sim/systems/museum';
import { finishTech } from '../src/sim/systems/research';
import { FARM, farmAt, windAt } from '../src/sim/systems/wind';
import { deserialize, serialize } from '../src/sim/save';
import { clear, fresh, people, put, reload, rich, run, spot } from './kit';

const heal = (s: Sim, k = 90) => { const e = s.s.env; e.hydro = Math.max(e.hydro, k); e.veg = k; e.waterQ = k; e.soil = k; e.air = k; e.press = k; e.o2 = 20; e.temp = s.def.env.tIdeal; e.rad = 2; e.bio = k; s.navV++; s.ice?.update(0); };
const around = (s: Sim, at: V3, r: number, ok: (d: V3) => boolean): V3 | null => { for (let q = 2; q < r; q += 0.8) for (let k = 0; k < 28; k++) { const d = offsetBearing(at, k * 0.2244, q / R); if (ok(d)) return d; } void s; return null; };

describe('coleta automática', () => {
  it('desligada não muda nada; ligada busca o que falta até a reserva', () => {
    const s = fresh(); expect(autoKeep(s)).toEqual({}); setAuto(s, true); const k = autoKeep(s); expect(k.wood).toBe(AUTO_KEEP.wood![1]); expect(k.copper).toBeUndefined(); finishTech(s, 'smelting'); expect(autoKeep(s).copper).toBeGreaterThan(0);
    s.s.auto.keep.stone = 0; expect(autoKeep(s).stone).toBeUndefined(); expect(demand(s).wood).toBeGreaterThan(0);
  });
  it('a equipe enche a despensa sozinha e para quando chega na meta', () => {
    const s = fresh(); s.s.tutorial = -1; for (const r of ['wood', 'stone', 'fiber'] as const) s.s.stock[r] = 0; setAuto(s, true); run(s, 420);
    expect(s.s.stock.wood).toBeGreaterThan(20); expect(s.s.stock.stone).toBeGreaterThan(14); expect(s.s.stock.wood).toBeLessThan(90); expect(autoStatus(s).some((x) => x.r === 'wood')).toBe(true);
  });
  it('fica no salvamento', () => { const s = fresh(); setAuto(s, true); s.s.auto.lvl = 2; s.s.auto.keep.wood = 55; const b = reload(s); expect(b.s.auto).toEqual({ on: true, lvl: 2, keep: { wood: 55 } }); });
});

describe('vento', () => {
  it('muda de lugar para lugar, e o alto e o mar ventam mais que o vale', () => {
    for (const id of CAMPAIGN_IDS) { const s = fresh(id), v: number[] = []; for (let i = 0; i < 1500; i++) v.push(windAt(s, s.planet.grid.dir((i * 97) % s.planet.grid.count))); expect(Math.max(...v)).toBeGreaterThan(1.45); expect(Math.min(...v)).toBeLessThan(0.7); const near = windAt(s, s.planet.base); expect(near).toBeGreaterThan(0.5); expect(near).toBeLessThan(1.5); }
  });
  it('turbinas coladas perdem vento, e um parque espaçado ganha', () => {
    const s = fresh(); clear(s); const a = s.place('wind', spot(s, 'wind', 14), 0, true)!, near = farmAt(s, offsetBearing(a.dir, 1, 5 / R), 'wind'); expect(near.near).toBe(1); expect(near.k).toBeCloseTo(FARM.wake); s.place('wind', offsetBearing(a.dir, 1, 16 / R), 0, true); const far = farmAt(s, offsetBearing(a.dir, 2.2, 16 / R), 'wind'); expect(far.farm).toBe(3); expect(far.k).toBeGreaterThan(1.05);
  });
  it('o aerogerador gigante cabe no mar raso, com a base fora da água, e a equipe consegue construir', () => {
    const s = fresh('eden'); rich(s); finishTech(s, 'windfarm'); heal(s, 60); const g = s.planet.grid; let at: V3 | null = null;
    for (const c of [...g.within(s.planet.base, 130 / R)].sort((a, b) => angle(g.dir(a), s.planet.base) - angle(g.dir(b), s.planet.base))) if (s.planet.wKind[c] === 1 && s.planet.finalDepth(c) > 0.8 && !s.whyNot('windBig', g.dir(c))) { at = g.dir(c); break; }
    expect(at).not.toBeNull(); const b = s.place('windBig', at!, 0)!; expect(b.lift).toBeGreaterThan(1); expect(s.planet.heightAt(b.dir) + b.lift!).toBeGreaterThan(s.planet.wHigh[g.cellAt(b.dir)] + 0.4);
    for (let i = 0; i < 700 && b.state !== 'active'; i++) run(s, 1); expect(b.state).toBe('active');
  });
});

describe('cachoeiras', () => {
  it('existem nos quatro planetas, com lugar para usina ao lado e para roda na margem', () => {
    for (const id of CAMPAIGN_IDS) {
      const s = fresh(id); s.explored.fill(1); for (const n of s.s.nodes) n.amount = 0; finishTech(s, 'hydro'); const F = s.planet.falls; expect(F.length, id).toBeGreaterThanOrEqual(5);
      const ok = F.filter((f) => around(s, f.pool, 13, (d) => !s.whyNot('hydro', d))); expect(ok.length, id).toBeGreaterThanOrEqual(3);
      const bank = [...s.planet.grid.within(s.planet.base, 120 / R)].filter((c) => !s.whyNot('waterWheel', s.planet.grid.dir(c))); expect(bank.length, id).toBeGreaterThan(5);
    }
  });
  it('secas não geram; quando a água chega, correm, geram e entram no diário', () => {
    const s = fresh('eden'); rich(s); finishTech(s, 'hydro'); const f = s.planet.falls.filter((q) => around(s, q.pool, 13, (d) => !s.whyNot('hydro', d))).sort((a, b) => a.dist - b.dist)[0], b = s.place('hydro', around(s, f.pool, 13, (d) => !s.whyNot('hydro', d))!, 0, true)!;
    s.s.env.hydro = 0; expect(fallFlow(s, f)).toBe(0); expect(waterPower(s, b)).toBe(0); s.s.env.hydro = 70; expect(flowOf(f, 0.7)).toBeGreaterThan(0.6); expect(waterPower(s, b)).toBeGreaterThan(0.4); run(s, 3); expect(s.s.falls.length).toBeGreaterThan(0); expect(s.nets[b.net].supply).toBeGreaterThan(20);
  });
});

describe('colmeias', () => {
  it('dão mel com flores por perto, e o mel anima quem come', () => {
    const s = fresh(); rich(s); finishTech(s, 'bees'); heal(s, 60); s.s.wild.flower = 0.6; s.s.stock.honey = 0; const h = put(s, 'hive', 12); expect(hiveRate(s, h)).toBeGreaterThan(0.4); for (let i = 0; i < 260 && s.s.stock.honey + (h.out.honey ?? 0) < 3; i++) run(s, 1); expect(s.s.stock.honey + (h.out.honey ?? 0)).toBeGreaterThanOrEqual(3);
    h.paused = true; h.out = {}; for (const q of s.s.colonists) { q.task = null; q.inv = {}; } s.s.stock.honey = 5; const c = s.s.colonists[0]; c.needs.food = 15; for (let i = 0; i < 60 && !c.sweet; i++) run(s, 1); expect(c.sweet).toBeGreaterThan(200); expect(s.s.stock.honey).toBeLessThan(6);
  });
  it('polinizam as plantações próximas, com limite', () => {
    const s = fresh(); rich(s); finishTech(s, 'bees'); heal(s, 80); s.s.wild.flower = 1; const f = put(s, 'field', 12); expect(pollination(s, f)).toBe(1); for (let k = 0; k < 4; k++) { const d = around(s, f.dir, 18, (q) => angle(q, f.dir) * R > 4 && !s.whyNot('hive', q))!; s.place('hive', d, 0, true); const v = pollination(s, f); expect(v).toBeGreaterThan(1.2); expect(v).toBeLessThanOrEqual(1 + HONEY.max); }
  });
});

describe('cachoeira de casa', () => {
  it('a saída do lago vira queda perto da base', () => { for (const c of ['eden', 'nexus', 'helios'] as const) { const s = fresh(c), f = s.planet.falls[0]; expect(f.dist, c).toBeLessThan(60); expect(f.drop).toBeGreaterThan(1.8); expect(flowOf(f, f.t1)).toBe(1); expect(flowOf(f, f.t0)).toBe(0); } });
  it('partida de antes das cachoeiras com construção ali mantém o leito, também depois de salvar de novo', () => {
    const s = fresh(), f = s.planet.falls[0], n = s.planet.falls.length, b = put(s, 'collector'); b.dir = { ...f.pool }; const old = JSON.parse(JSON.stringify(serialize(s))); delete old.state.falls; delete old.state.dry;
    const a = deserialize(old); expect(a.planet.falls.some((x) => angle(x.lip, f.lip) * R < 5)).toBe(false); expect(a.planet.falls.length).toBeGreaterThanOrEqual(n - 1); expect(a.s.dry).toHaveLength(1);
    a.headless = true; const q = reload(a); expect(q.planet.falls.map((x) => x.cell)).toEqual(a.planet.falls.map((x) => x.cell)); expect(q.s.dry).toHaveLength(1);
    const again = reload(s); expect(again.planet.falls).toHaveLength(n); expect(again.s.dry).toHaveLength(0);
  });
});
describe('animais lendários', () => {
  it('só aparecem com o planeta quase curado, três em cada mundo', () => {
    for (const id of CAMPAIGN_IDS) { const s = fresh(id); expect(legendsOf(s)).toHaveLength(3); run(s, 12); expect(s.s.legends).toHaveLength(0); expect(legendsOf(s).some((d) => ready(s, d))).toBe(false); clear(s); heal(s); run(s, 24); expect(s.s.legends.map((l) => l.id).sort(), id).toEqual(legendsOf(s).map((l) => l.id).sort()); }
  });
  it('o encontro termina em presente, bênção e peça no museu, e ninguém se machuca', () => {
    for (const id of ['eden', 'boreas'] as const) {
      const s = fresh(id); rich(s); heal(s); people(s, 3); run(s, 24);
      for (const d of legendsOf(s)) {
        for (const c of s.s.colonists) { c.needs = { food: 100, water: 100, energy: 100, rest: 100, temp: 100 }; c.health = 100; }
        expect(greet(s, d.id), d.id).toBeNull(); for (let i = 0; i < 240 && legendAt(s, d.id)!.bond === 0; i++) run(s, 1); const l = legendAt(s, d.id)!; expect(l.bond, `${id} ${d.id}`).toBe(1); expect(hasRelic(s, `l_${d.id}`)).toBe(true); expect(s.s.bless!.id).toBe(d.id); expect(s.mult(d.gift.k)).toBeGreaterThanOrEqual(d.gift.v * 0.999); expect(whyNoGreet(s, l)).not.toBeNull(); expect(s.s.colonists.every((c) => c.down <= 0)).toBe(true);
      }
    }
  });
  it('passeiam sem atravessar o que não devem e deixam um rastro de vida', () => {
    const s = fresh('nexus'); clear(s); heal(s); run(s, 240); const P = s.planet, land = legendAt(s, 'stag')!, sea = legendAt(s, 'whale')!, sky = legendAt(s, 'bird')!; expect(land.trail.length).toBeGreaterThan(2);
    for (let i = 0; i < 40; i++) { run(s, 3); const fill = s.s.env.hydro / 100; expect(P.depth(P.grid.cellAt(land.pos), fill)).toBeLessThan(0.9); expect(P.finalDepth(P.grid.cellAt(sea.pos))).toBeGreaterThanOrEqual(0.75); expect(P.depth(P.grid.cellAt(sea.pos), fill)).toBeGreaterThan(0.4); expect(sky.alt).toBeGreaterThan(5); } const b = reload(s); expect(b.s.legends).toHaveLength(3); run(b, 5); expect(LEGENDS.length).toBe(6);
  });
});
