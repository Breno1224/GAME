import { describe, expect, it } from 'vitest';
import { angle, offsetBearing, type V3 } from '../src/core/math';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import { CABLE } from '../src/data/cable';
import { DEFAULT_FLAG, FLAG_TPL, flagOk } from '../src/data/flag';
import { STORIES } from '../src/data/radio';
import { RELICS } from '../src/data/relics';
import { R } from '../src/sim/planet/planet';
import type { Sim } from '../src/sim/sim';
import { airLeft, flight, flying, inRange, whyNoFlight } from '../src/sim/systems/balloon';
import { addCable, cabAt, cableH, cutCable, planCable, shapeOf } from '../src/sim/systems/cable';
import { hasRelic, setDone } from '../src/sim/systems/museum';
import { hear, isNight, newPart, signal, stations, story, whyNoRadio } from '../src/sim/systems/radio';
import { finishTech } from '../src/sim/systems/research';
import { clear, fresh, people, put, reload, rich, run, spot } from './kit';

const well = (s: Sim) => { for (const c of s.s.colonists) { c.needs = { food: 100, water: 100, energy: 100, rest: 100, temp: 100 }; c.health = 100; } };
const flat = (s: Sim, r0: number, r1: number): V3 => { for (let r = r0; r < r1; r += 3) for (let k = 0; k < 20; k++) { const d = offsetBearing(s.planet.base, k * 0.314, r / R); if (!s.whyNot('cableStation', d)) return d; } throw new Error('sem lugar'); };

describe('balão', () => {
  const sky = () => { const s = fresh(); finishTech(s, 'balloon'); rich(s); s.explored.fill(0); for (const c of s.planet.grid.within(s.planet.base, 40 / R)) s.explored[c] = 1; const p = put(s, 'balloonPad', 12); s.finish(p); const b = s.s.balloons[0]; b.fuel = 100; return { s, b, p }; };
  it('chama alguém, sobe, revela o mapa e volta com a pessoa inteira', () => {
    const { s, b } = sky(), dark = () => s.explored.reduce((n, v) => n + (v ? 0 : 1), 0), was = dark(); expect(whyNoFlight(s, b)).toBeNull(); expect(flight(s, b, 'tour', null)).toBeNull(); let up = false, high = 0;
    for (let i = 0; i < 700; i++) { run(s, 1); if (flying(b)) { up = true; high = Math.max(high, b.alt); const c = s.s.colonists.find((x) => x.id === b.crew[0])!; expect(c.aboard).toBe(b.id); expect(c.down).toBe(0); } else if (up) break; }
    expect(up).toBe(true); expect(high).toBeGreaterThan(15); expect(b.phase).toBe('dock'); expect(b.crew).toEqual([]); expect(s.s.colonists.every((c) => c.aboard === undefined && c.up === undefined)).toBe(true); expect(was - dark()).toBeGreaterThan(400);
  });
  it('não aceita um destino de onde a lenha não traz de volta', () => { const { s, b } = sky(); b.fuel = 30; const far = offsetBearing(s.planet.base, 1, 2.4); expect(inRange(s, b, far)).toBe(false); expect(flight(s, b, 'look', far)).toMatch(/lenha/); expect(airLeft(b)).toBeGreaterThan(60); });
  it('pousa onde não há caminho, trabalha e traz a carga', () => {
    const { s, b } = sky(); const n = s.planet.nodes.map((q, i) => ({ q, i })).filter(({ q }) => angle(q.dir, s.planet.base) * R > 60 && angle(q.dir, s.planet.base) * R < 200); for (const { i } of n) { const m = s.s.nodes[i]; if (m.max > 0) m.amount = m.max; }
    let done = false; for (const { q } of n) { const at = offsetBearing(q.dir, 1, 5 / R); if (!s.planet.pois.some((p) => angle(p.dir, at) * R < 40) && flight(s, b, 'land', at) === null) { done = true; break; } } expect(done).toBe(true); const sum = () => Object.values(s.s.stats.gathered).reduce((x, y) => x + (y ?? 0), 0), was = sum(); let worked = false;
    for (let i = 0; i < 900; i++) { run(s, 1); if (b.phase === 'work') worked = true; if (worked && b.phase === 'dock') break; } expect(worked).toBe(true); expect(b.phase).toBe('dock'); expect(sum()).toBeGreaterThan(was + 3);
  });
  it('salva e carrega em pleno voo', () => { const { s, b } = sky(); flight(s, b, 'tour', null); for (let i = 0; i < 200 && b.phase !== 'fly'; i++) run(s, 1); const q = reload(s), bb = q.s.balloons[0]; expect(bb.phase).toBe('fly'); for (let i = 0; i < 600 && bb.phase !== 'dock'; i++) run(q, 1); expect(bb.phase).toBe('dock'); });
  it('demolir o campo no meio do voo traz todos para casa', () => { const { s, b, p } = sky(); flight(s, b, 'tour', null); for (let i = 0; i < 200 && b.phase !== 'fly'; i++) run(s, 1); s.demolish(p); expect(s.s.balloons).toEqual([]); const c = s.s.colonists.find((x) => x.aboard !== undefined); expect(c).toBeUndefined(); run(s, 5); });
});

