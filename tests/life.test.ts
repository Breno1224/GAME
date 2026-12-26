import { describe, expect, it } from 'vitest';
import { LIFE, START_AGE, aged } from '../src/data/life';
import { GROW } from '../src/data/people';
import { angle } from '../src/core/math';
import { R } from '../src/sim/planet/planet';
import { ageOf } from '../src/sim/systems/family';
import { collapse, gone, kin, mortal, relation, spanOf, storyTask } from '../src/sim/systems/life';
import { isElder, stage } from '../src/sim/systems/population';
import { NODE, kinMap } from '../src/ui/kinmap';
import { fresh, people, rich, run, reload, spot, put } from './kit';

describe('vida, avós e despedidas', () => {
  it('a idade avança no ritmo escolhido e as pessoas ficam idosas', () => {
    const sim = fresh('eden'); rich(sim); const c = sim.s.colonists[0]; expect(Math.floor(c.years ?? START_AGE[c.id])).toBe(27); c.years = LIFE.elder - 0.05; run(sim, 40); expect(isElder(c)).toBe(true); expect(stage(c)).toBe('elder'); expect(sim.canDo(c, 'build')).toBe(true); expect(sim.canDo(c, 'fly')).toBe(false); expect(aged(c.look, 68)).not.toBe(c.look); expect(aged(c.look, 30)).toBe(c.look);
  });
  it('com a vila pequena, ninguém parte; com quatro pessoas adultas, a vida segue o curso', () => {
    const sim = fresh('eden'); rich(sim); people(sim, 4); const c = sim.s.colonists[3]; c.years = spanOf(sim, c) + 1; const extra = sim.s.colonists.pop()!; sim.s.colonists[2].years = 200; expect(mortal(sim, sim.s.colonists[2])).toBe(false); sim.s.colonists[2].years = 30; sim.s.colonists.push(extra); expect(mortal(sim, c)).toBe(true);
    sim.s.colonists[0].partner = c.id; c.partner = sim.s.colonists[0].id; const n = sim.s.colonists.length, name = c.name; run(sim, 520); expect(sim.s.colonists.length).toBe(n - 1); const g = gone(sim, c.id)!; expect(g.name).toBe(name); expect(g.why).toBe('age'); expect(sim.s.colonists[0].partner).toBeUndefined(); expect(kin(sim, c.id)).toBe(g); expect(sim.whyNot('home', g.dir)).toBeTruthy(); expect(sim.s.family.album.some((p) => p.k === 'bye' && p.who[0] === c.id)).toBe(true);
    run(sim, 480); expect(g.bye).toBeGreaterThan(0); const b = reload(sim); expect(b.s.life.gone[0].name).toBe(name); run(b, 5);
  });
  it('no modo em que ninguém parte, ninguém parte', () => {
    const sim = fresh('eden'); rich(sim); people(sim, 5); sim.s.life.mode = 0; for (const c of sim.s.colonists) c.years = 130; run(sim, 500); expect(sim.s.life.gone.length).toBe(0);
  });
  it('um ferimento grave sem socorro leva a pessoa; com socorro a tempo, ela se recupera', () => {
    const sim = fresh('eden'); rich(sim); people(sim, 5); const [a] = sim.s.colonists; a.health = 0; expect(collapse(sim, a)).toBe(true); run(sim, 2); expect(sim.s.rescue.calls[0].who).toBe(a.id); run(sim, 60); expect(a.crit).toBeUndefined(); expect(sim.s.colonists).toContain(a); expect(a.health).toBeGreaterThan(20); expect(sim.s.rescue.saved).toBe(1);
    const z = sim.s.colonists[1]; z.health = 0; collapse(sim, z); z.crit!.t = z.crit!.dur - 0.2; run(sim, 2); expect(gone(sim, z.id)?.why).toBeTruthy();
  });
  it('avós reúnem as crianças ao entardecer e elas aprendem', () => {
    const sim = fresh('eden'); rich(sim); people(sim, 5); const [e, , k1, k2] = sim.s.colonists; e.years = 66; for (const k of [k1, k2]) { k.grow = GROW * 0.4; k.pos = { ...e.pos }; k.parents = [sim.s.colonists[1].id, sim.s.colonists[4].id]; } for (const c of sim.s.colonists) for (const n of Object.keys(c.needs) as (keyof typeof c.needs)[]) c.needs[n] = 95;
    let t = null; for (let i = 0; i < 480 && !t; i++) { run(sim, 1); if (sim.dayPhase > 0.58 && sim.dayPhase < 0.78 && !e.task) { sim.drop(k1); sim.drop(k2); t = storyTask(sim, e); if (t) e.task = t; } if (e.task?.kind === 'story') t = e.task; } expect(t).toBeTruthy(); run(sim, 75); expect(sim.s.life.told).toBeGreaterThan(0); expect((k1.wise ?? 0) + (k2.wise ?? 0)).toBeGreaterThan(0);
  });
  it('parentesco atravessa gerações, também para quem já partiu', () => {
    const sim = fresh('eden'); people(sim, 6); const [a, b, c, d, e, f] = sim.s.colonists; c.parents = [a.id, b.id]; d.parents = [a.id, b.id]; e.parents = [c.id, f.id]; expect(relation(sim, c, a)).toBe('mãe ou pai'); expect(relation(sim, c, d)).toBe('irmão ou irmã'); expect(relation(sim, e, a)).toBe('avó ou avô'); expect(relation(sim, a, e)).toBe('neto ou neta'); expect(ageOf(c)).toBeGreaterThan(17);
  });
  it('o desenho da árvore não sobrepõe ninguém e põe filhos abaixo dos pais', () => {
    const l: { id: string; parents?: [string, string]; partner?: string }[] = []; for (let i = 0; i < 14; i++) l.push({ id: 'a' + i, partner: i < 12 ? 'a' + (i ^ 1) : undefined }); for (let i = 0; i < 20; i++) { const p = (i % 6) * 2; l.push({ id: 'b' + i, parents: ['a' + p, 'a' + (p + 1)], partner: i < 16 ? 'b' + (i ^ 1) : undefined }); } for (let i = 0; i < 22; i++) { const p = (i % 8) * 2; l.push({ id: 'c' + i, parents: ['b' + p, 'b' + (p + 1)] }); }
    const m = kinMap(l); expect(m.nodes.length).toBe(56); expect(m.gens).toBe(3); const at = new Map(m.nodes.map((n) => [n.id, n])); for (const p of l) for (const q of p.parents ?? []) expect(at.get(p.id)!.y).toBeGreaterThan(at.get(q)!.y); for (const a of m.nodes) for (const b of m.nodes) if (a !== b && a.y === b.y) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(NODE.w); expect(m.links.length).toBe(14); expect(Math.min(...m.nodes.map((n) => n.x))).toBe(0);
  });
});
void angle; void R; void spot; void put;
