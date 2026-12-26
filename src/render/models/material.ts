import * as THREE from 'three';
import { GLSL_NOISE, patch } from '../shared';

const V = 'attribute vec3 pbr; varying vec3 vL2; varying vec3 vPbr; varying vec3 vL; varying vec3 vWp;';
const VM = `vPbr = pbr; vL = position; vL2 = normal;
#ifdef USE_INSTANCING
  vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
#else
  vWp = (modelMatrix * vec4(position, 1.0)).xyz;
#endif`;
const F = `varying vec3 vPbr; varying vec3 vL2; varying vec3 vL; varying vec3 vWp; uniform float uNight, uAlive, uTime, uGlowK, uBuild, uH, uAge, uPaintK, uSnow, uPole, uIcy; uniform vec3 uDust, uGrassA, uForest, uPaint; ${GLSL_NOISE}`;
const COLOR = /* glsl */ `
  { vec3 fw = normalize(cross(dFdx(vL), dFdy(vL))); vec3 w = triW(fw); vec4 g = triA(vL / 2.6 + 0.13, w);
    float grime = 0.86 + 0.2 * g.b; diffuseColor.rgb *= grime;
    float low = smoothstep(0.9, 0.0, vL.y + (g.r - 0.5) * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(uDust * 0.75, uGrassA * 0.5, uAlive), low * 0.36 * (1.0 - step(0.01, vPbr.z)));
    // Idade do prédio: ferrugem e poeira quando o planeta está morto; tinta viva e musgo quando ele respira.
    if (uAge >= 0.0) {
      vec4 g2 = triA(vL / 7.0 + 0.41, w); float solid = 1.0 - step(0.01, vPbr.z), old = 1.0 - smoothstep(0.02, 0.42, uAge), life = smoothstep(0.42, 1.0, uAge), top = smoothstep(0.35, 0.9, normalize(vL2).y);
      vec3 cc = diffuseColor.rgb; float hi = max(cc.r, max(cc.g, cc.b)), lo = min(cc.r, min(cc.g, cc.b)), pale = smoothstep(0.16, 0.42, hi) * (1.0 - smoothstep(0.22, 0.45, (hi - lo) / max(hi, 0.01))) * solid * (1.0 - smoothstep(0.35, 0.6, vPbr.y));
      cc = mix(cc, uPaint * hi * 1.18, pale * uPaintK * smoothstep(0.12, 0.34, uAge));
      cc = mix(cc, mix(vec3(dot(cc, vec3(0.3, 0.55, 0.15))), cc, 1.28), life * solid);
      float rust = smoothstep(0.5, 0.63, g2.r * 0.5 + g.r * 0.24 + g.b * 0.26 + 0.07 * smoothstep(2.6, 0.0, vL.y)) * old * solid;
      cc = mix(cc, mix(vec3(0.27, 0.115, 0.045) * (0.55 + g.r), uDust * 0.85, uIcy), rust * 0.72);
      cc = mix(cc, uDust * (0.52 + 0.4 * g.b), old * solid * (0.2 + 0.42 * top + 0.18 * smoothstep(1.4, 0.0, vL.y)));
      float moss = smoothstep(0.0, 0.26, life * 0.62 - vL.y / 5.0 + (g2.r - 0.5) * 1.5 + (g.b - 0.5) * 0.5 - 0.14 + 0.2 * top) * solid * smoothstep(0.0, 0.25, life) * smoothstep(0.24, 0.42, vPbr.x);
      cc = mix(cc, mix(uGrassA, uForest, g.r) * (0.6 + 0.55 * g.b), moss * 0.62);
      diffuseColor.rgb = cc; }
    float pl = length(vWp), sn = max(uSnow, pl < 200.0 ? smoothstep(uPole, uPole + 0.05, abs(vWp.y) / pl) : 0.0);
    if (sn > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), smoothstep(0.55, 0.85, normalize(vL2).y) * smoothstep(0.35, 0.6, sn * 0.8 + g.b * 0.3) * 0.85 * step(0.0, uAge) * (1.0 - step(0.01, vPbr.z)));
    diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-0.05, 0.75, vL.y)); }`;
const ROUGH = 'roughnessFactor = vPbr.x; metalnessFactor = vPbr.y;';
const EMI = 'float gz = vPbr.z; float gN = gz >= 1.0 ? (gz - 1.0) * (0.12 + 1.6 * uNight) : gz * (0.8 + 0.7 * uNight); totalEmissiveRadiance += vColor.rgb * gN * 2.1 * uGlowK;';
// Obra: abaixo da linha, a peça pronta; acima, só a malha holográfica do projeto.
const SITE = /* glsl */ `
  { float top = uBuild * (uH + 0.3) - 0.05; float dy = vL.y - top;
    if (dy > 0.0) { vec3 f = abs(fract(vL * 1.7) - 0.5); float ln = min(f.x, min(f.y, f.z)); float gr = 1.0 - smoothstep(0.0, 0.045, ln);
      if (gr < 0.15) discard; outgoingLight = vec3(0.25, 0.85, 0.9) * (0.35 + 0.5 * gr) * (0.7 + 0.3 * sin(uTime * 3.0 + vL.y * 4.0)); }
    else outgoingLight += vec3(1.0, 0.62, 0.2) * smoothstep(-0.22, 0.0, dy) * 1.6 * step(0.001, uBuild); }`;

