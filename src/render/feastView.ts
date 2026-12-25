import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { ShipS } from '../sim/state';
import { FEAST, FEASTS } from '../data/feasts';
import { CONTACTS, TRADE } from '../data/trade';
import type { LivingSeason } from '../data/seasons';
import { R } from '../sim/planet/planet';
import { clamp, offsetBearing, smoothstep, type V3 } from '../core/math';
import { hash01 } from '../core/rng';
import { stand, surf } from './geo';
import { Kit, PAL as P } from './models/kit';
import { cratesKit, freighterKit } from './models/heavens';
import type { ModelMat } from './models/material';
import type { Effects } from './fx/effects';
import { U } from './shared';

const A = new THREE.Vector3(), UP = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3();
const POLES = 9;
/** Enfeites de cada estação no alto dos postes e nas mesas. */
const topper: Record<LivingSeason, (k: Kit, x: number, y: number, z: number, i: number) => void> = {
  spring: (k, x, y, z, i) => { const c = ['#ff9cc2', '#ffd45e', '#fff1f8', '#c79bff'][i % 4]; for (let j = 0; j < 7; j++) k.ball(0.13, { x: x + Math.sin(j * 0.9) * 0.22, z: z + Math.cos(j * 0.9) * 0.22, y: y + (j % 2) * 0.1, d: 0, c: j % 2 ? c : '#fff1f8', glow: 0.16 }); k.ball(0.16, { x, z, y: y + 0.12, d: 1, c: '#6fae4a' }); },
  summer: (k, x, y, z, i) => { const c = ['#ffb648', '#ff7b54', '#ffe08a'][i % 3]; k.ball(0.27, { x, z, y: y + 0.24, d: 2, s: [1, 1.15, 1], c, glow: 0.95, night: true }); k.cyl(0.12, 0.12, 0.05, 8, { x, z, y: y + 0.52, c: '#8a4a3a' }); k.cyl(0.12, 0.12, 0.05, 8, { x, z, y: y - 0.08, c: '#8a4a3a' }); },
  autumn: (k, x, y, z, i) => { for (let j = 0; j < 6; j++) k.cone(0.09, 0.5, 5, { x: x + Math.sin(j) * 0.12, z: z + Math.cos(j) * 0.12, y: y - 0.05, rz: Math.sin(j) * -0.4, rx: Math.cos(j) * 0.4, c: j % 2 ? '#e8b04e' : '#c98a3a' }); k.ball(0.13, { x, z, y: y + 0.02, d: 1, c: ['#d9724a', '#a5462f'][i % 2] }); },
  winter: (k, x, y, z) => { for (let j = 0; j < 3; j++) { k.box(0.72, 0.05, 0.05, { x, z, y: y + 0.28, rz: (j * Math.PI) / 3, c: '#e6f7ff', glow: 0.95 }); k.box(0.05, 0.05, 0.72, { x, z, y: y + 0.28, rx: (j * Math.PI) / 3, c: '#e6f7ff', glow: 0.95 }); } k.ball(0.1, { x, z, y: y + 0.3, d: 1, c: '#8fe0ff', glow: 0.99 }); },
};

