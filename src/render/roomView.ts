import * as THREE from 'three';
import { ROOMS, type RoomKind } from '../data/rooms';
import type { Sim } from '../sim/sim';
import type { Colonist } from '../sim/state';
import { clamp, lerp } from '../core/math';
import { Kit } from './models/kit';
import type { ModelMat } from './models/material';
import { Person } from './models/people';
import type { CentralView } from './centralView';
import { isArk, MONITORS, ROOM_H, roomKit, tinted, windowFrame, windowsOf, type RoomCtx } from './models/rooms';
import { U } from './shared';

/** Alguém na sala: lugar, direção do olhar e pose. */
export interface Guest { c: Colonist; x: number; y: number; z: number; fx: number; fz: number; anim: Colonist['anim']; pace: number }
/** Uma sala vista pela frente aberta, como uma casa de bonecas. Só ela é desenhada enquanto alguém está dentro. */
export class RoomView {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(42, 1, 0.1, 60); readonly sky = new THREE.Color('#9fd0ff'); yaw = 0; tilt = 0.4; zoom = 1; /** Parte de baixo da tela coberta por opções (0 a 1): a sala sobe. */ lift = 0; /** O mesmo para a direita, com o celular deitado. */ aside = 0; /** Meio do caminho entre quem conversa: a câmera se aproxima. */ talk: { x: number; z: number } | null = null; private close = 0; private people = new Map<string, Person>(); private geos: THREE.BufferGeometry[] = [];
  private sun = new THREE.DirectionalLight('#fff0d8', 2); private hemi = new THREE.HemisphereLight('#ffffff', '#6a5a4a', 1); private lamps: THREE.PointLight[] = []; private glass = new THREE.MeshBasicMaterial({ color: '#9fd0ff' }); private eye = new THREE.Vector3(0, 1.1, 0); private first = true; private v = new THREE.Vector3();
  constructor(readonly kind: RoomKind, ctx: RoomCtx, private mat: ModelMat, env: THREE.Texture | null) {
    this.ark = isArk(kind) ? ctx.ark : undefined; const D = ROOMS[kind], up = 2, put = (k: Kit) => { const g = k.geo(); g.translate(0, up, 0); this.geos.push(g); const m = new THREE.Mesh(g, mat); m.position.y = -up; m.castShadow = m.receiveShadow = true; this.scene.add(m); }; put(roomKit(kind, ctx));
    const wk = new Kit(); for (const q of windowsOf(kind)) { windowFrame(wk, q, !!this.ark); const g = new THREE.PlaneGeometry(q.w, q.h); this.geos.push(g); const m = new THREE.Mesh(g, this.ark ? this.space(q.w, q.h) : this.glass); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry; this.scene.add(m); } put(wk);
    const s = this.sun, c = s.shadow.camera, r = Math.max(D.w, D.d) * 0.68; s.position.set(-3.2, 8, 7); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 24; this.scene.add(s, s.target, this.hemi);
    for (const x of [-D.w * 0.24, D.w * 0.24]) { const p = new THREE.PointLight(tinted(kind, ctx.decor).lamp, 9, 9, 1.7); p.position.set(x, ROOM_H - 0.75, -0.1); this.lamps.push(p); this.scene.add(p); } this.scene.background = new THREE.Color('#0a0d10'); this.scene.environment = env; this.scene.environmentIntensity = 0.35; if (this.ark) { this.lamp = new THREE.PointLight('#ffe9c4', 0, 8, 1.1); this.scene.add(this.lamp); }
  }
  private ark?: RoomCtx['ark']; private lamp: THREE.PointLight | null = null; private pics: { dispose(): void }[] = [];
  /** Vista da nave: estrelas e a curva do planeta, com as cores de agora. */
  private space(w: number, h: number) {
    const c = document.createElement('canvas'), k = Math.min(200, 1400 / w); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d')!, W = c.width, H = c.height, a = this.ark!; x.fillStyle = '#050912'; x.fillRect(0, 0, W, H); let n = 7; const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < W * H / 900; i++) { x.globalAlpha = 0.25 + rnd() * 0.75; x.fillStyle = ['#ffffff', '#cfe0ff', '#ffe6c4'][Math.floor(rnd() * 3)]; const r = 0.5 + rnd() * rnd() * 1.9; x.beginPath(); x.arc(rnd() * W, rnd() * H, r, 0, 7); x.fill(); } x.globalAlpha = 1;
    const cx = W * 0.6, r = Math.max(W * 0.42, H * 0.95), cy = H * 0.42 + r, halo = x.createRadialGradient(cx, cy, r * 0.97, cx, cy, r * 1.1); halo.addColorStop(0, 'rgba(150,205,240,.75)'); halo.addColorStop(1, 'rgba(120,180,230,0)'); x.fillStyle = halo; x.beginPath(); x.arc(cx, cy, r * 1.1, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip(); x.fillStyle = a.land; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const g = rnd() < a.green; x.globalAlpha = 0.5; x.fillStyle = g ? (rnd() > 0.5 ? '#5f9a4a' : '#3f7fa8') : rnd() > 0.5 ? '#00000022' : '#ffffff1c'; x.beginPath(); x.ellipse(rnd() * W, H * 0.42 + rnd() * H, 20 + rnd() * W * 0.09, 6 + rnd() * H * 0.07, rnd() * 0.6 - 0.3, 0, 7); x.fill(); }
    x.globalAlpha = 0.4; x.fillStyle = '#ffffff'; for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(rnd() * W, H * 0.45 + rnd() * H * 0.6, 24 + rnd() * W * 0.08, 2 + rnd() * 6, -0.12, 0, 7); x.fill(); } x.globalAlpha = 1; const sh = x.createLinearGradient(cx - r, 0, cx + r, 0); sh.addColorStop(0, 'rgba(255,245,220,.22)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(2,5,14,.78)'); x.fillStyle = sh; x.fillRect(0, 0, W, H); x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t }); this.pics.push(t, m); return m;
  }
  /** Liga as imagens da Central nos monitores da parede. */
  monitors(C: CentralView) { if (this.tv.length) return; MONITORS.forEach((q, i) => { const g = new THREE.PlaneGeometry(q.w, q.h); this.geos.push(g); const m = new THREE.Mesh(g, C.mat(i, false)); m.position.set(q.x, q.y + q.h / 2, q.z + 0.02); this.scene.add(m); this.tv.push(m); }); }
  private tv: THREE.Mesh[] = [];
  look(dx: number, dy: number) { this.yaw = clamp(this.yaw + dx, -0.75, 0.75); this.tilt = clamp(this.tilt + dy, 0.12, 0.95); }
  /** `at` é quem está sendo conduzido: a câmera acompanha de leve. */
  frame(sim: Sim, dt: number, guests: Guest[], at: { x: number; z: number }, aspect: number) {
    const D = ROOMS[this.kind], night = U.uNight.value, tall = aspect < 1; this.sun.intensity = lerp(2.3, 0.22, night); this.sun.color.set(night > 0.5 ? '#8fa8ff' : '#ffeccd'); this.hemi.intensity = lerp(1.05, 0.42, night); this.hemi.color.set(night > 0.5 ? '#a9b8e6' : '#ffffff'); for (const l of this.lamps) l.intensity = lerp(4, 11, night); if (this.ark) this.ship(dt, guests[0], D.w);
    this.glass.color.copy(this.sky).multiplyScalar(lerp(1.4, 0.3, night)).lerp(new THREE.Color('#ffffff'), lerp(0.35, 0.02, night));
    const seen = new Set<string>(); for (const g of guests) { let p = this.people.get(g.c.id); if (!p) { p = new Person(g.c, this.mat); if (this.ark) p.seal = !this.ark.main; this.people.set(g.c.id, p); this.scene.add(p.root); } seen.add(g.c.id); p.place(sim, dt, g.x, g.y, g.z, g.fx, g.fz, g.anim, g.pace); } for (const [id, p] of this.people) p.root.visible = seen.has(id);
    const goal = this.talk ? this.v.set(this.talk.x, tall ? 0.9 : 0.72, this.talk.z) : this.v.set(at.x * (D.w > 11 ? 0.88 : tall ? 0.85 : 0.5), 1.05, at.z * 0.35 - 0.35); this.close += ((this.talk ? 1 : 0) - this.close) * (1 - Math.exp(-dt * 3.5)); if (this.first) { this.eye.copy(goal); this.first = false; } else this.eye.lerp(goal, 1 - Math.exp(-dt * 4)); const d = lerp((tall ? 7.4 : D.d * 0.5 + 4.3) * this.zoom, tall ? 5.4 : 4.3, this.close), ct = Math.cos(this.tilt), far = d * (1 + this.aside * 0.55);
    this.cam.aspect = aspect; this.cam.fov = tall ? 56 : 40; this.cam.position.set(this.eye.x + Math.sin(this.yaw) * ct * far, this.eye.y + Math.sin(this.tilt) * far, this.eye.z + Math.cos(this.yaw) * ct * far); this.cam.lookAt(this.eye); if (this.lift || this.aside) this.cam.setViewOffset(1000, 1000, this.aside * 500, this.lift * 500, 1000, 1000); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  /** Na nave não há dia nem noite: ou a sala tem luz, ou só a lanterna do capacete. */
  private lum = -1; private ship(dt: number, me: Guest | undefined, w: number) { const L = this.ark!.lit ? 1 : 0; this.lum = this.lum < 0 ? L * 0.15 : this.lum + (L - this.lum) * (1 - Math.exp(-dt * 2.6)); const k = this.lum; this.sun.intensity = lerp(0.05, 1.25, k); this.sun.color.set('#e8f1ff'); this.hemi.intensity = lerp(0.3, 0.95, k); this.hemi.color.set(k > 0.5 ? '#ffffff' : '#7f95c8'); this.scene.environmentIntensity = lerp(0.06, 0.32, k); for (const l of this.lamps) { l.intensity = k * (w > 11 ? 12 : 8); l.distance = w > 11 ? 12 : 9; } if (this.lamp && me) { this.lamp.position.set(me.x + me.fx * 0.15, 2.1, me.z + me.fz * 0.15 + 0.75); this.lamp.intensity = lerp(5.2, 0.4, k); } }
  project(x: number, y: number, z: number, w: number, h: number) { const p = this.v.set(x, y, z).project(this.cam); return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, on: p.z < 1 }; }
  dispose() { for (const g of this.geos) g.dispose(); for (const p of this.people.values()) p.dispose(); this.glass.dispose(); this.sun.dispose(); for (const l of this.lamps) l.dispose(); this.lamp?.dispose(); for (const p of this.pics) p.dispose(); }
}
