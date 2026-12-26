import { expect, it } from 'vitest';
import { angle, offsetBearing } from '../src/core/math';
import { BUILDINGS } from '../src/data/buildings';
import { GIANT, PARTS, PART_IDS } from '../src/data/giant';
import { R } from '../src/sim/planet/planet';
import { askGiant, fetchPart, fitPart, fitted, knowPart, wake, whyNoWake } from '../src/sim/systems/giant';
import { ignite } from '../src/sim/systems/rescue';
import { clear, fresh, put, reload, rich, run, spot } from './kit';

const up = () => { const s = fresh('eden'); rich(s); const G = s.s.giant; G.known = true; for (const id of PART_IDS) G.parts[id]!.st = 4; G.ph = 'parts'; expect(wake(s)).toBe(true); run(s, GIANT.wake + 7); expect(G.ph).toBe('awake'); return s; };
it('corpo e partes têm lugar em todos os planetas', () => { for (const c of ['eden', 'nexus', 'helios', 'boreas'] as const) { const s = fresh(c); expect(s.s.giant.d, c).toBeTruthy(); expect(Object.keys(s.s.giant.parts).length, c).toBe(PARTS.length); } });
it('uma parte é desenterrada, trazida, paga e instalada pelas pessoas', () => {
  const s = fresh('eden'); rich(s); const G = s.s.giant, p = G.parts.legs!; p.d = offsetBearing(G.d!, 1, 16 / R); expect(fetchPart(s, 'legs')).toBe(false); knowPart(s, 'legs'); expect(p.st).toBe(1); expect(fetchPart(s, 'legs')).toBe(true);
  for (const c of s.s.colonists) s.order(c, { kind: 'unearth', poi: 'legs' }); run(s, 200); expect(p.st).toBe(3); expect(angle(p.d, G.d!) * R).toBeLessThan(8);
  const plates = s.s.stock.plates; expect(fitPart(s, 'legs')).toBe(true); expect(s.s.stock.plates).toBe(plates - PARTS[0].cost.plates!); for (const c of s.s.colonists) s.order(c, { kind: 'mend', poi: 'legs' }); run(s, 80); expect(p.st).toBe(4); expect(fitted(s)).toBe(1); expect(whyNoWake(s)).toContain('4');
});
it('acordado, entrega o material e ergue a obra sozinho', () => {
  const s = up(), G = s.s.giant; for (const c of s.s.colonists) c.prio = { build: 0, haul: 0, craft: 0, research: 0, farm: 0, gather: 0, repair: 0, health: 0 }; const b = s.place('warehouse' in BUILDINGS ? ('warehouse' as never) : 'depot', spot(s, 'depot', 20), 0)!; expect(b.state).toBe('site'); run(s, 130); expect(b.state).toBe('active'); expect(G.did.built).toBe(1); expect(G.did.moved).toBeGreaterThan(5);
});
it('recolhe jazidas, semeia e apaga fogo a pedido', () => {
  const s = up(), G = s.s.giant; G.auto = false; const i = s.s.nodes.findIndex((n) => n.type === 'rock' && n.amount > 20), n = s.s.nodes[i]; s.s.stock.stone = 0; const had = n.amount; expect(askGiant(s, { k: 'clear', node: i })).toBe(true); run(s, 120); expect(n.amount).toBeLessThan(had); expect(s.s.stock.stone).toBeGreaterThan(0);
  const w = put(s, 'workshop', 14); ignite(s, w, 'raio'); expect(askGiant(s, { k: 'help', b: w.id })).toBe(true); run(s, 60); expect(w.fire).toBeUndefined();
  const again = reload(s); expect(again.s.giant.ph).toBe('awake'); expect(again.s.giant.did).toEqual(G.did);
});
it('pilotado, anda para onde o jogador aponta e não entra em casas', () => {
  const s = up(), G = s.s.giant, a = { ...G.pos }; s.pilot = { id: 'giant', v: { ...G.fwd }, run: false }; run(s, 5); expect(angle(a, G.pos) * R).toBeGreaterThan(8); s.pilot = null; const b = put(s, 'depot', 16); G.pos = offsetBearing(b.dir, 1, 14 / R); G.auto = false; let near = 99;
  s.pilot = { id: 'giant', v: null, run: false }; for (let i = 0; i < 80; i++) { const to = { x: b.dir.x - G.pos.x, y: b.dir.y - G.pos.y, z: b.dir.z - G.pos.z }, l = Math.hypot(to.x, to.y, to.z); s.pilot.v = { x: to.x / l, y: to.y / l, z: to.z / l }; s.step(); near = Math.min(near, angle(G.pos, b.dir) * R); } expect(near).toBeGreaterThan(BUILDINGS.depot.radius);
});
