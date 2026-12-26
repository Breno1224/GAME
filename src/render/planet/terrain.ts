import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import { R } from '../../sim/planet/planet';
import { GLSL_CELLS, GLSL_NOISE, patch } from '../shared';
import { chunkLayout, facing, type Chunk } from './chunks';

const FRAG_PARS = /* glsl */ `
${GLSL_NOISE}
varying vec3 vW; varying vec3 vWN; varying vec4 vC; varying vec3 vG; varying vec4 vE;
uniform float uPole, uSnow, uLeaf, uTime, uDist, uAlive, uContam, uWave, uStorm, uNight; uniform vec4 uLamp[2];
uniform vec3 uDirtA, uDirtB, uRock, uSand, uSeabed, uGrassA, uGrassB, uForest, uContamColor, uWaveDir, uDust, uTarget;
uniform vec3 uFlower[4];
vec3 gN; float gGrass, gCrack; vec3 gGlow;
`;
const FRAG_COLOR = /* glsl */ `
  float h = vG.x, far = smoothstep(70.0, 260.0, uDist), orb = smoothstep(190.0, 420.0, uDist);
  vec3 up = normalize(vW), wn = normalize(mix(vWN, up, orb * 0.45)), w3 = triW(wn);
  vec4 nA = triA(vW / 58.0, w3), nB = triA(vW / 13.0, w3), nC = triA(vW / 3.4, w3);
  float slope = 1.0 - clamp(dot(wn, up), 0.0, 1.0);
  float life = vC.r, wet = vC.g, seen = vC.b, used = vC.a;
  // Terra morta: duas cores, areia nas baixadas, placas rachadas.
  float sandy = smoothstep(0.52, 0.72, nA.r + nB.r * 0.25 - 0.1 - smoothstep(2.0, 7.0, h) * 0.3);
  vec3 col = mix(uDirtA, uDirtB, smoothstep(0.3, 0.75, nA.r * 0.55 + nB.r * 0.5));
  col = mix(col, uSand, sandy * 0.75);
  float bed = smoothstep(0.35, -0.9, h);
  col = mix(col, uSeabed * mix(1.12, 0.78, smoothstep(-1.0, -6.0, h)), bed * (0.75 + 0.25 * nB.r));
  float flatK = 1.0 - smoothstep(0.05, 0.16, slope);
  float ripple = sin(dot(vW, vec3(1.7, 0.6, 2.3)) + nB.r * 9.0 + nA.r * 14.0);
  col *= 1.0 + ripple * 0.045 * sandy * flatK * (1.0 - far);
  gCrack = (1.0 - smoothstep(0.02, 0.3, nC.g)) * flatK * (1.0 - sandy * 0.8) * mix(1.0, 0.25, smoothstep(0.35, 0.6, nA.g));
  col *= 0.86 + 0.24 * nC.b; col *= 0.93 + 0.14 * nC.a * flatK;
  // Rocha exposta em camadas.
  float rocky = smoothstep(0.10, 0.24, slope + (nB.r - 0.5) * 0.08) * (1.0 - orb * 0.45);
  float strata = smoothstep(0.35, 0.65, fract(h * 0.62 + nB.r * 0.7));
  vec3 rock = mix(uRock * 0.82, mix(uRock, uDirtA, 0.45) * 1.12, strata) * (0.8 + 0.42 * nC.b);
  col = mix(col, rock, rocky);
  col = mix(col, uRock * (0.8 + 0.4 * nC.b), smoothstep(8.0, 13.0, h + nB.r * 3.0) * 0.55);
  // Verde: nasce em manchas e fecha com o tempo.
  float edge = nC.b * 0.32 + nB.r * 0.3 - 0.31;
  float moss = smoothstep(0.02, 0.22, life + edge * 0.55);
  gGrass = smoothstep(0.16, 0.42, life + edge) * (1.0 - smoothstep(0.2, 0.36, slope)) * (1.0 - bed * smoothstep(-0.2, -1.4, h));
  vec3 grass = mix(uGrassA, uGrassB, smoothstep(0.25, 0.8, nB.r * 0.7 + nC.b * 0.4)) * (0.72 + 0.42 * nC.b);
  grass = mix(grass, uForest * (0.85 + 0.5 * nC.b), smoothstep(0.55, 0.95, life + (nB.r - 0.5) * 0.5) * mix(0.55, 0.85, far));
  grass = mix(grass, mix(vec3(0.42, 0.29, 0.075), vec3(0.34, 0.33, 0.07), nB.r) * (0.75 + 0.5 * nC.b), uLeaf * (0.4 + 0.45 * smoothstep(0.35, 0.65, nB.r * 0.6 + nA.r * 0.4)));
  col = mix(col, mix(col * 0.72, uDirtB * 0.62, 0.5), moss * 0.75 * (1.0 - rocky)); gCrack *= 1.0 - moss;
  col = mix(col, grass, gGrass);
  col = mix(col, mix(uRock, uGrassA, 0.5) * (0.7 + 0.5 * nC.b), rocky * smoothstep(0.35, 0.8, life) * 0.55);
  // Pontos de flor vistos de longe.
  float fl = step(0.86, nC.a) * smoothstep(0.62, 0.8, nC.b) * smoothstep(0.45, 0.62, life) * gGrass * (1.0 - smoothstep(0.75, 0.9, life));
  col = mix(col, uFlower[int(floor(nA.a * 3.99))], fl * 0.55);
  col *= 1.0 - gCrack * 0.55;
  col *= 1.0 - wet * 0.38 * (1.0 - gGrass * 0.6);
  col = mix(col, mix(uDirtB, uRock, 0.4) * (0.62 + 0.35 * nC.b), smoothstep(0.45, 0.95, used) * 0.42 * (1.0 - bed));
  // Zonas contaminadas brilham em veios.
  float ct = uContam * vG.y * (1.0 - smoothstep(0.15, 0.6, life));
  float vein = 1.0 - smoothstep(0.03, 0.2, nC.g + (nB.r - 0.4) * 0.3);
  gGlow = uContamColor * ct * vein * flatK * (0.7 + 0.3 * sin(uTime * 1.3 + nB.r * 12.0)) * 1.3;
  col = mix(col, uContamColor * 0.22, ct * 0.3);
  // Território ainda não visitado: véu de poeira.
  float veil = (1.0 - smoothstep(0.1, 0.9, seen)) * (1.0 - life);
  col = mix(col, mix(col * 0.62, uDust * (0.36 + 0.16 * nB.r), 0.5 - 0.28 * far), veil * (0.95 - 0.35 * far));
  // Rocha vulcânica, neve e lava.
  float heat = vE.g, frz = 1.0 - vE.r;
  col = mix(col, mix(vec3(0.06, 0.054, 0.058), vec3(0.15, 0.115, 0.105), nB.r) * (0.65 + 0.7 * nC.b), vE.b * (1.0 - gGrass * 0.75) * 0.92);
  col *= 1.0 - 0.4 * smoothstep(0.02, 0.35, frz);
  float line = uSnow * 1.7 - 0.62 + abs(up.y) * 0.3 + smoothstep(0.5, 9.0, h) * 0.45 + (nB.r - 0.5) * 0.7 + (nC.b - 0.5) * 0.25;
  float snow = max(smoothstep(0.36, 0.6, frz + (nC.b - 0.5) * 0.3 + (nB.r - 0.5) * 0.2), smoothstep(0.3, 0.62, line) * smoothstep(0.0, 0.12, uSnow) * (1.0 - wet * 0.8));
  float pole = smoothstep(uPole - 0.012, uPole + 0.05, abs(up.y) + (nB.r - 0.5) * 0.075 + (nC.b - 0.5) * 0.03 + smoothstep(1.0, 9.0, h) * 0.02); snow = max(snow, pole * (1.0 - wet * 0.7 * (1.0 - pole)));
  snow *= 1.0 - smoothstep(0.35, 0.95, vE.b + (nB.r - 0.5) * 0.5) * 0.85;
  snow *= (1.0 - smoothstep(0.17, 0.36, slope + (nC.r - 0.5) * 0.12)) * (1.0 - smoothstep(0.02, 0.25, heat)) * (1.0 - smoothstep(0.45, 0.95, used) * 0.55);
  vec3 snowC = mix(vec3(0.60, 0.74, 0.88), vec3(0.90, 0.95, 1.0), smoothstep(0.25, 0.75, nB.r * 0.6 + nC.b * 0.5)) * (0.94 + 0.12 * nA.r) * (1.0 - 0.2 * far);
  col = mix(col, snowC, snow); gCrack *= 1.0 - snow; gGrass *= 1.0 - snow; rocky *= 1.0 - snow * 0.7;
  col = mix(col, vec3(0.46, 0.63, 0.76) * (0.75 + 0.5 * nC.b), rocky * smoothstep(0.5, 0.9, frz) * 0.45);
  float lv = smoothstep(0.18, 0.5, heat + (nC.b - 0.5) * 0.4 * (1.0 - heat));
  if (lv > 0.001) { vec4 m = triA(vW / 4.2 - up * uTime * 0.035 + vec3(uTime * 0.02), w3); float crust = smoothstep(0.32, 0.62, m.r * 0.6 + nC.b * 0.45);
    col = mix(col, vec3(0.05, 0.035, 0.032), lv); gGlow += mix(vec3(3.4, 1.25, 0.2), vec3(1.15, 0.13, 0.02), clamp(crust + (1.0 - heat) * 0.7, 0.0, 1.0)) * lv * smoothstep(0.02, 0.8, heat) * (1.0 - crust * 0.72) * (0.85 + 0.15 * sin(uTime * 2.0 + nB.r * 20.0)); }
  // Onda do Núcleo.
  float ang = acos(clamp(dot(up, uWaveDir), -1.0, 1.0)) / 3.14159;
  float ring = uWave < 0.0 ? 0.0 : exp(-pow(abs((ang - uWave) * mix(60.0, 26.0, far)), 2.0)) * step(uWave, 0.999);
  gGlow += vec3(0.35, 1.0, 0.72) * ring * (1.6 + 1.4 * nC.g);
  diffuseColor.rgb = col;
`;
const FRAG_NORMAL = /* glsl */ `
  { vec3 b = triBump(vW / 3.4, w3, gGrass * 0.7 + rocky * 0.3) * mix(0.85, 0.6, gGrass) * (1.0 - far * 0.85) + triBump(vW / 13.0, w3, 1.0) * 0.35 * (1.0 + rocky);
    gN = normalize(wn + b); normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz); }
`;

