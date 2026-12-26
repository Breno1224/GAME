import * as THREE from 'three';

const N = 7000;
export interface Spray { p: THREE.Vector3; v?: THREE.Vector3; /** Espalhamento da posição e da velocidade. */ r?: number; j?: number; n?: number; life?: number; size?: number; grow?: number; c: string | THREE.Color; a?: number; /** 1 = luz pura, 0 = matéria opaca. */ add?: number; g?: number; swirl?: number; soft?: number }
const col = new THREE.Color(), rv = () => Math.random() * 2 - 1;

/** Partículas em anel: a CPU só grava o nascimento; o movimento inteiro é calculado na GPU. */
export class Particles {
  readonly mesh: THREE.Mesh; private i = 0; private lo = N; private hi = 0; private wrap = false; time = 0;
  private a: Record<string, THREE.InstancedBufferAttribute> = {};
  readonly u = { uT: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) } };
  constructor() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, s] of [['p0', 3], ['v0', 3], ['c0', 4], ['t0', 4], ['m0', 4]] as const) { const at = new THREE.InstancedBufferAttribute(new Float32Array(N * s), s); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.a[k] = at; }
    for (let i = 0; i < N; i++) this.a.t0.setXYZW(i, -999, 0.01, 0, 0);
    g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: /* glsl */ `attribute vec3 p0, v0; attribute vec4 c0, t0, m0; uniform float uT; varying vec2 q; varying vec4 vC; varying float vAdd;
void main() { float t = uT - t0.x, k = t / t0.y; if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 up = normalize(p0); float drag = m0.w; float tt = drag > 0.0 ? (1.0 - exp(-drag * t)) / drag : t; vec3 p = p0 + v0 * tt + up * m0.x * t * t * 0.5;
  if (m0.y != 0.0) { vec3 s = normalize(cross(up, vec3(0.31, 0.77, 0.55))), f = cross(s, up); float a = t * m0.y + t0.x * 7.0; p += (s * cos(a) + f * sin(a)) * (0.25 + k * 0.7); }
  float sz = t0.z * (1.0 + t0.w * k); vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += position.xy * sz; gl_Position = projectionMatrix * mv; q = position.xy; vC = vec4(c0.rgb, c0.a * smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.45, 1.0, k))); vAdd = m0.z; }`,
      fragmentShader: `varying vec2 q; varying vec4 vC; varying float vAdd; uniform vec3 uLight; void main() { float r = dot(q, q); if (r > 1.0) discard; float a = vC.a * (vAdd > 0.5 ? pow(max(1.0 - r, 0.0), 2.0) : (1.0 - r)); vec3 c = vC.rgb * mix(uLight, vec3(2.2), vAdd); gl_FragColor = vec4(c * a, a * (1.0 - vAdd)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  emit(o: Spray) {
    col.set(o.c); const n = o.n ?? 1, r = o.r ?? 0, j = o.j ?? 0, v = o.v;
    for (let k = 0; k < n; k++) {
      const i = this.i; this.i = (this.i + 1) % N; if (this.i === 0) this.wrap = true; this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
      this.a.p0.setXYZ(i, o.p.x + rv() * r, o.p.y + rv() * r, o.p.z + rv() * r); this.a.v0.setXYZ(i, (v?.x ?? 0) + rv() * j, (v?.y ?? 0) + rv() * j, (v?.z ?? 0) + rv() * j);
      const b = 0.88 + Math.random() * 0.24; this.a.c0.setXYZW(i, col.r * b, col.g * b, col.b * b, o.a ?? 0.8);
      this.a.t0.setXYZW(i, this.time + Math.random() * 0.06, (o.life ?? 1.5) * (0.75 + Math.random() * 0.5), (o.size ?? 0.2) * (0.7 + Math.random() * 0.6), o.grow ?? 0); this.a.m0.setXYZW(i, o.g ?? 0, o.swirl ?? 0, o.add ?? 1, o.soft ?? 0);
    }
  }
  update(dt: number) {
    this.time += dt; this.u.uT.value = this.time;
    if (this.hi >= this.lo) for (const k in this.a) { const at = this.a[k]; at.clearUpdateRanges(); if (!this.wrap) at.addUpdateRange(this.lo * at.itemSize, (this.hi - this.lo + 1) * at.itemSize); at.needsUpdate = true; }
    this.lo = N; this.hi = -1; this.wrap = false;
  }
}
