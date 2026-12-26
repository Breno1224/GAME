import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import { R } from '../../sim/planet/planet';
import { GLSL_CELLS, GLSL_NOISE, U } from '../shared';
import { chunkLayout, facing, type Chunk } from './chunks';

const VERT = /* glsl */ `
attribute vec4 lev; attribute float ground; attribute float cell; varying float vIce;
${GLSL_CELLS}
uniform float uFill, uFlat, uPole; varying vec3 vW; varying float vD; varying float vCam;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  float level = mix(lev.x, lev.y, smoothstep(lev.z, lev.w, uFill));
  vD = level - ground; vIce = max(1.0 - cellExtra(cell).r, 0.7 * smoothstep(uPole - 0.02, uPole + 0.1, abs(position.y)));
  vec3 p = position * (${R.toFixed(1)} + level * uFlat);
  vW = p; vec4 mv = viewMatrix * vec4(p, 1.0); vCam = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
#include <common>
${GLSL_NOISE}
uniform vec4 uHole[4]; uniform float uHoleK[4]; uniform float uTime, uWaterQ, uDist, uNight, uAlive, uWave; uniform vec3 uWaterDead, uWaterAlive, uSun, uSunColor, uSky, uDust, uWaveDir, uAmb;
uniform vec3 fogColor; uniform float fogNear, fogFar;
varying vec3 vW; varying float vD; varying float vCam; varying float vIce;
void main() {
  if (vD < 0.0) discard;
  vec3 up = normalize(vW), w = triW(up), V = normalize(cameraPosition - vW);
  float far = smoothstep(80.0, 300.0, uDist);
  vec3 b1 = triBump(vW / 9.0 + uTime * 0.012, w, 1.0), b2 = triBump(vW / 4.1 - uTime * 0.021, w, 1.0);
  vec3 n = normalize(up + (b1 * 0.13 + b2 * 0.09) * (1.0 - far * 0.7));
  float deep = smoothstep(0.1, 3.2, vD);
  vec3 alive = mix(uWaterAlive * 1.75 + vec3(0.02, 0.16, 0.13), uWaterAlive * 0.62, deep);
  vec3 dead = mix(uWaterDead * 1.25, uWaterDead * 0.5, deep);
  vec3 col = mix(dead, alive, smoothstep(0.1, 0.62, uWaterQ));
  float nl = max(dot(n, uSun), 0.0), day = smoothstep(-0.12, 0.3, dot(up, uSun));
  col *= uAmb * 0.9 + uSunColor * nl * 0.42;
  float fr = 0.03 + 0.97 * pow(max(1.0 - max(dot(n, V), 0.0), 0.0), 5.0);
  col = mix(col, uSky * (0.25 + 0.75 * day) * 0.9, fr * 0.65);
  vec3 H = normalize(uSun + V);
  float sp = pow(max(dot(n, H), 0.0), mix(240.0, 60.0, far));
  col += uSunColor * sp * mix(0.9, 0.35, far) * day;
  // Espuma nas margens, em faixas que respiram.
  float nz = triA(vW / 5.0 + uTime * 0.01, w).b;
  float sh = 1.0 - smoothstep(0.0, 0.34, vD);
  float foam = smoothstep(0.45, 0.75, sh * 0.8 + nz * 0.5) + smoothstep(0.86, 1.0, sin(vD * 9.0 - uTime * 0.9 + nz * 3.0)) * (1.0 - smoothstep(0.2, 0.9, vD)) * 0.35;
  col = mix(col, mix(uWaterDead * 1.9, vec3(0.92, 0.98, 0.97), smoothstep(0.1, 0.5, uWaterQ)) * (uAmb + uSunColor * 0.25 * day), clamp(foam, 0.0, 1.0) * 0.7 * (1.0 - far));
  // Gelo: placas que se soltam na borda do degelo, com rachaduras azuis e neve por cima.
  float ice = 0.0;
  if (vIce > 0.02) {
    vec4 pl = triA(vW / 15.0, w), fi = triA(vW / 5.0, w); ice = smoothstep(0.42, 0.5, vIce + (pl.g - 0.45) * 0.55 * (1.0 - smoothstep(0.7, 1.0, vIce)));
    float crack = (1.0 - smoothstep(0.02, 0.16, pl.g)) * (1.0 - far * 0.6) + (1.0 - smoothstep(0.01, 0.09, fi.g)) * 0.4 * (1.0 - far);
    vec3 ic = mix(vec3(0.42, 0.66, 0.82), vec3(0.72, 0.87, 0.95), smoothstep(0.3, 0.7, fi.b * 0.5 + pl.r * 0.55)); ic = mix(ic, vec3(0.92, 0.96, 1.0), smoothstep(0.42, 0.62, pl.r * 0.7 + fi.r * 0.35)); ic = mix(ic, vec3(0.16, 0.42, 0.6), clamp(crack, 0.0, 1.0) * 0.62);
    float il = max(dot(normalize(up + b1 * 0.05), uSun), 0.0); ic *= uAmb * 1.05 + uSunColor * il * 0.5; ic += uSunColor * pow(max(dot(normalize(up + b2 * 0.06), H), 0.0), 90.0) * 0.5 * day;
    col = mix(col, ic, ice); }
  float ang = acos(clamp(dot(up, uWaveDir), -1.0, 1.0)) / 3.14159;
  if (uWave >= 0.0) col += vec3(0.35, 1.0, 0.85) * exp(-pow(abs((ang - uWave) * 30.0), 2.0)) * step(uWave, 0.999) * 1.4;
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, vCam));
  float al = mix(smoothstep(0.0, 0.22, vD) * mix(0.8, 0.97, deep), 1.0, far * 0.6), ring = 0.0;
  // Água limpa em volta do submarino e dos recifes vivos: dá para ver o fundo.
  for (int i = 0; i < 4; i++) { if (uHoleK[i] < 0.01) continue; float q = distance(vW, uHole[i].xyz) / uHole[i].w + (b1.x + b2.y) * 0.05; float k = (1.0 - smoothstep(0.62, 1.0, q)) * uHoleK[i]; al = mix(al, 0.3, k * (1.0 - ice)); ring = max(ring, k * (1.0 - k) * 4.0 * uHoleK[i]); }
  col += vec3(0.25, 0.55, 0.6) * ring * 0.10 * (uAmb + day * 0.3);
  gl_FragColor = vec4(col, max(ice, al));
}`;

