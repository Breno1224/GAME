import * as THREE from 'three';
import { ROOMS, type RoomKind } from '../data/rooms';
import type { Sim } from '../sim/sim';
import type { Colonist } from '../sim/state';
import { clamp, lerp } from '../core/math';
import { Kit } from './models/kit';
import type { ModelMat } from './models/material';
import { Person } from './models/people';
import type { CentralView } from './centralView';
import { MONITORS, ROOM_H, roomKit, tinted, windowFrame, windowsOf, type RoomCtx } from './models/rooms';
import { U } from './shared';

/** Alguém na sala: lugar, direção do olhar e pose. */
export interface Guest { c: Colonist; x: number; y: number; z: number; fx: number; fz: number; anim: Colonist['anim']; pace: number }
/** Uma sala vista pela frente aberta, como uma casa de bonecas. Só ela é desenhada enquanto alguém está dentro. */
export class RoomView {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(42, 1, 0.1, 60); readonly sky = new THREE.Color('#9fd0ff'); yaw = 0; tilt = 0.4; zoom = 1; /** Parte de baixo da tela coberta por opções (0 a 1): a sala sobe. */ lift = 0; /** O mesmo para a direita, com o celular deitado. */ aside = 0; /** Meio do caminho entre quem conversa: a câmera se aproxima. */ talk: { x: number; z: number } | null = null; private close = 0; private people = new Map<string, Person>(); private geos: THREE.BufferGeometry[] = [];
  private sun = new THREE.DirectionalLight('#fff0d8', 2); private hemi = new THREE.HemisphereLight('#ffffff', '#6a5a4a', 1); private lamps: THREE.PointLight[] = []; private glass = new THREE.MeshBasicMaterial({ color: '#9fd0ff' }); private eye = new THREE.Vector3(0, 1.1, 0); private first = true; private v = new THREE.Vector3();
  constructor(readonly kind: RoomKind, ctx: RoomCtx, private mat: ModelMat, env: THREE.Texture | null) {
    const D = ROOMS[kind], up = 2, put = (k: Kit) => { const g = k.geo(); g.translate(0, up, 0); this.geos.push(g); const m = new THREE.Mesh(g, mat); m.position.y = -up; m.castShadow = m.receiveShadow = true; this.scene.add(m); }; put(roomKit(kind, ctx));
    const wk = new Kit(); for (const q of windowsOf(kind)) { windowFrame(wk, q); const g = new THREE.PlaneGeometry(q.w, q.h); this.geos.push(g); const m = new THREE.Mesh(g, this.glass); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry; this.scene.add(m); } put(wk);
    const s = this.sun, c = s.shadow.camera, r = Math.max(D.w, D.d) * 0.68; s.position.set(-3.2, 8, 7); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 24; this.scene.add(s, s.target, this.hemi);
    for (const x of [-D.w * 0.24, D.w * 0.24]) { const p = new THREE.PointLight(tinted(kind, ctx.decor).lamp, 9, 9, 1.7); p.position.set(x, ROOM_H - 0.75, -0.1); this.lamps.push(p); this.scene.add(p); } this.scene.background = new THREE.Color('#0a0d10'); this.scene.environment = env; this.scene.environmentIntensity = 0.35;
  }
  /** Liga as imagens da Central nos monitores da parede. */
  monitors(C: CentralView) { if (this.tv.length) return; MONITORS.forEach((q, i) => { const g = new THREE.PlaneGeometry(q.w, q.h); this.geos.push(g); const m = new THREE.Mesh(g, C.mat(i, false)); m.position.set(q.x, q.y + q.h / 2, q.z + 0.02); this.scene.add(m); this.tv.push(m); }); }
  private tv: THREE.Mesh[] = [];
  look(dx: number, dy: number) { this.yaw = clamp(this.yaw + dx, -0.75, 0.75); this.tilt = clamp(this.tilt + dy, 0.12, 0.95); }
  /** `at` é quem está sendo conduzido: a câmera acompanha de leve. */
  frame(sim: Sim, dt: number, guests: Guest[], at: { x: number; z: number }, aspect: number) {
    const D = ROOMS[this.kind], night = U.uNight.value, tall = aspect < 1; this.sun.intensity = lerp(2.3, 0.22, night); this.sun.color.set(night > 0.5 ? '#8fa8ff' : '#ffeccd'); this.hemi.intensity = lerp(1.05, 0.42, night); this.hemi.color.set(night > 0.5 ? '#a9b8e6' : '#ffffff'); for (const l of this.lamps) l.intensity = lerp(4, 11, night);
    this.glass.color.copy(this.sky).multiplyScalar(lerp(1.4, 0.3, night)).lerp(new THREE.Color('#ffffff'), lerp(0.35, 0.02, night));
    const seen = new Set<string>(); for (const g of guests) { let p = this.people.get(g.c.id); if (!p) { p = new Person(g.c, this.mat); this.people.set(g.c.id, p); this.scene.add(p.root); } seen.add(g.c.id); p.place(sim, dt, g.x, g.y, g.z, g.fx, g.fz, g.anim, g.pace); } for (const [id, p] of this.people) p.root.visible = seen.has(id);
    const goal = this.talk ? this.v.set(this.talk.x, tall ? 0.9 : 0.72, this.talk.z) : this.v.set(at.x * (tall ? 0.85 : 0.5), 1.05, at.z * 0.35 - 0.35); this.close += ((this.talk ? 1 : 0) - this.close) * (1 - Math.exp(-dt * 3.5)); if (this.first) { this.eye.copy(goal); this.first = false; } else this.eye.lerp(goal, 1 - Math.exp(-dt * 4)); const d = lerp((tall ? 7.4 : D.d * 0.5 + 4.3) * this.zoom, tall ? 5.4 : 4.3, this.close), ct = Math.cos(this.tilt), far = d * (1 + this.aside * 0.55);
    this.cam.aspect = aspect; this.cam.fov = tall ? 56 : 40; this.cam.position.set(this.eye.x + Math.sin(this.yaw) * ct * far, this.eye.y + Math.sin(this.tilt) * far, this.eye.z + Math.cos(this.yaw) * ct * far); this.cam.lookAt(this.eye); if (this.lift || this.aside) this.cam.setViewOffset(1000, 1000, this.aside * 500, this.lift * 500, 1000, 1000); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  project(x: number, y: number, z: number, w: number, h: number) { const p = this.v.set(x, y, z).project(this.cam); return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, on: p.z < 1 }; }
  dispose() { for (const g of this.geos) g.dispose(); for (const p of this.people.values()) p.dispose(); this.glass.dispose(); this.sun.dispose(); for (const l of this.lamps) l.dispose(); }
}
