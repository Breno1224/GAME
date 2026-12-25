import { add, angle, cross, dot, norm, scale, sub, tangentialize, type V3 } from '../../core/math';
import { R, type Planet } from './planet';

/** Queda de rio: beirada de cima, poço embaixo e o rumo em que a água cai. */
export interface Fall {
  i: number; name: string;
  /** Meio da beirada e meio do poço (direções unitárias) e rumo da água. */
  lip: V3; pool: V3; flow: V3;
  /** Níveis da água cheia em cima e embaixo, altura da queda e largura. */
  top: number; low: number; drop: number; width: number;
  /** Janela de enchimento: a partir de quanto da hidrosfera (0 a 1) ela corre e fica cheia. */
  t0: number; t1: number;
  cell: number; dist: number;
}
const NAMES = ['Véu da Chegada', 'Salto do Vento', 'Cachoeira das Três Vozes', 'Queda do Espelho', 'Salto da Lua Baixa', 'Cachoeira do Fio de Prata', 'Queda dos Sussurros', 'Degraus do Vale', 'Salto das Pedras Claras', 'Cachoeira da Neblina'];
export const FALLS_MAX = 10;
/** Metros. O raio do planeta não pode ser lido aqui fora das funções: os dois arquivos se importam. */
const MIN_DROP = 1.9, NEAR = 7;

/**
 * Transforma as descidas mais fortes dos rios em degraus de verdade: o trecho inclinado é cavado até o nível de baixo e a água despenca de uma vez.
 * Só rebaixa leito de rio, depois de todo o resto pronto. Assim jazidas, ruínas e ilhas ficam onde sempre estiveram.
 */