/** Mares, lagos e rios: a lâmina sobe com a hidrosfera; onde não há água, some. */
export class Water {
  readonly group = new THREE.Group();
  readonly material: THREE.ShaderMaterial;
  readonly uAmb = { value: new THREE.Color(0.4, 0.45, 0.5) };
  private meshes: { ch: Chunk; mesh: THREE.Mesh }[] = [];
  private lod = 0;
  constructor(private sim: Sim) {
    const P = sim.planet, { chunks } = chunkLayout(P.grid);
    this.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, fog: true, uniforms: { ...U, uAmb: this.uAmb, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 9999 } } as Record<string, { value: unknown }> as never });
    for (const ch of chunks) if (ch.cells.some((c) => P.wKind[c] > 0)) this.add(ch);
  }
  private add(ch: Chunk) {
    const P = this.sim.planet, { index } = chunkLayout(P.grid);
      const g = new THREE.BufferGeometry(), n = ch.cells.length, pos = new Float32Array(n * 3), lev = new Float32Array(n * 4), gr = new Float32Array(n); g.setAttribute('cell', new THREE.BufferAttribute(Float32Array.from(ch.cells), 1));
      ch.cells.forEach((c, i) => { pos.set(P.grid.pos.subarray(c * 3, c * 3 + 3), i * 3); lev.set([P.wLow[c], P.wHigh[c], P.wT0[c], P.wT1[c]], i * 4); gr[i] = P.h[c]; });
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('lev', new THREE.BufferAttribute(lev, 4)); g.setAttribute('ground', new THREE.BufferAttribute(gr, 1));
      g.setIndex(index[0]); g.boundingSphere = new THREE.Sphere(ch.center, ch.radius);
      const mesh = new THREE.Mesh(g, this.material); mesh.renderOrder = 2; mesh.matrixAutoUpdate = false;
      this.group.add(mesh); this.meshes.push({ ch, mesh });
  }
  private rising: { a: THREE.BufferAttribute; to: Float32Array }[] = [];
  /** Canais, lagoas e represas: a água nova sobe devagar até o nível que a simulação diz. */
  rewet() {
    const P = this.sim.planet; this.rising = []; for (const ch of chunkLayout(P.grid).chunks) {
      if (!ch.cells.some((c) => P.wKind[c] > 0)) continue; const m = this.meshes.find((x) => x.ch === ch); if (!m) { this.add(ch); this.lod = -1; continue; }
      const a = m.mesh.geometry.attributes.lev as THREE.BufferAttribute, v = a.array as Float32Array, to = new Float32Array(v.length); let ch1 = false; ch.cells.forEach((c, i) => { to.set([P.wLow[c], P.wHigh[c], P.wT0[c], P.wT1[c]], i * 4); if (Math.abs(to[i * 4 + 1] - v[i * 4 + 1]) > 0.002 || Math.abs(to[i * 4 + 2] - v[i * 4 + 2]) > 0.002) { ch1 = true; if (v[i * 4 + 1] < P.wLow[c]) v[i * 4 + 1] = P.wLow[c] + 0.3; v[i * 4] = to[i * 4]; v[i * 4 + 2] = to[i * 4 + 2]; v[i * 4 + 3] = to[i * 4 + 3]; } });
      if (ch1) this.rising.push({ a, to });
    }
  }
  rise(dt: number) { if (!this.rising.length || dt <= 0) return; const k = 1 - Math.exp(-dt * 0.55); this.rising = this.rising.filter(({ a, to }) => { const v = a.array as Float32Array; let far = 0; for (let i = 1; i < v.length; i += 4) { const d = to[i] - v[i]; if (d) { v[i] += Math.abs(d) < 0.004 ? d : d * k; far = Math.max(far, Math.abs(d)); } } a.needsUpdate = true; return far > 0.004; }); }
  /** O fundo mudou de forma (porto, ilha): acerta a margem. */
  reground() { const P = this.sim.planet; for (const m of this.meshes) { const a = m.mesh.geometry.attributes.ground; let ch = false; m.ch.cells.forEach((c, i) => { if (a.getX(i) !== Math.fround(P.h[c])) { a.setX(i, P.h[c]); ch = true; } }); if (ch) a.needsUpdate = true; } }
  update(cam: THREE.Vector3, dist: number, dt = 0) {
    this.rise(dt); const lod = dist < 150 ? 0 : dist < 330 ? 1 : 2, idx = chunkLayout(this.sim.planet.grid).index[lod];
    for (const m of this.meshes) { m.mesh.visible = facing(m.ch, cam); if (lod !== this.lod) m.mesh.geometry.setIndex(idx); }
    this.lod = lod;
  }
}
