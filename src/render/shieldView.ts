import * as THREE from 'three';
import { angle, type V3 } from '../core/math';
import { SHIELD } from '../data/shield';
import { R } from '../sim/planet/planet';
import type { Sim } from '../sim/sim';
import type { Building } from '../sim/state';
import { domeHeight, fieldAt, fieldOf, fields, type Field } from '../sim/systems/shield';
import { smoothstep } from '../core/math';
import { U } from './shared';

const DANGER = new Set(['sandstorm', 'lightning', 'acid', 'meteors', 'eruption', 'blizzard', 'flare']);
const VERT = /* glsl */`attribute float aF; attribute vec2 aP; varying vec3 vN, vV, vW, vU; varying float vF; varying vec2 vP;
void main() { vec3 up = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vU = normalize(normalMatrix * up); vV = normalize(-mv.xyz); vF = aF; vP = aP; vW = position; gl_Position = projectionMatrix * mv; }`;
const FRAG = /* glsl */`varying vec3 vN, vV, vW, vU; varying float vF; varying vec2 vP; uniform float k, t, uPow; uniform vec3 uC; uniform vec4 uHit[4];
float hex(vec2 p) { vec2 s = vec2(1.0, 1.732); vec4 c = floor(vec4(p, p - vec2(0.5, 0.866)) / s.xyxy) + 0.5, h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s + vec2(0.0, 0.0)); vec2 q = abs(dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw); return max(dot(q, s * 0.5), q.x); }
void main() {
  vec3 n = normalize(vN); float up = abs(dot(n, normalize(vU))), f = pow(max(1.0 - abs(dot(n, normalize(vV))), 0.0), 2.2);
  float w = fwidth(vP.x) + fwidth(vP.y), h = smoothstep(0.47 - w * 0.6, 0.5, hex(vP)) * smoothstep(0.12, 0.55, up) * (1.0 - smoothstep(0.1, 0.4, w));
  float ring = smoothstep(0.55, 0.0, abs(fract(vF * 0.045 - t * 0.11) - 0.5) * 9.0), rim = smoothstep(1.1, 0.0, vF);
  float a = f * 0.36 + h * (0.05 + 0.05 * sin(t * 1.7 + vF * 0.22)) + ring * 0.035 + rim * 0.34; vec3 c = uC * a * uPow;
  for (int i = 0; i < 4; i++) if (uHit[i].w > 0.0) { float d = distance(vW, uHit[i].xyz), e = 1.0 - uHit[i].w, r = e * 26.0; c += vec3(0.65, 0.9, 1.0) * (smoothstep(2.6, 0.0, abs(d - r)) * uHit[i].w * 0.9 + smoothstep(7.0, 0.0, d) * uHit[i].w * uHit[i].w * 0.8) * (0.6 + h * 5.0); }
  gl_FragColor = vec4(c * k, 1.0);
}`;
type Dome = { key: string; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; on: boolean };

/** Casca única sobre a área do campo: a mesma conta que protege desenha, então não há emenda entre as torres. */
export function domeGeometry(sim: Sim, f: Field): THREE.BufferGeometry {
  const P = sim.planet, at = f.at, ax = Math.abs(at.y) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), unit = (a: V3): V3 => { const l = Math.hypot(a.x, a.y, a.z); return { x: a.x / l, y: a.y / l, z: a.z / l }; };
  const ex = unit(cross(ax, at)), ey = cross(at, ex), far = Math.max(...f.towers.map((t) => angle(t.d, at) * R + t.r)) + SHIELD.blend * 0.8, step = Math.min(3, Math.max(1.35, far / 30)), n = Math.ceil(far / step), W = 2 * n + 1;
  const dir = (u: number, v: number): V3 => { const l = Math.hypot(u, v); if (l < 1e-6) return at; const a = l / R, s = Math.sin(a) / l, c = Math.cos(a); return { x: at.x * c + (ex.x * u + ey.x * v) * s, y: at.y * c + (ex.y * u + ey.y * v) * s, z: at.z * c + (ex.z * u + ey.z * v) * s }; };
  const F = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) F[j * W + i] = fieldAt(f, dir((i - n) * step, (j - n) * step));
  const mean = f.towers.reduce((a, t) => a + P.heightAt(t.d), 0) / f.towers.length, fill = sim.s.env.hydro / 100;
  const pos: number[] = [], nor: number[] = [], val: number[] = [], uv: number[] = [], idx: number[] = [], seen = new Map<number, number>();
  const put = (key: number, u: number, v: number, F0: number): number => {
    const had = seen.get(key); if (had !== undefined) return had; const d = dir(u, v), x = Math.max(0, F0), z = domeHeight(f, x), c = P.grid.cellAt(d), g = Math.max(P.heightAt(d), P.depth(c, fill) > 0.05 ? P.waterLevel(c, fill) : -99), w = smoothstep(0, 12, x), r = R + g * (1 - w) + mean * w + z - 0.12;
    // Normal exata da casca: na beira aponta para fora, no topo para cima.
    let gx = 0, gy = 0, gz = 0, sum = 0; const top = Math.max(...f.towers.map((t) => t.r - angle(t.d, d) * R)); for (const t of f.towers) { const L = angle(t.d, d), k = Math.exp((t.r - L * R - top) / SHIELD.blend); sum += k; if (L > 1e-5) { const q = t.d.x * d.x + t.d.y * d.y + t.d.z * d.z, tx = t.d.x - d.x * q, ty = t.d.y - d.y * q, tz = t.d.z - d.z * q, l = Math.hypot(tx, ty, tz) || 1; gx += (tx / l) * k; gy += (ty / l) * k; gz += (tz / l) * k; } }
    const A = (2 * z) / (SHIELD.tall * SHIELD.tall), G = -Math.max(0, 2 * f.peak - 2 * x) / sum, N = unit({ x: d.x * A + gx * G, y: d.y * A + gy * G, z: d.z * A + gz * G });
    const i = pos.length / 3; pos.push(d.x * r, d.y * r, d.z * r); nor.push(N.x || d.x, N.y || d.y, N.z || d.z); val.push(x); uv.push(u / 5.2, v / 5.2); seen.set(key, i); return i;
  };
  const corner = (i: number, j: number) => put((j * W + i) * 3, (i - n) * step, (j - n) * step, F[j * W + i]);
  // Aresta que cruza a borda: acha o ponto exato em que o campo acaba.
  const edge = (i: number, j: number, h: boolean) => {
    const a = F[j * W + i], u0 = (i - n) * step, v0 = (j - n) * step, inA = a > 0; let lo = 0, hi = 1; for (let q = 0; q < 8; q++) { const m = (lo + hi) / 2, x = fieldAt(f, dir(u0 + (h ? m * step : 0), v0 + (h ? 0 : m * step))); if (x > 0 === inA) lo = m; else hi = m; }
    return put((j * W + i) * 3 + (h ? 1 : 2), u0 + (h ? lo * step : 0), v0 + (h ? 0 : lo * step), 0);
  };
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) {
    const s = [F[j * W + i] > 0, F[j * W + i + 1] > 0, F[(j + 1) * W + i + 1] > 0, F[(j + 1) * W + i] > 0]; if (!s[0] && !s[1] && !s[2] && !s[3]) continue;
    const poly: number[] = [], C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], E: [number, number, boolean][] = [[i, j, true], [i + 1, j, false], [i, j + 1, true], [i, j, false]];
    for (let q = 0; q < 4; q++) { if (s[q]) poly.push(corner(C[q][0], C[q][1])); if (s[q] !== s[(q + 1) % 4]) poly.push(edge(...E[q])); }
    for (let q = 1; q < poly.length - 1; q++) idx.push(poly[0], poly[q], poly[q + 1]);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aF', new THREE.Float32BufferAttribute(val, 1)); geo.setAttribute('aP', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeBoundingSphere(); return geo;
}

