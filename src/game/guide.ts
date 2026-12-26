import * as THREE from 'three';
import { offsetBearing, angle, type V3 } from '../core/math';
import { BUILDINGS } from '../data/buildings';
import { EXT, type SpId } from '../data/fossils';
import { SIZE } from '../render/fauna';
import type { World } from '../render/world';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import { groundSubjects, pageDef, record, starsOf } from '../sim/systems/guide';
import { meadow } from '../render/planet/veg';

export interface Subject { id: string; name: string; stars: number; x: number; y: number; px: number; off: number }
const v = new THREE.Vector3(), n = new THREE.Vector3();
/** O relevo está na frente deste ponto? */
function hidden(sim: Sim, cam: THREE.Vector3, p: THREE.Vector3): boolean { for (let i = 1; i < 9; i++) { v.copy(p).lerp(cam, i / 11); const L = v.length(); if (L > R + 22) return false; n.copy(v).divideScalar(L); if (L < R + sim.planet.heightAt({ x: n.x, y: n.y, z: n.z }) - 0.25) return true; } return false; }
/** Uma copa cobre este ponto? Vale para bichos e flores, que somem fácil atrás das folhas. */
function behindTree(sim: Sim, w: World, cam: THREE.Vector3, p: THREE.Vector3): boolean {
  const L = p.distanceTo(cam), o = p.clone().normalize(), dry = sim.s.nodes.filter((q) => q.type === 'tree' && q.amount > 0 && q.dir.x * o.x + q.dir.y * o.y + q.dir.z * o.z > 0.994); for (let s = 0.7; s < Math.min(L - 0.5, 16); s += 0.6) { v.copy(p).lerp(cam, s / L); const r = v.length(); n.copy(v).divideScalar(r); const at = { x: n.x, y: n.y, z: n.z }, up = r - R - sim.planet.heightAt(at); if (up > 4.6) return false; if (dry.some((q) => angle(q.dir, at) * R < 1)) return true; if (up < 0.8) continue; const c = sim.planet.grid.cellAt(at); if (w.veg.woods.has(c) && (sim.life.life[c] ?? 0) > 0.6) return true; } return false;
}
/** Há flores desenhadas aqui? Mesmos limites da vegetação: vida no solo, relevo baixo e nada construído por cima. */
function blooming(sim: Sim, d: V3): boolean { const P = sim.planet, c = P.grid.cellAt(d); return sim.s.wild.flower > 0.15 && meadow(P, c)[0] > 0.35 && P.finalDepth(c) < -0.2 && P.h[c] < 9 && !P.steep[c] && (sim.life.life[c] ?? 0) > 0.42 && !sim.paved.has(c) && !sim.s.buildings.some((b) => angle(b.dir, d) * R < BUILDINGS[b.type].radius + 1.2); }
/** Espécies no enquadramento, com a nota que cada uma levaria agora. A melhor vem primeiro. */
export function framed(sim: Sim, w: World): Subject[] {
  if (w.rig.body || w.rig.view > 190) return []; const cam = w.rig.cam, W = w.canvas.clientWidth, H = w.canvas.clientHeight, best = new Map<string, Subject>(), t = w.rig.target, at = { x: t.x, y: t.y, z: t.z }, fov = Math.tan((cam.fov * Math.PI) / 360) * 2;
  const see = (id: string, p: THREE.Vector3, size: number) => { const q = w.projectAt(p); if (!q.on) return; const dist = cam.position.distanceTo(p); if (size / (dist * fov) < 0.028) return; const off = Math.hypot((q.x / W) * 2 - 1, (q.y / H) * 2 - 1), s = starsOf(dist, size, off), old = best.get(id); if (!s || (old && (old.stars > s || (old.stars === s && old.off <= off))) || hidden(sim, cam.position, p) || (id !== 'tree' && size < 3 && behindTree(sim, w, cam.position, p))) return; const d = pageDef(sim, id); if (d) best.set(id, { id, name: d.name, stars: s, x: q.x, y: q.y, off, px: ((size * 2.6) / (dist * fov)) * H }); };
  for (const s of w.fauna.shots) see(s.sp in EXT ? `x_${s.sp as SpId}` : s.sp, s.p, SIZE[s.sp]);
  for (const l of w.legends.targets()) see(`l_${l.id}`, l.p, l.r * 2);
  for (const g of groundSubjects(sim, at, 46)) { const h = R + sim.planet.heightAt(g.d) + g.up; see(g.id, new THREE.Vector3(g.d.x * h, g.d.y * h, g.d.z * h), g.size); }
  for (const [a, r] of [[0, 0], [0, 3], [2, 3], [4, 3], [1, 7], [3, 7], [5, 7]] as const) { const d = offsetBearing(at, a, r / R); if (blooming(sim, d)) { const h = R + sim.planet.heightAt(d) + 0.3; see('flower', new THREE.Vector3(d.x * h, d.y * h, d.z * h), 1.6); } }
  // Fenômenos: vale quanto do espetáculo coube na imagem.
  const O = sim.s.wonder.on, sky = (id: string, pts: THREE.Vector3[], stars: (n: number) => 0 | 1 | 2 | 3) => { const q = pts.map((p) => w.projectAt(p)).filter((p) => p.on && p.x > 0 && p.y > 0 && p.x < W && p.y < H), s = stars(q.length), d = pageDef(sim, id); if (!s || !d) return; const x = q.reduce((a, p) => a + p.x, 0) / q.length, y = q.reduce((a, p) => a + p.y, 0) / q.length; best.set(id, { id, name: d.name, stars: s, x, y, off: Math.hypot((x / W) * 2 - 1, (y / H) * 2 - 1), px: Math.min(W, H) * 0.92 }); };
  if (O?.id === 'shower') sky('w_shower', w.wonders.heads, (n) => (n >= 5 ? 3 : n >= 3 ? 2 : n ? 1 : 0)); else if (O?.id === 'bow') sky('w_bow', w.wonders.arc, (n) => (n >= 5 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0)); else if (O?.id === 'mist') sky('w_mist', w.wonders.puffs.filter((p) => p.distanceTo(cam.position) < 70), (n) => (n >= 7 && w.rig.lowered > 0.6 ? 3 : n >= 5 ? 2 : n >= 2 ? 1 : 0));
  return [...best.values()].sort((a, b) => b.stars - a.stars || a.off - b.off);
}
/** Guarda no guia as espécies da foto. Devolve quantas páginas mudaram. */
export function register(sim: Sim, w: World, l: Subject[]): number {
  const fresh = l.filter((s) => (sim.s.guide[s.id]?.n ?? 0) < s.stars || !sim.s.guide[s.id]?.img); if (!fresh.length) return 0; const imgs = w.crops(fresh.map((s) => ({ x: s.x, y: s.y, s: s.px })), 184, 0.62); let k = 0; fresh.forEach((s, i) => { if (record(sim, s.id, s.stars, imgs[i])) k++; }); return k;
}
/** De que lado fotografar para nenhum prédio tapar a vista. */
export function openSide(sim: Sim, at: V3, dist: number): THREE.Vector3 {
  let best = new THREE.Vector3(1, 0, 0), bs = 1e9; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; let bad = i * 0.01; for (let k = 0.25; k <= 1; k += 0.15) { const p = offsetBearing(at, a, (dist * k) / R); bad += Math.max(0, sim.planet.heightAt(p) - sim.planet.heightAt(at) - dist * k * 0.3) * 0.4; for (const b of sim.s.buildings) { const D = BUILDINGS[b.type], L = angle(b.dir, p) * R; if (L < D.radius + 1.6 && D.height > dist * k * 0.42) bad += 1.5; } } if (bad < bs) { bs = bad; const p = offsetBearing(at, a, dist / R); best = new THREE.Vector3(at.x - p.x, at.y - p.y, at.z - p.z).normalize(); } } return best;
}
