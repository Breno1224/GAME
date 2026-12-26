import { describe, expect, it } from 'vitest';
import { angle, offsetBearing } from '../src/core/math';
import { BUILDINGS } from '../src/data/buildings';
import { ROOM_OF, ROOMS, type RoomKind } from '../src/data/rooms';
import { TOPICS } from '../src/data/talk';
import { R } from '../src/sim/planet/planet';
import { bagKg, bagN, carryKg } from '../src/sim/systems/jobs';
import { letGo, meet, pilotOf, stow, stowable, takeOver, talkAbout, topicsFor, whyNoPilot, workOf } from '../src/sim/systems/pilot';
import { bondOf } from '../src/sim/systems/social';
import { clear, fresh, people, put, reload, rich, run } from './kit';

const m = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => angle(a, b) * R;
describe('andar pela vila', () => {
  it('a pessoa anda para onde se manda, sem escolher tarefa sozinha, e volta à rotina no fim', () => {
    const s = fresh(); clear(s); const c = s.s.colonists[0], from = { ...c.pos }; run(s, 3); takeOver(s, c.id); expect(pilotOf(s)).toBe(c); run(s, 5); expect([undefined, 'chat']).toContain(c.task?.kind); expect(m(c.pos, from)).toBeLessThan(25); const at = { ...c.pos };
    s.pilot!.v = { ...c.fwd }; run(s, 3); const w = m(c.pos, at); expect(w).toBeGreaterThan(4); s.pilot!.v = { ...c.fwd }; s.pilot!.run = true; const b = { ...c.pos }; run(s, 3); expect(m(c.pos, b)).toBeGreaterThan(w * 1.25); s.pilot!.v = null; run(s, 1); expect(c.anim).toBe('idle');
    letGo(s); expect(s.pilot).toBeNull(); run(s, 8); expect(c.task !== null || c.idle > 0).toBe(true);
  });
  it('não atravessa casas: escorrega pela parede', () => {
    const s = fresh(); rich(s); const h = put(s, 'depot'), c = s.s.colonists[0], P = BUILDINGS.depot.radius; for (const t of [0.4, 2.1, 4.4]) { c.pos = offsetBearing(h.dir, t, (P + 3) / R); takeOver(s, c.id); for (let i = 0; i < 40; i++) { const d = h.dir, u = c.pos, k = d.x * u.x + d.y * u.y + d.z * u.z, v = { x: d.x - u.x * k, y: d.y - u.y * k, z: d.z - u.z * k }, l = Math.hypot(v.x, v.y, v.z) || 1; s.pilot!.v = { x: v.x / l, y: v.y / l, z: v.z / l }; s.step(); expect(m(c.pos, h.dir)).toBeGreaterThan(P * 0.8); } }
  });
  it('colhe até encher as mãos e guarda no depósito', () => {
    const s = fresh(); const c = s.s.colonists[0], i = s.s.nodes.findIndex((n) => n.type === 'rock' && n.amount > 20 && m(n.dir, s.planet.base) < 60); expect(i).toBeGreaterThanOrEqual(0); c.pos = offsetBearing(s.s.nodes[i].dir, 1, 1.8 / R); takeOver(s, c.id); expect(s.order(c, { kind: 'gather', node: i })).not.toBe(false);
    for (let k = 0; k < 120 && (c.task || k < 2); k++) run(s, 1); expect(c.task).toBeNull(); expect(bagKg(c.inv)).toBeGreaterThan(carryKg(s, c) * 0.5); expect(m(c.pos, s.s.nodes[i].dir)).toBeLessThan(6); // parou ali: quem leva é o jogador
    const d = s.s.buildings.find((b) => s.isStore(b))!; expect(stowable(s, c)).toBe(false); c.pos = offsetBearing(d.dir, 1, (BUILDINGS[d.type].radius + 1) / R); expect(stowable(s, c)).toBe(true); const n = bagN(c.inv), a = Object.values(s.s.stock).reduce((x, y) => x + y, 0); stow(s, c); expect(bagN(c.inv)).toBe(0); expect(Object.values(s.s.stock).reduce((x, y) => x + y, 0)).toBeCloseTo(a + n, 3);
  });
  it('conversar aproxima e não dá para repetir o ganho no mesmo dia', () => {
    const s = fresh(); clear(s); run(s, 2); const [a, b] = s.s.colonists; b.pos = offsetBearing(a.pos, 1, 1.5 / R); takeOver(s, a.id); expect(meet(s, a, b).length).toBeGreaterThan(3); s.pilot!.talk = b.id; expect(b.task?.kind).toBe('meet'); const at = { ...b.pos }; run(s, 6); expect(m(b.pos, at)).toBeLessThan(0.5);
    const v = bondOf(s, a.id, b.id); for (const t of topicsFor(s, a, b)) if (t.id !== 'follow' && t.id !== 'rest') expect(talkAbout(s, a, b, t.id, 'Descansando').say.length, t.id).toBeGreaterThan(3); const w = bondOf(s, a.id, b.id); expect(w).toBeGreaterThan(v); expect(talkAbout(s, a, b, 'like', '').up).toBe(false); expect(bondOf(s, a.id, b.id)).toBe(w); expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
  });
  it('quem é chamado vem junto; ao parar o passeio, cada um volta ao que fazia', () => {
    const s = fresh(); clear(s); people(s, 4); run(s, 2); const [a, b] = s.s.colonists; b.pos = offsetBearing(a.pos, 1, 1.5 / R); takeOver(s, a.id); meet(s, a, b); b.needs = { food: 95, water: 95, energy: 95, rest: 95, temp: 90 }; talkAbout(s, a, b, 'follow', ''); run(s, 0.5); expect(b.task?.kind).toBe('follow');
    s.pilot!.v = { ...a.fwd }; run(s, 5); s.pilot!.v = null; run(s, 6); expect(m(a.pos, b.pos)).toBeLessThan(6); letGo(s); expect(b.task?.kind).not.toBe('follow');
  });
  it('salvar no meio da conversa não prende ninguém', () => { const s = fresh(); clear(s); run(s, 2); const [a, b] = s.s.colonists; b.pos = offsetBearing(a.pos, 1, 1.5 / R); takeOver(s, a.id); meet(s, a, b); const q = reload(s); expect(q.pilot).toBeNull(); run(q, 6); expect(q.s.colonists[1].task?.kind).not.toBe('meet'); });
  it('o prédio diz o trabalho que tem, e quem não pode andar avisa o motivo', () => {
    const s = fresh(); rich(s); const c = s.s.colonists[0], b = put(s, 'workshop'); b.hp = 40; expect(workOf(s, c, b)?.t.kind).toBe('repair'); b.hp = 100; b.fire = { p: 0.5, t: 0 } as never; expect(workOf(s, c, b)?.t.kind).toBe('douse'); expect(whyNoPilot(c)).toBeNull(); c.lost = { t: 0 } as never; expect(whyNoPilot(c)).toMatch(/perdeu/);
  });
  it('toda sala da vila tem como entrar, onde ficar e o que usar', () => {
    for (const [id, k] of Object.entries(ROOM_OF)) { expect(BUILDINGS[id as never], id).toBeTruthy(); expect(ROOMS[k as RoomKind], id).toBeTruthy(); }
    for (const [k, D] of Object.entries(ROOMS).filter(([q]) => !q.startsWith('n_'))) { expect(D.spots.length, k).toBeGreaterThan(0); expect(D.posts.length, k).toBeGreaterThan(0); const free = (x: number, z: number) => Math.abs(x) < D.w / 2 - 0.3 && Math.abs(z) < D.d / 2 - 0.3 && !D.solid.some(([sx, sz, w, d]) => Math.abs(x - sx) < w + 0.27 && Math.abs(z - sz) < d + 0.27);
      // Da porta, por passos livres de 20 cm, chega-se perto de todos os lugares.
      const st = 0.2, key = (i: number, j: number) => `${i},${j}`, x0 = D.w / 2 - 1, z0 = D.d / 2 - 0.75, seen = new Set<string>(), q: [number, number][] = [[0, 0]]; expect(free(x0, z0), `${k}: porta`).toBe(true); while (q.length) { const [i, j] = q.pop()!; if (seen.has(key(i, j)) || !free(x0 + i * st, z0 + j * st)) continue; seen.add(key(i, j)); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
      for (const p of D.spots) expect([...seen].some((v) => { const [i, j] = v.split(',').map(Number); return Math.hypot(x0 + i * st - p.x, z0 + j * st - p.z) < 0.9; }), `${k}: ${p.id}`).toBe(true); }
  });
});
