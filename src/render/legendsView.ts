import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { LegendS } from '../sim/state';
import { LEGEND, type LegendId } from '../data/legends';
import { R } from '../sim/planet/planet';
import { hash01 } from '../core/rng';
import { surf, stand, face } from './geo';
import { patch, U } from './shared';
import { beast, type Beast } from './models/legendModels';
import { Blades } from './models/organic';
import { modelMaterial, type ModelMat } from './models/material';
import type { Particles } from './fx/particles';

const up = new THREE.Vector3(), F = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3();
export interface LV { l: LegendS; b: Beast; o: THREE.Group; pos: THREE.Vector3; fwd: THREE.Vector3; ph: number; speed: number; lie: number; bow: number; bank: number; joy: number; leap: number; spout: number; alt: number; first: boolean; t: number; steps: THREE.Mesh[]; key: string; out: boolean }
/** Pontos onde os passos de cada uma fazem brotar vida, na cor dela. */
const PATCH: Record<LegendId, { c: string[]; leaf: [string, string]; heart: string; glow: number }> = {
  turtle: { c: ['#ffb52e', '#f4f7ff', '#ff6f9c'], leaf: ['#3f7f34', '#a9d86a'], heart: '#ffb347', glow: 0.25 }, stag: { c: ['#6fc8ff', '#f4f7ff', '#a98cff'], leaf: ['#3f8f6a', '#a9e8c0'], heart: '#8fdcff', glow: 0.6 }, lion: { c: ['#ffd257', '#ff9a45', '#ff7a4a'], leaf: ['#6a8f34', '#d8d86a'], heart: '#fff1b8', glow: 0.5 },
  fox: { c: ['#4fffc0', '#7fb0ff', '#c98aff'], leaf: ['#3f8f8a', '#b8fff0'], heart: '#ffffff', glow: 0.75 }, whale: { c: ['#ffffff'], leaf: ['#3f7f34', '#a9d86a'], heart: '#ffffff', glow: 0.3 }, bird: { c: ['#ffffff'], leaf: ['#3f7f34', '#a9d86a'], heart: '#ffffff', glow: 0.3 },
};
function patchGeo(id: LegendId): THREE.BufferGeometry {
  const b = new Blades(), p = PATCH[id]; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 1.7, x = Math.sin(a) * r, z = Math.cos(a) * r, h = hash01(i, 3); for (let j = 0; j < 3; j++) b.add([x + (hash01(i, j) - 0.5) * 0.24, -0.06, z + (hash01(j, i) - 0.5) * 0.24], [(hash01(i, j + 5) - 0.5) * 0.9, 1, (hash01(i, j + 9) - 0.5) * 0.9], [Math.sin(a), 0.2, Math.cos(a)], 0.24 + h * 0.2, 0.06, { c0: p.leaf[0], c1: p.leaf[1], bend: 0.7, seg: 3, sway: 0.05 }); if (i % 2 === 0) { const y = 0.2 + h * 0.18; b.add([x, -0.05, z], [0, 1, 0], [0, 0, 1], y + 0.05, 0.025, { c0: p.leaf[0], c1: p.leaf[1], seg: 2 }); b.flower([x, y, z], [Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3], 0.15, p.c[(i / 2) % p.c.length], { heart: p.heart, glow: p.glow }); } } return b.geo();
}
/** Animais lendários: um corpo articulado para cada, com passo, descanso, mergulho e voo próprios. */
export class LegendsView {
  readonly group = new THREE.Group(); readonly list = new Map<LegendId, LV>(); private eyes: ModelMat = modelMaterial(); private bed: THREE.MeshStandardMaterial; private geo = new Map<LegendId, THREE.BufferGeometry>();
  constructor(private sim: Sim) {
    this.bed = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), { vPars: 'attribute vec3 pbr; attribute vec2 sway; varying vec3 vPbr; uniform float uTime, uWind;', vMain: 'vPbr = pbr; transformed.x += sin(uTime * 1.6 + sway.y) * sway.x * (0.6 + uWind);', fPars: 'varying vec3 vPbr; uniform float uTime, uNight;', fEmissive: 'totalEmissiveRadiance += vColor.rgb * vPbr.z * (0.3 + 1.5 * uNight);', key: 'legbed' }) as THREE.MeshStandardMaterial;
  }
  private make(l: LegendS): LV {
    const b = beast(l.id, this.sim.def.id, this.eyes), o = new THREE.Group(); o.add(b.rig.mesh); o.scale.setScalar(b.scale); this.group.add(o);
    return { l, b, o, pos: new THREE.Vector3(), fwd: new THREE.Vector3(1, 0, 0), ph: 0, speed: 0, lie: 0, bow: 0, bank: 0, joy: 0, leap: -1, spout: 5, alt: l.alt, first: true, t: hash01(l.id.length, 7) * 20, steps: [], key: '', out: false };
  }
  update(dt: number, time: number, dist: number, cam: THREE.Vector3, pt: Particles, q: number) {
    const sim = this.sim, live = new Set<LegendId>(); let built = false;
    for (const l of sim.s.legends) {
      live.add(l.id); let v = this.list.get(l.id); if (v && v.l !== l) v.l = l; if (!v) { if (built) continue; built = true; v = this.make(l); this.list.set(l.id, v); } // no máximo um corpo novo por quadro
      const d = LEGEND[l.id], P = sim.planet, c = P.grid.cellAt(l.pos), lv = d.realm === 'sea' ? P.h[c] + Math.max(0, P.depth(c, sim.s.env.hydro / 100)) : 0; v.t += dt; if (d.realm === 'sea') A.set(l.pos.x, l.pos.y, l.pos.z).multiplyScalar(R + lv); else A.copy(surf(P, l.pos, 0));
      const jump = v.first || A.distanceTo(v.pos) > 30, px = v.pos.x, py = v.pos.y, pz = v.pos.z, k = jump ? 1 : 1 - Math.exp(-dt * (d.realm === 'sky' ? 5 : 6)); if (d.realm === 'sea' && !jump) { const r0 = v.pos.length(), r1 = A.length(); v.pos.lerp(A, k).normalize().multiplyScalar(r0 + (r1 - r0) * Math.min(1, dt * 0.8)); } else v.pos.lerp(A, k);
      if (jump) { v.fwd.set(l.fwd.x, l.fwd.y, l.fwd.z); v.alt = l.alt; v.speed = 0; } const mv = dt > 0 && !jump ? Math.hypot(v.pos.x - px, v.pos.y - py, v.pos.z - pz) / dt : 0; v.speed += (mv - v.speed) * Math.min(1, dt * 5); v.first = false;
      up.copy(v.pos).normalize(); F.set(l.fwd.x, l.fwd.y, l.fwd.z); B.crossVectors(v.fwd, F); const turn = B.dot(up); v.fwd.lerp(F, 1 - Math.exp(-dt * (d.realm === 'land' ? 2.2 : 1.6))); if (v.fwd.lengthSq() < 1e-3) v.fwd.copy(F); v.fwd.addScaledVector(up, -v.fwd.dot(up)).normalize(); v.bank += (turn - v.bank) * Math.min(1, dt * 1.6); v.alt += (l.alt - v.alt) * Math.min(1, dt * 4);
      const met = l.phase === 'greet'; v.joy += ((met ? 1 : 0) - v.joy) * Math.min(1, dt * 1.2); v.b.u.forEach((u) => (u.uJoy.value = v!.joy)); v.o.position.copy(v.pos); v.o.visible = dist < 260 || v.o.position.distanceTo(cam) < 260;
      if (!v.o.visible) continue; if (d.realm === 'land') this.walk(v, dt, time); else if (d.realm === 'sea') this.swim(v, dt, time, pt, q); else this.fly(v, dt, time); face(v.o, up, v.fwd); if (d.realm === 'sea') v.o.rotateX(v.lie); if (d.realm !== 'land') v.o.rotateZ(-v.bank * (d.realm === 'sky' ? 0.85 : 0.25));
      this.motes(v, dt, dist, pt, q); if (d.realm === 'land') this.trail(v);
    }
    for (const [id, v] of this.list) if (!live.has(id)) { this.group.remove(v.o); v.steps.forEach((s) => this.group.remove(s)); this.list.delete(id); }
  }
  /** Passo de quatro patas; parada, ela pasta, olha em volta ou se deita à noite. */
  private walk(v: LV, dt: number, time: number) {
    const b = v.b.rig.bones, l = v.l, sc = v.b.scale, T = l.id === 'turtle', stride = T ? 2.4 : l.id === 'fox' ? 1.9 : 2.7, go = Math.min(1, v.speed / (T ? 1.2 : 1.8)); v.ph += ((v.speed * dt) / (stride * sc)) * 6.283; const p = v.ph, s = Math.sin, br = s(time * 1.3), rest = l.phase === 'rest', night = this.sim.daylight <= 0;
    v.lie += ((rest && night && !T ? 1 : rest && night ? 0.8 : 0) - v.lie) * Math.min(1, dt * 0.9); const graze = rest && !night && s(v.t * 0.21) > -0.1 && l.id !== 'lion' ? 1 : 0, met = l.phase === 'greet'; v.bow += ((met ? 1 : graze ? 1.75 : 0) - v.bow) * Math.min(1, dt * 1.1); const L = v.lie, W = v.bow;
    if (T) {
      const a = 0.42 * go; for (const [u, o] of [[4, 0], [10, 0.6], [6, Math.PI], [8, Math.PI + 0.6]] as const) { b[u].rotation.set(-s(p + o) * a - L * 0.15, s(p + o) * a * 0.7 * (u === 4 || u === 8 ? -1 : 1), 0); b[u + 1].rotation.x = Math.max(0, Math.cos(p + o)) * -0.4 * go; b[u + 1].position.y = v.b.rig.rest[u + 1].y - v.b.rig.rest[u].y + Math.max(0, Math.cos(p + o)) * 0.22 * go; }
      b[0].position.y = 1.9 + br * 0.03 + Math.abs(s(p)) * 0.06 * go - L * 0.42; b[0].rotation.set(0, 0, s(p) * 0.035 * go); b[1].rotation.set(0.04 * br + W * 0.12 - s(time * 0.23) * 0.1 + L * 0.22, s(time * 0.31) * 0.24 * (1 - go * 0.6), 0); b[2].rotation.set(W * 0.16 + s(time * 0.4) * 0.09 - 0.04, s(time * 0.31 + 0.6) * 0.3 * (1 - go * 0.5) + (met ? 0.12 * s(time * 0.9) : 0), met ? 0.1 * s(time * 0.7) : 0); b[3].rotation.set(0, s(time * 0.8) * 0.3, 0); return;
    }
    const a = 0.46 * go, fox = l.id === 'fox', H = v.b.rig.rest; for (const [u, o, hind] of [[4, 0, 0], [10, 0.5, 1], [6, Math.PI, 0], [8, Math.PI + 0.5, 1]] as const) { const sw = Math.max(0, Math.cos(p + o)); b[u].rotation.x = -s(p + o) * a * (hind ? 0.85 : 1) - sw * 0.16 * go + (hind ? -0.98 * L : 0.62 * L); b[u].rotation.z = 0; b[u + 1].rotation.x = (hind ? -0.22 * sw : 0.95 * sw) * go + (hind ? -0.62 * L : -2.05 * L); }
    const h0 = H[0].y, fall = l.id === 'stag' ? 1.42 : l.id === 'lion' ? 1.12 : 0.6; b[0].position.y = h0 + br * 0.012 + Math.abs(s(p)) * 0.045 * go - L * fall; b[0].rotation.set(met && fox ? 0.12 * W : 0, 0, s(p) * 0.02 * go); b[1].rotation.set(-0.02 * br, s(p) * 0.035 * go, 0);
    const look = s(time * 0.37 + 1) * 0.5 * (1 - Math.min(1, W)) * (1 - go * 0.7) + s(time * 0.9) * 0.05;
    // A corça-luz abaixa o pescoço para pastar; a reverência é a mesma, só mais rasa.
    const nk = l.id === 'stag' ? 0.92 : fox ? 0.62 : 0.3; b[2].rotation.set(nk * Math.min(1.75, W) * (W > 1 ? 0.98 : 0.62) + s(p * 2) * 0.04 * go + br * 0.012 + (L ? L * (fox ? 0.5 : -0.05) : 0), look * 0.5, 0); b[3].rotation.set((met ? 0.2 : W * 0.12) + s(p * 2 + 0.6) * 0.03 * go + (L && fox ? 0.45 * L : 0), look * 0.6, (met ? 0.16 * s(time * 0.8) : s(time * 0.29) * 0.06)); b[12].rotation.set((fox ? 0.0 : 0.12 * s(time * 0.9)) - 0.12 * go * (fox ? 1 : 0) + (fox ? L * 0.35 : L * 0.3), s(time * (fox ? 0.7 : 1.15)) * (fox ? 0.14 : 0.32) + s(p) * 0.08 * go, 0);
  }
  /** Nado ondulado, esguicho e, de vez em quando, um salto inteiro para fora d'água. */
  private swim(v: LV, dt: number, time: number, pt: Particles, q: number) {
    const b = v.b.rig.bones, s = Math.sin, sc = v.b.scale, go = Math.min(1, v.speed / 3), l = v.l, met = l.phase === 'greet' || (l.phase === 'come' && !l.to); v.spout -= dt; const roll = s(time * 0.35) * 0.06;
    if (v.leap < 0 && !met && go > 0.6 && dt > 0 && Math.random() < dt / 26) v.leap = 0; let y = -1.15 + s(time * 0.55) * 0.55, pit = -Math.cos(time * 0.55) * 0.1;
    if (v.leap >= 0) { v.leap += dt / 3.4; const k = v.leap, sub = k < 0.22 ? k / 0.22 : 1, u = Math.max(0, (k - 0.22) / 0.78); y = k < 0.22 ? -1.15 - sub * 3.4 : -4.55 + s(u * Math.PI) * 11.2; pit = k < 0.22 ? 0.5 * s(sub * Math.PI) : -Math.cos(u * Math.PI) * 0.95; const out = y > -0.6; if (out !== v.out) { v.out = out; this.splash(v, pt, q, out ? 1 : 1.7); } if (k >= 1) { v.leap = -1; v.out = false; } }
    v.bow += ((met ? 1 : 0) - v.bow) * Math.min(1, dt * 0.7); y += v.bow * (1.5 - y * 0.6 - 0.9); pit += v.bow * (-0.42 - pit); v.o.position.addScaledVector(up, y); v.lie = pit;
    const w = time * (1.1 + go * 0.8), A0 = 0.05 + go * 0.11; b[0].rotation.set(s(w) * A0 * 0.35, 0, roll + (v.leap >= 0.22 ? (v.leap - 0.22) * 1.6 * (1 - v.leap) : 0)); b[6].rotation.set(-s(w + 0.5) * A0 * 0.5, s(time * 0.3) * 0.08 + v.bow * s(time * 0.6) * 0.18, 0); b[1].rotation.set(s(w - 0.9) * A0, v.bank * -0.3, 0); b[2].rotation.set(s(w - 1.8) * A0 * 1.7, v.bank * -0.3, 0); b[3].rotation.set(s(w - 2.6) * A0 * 2.6, 0, 0);
    const fin = v.bow > 0.4 ? s(time * 2.1) * 0.5 - 0.55 : 0; b[4].rotation.set(0, s(w * 0.5) * 0.14, s(w * 0.5 + 0.7) * 0.2 + (v.leap >= 0 ? -0.35 : 0)); b[5].rotation.set(0, -s(w * 0.5) * 0.14, -s(w * 0.5 + 0.7) * 0.2 + (v.leap >= 0 ? 0.35 : 0) - fin);
    if (v.spout <= 0 && y > -1.3 && v.leap < 0) { v.spout = met ? 4.5 : 9 + Math.random() * 8; A.copy(v.pos).addScaledVector(up, y + 1.75 * sc).addScaledVector(v.fwd, 3.1 * sc); pt.emit({ p: A, v: B.copy(up).multiplyScalar(8.5), c: '#eefaff', add: 0, a: 0.6, n: Math.round(30 * q), r: 0.18, j: 1, g: -7, size: 0.3, grow: 2.4, life: 1.9 }); pt.emit({ p: A, v: B.copy(up).multiplyScalar(6), c: v.b.glow, n: Math.round(14 * q), r: 0.2, j: 1.4, g: -5, size: 0.1, life: 1.8 }); }
    if (dt > 0 && go > 0.5 && y > -1.5 && v.leap < 0 && Math.random() < dt * 14 * q) { A.copy(v.pos).addScaledVector(v.fwd, (Math.random() * 9 - 6) * sc).addScaledVector(S.crossVectors(up, v.fwd), (Math.random() - 0.5) * 3.4 * sc).addScaledVector(up, 0.1); pt.emit({ p: A, c: '#eaf8fb', add: 0, a: 0.4, n: 1, r: 0.3, j: 0.3, size: 0.5, grow: 2.2, life: 2 }); }
  }
  private splash(v: LV, pt: Particles, q: number, k: number) { S.crossVectors(up, v.fwd); for (let i = 0; i < 46 * q; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 2.4; A.copy(v.pos).addScaledVector(S, Math.sin(a) * r).addScaledVector(v.fwd, Math.cos(a) * r * 1.5 + (k > 1 ? 3 : 0)).addScaledVector(up, 0.2); V.copy(up).multiplyScalar(4 + Math.random() * 5 * k).addScaledVector(S, Math.sin(a) * 2.4).addScaledVector(v.fwd, Math.cos(a) * 2.4); pt.emit({ p: A, v: V, c: i % 5 ? '#ffffff' : v.b.glow, add: i % 5 ? 0 : 1, a: 0.75, n: 1, j: 0.8, g: -9, size: i % 3 ? 0.14 : 0.45, grow: i % 3 ? 0 : 2, life: 1.5 }); } }
  /** Voo largo: batidas longas, planeio, inclinação nas curvas e, no encontro, a cauda aberta em leque. */
  private fly(v: LV, dt: number, time: number) {
    const b = v.b.rig.bones, s = Math.sin, low = Math.max(0, 1 - v.alt / 6), cyc = (v.t * 0.085) % 1, flap = Math.max(low, cyc < 0.42 ? s((cyc / 0.42) * Math.PI) : 0.06), w = low > 0.5 ? 3 : 3.6; v.ph += dt * w * (0.35 + flap * 0.8); const p = v.ph; v.bow += (low - v.bow) * Math.min(1, dt * 1.5);
    v.o.position.addScaledVector(up, v.alt + 3.3 * v.bow - s(p) * 0.3 * flap + 0.4); b[0].rotation.set(-0.62 * v.bow + s(p) * 0.03 * flap, 0, 0); b[1].rotation.set(0.42 * v.bow - s(p + 0.4) * 0.05, s(time * 0.4) * 0.12, 0); b[2].rotation.set(0.38 * v.bow + 0.06 * s(p), s(time * 0.4 + 0.4) * 0.2, v.joy * 0.15 * s(time * 0.9));
    const i = (s(p) * 0.62 + 0.08) * flap + 0.1 + v.bow * 0.12, o = s(p - 0.85) * 0.72 * flap + 0.07; b[3].rotation.set(0, -0.12 * v.bow, i); b[4].rotation.set(0, 0, o); b[5].rotation.set(0, 0.12 * v.bow, -i); b[6].rotation.set(0, 0, -o); v.lie = 0; const u = v.b.tail?.userData.u; if (u) u.uFold.value = v.bow * 0.85;
  }
  /** Luzes que acompanham cada uma: pétalas, brasas mansas, aurora. */
  private motes(v: LV, dt: number, dist: number, pt: Particles, q: number) {
    if (dt <= 0 || dist > 150 || Math.random() > dt * (7 + v.joy * 40) * q) return; const id = v.l.id, sc = v.b.scale, r = v.b.r; S.crossVectors(up, v.fwd); const a = Math.random() * 6.283, y = id === 'bird' ? (Math.random() - 0.5) * 2 : id === 'whale' ? 0.8 + Math.random() : Math.random() * v.b.h; A.copy(v.o.position).addScaledVector(S, Math.sin(a) * r * 0.5).addScaledVector(v.fwd, Math.cos(a) * r * (id === 'bird' ? 1.6 : 0.7) - (id === 'bird' || id === 'fox' ? r * 0.8 : 0)).addScaledVector(up, y * (sc > 1.4 ? 1 : 0.8));
    const c = id === 'fox' ? ['#5affc0', '#6fb8ff', '#c98aff'][Math.floor(Math.random() * 3)] : v.b.glow, day = 1 - U.uNight.value; pt.emit({ p: A, v: B.copy(up).multiplyScalar(id === 'bird' ? -0.4 : 0.35 + v.joy * 0.6), c, a: 0.55 + 0.4 * (1 - day), n: 1 + Math.round(v.joy), r: 0.5, j: 0.35, size: 0.1 + v.joy * 0.05, life: 3.2, swirl: 0.6 });
  }
  private trail(v: LV) {
    const t = v.l.trail, key = `${t.length}:${t[t.length - 1]?.x.toFixed(4)}`; if (key !== v.key) { v.key = key; let g = this.geo.get(v.l.id); if (!g) this.geo.set(v.l.id, (g = patchGeo(v.l.id))); const keep = new Map(v.steps.map((m) => [m.userData.k as string, m])), next: THREE.Mesh[] = []; t.forEach((d) => { const k = `${d.x.toFixed(4)},${d.z.toFixed(4)}`; let m = keep.get(k); if (m) keep.delete(k); else { m = new THREE.Mesh(g, this.bed); m.receiveShadow = true; m.userData.k = k; m.userData.g = 0; stand(m, this.sim.planet, d, d.x * 90); m.scale.setScalar(0.001); this.group.add(m); } next.push(m); }); for (const m of keep.values()) this.group.remove(m); v.steps = next; }
    v.steps.forEach((m) => { if (m.userData.g < 1) { m.userData.g = Math.min(1, m.userData.g + 0.01); const k = m.userData.g; m.scale.setScalar(Math.max(0.001, 1.25 * (1 - (1 - k) ** 3))); } });
  }
  targets(): { id: LegendId; p: THREE.Vector3; r: number }[] { const o: { id: LegendId; p: THREE.Vector3; r: number }[] = []; for (const [id, v] of this.list) if (v.o.visible) { up.copy(v.pos).normalize(); o.push({ id, p: v.o.position.clone().addScaledVector(up, LEGEND[id].realm === 'land' ? v.b.h * 0.5 : 0), r: v.b.r }); } return o; }
  at(id: LegendId): THREE.Vector3 | null { return this.list.get(id)?.o.position ?? null; }
}