// Luz das construções (por célula) e das lanternas da equipe, só à noite.
const LAMPS = /* glsl */ `
  totalEmissiveRadiance += gGlow;
  { float l = smoothstep(0.02, 1.0, min(vC.a * 1.4, 1.0)) * 0.55; for (int i = 0; i < 2; i++) { float d = distance(vW, uLamp[i].xyz), rr = 8.0 + 3.0 * uLamp[i].w; l += uLamp[i].w * 0.85 / (1.0 + d * d * 0.16) * smoothstep(rr, rr * 0.27, d); }
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * l * uNight * 1.05; }`;

/** Relevo do planeta em 320 pedaços, com a mesma malha usada pela simulação. */
export class Terrain {
  readonly group = new THREE.Group();
  readonly material: THREE.Material;
  private meshes: { ch: Chunk; mesh: THREE.Mesh }[] = [];
  private normals: Float32Array;
  private lod = 0;
  constructor(private sim: Sim) {
    const P = sim.planet, { chunks, index } = chunkLayout(P.grid);
    this.normals = new Float32Array(P.grid.count * 3);
    for (let c = 0; c < P.grid.count; c++) this.normalAt(c);
    this.material = patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), {
      key: 'terrain',
      vPars: `attribute float cell; attribute vec2 info; uniform float uFlat; varying vec3 vW; varying vec3 vWN; varying vec4 vC; varying vec3 vG; varying vec4 vE; ${GLSL_CELLS}`,
      vMain: `vW = position; vWN = normal; vC = cellData(cell); vE = cellExtra(cell); vG = vec3(info, 0.0); transformed *= (${R.toFixed(1)} + info.x * uFlat) / (${R.toFixed(1)} + info.x);`,
      fPars: FRAG_PARS, fColor: FRAG_COLOR, fNormal: FRAG_NORMAL, fEmissive: LAMPS,
    });
    for (const ch of chunks) {
      const g = new THREE.BufferGeometry(), n = ch.cells.length;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('cell', new THREE.BufferAttribute(Float32Array.from(ch.cells), 1));
      g.setAttribute('info', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      g.setIndex(index[0]); g.boundingSphere = new THREE.Sphere(ch.center, ch.radius);
      const mesh = new THREE.Mesh(g, this.material); mesh.receiveShadow = true; mesh.castShadow = true; mesh.matrixAutoUpdate = false;
      this.fill(ch, g); this.group.add(mesh); this.meshes.push({ ch, mesh });
    }
    P.dirtyCells.clear();
  }
  private normalAt(c: number) {
    const P = this.sim.planet, g = P.grid, p = g.pos, h = P.h;
    const x = p[c * 3], y = p[c * 3 + 1], z = p[c * 3 + 2], r0 = R + h[c];
    // Gradiente por mínimos quadrados sobre os vizinhos.
    let gx = 0, gy = 0, gz = 0, s = 0;
    for (let k = 0; k < 6; k++) {
      const n = g.nbr[c * 6 + k]; if (n < 0 || n === c) continue;
      const dx = (p[n * 3] - x) * r0, dy = (p[n * 3 + 1] - y) * r0, dz = (p[n * 3 + 2] - z) * r0, dh = h[n] - h[c], q = dx * dx + dy * dy + dz * dz;
      gx += (dx * dh) / q; gy += (dy * dh) / q; gz += (dz * dh) / q; s++;
    }
    const k = 2 / s; let nx = x - gx * k, ny = y - gy * k, nz = z - gz * k; const l = Math.hypot(nx, ny, nz);
    this.normals[c * 3] = nx / l; this.normals[c * 3 + 1] = ny / l; this.normals[c * 3 + 2] = nz / l;
  }
  private fill(ch: Chunk, geo: THREE.BufferGeometry) {
    const P = this.sim.planet, p = P.grid.pos, pos = geo.attributes.position.array as Float32Array, nor = geo.attributes.normal.array as Float32Array, inf = geo.attributes.info.array as Float32Array;
    ch.cells.forEach((c, i) => {
      const r = R + P.h[c];
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[c * 3 + k] * r; nor[i * 3 + k] = this.normals[c * 3 + k]; }
      inf[i * 2] = P.h[c]; inf[i * 2 + 1] = P.contam[c];
    });
    for (const k of ['position', 'normal', 'info']) geo.attributes[k].needsUpdate = true;
  }
  /** Refaz os pedaços cujo relevo mudou (nivelamento de obras). */
  refresh() {
    const P = this.sim.planet; if (!P.dirtyCells.size) return;
    const touched = new Set<number>();
    for (const c of P.dirtyCells) { touched.add(c); for (let k = 0; k < 6; k++) { const n = P.grid.nbr[c * 6 + k]; if (n >= 0) touched.add(n); } }
    P.dirtyCells.clear();
    for (const c of touched) this.normalAt(c);
    for (const m of this.meshes) if (m.ch.cells.some((c) => touched.has(c))) this.fill(m.ch, m.mesh.geometry);
  }
  update(cam: THREE.Vector3, dist: number) {
    const lod = dist < 150 ? 0 : 1, idx = chunkLayout(this.sim.planet.grid).index[lod];
    for (const m of this.meshes) { m.mesh.visible = facing(m.ch, cam); if (lod !== this.lod) m.mesh.geometry.setIndex(idx); }
    this.lod = lod;
  }
}
