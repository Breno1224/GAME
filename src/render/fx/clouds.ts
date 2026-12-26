import * as THREE from 'three';
import { R } from '../../sim/planet/planet';
import { Noise3, hash01 } from '../../core/rng';
import { U } from '../shared';

const N = 46, PUFF = 9;
/** Nuvens em blocos, como nas referências: surgem com a hidrosfera e somem quando a câmera desce. */
export class Clouds {
  readonly mesh: THREE.Mesh; readonly u; private first = true;
  constructor(seed: number) {
    const ico = new THREE.IcosahedronGeometry(1, 2), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', ico.attributes.position); g.setAttribute('normal', ico.attributes.normal);
    const a = new Float32Array(N * PUFF * 4), b = new Float32Array(N * PUFF * 4), nz = new Noise3(seed); void nz;
    for (let c = 0; c < N; c++) {
      const y = 1 - (2 * (c + 0.5)) / N, r = Math.sqrt(1 - y * y), ph = c * 2.39996 + hash01(c, seed) * 0.6, d = new THREE.Vector3(Math.cos(ph) * r, y, Math.sin(ph) * r), e = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), f = new THREE.Vector3().crossVectors(d, e), S = 0.7 + hash01(c, 5) * 0.8;
      for (let p = 0; p < PUFF; p++) { const i = c * PUFF + p, t = (p - (PUFF - 1) / 2) / PUFF, q = d.clone().addScaledVector(e, (t * 24 * S + (hash01(i, 2) - 0.5) * 3) / R).addScaledVector(f, ((hash01(i, 3) - 0.5) * 9 * S) / R).normalize(); a.set([q.x, q.y, q.z, (1.6 + hash01(i, 4) * 2.4 * (1 - Math.abs(t) * 1.3)) * S * 1.15], i * 4); b.set([hash01(c, 7), hash01(i, 8), S, 0], i * 4); }
    }
    g.setAttribute('ia', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('ib', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = N * PUFF; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.u = { uTime: U.uTime, uFlat: U.uFlat, uSun: U.uSun, uSunColor: U.uSunColor, uCover: { value: 0 }, uFade: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: this.u, depthWrite: true,
      vertexShader: /* glsl */ `attribute vec4 ia, ib; uniform float uTime, uCover, uFlat; varying vec3 n, w; varying float vS;
void main() { float on = smoothstep(ib.x - 0.08, ib.x + 0.08, uCover); float a = uTime * 0.0045 * (0.7 + ib.x * 0.6), c = cos(a), s = sin(a); vec3 d = vec3(ia.x * c - ia.z * s, ia.y, ia.x * s + ia.z * c);
  float sz = ia.w * on * (1.0 + 0.06 * sin(uTime * 0.4 + ib.y * 20.0)); vec3 p = position; float k = dot(p, d); p -= d * k * 0.42; if (k < 0.0) p += d * k * -0.25; p *= 1.0 + 0.14 * sin(position.x * 5.0 + ib.y * 30.0) * cos(position.z * 4.0 + position.y * 3.0);
  w = d * (${(R - 6).toFixed(1)} + (29.0 + ib.x * 7.0) * uFlat + ib.y * 1.6) + p * sz; n = normalize(normal + d * 0.35); vS = k; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 n, w; varying float vS; uniform vec3 uSun, uSunColor, uTint, uAmb; uniform float uFade;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5); }
void main() { if (uFade < 0.99 && h(gl_FragCoord.xy) > uFade) discard; vec3 N = normalize(n), u = normalize(w); float l = dot(N, uSun) * 0.5 + 0.5, d = smoothstep(-0.2, 0.25, dot(u, uSun)); vec3 c = uTint * (uAmb * (0.55 + 0.3 * vS) + uSunColor * pow(max(l, 0.0), 1.5) * d * 0.85); gl_FragColor = vec4(c, 1.0); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
  }
  update(cover: number, dist: number, amb: THREE.Color, dirty: number) {
    const u = this.u, f = Math.min(1, Math.max(0, (dist - 88) / 70)); u.uCover.value = this.first ? cover : u.uCover.value + (cover - u.uCover.value) * 0.02; this.first = false; u.uFade.value = f; u.uAmb.value.copy(amb).multiplyScalar(0.8); u.uTint.value.setRGB(1 - dirty * 0.16, 1 - dirty * 0.3, 1 - dirty * 0.42); this.mesh.visible = f > 0.01 && u.uCover.value > 0.01;
  }
}
