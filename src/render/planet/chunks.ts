import * as THREE from 'three';
import type { Grid } from '../../sim/planet/grid';
import { GRID_F, R } from '../../sim/planet/planet';

export const M = 32;
const TV = ((M + 1) * (M + 2)) / 2;
const tri = (a: number, b: number) => b * (M + 1) - (b * (b - 1)) / 2 + a;

/** Um pedaço triangular do planeta, com 561 vértices que são células da simulação. */
export interface Chunk { cells: Int32Array; center: THREE.Vector3; radius: number; own: number[] }

let cached: { chunks: Chunk[]; index: THREE.BufferAttribute[] } | null = null;
export function chunkLayout(g: Grid) {
  if (cached) return cached;
  const per = GRID_F / M, chunks: Chunk[] = [], owned = new Uint8Array(g.count);
  for (const idx of g.faceIdx) for (let cj = 0; cj < per; cj++) for (let ci = 0; ci < per - cj; ci++) for (const up of [true, false]) {
    if (!up && ci + cj + 2 > per) continue;
    const cells = new Int32Array(TV);
    for (let b = 0; b <= M; b++) for (let a = 0; a <= M - b; a++) cells[tri(a, b)] = up ? idx[g.tri(ci * M + a, cj * M + b)] : idx[g.tri((ci + 1) * M - a, (cj + 1) * M - b)];
    const own: number[] = [], c = new THREE.Vector3();
    for (const i of cells) { if (!owned[i]) { owned[i] = 1; own.push(i); } c.x += g.pos[i * 3]; c.y += g.pos[i * 3 + 1]; c.z += g.pos[i * 3 + 2]; }
    c.normalize(); let r = 0;
    for (const i of cells) r = Math.max(r, Math.hypot(g.pos[i * 3] - c.x, g.pos[i * 3 + 1] - c.y, g.pos[i * 3 + 2] - c.z));
    chunks.push({ cells, center: c.multiplyScalar(R + 2), radius: r * R + 9, own });
  }
  // Mesmos índices para todos os pedaços, em três níveis de detalhe.
  const index = [1, 2, 4].map((s) => {
    const o: number[] = [];
    for (let b = 0; b < M; b += s) for (let a = 0; a < M - b; a += s) {
      o.push(tri(a, b), tri(a + s, b), tri(a, b + s));
      if (a + b + 2 * s <= M) o.push(tri(a + s, b), tri(a + s, b + s), tri(a, b + s));
    }
    return new THREE.BufferAttribute(new Uint16Array(o), 1);
  });
  cached = { chunks, index };
  return cached;
}
/** O pedaço está do lado visível do planeta? */
export function facing(ch: Chunk, cam: THREE.Vector3): boolean {
  const D = cam.length(); if (D < R + 1) return true;
  const horizon = Math.acos(Math.min(1, (R - 8) / D)) + Math.acos((R - 8) / (R + 26));
  return cam.angleTo(ch.center) < horizon + ch.radius / R;
}
