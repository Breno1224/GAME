import * as THREE from 'three';
import type { V3 } from '../core/math';
import { offsetBearing } from '../core/math';
import { R, type Planet } from '../sim/planet/planet';

const Y = new THREE.Vector3(0, 1, 0), u = new THREE.Vector3(), q = new THREE.Quaternion();
export const toV = (d: V3, r = 1) => new THREE.Vector3(d.x * r, d.y * r, d.z * r);
export const surf = (P: Planet, d: V3, lift = 0) => toV(d, R + P.heightAt(d) + lift);
/** Orienta um objeto sobre o chão: para cima = radial, giro em torno do próprio eixo. */
export function stand(o: THREE.Object3D, P: Planet, d: V3, rot = 0, lift = 0) {
  u.set(d.x, d.y, d.z); o.position.copy(u).multiplyScalar(R + P.heightAt(d) + lift);
  o.quaternion.setFromUnitVectors(Y, u).multiply(q.setFromAxisAngle(Y, rot));
}
/** Orienta com a frente (+z) apontando para um vetor tangente. */
const mx = new THREE.Matrix4(), xa = new THREE.Vector3(), za = new THREE.Vector3();
export function face(o: THREE.Object3D, up: THREE.Vector3, fwd: THREE.Vector3) {
  za.copy(fwd).addScaledVector(up, -fwd.dot(up)).normalize(); xa.crossVectors(up, za).normalize(); mx.makeBasis(xa, up, za); o.quaternion.setFromRotationMatrix(mx);
}
/** Fita circular que acompanha o relevo. */
export function ringGeometry(P: Planet, d: V3, radius: number, width: number, lift = 0.18): THREE.BufferGeometry {
  const n = Math.max(28, Math.ceil(radius * 5)), pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const r of [radius - width / 2, radius + width / 2]) { const p = offsetBearing(d, a, Math.max(0.01, r) / R), v = surf(P, p, lift); pos.push(v.x, v.y, v.z); }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
/** Fita ao longo de pontos do chão, com uv.y em unidades de comprimento. */
export function ribbon(P: Planet, pts: V3[], width: number, lift: number): { geo: THREE.BufferGeometry; line: THREE.Vector3[]; len: number } {
  const line: THREE.Vector3[] = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = toV(pts[i]), b = toV(pts[i + 1]), L = a.angleTo(b) * R, n = Math.max(1, Math.ceil(L / 0.8)); for (let k = i ? 1 : 0; k <= n; k++) { const m = a.clone().lerp(b, k / n).normalize(); line.push(surf(P, m, lift)); } }
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []; let len = 0;
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], t = b.clone().sub(a), up = p.clone().normalize(), s = t.cross(up).normalize().multiplyScalar(width / 2);
    if (i) len += p.distanceTo(line[i - 1]);
    pos.push(p.x - s.x, p.y - s.y, p.z - s.z, p.x + s.x, p.y + s.y, p.z + s.z); uv.push(0, len, 1, len); nor.push(up.x, up.y, up.z, up.x, up.y, up.z);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
  return { geo, line, len };
}
export function along(line: THREE.Vector3[], s: number, out: THREE.Vector3): THREE.Vector3 {
  for (let i = 1; i < line.length; i++) { const d = line[i].distanceTo(line[i - 1]); if (s <= d) return out.copy(line[i - 1]).lerp(line[i], d ? s / d : 0); s -= d; }
  return out.copy(line[line.length - 1]);
}
