import { angle, offsetBearing, type V3 } from '../../core/math';
import { Rng } from '../../core/rng';
import { VAULT, VAULTS, VAULT_END, VAULT_R, VAULT_TALES } from '../../data/vaults';
import type { Bag } from '../../data/resources';
import { R } from '../planet/planet';
import { flip, glow, guess, lit, makePuzzle, rotate, solved, type PuzzleS } from '../puzzles';
import type { Sim } from '../sim';
import type { Colonist, Task, VaultS } from '../state';
import { face, walk, type Res } from './colonists';
import { addRelic } from './museum';

/** Escolhe onde ficam as salas seladas: longe de tudo o que já existe no mapa, cada uma para um lado da base. */
export function placeVaults(sim: Sim, taken: V3[]): VaultS[] {
  const P = sim.planet, g = P.grid, rng = new Rng(sim.def.gen.seed + 1300), out: VaultS[] = [], a0 = rng.range(0, 6.283);
  VAULTS.forEach((v, k) => {
    for (let t = 0; t < 2600; t++) {
      const slack = 1 + t / 1300, want = a0 + k * 1.7, d = offsetBearing(P.base, want + rng.range(-0.75, 0.75) * slack, rng.range(v.dist[0] / Math.sqrt(slack), v.dist[1] * Math.sqrt(slack)) / R), c = g.cellAt(d), p = g.dir(c);
      if (!P.reach[c] || P.steep[c] || P.finalDepth(c) > -0.6 || P.slopeIn(p, VAULT_R + 1.5) > 1.6 * slack) continue;
      if (P.pois.some((q) => angle(q.dir, p) * R < 17) || out.some((q) => angle(q.d, p) * R < 26) || sim.s.volcanoes.some((q) => angle(q.d, p) * R < 26) || P.falls.some((f) => angle(f.lip, p) * R < 13) || taken.some((q) => angle(q, p) * R < 13)) continue;
      if (sim.s.nodes.some((n) => n.max > 0 && Math.abs(n.dir.x - p.x) < 0.06 && angle(n.dir, p) * R < VAULT_R + 2)) continue;
      let dry = true; for (const q of g.within(p, (VAULT_R + 3) / R)) if (P.finalDepth(q) > -0.3) { dry = false; break; } if (!dry) continue;
      out.push({ id: v.id, d: p, open: 0, p: null, known: false }); return;
    }
  });
  return out;
}
export const vault = (sim: Sim, id: string) => sim.s.vaults.find((v) => v.id === id);
export const taleOf = (sim: Sim, id: string) => VAULT_TALES[sim.def.id][VAULTS.findIndex((v) => v.id === id)];
export const vaultsDone = (sim: Sim) => sim.s.vaults.length > 0 && sim.s.vaults.every((v) => v.open >= 2);

/** Ir até a porta e chamar o jogador para resolver. */
export function enterTask(sim: Sim, c: Colonist, t: Task, dt: number): Res {
  const v = vault(sim, t.poi!); if (!v || v.open >= 2) return 'done';
  if (!t.phase) { const w = walk(sim, c, v.d, VAULT_R + 1.7, dt); if (w === 'blocked') return 'fail'; if (w === 'there') { t.phase = 1; openVault(sim, v.id, c.id); } return 'run'; }
  c.anim = 'inspect'; face(c, v.d); return sim.s.vaultAt?.id === v.id ? 'run' : 'done';
}
export function openVault(sim: Sim, id: string, who: string) { const v = vault(sim, id); if (!v || v.open >= 2) return; v.p ??= makePuzzle(VAULT[id].doors[v.open], sim.def.gen.seed * 31 + VAULTS.findIndex((x) => x.id === id) * 97 + v.open * 13); sim.s.vaultAt = { id, who, hints: 0 }; sim.bus.emit('vault', { id, what: 'open' }); }
export function leaveVault(sim: Sim) { const a = sim.s.vaultAt; sim.s.vaultAt = null; if (a) sim.bus.emit('vault', { id: a.id, what: 'leave' }); }

