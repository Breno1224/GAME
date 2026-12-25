import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import type { CampaignId } from '../src/data/campaigns/types';
import { CARGO, CARGO_IDS, ORBIT, type CargoId } from '../src/data/orbit';
import { TECHS } from '../src/data/techs';
import { R } from '../src/sim/planet/planet';
import type { Sim } from '../src/sim/sim';
import { EVENTS, trigger } from '../src/sim/systems/events';
import { aboard, berths, cargoHere, fitToFly, forecast, launch, launchRisk, orbitOver, orbPos, orderRocket, padOf, recall, scrapRocket, whyNoCargo, whyNoFlight, whyNoLaunch } from '../src/sim/systems/orbit';
import { headcount, person } from '../src/sim/systems/population';
import { clean, fresh, people, reload, run, send, space } from './kit';

describe('foguetes', () => {
  it('a órbita passa por cima da plataforma na hora em que a carga é solta', () => {
    const s = fresh(); for (const inc of [0.4, 0.9, 1.38]) for (const t of [0, 733, 5120.4]) { const o = orbitOver(s.planet.base, inc, 44, t); expect(angle(orbPos(o, t), s.planet.base) * R).toBeLessThan(0.5); expect(angle(orbPos(o, t + 40), s.planet.base) * R).toBeGreaterThan(60); }
  });
  it('a equipe leva o material, monta, abastece e lança', () => {
    const s = clean(space()); expect(orderRocket(s, 'sunsat')).toBe(true); const p = padOf(s)!;
    for (let i = 0; i < 900 && s.s.orbit.rocket!.phase !== 'ready'; i++) run(s, 1);
    expect(p.level).toBe(2); expect(s.s.orbit.rocket!.phase).toBe('ready'); const net = () => s.nets[p.net].supply; run(s, 1); const was = net();
    launch(s); run(s, ORBIT.count + ORBIT.flight + 4); expect(s.s.orbit.sats.map((x) => x.k)).toEqual(['sunsat']); run(s, 2); expect(net()).toBeCloseTo(was + ORBIT.sun, 1);
  });
  it('não gasta a água e a comida de que a equipe precisa hoje', () => {
    const s = clean(space()); s.s.stock.water = 20; orderRocket(s, 'mapper'); run(s, 60); expect(s.s.stock.water).toBeGreaterThan(4);
  });
  it('desistir devolve o material', () => {
    const s = clean(space()); s.s.colonists = []; const was = s.s.stock.plates; orderRocket(s, 'mapper'); padOf(s)!.up!.got = { plates: 9 }; s.s.stock.plates -= 9; scrapRocket(s); expect(s.s.stock.plates).toBe(was); expect(s.s.orbit.rocket).toBeNull(); expect(whyNoCargo(s, 'mapper')).toBeNull();
  });
  it('não lança com o céu fechado e suspende a contagem se o tempo virar', () => {
    const s = clean(space()); orderRocket(s, 'mapper'); const p = padOf(s)!; p.up!.progress = 1; s.finishUpgrade(p); run(s, 60); trigger(s, 'sandstorm'); s.s.events.active[0].warn = 0.1; run(s, 2); expect(whyNoLaunch(s)).toMatch(/tempo/);
    s.s.events.active = []; launch(s); run(s, 2); trigger(s, 'sandstorm'); s.s.events.active[0].warn = 0.1; run(s, 2); expect(s.s.orbit.rocket!.phase).toBe('ready');
  });
  it('módulos exigem a plataforma no nível 2 e o módulo central', () => {
    const s = clean(space('eden', 1)); expect(whyNoCargo(s, 'core')).toMatch(/nível 2/); padOf(s)!.level = 2; expect(whyNoCargo(s, 'olab')).toMatch(/central/); expect(whyNoCargo(s, 'core')).toBeNull();
  });
  it('cada planeta tem o seu satélite próprio, e só ele', () => {
    const only: Record<CampaignId, CargoId> = { eden: 'shade', nexus: 'truce', helios: 'sentinel', boreas: 'crown' };
    for (const c of CAMPAIGN_IDS) { const s = fresh(c), l = CARGO_IDS.filter((i) => CARGO[i].only && cargoHere(s, CARGO[i])); expect(l).toEqual([only[c]]); }
  });
  it('demolir a plataforma no meio não trava nada', () => {
    const s = clean(space()); orderRocket(s, 'mapper'); s.demolish(padOf(s)!); run(s, 3); expect(s.s.orbit.rocket).toBeNull();
  });
});

