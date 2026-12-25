import { Rng } from '../core/rng';
import type { DoorDef } from '../data/vaults';

/** Enigmas das salas seladas. Tudo é gerado pela semente e tem solução garantida. */
export interface PowerS { kind: 'power'; n: number; /** Saídas de cada placa em bits: 1 cima, 2 direita, 4 baixo, 8 esquerda. */ m: number[]; /** Placas na posição da solução, para as dicas. */ sol: number[]; src: number; lamps: number[] }
export interface CodeS { kind: 'code'; n: number; key: number[]; tries: { g: number[]; hit: number; near: number }[] }
/** Espelhos: 0 vazio, 1 "/", 2 "\", 3 cristal, 4 bloco. O raio entra pela esquerda, na linha `row`. */
export interface LightS { kind: 'light'; n: number; m: number[]; sol: number[]; row: number; gems: number[] }
export interface EchoS { kind: 'echo'; n: number; notes: number[]; len: number }
export type PuzzleS = PowerS | CodeS | LightS | EchoS;

const turn = (m: number) => ((m << 1) & 15) | (m >> 3);
const D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]] as const; // dx, dy, saída, entrada do vizinho

export function makePuzzle(d: DoorDef, seed: number): PuzzleS {
  const g = new Rng(seed); for (let i = 0; i < 4; i++) g.next();
  return d.kind === 'power' ? power(d.size, g) : d.kind === 'code' ? code(d.size, g) : d.kind === 'light' ? light(d.size, g) : { kind: 'echo', n: 5, notes: melody(d.size, g), len: Math.min(3, d.size) };
}
function melody(n: number, g: Rng) { const out: number[] = []; for (let i = 0; i < n; i++) { let k = g.int(0, 4); if (i > 1 && out[i - 1] === k && out[i - 2] === k) k = (k + 1) % 5; out.push(k); } return out; }

// ------------------------------------------------------------ energia
function power(n: number, g: Rng): PowerS {
  // Árvore geradora: toda placa se liga à fonte por um caminho só.
  const m = new Array<number>(n * n).fill(0), src = g.int(0, n - 1) * n, seen = new Set([src]), open = [src];
  while (open.length) {
    const i = open[g.chance(0.65) ? open.length - 1 : g.int(0, open.length - 1)], x = i % n, y = (i / n) | 0;
    const to = D.filter(([dx, dy]) => x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n && !seen.has((y + dy) * n + x + dx));
    if (!to.length) { open.splice(open.indexOf(i), 1); continue; }
    const [dx, dy, a, b] = g.pick(to), j = (y + dy) * n + x + dx; m[i] |= a; m[j] |= b; seen.add(j); open.push(j);
  }
  const lamps = m.map((v, i) => ((v === 1 || v === 2 || v === 4 || v === 8) && i !== src ? i : -1)).filter((i) => i >= 0), p: PowerS = { kind: 'power', n, m: [...m], sol: m, src, lamps };
  for (let guard = 0; guard < 40; guard++) { p.m = m.map((v) => { let r = v; for (let k = g.int(0, 3); k > 0; k--) r = turn(r); return r; }); if (lit(p).size < n) break; }
  return p;
}
/** Placas que recebem corrente agora. */
export function lit(p: PowerS): Set<number> {
  const on = new Set([p.src]), q = [p.src], n = p.n;
  while (q.length) { const i = q.pop()!, x = i % n, y = (i / n) | 0; for (const [dx, dy, a, b] of D) { const X = x + dx, Y = y + dy, j = Y * n + X; if (X < 0 || X >= n || Y < 0 || Y >= n || on.has(j) || !(p.m[i] & a) || !(p.m[j] & b)) continue; on.add(j); q.push(j); } }
  return on;
}
export const rotate = (p: PowerS, i: number) => { p.m[i] = turn(p.m[i]); };

// ------------------------------------------------------------ símbolos
function code(n: number, g: Rng): CodeS { const s = [0, 1, 2, 3, 4, 5], key: number[] = []; for (let i = 0; i < n; i++) key.push(s.splice(g.int(0, s.length - 1), 1)[0]); return { kind: 'code', n, key, tries: [] }; }
export function guess(p: CodeS, v: number[]): boolean {
  let hit = 0, near = 0; v.forEach((x, i) => { if (p.key[i] === x) hit++; else if (p.key.includes(x)) near++; });
  p.tries.push({ g: [...v], hit, near }); if (p.tries.length > 24) p.tries.shift(); return hit === p.n;
}

