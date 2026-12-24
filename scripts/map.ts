/** Gera mapas de depuração (PPM) dos planetas: `vite-node scripts/map.ts <pasta>`. */
import { writeFileSync } from 'node:fs';
import { CAMPAIGNS, CAMPAIGN_IDS } from '../src/data/campaigns';
import { Planet, R } from '../src/sim/planet/planet';
import { Nav } from '../src/sim/planet/nav';
import { angle, offsetBearing, type V3 } from '../src/core/math';
const out = process.argv[2] ?? '.';
for (const id of process.argv[3] ? [process.argv[3] as (typeof CAMPAIGN_IDS)[number]] : CAMPAIGN_IDS) {
  let t = performance.now();
  const p = new Planet(CAMPAIGNS[id]); const nav = new Nav(p);
  console.log(`\n== ${id}: ${(performance.now() - t).toFixed(0)} ms; nós ${p.nodes.length}; alcançável ${(p.reach.reduce((a, b) => a + b, 0) / p.grid.count * 100).toFixed(1)}%`);
  const byType: Record<string, number> = {}; for (const n of p.nodes) if (angle(n.dir, p.base) * R < 48) byType[n.type] = (byType[n.type] ?? 0) + 1;
  console.log('perto da base:', JSON.stringify(byType));
  for (const s of p.pois) { t = performance.now(); const path = nav.find(p.base, s.dir, 6, 1); let L = 0, a: V3 = p.base; for (const q of path ?? []) { L += angle(a, q) * R; a = q; } console.log(`  ${s.def.id.padEnd(10)} alvo ${s.def.dist} real ${(angle(s.dir, p.base) * R).toFixed(0)} caminho ${path ? L.toFixed(0) : 'SEM ROTA'} (${(performance.now() - t).toFixed(1)} ms)`); }
  const img = (W: number, H: number, dir: (x: number, y: number) => V3 | null, name: string) => {
    const buf = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = dir(x, y); if (!d) continue;
      const l = p.grid.locate(d), h = p.h[l.a] * l.wa + p.h[l.b] * l.wb + p.h[l.c] * l.wc;
      const c = l.cell, dep = p.wHigh[c] - h;
      let r = 120 + h * 9, g = 92 + h * 8, b = 60 + h * 8;
      if (p.steep[c]) { r *= 0.6; g *= 0.6; b *= 0.6; }
      if (dep > 0) { r = 30; g = 110 - dep * 6; b = 190 - dep * 8; if (p.wKind[c] === 3) { r = 60; g = 190; b = 255; } if (p.wKind[c] === 2) { r = 40; g = 160; b = 220; } }
      if (!p.reach[c] && dep <= 0) { r = r * 0.7 + 60; }
      buf.set([r, g, b].map((v) => Math.max(0, Math.min(255, v))), (y * W + x) * 3);
    }
    const col: Record<string, number[]> = { tree: [90, 60, 30], bush: [170, 160, 60], rock: [160, 160, 160], iron: [255, 80, 40], copper: [255, 160, 60], coal: [10, 10, 10], silicon: [140, 140, 255], aluminum: [240, 240, 255], sand: [255, 230, 140], soil: [80, 40, 10], crystal: [200, 80, 255], scrap: [0, 255, 200], puddle: [100, 200, 80] };
    const mark = (d: V3, c: number[], s: number) => { let bx = -1, by = -1, bd = 1e9; for (let y = 0; y < H; y += 5) for (let x = 0; x < W; x += 5) { const q = dir(x, y); if (!q) continue; const a = angle(q, d); if (a < bd) { bd = a; bx = x; by = y; } } if (bd > 0.03) return; for (let j = -s; j <= s; j++) for (let i = -s; i <= s; i++) { const X = bx + i, Y = by + j; if (X >= 0 && Y >= 0 && X < W && Y < H) buf.set(c, (Y * W + X) * 3); } };
    if (name.includes('base')) for (const n of p.nodes) if (angle(n.dir, p.base) * R < 70) mark(n.dir, col[n.type], n.type === 'tree' || n.type === 'bush' ? 1 : 2);
    mark(p.base, [255, 255, 255], 4); for (const s of p.pois) mark(s.dir, [255, 0, 80], 4);
    writeFileSync(`${out}/${name}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), buf]));
  };
  img(900, 450, (x, y) => { const lon = (x / 900) * 2 * Math.PI, lat = Math.PI / 2 - (y / 450) * Math.PI; return { x: Math.cos(lat) * Math.cos(lon), y: Math.sin(lat), z: Math.cos(lat) * Math.sin(lon) }; }, `${id}-map`);
  img(420, 420, (x, y) => { const dx = (x - 210) / 210 * 75, dy = (210 - y) / 210 * 75, L = Math.hypot(dx, dy); return offsetBearing(p.base, Math.atan2(dx, dy), L / R); }, `${id}-base`);
}
