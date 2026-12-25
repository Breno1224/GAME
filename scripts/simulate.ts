/** Robô joga a campanha sem visual e imprime a linha do tempo: `npm run simulate -- eden`. */
import { play, powerTotals } from '../tests/bot';
const id = (process.argv[2] ?? 'eden') as 'eden';
const max = Number(process.argv[3] ?? 200), every = Number(process.argv[4] ?? 10), team = process.argv[5] !== 'dupla';
const t0 = performance.now();
const r = play(id, max, (sim, bot, m) => {
  if (m % every) return;
  const e = sim.s.env, p = powerTotals(sim), f = (n: number) => n.toFixed(0);
  console.log(`${String(m).padStart(3)}min M${sim.s.mission + 1} obras${sim.s.buildings.filter((b) => b.state === 'active').length} tec${sim.s.techs.length} | kW ${f(p.supply)}/${f(p.demand)} bat${f(p.stored)} | T${f(e.temp)} ar${f(e.air)} O2 ${e.o2.toFixed(1)} P${f(e.press)} mag${f(e.mag)} agua${f(e.waterQ)} hid${f(e.hydro)} solo${f(e.soil)} veg${f(e.veg)} bio${f(e.bio)} rad${f(e.rad)} | ${sim.s.colonists.map((c) => `${c.name[0]}:${c.task?.kind ?? '-'} vida${f(c.health)}`).join(' ')} | prox ${bot.steps.slice(0, 5).join(' ')}`);
}, team);
console.log('\n--- linha do tempo'); for (const x of r.sim.s.stats.timeline) console.log(`${(x.t / 60).toFixed(1).padStart(6)}  ${x.what}`);
console.log(`\n${r.sim.s.ended ? 'CONCLUÍDA' : 'NÃO CONCLUÍDA'} em ${r.minutes.toFixed(1)} min de jogo (${((performance.now() - t0) / 1000).toFixed(1)} s reais). Faltando: ${r.bot.steps.join(' ') || 'nada'}`);
const st = r.sim.s; console.log('estoque', JSON.stringify(Object.fromEntries(Object.entries(st.stock).map(([k, v]) => [k, Math.round(v)]))));
console.log('goals', JSON.stringify(st.goals), 'caminhado', st.stats.walked.toFixed(0), 'espécies', JSON.stringify(st.species), 'doenças', JSON.stringify(st.health.dis));
console.log('problemas', st.buildings.filter((b) => b.state !== 'active' || !['ok', 'limit', 'paused', 'idle'].includes(b.status)).map((b) => `${b.type}:${b.status}:hp${b.hp.toFixed(0)}`).join(' '));
