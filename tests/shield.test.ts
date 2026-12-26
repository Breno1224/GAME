import { describe, expect, it } from 'vitest';
import { offsetBearing } from '../src/core/math';
import { SHIELD } from '../src/data/shield';
import { R } from '../src/sim/planet/planet';
import { fieldArea, fieldAt, fields, leakAt, mergeFields, shielded } from '../src/sim/systems/shield';
import { radAt } from '../src/sim/systems/colonists';
import { trigger } from '../src/sim/systems/events';
import { finishTech } from '../src/sim/systems/research';
import { fresh, put, rich, run } from './kit';

const at = (s: ReturnType<typeof fresh>, m: number, a = 0) => offsetBearing(s.planet.base, a, m / R), tower = (id: number, dir: ReturnType<typeof at>, level = 1) => ({ id, dir, level });

describe('cúpulas de proteção', () => {
  it('uma torre sozinha cobre o mesmo de antes', () => {
    const s = fresh(), [f] = mergeFields([tower(1, s.planet.base)]);
    expect(fieldAt(f, at(s, 27.8))).toBeGreaterThan(0); expect(fieldAt(f, at(s, 28.2))).toBeLessThan(0); expect(f.leak).toBe(SHIELD.leak);
  });
  it('torres próximas viram uma cúpula só, sem buraco no meio e maior que as duas separadas', () => {
    const s = fresh(), a = tower(1, s.planet.base), b = tower(2, at(s, 50)), l = mergeFields([a, b]); expect(l).toHaveLength(1);
    for (let m = 0; m <= 50; m += 2) for (const w of [-9, 0, 9]) expect(fieldAt(l[0], offsetBearing(at(s, m), Math.PI / 2, w / R)), `${m} m, ${w} de lado`).toBeGreaterThan(0);
    const one = fieldArea(s, mergeFields([a])[0]); expect(fieldArea(s, l[0])).toBeGreaterThan(one * 2); expect(l[0].leak).toBeLessThan(SHIELD.leak);
    // Longe, continuam separadas e nunca se cruzam.
    const far = mergeFields([a, tower(2, at(s, 90))]); expect(far).toHaveLength(2); for (let m = 0; m < 90; m++) expect(far.filter((f) => fieldAt(f, at(s, m)) > 0).length).toBeLessThan(2);
  });
  it('nunca sobra sobreposição, com qualquer número e lugar de torres, e ninguém perde cobertura', () => {
    const s = fresh(); let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 40; t++) {
      const T = Array.from({ length: 2 + Math.floor(rnd() * 8) }, (_, i) => tower(i + 1, at(s, rnd() * 130, rnd() * 6.28), 1 + Math.floor(rnd() * 3))), l = mergeFields(T); expect(l.reduce((n, f) => n + f.towers.length, 0)).toBe(T.length);
      for (let i = 0; i < 60; i++) { const d = at(s, rnd() * 160, rnd() * 6.28), alone = T.some((q) => fieldAt(mergeFields([q])[0], d) > 0), hit = l.filter((f) => fieldAt(f, d) > 0).length; expect(hit).toBeLessThan(2); if (alone) expect(hit).toBe(1); }
    }
  });
  it('cresce com cada torre e, com três, barra a radiação solar', () => {
    const s = fresh(); finishTech(s, 'shielding'); rich(s); put(s, 'powerPlant'); put(s, 'powerPlant'); const areas: number[] = [], leaks: number[] = [];
    for (let i = 0; i < 3; i++) { put(s, 'shieldTower', 8 + i * 4); run(s, 3); const l = fields(s); expect(l).toHaveLength(1); areas.push(fieldArea(s, l[0])); leaks.push(leakAt(s, s.planet.base)); }
    expect(areas[1]).toBeGreaterThan(areas[0]); expect(areas[2]).toBeGreaterThan(areas[1]); expect(leaks[2]).toBeLessThan(leaks[1]); expect(shielded(s, s.planet.base)).toBe(true);
    trigger(s, 'flare'); s.s.events.active[0].warn = 0; run(s, 20); expect(s.eventPower('flare')).toBeGreaterThan(0.3); expect(radAt(s, s.planet.base)).toBeLessThan(radAt(s, at(s, 120)) - 5);
    // Sem energia, a cúpula some.
    for (const b of s.s.buildings) if (b.type === 'shieldTower') b.paused = true; run(s, 1); expect(fields(s)).toHaveLength(0);
  });
});
