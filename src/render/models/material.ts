import * as THREE from 'three';
import { GLSL_NOISE, patch } from '../shared';

const V = 'attribute vec3 pbr; varying vec3 vPbr; varying vec3 vL; varying vec3 vWp;';
const VM = `vPbr = pbr; vL = position;
#ifdef USE_INSTANCING
  vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
#else
  vWp = (modelMatrix * vec4(position, 1.0)).xyz;
#endif`;
const F = `varying vec3 vPbr; varying vec3 vL; varying vec3 vWp; uniform float uNight, uAlive, uTime, uGlowK, uBuild, uH; uniform vec3 uDust, uGrassA; ${GLSL_NOISE}`;
const COLOR = /* glsl */ `
  { vec3 fw = normalize(cross(dFdx(vL), dFdy(vL))); vec3 w = triW(fw); vec4 g = triA(vL / 2.6 + 0.13, w);
    float grime = 0.86 + 0.2 * g.b; diffuseColor.rgb *= grime;
    float low = smoothstep(0.9, 0.0, vL.y + (g.r - 0.5) * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(uDust * 0.75, uGrassA * 0.5, uAlive), low * 0.36 * (1.0 - step(0.01, vPbr.z)));
    diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-0.05, 0.75, vL.y)); }`;
const ROUGH = 'roughnessFactor = vPbr.x; metalnessFactor = vPbr.y;';
const EMI = 'float gz = vPbr.z; float gN = gz >= 1.0 ? (gz - 1.0) * (0.12 + 1.6 * uNight) : gz * (0.8 + 0.7 * uNight); totalEmissiveRadiance += vColor.rgb * gN * 2.1 * uGlowK;';
// Obra: abaixo da linha, a peça pronta; acima, só a malha holográfica do projeto.
const SITE = /* glsl */ `
  { float top = uBuild * (uH + 0.3) - 0.05; float dy = vL.y - top;
    if (dy > 0.0) { vec3 f = abs(fract(vL * 1.7) - 0.5); float ln = min(f.x, min(f.y, f.z)); float gr = 1.0 - smoothstep(0.0, 0.045, ln);
      if (gr < 0.15) discard; outgoingLight = vec3(0.25, 0.85, 0.9) * (0.35 + 0.5 * gr) * (0.7 + 0.3 * sin(uTime * 3.0 + vL.y * 4.0)); }
    else outgoingLight += vec3(1.0, 0.62, 0.2) * smoothstep(-0.22, 0.0, dy) * 1.6 * step(0.001, uBuild); }`;

export interface ModelMat extends THREE.MeshStandardMaterial { u: { uGlowK: { value: number }; uBuild: { value: number }; uH: { value: number } } }
export function modelMaterial(o: { site?: boolean } = {}): ModelMat {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }) as ModelMat;
  m.u = { uGlowK: { value: 1 }, uBuild: { value: 1 }, uH: { value: 4 } };
  patch(m, { uniforms: m.u, vPars: V, vMain: VM, fPars: F, fColor: COLOR, fRough: ROUGH, fEmissive: EMI, fEnd: o.site ? SITE : '', key: o.site ? 'model-site' : 'model' });
  if (o.site) m.side = THREE.DoubleSide;
  return m;
}
/** Projeção de posicionamento: verde se pode, vermelha se não pode. */
export function ghostMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color('#5dffb0') }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vL; varying vec3 vV; void main() { vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vL; varying vec3 vV; uniform vec3 uC; uniform float uT; void main() { float f = pow(1.0 - abs(dot(normalize(vN), vV)), 1.6); float s = 0.5 + 0.5 * sin(vL.y * 9.0 - uT * 5.0); gl_FragColor = vec4(uC * (0.55 + f * 1.3), 0.2 + f * 0.5 + s * 0.1); }',
  });
}