export interface ModelMat extends THREE.MeshStandardMaterial { u: { uGlowK: { value: number }; uBuild: { value: number }; uH: { value: number }; /** Aparência de 0 (castigado) a 1 (verde); negativo = não envelhece. */ uAge: { value: number }; uPaint: { value: THREE.Color }; uPaintK: { value: number } } }
export function modelMaterial(o: { site?: boolean } = {}): ModelMat {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }) as ModelMat;
  m.u = { uGlowK: { value: 1 }, uBuild: { value: 1 }, uH: { value: 4 }, uAge: { value: -1 }, uPaint: { value: new THREE.Color(1, 1, 1) }, uPaintK: { value: 0 } };
  patch(m, { uniforms: m.u, vPars: V, vMain: VM, fPars: F, fColor: COLOR, fRough: ROUGH, fEmissive: EMI, fEnd: o.site ? SITE : '', key: o.site ? 'model-site' : 'model' });
  if (o.site) m.side = THREE.DoubleSide;
  return m;
}
// Óculos do passado: a peça se junta (ou se desfaz) em grãos, de baixo para cima, com a borda acesa em âmbar.
const LENS = /* glsl */ `
  { vec4 lg = triA(vL / 1.7 + 0.2, triW(normalize(cross(dFdx(vL), dFdy(vL))))); float grain = lg.r * 0.55 + lg.b * 0.45, cut = uCut * 1.5 - 0.2 - clamp(vL.y / 9.0, 0.0, 0.28); if (grain > cut + 0.02 || uCut < 0.004) discard;
    float rim = smoothstep(0.09, 0.0, cut + 0.02 - grain) * step(uCut, 0.985); outgoingLight = mix(outgoingLight, vec3(0.95, 0.62, 0.3), rim * 0.55);
    float l = dot(outgoingLight, vec3(0.3, 0.55, 0.15)); outgoingLight = mix(outgoingLight, mix(vec3(l), outgoingLight, 1.12) * vec3(1.05, 1.0, 0.93), uWarm); }`;
const GHOST = /* glsl */ `
  { float l = dot(outgoingLight, vec3(0.3, 0.55, 0.15)), f = pow(max(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0), 2.0), w = 0.9 + 0.1 * sin(vL.y * 34.0 - uT * 3.0);
    outgoingLight = mix(outgoingLight, vec3(l) * vec3(1.2, 1.02, 0.78) + 0.05, 0.42) + vec3(0.42, 0.3, 0.14) * f * 0.6; diffuseColor.a = clamp(uFade * w * (0.62 + 0.3 * f), 0.0, 0.94); if (diffuseColor.a < 0.01) discard; }`;
export interface LensMat extends ModelMat { l: { uCut: { value: number }; uT: { value: number }; uWarm: { value: number }; uFade: { value: number } } }
export function lensMaterial(ghost = false): LensMat {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: ghost ? THREE.FrontSide : THREE.DoubleSide, transparent: ghost }) as LensMat; m.l = { uCut: { value: 0 }, uT: { value: 0 }, uWarm: { value: 0 }, uFade: { value: 0 } };
  m.u = { uGlowK: { value: 1 }, uBuild: { value: 1 }, uH: { value: 4 }, uAge: { value: -1 }, uPaint: { value: new THREE.Color(1, 1, 1) }, uPaintK: { value: 0 } };
  patch(m, { uniforms: { ...m.u, ...m.l }, vPars: V, vMain: VM, fPars: `uniform float uCut, uT, uWarm, uFade; ${F}`, fColor: COLOR, fRough: ROUGH, fEmissive: EMI, fEnd: ghost ? GHOST : LENS, key: ghost ? 'model-ghost' : 'model-lens' }); return m;
}
/** Projeção de posicionamento: verde se pode, vermelha se não pode. */
export function ghostMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color('#5dffb0') }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vL; varying vec3 vV; void main() { vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vL; varying vec3 vV; uniform vec3 uC; uniform float uT; void main() { float f = pow(max(1.0 - abs(dot(normalize(vN), vV)), 0.0), 1.6); float s = 0.5 + 0.5 * sin(vL.y * 9.0 - uT * 5.0); gl_FragColor = vec4(uC * (0.55 + f * 1.3), 0.2 + f * 0.5 + s * 0.1); }',
  });
}