describe('teleférico', () => {
  const two = () => { const s = fresh(); finishTech(s, 'cableway'); rich(s); s.s.colonists = s.s.colonists.slice(0, 1); const a = s.place('cableStation', flat(s, 11, 20), 0, true)!, b = s.place('cableStation', flat(s, 78, 110), 0, true)!; let pp: V3 | null = null; for (let q = 6; q < 15 && !pp; q++) for (let k = 0; k < 20 && !pp; k++) { const d = offsetBearing(a.dir, k * 0.314, q / R); if (!s.whyNot('powerPlant', d)) pp = d; } s.place('powerPlant', pp!, 0, true)!.in.wood = 12; return { s, a, b }; };
  it('o cabo passa por cima do relevo e da água em qualquer rumo', () => {
    for (const id of CAMPAIGN_IDS) { const s = fresh(id), P = s.planet; for (let k = 0; k < 6; k++) { const a = s.planet.base, b = offsetBearing(a, k * 1.047, 110 / R), l = { id: 900 + k, a: 0, b: 0, len: 110, p: 0, dir: 1 as const, wait: 0, hold: [{}, {}] as [object, object] }; void l; const sh = shapeOf(Object.assign(Object.create(Object.getPrototypeOf(s)), s, { b: (i: number) => ({ dir: i ? b : a }) }) as Sim, { ...l, a: 0, b: 1 }); for (let t = 0.12; t < 0.9; t += 0.02) { const d = offsetBearing(a, k * 1.047, (110 * t) / R); expect(cableH(sh, t) - P.heightAt(d), `${id} ${k} ${t}`).toBeGreaterThan(2.7); } } }
  });
  it('liga duas estações, cobra o cabo e as cabines vão e voltam', () => {
    const { s, a, b } = two(), p = planCable(s, a, b); expect(p.why).toBeNull(); const was = s.s.stock.plates, l = addCable(s, a, b)!; expect(s.s.stock.plates).toBe(was - p.cost.plates!); expect(planCable(s, a, b).why).toMatch(/ligadas/); let lo = 1, hi = 0; for (let i = 0; i < 90; i++) { run(s, 1); lo = Math.min(lo, cabAt(l, 1)); hi = Math.max(hi, cabAt(l, 1)); } expect(lo).toBe(0); expect(hi).toBe(1); expect(p.len).toBeLessThan(CABLE.max);
  });
  it('leva gente mais depressa e deixa a pessoa no chão do outro lado', () => {
    const { s, a, b } = two(); addCable(s, a, b); run(s, 3); const c = s.s.colonists[0]; c.pos = s.beside(a); well(s); s.order(c, { kind: 'move', dir: offsetBearing(b.dir, 2, 7 / R) }); run(s, 1); let rode = false, top = 0; for (let i = 0; i < 160 && c.task?.kind === 'move'; i++) { run(s, 1); if (c.via?.ph === 2) { rode = true; top = Math.max(top, c.up ?? 0); } } expect(rode).toBe(true); expect(top).toBeGreaterThan(1.5); expect(c.up).toBeUndefined(); expect(angle(c.pos, b.dir) * R).toBeLessThan(12);
  });
  it('a estação distante recebe carga, e a cabine entrega na vila', () => {
    const { s, a, b } = two(), l = addCable(s, a, b)!; run(s, 1); expect(s.isStore(b)).toBe(true); expect(s.isStore(a)).toBe(false); s.s.stock.iron = 0; s.s.colonists = []; s.storeAt(b, 'iron', 20); expect(s.s.stock.iron).toBe(0); run(s, 130); expect(s.s.stock.iron).toBeGreaterThanOrEqual(20); cutCable(s, l); run(s, 3); expect(s.isStore(b)).toBe(false);
  });
  it('salva com gente na cabine', () => { const { s, a, b } = two(); addCable(s, a, b); run(s, 3); const c = s.s.colonists[0]; c.pos = s.beside(a); well(s); s.order(c, { kind: 'move', dir: offsetBearing(b.dir, 2, 7 / R) }); for (let i = 0; i < 60 && c.via?.ph !== 2; i++) run(s, 1); const q = reload(s); run(q, 60); expect(q.s.colonists[0].via).toBeUndefined(); expect(q.s.colonists[0].up).toBeUndefined(); });
});

