import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { HURT, JEEP, REGIONS, TRIP_EVENTS } from '../src/data/jeep';
import { CITY, DOMES } from '../src/data/mooncity';
import { MOON } from '../src/data/moon';
import { GROW } from '../src/data/people';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import { R } from '../src/sim/planet/planet';
import { finishTech } from '../src/sim/systems/research';
import { answer, buildJeep, healHurts, regionDir, regions, startTrip, supplies, tripBack, whyNoJeep, whyNoTrip } from '../src/sim/systems/jeep';
import { cityBeds, cityMult, cityName, domes, moonSeats, planDome, whyNoDome, whyNoKit } from '../src/sim/systems/mooncity';
import { airUse, moonBeds, moonHome, sendTo } from '../src/sim/systems/moon';
import { haveChild, headcount, pair, person, whyNoChild } from '../src/sim/systems/population';
import { whyNoCargo } from '../src/sim/systems/orbit';
import type { Sim } from '../src/sim/sim';
import { clean, fresh, has, people, put, reload, rich, run, send, space } from './kit';

const calm = (s: Sim) => { for (const c of s.s.colonists) { for (const k of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[k] = 100; c.health = 100; } };
const moto = (n = 6) => { const s = clean(fresh()); rich(s); people(s, n); finishTech(s, 'offroad'); s.s.council.next = 999; put(s, 'garage', 12); expect(buildJeep(s)).toBe(true); run(s, JEEP.time + 2); return s; };

describe('jipe de exploração', () => {
  it('é montado na garagem e pede provisões, gente sã e um destino', () => {
    const s = moto(); expect(s.s.jeep!.ph).toBe('dock'); expect(whyNoJeep(s)).toMatch(/existe/); const ids = s.s.colonists.slice(0, 2).map((c) => c.id); expect(whyNoTrip(s, [], 'coast', 1, [])).toMatch(/quem/); expect(whyNoTrip(s, s.s.colonists.map((c) => c.id), 'coast', 1, [])).toBeTruthy(); expect(whyNoTrip(s, ids, 'npole', 1, [])).toMatch(/dias/); s.s.colonists[0].hurt = { id: 'ankle', t: 0, dur: 100 }; expect(whyNoTrip(s, ids, 'coast', 2, [])).toMatch(/condições/); s.s.colonists[0].hurt = null; expect(whyNoTrip(s, ids, 'coast', 2, ['med'])).toBeNull();
    for (const c of CAMPAIGN_IDS) { const q = fresh(c); for (const r of regions(q)) expect(angle(regionDir(q, r), q.planet.base) * R, `${c} ${r}`).toBeGreaterThan(30); }
  });
  it('vai, pergunta pelo rádio, volta em dias com carga, relatório e histórias', () => {
    const s = moto(), ids = s.s.colonists.slice(0, 3).map((c) => c.id), n = headcount(s), food = s.s.stock.food; calm(s); expect(startTrip(s, ids, 'coast', 2, ['tools'])).toBe(true); expect(food - s.s.stock.food).toBe(supplies(3, 2, ['tools']).food); for (let i = 0; i < 100 && s.s.jeep!.ph === 'board'; i++) run(s, 1); expect(s.s.jeep!.crew.length).toBe(3); expect(s.s.colonists.length).toBe(3); expect(headcount(s)).toBe(n); expect(person(s, ids[0])).toBeTruthy();
    const J = () => s.s.jeep!; let asks = 0, far = 0; for (let i = 0; i < 2 * 480 + 400 && J().ph !== 'dock'; i++) { calm(s); run(s, 1); if (J().ask) { asks++; answer(s, 0); } far = Math.max(far, angle(J().pos, s.planet.base) * R); if (i === 300) { const b = reload(s); expect(b.s.jeep!.crew.length).toBe(3); expect(b.s.jeep!.region).toBe('coast'); } } expect(J().ph).toBe('dock'); expect(asks).toBe(2 * JEEP.events); expect(far).toBeGreaterThan(60);
    expect(s.s.colonists.length).toBe(6); const r = J().report!; expect(r.who.length).toBe(3); expect(Object.keys(r.bag).length).toBeGreaterThan(0); expect(r.log.length).toBeGreaterThan(4); expect(s.s.logs.some((l) => l.poi === 'trip1')).toBe(true); expect(angle(s.s.colonists.find((c) => c.id === ids[0])!.pos, s.planet.base) * R).toBeLessThan(60);
  });
  it('sem resposta a equipe decide; e dá para mandar voltar antes', () => {
    const s = moto(), ids = s.s.colonists.slice(0, 2).map((c) => c.id); startTrip(s, ids, 'spole', 4, []); for (let i = 0; i < 100 && s.s.jeep!.ph === 'board'; i++) run(s, 1); for (let i = 0; i < 400 && !s.s.jeep!.ask; i++) { calm(s); run(s, 1); } expect(s.s.jeep!.ask).toBeTruthy(); run(s, JEEP.wait + 2); expect(s.s.jeep!.ask).toBeNull(); expect(s.s.jeep!.log.some((l) => l.alone)).toBe(true); const left = s.s.jeep!.left; tripBack(s); expect(s.s.jeep!.left).toBeLessThan(left); for (let i = 0; i < 700 && s.s.jeep!.ph !== 'dock'; i++) { calm(s); run(s, 1); } expect(s.s.jeep!.ph).toBe('dock'); expect(s.s.colonists.length).toBe(6);
  });
  it('machucado atrapalha, e o repouso no laboratório médico cura mais rápido', () => {
    const s = moto(), c = s.s.colonists[0]; c.hurt = { id: 'ankle', t: 0, dur: HURT.ankle.dur }; c.inside = 0; healHurts(s, 10, 1); expect(c.hurt!.t).toBeCloseTo(10); c.hurt!.t = HURT.ankle.dur - 1; healHurts(s, 2, 1); expect(c.hurt).toBeNull();
  });
  it('cada acontecimento tem duas saídas, com chance de dar certo e de dar errado', () => { expect(TRIP_EVENTS.length).toBeGreaterThanOrEqual(16); for (const e of TRIP_EVENTS) { expect(e.opts.length).toBe(2); for (const o of e.opts) { expect(o.out.length).toBeGreaterThan(0); for (const x of o.out) { expect(x.w).toBeGreaterThan(0); expect(x.text.length).toBeGreaterThan(10); if (x.hurt) expect(HURT[x.hurt]).toBeTruthy(); } } } expect(Object.keys(REGIONS).length).toBe(8); });
});

const lunar = () => { const s = clean(space()); finishTech(s, 'lunar'); finishTech(s, 'mooncity'); s.s.council.next = 999; for (const k of ['alloy', 'polymer', 'magnet', 'battery'] as const) s.s.stock[k] = 300; people(s, 8); return s; };
describe('cidade na lua', () => {
  it('kits, cúpulas, camas e nome novo da base', () => {
    const s = lunar(); expect(moonSeats(s)).toBe(CITY.seats); expect(whyNoCargo(s, 'moonkit')).toMatch(/pisar/); send(s, 'lander', s.s.colonists.slice(0, 2).map((c) => c.id)); run(s, MOON.trip + 2); const M = s.s.moon; M.hold.selenite = 30; expect(whyNoDome(s, 0, 'lhome')).toMatch(/Nave/); send(s, 'moonkit'); run(s, MOON.trip + 2); expect(M.city.kits).toBe(CITY.kits); expect(M.mods.length).toBe(0);
    const beds = moonBeds(s); expect(planDome(s, 0, 'lhome')).toBe(true); expect(planDome(s, 0, 'lgarden')).toBe(false); expect(planDome(s, 1, 'lgarden')).toBe(true); expect(whyNoDome(s, 2, 'lplaza')).toMatch(/Nave/); expect(M.hold.selenite).toBe(30 - DOMES.lhome.cost.selenite! - DOMES.lgarden.cost.selenite!); run(s, 150); expect(domes(s)).toBe(2); expect(cityBeds(s)).toBe(CITY.beds); expect(moonBeds(s)).toBe(beds + CITY.beds); expect(airUse(s)).toBe(0); expect(cityName(s)).toBe('Acampamento lunar'); expect(M.hold.food ?? 0).toBeGreaterThan(0); expect(sendTo(s, 'sel1')).toBeNull(); expect(reload(s).s.moon.city.slots[0]!.k).toBe('lhome');
  });
  it('uma família na lua: o bebê nasce, cresce lá e nunca fica sozinho', () => {
    const s = lunar(), [a, b] = s.s.colonists.slice(0, 2); pair(s, a, b); send(s, 'lander', [a.id, b.id]); run(s, MOON.trip + 2); const M = s.s.moon; expect(whyNoChild(s, a)).toMatch(/Praça/); M.city.slots[0] = { k: 'lplaza', p: 1 }; expect(whyNoChild(s, a)).toMatch(/Jardim/); M.city.slots[1] = { k: 'lgarden', p: 1 }; M.city.slots[2] = { k: 'lhome', p: 1 }; expect(whyNoChild(s, a)).toBeNull(); expect(haveChild(s, a)).toBe(true); s.s.pop.expecting[0].t = 1e6; run(s, 2); expect(M.crew.length).toBe(3); const c = M.crew[2]; expect(c.moonborn).toBe(true); expect(s.s.colonists.includes(c)).toBe(false); expect(has(s, 'y_baby')).toBe(true); expect(s.s.family.album.at(-1)!.k).toBe('moon');
    const g = c.grow; run(s, 20); expect(c.grow).toBeCloseTo(g + 20, 0); expect(sendTo(s, 'sel1', c.id)).toBeNull(); expect(M.men.find((m) => m.id === c.id)!.site).toBeNull(); expect(whyNoKit(s)).toBeNull(); moonHome(s, [a.id, b.id]); expect(M.crew.length).toBe(0); run(s, 16); expect(s.s.colonists.includes(c)).toBe(true); expect(c.grow).toBeLessThan(GROW);
  });
  it('praça faz festa na lua cheia, farol descansa a vila e a cidade cheia ajuda a pesquisa', () => {
    const s = lunar(); send(s, 'lander', s.s.colonists.slice(0, 2).map((c) => c.id)); run(s, MOON.trip + 2); const M = s.s.moon; (['lplaza', 'lbeacon', 'llab', 'lhome', 'lhome', 'lgarden'] as const).forEach((k, i) => { M.city.slots[i] = { k, p: 1 }; }); expect(cityMult(s, 'rest')).toBeCloseTo(1.1); expect(cityMult(s, CITY.full.k)).toBeCloseTo(CITY.full.v); M.city.lit = 0; s.s.time = 480 * MOON.days * 2; calm(s); run(s, 2); expect(s.s.colonists.every((c) => (c.joy ?? 0) > s.s.time)).toBe(true);
  });
});
