import { describe, expect, it } from 'vitest';
import { FIGHT, FIGHTS, LEAD, LEADS, MAYOR, VOWS } from '../src/data/mayor';
import { back, elect, decree, felt, leadMult, mayorOf, mood, poll, runners, startRace, vowPart, whyNoDecree, whyNoRace } from '../src/sim/systems/mayor';
import { madAt, settle, startFight } from '../src/sim/systems/peace';
import { bondOf } from '../src/sim/systems/social';
import { clean, fresh, people, put, reload, rich, run } from './kit';

const vila = (n = 8) => { const s = clean(fresh()); rich(s); people(s, n); run(s, 6); s.s.council.next = 999; return s; };
const calm = (s: ReturnType<typeof vila>) => { for (const c of s.s.colonists) { for (const k of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[k] = 100; c.health = 100; } };

describe('prefeitura', () => {
  it('sem prefeitura não há eleição; com ela, a campanha começa sozinha e termina com alguém no cargo', () => {
    const s = vila(); expect(whyNoRace(s)).toMatch(/Prefeitura/); expect(startRace(s)).toBe(false); put(s, 'cityhall'); run(s, 3); const q = s.s.mayor.race!; expect(q.list.length).toBe(MAYOR.slate); expect(new Set(q.list.map((r) => r.k)).size).toBe(MAYOR.slate); expect(new Set(q.list.map((r) => r.vow)).size).toBe(MAYOR.slate);
    for (let i = 0; i < 20; i++) { calm(s); run(s, 10); } expect(s.s.mayor.race).toBeNull(); const c = mayorOf(s)!; expect(c).toBeTruthy(); expect(s.s.mayor.on!.app).toBeGreaterThan(30); expect(s.s.seen).toContain('mayor');
  });
  it('o apoio do jogador pesa, mas não vence sozinho uma vila inteira', () => {
    const s = vila(12); put(s, 'cityhall'); startRace(s); const a = poll(s); back(s, 2); const b = poll(s); expect(b.votes[2]).toBe(a.votes[2] + b.push); expect(b.push).toBeLessThan(12 / 3); expect(a.votes.reduce((x, y) => x + y, 0)).toBe(12);
  });
  it('cada estilo tem bônus e desvantagem de verdade, mais fortes ou mais leves conforme a aprovação', () => {
    for (const l of LEADS) { expect(Object.keys(l.up).length + (l.friend ? 1 : 0) + (l.care ? 1 : 0)).toBeGreaterThan(1); expect(Object.keys(l.down).length).toBeGreaterThan(1); expect(LEADS.filter((x) => x.pro.some((p) => l.pro.includes(p))).length).toBeGreaterThan(1); }
    expect(felt(1.25, 100, true)).toBeGreaterThan(felt(1.25, 10, true)); expect(felt(0.9, 100, false)).toBeGreaterThan(felt(0.9, 10, false));
    const s = vila(); put(s, 'cityhall'); startRace(s); s.s.mayor.race!.list[0].k = 'study'; const base = s.mult('research'); elect(s, 0); s.s.mayor.on!.app = 60; expect(leadMult(s, 'research')).toBeGreaterThan(1.15); expect(leadMult(s, 'gather')).toBeLessThan(1); expect(s.mult('research')).toBeGreaterThan(base * 1.15);
  });
  it('decreto tem efeito, prazo e espera', () => {
    const s = vila(); put(s, 'cityhall'); startRace(s); s.s.mayor.race!.list[0].k = 'build'; elect(s, 0); expect(whyNoDecree(s)).toMatch(/cedo/); s.s.time += 200; const m = leadMult(s, 'build'); expect(decree(s)).toBe(true); expect(leadMult(s, 'build') / m).toBeCloseTo(1.6, 1); expect(decree(s)).toBe(false); s.s.time += 300; expect(leadMult(s, 'build')).toBeLessThan(1.4);
    for (const l of LEADS) { s.s.mayor.on!.k = l.id; s.s.mayor.on!.decree = 0; s.s.buildings[0].hp = 40; const p = s.s.plants.length, w = s.s.stock.wood; expect(decree(s), l.id).toBe(true); if (l.decree.fix) expect(s.s.buildings[0].hp).toBe(75); if (l.decree.plant) expect(s.s.plants.length).toBeGreaterThan(p + 5); if (l.decree.find) expect(s.s.stock.wood).toBeGreaterThan(w); }
  });
  it('promessa cumprida sobe a aprovação; quem fica sem apoio enfrenta outra eleição', () => {
    const s = vila(); put(s, 'cityhall'); startRace(s); elect(s, 0); const o = s.s.mayor.on!; o.vow = { k: 'works', from: Object.values(s.s.stats.built).reduce((a, n) => a + (n ?? 0), 0), done: false }; expect(vowPart(s, o.vow)).toBe(0); const a = o.app; s.s.stats.built.depot = (s.s.stats.built.depot ?? 0) + VOWS.works.n; run(s, 2); expect(o.vow.done).toBe(true); expect(o.app).toBeGreaterThan(a + 10); expect(mood(s).why.some(([t]) => /promessa/.test(t))).toBe(true);
    o.app = 5; run(s, 2); expect(s.s.mayor.race).toBeTruthy(); const id = o.id; elect(s, s.s.mayor.race!.list.findIndex((r) => r.id !== id)); expect(s.s.mayor.past.at(-1)!.id).toBe(id); expect(mayorOf(s)!.id).not.toBe(id);
  });
  it('dois mandatos seguidos no máximo; se a pessoa parte, a cadeira fica vazia e há outra eleição', () => {
    const s = vila(); put(s, 'cityhall'); startRace(s); elect(s, 0); s.s.mayor.on!.row = MAYOR.row; const id = s.s.mayor.on!.id; expect(runners(s).some((c) => c.id === id)).toBe(false); s.s.colonists = s.s.colonists.filter((c) => c.id !== id); run(s, 2); expect(s.s.mayor.on).toBeNull(); expect(s.s.mayor.past.at(-1)!.sad).toBe(true); run(s, 250); expect(s.s.mayor.race || s.s.mayor.on).toBeTruthy();
  });
  it('todo dia há um costume, com gente em volta de quem lidera', () => {
    const s = vila(); put(s, 'cityhall'); startRace(s); elect(s, 0); s.s.family.on = null; s.s.mayor.on!.k = 'merry'; s.s.mayor.habit = s.day - 1; s.s.time = Math.floor(s.s.time / 480) * 480 + LEAD.merry.habit.at * 480 - 38; calm(s); let hit = false; for (let i = 0; i < 40 && !hit; i++) { run(s, 1); hit = (s.s.family.on as { k: string } | null)?.k === 'habit'; } expect(hit).toBe(true); run(s, 24); expect(s.s.colonists.filter((c) => c.anim === 'dance').length).toBeGreaterThan(1); for (let i = 0; i < 8 && s.s.family.on; i++) run(s, 10); expect(s.s.family.on).toBeNull();
  });
  it('sobrevive ao salvamento, e partidas antigas carregam sem nada', () => { const s = vila(); put(s, 'cityhall'); startRace(s); elect(s, 1); startFight(s); const r = reload(s); expect(r.s.mayor.on).toEqual(s.s.mayor.on); expect(r.s.peace.list).toEqual(s.s.peace.list); const old = reload(s); delete (old.s as Partial<typeof old.s>).mayor; delete (old.s as Partial<typeof old.s>).peace; const z = reload(old); expect(z.s.mayor.on).toBeNull(); run(z, 3); expect(z.s.mayor.race).toBeTruthy(); });
});

describe('brigas e pazes', () => {
  it('toda briga tem duas versões e três saídas, com justiça para os três lados', () => { expect(FIGHTS.length).toBeGreaterThanOrEqual(12); for (const v of ['a', 'b', 'mid'] as const) expect(FIGHTS.filter((f) => f.fair === v).length).toBeGreaterThan(2); expect(new Set(FIGHTS.map((f) => f.id)).size).toBe(FIGHTS.length); });
  it('a saída justa aproxima os dois, a injusta afasta', () => {
    const s = vila(), [a, b] = s.s.colonists.slice(3); startFight(s, a, b, 'mug'); const f = s.s.peace.list[0]; expect(madAt(s, a.id)).toBe(f); const v0 = bondOf(s, a.id, b.id), w = s.skill(a, 'build'); expect(settle(s, f, 'a')).toBe('fair'); expect(bondOf(s, a.id, b.id)).toBeGreaterThan(v0 + 10); expect(s.skill(a, 'build')).toBeGreaterThan(w); expect(a.joy! > s.s.time).toBe(true); expect(s.s.peace.solved).toBe(1);
    startFight(s, a, b, 'tool'); const v1 = bondOf(s, a.id, b.id); expect(settle(s, s.s.peace.list[0], 'a')).toBe('unfair'); expect(bondOf(s, a.id, b.id)).toBeLessThan(v1);
  });
  it('acontecem de tempos em tempos e não ficam abertas para sempre', () => {
    const s = vila(10); s.s.time = 480 * 5 + 20; let n = 0; for (let i = 0; i < 300; i++) { calm(s); run(s, 10); n = Math.max(n, s.s.peace.list.length); } expect(s.s.peace.n).toBeGreaterThan(1); expect(s.s.peace.n).toBeLessThan(6); expect(n).toBeLessThanOrEqual(FIGHT.max); expect(s.s.peace.log.length).toBeGreaterThan(0);
  });
});
