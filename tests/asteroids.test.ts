import { describe, expect, it } from 'vitest';
import { offsetBearing } from '../src/core/math';
import { ASTER as K, PERKS, ROCK, ROCK_KINDS } from '../src/data/asteroids';
import { RES_IDS } from '../src/data/resources';
import { R } from '../src/sim/planet/planet';
import type { Sim } from '../src/sim/sim';
import { catchRisk, digTime, forge, melt, release, sendClaw, threatIn, whyNoCatch } from '../src/sim/systems/asteroids';
import { costOf, padOf, whyNoCargo } from '../src/sim/systems/orbit';
import { finishTech } from '../src/sim/systems/research';
import { SHIELD } from '../src/data/shield';
import { shieldOver } from '../src/sim/systems/shield';
import { clean, fresh, put, reload, run, send, space } from './kit';

const mine = () => { const s = clean(space()); finishTech(s, 'asteroids'); run(s, 2); return s; };
const A = (s: Sim) => s.s.asters;
/** Sem azar: a rocha não gira e o risco some da conta. */
const grab = (s: Sim, kind?: string) => { const p = kind ? A(s).pass.find((x) => x.kind === kind)! : A(s).pass[0]; expect(sendClaw(s, p.id, true)).toBe(true); A(s).claw!.risk = 0; run(s, A(s).claw!.dur + K.grab + p.far + 4); return p; };

describe('asteroides', () => {
  it('só aparecem depois da pesquisa, e a primeira rocha é fácil', () => {
    const s = clean(space()); run(s, 5); expect(A(s).pass).toHaveLength(0); expect(whyNoCargo(s, 'claw')).toBeTruthy(); finishTech(s, 'asteroids'); run(s, 2); expect(A(s).pass.map((p) => p.kind)).toEqual(['ferrous', 'ice']); expect(A(s).pass[0].size).toBe(1); expect(whyNoCargo(s, 'claw')).toBeNull(); expect(whyNoCatch(s, A(s).pass[0])).toMatch(/Garra/);
  });
  it('a Garra busca, estaciona, minera e manda cápsulas até a rocha acabar', () => {
    const s = mine(); send(s, 'claw'); expect(A(s).claw!.fuel).toBe(K.fuel); const p = grab(s), r = A(s).held[0]; expect(r.name).toBe(p.name); expect(A(s).claw!.fuel).toBe(K.fuel - 1); expect(A(s).claw!.ph).toBe('home');
    const was = s.s.stats.gathered?.iron ?? 0, left = r.left; run(s, 60); expect(r.left).toBeLessThan(left); expect((s.s.stats.gathered?.iron ?? 0)).toBeGreaterThanOrEqual(was); r.left = 3; run(s, 60); expect(A(s).held).toHaveLength(0); expect(s.s.orbit.pods.length + (s.s.seen.length ? 1 : 0)).toBeGreaterThan(0); expect(A(s).bag).toEqual({});
  });
  it('tudo o que uma cápsula traz é recurso de verdade, e irídio existe em todas as rochas', () => { for (const k of ROCK_KINDS) { for (const [r] of ROCK[k].mix) expect(RES_IDS).toContain(r); expect(ROCK[k].mix.some(([r]) => r === 'iridium'), k).toBe(true); } });
  it('brocas e tripulação aceleram; ir com calma arrisca menos', () => {
    const s = mine(); send(s, 'claw'); const p = A(s).pass[0]; expect(catchRisk(s, p, true)).toBeLessThan(catchRisk(s, p, false)); grab(s); const r = A(s).held[0], t = digTime(s, r); A(s).rigs = 1; expect(digTime(s, r)).toBeLessThan(t / 2); A(s).rigs = 2; expect(digTime(s, r)).toBeLessThan(t / 3); expect(whyNoCargo(s, 'rig')).toMatch(/Limite/);
  });
  it('quando a rocha escapa, a viagem foi à toa', () => {
    const s = mine(); send(s, 'claw'); const p = A(s).pass[0]; sendClaw(s, p.id, false); A(s).claw!.risk = 1; run(s, A(s).claw!.dur + K.grab + p.far + 4); expect(A(s).held).toHaveLength(0); expect(A(s).claw!.ph).toBe('home'); expect(A(s).pass.some((x) => x.id === p.id)).toBe(false);
  });
  it('gelo derretido no céu vira água no planeta; soltar libera a vaga', () => {
    const s = mine(); send(s, 'claw'); grab(s, 'ice'); const r = A(s).held[0]; expect(r.kind).toBe('ice'); melt(s, r.id, true); A(s).rigs = 2; const h = s.s.env.hydro, left = r.left, bag = JSON.stringify(A(s).bag); run(s, 40); expect(r.left).toBeLessThan(left); expect(s.s.env.hydro).toBeGreaterThan(h); expect(JSON.stringify(A(s).bag)).toBe(bag); release(s, r.id); expect(A(s).held).toHaveLength(0);
  });
  it('sem combustível, só com tripulação ou outra Garra', () => {
    const s = mine(); send(s, 'claw'); expect(whyNoCargo(s, 'claw')).toBe('Já está em órbita'); A(s).claw!.fuel = 0; expect(whyNoCatch(s, A(s).pass[0])).toMatch(/combustível/); expect(whyNoCargo(s, 'claw')).toBeNull(); s.s.orbit.station = { name: 'X', mods: ['core'], crew: [s.s.colonists.pop()!], sup: 100, hold: {}, o: A(s).claw!.o, t: 0 } as never; run(s, K.refuel + 3); expect(A(s).claw!.fuel).toBe(1);
  });
  it('as peças de irídio fazem o que prometem', () => {
    const s = mine(); put(s, 'shieldTower', 9); const T = s.s.buildings.find((b) => b.type === 'shieldTower')!; run(s, 2); s.s.stock.iridium = 200; const cost = costOf(s, 'claw').alloy!, gather = s.mult('gather'), speed = s.mult('speed'); const edge = offsetBearing(T.dir, 1, (shieldOver(s, T.dir)!.towers[0].r * 1.1) / R); expect(shieldOver(s, edge)).toBeFalsy();
    for (const p of PERKS) { if (p.id === 'joints') { expect(forge(s, p.id)).toBe(false); s.s.giant.ph = 'awake'; } expect(forge(s, p.id), p.id).toBe(true); expect(forge(s, p.id)).toBe(false); }
    expect(costOf(s, 'claw').alloy!).toBeLessThan(cost); expect(s.mult('gather')).toBeCloseTo(gather * 1.15); expect(s.mult('speed')).toBeCloseTo(speed * 1.08); expect(shieldOver(s, edge)).toBeTruthy(); expect(SHIELD.leak).toBeGreaterThan(0);
  });
});