describe('rádio', () => {
  const tune = () => { const s = fresh(); rich(s); put(s, 'powerPlant', 12).in.wood = 40; put(s, 'antenna', 12); run(s, 2); return s; };
  const night = (s: Sim, on = true) => { while (isNight(s) !== on) s.s.time += 5; run(s, 1); };
  it('de dia só chia; à noite cada estação aparece na sua frequência', () => {
    const s = tune(); night(s, false); expect(whyNoRadio(s)).toMatch(/anoitecer/); night(s); expect(whyNoRadio(s)).toBeNull(); const st = stations(s); expect(st).toHaveLength(4); for (const x of st) { expect(signal(s, x, x.freq)).toBeGreaterThan(0.9); expect(signal(s, x, x.freq + 2)).toBeLessThan(0.05); }
  });
  it('conta um capítulo por noite, até o fim', () => {
    const s = tune(), n = story(s).parts.length; for (let i = 0; i < n; i++) { night(s); expect(newPart(s)).toBe(true); expect(hear(s, 'story').title).toContain(story(s).parts[i].title); expect(newPart(s)).toBe(false); hear(s, 'story'); expect(s.s.radio.part).toBe(i + 1); night(s, false); } expect(hasRelic(s, 'l_radio')).toBe(true); expect(s.s.logs.filter((l) => l.poi.startsWith('radio'))).toHaveLength(n);
  });
  it('os números mostram um pedaço novo do mapa, uma vez por noite', () => { const s = tune(); s.explored.fill(0); night(s); const c = () => s.explored.reduce((a, b) => a + b, 0); hear(s, 'map'); const one = c(); expect(one).toBeGreaterThan(20); hear(s, 'map'); expect(c()).toBe(one); expect(hear(s, 'tip').text.length).toBeGreaterThan(2); hear(s, 'song'); expect(s.mult('rest')).toBeGreaterThan(1.1); });
  it('os quatro planetas têm sete capítulos diferentes', () => { const all = CAMPAIGN_IDS.flatMap((c) => STORIES[c].parts.map((p) => p.title)); expect(new Set(all).size).toBe(28); });
});

describe('bandeira e salvamentos', () => {
  it('os modelos prontos são válidos e diferentes', () => { expect(FLAG_TPL.every((t) => flagOk(t.px))).toBe(true); expect(new Set(FLAG_TPL.map((t) => t.px)).size).toBe(FLAG_TPL.length); expect(flagOk(DEFAULT_FLAG)).toBe(true); expect(flagOk('zz')).toBe(false); });
  it('uma partida antiga abre com tudo o que é novo desligado, e coleções completas continuam completas', () => {
    const s = fresh(); clear(s); for (const r of RELICS) if (r.set === 'ruins' && (!r.only || r.only === 'eden')) s.s.relics.push({ id: r.id, t: 1 }); expect(setDone(s, 'ruins')).toBe(true); const { s: st } = s; for (const k of ['auto', 'balloons', 'lines', 'falls', 'legends', 'bless', 'radio', 'flag'] as const) delete (st as Partial<typeof st>)[k]; delete (st.stock as Partial<typeof st.stock>).honey; (st as { legends: unknown[] }).legends = [];
    const q = reload(s); expect(q.s.auto.on).toBe(false); expect(q.s.stock.honey).toBe(0); expect(q.s.radio.part).toBe(0); expect(setDone(q, 'ruins')).toBe(true); run(q, 5); void spot; void people;
  });
});