/** A praça em festa: varais de luz, mesas, fogueira, lanternas no céu e fogos. Tudo é montado quando a festa abre e some quando ela acaba. */
export class FeastView {
  readonly group = new THREE.Group(); private root: THREE.Group | null = null; private n = -1; private fires: THREE.Vector3[] = []; private c = new THREE.Vector3(); private lamps: { o: THREE.InstancedMesh; d: { a: number; r: number; t0: number; v: number; s: number }[] } | null = null;
  private rockets: { p: THREE.Vector3; v: THREE.Vector3; t: number; fuse: number; c: string; c2: string; kind: number }[] = []; private next = 0; private acc = 0; private grow = 0; private at: V3 | null = null;
  constructor(private sim: Sim, private mat: ModelMat, private fx: Effects) {}
  /** Som dos fogos, ligado pelo jogo. */
  heard: (k: 'rise' | 'boom') => void = () => {};
  /** Centro iluminado da praça, para a luz do chão. */
  get glow(): THREE.Vector4 | null { return this.root && this.at ? new THREE.Vector4(this.c.x, this.c.y, this.c.z, 5 * this.grow) : null; }
  private build() {
    const F = this.sim.s.feast.on!, pl = this.sim.planet, root = new THREE.Group(); this.at = F.at; stand(root, pl, F.at); root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), local = (a: number, r: number, lift = 0) => surf(pl, offsetBearing(F.at, a, r / R), lift).applyMatrix4(inv), def = FEASTS[F.k], k = new Kit(), RP = F.r + 2.9, H = 3.3, big = F.show === 'stories'; this.fires = [];
    const poles = Array.from({ length: POLES }, (_, i) => local((i / POLES) * 6.283 + 0.2, RP));
    poles.forEach((p, i) => { k.cyl(0.055, 0.085, H, 7, { x: p.x, y: p.y - 0.1, z: p.z, c: F.k === 'winter' ? '#dfe9ee' : '#8a5f3e' }); topper[F.k](k, p.x, p.y + H, p.z, i); });
    const wire = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n: number, off: number) => {
      const pts: [number, number, number][] = [], q = (u: number) => new THREE.Vector3().lerpVectors(a, b, u).add(new THREE.Vector3(0, -4 * sag * u * (1 - u), 0)); for (let i = 0; i <= 6; i++) { const v = q(i / 6); pts.push([v.x, v.y, v.z]); } k.pipe(pts, 0.012, { c: '#4a3f3a', seg: 3, len: 8 });
      for (let i = 1; i < n; i++) { const v = q(i / n), c = def.lights[(i + off) % 3]; if (F.k === 'summer' && i % 3 === 0) { k.ball(0.17, { x: v.x, y: v.y - 0.24, z: v.z, d: 1, s: [1, 1.2, 1], c, glow: 0.95 }); continue; } if (F.k !== 'winter' && i % 2) k.plate([[-0.12, 0], [0.12, 0], [0, -0.26]], 0.012, { rx: 0, ry: Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, x: v.x, y: v.y, z: v.z, c }); else k.ball(0.062, { x: v.x, y: v.y - 0.07, z: v.z, d: 1, c, glow: 0.99 }); }
    };
    const top = (i: number) => poles[i % POLES].clone().add(new THREE.Vector3(0, H - 0.12, 0)), hub = new THREE.Vector3(0, H + 2.3, 0); for (let i = 0; i < POLES; i++) { wire(top(i), top(i + 1), 0.55, 9, i); if (i % 3 === 0) wire(top(i), hub, 0.9, 12, i); } k.cyl(0.02, 0.05, 1.2, 5, { y: H + 1.5, c: '#8a5f3e' }); topper[F.k](k, 0, H + 2.3, 0, 0);
    // Mesas em arco entre a praça e a roda de gente.
    const tr = F.r - (big ? 2.4 : 1.35), T = F.menu ? (F.menu === 'rich' ? 4 : 3) : 0; for (let i = 0; i < T; i++) {
      const a = (i / T) * 6.283 + 0.9, p = local(a, tr); k.at(p.x, p.y, p.z, a, () => { k.box(2.1, 0.07, 0.72, { y: 0.72, c: '#f3ead8', rough: 0.9 }); k.box(2.14, 0.22, 0.02, { y: 0.52, z: 0.36, c: def.color, rough: 0.9 }); for (const x of [-0.85, 0.85]) k.box(0.08, 0.72, 0.5, { x, c: P.wood });
        for (let j = 0; j < 6; j++) { const x = -0.85 + j * 0.34, z = (j % 2 ? 0.16 : -0.16), y = 0.79; if (j % 3 === 0) { k.cyl(0.13, 0.09, 0.09, 10, { x, z, y, c: '#d9d2c4' }); for (let q = 0; q < 4; q++) k.ball(0.055, { x: x + Math.sin(q * 1.6) * 0.06, z: z + Math.cos(q * 1.6) * 0.06, y: y + 0.12, d: 0, c: ['#e0483c', '#f2b63d', '#8fd06a', '#b77cc9'][q] }); } else if (j % 3 === 1) { k.ball(0.12, { x, z, y: y + 0.07, d: 1, s: [1.3, 0.75, 1], c: '#c98a4a' }); } else { k.cyl(0.05, 0.055, 0.2, 8, { x, z, y, c: F.menu === 'rich' ? '#e8b04e' : '#9fd9e6', glow: F.menu === 'rich' ? 0.3 : 0.05 }); } } });
    }
    if (big) for (const a of [0]) { const p = local(a, F.r - 2.1); for (let i = 0; i < 9; i++) k.cyl(0.075, 0.1, 1.5, 6, { x: p.x + Math.sin(i * 0.698) * 0.36, z: p.z + Math.cos(i * 0.698) * 0.36, y: p.y + 0.62, rx: -Math.cos(i * 0.698) * 0.42, rz: Math.sin(i * 0.698) * 0.42, c: i % 2 ? '#5e3c26' : '#7a5232' }); for (let i = 0; i < 10; i++) k.ball(0.18, { x: p.x + Math.sin(i * 0.628) * 0.85, z: p.z + Math.cos(i * 0.628) * 0.85, y: p.y + 0.06, d: 0, c: '#8f8a84' }); k.ball(0.32, { x: p.x, y: p.y + 0.2, z: p.z, d: 1, c: '#ff7a2a', glow: 0.95 }); this.fires.push(p.clone().applyMatrix4(root.matrixWorld)); }
    if (F.k === 'autumn') for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, p = local(a, RP + 0.7); k.ball(0.32, { x: p.x, y: p.y + 0.22, z: p.z, s: [1, 0.78, 1], c: '#e07a2f', rough: 0.7 }); k.cyl(0.03, 0.05, 0.16, 5, { x: p.x, y: p.y + 0.44, z: p.z, c: '#5e7a3a' }); } if (F.k === 'winter') { const p = local(3.4, RP + 1.9); for (let i = 0; i < 4; i++) k.cone(1.25 - i * 0.27, 1.25, 9, { x: p.x, z: p.z, y: p.y + 0.4 + i * 0.75, c: '#3f7a5a', rough: 0.95 }); for (let i = 0; i < 26; i++) { const y = 0.6 + i * 0.12, r = 1.1 - i * 0.036; k.ball(0.07, { x: p.x + Math.sin(i * 1.9) * r, z: p.z + Math.cos(i * 1.9) * r, y: p.y + y, d: 1, c: def.lights[i % 3], glow: 0.99 }); } k.ball(0.2, { x: p.x, z: p.z, y: p.y + 4.05, d: 0, c: '#fff6c8', glow: 0.99 }); }
    const m = new THREE.Mesh(k.geo(), this.mat); m.castShadow = true; m.receiveShadow = true; root.add(m); this.group.add(root); this.root = root; surf(pl, F.at, 1.6).toArray().forEach((v, i) => this.c.setComponent(i, v)); this.grow = 0.02;
    if (F.k === 'summer') { const g = new Kit().ball(0.34, { d: 1, s: [1, 1.25, 1], c: '#ffb648', glow: 0.98 }).geo(), n = 46, im = new THREE.InstancedMesh(g, this.mat, n); im.frustumCulled = false; this.lamps = { o: im, d: Array.from({ length: n }, (_, i) => ({ a: hash01(i, 1) * 6.283, r: 2 + hash01(i, 2) * (F.r + 4), t0: FEAST.gather + 6 + hash01(i, 3) * (FEAST.secs - 60), v: 0.5 + hash01(i, 4) * 0.35, s: 0.7 + hash01(i, 5) * 0.5 })) }; this.group.add(im); }
  }
  private clear() { if (this.root) { this.group.remove(this.root); (this.root.children[0] as THREE.Mesh).geometry.dispose(); this.root = null; } if (this.lamps) { this.group.remove(this.lamps.o); this.lamps.o.geometry.dispose(); this.lamps.o.dispose(); this.lamps = null; } this.at = null; }
  update(dt: number, time: number, dist: number) {
    const F = this.sim.s.feast, on = F.on; if (!on) { if (this.root) { this.grow -= dt * 0.8; this.root.scale.setScalar(Math.max(0.001, this.grow)); if (this.grow <= 0) this.clear(); } this.blast(dt); return; }
    if (!this.root || this.n !== F.n) { this.clear(); this.n = F.n; this.build(); } this.grow = Math.min(1, this.grow + dt * 0.7); this.root!.scale.setScalar(smoothstep(0, 1, this.grow)); const pt = this.fx.pt, near = dist < 170, k = on.k, up = UP.copy(this.c).normalize();
    this.acc += dt; if (near && this.acc > 0.09) {
      this.acc = 0; const spot = () => surf(this.sim.planet, offsetBearing(on.at, Math.random() * 6.283, (Math.random() * (on.r + 4)) / R), 0.4 + Math.random() * 5.5);
      if (k === 'spring') pt.emit({ p: spot(), v: V.copy(up).multiplyScalar(-0.35), c: Math.random() < 0.5 ? '#ffb3cf' : '#fff1f8', add: 0, a: 0.95, n: 2, j: 0.5, size: 0.075, life: 4.5, swirl: 0.7 }); else if (k === 'autumn') pt.emit({ p: spot(), v: V.copy(up).multiplyScalar(-0.5), c: ['#e8a03c', '#d9724a', '#c9b04a'][Math.floor(Math.random() * 3)], add: 0, a: 0.95, n: 2, j: 0.6, size: 0.095, life: 4, swirl: 0.9 }); else if (k === 'winter') pt.emit({ p: spot(), v: V.copy(up).multiplyScalar(-0.25), c: '#e6f7ff', n: 2, j: 0.3, size: 0.07, life: 4 }); else pt.emit({ p: spot(), v: V.copy(up).multiplyScalar(0.4), c: '#ffcf7a', n: 1, j: 0.4, size: 0.07, life: 3 });
      if (on.show === 'dance' && on.t > FEAST.gather) pt.emit({ p: spot(), v: V.copy(up).multiplyScalar(0.8), c: FEASTS[k].lights[Math.floor(Math.random() * 3)], n: 1, j: 0.3, size: 0.1, life: 2.4, swirl: 1.6 });
    }
    for (const f of this.fires) { const n = Math.min(6, Math.ceil(dt * 90)); pt.emit({ p: A.copy(f).addScaledVector(up, 0.5), v: V.copy(up).multiplyScalar(2.6), c: '#ff9a3c', n, r: 0.32, j: 0.5, size: 0.42, grow: -0.5, life: 0.75 }); pt.emit({ p: A, v: V.multiplyScalar(0.8), c: '#ffd47a', n: Math.ceil(n / 2), r: 0.2, j: 0.4, size: 0.24, life: 0.6 }); if (Math.random() < dt * 9) pt.emit({ p: A.addScaledVector(up, 1), v: V.copy(up).multiplyScalar(2.2), c: '#ffb35c', n: 2, r: 0.3, j: 1, size: 0.06, life: 2.4, swirl: 1.4 }); }
    if (this.lamps) { const L = this.lamps, m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up); L.d.forEach((d, i) => { const t = on.t - d.t0, y = t < 0 ? -9 : 1.5 + t * d.v + t * t * 0.012, s = t < 0 || y > 44 ? 0.0001 : d.s * smoothstep(0, 1.5, t) * (1 - smoothstep(30, 44, y)); A.copy(surf(this.sim.planet, offsetBearing(on.at, d.a + Math.sin(t * 0.1 + i) * 0.2, (d.r + t * 0.05) / R), Math.max(0, y))); L.o.setMatrixAt(i, m.compose(A, q, W.setScalar(s))); }); L.o.instanceMatrix.needsUpdate = true; }
    if (on.show === 'sparks' && on.t > FEAST.secs - FEAST.show && on.t < FEAST.secs - 3 && dt > 0) { this.next -= dt; if (this.next <= 0) { this.next = 0.35 + Math.random() * 0.9; const last = on.t > FEAST.secs - 10; if (last) this.next *= 0.35; this.launch(on.at, FEASTS[k].lights); } }
    this.blast(dt); void time;
  }
  private launch(at: V3, c: string[]) { const p = surf(this.sim.planet, offsetBearing(at, Math.random() * 6.283, (10 + Math.random() * 8) / R), 0.3), up = p.clone().normalize(), side = new THREE.Vector3().randomDirection().multiplyScalar(1.6), all = [...c, '#7ef5d0', '#ff7b9c', '#fff3c4']; this.rockets.push({ p, v: up.multiplyScalar(15 + Math.random() * 5).add(side), t: 0, fuse: 1.15 + Math.random() * 0.5, c: all[Math.floor(Math.random() * all.length)], c2: all[Math.floor(Math.random() * all.length)], kind: Math.floor(Math.random() * 4) }); this.heard('rise'); }
  private blast(dt: number) {
    const pt = this.fx.pt; for (const r of [...this.rockets]) {
      r.t += dt; r.p.addScaledVector(r.v, dt); UP.copy(r.p).normalize(); r.v.addScaledVector(UP, -7 * dt); pt.emit({ p: r.p, c: '#ffd9a0', n: 2, j: 0.4, size: 0.16, life: 0.5 }); if (r.t < r.fuse) continue; this.rockets.splice(this.rockets.indexOf(r), 1);
      const ring = r.kind === 1, n = 90, X = new THREE.Vector3().crossVectors(UP, W.set(0.3, 0.8, 0.5)).normalize(), Z = new THREE.Vector3().crossVectors(UP, X); for (let i = 0; i < n; i++) { if (ring) { const a = (i / n) * 6.283; V.copy(X).multiplyScalar(Math.cos(a) * 8.5).addScaledVector(Z, Math.sin(a) * 8.5); } else V.randomDirection().multiplyScalar(r.kind === 2 ? 5 + Math.random() * 5 : 8); pt.emit({ p: r.p, v: V, c: i % 3 ? r.c : r.c2, a: 1, g: r.kind === 3 ? -4.4 : -2.4, size: r.kind === 3 ? 0.27 : 0.32, life: r.kind === 3 ? 2.6 : 1.7, soft: 1.3 }); } pt.emit({ p: r.p, c: '#ffffff', n: 6, j: 1, size: 1.6, life: 0.3 }); this.fx.onFlash(0.05, r.c); this.heard('boom');
    }
  }
}

