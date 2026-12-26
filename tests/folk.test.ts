import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { COUNCIL, MOTIONS, MOTION } from '../src/data/council';
import { DYES, HATS, SUITS } from '../src/data/clothes';
import { FAMILY } from '../src/data/family';
import { DREAMS, LIKES, MENTOR, TRAITS } from '../src/data/traits';
import { GROW } from '../src/data/people';
import { R } from '../src/sim/planet/planet';
import { befriend, bestMentor, bondLevel, bondOf, chatTask, did, dreamPart, friendsOf, learning, makeSoul, setMentor, talesOf, whyNoMentor } from '../src/sim/systems/social';
import { ageOf, bdayOf, giveGift, isBday, pagePhoto, page, planWed, whyNoGift, whyNoWed } from '../src/sim/systems/family';
import { cancelFit, fitCost, orderFit, plainFit, whyNoFit } from '../src/sim/systems/clothes';
import { councilReady, decide, lawMult, openMotion, pace, tally } from '../src/sim/systems/council';
import { pair } from '../src/sim/systems/population';
import type { Sim } from '../src/sim/sim';
import { clean, fresh, has, people, put, reload, rich, run } from './kit';

const vila = (n = 6) => { const s = clean(fresh()); rich(s); people(s, n); run(s, 6); return s; };
const toHour = (s: Sim, day: number, p: number) => { s.s.time = (day - 1 + p) * 480 - 40; };
const calm = (s: Sim) => { for (const c of s.s.colonists) { for (const k of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[k] = 100; c.health = 100; } };

describe('personalidades e amizades', () => {
  it('todo mundo tem dois jeitos, um gosto, uma implicância e um sonho, sempre os mesmos', () => {
    const s = vila(12), t = vila(12); for (const c of s.s.colonists) { const q = c.soul!; expect(new Set(q.traits).size).toBe(2); expect(TRAITS.some((x) => x.id === q.traits[0])).toBe(true); expect(LIKES.some((x) => x.id === q.like)).toBe(true); expect(q.not).not.toBe(q.like); expect(DREAMS.some((x) => x.id === q.dream)).toBe(true); expect(makeSoul(t, c.id).dream).toBe(makeSoul(s, c.id).dream); }
    expect(s.s.colonists.find((c) => c.id === 'alex')!.soul!.dream).toBe('fly');
  });
  it('quem convive vira amigo, a amizade muda de nome e ajuda no trabalho', () => {
    const s = vila(4), [a, b] = s.s.colonists.slice(2); expect(bondLevel(bondOf(s, a.id, b.id))).toBe(0); for (let i = 0; i < 40; i++) befriend(s, a, b, 1); expect(bondLevel(bondOf(s, a.id, b.id))).toBeGreaterThan(0); for (let i = 0; i < 90; i++) befriend(s, a, b, 1); expect(bondLevel(bondOf(s, a.id, b.id))).toBe(3); expect(talesOf(s, a.id).length).toBeGreaterThan(2); expect(friendsOf(s, a, 1)[0].c).toBe(b);
    b.pos = { ...a.pos }; run(s, 2); expect(a.pal!).toBeGreaterThan(1.05); const r = reload(s); expect(bondOf(r, a.id, b.id)).toBe(bondOf(s, a.id, b.id)); expect(r.s.colonists.find((c) => c.id === a.id)!.soul).toEqual(a.soul);
  });
  it('no fim da tarde as pessoas se procuram, conversam e a amizade cresce', () => {
    const s = vila(6); toHour(s, 5, 0.62); calm(s); s.s.stock.food = 0; const sum = () => Object.values(s.s.social.bonds).reduce((x, y) => x + y, 0), was = sum(); let chats = 0; for (let k = 0; k < 90; k++) { run(s, 1); chats = Math.max(chats, s.s.colonists.filter((c) => c.task?.kind === 'chat' && c.task.phase === 1).length); } expect(chats).toBeGreaterThanOrEqual(2); expect(sum()).toBeGreaterThan(was + 2);
    const c = s.s.colonists.find((x) => (x.talk ?? 0) > s.s.time)!; expect(c, 'quem conversou espera um pouco antes de outra conversa').toBeTruthy(); expect(chatTask(s, c)).toBeNull();
  });
  it('um sonho realizado fica no álbum e rende mais para sempre', () => {
    const s = vila(4), c = s.s.colonists[2]; c.soul!.dream = 'forest'; delete c.soul!.done; const was = s.skill(c, 'farm'); did(s, c, 'forest', 5); expect(dreamPart(s, c)).toBeCloseTo(5 / 6); did(s, c, 'forest'); expect(c.soul!.done).toBeGreaterThan(0); expect(s.skill(c, 'farm')).toBeGreaterThan(was); expect(s.s.family.album.at(-1)!.k).toBe('dream');
  });
});

describe('mestres e aprendizes', () => {
  it('só ensina quem sabe, e o aprendiz aprende mais depressa até se formar', () => {
    const s = vila(5), [m, , p] = s.s.colonists; m.xp.farm = 80 * 25; p.xp.farm = 0; p.apt.farm = 1; p.grow = GROW * 0.8; expect(whyNoMentor(s, p, m, 'farm')).toMatch(/adultas/); expect(whyNoMentor(s, m, p, 'build')).toMatch(/nível/); expect(learning(p, 'farm')).toBeLessThan(1.3); expect(setMentor(s, m, p, 'farm')).toBe(true); expect(whyNoMentor(s, m, p, 'farm')).toMatch(/Já/);
    p.pos = { ...m.pos }; run(s, 1); expect(learning(p, 'farm')).toBeGreaterThanOrEqual(MENTOR.near); p.xp.farm = 80 * 25; run(s, 6); expect(p.mentor).toBeUndefined(); expect(p.apt.farm).toBeCloseTo(1 + MENTOR.apt); expect(m.taught).toBe(1); expect(has(s, 'k_apron')).toBe(true); expect(s.s.family.album.some((x) => x.k === 'grad')).toBe(true);
  });
  it('adolescentes procuram mestre sozinhos e têm aula de verdade', () => {
    const s = vila(5), p = s.s.colonists[3]; p.grow = GROW * 0.7; for (const c of s.s.colonists.slice(0, 3)) for (const k of Object.keys(c.xp) as (keyof typeof c.xp)[]) c.xp[k] = 80 * 16; toHour(s, 6, 0.1); run(s, 6); expect(p.mentor).toBeTruthy(); expect(bestMentor(s, p)).toBeNull();
    const k = p.mentor!.k, was = p.xp[k]; let seen = false; for (let i = 0; i < 200 && !seen; i++) { calm(s); run(s, 1); seen = p.task?.kind === 'lesson' && p.task.phase === 1; } expect(seen).toBe(true); run(s, MENTOR.secs + 6); expect(p.xp[k] - was).toBeGreaterThan(MENTOR.xp * 0.9);
  });
});

describe('casamentos e aniversários', () => {
  it('o casamento reúne a vila, tem votos e foto, e entra no álbum', () => {
    const s = vila(8), [, , a, b] = s.s.colonists; expect(whyNoWed(s, a)).toMatch(/família/); expect(pair(s, a, b)).toBe(true); s.s.council.next = 999; toHour(s, 5, 0.1); calm(s); const food = s.s.stock.food; expect(planWed(s, a, 'plaza', true)).toBe(true); expect(s.s.stock.food).toBeLessThan(food); expect(whyNoWed(s, a)).toMatch(/marcado/); run(s, 9); const on = s.s.family.on!; expect(on.k).toBe('wed'); expect(on.who.slice(0, 2)).toEqual([a.id, b.id]);
    run(s, FAMILY.vows - 3); const near = s.s.colonists.filter((c) => c.task?.kind === 'attend' && angle(c.pos, on.at) * R < 16).length; expect(near).toBeGreaterThanOrEqual(6); const r = reload(s); expect(r.s.family.on!.k).toBe('wed'); run(s, FAMILY.wed); expect(s.s.family.on).toBeNull(); expect(a.wed && b.wed).toBe(true); expect(has(s, 'k_ring')).toBe(true); const g = s.s.family.album.find((x) => x.k === 'wed')!; expect(g.who).toEqual([a.id, b.id]);
    pagePhoto(s, g, 'x'); for (let i = 0; i < FAMILY.pics + 5; i++) pagePhoto(s, page(s, 'bday', [a.id], `n${i}`), 'y'); expect(s.s.family.album.filter((x) => x.img).length).toBe(FAMILY.pics); expect(g.img).toBe('x'); expect((a.joy ?? 0)).toBeGreaterThan(s.s.time); expect(whyNoWed(s, a)).toMatch(/Já tiveram/);
  });
  it('sem festa pronta, todo mundo faz aniversário uma vez a cada oito dias, com bolo e presente', () => {
    const s = vila(5), c = s.s.colonists[2]; c.bday = 6; for (const o of s.s.colonists) if (o !== c) o.bday = 1; s.s.family.day = 5; const age = ageOf(c); toHour(s, 6, 0.4); expect(isBday(s, c)).toBe(true); s.s.council.next = 999; toHour(s, 6, FAMILY.from + 0.01); calm(s); run(s, 3); expect(s.s.family.on!.k).toBe('bday'); run(s, FAMILY.bday + 2); expect(ageOf(c)).toBeGreaterThanOrEqual(age); expect(s.s.family.album.at(-1)!.text).toContain(String(ageOf(c))); expect(s.s.family.album.at(-1)!.k).toBe('bday'); expect(has(s, 'k_candle')).toBe(true); expect(bdayOf(c)).toBe(6);
    run(s, 5); expect(s.s.family.on).toBeNull();
  });
  it('presente certo dura mais, e só vale no dia', async () => {
    const { GIFTS } = await import('../src/data/family'); const s = vila(5), c = s.s.colonists[3], g = GIFTS[0]; c.bday = 6; toHour(s, 7, 0.3); expect(whyNoGift(s, c, g.id)).toMatch(/dia/); toHour(s, 6, 0.3); c.soul!.like = g.likes[0]; s.give({ honey: 5, glass: 5, planks: 9, parts: 9 }); expect(giveGift(s, c, g.id)).toBe(true); expect(c.joy! - s.s.time).toBeGreaterThan(FAMILY.gift * 470); expect(whyNoGift(s, c, g.id)).toMatch(/hoje/);
  });
});

describe('ateliê de roupas', () => {
  it('encomenda, costura, prova e o efeito vale', () => {
    const s = vila(5), c = s.s.colonists[2]; const f = { suit: 'wool' as const, c: 2, d: 4, hat: 'beanie' as const, h: 2 }; expect(whyNoFit(s, c, f)).toMatch(/Ateliê/); put(s, 'atelier'); run(s, 1); s.s.stock.fiber = 60; expect(whyNoFit(s, c, plainFit(c))).toMatch(/vestindo/); expect(orderFit(s, c, f)).toBe(true); expect(s.s.stock.fiber).toBe(60 - fitCost(c, f).fiber!);
    toHour(s, 5, 0.1); for (let i = 0; i < 160 && !c.look.fit; i++) { calm(s); run(s, 1); } expect(c.look.fit).toEqual(f); expect(c.look.trim).toBe(DYES[4]); expect(s.s.wear.orders.length).toBe(0); expect(has(s, 'k_needle')).toBe(true); expect(reload(s).s.colonists.find((x) => x.id === c.id)!.look.fit).toEqual(f);
    const o = s.s.colonists[3]; const was = s.s.stock.fiber; orderFit(s, o, { ...f, hat: null }); cancelFit(s, o.id); expect(s.s.stock.fiber).toBe(was);
  });
  it('cada peça tem custo, cor e serventia', () => { for (const x of [...SUITS, ...HATS]) { expect(Object.keys(x.cost).length).toBeGreaterThan(0); expect(x.gain.length).toBeGreaterThan(3); } expect(new Set(DYES).size).toBe(12); });
});

describe('conselho dos moradores', () => {
  it('só existe com cinco pessoas; todos votam e a lei vale por alguns dias', () => {
    const s = vila(4); expect(councilReady(s)).toBe(false); people(s, 7); run(s, 6); expect(councilReady(s)).toBe(true); expect(openMotion(s, 'siesta')).toBe(true); const n = tally(s); expect(n[0] + n[1]).toBe(7); expect(pace(s)).toBeGreaterThan(0.95); const t0 = s.s.council.trust, top = n[0] >= n[1] ? 0 : 1; expect(decide(s, top)).toBe(true); expect(s.s.council.trust).toBeGreaterThan(t0); const k = top ? 'build' : 'rest', v = MOTION.siesta.options[top].law!.fx[k]!; expect(lawMult(s, k)).toBeCloseTo(v); expect(has(s, 'k_gavel')).toBe(true);
    s.s.time += COUNCIL.days[0] * 480 + 5; s.s.council.next = 999; run(s, 2); expect(s.s.council.laws.length).toBe(0); expect(lawMult(s, k)).toBe(1);
  });
  it('contrariar a maioria custa confiança, e promessa cumprida devolve', () => {
    const s = vila(8); openMotion(s, 'askhall'); const n = tally(s), low = n[0] < n[1] ? 0 : 1, t0 = s.s.council.trust; decide(s, low); expect(s.s.council.trust).toBeLessThan(t0); openMotion(s, 'askhall'); decide(s, 0); expect(s.s.council.quest!.id).toBe('askhall'); const t1 = s.s.council.trust; put(s, 'hall'); run(s, 2); expect(s.s.council.quest).toBeNull(); expect(s.s.council.trust).toBeGreaterThan(t1);
  });
  it('sem resposta, o conselho decide sozinho; e os pedidos aparecem de três em três dias', () => {
    const s = vila(8); toHour(s, 5, 0.15); s.s.council.next = 5; calm(s); run(s, 2); expect(s.s.council.open).toBeTruthy(); s.s.council.open!.t = COUNCIL.wait; run(s, 2); expect(s.s.council.open).toBeNull(); expect(s.s.council.next).toBe(5 + COUNCIL.every); expect(s.s.council.log.length).toBe(1);
  });
  it('todo pedido tem duas saídas com efeito escrito', () => { expect(MOTIONS.length).toBeGreaterThanOrEqual(14); for (const m of MOTIONS) { expect(m.options.length).toBe(2); for (const o of m.options) expect(o.text.length).toBeGreaterThan(5); if (m.want) expect(m.options.some((o) => o.quest)).toBe(true); } });
});
