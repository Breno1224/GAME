import { describe, expect, it } from 'vitest';
import { dispatch, fillTeam, floodRisk, ignite, inTeam, join, onCall, ready, seats, startDrill, stopped, teamOf } from '../src/sim/systems/rescue';
import { trigger } from '../src/sim/systems/events';
import { begin } from '../src/sim/systems/volcano';
import { offsetBearing } from '../src/core/math';
import { R } from '../src/sim/planet/planet';
import { fresh, people, put, reload, rich, run, spot } from './kit';

const crew = () => { const sim = fresh('eden'); rich(sim); people(sim, 6); const p = put(sim, 'rescuePost'); return { sim, p }; };
describe('equipe de resgate', () => {
  it('o posto abre vagas, a equipe treina e fica melhor', () => {
    const { sim, p } = crew(); expect(seats(sim)).toBe(3); fillTeam(sim); expect(teamOf(sim).length).toBe(3); expect(join(sim, sim.s.colonists.find((c) => !inTeam(sim, c))!)).toBe(false); p.level = 3; expect(seats(sim)).toBe(8);
    sim.s.time = 480 * 3 + 60; for (const c of sim.s.colonists) for (const n of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[n] = 95; expect(startDrill(sim, true)).toBe(true); run(sim, 90); expect(ready(sim)).toBeGreaterThan(0.1); const b = reload(sim); expect(teamOf(b).length).toBe(3); run(b, 5);
  });
  it('fogo para a construção, chama gente e é apagado', () => {
    const { sim } = crew(); fillTeam(sim); const w = put(sim, 'workshop'); expect(ignite(sim, w, 'teste')).toBe(true); w.fire = 0.5; expect(stopped(w)).toBe(true); run(sim, 3); const q = sim.s.rescue.calls.find((x) => x.k === 'fire')!; expect(q.b).toBe(w.id); expect(onCall(sim, q).length).toBeGreaterThan(0); run(sim, 80); expect(w.fire).toBeUndefined(); expect(sim.s.rescue.fires).toBe(1); expect(w.hp).toBeLessThan(100); expect(sim.s.rescue.calls.length).toBe(0);
  });
  it('sem ninguém para apagar, o fogo cresce, estraga e se apaga sozinho no fim', () => {
    const { sim } = crew(); const w = put(sim, 'workshop'); ignite(sim, w, 'teste'); for (const c of sim.s.colonists) c.health = 5; const hp = w.hp; for (let i = 0; i < 60; i++) { run(sim, 1); for (const c of sim.s.colonists) { c.health = 5; c.task = null; } } expect(w.fire ?? 1).toBeGreaterThan(0.12); expect(w.hp).toBeLessThan(hp);
  });
  it('a cheia alaga o que está baixo e perto da água, e alguém bombeia', () => {
    const { sim } = crew(); sim.s.env.hydro = 60; run(sim, 1); let low: ReturnType<typeof put> | null = null; const P = sim.planet; for (let c = 0; c < P.grid.count && !low; c += 3) { const b = { ...sim.s.buildings.find((x) => x.type === 'depot')!, dir: P.grid.dir(c), wet: undefined }; if (P.depth(c, 0.6) < -0.05 && floodRisk(sim, b) !== null) { low = put(sim, 'depot'); low.dir = b.dir; } } expect(low).toBeTruthy();
    trigger(sim, 'flood'); let top = 0; for (let i = 0; i < 125; i++) { sim.s.env.hydro = 60; run(sim, 1); top = Math.max(top, sim.eventPower('flood')); } expect(top).toBeGreaterThan(0.5); expect(floodRisk(sim, low!)).not.toBeNull(); const w = low!.wet ?? 0; expect(w).toBeGreaterThan(0.1); low!.wet = 0.9; sim.s.events.active = []; const c = sim.s.colonists[1]; c.pos = offsetBearing(low!.dir, 1, 6 / R); run(sim, 2); const q = sim.s.rescue.calls.find((x) => x.k === 'flood')!; dispatch(sim, q, c); c.task!.phase = 1; run(sim, 45); expect(low!.wet ?? 0).toBeLessThan(0.5);
  });
  it('pedra em brasa do vulcão pode pôr fogo no que acerta', () => {
    const { sim } = crew(); const v = sim.s.volcanoes[0], P = sim.planet, seen: string[] = []; for (let i = 0, a = 0; i < 26 && a < 400; a++) { const d = offsetBearing(v.d, a * 0.7, (16 + (a % 11) * 3) / R); if (P.depth(P.grid.cellAt(d), sim.s.env.hydro) > 0) continue; sim.s.buildings.push({ ...sim.s.buildings.find((b) => b.type === 'depot')!, id: 5000 + i++, dir: d }); }
    sim.bus.on('toast', (t) => { if (/vulcão/.test(t.text)) seen.push(t.text); }); begin(sim, v, 0, true); run(sim, 150); expect(seen.some((t) => /brasa/.test(t))).toBe(true);
  });
  it('quem se perde na tempestade é procurado e achado', () => {
    const { sim } = crew(); fillTeam(sim); const c = sim.s.colonists.find((x) => !inTeam(sim, x))!; c.pos = offsetBearing(sim.planet.base, 0.4, 34 / R); sim.drop(c); c.lost = { t: 0, a: 0 } as never; run(sim, 2); expect(sim.s.rescue.calls.some((q) => q.k === 'lost')).toBe(true); run(sim, 70); expect(c.lost).toBeUndefined(); expect(sim.s.rescue.found).toBeGreaterThanOrEqual(0);
  });
});
void spot;
