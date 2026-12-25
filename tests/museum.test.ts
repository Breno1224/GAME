import { describe, expect, it } from 'vitest';
import { AGING } from '../src/data/aging';
import { CAMPAIGN_IDS, CAMPAIGNS } from '../src/data/campaigns';
import { RELICS, SETS } from '../src/data/relics';
import { deserialize, serialize } from '../src/sim/save';
import type { Sim } from '../src/sim/sim';
import { hasRoof, stageOf } from '../src/sim/systems/aging';
import { comfort } from '../src/sim/systems/decor';
import { trigger } from '../src/sim/systems/events';
import { choose, continueScene, openScene } from '../src/sim/systems/exploration';
import { addRelic, hasRelic, relicsOf, setDone } from '../src/sim/systems/museum';
import { costOf } from '../src/sim/systems/orbit';
import { clean, fresh, put, rich, run, space } from './kit';

describe('museu', () => {
  it('toda ruína e toda ilha tem uma peça, e nenhuma se repete', () => {
    expect(new Set(RELICS.map((r) => r.id)).size).toBe(RELICS.length);
    for (const c of CAMPAIGN_IDS) { const s = fresh(c), l = relicsOf(s, 'ruins'); expect(l.map((r) => r.poi).sort()).toEqual(CAMPAIGNS[c].pois.map((p) => p.id).sort()); expect(relicsOf(s, 'isles').length).toBe(s.isles.length); for (const x of SETS) expect(relicsOf(s, x.id).length, c + x.id).toBeGreaterThan(2); }
  });
  it('explorar uma ruína guarda a peça', () => {
    const s = fresh(); openScene(s, 'pod', s.s.colonists[0]); while (s.s.scene) { choose(s, 0); continueScene(s); } expect(hasRelic(s, 'r_pod')).toBe(true);
  });
  it('coleção completa só vale com o museu aberto', () => {
    const s = fresh(); rich(s); const g = s.mult('gather'); for (const r of relicsOf(s, 'fire')) addRelic(s, r.id); expect(setDone(s, 'fire')).toBe(true); run(s, 2); expect(s.mult('gather')).toBeCloseTo(g, 5); const c = comfort(s);
    put(s, 'museum'); run(s, 6); expect(s.mult('gather')).toBeCloseTo(g * 1.15, 5); expect(comfort(s)).toBeGreaterThan(c);
    const cheap = clean(space()); const was = costOf(cheap, 'mapper').plates!; for (const r of relicsOf(cheap, 'orbit')) addRelic(cheap, r.id); put(cheap, 'museum'); run(cheap, 2); expect(costOf(cheap, 'mapper').plates!).toBeLessThan(was);
  });
  it('partida antiga recebe as peças do que já foi explorado', () => {
    const s = fresh(); s.s.pois.pod = 'done'; s.s.pois.mine = 'done'; s.s.stats.built.shelter = 1; const d = JSON.parse(JSON.stringify(serialize(s))); for (const k of ['relics', 'orbit']) delete d.state[k]; for (const b of d.state.buildings) delete b.look;
    const t = deserialize(d); expect(t.s.relics.map((r) => r.id).sort()).toEqual(['h_patch', 'r_mine', 'r_pod']); expect(t.s.orbit.junk.length).toBe(t.s.orbit.junk0); expect(t.s.buildings.filter((b) => b.type !== 'capsule').every((b) => b.look !== undefined)).toBe(true);
  });
});

describe('prédios que mudam', () => {
  const lush = (s: Sim) => { s.s.env.veg = 90; s.s.env.air = 95; s.s.env.hydro = 80; };
  it('acompanham a vida em volta, devagar, nos dois sentidos', () => {
    const s = fresh(); rich(s); const h = put(s, 'home'); expect(stageOf(h.look)).toBe(0); lush(s); run(s, 60); expect(stageOf(h.look)).toBeLessThan(2); const keep = () => { lush(s); run(s, 20); }; for (let i = 0; i < 24; i++) keep(); expect(stageOf(h.look)).toBe(2);
    s.s.env.veg = 0; s.s.env.air = 10; s.s.env.hydro = 0; const was = h.look!; run(s, 60); expect(h.look!).toBeLessThan(was); expect(h.look!).toBeGreaterThan(was - 0.2);
  });
  it('casa verde tem horta, gasta menos e deixa a vila mais aconchegante', () => {
    const s = fresh(); rich(s); s.s.colonists = []; const h = put(s, 'home'), c = comfort(s); s.s.stock.food = 0; lush(s); h.look = 1; expect(hasRoof(h)).toBe(true); run(s, AGING.roof + 6); expect(s.s.stock.food).toBeGreaterThanOrEqual(1); expect(comfort(s)).toBeGreaterThan(c);
    const a = put(s, 'depot'), b = put(s, 'depot'); a.look = 1; b.look = 0; a.hp = b.hp = 100; trigger(s, 'sandstorm'); s.s.events.active[0].warn = 0.1; run(s, 40); expect(100 - a.hp).toBeLessThan((100 - b.hp) * 0.8);
  });
});
