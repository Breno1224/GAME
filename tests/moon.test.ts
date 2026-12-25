import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { MOON, MOON_SITES, MOON_SITE } from '../src/data/moon';
import { CONTACT_IDS, CONTACTS, TRADE, VALUE } from '../src/data/trade';
import { RESOURCES, type ResId } from '../src/data/resources';
import { whyNoCargo } from '../src/sim/systems/orbit';
import { headcount } from '../src/sim/systems/population';
import { finishTech } from '../src/sim/systems/research';
import { siteDir, HOME, airUse, moonDirAt, moonHome, moonPhase, moonShot, sendTo, whyNoSite } from '../src/sim/systems/moon';
import { befriend, buyPrice, contact, deal, dealOf, discover, help, kgMax, knows, sellPrice, stockOf, whyNoDeal, whyNoTalk } from '../src/sim/systems/trade';
import type { Sim } from '../src/sim/sim';
import { clean, fresh, has, people, put, reload, rich, run, send, space } from './kit';

const lunar = () => { const s = clean(space()); finishTech(s, 'lunar'); for (const k of ['alloy', 'polymer', 'magnet', 'battery'] as const) s.s.stock[k] = 300; people(s, 6); return s; };
const land = (s: Sim) => { send(s, 'lander', s.s.colonists.slice(0, 2).map((c) => c.id)); run(s, MOON.trip + 2); return s; };

describe('lua', () => {
  it('dá a volta no céu em oito dias, com fases', () => {
    const s = fresh(); expect(moonPhase(s, 100 + 8 * 480)).toBeCloseTo(moonPhase(s, 100), 5); expect(Math.abs(moonPhase(s, 100 + 4 * 480) - moonPhase(s, 100))).toBeCloseTo(0.5, 5); const a = moonDirAt(s, 0), b = moonDirAt(s, 240); expect(angle(a, b)).toBeGreaterThan(1.5); expect(angle(moonDirAt(s, 100), moonDirAt(s, 100.1))).toBeLessThan(0.01);
  });
  it('duas pessoas vão, mineram, estudam os lugares e voltam de cápsula com a carga', () => {
    const s = lunar(), n = headcount(s); expect(whyNoCargo(s, 'moonhab')).toMatch(/pisar/); send(s, 'lander', s.s.colonists.slice(0, 2).map((c) => c.id)); expect(s.s.moon.ship!.crew.length).toBe(2); expect(s.s.colonists.length).toBe(4); expect(headcount(s)).toBe(n);
    run(s, MOON.trip + 2); expect(s.s.moon.landed).toBe(true); expect(s.s.moon.crew.length).toBe(2); expect(has(s, 'y_moon')).toBe(true); expect(headcount(s)).toBe(n);
    expect(sendTo(s, 'sel1')).toBeNull(); expect(sendTo(s, 'old')).toBeNull(); expect(sendTo(s, 'mark')).toBeNull(); expect(sendTo(s, 'ice')).toMatch(/cheia/); s.s.moon.men.find((m) => m.site === 'mark')!.site = 'sel1'; run(s, 60); expect(s.s.moon.done).toContain('old'); expect(whyNoSite(s, 'old')).toBe('Já visitado'); for (let i = 0; i < 200 && !(s.s.moon.hold.selenite); i++) run(s, 1); expect(s.s.moon.hold.selenite).toBeGreaterThan(3); expect(s.s.moon.left.sel1).toBeLessThan(45);
    const b = reload(s); expect(b.s.moon.men.length).toBe(2); run(b, 5); const was = s.s.stock.selenite, k = s.s.moon.hold.selenite!; expect(moonHome(s, s.s.moon.crew.map((c) => c.id))).toBe(true); run(s, 16); expect(s.s.colonists.length).toBe(6); expect(s.s.stock.selenite - was).toBeGreaterThanOrEqual(k); expect(s.s.moon.crew.length).toBe(0);
  });
  it('o ar acaba, o gelo repõe e a base avisa antes de mandar todo mundo para casa', () => {
    const s = land(lunar()); expect(airUse(s)).toBeCloseTo(MOON.air.use * 2); s.s.moon.air = 40; expect(sendTo(s, 'ice')).toBeNull(); run(s, 70); expect(s.s.moon.air).toBeGreaterThan(55); s.s.moon.air = 13; run(s, 10); expect(s.s.moon.crew.length).toBe(0); run(s, 16); expect(s.s.colonists.length).toBe(6);
  });
  it('perfuratriz e catapulta trabalham sem ninguém lá', () => {
    const s = land(lunar()); moonHome(s, s.s.moon.crew.map((c) => c.id)); run(s, 16); send(s, 'moondrill'); run(s, MOON.trip + 2); expect(s.s.moon.mods).toEqual(['moondrill']); run(s, MOON.drill * 3 + 2); expect(s.s.moon.hold.selenite).toBeGreaterThanOrEqual(3); expect(moonShot(s)).toBe(false);
    send(s, 'moongun'); run(s, MOON.trip + 2); const was = s.s.stock.selenite; expect(moonShot(s)).toBe(true); run(s, 13); expect(s.s.stock.selenite).toBeGreaterThan(was); expect(whyNoCargo(s, 'moongun')).toMatch(/Já está/);
  });
  it('dá para andar entre a base e qualquer lugar sem ficar sem ar no caminho', () => { for (const q of MOON_SITES) expect((angle(HOME, siteDir(MOON_SITE[q.id])) * MOON.R) / MOON.walk).toBeLessThan(20); });
});