// ------------------------------------------------------------ espelhos
/** Caminho do raio: células por onde passa, na ordem, com a direção de entrada e de saída. */
export function beam(p: LightS): { i: number; a: number; b: number }[] {
  const n = p.n, out: { i: number; a: number; b: number }[] = []; let x = 0, y = p.row, d = 1; // 0 cima, 1 direita, 2 baixo, 3 esquerda
  for (let k = 0; k < n * n * 4; k++) {
    if (x < 0 || y < 0 || x >= n || y >= n) break; const i = y * n + x, v = p.m[i]; if (v === 4) break;
    const e = v === 1 ? [1, 0, 3, 2][d] : v === 2 ? [3, 2, 1, 0][d] : d; out.push({ i, a: d, b: e }); d = e; x += D[d][0]; y += D[d][1];
  }
  return out;
}
export const flip = (p: LightS, i: number) => { if (p.m[i] === 1 || p.m[i] === 2) p.m[i] = 3 - p.m[i]; };
export const glow = (p: LightS): Set<number> => new Set(beam(p).map((s) => s.i).filter((i) => p.gems.includes(i)));
function light(n: number, g: Rng): LightS {
  for (let tries = 0; ; tries++) {
    // Desenha um percurso com curvas; os cristais ficam nos trechos que só ele visita.
    const m = new Array<number>(n * n).fill(0), row = g.int(0, n - 1), used = new Set<number>(); let x = 0, y = row, d = 1, turns = 0; const path: number[] = [];
    for (let k = 0; k < n * n; k++) {
      const i = y * n + x; if (used.has(i)) break; used.add(i); path.push(i);
      const ahead = (e: number) => { const X = x + D[e][0], Y = y + D[e][1]; return X >= 0 && Y >= 0 && X < n && Y < n && !used.has(Y * n + X); };
      const opts = [1, 2].map((v) => ({ v, e: v === 1 ? [1, 0, 3, 2][d] : [3, 2, 1, 0][d] })).filter((o) => ahead(o.e));
      if (k > 0 && opts.length && (!ahead(d) || g.chance(0.42))) { const o = g.pick(opts); m[i] = o.v; d = o.e; turns++; } else if (!ahead(d)) break;
      x += D[d][0]; y += D[d][1];
    }
    const flat = path.filter((i) => !m[i] && i !== row * n), want = n > 5 ? 3 : 2; if ((turns < (n > 5 ? 5 : 4) || flat.length < want + 1 || path.length < n * 2) && tries < 400) continue;
    const gems: number[] = [flat[flat.length - 1]]; const rest = flat.slice(1, -1); while (gems.length < want && rest.length) gems.push(rest.splice(Math.floor(rest.length * g.range(0.3, 0.95)), 1)[0]);
    for (const i of gems) m[i] = 3; const p: LightS = { kind: 'light', n, m, sol: m, row, gems };
    // Espelhos falsos fora do caminho, e todos embaralhados.
    for (let k = 0; k < n; k++) { const i = g.int(0, n * n - 1); if (!used.has(i)) m[i] = g.int(1, 2); }
    p.sol = [...m]; for (let q = 0; q < 30; q++) { for (let i = 0; i < m.length; i++) if ((m[i] === 1 || m[i] === 2) && g.chance(0.5)) m[i] = 3 - m[i]; if (glow(p).size < Math.min(2, gems.length)) break; }
    if (glow(p).size === gems.length) continue; return p;
  }
}

/** O enigma está resolvido? Nas pedras, quem decide é a sequência tocada. */
export function solved(p: PuzzleS): boolean {
  if (p.kind === 'power') { const on = lit(p); return p.lamps.every((i) => on.has(i)); }
  if (p.kind === 'light') return glow(p).size === p.gems.length;
  if (p.kind === 'code') { const t = p.tries[p.tries.length - 1]; return !!t && t.hit === p.n; }
  return p.len > p.notes.length;
}