export type VaultAct = { k: 'rot' | 'flip'; i: number } | { k: 'guess'; v: number[] } | { k: 'echo'; seq: number[] };
/** Uma jogada. Devolve `open` quando a porta se abre, `ok` se avançou e `no` se errou. */
export function act(sim: Sim, a: VaultAct): 'open' | 'ok' | 'no' {
  const at = sim.s.vaultAt, v = at && vault(sim, at.id), p = v?.p; if (!v || !p) return 'no'; let ok = true;
  if (a.k === 'rot' && p.kind === 'power') rotate(p, a.i); else if (a.k === 'flip' && p.kind === 'light') flip(p, a.i);
  else if (a.k === 'guess' && p.kind === 'code') ok = guess(p, a.v);
  else if (a.k === 'echo' && p.kind === 'echo') { ok = a.seq.length === p.len && a.seq.every((x, i) => p.notes[i] === x); if (ok) p.len++; } else return 'no';
  if (!solved(p)) return ok ? 'ok' : 'no'; openDoor(sim, v); return 'open';
}
function openDoor(sim: Sim, v: VaultS) {
  const s = sim.s, def = VAULT[v.id], tale = taleOf(sim, v.id), k = v.open, who = s.colonists.find((c) => c.id === s.vaultAt?.who)?.name ?? 'Equipe'; v.open++; v.p = null; sim.give(def.gain[k] as Bag);
  s.logs.push({ poi: `vault_${v.id}_${k}`, place: 'Salas seladas', title: k ? `${tale.name}, sala de dentro` : tale.name, author: `${tale.who}. Porta aberta por ${who}`, text: tale.rooms[k], t: Math.round(s.time) });
  if (k === 0) sim.once('vault'); if (v.open >= 2) { addRelic(sim, def.relic); s.stats.timeline.push({ t: Math.round(s.time), what: `abriu por inteiro: ${tale.name}` }); }
  if (vaultsDone(sim) && !s.seen.includes('vault:end')) { s.logs.push({ poi: 'vault_end', place: 'Salas seladas', title: 'Quatro portas', author: 'Diário da colônia', text: VAULT_END[sim.def.id], t: Math.round(s.time) }); sim.once('vault:end'); } sim.bus.emit('vault', { id: v.id, what: 'door' });
}
/** Ajuda da ÍRIS: põe uma peça no lugar certo ou revela um símbolo. Devolve a frase. */
export function hint(sim: Sim): string {
  const at = sim.s.vaultAt, v = at && vault(sim, at.id), p = v?.p; if (!at || !v || !p) return ''; at.hints++;
  const fix = (sol: number[], same: (i: number) => boolean) => { const w = sol.map((_, i) => i).filter((i) => !same(i)); if (!w.length) return -1; return w[0]; };
  if (p.kind === 'power') { const i = fix(p.sol, (k) => p.m[k] === p.sol[k]); if (i < 0) return 'Está tudo no lugar.'; p.m[i] = p.sol[i]; if (solved(p)) openDoor(sim, v); return `Girei a placa da linha ${Math.floor(i / p.n) + 1}, coluna ${(i % p.n) + 1}. Ela já está certa.`; }
  if (p.kind === 'light') { const i = fix(p.sol, (k) => p.m[k] === p.sol[k]); if (i < 0) return 'Está tudo no lugar.'; p.m[i] = p.sol[i]; if (solved(p)) openDoor(sim, v); return `Virei o espelho da linha ${Math.floor(i / p.n) + 1}, coluna ${(i % p.n) + 1}.`; }
  if (p.kind === 'code') { const i = (at.hints - 1) % p.n; return `O desgaste da pedra denuncia o ${i + 1}º símbolo: ${['sol', 'gota', 'folha', 'raio', 'lua', 'coração'][p.key[i]]}.`; }
  return 'Cada pedra tem uma cor e uma altura. Conte em voz baixa, junto com a melodia.';
}
/** Some a névoa em cima da porta: a sala entra no mapa. */
export function updateVaults(sim: Sim) {
  for (const v of sim.s.vaults) if (!v.known && sim.explored[sim.planet.grid.cellAt(v.d)]) { v.known = true; if (sim.s.time > 20) { sim.toast('find', `Porta selada encontrada: ${taleOf(sim, v.id).name}`, v.d, 'lock'); sim.once('vault:seen'); } sim.bus.emit('vault', { id: v.id, what: 'known' }); }
}
export { glow, lit, type PuzzleS };
