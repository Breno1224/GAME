import { describe, expect, it } from 'vitest';
import { offsetBearing } from '../src/core/math';
import type { BId } from '../src/data/buildings';
import { DISEASES } from '../src/data/diseases';
import { CHILD, GROW, PEOPLE, POP_MAX, TRAVEL } from '../src/data/people';
import { WILD, wildTarget } from '../src/data/wild';
import { STEPS } from '../src/game/tutorial';
import { R } from '../src/sim/planet/planet';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';
import { addStudy, infect, studied } from '../src/sim/systems/health';
import { bornChance, haveChild, isAdult, pair, person, recruit, stage, updatePopulation, whyNoChild, whyNoPair, whyNoRecruit } from '../src/sim/systems/population';

const fresh = () => { const s = new Sim('eden'); s.headless = true; s.begin(); return s; };
const run = (s: Sim, secs: number) => { for (let i = 0; i < secs * 10; i++) s.step(); };
const put = (s: Sim, t: BId) => { for (let r = 8; r < 60; r += 1.7) for (let k = 0; k < 24; k++) { const d = offsetBearing(s.planet.base, k * 0.262, r / R); if (!s.whyNot(t, d)) return s.place(t, d, 0, true)!; } throw new Error('sem espaço: ' + t); };
const rich = (s: Sim) => { for (const k of ['water', 'food', 'fiber'] as const) s.s.stock[k] = 90; };
const family = () => { const s = fresh(); put(s, 'shelter'); rich(s); const [a, b] = s.s.colonists; pair(s, a, b); return { s, a, b }; };
const wait = (s: Sim, secs: number) => { for (let i = 0; i < secs; i++) updatePopulation(s, 1); };

describe('reforços', () => {
  it('Lia e Téo chegam, uma vez cada, se houver cama e provisões', () => {
    const s = fresh(); s.s.stock.water = 0; expect(recruit(s, 'lia')).toBe(false);
    put(s, 'shelter'); rich(s); const w = s.s.stock.water;
    expect(recruit(s, 'lia')).toBe(true); expect(s.s.stock.water).toBeLessThan(w); expect(recruit(s, 'lia')).toBe(false); expect(recruit(s, 'teo')).toBe(true);
    run(s, TRAVEL + 2); expect(s.s.colonists.map((c) => c.id)).toEqual(['alex', 'maya', 'lia', 'teo']);
  });
  it('sem cama livre ninguém chega', () => { const s = fresh(); rich(s); expect(s.beds).toBe(2); expect(whyNoRecruit(s, 'lia')).toBeTruthy(); });
});

describe('famílias e crescimento', () => {
  it('um casal espera, o bebê nasce e vira adulto em 1 h 20 min', () => {
    const { s, a } = family(); expect(whyNoChild(s, a)).toBeNull(); expect(haveChild(s, a)).toBe(true); expect(haveChild(s, a)).toBe(false);
    wait(s, CHILD.wait + 1); const k = s.s.colonists[2]; expect(k.parents).toEqual(['alex', 'maya']); expect(GROW).toBe(80 * 60);
    const at = (min: number) => { wait(s, Math.round(min * 60 - k.grow)); return stage(k); };
    expect([at(5), at(16), at(46), at(79), at(80)]).toEqual(['baby', 'child', 'teen', 'teen', 'adult']);
    expect(k.role.length).toBeGreaterThan(3); expect(whyNoPair(s, a, k)).toBeTruthy();
  });
  it('bebê e criança não recebem ordens, adolescente só tarefas leves, adulto tudo', () => {
    const { s, a } = family(); haveChild(s, a); wait(s, CHILD.wait + 1); const k = s.s.colonists[2];
    for (const [g, mv, bd] of [[10, false, false], [1000, false, false], [3000, true, false], [GROW, true, true]] as const) { k.grow = g; expect(s.canDo(k, 'move'), 'mover ' + g).toBe(mv); expect(s.canDo(k, 'build'), 'construir ' + g).toBe(bd); }
  });
  it('criança brinca e traz coisas pequenas para casa sozinha', () => {
    const { s, a } = family(); haveChild(s, a); wait(s, CHILD.wait + 1); const k = s.s.colonists[2]; k.grow = 1200; const seen = new Set<string>(); let got = 0;
    for (let i = 0; i < 3000; i++) { s.step(); if (i % 5 === 0) rich(s); if (k.task) seen.add(k.task.kind); if (Object.values(k.inv).some((n) => n! > 0)) got++; }
    expect(seen.has('play')).toBe(true); expect(seen.has('pickup')).toBe(true); expect(got).toBeGreaterThan(0); expect(seen.has('build') || seen.has('gather')).toBe(false);
  });
  it(`a civilização para em ${POP_MAX}`, () => {
    const { s, a } = family(); for (let i = 0; i < 13; i++) put(s, 'shelter');
    for (let i = s.s.colonists.length; i < POP_MAX - 1; i++) { const c = s.fromDef(PEOPLE.lia, s.planet.base); c.id = 'x' + i; s.s.colonists.push(c); }
    expect(haveChild(s, a)).toBe(true); expect(whyNoRecruit(s, 'teo')).toBeTruthy(); wait(s, CHILD.wait + CHILD.rest + 5);
    expect(s.s.colonists.length).toBe(POP_MAX); rich(s); expect(whyNoChild(s, a)).toBeTruthy();
  });
});