export function carveFalls(P: Planet, keep: V3[] = []): { falls: Fall[]; kept: V3[] } {
  const g = P.grid, river = (c: number) => P.wKind[c] === 3, out: Fall[] = [], kept: V3[] = [], cand: { c: number; d: number; a: number }[] = [];
  for (let c = 0; c < g.count; c++) {
    if (!river(c) || P.wHigh[c] < MIN_DROP) continue;
    let lo = P.wHigh[c]; for (const n of g.within(g.dir(c), 5 / R)) if (P.wKind[n] && P.wHigh[n] > P.h[n] && P.wHigh[n] < lo) lo = P.wHigh[n];
    if (P.wHigh[c] - lo >= MIN_DROP) cand.push({ c, d: P.wHigh[c] - lo, a: angle(g.dir(c), P.base) * R });
  }
  // A saída do lago perto da base vem primeiro: é a cachoeira de casa.
  for (let c = 0; c < g.count; c++) { if (P.wKind[c] !== 2) continue; let n = 0, lo = 1e9; for (let k = 0; k < 6; k++) { const e = g.nbr[c * 6 + k]; if (e >= 0 && river(e) && P.wHigh[c] - P.wHigh[e] >= MIN_DROP) { n++; lo = Math.min(lo, P.wHigh[e]); } } if (n) cand.push({ c, d: P.wHigh[c] - lo + 4 + n * 0.1, a: angle(g.dir(c), P.base) * R }); }
  // As altas primeiro, com um empurrão para a que fica perto de casa.
  cand.sort((a, b) => b.d + (b.a < 130 ? 2.4 : 0) - a.d - (a.a < 130 ? 2.4 : 0) || a.c - b.c);
  for (const x of cand) {
    if (out.length >= FALLS_MAX) break; const d0 = g.dir(x.c);
    if (out.some((f) => angle(f.lip, d0) * R < 17) || P.pois.some((p) => angle(p.dir, d0) * R < (p.def.radius ?? 5) + 9)) continue;
    // Partida de antes das cachoeiras com construções ali: o leito fica como era.
    const near = keep.find((k) => angle(k, d0) * R < 14); if (near) { if (!kept.includes(near)) kept.push(near); continue; }
    const f = carve(P, x.c, out.length); if (f) out.push(f);
  }
  return { falls: out, kept };
}
function mean(P: Planet, cells: number[]): V3 { let x = 0, y = 0, z = 0; for (const c of cells) { const d = P.grid.dir(c); x += d.x; y += d.y; z += d.z; } return norm({ x, y, z }); }
function carve(P: Planet, c0: number, i: number): Fall | null {
  const g = P.grid, d0 = g.dir(c0), all = g.within(d0, 11 / R), up = P.wKind[c0], top = P.wHigh[c0], wet = (c: number) => P.wKind[c] > 0 && P.wHigh[c] > P.h[c];
  let low = top; for (const c of all) if (P.wKind[c] && P.wHigh[c] > P.h[c] && angle(g.dir(c), d0) * R < NEAR) low = Math.min(low, P.wHigh[c]);
  if (up === 2) { low = -1; for (let k = 0; k < 6; k++) { const e = g.nbr[c0 * 6 + k]; if (e >= 0 && wet(e) && P.wHigh[e] <= top - MIN_DROP) low = Math.max(low, P.wHigh[e]); } } // o lago cai no rio que sai dele
  low = Math.max(low, 0); if (top - low < MIN_DROP) return null;
  // Quando o de cima e o de baixo são águas diferentes (lago e rio, rio e mar), cada lado mantém o seu nível e o seu ritmo de enchimento.
  let L = c0, lq = 1e9; for (const c of all) if (wet(c) && Math.abs(P.wHigh[c] - low) < 0.05) { const q = angle(g.dir(c), d0); if (q < lq) { lq = q; L = c; } } const A0 = P.wT0[c0], A1 = P.wT1[c0], B0 = P.wT0[L], B1 = P.wT1[L], BL = P.wLow[L], BK = P.wKind[L]; const mix = up !== 3 || P.wKind[L] !== 3, riv = all.filter((c) => (mix ? wet(c) : P.wKind[c] === 3));
  const isTop = (c: number) => P.wHigh[c] >= top - 0.3 && P.wHigh[c] <= top + 0.6, tops = riv.filter(isTop), rest = riv.filter((c) => P.wHigh[c] < top - 0.3); if (tops.length < 2 || rest.length < 3) return null;
  // A beirada: água de cima que encosta na descida.
  const down = new Set(rest), lipC = tops.filter((c) => { for (let k = 0; k < 6; k++) if (down.has(g.nbr[c * 6 + k])) return true; return false; }); if (!lipC.length) return null;
  const lip0 = mean(P, lipC), flow0 = tangentialize(sub(mean(P, rest), mean(P, tops)), lip0), lip = norm(add(lip0, scale(flow0, 0.75 / R))), flow = tangentialize(flow0, lip), side = cross(lip, flow);
  const width = 4.4 + Math.min(2.2, (top - low) * 0.38), pool = norm(add(lip, scale(flow, 3 / R)));
  const at = (c: number) => { const v = sub(g.dir(c), lip); return { s: dot(v, flow) * R, w: Math.abs(dot(v, side)) * R, q: angle(g.dir(c), pool) * R }; };
  const free = (c: number) => { const d = g.dir(c); return !P.nodes.some((n) => Math.abs(n.dir.x - d.x) < 0.02 && angle(n.dir, d) * R < 1.9); };
  // Jazida ou morro no meio do poço cortaria a queda ao meio: melhor não ter cachoeira aqui.
  if (all.filter((c) => { const { s, w, q } = at(c); return !P.wKind[c] && s > 0 && (q < 2.4 || (s < 3 && w < width / 2 - 0.3)) && (!free(c) || P.h[c] >= top + 3); }).length > 1) return null;
  const lowFix = (c: number, bed: number) => { P.wKind[c] = BK; P.wHigh[c] = low; P.wLow[c] = Math.min(BL, bed - 0.08); P.wT0[c] = B0; P.wT1[c] = B1; P.h[c] = Math.min(P.h[c], bed); };
  const river = (c: number, level: number, bed: number) => { if (mix && level === low) return lowFix(c, bed); P.wKind[c] = 3; P.wHigh[c] = level; P.wLow[c] = Math.min(level - 0.9, bed - 0.08); P.wT0[c] = A0; P.wT1[c] = A1; P.h[c] = Math.min(P.h[c], bed); if (mix) P.wKind[c] = up; };
  // O que ainda estava descendo vai para o nível de baixo; em cima, o rio se abre até a beirada; ao pé, um poço fundo.
  for (const c of rest) { if (mix && P.wKind[c] !== 3) continue; const dy = P.wHigh[c] - low; if (dy > 0.05 && at(c).s > -1.5) { P.h[c] -= dy; P.wHigh[c] -= dy; P.wLow[c] -= dy; } }
  for (const c of all) {
    const { s, w, q } = at(c); if (P.wKind[c] && (mix ? !(P.wHigh[c] >= top - 0.3 && s > 0.2 && w < width / 2 + 0.9) : P.wKind[c] !== 3)) continue; if (!P.wKind[c] && !free(c)) continue;
    if (s <= 0 && s > -4.4 && w < (width / 2) * (1 + s * 0.09) && P.h[c] > top - 1.6) river(c, top, top - 0.5 - Math.max(0, 1 - w / 2) * 0.15);
    else if (s > 0 && (q < 3.7 || (s < 3 && w < width / 2 + 0.5)) && P.h[c] < top + 3) river(c, low, low - 1.2 + Math.min(1, (q / 3.7) ** 2) * 0.65);
  }
  // Fora da largura da queda, a beirada do lago vira margem: a água só sai por um lugar.
  if (mix) { const bank: number[] = []; for (const c of all) { if (!P.wKind[c] || P.wHigh[c] < top - 0.3) continue; const { s, w } = at(c); if (s > -2.6 && s < 0.4 && w < width / 2 - 0.1) continue; for (let k = 0; k < 6; k++) { const e = g.nbr[c * 6 + k]; if (e >= 0 && P.wKind[e] && P.wHigh[e] < top - 0.3) { bank.push(c); break; } } } for (const c of bank) { P.wKind[c] = 0; P.h[c] = Math.max(P.h[c], top + 0.4); } }
  // As margens seguem o rio que têm ao lado, senão a lâmina de cima sobraria no ar.
  for (const c of all) { if (P.wKind[c]) continue; let lo = 1e9; for (let k = 0; k < 6; k++) { const n = g.nbr[c * 6 + k]; if (n >= 0 && (mix ? P.wKind[n] && P.wHigh[n] < top - 0.3 : P.wKind[n] === 3)) lo = Math.min(lo, P.wHigh[n]); } if (lo < 1e8) { P.wHigh[c] = Math.min(lo, P.h[c] - 0.02); P.wLow[c] = Math.min(P.wLow[c], P.wHigh[c] - 0.5); P.wT0[c] = mix ? B0 : A0; P.wT1[c] = mix ? B1 : A1; } }
  P.computeSteep(all);
  return { i, name: NAMES[i], lip, pool, flow, top, low, drop: top - low, width, t0: up === 2 ? B0 : A0, t1: up === 2 ? B1 : A1, cell: c0, dist: angle(lip, P.base) * R };
}
/** Quanto a queda corre com a água atual, de 0 (seca) a 1 (cheia). */
export const flowOf = (f: Fall, fill: number) => { const t = Math.max(0, Math.min(1, (fill - f.t0 - 0.25 * (f.t1 - f.t0)) / (0.75 * (f.t1 - f.t0) || 1))); return t * t * (3 - 2 * t); };
/** Rumo lateral, ao longo da beirada. */
export const fallSide = (f: Fall): V3 => cross(f.lip, f.flow);