/** Cargueiros das outras colônias: descem ao lado da antena, descarregam e vão embora. */
export class FreightView {
  readonly group = new THREE.Group(); readonly list = new Map<number, { x: ShipS; o: THREE.Group; crates: THREE.Mesh; hit: boolean; t: number }>(); private geo = new Map<string, THREE.BufferGeometry>(); private acc = 0;
  constructor(private sim: Sim, private mat: ModelMat, private fx: Effects) {}
  update(dt: number) {
    const live = new Set<number>(), pt = this.fx.pt; this.acc += dt; const puff = this.acc > 0.04; if (puff) this.acc = 0;
    for (const x of this.sim.s.trade.ships) {
      if (x.ph === 'come' || !x.dir) continue; live.add(x.id); let v = this.list.get(x.id); const col = CONTACTS[x.who].color;
      if (!v) { const g = (k: string, f: () => Kit) => { let q = this.geo.get(k); if (!q) this.geo.set(k, (q = f().geo())); return q; }, o = new THREE.Group(), body = new THREE.Mesh(g('f' + x.who, () => freighterKit(col)), this.mat), crates = new THREE.Mesh(g('c' + x.who, () => cratesKit(col)), this.mat); body.castShadow = crates.castShadow = body.receiveShadow = true; crates.position.set(2.6, 0, 1.9); o.add(body, crates); o.scale.setScalar(0.82); stand(o, this.sim.planet, x.dir, hash01(x.id, 3) * 6.28); this.group.add(o); v = { x, o, crates, hit: x.ph === 'here' && x.t < TRADE.stay - 6, t: x.t }; this.list.set(x.id, v); }
      v.t = Math.abs(v.t - x.t) > 1.5 ? x.t : v.t + (x.t - v.t) * Math.min(1, dt * 6 + 0.02); const down = x.ph === 'here' ? clamp((TRADE.stay - v.t) / 6) : 1, out = x.ph === 'go' ? 9 - v.t : 0, h = 90 * (1 - down) ** 2.2 + Math.max(0, out - 0.6) ** 2.2 * 1.6; UP.set(x.dir.x, x.dir.y, x.dir.z); const g = R + this.sim.planet.heightAt(x.dir); v.o.position.copy(UP).multiplyScalar(g + h); v.crates.visible = down >= 1 && !out && v.t < TRADE.stay - 8; const burn = down < 1 || out > 0;
      if (burn && puff) { for (const px of [-1.6, 1.6]) for (const pz of [-1.23, 1.23]) { A.set(px, 0.6, pz).applyQuaternion(v.o.quaternion).add(v.o.position); pt.emit({ p: A, v: V.copy(UP).multiplyScalar(-8), c: '#9fe4ff', n: 1, r: 0.1, j: 0.4, size: 0.42, grow: 0.3, life: 0.24 }); } if (h < 11) for (let i = 0; i < 4; i++) this.fx.at(offsetBearing(x.dir, Math.random() * 6.28, (1.5 + Math.random() * 2.5) / R), 0.25, { c: U.uDust.value, add: 0, a: 0.32, n: 1, j: 2.4, up: 0.4, size: 0.8, grow: 2, life: 1.7, soft: 1 }); }
      if (!v.hit && down >= 1) { v.hit = true; this.fx.onShake(0.25, v.o.position); this.fx.wave(x.dir, 6, 0.8, col, 0.3); }
    }
    for (const [id, v] of this.list) if (!live.has(id)) { this.group.remove(v.o); this.list.delete(id); }
  }
}