const radio = () => { const s = fresh(); rich(s); finishTech(s, 'deepradio'); put(s, 'relay', 14); for (let i = 0; i < 2; i++) put(s, 'powerPlant', 14); s.s.stock.coal = 300; run(s, 2); return s; };
describe('rede dos planetas', () => {
  it('a antena encontra as três colônias, uma por vez', () => {
    const s = radio(); expect(whyNoTalk(s)).toBeNull(); run(s, TRADE.scan + 2); expect(CONTACT_IDS.filter((i) => knows(s, i)).length).toBe(1); s.s.stock.coal = 300; run(s, TRADE.scan * 2 + 4); expect(CONTACT_IDS.filter((i) => knows(s, i)).length).toBe(3); expect(knows(s, 'eden')).toBe(false); expect(s.s.history.some((l) => l.who === 'baltazar')).toBe(true);
  });
  it('comprar e vender movimenta estoque, créditos e preços; a carga chega de cargueiro', () => {
    const s = radio(); discover(s, 'nexus', 'scan'); const c = CONTACTS.nexus, r = c.sells[0], w = c.wants[0]; expect(sellPrice(s, 'nexus', r)).toBeLessThan(buyPrice(s, 'nexus', r)); s.s.trade.cr = 0; expect(whyNoDeal(s, 'nexus', { [r]: 2 }, {})).toMatch(/Créditos/); const n = Math.min(12, Math.floor(kgMax(s, 'nexus') / RESOURCES[w].kg)), had = s.s.stock[w], p = sellPrice(s, 'nexus', w);
    expect(deal(s, 'nexus', {}, { [w]: n })).toBe(true); expect(s.s.stock[w]).toBeLessThanOrEqual(had - n + 1); expect(s.s.trade.cr).toBeGreaterThan(0); expect(sellPrice(s, 'nexus', w)).toBeLessThan(p); s.s.trade.cr = 400; const q = s.s.stock[r], d = dealOf(s, 'nexus', { [r]: 2 }, {}); expect(deal(s, 'nexus', { [r]: 2 }, {})).toBe(true); expect(s.s.trade.cr).toBe(400 - d.pay); expect(whyNoDeal(s, 'nexus', { [r]: 1 }, {})).toMatch(/cargueiros/);
    const b = reload(s); expect(b.s.trade.ships.length).toBe(2); s.s.stock[r] = q; for (let i = 0; i < 110 && s.s.trade.ships.length; i++) { s.s.stock.coal = 300; run(s, 1); } expect(s.s.trade.ships.length).toBe(0); expect(s.s.stock[r]).toBeGreaterThanOrEqual(q + 1);
  });
  it('não dá para lucrar comprando e revendendo no mesmo lugar nem entre colônias sem limite', () => {
    const s = radio(); for (const id of ['nexus', 'helios', 'boreas'] as const) { discover(s, id, 'scan'); contact(s, id).rep = 100; } for (const id of ['nexus', 'helios', 'boreas'] as const) for (const r of Object.keys(VALUE) as ResId[]) { if (!CONTACTS[id].sells.includes(r)) continue; expect(sellPrice(s, id, r), `${id} ${r}`).toBeLessThan(buyPrice(s, id, r)); expect(stockOf(s, id, r)).toBeLessThanOrEqual(260); }
  });
  it('atender pedidos faz amizade; aliança traz presente, peça do museu e um projeto', () => {
    const s = radio(); discover(s, 'boreas', 'scan'); expect(s.unlocked('sauna')).toBe(false); expect(s.exists('pergola')).toBe(false); contact(s, 'boreas').next = 0; run(s, 2); const a = contact(s, 'boreas').ask!; expect(a).toBeTruthy(); s.s.stock[a.res] = 300; const cr = s.s.trade.cr; expect(help(s, 'boreas')).toBe(true); expect(s.s.trade.cr).toBe(cr + a.cr); expect(contact(s, 'boreas').rep).toBe(TRADE.rep.help);
    befriend(s, 'boreas', 60); expect(s.unlocked('sauna')).toBe(true); for (let i = 0; i < 110 && s.s.trade.ships.length; i++) { s.s.stock.coal = 300; run(s, 1); } expect(has(s, 'w_boreas')).toBe(true); expect(kgMax(s, 'boreas')).toBe(TRADE.kg[2]);
  });
  it('sem energia ninguém atende', () => { const s = radio(); for (const b of s.active('powerPlant')) b.paused = true; for (const b of s.s.buildings) if (b.type === 'capsule') b.paused = true; run(s, 90); expect(whyNoTalk(s)).toMatch(/energia/); });
});
