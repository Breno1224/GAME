/** Gera partidas salvas em vários pontos da campanha, para inspecionar a interface: `npx vite-node scripts/saves.ts eden pasta 12 40 80`. */
import { writeFileSync } from 'node:fs';
import { play } from '../tests/bot';
import { serialize } from '../src/sim/save';
const [id, dir, ...mins] = process.argv.slice(2), at = new Set(mins.map(Number));
const last = Math.max(...at);
play(id as 'eden', last + 0.5, (sim, _b, m) => { if (at.has(m)) { writeFileSync(`${dir}/${id}-${m}.json`, JSON.stringify(serialize(sim))); console.log(id, m, 'M' + (sim.s.mission + 1), sim.s.buildings.length); } });