describe('rota de colisão', () => {
  const alarm = (s: Sim) => { A(s).hunt = 0; run(s, 2); return A(s).threat!; };
  it('só ameaça quem já tem a Garra, avisa com tempo e pode ser desviado sem risco', () => {
    const s = mine(); A(s).hunt = 0; run(s, 5); expect(A(s).threat).toBeNull(); send(s, 'claw'); const t = alarm(s); expect(threatIn(s)).toBeGreaterThan(200); const hp = s.s.buildings.map((b) => b.hp); expect(sendClaw(s, t.id, true, true)).toBe(true); run(s, 260); expect(A(s).threat).toBeNull(); expect(s.s.buildings.map((b) => b.hp >= hp[s.s.buildings.indexOf(b)] - 2).every(Boolean)).toBe(true); expect(A(s).held).toHaveLength(0);
  });
  it('pode ser capturado e virar minério', () => { const s = mine(); send(s, 'claw'); const t = alarm(s); sendClaw(s, t.id, true); A(s).claw!.risk = 0; run(s, 200); expect(A(s).threat).toBeNull(); expect(A(s).held[0]?.id).toBe(t.id); });
  it('sem cúpula, estraga o que está perto e espalha minério; com cúpula, as torres seguram', () => {
    const s = mine(); send(s, 'claw'); let t = alarm(s); const hut = padOf(s)!; t.d = { ...hut.dir }; t.at = s.s.time + 5; const iron = s.s.stock.iron + s.s.stock.coal + s.s.stock.iridium; run(s, 8); expect(A(s).threat).toBeNull(); expect(hut.hp).toBeLessThan(60); expect(s.s.stock.iron + s.s.stock.coal + s.s.stock.iridium).toBeGreaterThan(iron);
    const b = mine(); send(b, 'claw'); const w = put(b, 'shieldTower', 9); run(b, 2); t = alarm(b); t.d = { ...w.dir }; t.at = b.s.time + 5; const near = padOf(b)!.hp; run(b, 8); expect(w.hp).toBeLessThan(90); expect(padOf(b)!.hp).toBeGreaterThan(near - 3);
  });
  it('salva e carrega no meio de uma viagem; partidas antigas começam sem nada', () => {
    const s = mine(); send(s, 'claw'); sendClaw(s, A(s).pass[0].id, true); run(s, 10); const b = reload(s); expect(A(b).claw!.ph).toBe('out'); A(b).claw!.risk = 0; run(b, 230); expect(A(b).held).toHaveLength(1);
    const o = fresh(); delete (o.s as { asters?: unknown }).asters; const l = reload(o); expect(l.s.asters.pass).toEqual([]); run(l, 3); expect(l.s.asters.claw).toBeNull();
  });
});
