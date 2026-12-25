import * as THREE from 'three';
import { R } from '../sim/planet/planet';
import { clamp, lerp, smoothstep } from '../core/math';

export const DIST_MIN = 13, DIST_ORBIT = 640;
export type ViewLevel = 'perto' | 'regiao' | 'panorama' | 'orbita';
export const viewLevel = (d: number): ViewLevel => (d < 48 ? 'perto' : d < 130 ? 'regiao' : d < 330 ? 'panorama' : 'orbita');

/** Câmera que anda sobre a esfera. O rumo é transportado em paralelo: não há polo nem salto. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(30, 1, 0.5, 2400);
  /** Direção do alvo (unitária) e rumo tangente. */
  readonly target = new THREE.Vector3(0, 1, 0);
  readonly heading = new THREE.Vector3(1, 0, 0);
  dist = 46; want = 46; max = DIST_ORBIT; ground = 2;
  /** Acompanha algo que voa: direção e altitude a cada quadro. `lift` é a altitude atual da câmera acima do chão. */
  ride: (() => { d: { x: number; y: number; z: number }; alt: number } | null) | null = null; lift = 0; private hold0 = 0;
  private vel = new THREE.Vector2(); private goal: THREE.Vector3 | null = null; private yaw = 0; private shakeT = 0;
  private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly side = new THREE.Vector3();

  lookAt(d: { x: number; y: number; z: number }, heading?: THREE.Vector3) { this.target.set(d.x, d.y, d.z).normalize(); if (heading) this.heading.copy(heading); this.ortho(); this.goal = null; }
  /** Voo suave até um ponto. */
  flyTo(d: { x: number; y: number; z: number }, dist?: number) { this.ride = null; this.goal = new THREE.Vector3(d.x, d.y, d.z).normalize(); if (dist) this.want = Math.min(dist, this.max); }
  get flying() { return !!this.goal; }
  /** Passa a acompanhar um objeto em voo. */
  track(f: NonNullable<CameraRig['ride']>, dist?: number) { this.ride = f; this.hold0 = 0; this.goal = null; this.vel.set(0, 0); if (dist) this.want = Math.min(dist, this.max); }
  /** Solta o objeto acompanhado e volta à altura do chão. */
  release() { if (this.ride) { this.ride = null; this.want = Math.max(this.want, 44); } }
  /** Guarda a posição da câmera e devolve a função que a restaura (usado para fotografar de outro ângulo). */
  hold(): () => void { const ride = this.ride, lift = this.lift; this.ride = null; this.lift = 0; const t = this.target.clone(), h = this.heading.clone(), { dist, want, ground, goal, yaw, shakeT } = this, v = this.vel.clone(); this.vel.set(0, 0); this.yaw = 0; this.shakeT = 0; return () => { this.ride = ride; this.lift = lift; this.target.copy(t); this.heading.copy(h); this.dist = dist; this.want = want; this.ground = ground; this.goal = goal; this.yaw = yaw; this.shakeT = shakeT; this.vel.copy(v); }; }
  shake(k: number) { this.shakeT = Math.max(this.shakeT, k); }
  private ortho() { this.heading.addScaledVector(this.target, -this.heading.dot(this.target)); if (this.heading.lengthSq() < 1e-6) this.heading.set(this.target.y, -this.target.x, 0.01); this.heading.normalize(); }
  private move(dir: THREE.Vector3, ang: number) {
    if (Math.abs(ang) < 1e-9) return;
    this.v.crossVectors(this.target, dir).normalize(); this.q.setFromAxisAngle(this.v, ang);
    this.target.applyQuaternion(this.q).normalize(); this.heading.applyQuaternion(this.q); this.ortho();
  }
  /** Arrasta o terreno: valores em unidades do mundo (direita, frente). */
  pan(right: number, fwd: number, impulse = false) {
    this.goal = null; if (right || fwd) this.release();
    if (impulse) { this.vel.x += right; this.vel.y += fwd; return; }
    this.side.crossVectors(this.heading, this.target); this.move(this.side, right / R); this.move(this.heading, fwd / R);
  }
  fling(right: number, fwd: number) { this.vel.set(right, fwd); }
  rotate(a: number) { this.yaw += a; }
  /** Ajusta o campo de visão à tela e o afastamento máximo para o planeta inteiro caber, com folga para a atmosfera. */
  fit(w: number, h: number) {
    this.cam.aspect = w / h; this.cam.fov = w < h ? 42 : 30; this.cam.updateProjectionMatrix();
    const half = Math.atan(Math.tan((this.cam.fov * Math.PI) / 360) * Math.min(1, this.cam.aspect));
    this.max = Math.max(DIST_ORBIT, (R * 1.08) / Math.sin(half) - R); this.want = Math.min(this.want, this.max);
  }
  zoom(f: number) { this.want = clamp(this.want * f, DIST_MIN, this.max); }
  /** Unidades do mundo por pixel no plano do alvo. */
  unitsPerPx(h: number) { return (2 * this.dist * Math.tan((this.cam.fov * Math.PI) / 360)) / h; }
  private get far() { return smoothstep(150, 420, this.dist); }
  /** 1 quando a câmera subiu até a órbita junto com um satélite. */
  get space() { return smoothstep(10, 44, this.lift); }
  /** Quanto a cena deve parecer vista do espaço. */
  get orbitK() { return Math.max(this.far, this.space); }
  /** Distância que decide detalhes do planeta: de um satélite, o chão está longe mesmo com a câmera perto do alvo. */
  get view() { return this.dist + this.lift * 4.6; }

  update(dt: number, groundH: number) {
    const k = 1 - Math.exp(-dt * 7);
    this.dist = Math.exp(lerp(Math.log(this.dist), Math.log(this.want), k));
    this.ground = lerp(this.ground, groundH, 1 - Math.exp(-dt * 5));
    const p = this.ride?.() ?? null; if (this.ride && !p) this.release();
    this.lift = lerp(this.lift, p?.alt ?? 0, 1 - Math.exp(-dt * (p ? 1.6 + this.hold0 * 5 : 2.2))); if (this.lift < 0.02 && !p) this.lift = 0;
    if (p) {
      this.hold0 = Math.min(4, this.hold0 + dt); this.v.set(p.d.x, p.d.y, p.d.z); const a = this.target.angleTo(this.v);
      if (a > 1e-5) { this.v.addScaledVector(this.target, -this.v.dot(this.target)).normalize(); this.move(this.v.clone(), a * (1 - Math.exp(-dt * (2 + this.hold0 * 9)))); }
    } else if (this.goal) {
      const a = this.target.angleTo(this.goal);
      if (a < 0.0004) this.goal = null;
      else { this.v.copy(this.goal).addScaledVector(this.target, -this.goal.dot(this.target)).normalize(); const d = this.v.clone(); this.move(d, a * (1 - Math.exp(-dt * 4.2))); }
    }
    if (this.vel.lengthSq() > 1e-4) { this.side.crossVectors(this.heading, this.target); this.move(this.side, (this.vel.x * dt) / R); this.move(this.heading, (this.vel.y * dt) / R); this.vel.multiplyScalar(Math.exp(-dt * 6)); }
    if (Math.abs(this.yaw) > 1e-5) { const y = this.yaw * k; this.heading.applyAxisAngle(this.target, y); this.yaw -= y; }
    // Inclinação: isométrica de perto, vertical na órbita.
    const o = this.far, pitch = lerp(lerp(0.74, 0.98, smoothstep(20, 150, this.dist)), Math.PI / 2 - 0.02, o);
    const base = R + (this.ground * (1 - this.space) + this.lift) * (1 - o);
    const pos = this.cam.position.copy(this.target).multiplyScalar(base + this.dist * Math.sin(pitch)).addScaledVector(this.heading, -this.dist * Math.cos(pitch));
    if (this.shakeT > 0.001) { this.shakeT *= Math.exp(-dt * 3.4); const s = this.shakeT * this.dist * 0.012, t = performance.now() * 0.03; pos.x += Math.sin(t * 1.3) * s; pos.y += Math.sin(t * 1.7 + 1) * s; pos.z += Math.cos(t * 1.1) * s; }
    this.cam.up.copy(this.heading).addScaledVector(this.target, 0.3).normalize();
    this.v.copy(this.target).multiplyScalar(base * (1 - o));
    this.cam.lookAt(this.v);
    this.cam.near = Math.max(0.5, this.dist * 0.04); this.cam.far = this.dist + R * 2.2 + 60 + this.lift * 3;
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
}
