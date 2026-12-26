import { HUES } from '../data/homes';
import { CROP_KIT, strawKit } from './models/town';
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Building, Link } from '../sim/state';
import { BUILDINGS, type BId } from '../data/buildings';
import { RESOURCES } from '../data/resources';
import { R } from '../sim/planet/planet';
import { hash01 } from '../core/rng';
import { buildingModel, type Model, type Part } from './models/buildings';
import { ghostMaterial, modelMaterial, type ModelMat } from './models/material';
import { Kit, PAL } from './models/kit';
import { greenery, growMaterial, type GrowMat } from './models/greenery';
import { EXHIBITS, exhibitAt, exhibitKit } from './models/space';
import { AGING, PAINTS } from '../data/aging';
import { ages } from '../sim/systems/aging';
import { along, ribbon, ringGeometry, stand, surf } from './geo';
import { U } from './shared';
import type { V3 } from '../core/math';
import { VOLCANO } from '../data/volcano';
import { CABLE } from '../data/cable';
import { windAt } from '../sim/systems/wind';
import { flagMesh } from './flag';

const geoCache = new Map<string, THREE.BufferGeometry>();
const geoOf = (key: string, k: Kit) => { let g = geoCache.get(key); if (!g) geoCache.set(key, (g = k.geo())); return g; };
export const bodyGeo = (id: BId, n = 0, face = '') => geoOf(`${id}+${n}${face}`, buildingModel(id, n, face).body);
/** Fachada pintada pelos moradores. */
const faceOf = (b: Building) => (b.type === 'home' && b.decor && b.decor.front !== 'sand' ? HUES.find((h) => h.id === b.decor!.front)?.front ?? '' : '');
export const partGeo = (id: BId, i: number, n = 0) => geoOf(`${id}+${n}#${i}`, buildingModel(id, n).parts[i].kit);

interface View { b: Building; root: THREE.Group; body: THREE.Mesh; parts: { o: THREE.Group; p: Part; t: number }[]; site?: ModelMat; level: number; rings: THREE.Mesh[]; crops?: THREE.InstancedMesh; stage?: string; born: number; run: number; model: Model; green?: THREE.Mesh; flag?: THREE.Mesh; show?: THREE.Mesh[] }

interface View { straw?: THREE.InstancedMesh; floors: number; face: string }
const cropKit = () => { const k = new Kit(); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.cone(0.07, 0.62, 4, { x: Math.cos(a) * 0.09, z: Math.sin(a) * 0.09, rx: Math.sin(a) * 0.4, rz: -Math.cos(a) * 0.4, y: 0.28, c: i % 2 ? '#7fb84a' : '#5f9a3a', rough: 0.9 }); } k.ball(0.12, { d: 1, y: 0.56, c: '#f0b63c', rough: 0.6 }); return k; };

/** Aparência no desenho: cada estágio ocupa uma faixa fixa, seja qual for o limite dele nos dados. */
const vis = (l: number) => { const c = AGING.clean, g = AGING.green; return l < c ? (l / c) * 0.33 : l < g ? 0.33 + ((l - c) / (g - c)) * 0.27 : 0.6 + ((l - g) / (1 - g)) * 0.4; };
export class BuildingsView {
  readonly group = new THREE.Group();
  readonly views = new Map<number, View>();
  readonly on = modelMaterial(); private pool = new Map<string, ModelMat>(); private grown = new Map<number, GrowMat>();
  /** Longe demais, as folhas não são desenhadas. */
  near = true;
  private links = new Map<number, { l: Link; o: THREE.Group; line: THREE.Vector3[]; len: number }>();
  private beltMat: THREE.ShaderMaterial; private pipeMat: ModelMat;
  private items: THREE.InstancedMesh; private cables: THREE.LineSegments; private cableKey = '';
  private drones = new Map<number, { o: THREE.Group; cargo: THREE.Mesh; rot: THREE.Group; pos: THREE.Vector3; alt: number; fwd: THREE.Vector3 }>();
  private ghost: THREE.Group | null = null; private ghostMat = ghostMaterial(); private ghostType: BId | null = null;
  readonly overlay = new THREE.Group();
  private lineMat = (c: string, o = 0.9) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
  private selRing: THREE.Mesh; private rangeRing: THREE.Mesh; private selKey = ''; private rangeKey = '';

