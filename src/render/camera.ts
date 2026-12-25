import * as THREE from 'three';
import { R } from '../sim/planet/planet';
import { clamp, lerp, smoothstep } from '../core/math';

export const DIST_MIN = 13, DIST_ORBIT = 640;
/** Corpo em que a câmera pode pousar além do planeta: centro, eixos no mundo e raio. */
export interface Body { c: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3; r: number }
const BODY_MIN = 9, BODY_MAX = 112;
export type ViewLevel = 'perto' | 'regiao' | 'panorama' | 'orbita';
export const viewLevel = (d: number): ViewLevel => (d < 48 ? 'perto' : d < 130 ? 'regiao' : d < 330 ? 'panorama' : 'orbita');

/** Câmera que anda sobre a esfera. O rumo é transportado em paralelo: não há polo nem salto. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(30, 1, 0.5, 2400);
  /** Direção do alvo (unitária) e rumo tangente. */
  readonly target = new THREE.Vector3(0, 1, 0);
  readonly heading = new THREE.Vector3(1, 0, 0);
  /** `whole` é a distância em que o planeta inteiro cabe na tela; `max` vai além, até a lua aparecer junto. */
  dist = 46; want = 46; whole = DIST_ORBIT; max = DIST_ORBIT; ground = 2;
  /** Acompanha algo que voa: direção e altitude a cada quadro. `lift` é a altitude atual da câmera acima do chão. */
  ride: (() => { d: { x: number; y: number; z: number }; alt: number } | null) | null = null; lift = 0; private hold0 = 0;
  private vel = new THREE.Vector2(); private goal: THREE.Vector3 | null = null; private yaw = 0; private shakeT = 0;
  // ------------------------------------------------------------ visita à lua
  /** Enquanto existe, a câmera anda sobre este corpo; o lugar em que ela estava no planeta fica guardado. */
  body: (() => Body) | null = null; bodyK = 0; /** Olhando o planeta de lá, com lente aberta. */ gaze = false; private fov0 = 30; private wide = 0;
  /** Alvo e rumo no referencial do corpo. */
  readonly spot = new THREE.Vector3(0, 0, 1); private readonly north = new THREE.Vector3(0, 1, 0); bodyDist = 40; private bodyWant = 40; private spotGoal: THREE.Vector3 | null = null;
  /** Ponto para onde a câmera olha e a vertical dali, no mundo. */
  readonly focus = new THREE.Vector3(); readonly up = new THREE.Vector3(0, 1, 0); private blend = 1; private fromP = new THREE.Vector3(); private fromQ = new THREE.Quaternion();
  private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly side = new THREE.Vector3();

  lookAt(d: { x: number; y: number; z: number }, heading?: THREE.Vector3) { this.target.set(d.x, d.y, d.z).normalize(); if (heading) this.heading.copy(heading); this.ortho(); this.goal = null; }
  /** Voo suave até um ponto. */
  flyTo(d: { x: number; y: number; z: number }, dist?: number) { this.ride = null; this.goal = new THREE.Vector3(d.x, d.y, d.z).normalize(); if (dist) this.want = Math.min(dist, this.max); }
  get flying() { return !!this.goal; }
  /** Passa a acompanhar um objeto em voo. */
  track(f: NonNullable<CameraRig['ride']>, dist?: number) { this.leaveBody(); this.ride = f; this.hold0 = 0; this.goal = null; this.vel.set(0, 0); if (dist) this.want = Math.min(dist, this.max); }
  /** Pousa a câmera em outro corpo, em um voo suave que contorna o planeta. */
  landOn(f: () => Body, spot: { x: number; y: number; z: number }, dist = 40) { if (!this.body) this.leap(); this.ride = null; this.goal = null; this.vel.set(0, 0); this.body = f; this.gaze = false; this.spot.set(spot.x, spot.y, spot.z).normalize(); this.north.set(0, 1, 0); if (Math.abs(this.spot.y) > 0.9) this.north.set(0, 0, -Math.sign(this.spot.y)); this.orthoSpot(); this.spotGoal = null; this.bodyDist = this.bodyWant = clamp(dist, BODY_MIN, BODY_MAX); }
  flySpot(d: { x: number; y: number; z: number }, dist?: number) { if (this.gaze) this.leap(); this.gaze = false; this.spotGoal = new THREE.Vector3(d.x, d.y, d.z).normalize(); if (dist) this.bodyWant = clamp(dist, BODY_MIN, BODY_MAX); }
  /** De pé na lua, olhando o planeta. */
  watch(spot: { x: number; y: number; z: number }) { if (!this.body) return; this.leap(); this.spot.set(spot.x, spot.y, spot.z).normalize(); this.orthoSpot(); this.spotGoal = null; this.gaze = true; }
  leaveBody() { if (!this.body) return; this.leap(); this.body = null; this.gaze = false; }
  private leap() { this.fromP.copy(this.cam.position); this.fromQ.copy(this.cam.quaternion); this.blend = 0; }
  private orthoSpot() { this.north.addScaledVector(this.spot, -this.north.dot(this.spot)); if (this.north.lengthSq() < 1e-6) this.north.set(this.spot.y, -this.spot.x, 0.01); this.north.normalize(); }
  private moveSpot(dir: THREE.Vector3, ang: number) { if (Math.abs(ang) < 1e-9) return; this.v.crossVectors(this.spot, dir).normalize(); this.q.setFromAxisAngle(this.v, ang); this.spot.applyQuaternion(this.q).normalize(); this.north.applyQuaternion(this.q); this.orthoSpot(); }
  /** Solta o objeto acompanhado e volta à altura do chão. */
  release() { if (this.ride) { this.ride = null; this.want = Math.max(this.want, 44); } }
  /** Guarda a posição da câmera e devolve a função que a restaura (usado para fotografar de outro ângulo). */
  hold(): () => void { const { body, bodyK, blend } = this; this.body = null; this.bodyK = 0; this.blend = 1; const ride = this.ride, lift = this.lift; this.ride = null; this.lift = 0; const t = this.target.clone(), h = this.heading.clone(), { dist, want, ground, goal, yaw, shakeT } = this, v = this.vel.clone(); this.vel.set(0, 0); this.yaw = 0; this.shakeT = 0; return () => { this.body = body; this.bodyK = bodyK; this.blend = blend; this.ride = ride; this.lift = lift; this.target.copy(t); this.heading.copy(h); this.dist = dist; this.want = want; this.ground = ground; this.goal = goal; this.yaw = yaw; this.shakeT = shakeT; this.vel.copy(v); }; }
  shake(k: number) { this.shakeT = Math.max(this.shakeT, k); }
  private ortho() { this.heading.addScaledVector(this.target, -this.heading.dot(this.target)); if (this.heading.lengthSq() < 1e-6) this.heading.set(this.target.y, -this.target.x, 0.01); this.heading.normalize(); }
  private move(dir: THREE.Vector3, ang: number) {
    if (Math.abs(ang) < 1e-9) return;
    this.v.crossVectors(this.target, dir).normalize(); this.q.setFromAxisAngle(this.v, ang);
    this.target.applyQuaternion(this.q).normalize(); this.heading.applyQuaternion(this.q); this.ortho();
  }
  /** Arrasta o terreno: valores em unidades do mundo (direita, frente). */
  pan(right: number, fwd: number, impulse = false) {
    if (this.body) { if (this.gaze) { if (right || fwd) { this.leap(); this.gaze = false; } return; } this.spotGoal = null; if (impulse) { this.vel.x += right; this.vel.y += fwd; return; } const r = this.body().r; this.side.crossVectors(this.north, this.spot); this.moveSpot(this.side, right / r); this.moveSpot(this.north, fwd / r); return; }
    this.goal = null; if (right || fwd) this.release();
    if (impulse) { this.vel.x += right; this.vel.y += fwd; return; }
    this.side.crossVectors(this.heading, this.target); this.move(this.side, right / R); this.move(this.heading, fwd / R);
  }
  fling(right: number, fwd: number) { this.vel.set(right, fwd); }
  rotate(a: number) { this.yaw += a; }
  /** Ajusta o campo de visão à tela e o afastamento máximo para o planeta inteiro caber, com folga para a atmosfera. */
  fit(w: number, h: number) {
    this.cam.aspect = w / h; this.fov0 = this.cam.fov = w < h ? 42 : 30; this.cam.updateProjectionMatrix();
    const half = Math.atan(Math.tan((this.cam.fov * Math.PI) / 360) * Math.min(1, this.cam.aspect));
    this.whole = Math.max(DIST_ORBIT, (R * 1.08) / Math.sin(half) - R); this.max = this.whole * 1.7; this.want = Math.min(this.want, this.max);
  }
  zoom(f: number) { if (this.body) { if (f > 1 && this.bodyWant * f > BODY_MAX * 1.05) this.leaveBody(); else this.bodyWant = clamp(this.bodyWant * f, BODY_MIN, BODY_MAX); return; } this.want = clamp(this.want * f, DIST_MIN, this.max); }
  /** Unidades do mundo por pixel no plano do alvo. */
  unitsPerPx(h: number) { return (2 * (this.body ? this.bodyDist : this.dist) * Math.tan((this.cam.fov * Math.PI) / 360)) / h; }
  private get far() { return smoothstep(150, 420, this.dist); }
  /** 1 quando a câmera subiu até a órbita junto com um satélite. */
  get space() { return Math.max(smoothstep(10, 44, this.lift), this.bodyK); }
  /** Quanto a cena deve parecer vista do espaço. */
  get orbitK() { return Math.max(this.far, this.space); }
  /** Distância que decide detalhes do planeta: de um satélite, o chão está longe mesmo com a câmera perto do alvo. */
  get view() { return lerp(this.dist + this.lift * 4.6, 700, this.bodyK); }

  update(dt: number, groundH: number) {
    this.wide = clamp(this.wide + (this.body && this.gaze ? dt : -dt) / 1.4); this.cam.fov = lerp(this.fov0, 62, smoothstep(0, 1, this.wide)); this.bodyK = clamp(this.bodyK + (this.body ? dt : -dt) / 1.5); if (this.body) return this.onBody(dt);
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
    this.focus.copy(this.target).multiplyScalar(R + this.ground); this.up.copy(this.target); this.glide(dt);
    // De longe, o alcance chega até a lua e o cometa do outro lado do planeta.
    this.cam.near = this.blend < 1 ? 0.5 : Math.max(0.5, this.dist * 0.04); this.cam.far = this.dist + R * 2.2 + 60 + this.lift * 3 + (this.orbitK > 0.05 || this.blend < 1 ? 900 : 0);
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  /** Mistura a posição atual com a de antes do salto: gira em volta do planeta, sem atravessá-lo. */
  private glide(dt: number) {
    if (this.blend >= 1) return; this.blend = Math.min(1, this.blend + dt / 1.7); const e = smoothstep(0, 1, this.blend), p = this.cam.position, a = this.fromP.length(), b = p.length(), w = this.v.copy(this.fromP).normalize().angleTo(p), n = this.side.copy(p).normalize();
    if (w > 0.02 && w < 3.1) { this.q.setFromAxisAngle(this.fromP.clone().cross(n).normalize(), w * e); n.copy(this.fromP).normalize().applyQuaternion(this.q); } else n.lerpVectors(this.v, n, e).normalize();
    p.copy(n).multiplyScalar(lerp(a, b, e)); this.q.copy(this.fromQ).slerp(this.cam.quaternion, e); this.cam.quaternion.copy(this.q);
  }
  private onBody(dt: number) {
    const k = 1 - Math.exp(-dt * 7), B = this.body!(), out = (l: THREE.Vector3, o: THREE.Vector3) => o.set(0, 0, 0).addScaledVector(B.x, l.x).addScaledVector(B.y, l.y).addScaledVector(B.z, l.z); this.bodyDist = Math.exp(lerp(Math.log(this.bodyDist), Math.log(this.bodyWant), k));
    if (this.spotGoal) { const a = this.spot.angleTo(this.spotGoal); if (a < 0.002) this.spotGoal = null; else { const d = this.spotGoal.clone().addScaledVector(this.spot, -this.spotGoal.dot(this.spot)).normalize(); this.moveSpot(d, a * (1 - Math.exp(-dt * 4))); } }
    if (this.vel.lengthSq() > 1e-4) { this.side.crossVectors(this.north, this.spot); this.moveSpot(this.side, (this.vel.x * dt) / B.r); this.moveSpot(this.north, (this.vel.y * dt) / B.r); this.vel.multiplyScalar(Math.exp(-dt * 6)); }
    if (Math.abs(this.yaw) > 1e-5) { const y = this.yaw * k; this.north.applyAxisAngle(this.spot, y); this.yaw -= y; }
    const up = out(this.spot, this.up), hd = out(this.north, new THREE.Vector3()), p = this.cam.position;
    if (this.gaze) { const pl = B.c.clone().negate().normalize(), h = pl.addScaledVector(up, -pl.dot(up)).normalize(); p.copy(B.c).addScaledVector(up, B.r + 2.1); this.cam.up.copy(up); this.cam.lookAt(this.v.copy(p).addScaledVector(h, 1).addScaledVector(up, 0.09)); this.focus.copy(p).addScaledVector(h, 9).addScaledVector(up, -5); }
    else {
      const pitch = lerp(0.62, 1.35, smoothstep(12, 95, this.bodyDist)); this.focus.copy(B.c).addScaledVector(up, B.r); p.copy(this.focus).addScaledVector(up, this.bodyDist * Math.sin(pitch)).addScaledVector(hd, -this.bodyDist * Math.cos(pitch)); this.cam.up.copy(hd).addScaledVector(up, 0.3).normalize(); this.cam.lookAt(this.v.copy(this.focus).addScaledVector(up, -B.r * smoothstep(40, 100, this.bodyDist)));
    }
    this.glide(dt); this.cam.near = 0.5; this.cam.far = 1500; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
}
