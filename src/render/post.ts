import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (frag: string, uniforms: Record<string, { value: unknown }>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 vUv;\n${frag}`, uniforms: uniforms as never, depthTest: false, depthWrite: false, ...extra });

/** Pós-processamento próprio: brilho em cascata, curva ACES, vinheta e tom de cor conforme a saúde do planeta. */
export class Post {
  private rt: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = [];
  private tri: THREE.Mesh; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera();
  readonly u = { tScene: { value: null as THREE.Texture | null }, tBloom: { value: null as THREE.Texture | null }, uBloom: { value: 0.55 }, uExp: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uVig: { value: 0.32 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uTime: { value: 0 }, uHaze: { value: new THREE.Vector4(0, 0, 0, 0) }, uHeat: { value: 0 }, uPx: { value: new THREE.Vector2() } };
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private bright: THREE.ShaderMaterial; private final: THREE.ShaderMaterial;
  bloom = true;
  constructor(private r: THREE.WebGLRenderer, samples = 4) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    for (let i = 0; i < 5; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri);
    // Uma conta inválida em um único ponto viraria um clarão branco ao passar pelo brilho: `ok` barra o ponto antes.
    const ok = 'bool ok(vec3 c) { return !any(isnan(c)) && !any(isinf(c)) && c.r > -100.0 && c.r < 6e4 && c.g > -100.0 && c.g < 6e4 && c.b > -100.0 && c.b < 6e4; }';
    const box = 'uniform sampler2D t; uniform vec2 px; vec3 q(vec2 o) { return texture2D(t, vUv + o * px).rgb; }';
    this.bright = pass(`${box} ${ok} vec3 g(vec2 o) { vec3 c = q(o); return ok(c) ? c : vec3(0.0); } void main() { vec3 c = (g(vec2(-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.))) * 0.25; c = min(c, vec3(12.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.95, 1.9, l), 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.down = pass(`${box} void main() { vec3 c = q(vec2(0.)) * 4.0 + q(vec2(-1.)) + q(vec2(1.,-1.)) + q(vec2(-1.,1.)) + q(vec2(1.)); gl_FragColor = vec4(c / 8.0, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.up = pass(`${box} void main() { vec3 c = (q(vec2(-1.)) + q(vec2(1.,-1.)) + q(vec2(-1.,1.)) + q(vec2(1.))) + 2.0 * (q(vec2(1.,0.)) + q(vec2(-1.,0.)) + q(vec2(0.,1.)) + q(vec2(0.,-1.))) + 4.0 * q(vec2(0.)); gl_FragColor = vec4(c / 16.0, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.final = pass(/* glsl */ `
uniform sampler2D tScene, tBloom; uniform vec2 uPx; ${ok}
vec3 sharp(vec2 uv) { vec3 c = texture2D(tScene, uv).rgb; if (ok(c)) return c; vec3 s = vec3(0.0); float n = 0.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec3 v = texture2D(tScene, uv + vec2(cos(a), sin(a)) * uPx * 1.6).rgb; if (ok(v)) { s += v; n += 1.0; } } return n > 0.0 ? s / n : vec3(0.0); }
uniform float uBloom, uExp, uSat, uVig, uTime, uHeat; uniform vec3 uTint; uniform vec4 uFlash, uHaze;
vec3 aces(vec3 v) { v = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0); }
void main() {
  vec2 uv = vUv; uv.x += sin(uv.y * 60.0 + uTime * 3.0) * 0.0009 * uHeat; uv.y += sin(uv.x * 48.0 - uTime * 2.4) * 0.0007 * uHeat;
  vec3 c = sharp(uv) + texture2D(tBloom, vUv).rgb * uBloom;
  vec2 p = vUv - 0.5; float r = dot(p, p);
  c = mix(c, uHaze.rgb, uHaze.a * (0.55 + 0.9 * r));
  c *= uExp * uTint; c = aces(c * 1.15);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uSat);
  c *= 1.0 - uVig * smoothstep(0.12, 0.72, r * 1.5);
  c = mix(c, uFlash.rgb, uFlash.a);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`, this.u);
  }
  setSize(w: number, h: number) { this.rt.setSize(w, h); this.u.uPx.value.set(1 / w, 1 / h); this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  private draw(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, src?: THREE.WebGLRenderTarget) {
    if (src) { m.uniforms.t.value = src.texture; m.uniforms.px.value.set(1 / src.width, 1 / src.height); }
    this.tri.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam);
  }
  render(scene: THREE.Scene, cam: THREE.Camera, to: THREE.WebGLRenderTarget | null = null) {
    const r = this.r, ac = r.autoClear;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    r.autoClear = false;
    if (this.bloom) {
      this.draw(this.bright, this.mips[0], this.rt);
      for (let i = 1; i < 5; i++) this.draw(this.down, this.mips[i], this.mips[i - 1]);
      for (let i = 4; i > 0; i--) this.draw(this.up, this.mips[i - 1], this.mips[i]);
    } else { r.setRenderTarget(this.mips[0]); r.clear(); }
    this.u.tScene.value = this.rt.texture; this.u.tBloom.value = this.mips[0].texture;
    this.draw(this.final, to); r.setRenderTarget(null); r.autoClear = ac;
  }
  dispose() { this.rt.dispose(); this.mips.forEach((m) => m.dispose()); }
}
