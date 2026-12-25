import { Sim } from './sim';
import type { GameState } from './state';

/** Formato salvo: o planeta é regenerado da semente; guarda-se só o que mudou. */
export interface SaveData { v: 1; campaign: GameState['campaign']; savedAt: number; state: Omit<GameState, 'nodes'>; nodes: [number, number, number, number][]; explored: string }

const packBits = (a: Uint8Array): string => {
  // RLE sobre bits: alternância de sequências, em base 36.
  const out: string[] = []; let cur = 0, n = 0;
  for (let i = 0; i < a.length; i++) { const v = a[i] ? 1 : 0; if (v === cur) n++; else { out.push(n.toString(36)); cur = v; n = 1; } }
  out.push(n.toString(36));
  return out.join(',');
};
const unpackBits = (s: string, a: Uint8Array) => { let i = 0, v = 0; for (const t of s.split(',')) { const n = parseInt(t, 36); if (v) a.fill(1, i, i + n); i += n; v ^= 1; } };

export function serialize(sim: Sim): SaveData {
  const { nodes, ...rest } = sim.s;
  const diff: SaveData['nodes'] = [];
  nodes.forEach((n, i) => { if (n.amount !== n.max || n.marked) diff.push([i, n.amount, n.marked ? 1 : 0, n.k]); });
  const state = JSON.parse(JSON.stringify(rest)) as Omit<GameState, 'nodes'>;
  const O = state.orbit;
  for (const c of [...state.colonists, ...state.robots, ...(O.station?.crew ?? []), ...(O.rocket?.aboard ?? []), ...O.pods.flatMap((p) => p.crew ?? []), ...state.moon.crew, ...(state.moon.ship?.crew ?? []), ...(state.jeep?.crew ?? [])]) { delete c.path; delete c.pathKey; }
  for (const b of state.boats) delete b.path;
  for (const l of state.legends) delete l.path;
  if (state.sub) delete state.sub.path;
  for (const o of state.shapes) { delete o.wet; delete o.full; }
  return { v: 1, campaign: sim.s.campaign, savedAt: Date.now(), state, nodes: diff, explored: packBits(sim.explored) };
}
export function deserialize(d: SaveData): Sim {
  if (d.v !== 1) throw new Error('Versão de salvamento desconhecida');
  const sim = new Sim(d.campaign, d.state, d.nodes);
  unpackBits(d.explored, sim.explored);
  return sim;
}