/** Cúpulas das torres de proteção: aparecem no perigo, ao escolher uma torre e ao posicionar uma nova. */
export class ShieldView {
  readonly group = new THREE.Group(); private list: Dome[] = []; private hits = Array.from({ length: 4 }, () => new THREE.Vector4()); private turn = 0; private aimKey = ''; private aim: Field | null = null; private aimT = 0;
  constructor(private sim: Sim) { this.group.renderOrder = 6; }
  /** Impacto barrado: um anel corre pela casca. */
  hit(d: V3) { const f = fields(this.sim).find((q) => fieldAt(q, d) > 0); if (!f) return; const r = R + this.sim.planet.heightAt(d) + domeHeight(f, fieldAt(f, d)); this.hits[this.turn++ % 4].set(d.x * r, d.y * r, d.z * r, 1); }
  update(dt: number, sdt: number, show: Building | null, ghost: V3 | null) {
    const sim = this.sim, danger = sim.s.events.active.some((e) => e.warn < 6 && DANGER.has(e.id)), want: Field[] = danger ? [...fields(sim)] : [];
    // Prévia: a nova torre já aparece unida às vizinhas antes de construir.
    this.aimT -= dt; const pick = ghost ? { id: -1, type: 'shieldTower', dir: ghost, level: 1 } as Building : show, key = pick ? `${pick.id}${pick.level}${pick.dir.x.toFixed(3)}${pick.dir.y.toFixed(3)}${pick.dir.z.toFixed(3)}` : '';
    if (!pick) { this.aim = null; this.aimKey = ''; } else if (key !== this.aimKey && this.aimT <= 0) { this.aimKey = key; this.aimT = 0.16; this.aim = fieldOf(sim, pick) ?? null; }
    if (this.aim) { const mine = new Set(this.aim.towers.map((t) => t.id)), rest = want.filter((f) => !f.towers.some((t) => mine.has(t.id))); want.length = 0; want.push(...rest, this.aim); }
    const keys = new Map(want.map((f) => [f.id + (f === this.aim && ghost ? key : ''), f]));
    for (const [k, f] of keys) if (!this.list.some((q) => q.key === k)) { const mesh = new THREE.Mesh(domeGeometry(sim, f), this.material(f)); mesh.renderOrder = 6; mesh.frustumCulled = true; this.group.add(mesh); this.list.push({ key: k, mesh, on: true }); }
    for (const h of this.hits) h.w = Math.max(0, h.w - sdt * 0.9);
    for (const q of [...this.list]) {
      q.on = keys.has(q.key); const u = q.mesh.material.uniforms, quick = !!ghost; u.k.value += ((q.on ? 1 : 0) - u.k.value) * Math.min(1, dt * (q.on ? (quick ? 14 : 4) : quick ? 18 : 5)); q.mesh.visible = u.k.value > 0.02;
      if (!q.on && u.k.value < 0.03) { this.group.remove(q.mesh); q.mesh.geometry.dispose(); q.mesh.material.dispose(); this.list.splice(this.list.indexOf(q), 1); }
    }
  }
  private material(f: Field) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: U.uTime, uPow: { value: 1 + Math.min(0.45, 0.12 * (f.towers.length - 1)) }, uC: { value: new THREE.Color(0.3, 0.75, 1) }, uHit: { value: this.hits } }, vertexShader: VERT, fragmentShader: FRAG }); }
}
