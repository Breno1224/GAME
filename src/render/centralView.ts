import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { CamView } from '../sim/systems/central';
import { Post } from './post';

/** Telas da Central: cada quadro do jogo filma um lugar de verdade, em baixa resolução, e cada tela guarda a última imagem. */
export const LIVE_W = 384, LIVE_H = 216;
export interface LiveRect { /** Qual câmera (−1 é a tela grande). */ i: number; x: number; y: number; w: number; h: number }
const FS = /* glsl */ `varying vec2 vUv; uniform sampler2D map; uniform float uT, uOn, uLines, uCut, uRaw;
float n(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 q = vUv - 0.5; vec2 uv = 0.5 + q * (1.0 + dot(q, q) * 0.035); vec3 c = texture2D(map, clamp(uv, 0.0, 1.0)).rgb;
  float s = 0.965 + 0.035 * sin(vUv.y * uLines * 6.2831853); float cut = uCut * step(0.55, n(vec2(floor(vUv.y * 60.0), floor(uT * 24.0)))); c = mix(c, vec3(n(vUv * 90.0 + uT)) * vec3(0.55, 0.8, 0.78), cut * 0.7);
  c *= s * (1.0 - dot(q, q) * 0.55); c = mix(vec3(0.02, 0.05, 0.06) + 0.03 * n(vUv * 70.0 + uT), c, uOn); if (uRaw < 0.5) c = pow(max(c, 0.0), vec3(2.2)) * 1.25; gl_FragColor = vec4(c, 1.0);
}`;
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
interface Screen { rt: THREE.WebGLRenderTarget; key: string; sway: number; cut: number; seen: boolean; mats: THREE.ShaderMaterial[] }
export type Shoot = (v: CamView, sway: number, to: THREE.WebGLRenderTarget, post: Post) => void;
export class CentralView {
  /** Cena plana em pixels da tela, para o painel; na sala, os mesmos materiais vão nos monitores. */
  readonly scene = new THREE.Scene(); readonly cam = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10); rects: LiveRect[] = []; big = 0; on = true;
  private list: Screen[] = []; private large: Screen; private small: Post; private wide: Post; private quads = new Map<number, THREE.Mesh>(); private geo = new THREE.PlaneGeometry(1, 1); private turn = 0; private t = 0; private size = 0;
  constructor(r: THREE.WebGLRenderer, n: number) {
    const mk = (w: number, h: number): Screen => ({ rt: new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false }), key: '', sway: Math.random() * 6, cut: 1, seen: false, mats: [] });
    for (let i = 0; i < n; i++) this.list.push(mk(LIVE_W, LIVE_H)); this.large = mk(LIVE_W, LIVE_H); this.small = new Post(r, 2); this.small.setSize(LIVE_W, LIVE_H); this.wide = new Post(r, 4); this.wide.setSize(LIVE_W, LIVE_H); this.scene.background = new THREE.Color('#070d10');
  }
  mat(i: number, raw: boolean) { const s = i < 0 ? this.large : this.list[i], m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: s.rt.texture }, uT: { value: 0 }, uOn: { value: 1 }, uLines: { value: i < 0 ? 150 : 90 }, uCut: { value: 0 }, uRaw: { value: raw ? 1 : 0 } }, depthTest: !raw, depthWrite: !raw }); s.mats.push(m); return m; }
  /** Filma uma tela por vez. `views` traz o que cada câmera mostra agora. A tela grande ganha metade dos quadros. */
  step(dt: number, views: (CamView | null)[], shoot: Shoot, withBig: boolean, wideW = 0) {
    this.t += dt; if (withBig && wideW && Math.abs(wideW - this.size) > 24) { this.size = wideW; const h = Math.round((wideW * 9) / 16); this.large.rt.setSize(wideW, h); this.wide.setSize(wideW, h); }
    const film = (s: Screen, v: CamView | null, p: Post) => { if (!v) { s.key = ''; return; } if (v.key !== s.key) { if (s.key) s.cut = 1; s.key = v.key; } shoot(v, s.sway, s.rt, p); s.seen = true; };
    if (this.on) { this.turn++; if (withBig && this.turn % 2) film(this.large, views[this.big], this.wide); else { let i = Math.floor(this.turn / (withBig ? 2 : 1)) % this.list.length; const cold = this.list.findIndex((s, k) => !s.seen && views[k]); if (cold >= 0) i = cold; film(this.list[i], views[i], this.small); } }
    [...this.list, this.large].forEach((s, i) => { s.sway += dt * 0.05; s.cut = Math.max(0, s.cut - dt * 2.4); const v = i < this.list.length ? views[i] : views[this.big], on = this.on && s.seen && !!v; for (const m of s.mats) { m.uniforms.uT.value = this.t % 50; m.uniforms.uCut.value = s.cut; m.uniforms.uOn.value += ((on ? 1 : 0) - m.uniforms.uOn.value) * Math.min(1, dt * 6); } });
  }
  /** Monta o painel: uma imagem embaixo de cada moldura da interface. */
  flat(w: number, h: number) {
    this.cam.right = w; this.cam.top = h; this.cam.updateProjectionMatrix(); const seen = new Set<number>();
    for (const r of this.rects) { let m = this.quads.get(r.i); if (!m) { m = new THREE.Mesh(this.geo, this.mat(r.i, true)); m.frustumCulled = false; this.quads.set(r.i, m); this.scene.add(m); } seen.add(r.i); m.position.set(r.x + r.w / 2, h - r.y - r.h / 2, 0); m.scale.set(r.w, r.h, 1); m.visible = r.w > 2; }
    for (const [i, m] of this.quads) if (!seen.has(i)) m.visible = false;
  }
  swap(i: number) { if (i === this.big) return; this.big = i; this.large.cut = 1; this.large.key = ''; }
  /** Troca de câmera: um chiado rápido em vez do corte seco. */
  recut(i: number) { const s = this.list[i]; if (s) { s.cut = 1; s.seen = false; } if (i === this.big) this.large.cut = 1; }
  photo(r: THREE.WebGLRenderer): string { const { width: w, height: h } = this.large.rt, px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(this.large.rt, 0, 0, w, h, px); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!, im = c.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c.putImageData(im, 0, 0); const o = document.createElement('canvas'); o.width = 400; o.height = 225; const q = o.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(cv, 0, 0, 400, 225); return o.toDataURL('image/jpeg', 0.72); }
  dispose() { for (const s of [...this.list, this.large]) { s.rt.dispose(); for (const m of s.mats) m.dispose(); } this.geo.dispose(); this.small.dispose(); this.wide.dispose(); }
}
export const liveViews = (sim: Sim, view: (k: string) => CamView | null) => sim.s.central.cams.map(view);
