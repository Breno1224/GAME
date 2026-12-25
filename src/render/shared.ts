import * as THREE from 'three';
import type { PlanetLook } from '../data/campaigns/types';
import { GRID_F } from '../sim/planet/planet';

/** Uniformes comuns a todos os materiais do planeta. */
export const CELL_W = 512, CELL_H = Math.ceil((10 * GRID_F * GRID_F + 2) / 512);
export const U = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(1, 1, 0).normalize() },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uSky: { value: new THREE.Color('#8ec9ee') },
  uNight: { value: 0 },
  uDist: { value: 40 },
  uAlive: { value: 0 },
  /** Escala do relevo: diminui na órbita, onde montanhas de jogo pareceriam espinhos. */
  uFlat: { value: 1 },
  /** Lanternas dos exploradores (xyz) e intensidade (w). */
  /** Janelas na água: posição e raio; a transparência de cada uma vai em `uHoleK`. */
  uHole: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0.001)) }, uHoleK: { value: [0, 0, 0, 0] },
  uLamp: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
  uAir: { value: 0 },
  uFill: { value: 0 },
  uWaterQ: { value: 0 },
  uWind: { value: 0.5 },
  uTarget: { value: new THREE.Vector3(0, 1, 0) },
  /** Onda do Núcleo: centro (direção) e alcance angular. */
  uWaveDir: { value: new THREE.Vector3(0, 1, 0) },
  uWave: { value: -1 },
  uCells: { value: null as THREE.DataTexture | null },
  /** Segunda leva por célula: r = descongelado, g = lava, b = rocha vulcânica. */
  uCells2: { value: null as THREE.DataTexture | null },
  /** 1 em planetas gelados: em vez de ferrugem, geada. */
  uIcy: { value: 0 },
  /** Estação: neve no chão, folhas de outono e floradas, de 0 a 1. */
  /** Seno da latitude em que a neve dos polos começa. */ uPole: { value: 2 },
  uSnow: { value: 0 }, uLeaf: { value: 0 }, uPetal: { value: 0 },
  uNoiseA: { value: null as THREE.Texture | null },
  uNoiseN: { value: null as THREE.Texture | null },
  uDust: { value: new THREE.Color('#c98a55') },
  uStorm: { value: 0 },
  uDirtA: { value: new THREE.Color() }, uDirtB: { value: new THREE.Color() }, uRock: { value: new THREE.Color() }, uSand: { value: new THREE.Color() }, uSeabed: { value: new THREE.Color() },
  uGrassA: { value: new THREE.Color() }, uGrassB: { value: new THREE.Color() }, uForest: { value: new THREE.Color() },
  uFlower: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
  uContamColor: { value: new THREE.Color() }, uContam: { value: 0 },
  uWaterDead: { value: new THREE.Color() }, uWaterAlive: { value: new THREE.Color() },
};
export type Uniforms = typeof U;

export function applyLook(l: PlanetLook) {
  U.uDirtA.value.set(l.dirtA); U.uDirtB.value.set(l.dirtB); U.uRock.value.set(l.rock); U.uSand.value.set(l.sand); U.uSeabed.value.set(l.seabed);
  U.uGrassA.value.set(l.grassA); U.uGrassB.value.set(l.grassB); U.uForest.value.set(l.forest);
  l.flower.forEach((c, i) => U.uFlower.value[i]?.set(c));
  U.uContamColor.value.set(l.contamColor); U.uContam.value = l.contam;
  U.uWaterDead.value.set(l.waterDead); U.uWaterAlive.value.set(l.waterAlive); U.uDust.value.set(l.dust);
}

export const GLSL_CELLS = /* glsl */ `
uniform sampler2D uCells, uCells2;
vec4 cellExtra(float id) { int i = int(id + 0.5); return texelFetch(uCells2, ivec2(i % ${CELL_W}, i / ${CELL_W}), 0); }
vec4 cellData(float id) { int i = int(id + 0.5); return texelFetch(uCells, ivec2(i % ${CELL_W}, i / ${CELL_W}), 0); }
`;
export const GLSL_NOISE = /* glsl */ `
uniform sampler2D uNoiseA, uNoiseN;
vec3 triW(vec3 n) { vec3 w = pow(abs(n), vec3(6.0)); return w / (w.x + w.y + w.z); }
vec4 triA(vec3 p, vec3 w) { return texture2D(uNoiseA, p.yz) * w.x + texture2D(uNoiseA, p.zx) * w.y + texture2D(uNoiseA, p.xy) * w.z; }
// Normais em textura: rg = terra rachada, ba = grão fino.
vec3 triBump(vec3 p, vec3 w, float mixGrain) {
  vec4 a = texture2D(uNoiseN, p.yz) * 2.0 - 1.0, b = texture2D(uNoiseN, p.zx) * 2.0 - 1.0, c = texture2D(uNoiseN, p.xy) * 2.0 - 1.0;
  vec2 x = mix(a.xy, a.zw, mixGrain), y = mix(b.xy, b.zw, mixGrain), z = mix(c.xy, c.zw, mixGrain);
  return vec3(0.0, x) * w.x + vec3(y.y, 0.0, y.x) * w.y + vec3(z, 0.0) * w.z;
}
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
`;

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
/** Injeta uniformes e trechos GLSL em um material do Three.js. */
export function patch(mat: THREE.Material, o: { uniforms?: Record<string, { value: unknown }>; vPars?: string; vNormal?: string; vMain?: string; fPars?: string; fColor?: string; fNormal?: string; fEmissive?: string; fEnd?: string; fRough?: string; key?: string }) {
  mat.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, U, o.uniforms ?? {});
    if (o.vPars) s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.vPars}`);
    if (o.vNormal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal}`);
    if (o.vMain) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vMain}`);
    if (o.fPars) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${o.fPars}`);
    if (o.fColor) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor}`);
    if (o.fNormal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal}`);
    if (o.fRough) s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fRough}`);
    if (o.fEmissive) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fEmissive}`);
    if (o.fEnd) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${o.fEnd}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => o.key ?? 'pr';
  return mat;
}