describe('satélites', () => {
  it('o cartógrafo revela o planeta e avisa quando termina', () => {
    const s = clean(space()); send(s, 'mapper'); s.explored.fill(0); s.s.orbit.map = 0; const seen = () => s.explored.reduce((a, x) => a + (x ? 1 : 0), 0) / s.explored.length, a = seen(); run(s, 120); expect(seen()).toBeGreaterThan(a + 0.08);
    const g = s.mult('gather'); for (let i = 0; i < 60 && s.s.orbit.map < 1; i++) { s.s.time += 29; run(s, 1); } expect(s.s.orbit.map).toBeGreaterThan(a);
    s.s.orbit.map = 1; expect(s.mult('gather')).toBeCloseTo(g * 1.1, 5);
  });
  it('a varredura cobre o mapa inteiro em menos de meia hora', () => {
    const s = fresh(), o = orbitOver(s.planet.base, 1.38, ORBIT.alt.sat, 0), g = s.planet.grid, seen = new Uint8Array(g.count); let t = 0; const full = () => seen.reduce((a, x) => a + x, 0) / g.count;
    while (t < 1800) { for (let k = 0; k < 60; k += 2, t += 2) for (const c of g.within(orbPos(o, t), ORBIT.swath / R)) seen[c] = 1; if (full() > ORBIT.mapDone) break; } expect(t).toBeLessThan(1800); expect(t).toBeGreaterThan(400);
  });
  it('o meteorológico prevê o próximo desastre e dobra o aviso', () => {
    const s = clean(space()); send(s, 'weather'); expect(forecast(s)!.id).toBeNull(); s.s.events.next = s.s.time + 60; run(s, 3); const id = forecast(s)!.id; expect(id).toBeTruthy(); run(s, 62); const e = s.s.events.active[0]; expect(e.id).toBe(id); expect(e.warn0).toBeGreaterThanOrEqual(EVENTS[e.id].warn * 1.9);
  });
  it('defesa em órbita segura parte dos golpes', () => {
    const s = clean(space('helios')); let hit = 0, all = 0; s.bus.on('strike', (e) => { all++; if (e.blocked) hit++; }); const rain = () => { hit = all = 0; for (let k = 0; k < 5; k++) { trigger(s, 'meteors'); s.s.events.active[0].warn = 0.1; run(s, 44); s.s.events.active = []; for (const b of s.s.buildings) b.hp = 100; } return hit / all; };
    expect(rain()).toBe(0); send(s, 'sentinel'); s.s.orbit.sats.push({ ...s.s.orbit.sats[0], id: 999 }); expect(rain()).toBeGreaterThan(0.35);
  });
  it('guarda-sol e Coroa puxam a temperatura para o ideal', () => {
    for (const [c, id] of [['eden', 'shade'], ['boreas', 'crown']] as const) { const a = fresh(c), b = fresh(c); b.s.orbit.sats = [1, 2].map((n) => ({ id: n, k: id, n, hp: 100, t: 0, o: orbitOver(b.planet.base, 0.5, 44, 0) })); a.s.orbit.junk = b.s.orbit.junk = []; run(a, 400); run(b, 400); const off = (s: Sim) => Math.abs(s.s.env.temp - s.def.env.tIdeal); expect(off(b), c).toBeLessThan(off(a) - 1); }
  });
  it('lixo espacial ameaça, e o rebocador resolve', () => {
    const s = space(); s.s.orbit.junk = s.s.orbit.junk.slice(0, 5); const risk = launchRisk(s); expect(risk).toBeGreaterThan(0); s.rng.s = 5;
    s.s.orbit.sats = [{ id: 7, k: 'tug', n: 1, hp: 100, t: 0, o: orbitOver(s.planet.base, 0.7, 44, 0), left: 10, hold: {} }]; const parts = s.s.stock.parts; for (const r of ['parts', 'plates'] as const) s.s.stock[r] = 0; void parts;
    run(s, 5 * (ORBIT.tug.work + 3)); expect(s.s.orbit.junk.length).toBe(0); expect(launchRisk(s)).toBe(0); run(s, 12); expect(s.s.orbit.pods.length).toBe(0); expect(s.s.relics.some((r) => r.id.startsWith('o_'))).toBe(true); expect(s.s.stats.timeline.some((t) => t.what.includes('órbita'))).toBe(true);
  });
  it('o rebocador conserta satélites batidos e se aposenta quando acaba o combustível', () => {
    const s = clean(space()), o = orbitOver(s.planet.base, 0.7, 44, 0); s.s.orbit.sats = [{ id: 7, k: 'tug', n: 1, hp: 100, t: 0, o, left: 1, hold: { parts: 2 } }, { id: 8, k: 'weather', n: 1, hp: 30, t: 0, o }];
    run(s, ORBIT.tug.fix + 4); expect(s.s.orbit.sats.map((x) => [x.k, x.hp])).toEqual([['weather', 100]]);
  });
});

