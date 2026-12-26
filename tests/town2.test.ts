import { describe, expect, it } from 'vitest';
import { ARTS, FURN, HUES } from '../src/data/homes';
import { TALL, TOWERS, floorCost } from '../src/data/floors';
import { CENTRAL } from '../src/data/central';
import { LIKES } from '../src/data/traits';
import type { BId } from '../src/data/buildings';
import { buildingModel } from '../src/render/models/buildings';
import { FURN_KIT, artKit } from '../src/render/models/homely';
import { Kit } from '../src/render/models/kit';
import { addFloor, floorSpeed, floorsOf, heightOf, whyNoFloor } from '../src/sim/systems/floors';
import { charmFor, decorOf, decorate, dwellers, homeRest, letThem, nowIn, reactions, settleIn, updateHomes, wishFor, withPick } from '../src/sim/systems/homes';
import { camList, camView, camRank, centralOn, helpFor, sendHelp, setCam } from '../src/sim/systems/central';
import { trigger } from '../src/sim/systems/events';
import { beds, bedsOf } from '../src/sim/systems/population';
import { finishTech } from '../src/sim/systems/research';
import { fresh, people, put, reload, rich, run } from './kit';

const site = (type: BId) => { const s = fresh('eden'); rich(s); return { s, b: put(s, type) }; };
describe('prédios altos', () => {
  it('sobe andar por andar, com tecnologia, material e obra de verdade', () => {
    const { s, b } = site('home'); expect(whyNoFloor(s, b)).toMatch(/Prédios altos/); finishTech(s, 'highrise'); const was = bedsOf(b), all = beds(s), h = heightOf(b); expect(addFloor(s, b)).toBe(true); expect(b.up?.floor).toBe(true); expect(addFloor(s, b)).toBe(false); expect(floorsOf(b)).toBe(0);
    for (let i = 0; i < 42 && !floorsOf(b); i++) run(s, 10); expect(floorsOf(b)).toBe(1); expect(b.up).toBeUndefined(); expect(bedsOf(b)).toBe(was + TOWERS.home!.beds!); expect(beds(s)).toBe(all + 5); expect(heightOf(b)).toBeGreaterThan(h + 1);
  });
  it('o último andar pede ligas, e a altura tem limite', () => {
    const { s, b } = site('depot'); finishTech(s, 'highrise'); const cap = s.capOf('wood'); for (let i = 0; i < 2; i++) { expect(whyNoFloor(s, b)).toBeNull(); b.up = { got: {}, cost: floorCost(i), progress: 1, floor: true }; s.finishUpgrade(b); } expect(s.capOf('wood')).toBeGreaterThan(cap); expect(whyNoFloor(s, b)).toMatch(/Ligas/); finishTech(s, 'alloys'); expect(whyNoFloor(s, b)).toBeNull(); b.floors = TALL.max; expect(whyNoFloor(s, b)).toBe('Altura máxima');
  });
  it('oficina rende mais, gasta mais, e salva a altura', () => {
    const { s, b } = site('workshop'); const v = s.speedOf(b); b.floors = 2; expect(s.speedOf(b)).toBeCloseTo(v * floorSpeed(b)); const r = reload(s); expect(r.b(b.id)!.floors).toBe(2);
    const wood = s.s.stock.planks; s.demolish(b); expect(s.s.stock.planks).toBeGreaterThan(wood);
  });
  it('cada andar tem desenho próprio e mais alto', () => { for (const t of Object.keys(TOWERS) as BId[]) { const y = [0, 1, 2, 3].map((n) => { const g = buildingModel(t, n).body.geo(); g.computeBoundingBox(); return g.boundingBox!.max.y; }); for (let i = 1; i < 4; i++) expect(y[i], `${t} ${i}`).toBeGreaterThan(y[i - 1] + 1.5); } });
});
describe('casas por dentro', () => {
  it('todo gosto tem móvel e quadro, e tudo tem desenho', () => {
    for (const l of LIKES) { expect(FURN.some((f) => f.likes.includes(l.id)), l.id).toBe(true); expect(ARTS.some((a) => a.likes.includes(l.id)), l.id).toBe(true); }
    for (const f of FURN) { const k = new Kit(); FURN_KIT[f.id](k); const g = k.geo(); expect(g.attributes.position.count).toBeGreaterThan(50); for (const v of g.attributes.position.array as Float32Array) expect(Number.isFinite(v)).toBe(true); g.computeBoundingBox(); expect(g.boundingBox!.min.z, f.id).toBeGreaterThan(-0.66); } for (const a of ARTS) { const k = new Kit(); artKit(k, a.id, 0, 0, 0, 1, 0.8, 0); expect(k.geo().attributes.position.count).toBeGreaterThan(30); }
  });
  it('cada pessoa ganha uma casa, sem passar do número de camas', () => { const { s, b } = site('home'); people(s, 9); settleIn(s); const n = new Map<number, number>(); for (const c of s.s.colonists) if (c.home !== undefined) n.set(c.home, (n.get(c.home) ?? 0) + 1); expect(n.size).toBeGreaterThan(0); for (const [id, k] of n) expect(k).toBeLessThanOrEqual(bedsOf(s.b(id)!)); expect(dwellers(s, b).length).toBeGreaterThan(0); });
  it('decorar custa uma vez, muda o gosto e faz descansar melhor', () => {
    const { s, b } = site('home'); settleIn(s); const c = dwellers(s, b)[0], f = FURN.find((x) => x.likes.includes(c.soul!.like))!, was = charmFor(c, b); const glass = { ...s.s.stock }; expect(decorate(s, b, 'b', f.id)).not.toBeNull(); expect(charmFor(c, b)).toBeGreaterThan(was); for (const [r, n] of Object.entries(f.cost)) expect(s.s.stock[r as 'wood']).toBe(glass[r as 'wood'] - n!);
    const paid = { ...s.s.stock }; decorate(s, b, 'b', null); decorate(s, b, 'b', f.id); expect(s.s.stock).toEqual(paid); expect(reactions(s, b, 'b', f.id).find((r) => r.c === c)!.v).toBe(1); decorate(s, b, 'wall', HUES[3].id); expect(homeRest(c, b)).not.toBe(1); expect(decorOf(reload(s).b(b.id)!).b).toBe(f.id);
  });
  it('o mesmo móvel não aparece duas vezes', () => { const { b } = site('home'); const d = withPick(withPick(decorOf(b), 'a', 'tank'), 'b', 'tank'); expect([d.a, d.b].filter((x) => x === 'tank').length).toBe(1); const e = withPick(withPick(decorOf(b), 'art1', 'wave'), 'art2', 'wave'); expect(e.art.filter((x) => x === 'wave').length).toBe(1); });
  it('alguém pede, e atender alegra', () => { const { s, b } = site('home'); s.s.time = 480 * 5; for (let i = 0; i < 40 && !s.s.homes.list.length; i++) { s.s.time += 200; updateHomes(s, 4); } const w = s.s.homes.list[0]; expect(w).toBeTruthy(); const c = s.s.colonists.find((x) => x.id === w.who)!, h = s.b(w.b)!; c.joy = 0; decorate(s, h, w.s, w.id); expect(s.s.homes.list).not.toContain(w); expect(s.s.homes.n).toBe(1); expect(c.joy!).toBeGreaterThan(s.s.time); expect(b).toBeTruthy(); });
  it('os moradores também sabem escolher', () => { const { s, b } = site('home'); settleIn(s); const c = dwellers(s, b)[0], was = charmFor(c, b); expect(letThem(s, b)).toBeGreaterThan(1); expect(charmFor(c, b)).toBeGreaterThan(was); expect(wishFor(s, c)?.id).not.toBe(nowIn(decorOf(b), 'a')); });
});
describe('central de comando', () => {
  const room = () => { const { s, b } = site('command'); b.pw = 1; return { s, b }; };
  it('avisa antes e afina o trabalho só com energia', () => { const { s, b } = room(); expect(centralOn(s)).toBe(true); const m = s.mult('gather'); trigger(s, 'sandstorm'); const w = s.s.events.active[0].warn0!; s.s.events.active = []; b.pw = 0; expect(s.mult('gather')).toBeCloseTo(m / CENTRAL.gather); trigger(s, 'sandstorm'); expect(s.s.events.active[0].warn0).toBeLessThan(w); });
  it('toda câmera da lista mostra algo, e a escolha fica salva', () => { const { s } = room(); const l = camList(s); expect(l.length).toBeGreaterThan(5); for (const { v } of l) { const x = camView(s, v.key)!; expect(x, v.key).toBeTruthy(); expect(Math.hypot(x.d.x, x.d.y, x.d.z)).toBeCloseTo(1, 3); } expect(setCam(s, 2, 'planet')).toBe(true); expect(setCam(s, 9, 'planet')).toBe(false); expect(setCam(s, 1, 'c:ninguem')).toBe(false); expect(reload(s).s.central.cams[2]).toBe('planet'); });
  it('a automática corre para o fogo, e a ajuda vai mesmo', () => { const { s } = room(); const d = put(s, 'depot'); d.fire = 0.6; expect(camRank(s)[0].key).toBe('b:' + d.id); const v = camView(s, 'b:' + d.id)!; expect(helpFor(s, v)!.t.kind).toBe('douse'); const l = sendHelp(s, v); expect(l.length).toBeGreaterThan(0); for (const c of l) expect([c.task?.kind, c.queue[0]?.kind]).toContain('douse'); expect(sendHelp(s, v).length).toBe(0); expect(s.s.central.helped).toBe(l.length); });
  it('manda gente para uma obra', () => { const { s } = room(); const site = s.place('field', s.planet.base, 0, true)!; site.state = 'site'; site.progress = 0.2; const v = camView(s, 'b:' + site.id)!; expect(helpFor(s, v)!.t.kind).toBe('build'); });
});
