import * as THREE from 'three';
import { hash01 } from '../../core/rng';
import { ROCK, type RockKind } from '../../data/asteroids';
import { Kit, PAL as P } from './kit';

/** Asteroides, a nave Garra e a Broca orbital. Tudo centrado na origem, com raio perto de 1 nas pedras. */
const PI = Math.PI, V = new THREE.Vector3(), D = new THREE.Vector3();
const dirOf = (seed: number, i: number, out: THREE.Vector3) => { const a = hash01(seed, i * 3 + 1) * PI * 2, y = hash01(seed, i * 3 + 2) * 2 - 1, r = Math.sqrt(1 - y * y); return out.set(Math.cos(a) * r, y, Math.sin(a) * r); };
/** Superfície em uma direção: calombos largos, crateras com borda e grão fino. `pit` diz quanto o ponto está dentro de uma cratera. */
function shape(seed: number) {
  const B = Array.from({ length: 8 }, (_, i) => ({ d: dirOf(seed, i, new THREE.Vector3()), k: (hash01(seed, i + 60) - 0.38) * 0.75, w: 2.2 + hash01(seed, i + 70) * 4 })), C = Array.from({ length: 13 }, (_, i) => ({ d: dirOf(seed, i + 20, new THREE.Vector3()), r: i < 3 ? 0.36 + hash01(seed, i + 80) * 0.2 : 0.1 + hash01(seed, i + 80) * 0.17 })), sq = [1.16 + hash01(seed, 91) * 0.24, 0.76 + hash01(seed, 92) * 0.16, 0.84 + hash01(seed, 93) * 0.16];
  const wave = (d: THREE.Vector3, f: number, o: number) => Math.sin(d.x * f + seed + o) * Math.sin(d.y * f * 1.13 + o * 2) * Math.sin(d.z * f * 0.91 + seed * 0.5 + o);
  const at = (d: THREE.Vector3) => {
    let h = 0.94, pit = 0; for (const b of B) h += b.k * Math.exp(-(1 - d.dot(b.d)) * b.w); h += wave(d, 5, 0) * 0.1 + wave(d, 11, 1) * 0.045 + wave(d, 23, 2) * 0.016;
    for (const c of C) { const x = Math.acos(Math.max(-1, Math.min(1, d.dot(c.d)))) / c.r; if (x < 1.5) { h += x < 1 ? (x * x - 1) * 0.42 * c.r + 0.09 * c.r : 0.09 * c.r * (1 - (x - 1) / 0.5) ** 2; if (x < 1) pit = Math.max(pit, Math.min(1, (1 - x) * 2.2)); } }
    return { h, pit };
  };
  return { at, sq, wave };
}
export function rockKit(kind: RockKind, seed: number, k = new Kit(), fine = 13): Kit {
  const R = ROCK[kind]; if (kind === 'wreck') return wreck(k); const S = shape(seed), g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute;
  const put = (d: THREE.Vector3, lift = 0, out = V) => { const h = S.at(d).h + lift; return out.set(d.x * h * S.sq[0], d.y * h * S.sq[1], d.z * h * S.sq[2]); }, info = new Map<string, number>(), key = (v: THREE.Vector3) => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), done = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    D.fromBufferAttribute(p, i).normalize(); const id = key(D); let q = done.get(id);
    if (!q) {
      (Math.abs(D.y) < 0.9 ? t1.set(0, 1, 0) : t1.set(1, 0, 0)).cross(D).normalize(); t2.crossVectors(D, t1); put(D, 0, a); put(b.copy(D).addScaledVector(t1, 0.012).normalize(), 0, b); put(c.copy(D).addScaledVector(t2, 0.012).normalize(), 0, c); b.sub(a); c.sub(a); c.crossVectors(b, c).normalize(); if (c.dot(D) < 0) c.negate(); q = [a.x, a.y, a.z, c.x, c.y, c.z]; done.set(id, q);
      info.set(`${Math.fround(a.x)},${Math.fround(a.y)},${Math.fround(a.z)}`, Math.min(1, S.at(D).pit * 0.85 + Math.max(0, S.wave(D, 4, 3)) * 1.1 + Math.max(0, S.wave(D, 17, 5)) * 0.35));
    }
    p.setXYZ(i, q[0], q[1], q[2]); nor.setXYZ(i, q[3], q[4], q[5]);
  }
  const dk = new THREE.Color(R.dark); k.add(g, { c: R.color, rough: kind === 'ice' ? 0.22 : 0.94, metal: kind === 'ferrous' || kind === 'noble' ? 0.3 : 0.04, tint: (v, col) => { col.lerp(dk, info.get(`${v.x},${v.y},${v.z}`) ?? 0); } });
  // O que faz valer a viagem: veios, cristais ou placas de gelo à mostra.
  const n = kind === 'crystal' ? 34 : kind === 'noble' ? 26 : kind === 'ice' ? 12 : kind === 'ferrous' ? 14 : 10, q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) {
    const d = dirOf(seed, Math.floor(i / 4) + 40, new THREE.Vector3()).add(dirOf(seed, i + 120, D).multiplyScalar(0.34)).normalize().clone(), v = put(d, -0.03), s = 0.6 + hash01(seed, i + 200) * 0.8, o = { x: v.x, y: v.y, z: v.z }; q.setFromUnitVectors(D.set(0, 1, 0), d); e.setFromQuaternion(q);
    if (kind === 'crystal') k.add(new THREE.ConeGeometry(0.075 * s, 0.42 * s, 5), { ...o, rx: e.x, ry: e.y, rz: e.z, c: R.glow, glow: 0.8, rough: 0.08, flat: true }); else if (kind === 'ice') k.ball(0.13 * s, { ...o, d: 0, s: [1.5, 0.5, 1.2], rx: e.x, ry: e.y, rz: e.z, c: '#eefaff', rough: 0.05, glow: 0.18 }); else k.ball((kind === 'carbon' ? 0.05 : 0.075) * s, { ...o, d: 0, c: kind === 'carbon' ? '#cfd3dc' : kind === 'noble' ? R.glow! : '#d9a184', metal: 0.95, rough: 0.18, glow: kind === 'noble' ? 0.35 : 0 });
  }
  return k;
}
/** Nave antiga à deriva: casco partido, janelas apagadas e uma só luz acesa. */
function wreck(k: Kit): Kit {
  k.lathe([[0.02, -1.25], [0.2, -1.15], [0.36, -0.8], [0.42, -0.2], [0.42, 0.5], [0.34, 0.9]], 14, { rx: PI / 2, c: '#8d9aa3', metal: 0.5, rough: 0.6 }); k.lathe([[0.3, 0.88], [0.26, 0.8], [0.3, 0.2]], 14, { rx: PI / 2, c: '#2a3238' }); for (let i = 0; i < 5; i++) k.torus(0.43, 0.022, { z: -0.6 + i * 0.27, rx: 0, c: i === 2 ? '#8a4a3a' : '#5e6a72', metal: 0.5, seg: 18 });
  for (let i = 0; i < 6; i++) k.box(0.1, 0.09, 0.02, { x: 0.415, y: 0.02, z: -0.5 + i * 0.17, ry: PI / 2, c: i === 1 ? '#ffb87a' : '#151b20', glow: i === 1 ? 0.95 : 0 }); k.box(0.95, 0.035, 0.42, { x: -0.8, z: 0.05, rz: 0.12, c: '#33475c', metal: 0.4 }); k.box(0.5, 0.035, 0.42, { x: 0.68, z: 0.1, y: -0.12, rz: -0.5, c: '#33475c', metal: 0.4 }); k.pipe([[0.05, 0.4, -0.4], [0.12, 0.72, -0.5], [0.4, 0.85, -0.42]], 0.018, { c: P.steel });
  for (let i = 0; i < 5; i++) { const a = i * 1.3; k.plate([[-0.12, -0.05], [0.1, -0.09], [0.13, 0.07], [-0.04, 0.12]], 0.02, { x: Math.sin(a) * 0.3, y: Math.cos(a) * 0.3, z: 1 + (i % 3) * 0.16, rx: a, rz: a * 2, c: i % 2 ? '#8d9aa3' : '#8a4a3a', metal: 0.4 }); } return k;
}
const FOIL = '#d8b25a', CELL = '#27466e';
/** Corpo da Garra. A pinça fica para baixo, em -y. */
export function clawKit(): Kit {
  const k = new Kit(); k.cyl(0.62, 0.72, 1.1, 8, { y: -0.1, c: '#f0a03c', rough: 0.5 }); k.cyl(0.74, 0.74, 0.2, 8, { y: -0.2, c: P.dark, metal: 0.5 }); k.cyl(0.5, 0.62, 0.35, 8, { y: 1, c: '#e8ece9' }); k.box(0.62, 0.34, 0.06, { y: 0.5, z: 0.66, c: '#bfeaff', glow: 0.85, rough: 0.05 }); k.torus(0.66, 0.035, { y: 0.95, c: '#ffd9a0', glow: 0.8, seg: 8 });
  for (const s of [-1, 1]) { k.cyl(0.05, 0.05, 0.5, 6, { x: s * 0.85, y: 0.45, rz: PI / 2, c: P.steel }); for (let i = 0; i < 2; i++) k.box(0.82, 0.04, 0.9, { x: s * (1.5 + i * 0.88), y: 0.43, c: CELL, metal: 0.5, rough: 0.22 }); k.cyl(0.17, 0.17, 0.95, 10, { x: s * 0.4, z: -0.66, y: 0, c: FOIL, metal: 0.6, rough: 0.4 }); }
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.lathe([[0.1, 0.35], [0.14, 0.2], [0.26, 0]], 12, { x: Math.sin(a) * 0.34, z: Math.cos(a) * 0.34, y: 1.32, rx: PI, c: P.darker, metal: 0.5 }); } k.cyl(0.4, 0.3, 0.3, 8, { y: -0.48, c: P.dark, metal: 0.5 }); return k;
}
/** Um dedo da pinça, com a dobradiça na origem e a ponta para baixo. */
export function fingerKit(): Kit { const k = new Kit(); k.pipe([[0, 0, 0], [0, -0.35, 0.62], [0, -1.05, 0.86], [0, -1.75, 0.5]], 0.1, { c: '#e8ece9', metal: 0.4 }); k.ball(0.16, { c: '#f0a03c' }); k.ball(0.14, { y: -1.05, z: 0.86, c: '#f0a03c' }); k.cone(0.12, 0.42, 6, { y: -1.96, z: 0.42, rx: PI + 0.5, c: P.steel, metal: 0.7 }); return k; }
export function rigKit(): Kit {
  const k = new Kit(); k.cyl(0.42, 0.5, 0.7, 10, { y: 0.55, c: '#dfe9ee', metal: 0.3 }); k.cyl(0.52, 0.52, 0.16, 10, { y: 0.5, c: '#4d5670', metal: 0.5 }); k.torus(0.45, 0.04, { y: 1.12, c: '#8fe0ff', glow: 0.85, seg: 20 }); k.ball(0.3, { y: 1.28, s: [1, 0.55, 1], c: '#e6b23c' }); for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; k.pipe([[Math.sin(a) * 0.42, 0.75, Math.cos(a) * 0.42], [Math.sin(a) * 0.95, 0.8, Math.cos(a) * 0.95], [Math.sin(a) * 1.12, -0.12, Math.cos(a) * 1.12]], 0.06, { c: '#4d5670', metal: 0.5 }); k.cyl(0.15, 0.2, 0.08, 8, { x: Math.sin(a) * 1.12, z: Math.cos(a) * 1.12, y: -0.16, c: P.steel }); } k.box(1.5, 0.03, 0.6, { x: 1.15, y: 1.1, rz: 0.25, c: CELL, metal: 0.5, rough: 0.22 }); return k;
}
export function bitKit(): Kit { const k = new Kit(); k.cyl(0.13, 0.13, 0.6, 8, { y: 0, c: P.steel, metal: 0.7 }); k.cone(0.24, 0.6, 6, { rx: PI, y: -0.28, c: '#ffd9a0', metal: 0.8, rough: 0.25 }); for (let i = 0; i < 4; i++) k.box(0.3 - i * 0.05, 0.05, 0.09, { y: -0.1 - i * 0.11, ry: i * 0.9, c: '#8f9aa5', metal: 0.7 }); return k; }