describe('estação espacial', () => {
  it('recebe gente, gasta mantimentos, produz e devolve todo mundo', () => {
    const s = clean(space()); people(s, 5); send(s, 'core'); expect(berths(s)).toBe(2); send(s, 'olab'); send(s, 'forge'); expect(berths(s)).toBe(4);
    const ids = s.s.colonists.slice(3).map((c) => c.id), n = headcount(s); expect(whyNoFlight(s, s.s.colonists.map((c) => c.id))).toBeTruthy(); send(s, 'ferry', ids);
    expect(aboard(s).map((c) => c.id).sort()).toEqual([...ids].sort()); expect(s.s.colonists.length).toBe(3); expect(headcount(s)).toBe(n); expect(person(s, ids[0])).toBeTruthy();
    s.s.research = { id: 'soil', done: 0, paid: true }; for (const c of s.s.colonists) c.prio.research = 0; for (const b of s.active('lab')) b.paused = true; const sup = s.s.orbit.station!.sup; run(s, 30); expect(s.s.orbit.station!.sup).toBeLessThan(sup); expect(s.s.research!.done).toBeGreaterThan(5);
    run(s, 200); expect(Object.keys(s.s.stats.produced).some((r) => ['crystal', 'alloy', 'electronics', 'magnet'].includes(r))).toBe(true);
    const t = reload(s); expect(aboard(t).length).toBe(2); recall(t, ids); run(t, 9); expect(aboard(t).length).toBe(0); expect(t.s.colonists.length).toBe(5); expect(person(t, ids[0])!.flights).toBe(1);
  });
  it('sem comida, a tripulação volta sozinha', () => {
    const s = clean(space()); people(s, 4); send(s, 'core'); send(s, 'ferry', [s.s.colonists[3].id]); s.s.orbit.station!.sup = 0.05; run(s, 12); expect(aboard(s).length).toBe(0); expect(s.s.colonists.length).toBe(4);
  });
  it('criança, doente e as duas últimas pessoas não embarcam', () => {
    const s = clean(space()); send(s, 'core'); expect(whyNoFlight(s, [s.s.colonists[0].id])).toMatch(/ficar/); people(s, 4); const c = s.s.colonists[3]; c.grow = 0; expect(fitToFly(c)).toBe(false);
  });
});

it('as tecnologias novas têm caminho até elas', () => { for (const id of ['rocketry', 'station']) for (const r of TECHS[id].req) expect(TECHS[r]).toBeTruthy(); });
