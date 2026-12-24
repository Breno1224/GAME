import * as THREE from 'three';
import { U } from '../shared';

const N = 1500;
/** Poeira, areia, chuva, pólen e vaga-lumes: uma caixa de partículas que acompanha a câmera. */
export class Ambient {
  readonly mesh: THREE.Mesh;
  readonly u = { uTime: U.uTime, uC: { value: new THREE.Vector3() }, uX: { value: new THREE.Vector3() }, uY: { value: new THREE.Vector3() }, uZ: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(60, 22, 60) }, uVel: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uSize: { value: new THREE.Vector2(0.06, 1) }, uAlpha: { value: 0 }, uAdd: { value: 0 }, uTw: { value: 0 }, uOff: { value: new THREE.Vector3() } };
  constructor() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `attribute vec4 seed; uniform float uTime, uTw; uniform vec3 uC, uX, uY, uZ, uBox, uVel, uOff; uniform vec2 uSize; varying vec2 q; varying float vA;
void main() { vec3 l = fract(seed.xyz + (uVel * uTime * (0.75 + seed.w * 0.5) + uOff) / uBox) - 0.5; l.y += 0.5; l *= uBox;
  l.xz += vec2(sin(uTime * 0.9 + seed.w * 40.0), cos(uTime * 0.7 + seed.x * 40.0)) * uTw * 0.8;
  vec3 w = uC + uX * l.x + uY * l.y + uZ * l.z; vec4 mv = viewMatrix * vec4(w, 1.0);
  vec3 dir = (viewMatrix * vec4(uX * uVel.x + uY * uVel.y + uZ * uVel.z, 0.0)).xyz; vec2 d = length(dir.xy) > 0.01 ? normalize(dir.xy) : vec2(0.0, 1.0);
  float s = uSize.x * (0.6 + seed.w * 0.8); mv.xy += (d * position.y * uSize.y + vec2(-d.y, d.x) * position.x) * s;
  float ed = length(l.xz / uBox.xz) * 2.0; vA = (1.0 - smoothstep(0.7, 1.0, ed)) * mix(1.0, 0.5 + 0.5 * sin(uTime * 2.2 + seed.x * 60.0), uTw) * smoothstep(0.0, 1.0, l.y); q = position.xy; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec2 q; varying float vA; uniform vec3 uCol; uniform float uAlpha, uAdd; void main() { float a = max(0.0, 1.0 - dot(q, q)) * vA * uAlpha; gl_FragColor = vec4(uCol * a, a * (1.0 - uAdd)); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  frame(c: THREE.Vector3, up: THREE.Vector3, x: THREE.Vector3) { const u = this.u; u.uC.value.copy(c); u.uY.value.copy(up); u.uX.value.copy(x); u.uZ.value.crossVectors(x, up); }
  set(count: number, o: { box: [number, number, number]; vel: [number, number, number]; c: THREE.ColorRepresentation; size: number; len?: number; a: number; add?: number; tw?: number }) {
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(N, Math.round(count)); this.mesh.visible = count > 0; const u = this.u;
    u.uBox.value.set(...o.box); u.uVel.value.set(...o.vel); u.uCol.value.set(o.c); u.uSize.value.set(o.size, o.len ?? 1); u.uAlpha.value = o.a; u.uAdd.value = o.add ?? 0; u.uTw.value = o.tw ?? 0;
  }
}