  constructor(private sim: Sim) {
    U.uIcy.value = sim.ice ? 1 : 0;
    this.beltMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight, uSun: U.uSun }, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN; uniform float uTime, uNight; uniform vec3 uSun; void main() { float e = abs(vUv.x - 0.5) * 2.0; float c = fract(vUv.y * 0.9 - uTime * 2.6 * 0.9 + e * 0.35); vec3 col = mix(vec3(0.035, 0.04, 0.045), vec3(0.95, 0.5, 0.1), smoothstep(0.72, 0.78, c) * (1.0 - smoothstep(0.9, 0.96, c)) * step(e, 0.62) * 0.8); col = mix(col, vec3(0.42, 0.45, 0.47), step(0.84, e)); float l = 0.3 + 0.9 * max(dot(vN, uSun), 0.0) * (1.0 - uNight); gl_FragColor = vec4(col * l * 1.3, 1.0); }' });
    this.pipeMat = modelMaterial();
    const it = new Kit(); it.box(0.42, 0.42, 0.42, { c: '#ffffff', rough: 0.6 });
    this.items = new THREE.InstancedMesh(it.geo(), new THREE.MeshLambertMaterial({ color: 0xffffff }), 500); this.items.frustumCulled = false; this.items.count = 0; this.items.castShadow = true;
    this.cables = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#1d2328' })); this.cables.frustumCulled = false;
    this.selRing = new THREE.Mesh(new THREE.BufferGeometry(), this.lineMat('#6ff0d8')); this.rangeRing = new THREE.Mesh(new THREE.BufferGeometry(), this.lineMat('#6ff0d8', 0.55)); this.selRing.renderOrder = this.rangeRing.renderOrder = 4; this.overlay.add(this.selRing, this.rangeRing);
    this.group.add(this.items, this.cables, this.overlay);
    for (const b of sim.s.buildings) this.add(b);
    for (const l of sim.s.links) this.addLink(l);
    sim.bus.on('placed', ({ b }) => this.add(b)); sim.bus.on('removed', ({ b }) => this.remove(b.id));
    sim.bus.on('built', ({ b }) => { const v = this.views.get(b.id); if (v) { v.body.material = this.on; v.site?.dispose(); v.site = undefined; v.born = 0; for (const p of v.parts) p.o.visible = true; if (v.flag) v.flag.visible = true; } });
    sim.bus.on('linked', ({ l }) => this.addLink(l)); sim.bus.on('unlinked', ({ l }) => { const v = this.links.get(l.id); if (v) { this.group.remove(v.o); this.links.delete(l.id); } });
  }
  private add(b: Building) {
    const fl = b.floors ?? 0, model = buildingModel(b.type, fl), root = new THREE.Group(); stand(root, this.sim.planet, b.dir, b.rot, b.lift ?? 0);
    const body = new THREE.Mesh(bodyGeo(b.type, fl, faceOf(b)), this.on); body.castShadow = body.receiveShadow = true; root.add(body);
    const v: View = { b, root, body, floors: fl, face: faceOf(b), parts: [], level: 0, rings: [], born: 9, run: 0, model };
    model.parts.forEach((p, i) => { const o = new THREE.Group(), m = new THREE.Mesh(partGeo(b.type, i, fl), this.on); m.castShadow = true; o.position.set(...p.at); o.add(m); root.add(o); v.parts.push({ o, p, t: hash01(b.id, i) * 9 }); });
    if (b.state === 'site') { v.site = modelMaterial({ site: true }); v.site.u.uH.value = model.body.height; body.material = v.site; for (const p of v.parts) p.o.visible = false; }
    if (b.type === 'banner') { const f = flagMesh(2.4); f.position.set(0.06, 3.78, 0); root.add(f); v.flag = f; f.visible = b.state !== 'site'; }
    if (b.type === 'field') { v.crops = new THREE.InstancedMesh(geoOf('crop', cropKit()), this.on, 60); v.crops.castShadow = true; v.crops.count = 0; root.add(v.crops); }
    this.group.add(root); this.views.set(b.id, v);
  }
  /** Material compartilhado por todos os prédios com a mesma idade, a mesma cor e o mesmo estado de energia. */
  private matOf(b: Building, live: boolean): ModelMat {
    const old = ages(b) && b.look !== undefined, k = old ? Math.round(vis(b.look!) * 24) : -1, paint = old ? b.paint ?? 0 : 0; if (live && k < 0) return this.on;
    const key = `${+live}|${k}|${paint}`; let m = this.pool.get(key); if (m) return m; m = modelMaterial(); m.u.uGlowK.value = live ? 1 : 0.04; m.u.uAge.value = k < 0 ? -1 : k / 24; if (paint) { m.u.uPaint.value.set(PAINTS[paint].c); m.u.uPaintK.value = 1; } this.pool.set(key, m); return m;
  }
  /** Trepadeiras e horta: nascem na metade do caminho e crescem com a idade. */
  private leaves(v: View) {
    const b = v.b, look = vis(b.look ?? 0), on = this.near && look > 0.34 && ages(b); if (!on) { if (v.green) v.green.visible = false; return; }
    if (!v.green) { const g = greenery(b.type, v.body.geometry, v.floors); v.green = new THREE.Mesh(g, growMaterial()); v.green.receiveShadow = true; v.root.add(v.green); }
    v.green.visible = v.green.geometry.attributes.position.count > 0; const k = Math.round(look * 60); let m = this.grown.get(k); if (!m) { m = growMaterial(); m.u.uAge.value = k / 60; this.grown.set(k, m); } v.green.material = m;
  }
  /** Peças em exposição no pátio do museu: uma a cada parte do acervo encontrada. */
  private exhibits(v: View) {
    const n = v.b.state === 'active' ? Math.min(EXHIBITS, Math.ceil(this.sim.s.relics.length / 3)) : 0; v.show ??= []; if (v.show.length === n) return;
    while (v.show.length < n) { const i = v.show.length, m = new THREE.Mesh(geoOf('ex' + i, exhibitKit(i)), this.on), [x, y, z, a] = exhibitAt(i); m.position.set(x, y, z); m.rotation.y = a; m.scale.setScalar(0.95); m.castShadow = true; v.root.add(m); v.show.push(m); } while (v.show.length > n) v.root.remove(v.show.pop()!);
  }
  private remove(id: number) { const v = this.views.get(id); if (!v) return; this.group.remove(v.root); v.site?.dispose(); this.views.delete(id); }
  private addLink(l: Link) {
    const o = new THREE.Group(), P = this.sim.planet;
    if (l.kind === 'belt') {
      const { geo, line, len } = ribbon(P, l.pts, 0.78, 0.5); const m = new THREE.Mesh(geo, this.beltMat); m.receiveShadow = true; o.add(m);
      const k = new Kit(), leg = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
      for (let s = 0.4; s < len; s += 1.7) { along(line, s, leg); along(line, Math.min(len, s + 0.3), side).sub(leg); up.copy(leg).normalize(); side.cross(up).normalize(); const M4 = new THREE.Matrix4().makeBasis(side, up, new THREE.Vector3().crossVectors(side, up)).setPosition(leg); const lk = new Kit(); lk.box(0.86, 0.1, 0.12, { y: -0.13, c: PAL.steel, metal: 0.6 }); lk.box(0.09, 0.6, 0.09, { x: 0.36, y: -0.62, c: PAL.dark }); lk.box(0.09, 0.6, 0.09, { x: -0.36, y: -0.62, c: PAL.dark }); k.add(lk.geo().applyMatrix4(M4), { c: PAL.steel, metal: 0.5 }); }
      if (!k.empty) { const lm = new THREE.Mesh(k.geo(), this.on); lm.castShadow = true; o.add(lm); }
      this.links.set(l.id, { l, o, line, len });
    } else {
      const { line, len } = ribbon(P, l.pts, 0.3, 0.3); const k = new Kit(); k.pipe(line.filter((_, i) => i % 2 === 0 || i === line.length - 1).map((p) => [p.x, p.y, p.z] as [number, number, number]), 0.17, { c: '#5fc4dc', metal: 0.5, rough: 0.3, seg: 8 });
      const m = new THREE.Mesh(k.geo(), this.pipeMat); m.castShadow = true; o.add(m); this.links.set(l.id, { l, o, line, len });
    }
    this.group.add(o);
  }

  // ------------------------------------------------------------ posicionamento e seleção
  setGhost(type: BId | null) {
    if (type === this.ghostType) return; this.ghostType = type;
    if (this.ghost) { this.overlay.remove(this.ghost); this.ghost = null; }
    if (!type) return;
    const g = new THREE.Group(), m = buildingModel(type); g.add(new THREE.Mesh(bodyGeo(type), this.ghostMat)); m.parts.forEach((p, i) => { const o = new THREE.Mesh(partGeo(type, i), this.ghostMat); o.position.set(...p.at); g.add(o); }); g.traverse((o) => { o.renderOrder = 8; });
    this.ghost = g; this.overlay.add(g);
  }
  moveGhost(d: V3 | null, rot: number, ok: boolean, lift = 0) {
    if (!this.ghost) return; this.ghost.visible = !!d; if (!d) { this.range(null); return; }
    stand(this.ghost, this.sim.planet, d, rot, lift); this.ghostMat.uniforms.uC.value.set(ok ? '#5dffb0' : '#ff5a4a');
    const def = BUILDINGS[this.ghostType!]; this.range(d, def.heal ?? def.warm ?? def.cooling ?? (this.ghostType === 'seismo' ? VOLCANO.station : this.ghostType === 'cableStation' ? CABLE.max : def.pollen ?? (def.drones ? 75 : 0)), ok ? '#6ff0a8' : '#ff7a5a');
    this.select(d, def.radius + 0.3, ok ? '#6ff0a8' : '#ff5a4a');
  }
  select(d: V3 | null, r = 3, c = '#6ff0d8') {
    this.selRing.visible = !!d; if (!d) { this.selKey = ''; return; } const key = `${d.x.toFixed(5)}${d.y.toFixed(5)}${d.z.toFixed(4)}${r}`;
    if (key !== this.selKey) { this.selKey = key; this.selRing.geometry.dispose(); this.selRing.geometry = ringGeometry(this.sim.planet, d, r, 0.16); } (this.selRing.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(1.6);
  }
  range(d: V3 | null, r = 0, c = '#6ff0d8') {
    this.rangeRing.visible = !!d && r > 0; if (!d || !r) { this.rangeKey = ''; return; } const key = `${d.x.toFixed(4)}${d.y.toFixed(4)}${d.z.toFixed(4)}${r}`;
    if (key !== this.rangeKey) { this.rangeKey = key; this.rangeRing.geometry.dispose(); this.rangeRing.geometry = ringGeometry(this.sim.planet, d, r, 0.22); } (this.rangeRing.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(1.3);
  }

  update(dt: number, time: number) {
    const sim = this.sim; this.ghostMat.uniforms.uT.value = time;
    for (const v of this.views.values()) this.animate(v, dt, time);
    // Itens nas esteiras
    let n = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    for (const L of this.links.values()) if (L.l.kind === 'belt') for (const it of L.l.items) { if (n >= 500) break; along(L.line, (it.s / Math.max(0.1, L.l.len)) * L.len, p); q.setFromUnitVectors(Y, p.clone().normalize()); p.addScaledVector(p.clone().normalize(), 0.02); m.compose(p, q, one); this.items.setMatrixAt(n, m); this.items.setColorAt(n, col.set(RESOURCES[it.res].color)); n++; }
    this.items.count = n; if (n) { this.items.instanceMatrix.needsUpdate = true; if (this.items.instanceColor) this.items.instanceColor.needsUpdate = true; }
    const key = sim.cables.map((c) => c.join('-')).join();
    if (key !== this.cableKey) { this.cableKey = key; this.rebuildCables(); }
    this.updateDrones(dt, time);
  }
  private animate(v: View, dt: number, time: number) {
    const b = v.b, sim = this.sim;
    if (v.site) { v.site.u.uBuild.value += (Math.max(b.progress, Object.keys(b.got).length ? 0.03 : 0) - v.site.u.uBuild.value) * Math.min(1, dt * 6); return; }
    v.born += dt; const pop = v.born < 0.5 ? 1 + Math.sin(v.born * 12) * 0.05 * (1 - v.born * 2) : 1; v.root.scale.setScalar(pop);
    const def = BUILDINGS[b.type], live = def.use || def.gen ? b.pw > 0.05 && b.status !== 'paused' && b.hp > 0 : true;
    v.run += ((b.run > 0 && live ? Math.max(0.35, b.run) : 0) - v.run) * Math.min(1, dt * 2);
    const mat = this.matOf(b, live); this.leaves(v); if (b.type === 'museum') this.exhibits(v); if (v.body.material !== mat) { v.body.material = mat; for (const p of v.parts) (p.o.children[0] as THREE.Mesh).material = mat; }
    for (const p of v.parts) {
      const s = (p.p.speed ?? 1) * (p.p.always ? 1 : v.run), o = p.o; p.t += dt * s; const t = p.t;
      switch (p.p.anim) {
        case 'spin': o.rotation.y = t; break; case 'spinX': o.rotation.x = t; break; case 'spinZ': o.rotation.z = t; break;
        case 'pump': o.rotation.y = t; o.position.y = p.p.at[1] + Math.abs(Math.sin(t * 0.7)) * (p.p.amp ?? 0.3); break;
        case 'bob': o.position.y = p.p.at[1] + Math.sin(t) * (p.p.amp ?? 0.4) * 0.5; o.rotation.y = t * 0.6; break;
        case 'pulse': { const k = 1 + Math.sin(t) * 0.09 * Math.min(1, v.run * 2); o.scale.setScalar(k); break; }
        case 'sway': o.rotation.y = Math.sin(t) * (p.p.amp ?? 0.5) * (p.p.always ? 0.5 + 0.5 * Math.min(1.6, sim.wind) : 1); break;
        case 'rock': o.rotation.x = Math.sin(t) * (p.p.amp ?? 0.3) * (0.35 + 0.65 * Math.min(1, sim.wind)); break;
        case 'flame': { const a = (p.p.amp ?? 0.1) * (0.6 * Math.sin(t) + 0.4 * Math.sin(t * 2.3)), w = Math.min(1, v.run * 2); o.visible = w > 0.03; o.scale.set((1 - a * 0.5) * w, (1 + a) * w, (1 - a * 0.5) * w); o.rotation.y = t * 0.2; break; }
        case 'swing': { const a = p.p.amp ?? 8, h = Math.min(1, v.run * 2); o.position.set(Math.sin(t) * a * h, p.p.at[1] + h * 2.2 + Math.sin(t * 3.1) * 0.3 * h, Math.sin(t * 1.7 + 1) * a * h); o.rotation.y = t; break; }
        case 'wind': o.rotation.z += b.paused || b.hp <= 0 ? 0 : dt * Math.min(2.2, windAt(sim, b.dir)) * 3.4 * (p.p.speed ?? 1); break;
        case 'sun': { const inv = v.root.quaternion.clone().invert(), d = U.uSun.value.clone().applyQuaternion(inv); if (d.y > 0.1) { o.rotation.y = Math.atan2(d.x, d.z); (o.children[0] as THREE.Mesh).rotation.x = Math.min(0.95, Math.acos(Math.min(1, d.y))); } break; }
      }
    }
    if ((b.floors ?? 0) !== v.floors || (b.type === 'home' && faceOf(b) !== v.face)) this.grow(v);
    if (b.level !== v.level) { v.level = b.level; for (const r of v.rings) v.root.remove(r); v.rings = []; for (let i = 1; i < b.level; i++) { const k = new Kit(); k.torus(def.radius * 1.0 + 0.1, 0.07, { y: 0.1 + i * 0.16, seg: 40, c: PAL.amber, glow: 0.85 }); const r = new THREE.Mesh(k.geo(), this.on); v.root.add(r); v.rings.push(r); } }
    if (v.crops) this.crops(v);
  }
  /** Um andar a mais: troca a malha e sobe o que fica no telhado. */
  private grow(v: View) {
    const b = v.b, n = (v.floors = b.floors ?? 0); v.model = buildingModel(b.type, n); v.body.geometry = bodyGeo(b.type, n, (v.face = faceOf(b))); v.model.parts.forEach((p, i) => { const q = v.parts[i]; q.p = p; q.o.position.set(...p.at); (q.o.children[0] as THREE.Mesh).geometry = partGeo(b.type, i, n); }); v.born = 0; if (v.green) { v.root.remove(v.green); v.green = undefined; }
  }
  private crops(v: View) {
    const b = v.b, st = b.stage ?? 'empty', g = st === 'ready' ? 1 : st === 'growing' ? b.cycle : 0, crop = b.land?.crop ?? 'wheat', straw = (b.land?.straw ?? 0) > this.sim.s.time, key = `${st}${Math.floor(g * 24)}${crop}${straw}`; if (key === v.stage) return; v.stage = key;
    v.crops!.geometry = crop === 'wheat' ? geoOf('crop', cropKit()) : geoOf('crop-' + crop, CROP_KIT[crop]()); if (straw && !v.straw) { const o = new THREE.InstancedMesh(geoOf('straw', strawKit()), this.on, 64), d = new THREE.Object3D(); for (let i = 0; i < 64; i++) { const a = i * 2.4, r = Math.sqrt(i / 64) * 2.55; d.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r); d.rotation.y = i; d.scale.setScalar(1.1); d.updateMatrix(); o.setMatrixAt(i, d.matrix); } v.root.add(o); v.straw = o; } if (v.straw) v.straw.visible = straw;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(); let n = 0;
    if (g > 0) for (let i = -3; i <= 3; i++) { const w = Math.sqrt(7.8 - (i * 0.72) ** 2) * 0.82; for (let x = -w; x <= w && n < 60; x += 0.58) { const r = hash01(n, b.id), k = (0.15 + g * 1.15) * (0.8 + r * 0.35); m.compose(new THREE.Vector3(x + r * 0.1, 0.22, i * 0.72), q.setFromAxisAngle(Y, r * 6), s.set(k, k, k)); v.crops!.setMatrixAt(n++, m); } }
    v.crops!.count = n; v.crops!.instanceMatrix.needsUpdate = true;
  }
  /** Fios em catenária entre construções da mesma rede. */
  private rebuildCables() {
    const pos: number[] = [], P = this.sim.planet;
    const top = (b: Building) => surf(P, b.dir, (b.lift ?? 0) + (b.type === 'pylon' ? 5.6 : Math.min(3.4, BUILDINGS[b.type].height * 0.72)));
    for (const [i, j] of this.sim.cables) {
      const a = this.sim.b(i), b = this.sim.b(j); if (!a || !b) continue; const p = top(a), q = top(b), L = p.distanceTo(q), n = 12, prev = new THREE.Vector3(), c = new THREE.Vector3(); prev.copy(p);
      for (let k = 1; k <= n; k++) { const t = k / n; c.copy(p).lerp(q, t); const r = p.length() * (1 - t) + q.length() * t - Math.sin(t * Math.PI) * Math.min(1.3, L * 0.07); c.normalize().multiplyScalar(r); pos.push(prev.x, prev.y, prev.z, c.x, c.y, c.z); prev.copy(c); }
    }
    this.cables.geometry.dispose(); this.cables.geometry = new THREE.BufferGeometry(); this.cables.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  }
  private updateDrones(dt: number, time: number) {
    const live = new Set<number>(); const up = new THREE.Vector3(), tgt = new THREE.Vector3(), d3 = new THREE.Vector3();
    for (const d of this.sim.s.drones) {
      live.add(d.id); let v = this.drones.get(d.id);
      if (!v) {
        const k = new Kit(); k.box(0.7, 0.24, 0.9, { c: PAL.hull, rough: 0.4 }); k.box(0.5, 0.12, 0.6, { y: 0.22, c: PAL.dark }); k.ball(0.12, { z: 0.46, y: 0.12, c: PAL.amber, glow: 0.95 }); k.box(0.12, 0.08, 0.12, { z: -0.45, y: 0.1, c: PAL.red, glow: 0.9 }); for (const [x, z] of [[-0.62, -0.5], [0.62, -0.5], [-0.62, 0.5], [0.62, 0.5]]) { k.box(0.6, 0.06, 0.08, { x: x * 0.65, z: z * 0.85, ry: x * z > 0 ? -0.6 : 0.6, y: 0.12, c: PAL.steel }); k.torus(0.3, 0.035, { x, z, y: 0.2, seg: 14, c: PAL.dark }); }
        const o = new THREE.Group(), body = new THREE.Mesh(k.geo(), this.on); body.castShadow = true; o.add(body);
        const rk = new Kit(); for (const [x, z] of [[-0.62, -0.5], [0.62, -0.5], [-0.62, 0.5], [0.62, 0.5]]) rk.cyl(0.27, 0.27, 0.02, 10, { x, z, y: 0.2, c: '#cfd6d8', rough: 0.3 }); const rot = new THREE.Group(); rot.add(new THREE.Mesh(rk.geo(), this.on)); o.add(rot);
        const ck = new Kit(); ck.box(0.55, 0.45, 0.55, { y: -0.5, c: PAL.wood2 }); const cargo = new THREE.Mesh(ck.geo(), this.on); cargo.castShadow = true; o.add(cargo); this.group.add(o);
        v = { o, cargo, rot, pos: surf(this.sim.planet, d.pos, d.alt), alt: d.alt, fwd: new THREE.Vector3(1, 0, 0) }; this.drones.set(d.id, v);
      }
      surf(this.sim.planet, d.pos, d.alt + Math.sin(time * 2.4 + d.id) * 0.12); tgt.copy(surf(this.sim.planet, d.pos, d.alt + Math.sin(time * 2.4 + d.id) * 0.12)); d3.copy(tgt).sub(v.pos);
      if (d3.length() > 0.02) v.fwd.lerp(d3.clone().normalize(), Math.min(1, dt * 4)).normalize(); v.pos.lerp(tgt, Math.min(1, dt * 9)); v.o.position.copy(v.pos); up.copy(v.pos).normalize();
      const z = v.fwd.clone().addScaledVector(up, -v.fwd.dot(up)).normalize(), x = new THREE.Vector3().crossVectors(up, z); v.o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z)); v.o.rotateX(Math.min(0.3, d3.length() * 0.5)); v.cargo.visible = Object.keys(d.cargo).length > 0;
    }
    for (const [id, v] of this.drones) if (!live.has(id)) { this.group.remove(v.o); this.drones.delete(id); }
  }
  /** Ponto (mundo) da saída de partículas de uma construção. */
  ventOf(b: Building, out: THREE.Vector3): THREE.Vector3 { const v = this.views.get(b.id), a = v?.model.vent ?? [0, BUILDINGS[b.type].height, 0]; out.set(a[0], a[1], a[2]); return v ? out.applyQuaternion(v.root.quaternion).add(v.root.position) : out.set(b.dir.x, b.dir.y, b.dir.z).multiplyScalar(R + 3); }
}
