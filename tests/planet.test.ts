import { describe, expect, it } from 'vitest';
import { angle, norm } from '../src/core/math';
import { Rng } from '../src/core/rng';
import { CAMPAIGNS, CAMPAIGN_IDS } from '../src/data/campaigns';
import { R, Planet, getGrid } from '../src/sim/planet/planet';
import { Nav } from '../src/sim/planet/nav';

describe('grade geodésica', () => {
  const g = getGrid();
  it('localiza o centro de cada célula na própria célula', () => {
    for (let c = 0; c < g.count; c += 97) expect(g.cellAt(g.dir(c))).toBe(c);
  });
  it('acha a célula mais próxima de pontos aleatórios', () => {
    const r = new Rng(4);
    for (let i = 0; i < 400; i++) {
      const d = norm({ x: r.range(-1, 1), y: r.range(-1, 1), z: r.range(-1, 1) }), c = g.cellAt(d), a = angle(g.dir(c), d);
      for (let k = 0; k < 6; k++) { const n = g.nbr[c * 6 + k]; if (n >= 0) expect(angle(g.dir(n), d)).toBeGreaterThan(a - 1.5e-3); }
    }
  });
  it('tem exatamente doze pentágonos', () => {
    let p = 0; for (let c = 0; c < g.count; c++) { let k = 0; for (let j = 0; j < 6; j++) if (g.nbr[c * 6 + j] >= 0 && g.nbr[c * 6 + j] !== c) k++; if (new Set(Array.from(g.nbr.slice(c * 6, c * 6 + 6)).filter((x) => x >= 0 && x !== c)).size === 5) p++; }
    expect(p).toBe(12);
  });
});

describe.each(CAMPAIGN_IDS)('planeta %s', (id) => {
  const P = new Planet(CAMPAIGNS[id]), nav = new Nav(P);
  it('tem base seca e jazidas essenciais por perto', () => {
    expect(P.h[P.baseCell]).toBeGreaterThan(0);
    for (const t of ['tree', 'bush', 'rock', 'iron', 'copper', 'silicon', 'coal', 'sand', 'soil', 'aluminum', 'crystal'] as const)
      expect(P.nodes.some((n) => n.type === t && angle(n.dir, P.base) * R < 110), t).toBe(true);
  });
  it('liga a base a todos os locais, com o planeta seco e com o mar cheio', () => {
    for (const p of P.pois) for (const fill of [0.1, 0.97]) expect(nav.find(P.base, p.dir, (p.def.radius ?? 5) + 1.6, fill), `${p.def.id} @${fill}`).toBeTruthy();
  });
  it('chega a pontos com folga menor que uma célula, mesmo sem linha reta', () => {
    const P = new Planet(CAMPAIGNS.eden), nav = new Nav(P), r = new Rng(9), z = nav.region(P.grid.cellAt(P.base), 0.4); let n = 0;
    for (let i = 0; i < 160; i++) {
      const c = P.grid.within(P.base, 60 / R)[Math.floor(r.next() * P.grid.within(P.base, 60 / R).length)], d = P.grid.dir(c), b = norm({ x: d.x + (r.next() - 0.5) * 0.005, y: d.y + (r.next() - 0.5) * 0.005, z: d.z + (r.next() - 0.5) * 0.005 }); if (nav.region(P.grid.cellAt(b), 0.4) !== z) continue; n++;
      const way = nav.find(P.base, b, 0.4, 0.4); expect(way, `ponto ${i}`).toBeTruthy(); if (way!.length) expect(angle(way![way!.length - 1], b) * R).toBeLessThan(1.3);
    }
    expect(n).toBeGreaterThan(60);
  });
});
