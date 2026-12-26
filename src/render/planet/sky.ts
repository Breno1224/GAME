import * as THREE from 'three';
import { R } from '../../sim/planet/planet';
import { U } from '../shared';

const SKY_FRAG = /* glsl */ `
varying vec3 vDir; uniform vec3 uCam, uSun, uSunColor, uSkyTop, uSkyHor, uLimb; uniform float uDay, uTime, uAurora, uStorm, uSpace;
#define PR ${(R + 1).toFixed(1)}
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  vec3 d = normalize(vDir), up = normalize(uCam); float H = length(uCam), alt = H - PR;
  float inAir = (1.0 - smoothstep(26.0, 210.0, alt)) * (1.0 - uSpace);
  // Espaço: estrelas e nebulosa.
  vec3 q = d * 210.0; vec3 c = floor(q); float s = h13(c); vec3 f = fract(q) - 0.5;
  float star = smoothstep(0.9945, 1.0, s) * smoothstep(0.42, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 1.5 + s * 900.0));
  float neb = pow(max(n3(d * 2.6 + 3.0) * 0.6 + n3(d * 6.0) * 0.4, 0.0), 3.0);
  vec3 space = vec3(0.004, 0.007, 0.016) + vec3(0.03, 0.045, 0.09) * neb + vec3(0.06, 0.025, 0.07) * pow(max(n3(d * 3.1 - 5.0), 0.0), 4.0) + vec3(1.0, 0.95, 0.9) * star * 1.6;
  // Atmosfera vista de fora: brilho na borda do planeta.
  float b = length(cross(uCam, d)), t = -dot(uCam, d);
  float lit = smoothstep(-0.35, 0.55, dot(normalize(uCam + d * max(t, 0.0)), uSun));
  float limb = t > 0.0 ? exp(-max(b - PR, 0.0) / 9.0) * lit : 0.0;
  vec3 col = space + uLimb * limb * 0.85 * (1.0 - inAir);
  // Céu visto de dentro.
  float el = dot(d, up), hz = -sqrt(max(0.0, 1.0 - pow(max(PR / max(H, PR + 0.1), 0.0), 2.0)));
  float e = clamp((el - hz) * 1.25, 0.0, 1.0);
  vec3 sky = mix(uSkyHor, uSkyTop, pow(max(e, 0.0), 0.62));
  float sd = max(dot(d, uSun), 0.0);
  sky += uSunColor * (pow(max(sd, 0.0), 350.0) * 3.0 + pow(max(sd, 0.0), 12.0) * 0.12) * (1.0 - uStorm * 0.8);
  sky += vec3(1.0, 0.45, 0.2) * pow(max(sd, 0.0), 5.0) * (1.0 - e) * 0.35 * (1.0 - abs(uDay * 2.0 - 1.0));
  sky = mix(sky * (0.05 + 0.95 * uDay) + space * (1.0 - uDay), uSkyHor * (0.1 + 0.9 * uDay), uStorm * 0.7);
  col = mix(col, sky, inAir);
  // Aurora: o campo magnético voltou.
  if (uAurora > 0.01 && inAir > 0.0) { float a = n3(vec3(d.xz * 5.0, uTime * 0.07)); float band = exp(-pow(abs((el - 0.24 - a * 0.22) * 6.5), 2.0)) * smoothstep(0.35, 0.8, n3(d * 7.0 + uTime * 0.06));
    col += mix(vec3(0.08, 0.9, 0.42), vec3(0.1, 0.62, 0.55), a) * band * uAurora * 0.55 * (1.0 - uDay * 0.93) * inAir; }
  col += uSunColor * pow(max(sd, 0.0), 2600.0) * 14.0 * (1.0 - inAir);
  gl_FragColor = vec4(col, 1.0);
}`;
const SHELL_FRAG = /* glsl */ `
varying vec3 vP; uniform vec3 uLimb, uSun; uniform float uShell;
void main() {
  // Parâmetro de impacto: quão perto da borda do disco o raio passa. Fora do disco quem brilha é o céu.
  vec3 d = normalize(vP - cameraPosition), n = normalize(vP); float b = length(cross(cameraPosition, d)) / ${(R + 1).toFixed(1)};
  float o = max(b - 1.0, 0.0), lit = smoothstep(-0.3, 0.45, dot(n, uSun));
  float a = pow(max(min(b, 1.0), 0.0), 11.0) * 0.6 * exp(-o * 26.0) * (1.0 - smoothstep(0.045, 0.075, o)) + 0.05 * step(b, 1.0);
  gl_FragColor = vec4(uLimb * lit, clamp(a * lit * uShell, 0.0, 0.9));
}`;

/** Céu, espaço e halo atmosférico, com transição contínua do chão à órbita. */
export class Sky {
  readonly dome: THREE.Mesh; readonly shell: THREE.Mesh;
  readonly u = { uCam: { value: new THREE.Vector3() }, uSun: U.uSun, uSunColor: { value: new THREE.Color(1, 1, 1) }, uSkyTop: { value: new THREE.Color() }, uSkyHor: { value: new THREE.Color() }, uLimb: { value: new THREE.Color() }, uDay: { value: 1 }, uTime: U.uTime, uAurora: { value: 0 }, uStorm: U.uStorm, uShell: { value: 0 }, uSpace: { value: 0 } };
  constructor() {
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, fragmentShader: SKY_FRAG,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); gl_Position = p.xyww; }' }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(R + 13, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, fragmentShader: SHELL_FRAG, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' }));
    this.shell.renderOrder = 6;
  }
}