describe('doenças e vacinas', () => {
  it('quem adoece se recupera e a doença entra no registro', () => {
    const { s, a } = family(), d = DISEASES[0]; expect(infect(s, a, d.id)).toBe(true); expect(s.s.health.dis[d.id].seen).toBeTruthy();
    for (let i = 0; i < 400 && a.sick; i++) { run(s, 1); rich(s); } expect(a.sick).toBeFalsy(); expect(a.down).toBeLessThanOrEqual(0);
  });
  it('estudo no laboratório libera a vacina e a equipe se vacina sozinha', () => {
    const { s, a, b } = family(), d = DISEASES[0], lab = put(s, 'medlab'); put(s, 'solar'); put(s, 'solar'); infect(s, a, d.id);
    let t = 0; for (; t < 900 && !(a.immune[d.id] && b.immune[d.id]); t += 5) { rich(s); lab.pw = 1; for (const r of ['iron', 'copper', 'silicon', 'glass', 'fiber'] as const) s.s.stock[r] = 60; run(s, 5); }
    expect(studied(s, d.id)).toBe(true); expect(a.immune[d.id]).toBe('vac'); expect(b.immune[d.id]).toBe('vac'); expect(infect(s, a, d.id)).toBe(false);
  });
  it('sem estudo completo não há vacina', () => { const s = fresh(), d = DISEASES[0]; s.s.health.dis[d.id].seen = 1 as never; addStudy(s, d.id, 1); expect(studied(s, d.id)).toBe(false); });
  it('filhos de pais vacinados podem nascer imunes', () => {
    const { s, a, b } = family(), id = DISEASES[0].id; expect(bornChance(a, b, id)).toBe(0); a.immune[id] = 'vac'; expect(bornChance(a, b, id)).toBeCloseTo(0.4); b.immune[id] = 'vac'; expect(bornChance(a, b, id)).toBeCloseTo(0.8);
    let imm = 0; for (let i = 0; i < 40; i++) { rich(s); a.restUntil = b.restUntil = 0; haveChild(s, a); wait(s, CHILD.wait + 1); const k = s.s.colonists[2]; expect(k).toBeTruthy(); if (k.immune[id]) { imm++; expect(k.immune[id]).toBe('born'); } expect(k.immune[DISEASES[1].id]).toBeFalsy(); s.s.colonists.length = 2; }
    expect(imm).toBeGreaterThan(22); expect(imm).toBeLessThan(40);
  });
});

describe('vida selvagem, salvamento e guia', () => {
  it('peixes e sapos dependem da água; nada vive no planeta morto', () => {
    const s = fresh(); for (const w of WILD) expect(wildTarget(w, s.s.env), w.id).toBe(0);
    const good = { ...s.s.env, hydro: 90, waterQ: 95, veg: 90, soil: 90, bio: 90, air: 95, o2: 21, temp: 18, press: 100, mag: 100, rad: 2 }; for (const w of WILD) expect(wildTarget(w, good), w.id).toBeGreaterThan(0.6);
    for (const id of ['fish', 'frog'] as const) expect(wildTarget(WILD.find((w) => w.id === id)!, { ...good, hydro: 0 })).toBe(0);
  });
  it('família, espera e imunidade sobrevivem ao salvamento', () => {
    const { s, a } = family(); a.immune.dust = 'vac'; haveChild(s, a); wait(s, 30); const t = deserialize(JSON.parse(JSON.stringify(serialize(s))));
    expect(person(t, 'alex')!.partner).toBe('maya'); expect(person(t, 'alex')!.immune.dust).toBe('vac'); expect(t.s.pop.expecting[0].t).toBeGreaterThan(25);
  });
  it('salvamentos da primeira versão ainda abrem', () => {
    const s = fresh(); run(s, 5); const d = JSON.parse(JSON.stringify(serialize(s))); const st = d.state ?? d.s ?? d;
    for (const k of ['pop', 'health', 'wild', 'tutorial']) delete st[k]; for (const c of st.colonists) for (const k of ['look', 'apt', 'grow', 'immune', 'sick', 'parents', 'partner']) delete c[k]; for (const c of st.colonists) delete c.prio.health;
    const t = deserialize(d); run(t, 20); expect(t.s.colonists.every((c) => isAdult(c) && c.look && c.prio.health >= 0)).toBe(true); expect(t.s.tutorial).toBe(-1); expect(t.s.pop.arrivals).toEqual([]);
  });
  it('as metas do guia bastam para erguer o abrigo sem outras ordens', () => {
    const s = fresh(), g = { sim: s, mark() {} } as never, st = STEPS.find((x) => x.id === 'stock')!; st.act!.run(g); let t = 0; while (!st.done!(g) && t++ < 240) run(s, 1); expect(t).toBeLessThan(200);
  });
});
