import { OldView } from './oldView';
import { LensView } from './lensView';
import { CENTRAL } from '../data/central';
import type { CamView } from '../sim/systems/central';
import { CentralView } from './centralView';
import type { FurnId } from '../data/homes';
import { FURN_KIT } from './models/homely';
import { Kit } from './models/kit';
import { heightOf } from '../sim/systems/floors';
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { R } from '../sim/planet/planet';
import { RoomView, type Guest } from './roomView';
import type { RoomKind } from '../data/rooms';
import type { RoomCtx } from './models/rooms';
import { angle, clamp, frame, lerp, smoothstep } from '../core/math';
import { progress, restoration } from '../sim/systems/environment';
import { applyLook, U } from './shared';
import { groundTextures } from './textures';
import { CellTexture } from './planet/cells';
import { Terrain } from './planet/terrain';
import { Water } from './planet/water';
import { Sky } from './planet/sky';
import { CameraRig } from './camera';
import { Post } from './post';
import { Vegetation } from './planet/veg';
import { NodesView } from './nodesView';
import { BuildingsView, bodyGeo, partGeo } from './buildingsView';
import { PeopleView } from './models/people';
import { PoisView } from './models/pois';
import { modelMaterial } from './models/material';
import { buildingModel } from './models/buildings';
import { FaunaView } from './fauna';
import { Effects } from './fx/effects';
import { Ambient } from './fx/ambient';
import { Clouds } from './fx/clouds';
import { VolcanoFx } from './fx/volcanoFx';
import { OrbitView, type OrbRef } from './orbitView';
import { IceCaps, PathsView, RobotsView, SeaView } from './lifeViews';
import { BalloonView, CableView, FallsView } from './skyViews';
import { LegendsView } from './legendsView';
import { WindView } from './windView';
import { CometView, MoonView, StarsView } from './heavensView';
import { FeastView, FreightView } from './feastView';
import { DeepView, VaultsView } from './deepView';
import { GiantView, StonesView } from './ancientView';
import { WatersView } from './watersView';
import { EyeView, WonderView } from './wonderView';
import { FarView } from './farView';
import type { FarId } from '../data/far';
import { wonderK } from '../sim/systems/wonders';
import { DigsView, PolesView, ShapesView, SpringsView } from './landView';
import { CeremonyView, NestView } from './folkView';
import { MemoryView, RescueView } from './rescueView';
import { JeepView } from './jeepView';
import { ShieldView } from './shieldView';
import type { Building, NodeS } from '../sim/state';
import type { NodeType } from '../data/campaigns/types';
import { snowAt } from '../sim/systems/poles';
import { moonDirAt, moonLit } from '../sim/systems/moon';
import { flagMesh, paintFlag } from './flag';
import { LEGEND, type LegendId } from '../data/legends';
import { beast } from './models/legendModels';
import { cableH, shapeOf } from '../sim/systems/cable';
import { season } from '../sim/systems/seasons';
import { SEASON } from '../data/seasons';
import { surf } from './geo';
import { BUILDINGS, type BId } from '../data/buildings';
import type { V3 } from '../core/math';

const up1 = new THREE.Vector3(), c1v = new THREE.Vector3(), tmp = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
let ground: ReturnType<typeof groundTextures> | null = null;

/** Raio do que tapa a câmera a pé. Moitas e poças não contam. */
const BULK: Partial<Record<NodeType, number>> = { rock: 1.5, coal: 1.7, iron: 1.6, copper: 1.6, aluminum: 1.5, silicon: 1.4, ice: 1.4, crystal: 1.1, scrap: 1.4, tree: 0.7 };
export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly rig = new CameraRig();
  readonly post: Post;
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x886644, 1);
  readonly cells: CellTexture; readonly terrain: Terrain; readonly water: Water; readonly sky = new Sky(); readonly veg: Vegetation; readonly nodes: NodesView; readonly buildings: BuildingsView; readonly people: PeopleView; readonly pois: PoisView; readonly fauna: FaunaView; readonly fx: Effects; readonly ambient = new Ambient(); readonly clouds: Clouds;
  readonly lens: LensView; readonly old: OldView; readonly wonders: WonderView; readonly eye: EyeView; far: FarView | null = null; readonly waters: WatersView; readonly stones: StonesView; readonly giant: GiantView; readonly rescue: RescueView; readonly memory: MemoryView; readonly sea: SeaView; readonly robots: RobotsView; readonly paths: PathsView; readonly caps: IceCaps; readonly volcano: VolcanoFx; readonly orbit: OrbitView; readonly falls: FallsView; readonly cable: CableView; readonly balloons: BalloonView; readonly legends: LegendsView; readonly wind: WindView; readonly moon: MoonView; readonly comet: CometView; readonly stars: StarsView; readonly feast: FeastView; readonly freight: FreightView; readonly deep: DeepView; readonly vaults: VaultsView; readonly springs: SpringsView; readonly poles: PolesView; readonly digs: DigsView; readonly shapes: ShapesView; readonly party: CeremonyView; readonly nest: NestView; readonly jeep: JeepView; readonly shield: ShieldView; /** Torre escolhida ou prévia: mostra a cúpula fora do perigo. */ shieldAim: { b: Building | null; at: V3 | null } = { b: null, at: null }; private seaV = 0; private seasonFirst = true;
  veil = 0; private modelMat = modelMaterial(); private flash = 0; private off: (() => void)[] = []; quality = { shadows: true, effects: 1 };
  private skyDead = new THREE.Color(); private skyAlive = new THREE.Color(); private limbDead = new THREE.Color(); private limbAlive = new THREE.Color();
  private envKey = ''; private pmrem: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private envMat: THREE.ShaderMaterial; private envRT: THREE.WebGLRenderTarget | null = null;
  scaleK = 1; private slow = 0; frameMs = 16;
  time = 0;

  constructor(readonly canvas: HTMLCanvasElement, readonly sim: Sim) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.info.autoReset = false;
    ground ??= groundTextures(); U.uNoiseA.value = ground.a; U.uNoiseN.value = ground.n;
    const L = sim.def.look; applyLook(L);
    this.skyDead.set(L.skyDead); this.skyAlive.set(L.skyAlive); this.limbDead.set(L.limbDead); this.limbAlive.set(L.limbAlive); U.uSunColor.value.set(L.sun);
    this.post = new Post(this.renderer);
    this.cells = new CellTexture(sim); this.terrain = new Terrain(sim); this.water = new Water(sim); this.veg = new Vegetation(sim); this.nodes = new NodesView(sim); this.buildings = new BuildingsView(sim); this.people = new PeopleView(sim, this.modelMat); this.pois = new PoisView(sim, this.modelMat, U.uTime); this.fauna = new FaunaView(sim); this.fx = new Effects(sim, this.buildings); this.clouds = new Clouds(sim.def.gen.seed); this.sea = new SeaView(sim, this.modelMat); this.robots = new RobotsView(sim, this.modelMat); this.paths = new PathsView(sim, this.modelMat); this.caps = new IceCaps(sim); this.volcano = new VolcanoFx(sim, this.fx); this.orbit = new OrbitView(sim, this.modelMat, this.fx);
    paintFlag(sim.s.flag); this.off.push(sim.bus.on('flag', () => paintFlag(sim.s.flag)));
    this.falls = new FallsView(sim, this.modelMat, this.water.uAmb); this.cable = new CableView(sim, this.modelMat); this.balloons = new BalloonView(sim, this.modelMat); this.legends = new LegendsView(sim); this.wind = new WindView(sim);
    this.moon = new MoonView(sim, this.modelMat); this.comet = new CometView(sim, this.modelMat); this.stars = new StarsView(sim); this.feast = new FeastView(sim, this.modelMat, this.fx); this.freight = new FreightView(sim, this.modelMat, this.fx); this.deep = new DeepView(sim, this.modelMat); this.vaults = new VaultsView(sim, this.modelMat); const mm = this.modelMat; this.springs = new SpringsView(sim, mm); this.poles = new PolesView(sim, mm); this.digs = new DigsView(sim, mm); this.shapes = new ShapesView(sim, mm); this.party = new CeremonyView(sim, mm); this.nest = new NestView(sim, mm, this.buildings); this.jeep = new JeepView(sim, mm); this.shield = new ShieldView(sim); this.off.push(sim.bus.on('strike', (e) => { if (e.field) this.shield.hit(e.dir); })); this.off.push(sim.bus.on('terrain', () => { this.seaV = 1; this.water.rewet(); this.cells.occupy(); this.nodes.reground(); this.veg.redo(); }));
    this.rig.floor = (p) => { const l = p.length(); return sim.planet.heightAt({ x: p.x / l, y: p.y / l, z: p.z / l }); }; this.wonders = new WonderView(sim); this.eye = new EyeView(sim); this.waters = new WatersView(sim, this.modelMat); this.rescue = new RescueView(sim, this.modelMat, this.people, this.fx.pt); this.memory = new MemoryView(sim, this.modelMat); this.stones = new StonesView(sim, this.modelMat); this.giant = new GiantView(sim, this.modelMat);
    this.scene.fog = new THREE.Fog(0xffffff, 60, 400);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.06; s.shadow.radius = 3;
    this.lens = new LensView(sim, this.pois, this.modelMat); this.old = new OldView(sim, this.modelMat); this.scene.add(this.lens.group, this.old.group, this.wonders.group, this.eye.group, this.waters.group, this.stones.group, this.giant.group, this.rescue.group, this.memory.group, this.sky.dome, this.sky.shell, this.terrain.group, this.water.group, this.veg.group, this.nodes.group, this.buildings.group, this.people.group, this.pois.group, this.fauna.group, this.fx.group, this.ambient.mesh, this.clouds.mesh, this.sea.group, this.robots.group, this.paths.mesh, this.caps.group, this.orbit.group, this.falls.group, this.cable.group, this.balloons.group, this.legends.group, this.wind.mesh, this.moon.group, this.comet.group, this.stars.group, this.feast.group, this.freight.group, this.deep.group, this.vaults.group, this.springs.group, this.poles.group, this.digs.group, this.shapes.group, this.party.group, this.jeep.group, this.shield.group, s, s.target, this.hemi);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, k: { value: 1 } },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 d; uniform vec3 a, b, c; uniform float k; void main() { vec3 n = normalize(d); float y = n.y; vec3 s = y > 0.0 ? mix(b, a, pow(max(y, 0.0), 0.5)) : mix(b * 0.6, c, min(1.0, -y * 3.0)); s += vec3(1.0, 0.95, 0.85) * k * (pow(max(dot(n, normalize(vec3(0.5, 0.75, 0.3))), 0.0), 40.0) * 5.0 + smoothstep(0.55, 0.75, y) * 0.5); gl_FragColor = vec4(s, 1.0); }' });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), this.envMat));
    const lake = sim.planet.lake, b = sim.planet.base, f = new THREE.Vector3(lake.x - b.x, lake.y - b.y, lake.z - b.z);
    this.rig.lookAt(b, f);
    this.fx.onFlash = (k, c) => { this.flash = Math.max(this.flash, k); this.post.u.uFlash.value.set(new THREE.Color(c).r, new THREE.Color(c).g, new THREE.Color(c).b, 0); };
    this.fx.onShake = (k, at) => { const d = at.distanceTo(this.rig.cam.position); this.rig.shake(k * clamp(1.4 - d / 130)); };
    for (const ev of ['placed', 'removed', 'built'] as const) this.off.push(sim.bus.on(ev, () => { this.cells.occupy(); this.nodes.markDirty(); }));
    // A pé, a câmera não entra no chão, em casas nem em rochas grandes.
    this.rig.block = (p) => { const l = p.length(), d = { x: p.x / l, y: p.y / l, z: p.z / l }, h = l - R - sim.planet.heightAt(d); if (h < 0.32) return true; if (this.rig.foot!.eye > 4) return false; for (const b of sim.s.buildings) { const D = BUILDINGS[b.type]; if (D.height < 1.3 || h > D.height * 0.95 || Math.abs(b.dir.x - d.x) > 0.05 || Math.abs(b.dir.y - d.y) > 0.05) continue; if (angle(b.dir, d) * R < D.radius * 0.88) return true; } if (h < 2.6) { const T = this.rig.target; if (Math.abs(T.x - this.rockAt.x) + Math.abs(T.y - this.rockAt.y) + Math.abs(T.z - this.rockAt.z) > 0.012) { this.rockAt.copy(T); this.rocks = sim.s.nodes.filter((n) => BULK[n.type] && n.amount > 0 && Math.abs(n.dir.x - T.x) < 0.09 && Math.abs(n.dir.y - T.y) < 0.09 && Math.abs(n.dir.z - T.z) < 0.09); } for (const n of this.rocks) { const r = BULK[n.type]! * (0.55 + 0.45 * n.amount / n.max); if (h < r * 1.25 && angle(n.dir, d) * R < r) return true; } } return false; }; this.rockAt.set(9, 9, 9);
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, pr = Math.min(devicePixelRatio, 2) * this.scaleK;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    this.post.setSize(Math.max(2, Math.floor(w * pr)), Math.max(2, Math.floor(h * pr)));
    this.rig.fit(w, h);
  }

  /** Luz, céu e cor conforme a hora, o clima e a saúde do planeta. */
  private atmosphere() {
    const sim = this.sim, e = sim.s.env, o = this.rig.orbitK, moon = !!this.rig.body, up = moon ? this.rig.up : this.rig.target;
    const f = frame(sim.planet.base), p = sim.dayPhase, a = p < 0.64 ? (p / 0.64) * Math.PI : Math.PI + ((p - 0.64) / 0.36) * Math.PI;
    const S = U.uSun.value; S.set(0, 0, 0);
    for (const [v, k] of [[f.up, Math.sin(a) * 0.95], [f.east, Math.cos(a)], [f.north, 0.45]] as const) S.add(tmp.set(v.x, v.y, v.z).multiplyScalar(k)); S.normalize();
    // Na lua, luz rasante: sombras compridas e céu preto. Em órbita, o sol vem do lado da câmera.
    if (moon) { const cam = this.rig.cam, side = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), fw = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1); tmp.copy(up).multiplyScalar(0.62).addScaledVector(side, -0.72).addScaledVector(fw.addScaledVector(up, -fw.dot(up)), 0.3).normalize(); S.lerp(tmp, this.rig.bodyK).normalize(); }
    else if (o > 0) { const cam = this.rig, side = new THREE.Vector3().crossVectors(cam.heading, cam.target); tmp.copy(cam.target).multiplyScalar(0.8).addScaledVector(side, -0.62).addScaledVector(cam.heading, 0.42).normalize(); S.lerp(tmp, o).normalize(); }
    const el = S.dot(up), day = smoothstep(-0.1, 0.24, el), low = (1 - smoothstep(0.05, 0.42, el)) * day;
    const air = clamp(progress(sim, 'air') * 0.75 + e.veg / 160), alive = restoration(sim), ash = sim.ash, storm = clamp(sim.eventPower('sandstorm') + sim.eventPower('blizzard')), over = clamp(sim.eventPower('lightning') + sim.eventPower('acid') * 0.7 + ash * 1.15) * (1 - o * 0.7);
    U.uNight.value = 1 - day; U.uAlive.value = alive; U.uAir.value = air; U.uFill.value = Math.min(1, e.hydro / 100 + sim.eventPower('flood') * 0.07); U.uWaterQ.value = e.waterQ / 100; U.uWind.value = sim.wind; U.uStorm.value = storm * (1 - o);
    const sky = this.sky.u;
    c1.copy(this.skyDead).lerp(this.skyAlive, air); // horizonte
    sky.uSkyHor.value.copy(c1).multiplyScalar(0.92).lerp(c2.set('#ff9a5c'), low * 0.4);
    // A estação puxa a cor do céu; a cinza do vulcão apaga tudo.
    const lk = season(sim).look; if (lk.sky) c1.lerp(c2.set(lk.sky[0]), lk.sky[1] * this.seasonK * 0.6); if (ash > 0.01) c1.lerp(c2.set('#6a5c55'), ash * 0.82); sky.uSkyHor.value.lerp(c1, ash * 0.8 + (lk.sky ? 0.35 * this.seasonK : 0));
    sky.uSkyTop.value.copy(c1).multiply(c2.set('#7f97c4').lerp(c1, 0.35)).lerp(c1, 0.25 * (1 - air));
    sky.uLimb.value.copy(this.limbDead).lerp(this.limbAlive, air).multiplyScalar(0.35 + 0.65 * clamp(e.press / 90)); sky.uDay.value = day; sky.uShell.value = smoothstep(110, 330, this.rig.view); sky.uCam.value.copy(this.rig.cam.position); sky.uSpace.value = this.rig.space;
    sky.uAurora.value = smoothstep(50, 85, e.mag) * smoothstep(0.02, 0.12, progress(sim, 'mag'));
    // Luz direcional única: sol de dia, lua à noite; as duas somem na troca.
    const L = this.sun, isSun = el > 0.03 || o > 0.4;
    if (isSun) { tmp.copy(S); L.color.copy(U.uSunColor.value).lerp(c2.set('#ff9a55'), low * 0.6); L.intensity = lerp(3.5, 2.5, storm) * (o > 0.4 ? 1 : smoothstep(0.03, 0.3, el)) * (1 - storm * 0.5) * (1 - over * 0.62); }
    else { tmp.copy(up).multiplyScalar(1.1).addScaledVector(this.rig.heading, 0.35).add(new THREE.Vector3(f.east.x, f.east.y, f.east.z).multiplyScalar(-0.6)).normalize(); L.color.set('#9db8ff');
      // Com a lua no alto, a luz vem dela e acompanha a fase; senão, é a claridade das estrelas.
      const md = moonDirAt(sim, sim.clock), up2 = md.x * up.x + md.y * up.y + md.z * up.z, k = smoothstep(0.12, 0.45, up2); tmp.lerp(c1v.set(md.x, md.y, md.z), k * 0.85).normalize(); L.intensity = lerp(0.88, 0.82 + 0.6 * moonLit(sim), k) * smoothstep(0.03, -0.12, el); }
    const span = moon ? clamp(this.rig.bodyDist * 0.9, 16, 44) : clamp(this.rig.view * 0.95, 26, 170), tgt = tmp.clone();
    if (moon) L.target.position.copy(this.rig.focus); else L.target.position.copy(up).multiplyScalar(R + this.rig.ground);
    // Alinha a caixa de sombra aos texels para não cintilar.
    const texel = (span * 2) / L.shadow.mapSize.x, m = new THREE.Matrix4().lookAt(new THREE.Vector3(), tgt.clone().negate(), Math.abs(tgt.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)), inv = m.clone().invert();
    L.target.position.applyMatrix4(inv); L.target.position.x = Math.round(L.target.position.x / texel) * texel; L.target.position.y = Math.round(L.target.position.y / texel) * texel; L.target.position.applyMatrix4(m);
    L.position.copy(L.target.position).addScaledVector(tgt, 190);
    const sc = L.shadow.camera; sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.near = 1; sc.far = 420; sc.updateProjectionMatrix();
    L.castShadow = this.quality.shadows && (o < 0.6 || moon); L.shadow.normalBias = 0.03 + span * 0.0011;
    this.hemi.position.copy(up);
    this.hemi.color.copy(sky.uSkyHor.value).lerp(c2.set('#ffffff'), 0.35).multiplyScalar(lerp(0.36, 1.15, day)).lerp(c2.set('#33456e'), (1 - day) * 0.75);
    this.hemi.groundColor.copy(U.uDirtA.value).lerp(U.uGrassA.value, alive).multiplyScalar(lerp(0.16, 0.6, day)).lerp(this.hemi.color, o * 0.9); this.hemi.intensity = lerp(1.25, 0.75, o) * (1 - over * 0.22) * (moon ? 0.42 : 1); this.hemi.color.lerp(c2.set('#7f93b5').multiplyScalar(0.25 + 0.75 * day), over * 0.6);
    this.water.uAmb.value.copy(this.hemi.color).multiplyScalar(0.55);
    const fog = this.scene.fog as THREE.Fog, d = this.rig.view;
    fog.color.copy(sky.uSkyHor.value).multiplyScalar(0.1 + 0.9 * day).lerp(c2.set('#0c1428'), (1 - day) * 0.6);
    const clear = lerp(0.72, 1.5, air) * (1 - storm * 0.72) * (1 - ash * 0.35);
    fog.near = lerp(d * 1.05 + 14 * clear, 5000, o); fog.far = lerp(d * 1.6 + 150 * clear, 9000, o); const mist = wonderK(sim, 'mist') * (1 - o); if (mist > 0) { fog.near = lerp(fog.near, d * 0.72, mist); fog.far = lerp(fog.far, d * 1.7 + 42, mist); fog.color.lerp(c2.set('#c9d4d8').multiplyScalar(0.16 + 0.62 * day), mist * 0.75); }
    (this.water.material.uniforms.fogColor.value as THREE.Color).copy(fog.color); this.water.material.uniforms.fogNear.value = fog.near; this.water.material.uniforms.fogFar.value = fog.far;
    const pu = this.post.u; pu.uExp.value = lerp(1.32, 1, day) * lerp(1, 0.94, o); pu.uSat.value = lerp(0.9, 1.05, alive); pu.uTint.value.set(lerp(1.0, 1, alive), 1, lerp(0.95, 1.01, alive)); pu.uTime.value = this.time % 100; pu.uVig.value = lerp(0.34, 0.2, o);
    pu.uHaze.value.set(U.uDust.value.r * 0.9 * (0.25 + 0.75 * day), U.uDust.value.g * 0.9 * (0.25 + 0.75 * day), U.uDust.value.b * 0.9 * (0.25 + 0.75 * day), storm * 0.46 * (1 - o)); pu.uHeat.value = clamp(sim.eventPower('heatwave') + smoothstep(44, 60, e.temp) * 0.35) * day * (1 - o);
    // Reflexos dos metais: refeitos só quando o céu muda de verdade.
    const key = `${Math.round(air * 8)}|${Math.round(day * 5)}|${Math.round(low * 3)}`;
    if (key !== this.envKey && !(this.central && this.envKey)) {
      this.envKey = key; const u = this.envMat.uniforms;
      u.a.value.copy(sky.uSkyTop.value).multiplyScalar(0.12 + 0.88 * day); u.b.value.copy(sky.uSkyHor.value).multiplyScalar(0.12 + 0.88 * day); u.c.value.copy(this.hemi.groundColor).multiplyScalar(0.6); u.k.value = day;
      const rt = this.pmrem.fromScene(this.envScene, 0.03); this.scene.environment = rt.texture; this.envRT?.dispose(); this.envRT = rt;
    }
    this.scene.environmentIntensity = lerp(0.75, 0.9, day);
    this.scene.environmentRotation.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(tmp.copy(up), new THREE.Vector3(0, 1, 0)));
  }

  /** `dt` move a câmera; `sdt` move o mundo (0 em pausa). */
  frame(dt: number, sdt = dt) {
    this.time += sdt; U.uTime.value = this.time % 1000; if (this.central) { this.filming(dt, sdt); if (this.panelOpen) return; } if (this.room) { this.indoors(sdt); return; } if (this.far) { this.away(dt); return; }
    this.live(dt, sdt); this.renderer.info.reset();
    this.post.render(this.scene, this.rig.cam);
  }
  /** Atualiza tudo o que aparece no planeta, menos a imagem final. */
  private live(dt: number, sdt: number) {
    const foot = !!this.rig.foot; if (foot) { this.people.update(sdt); this.giant.update(sdt, this.time, this.rig.view, this.fx.pt); } // a pé, a câmera precisa da posição deste quadro
    const t = this.rig.target;
    this.balloons.update(sdt, this.time, this.fx.pt); this.legends.update(sdt, this.time, this.rig.view, this.rig.cam.position, this.fx.pt, this.quality.effects);
    this.orbit.update(sdt, this.rig.cam.position, this.rig.space); this.moon.update(sdt, this.rig.cam.position, tmp.setFromMatrixColumn(this.rig.cam.matrixWorld, 2).negate().clone(), this.rig.bodyK, this.fx.pt); this.comet.update(sdt, this.rig.cam); // antes da câmera, que pode estar acompanhando um satélite
    this.rig.update(dt, this.sim.planet.heightAt(t));
    U.uDist.value = this.rig.view; U.uFlat.value = lerp(1, 0.42, smoothstep(210, 430, this.rig.view)); this.nodes.group.visible = this.rig.view < 380; U.uTarget.value.copy(t);
    this.seasons(dt); this.cells.update(sdt); if (this.sim.planet.dirtyCells.size) this.seaV = 1; this.terrain.refresh(); if (this.seaV) { this.seaV = 0; this.water.reground(); }
    this.atmosphere(); const inAir = (1 - smoothstep(26, 210, this.rig.cam.position.length() - R)) * (1 - this.rig.space); this.stars.update(1 - inAir * (1 - U.uNight.value * 0.8), this.renderer.getPixelRatio());
    this.feast.update(sdt, this.time, this.rig.view); this.freight.update(sdt); this.deep.update(sdt, this.time, this.rig.view, t, this.fx.pt); this.vaults.update(sdt, this.rig.view, this.fx.pt); const vw = this.rig.view, pt = this.fx.pt; this.springs.update(sdt, vw, pt, this.quality.effects); this.poles.update(this.time, vw, t); this.digs.update(vw); this.old.update(sdt, vw, this.time); this.stones.update(sdt, vw, this.time, pt); if (!foot) this.giant.update(sdt, this.time, vw, pt); if (this.giant.shake > 0.05) this.rig.shake(this.giant.shake * clamp(1.3 - this.giant.pos.distanceTo(this.rig.cam.position) / 110)); this.shapes.update(sdt, vw, pt); this.party.update(sdt, vw, pt); this.nest.update(sdt, this.time, vw, pt); this.jeep.update(sdt, this.time, vw, pt); this.shield.update(dt, sdt, this.shieldAim.b, this.shieldAim.at); this.rescue.update(sdt, this.time, vw); this.memory.update(sdt, pt, vw);
    this.terrain.update(this.rig.cam.position, this.rig.view); this.water.update(this.rig.cam.position, this.rig.view, sdt);
    this.veg.update(this.rig.cam.position, this.rig.view); this.nodes.update(sdt, t, this.rig.view, this.time); this.buildings.near = this.rig.view < 150 && this.quality.effects > 0.3; this.buildings.update(sdt, this.time);
    if (!foot) this.people.update(sdt); this.pois.update(); this.fauna.update(sdt, t, this.rig.view, this.time, this.rig.cam.position); this.sea.update(sdt, this.time, this.rig.view, this.fx.pt); this.waters.update(sdt, this.time, this.rig.view, this.fx.pt); this.wonders.update(sdt, this.time, this.rig.view, this.rig.cam, this.rig.focus); this.eye.update(sdt, this.time, this.rig.view, this.balloons.at(this.sim.s.eye.b), this.fx.pt); this.robots.update(sdt, this.fx.pt); this.caps.update(sdt); this.falls.update(sdt, this.rig.view, this.rig.cam.position, this.fx.pt, this.quality.effects); this.cable.update(sdt); this.wind.update(sdt, t, this.rig.view); this.volcano.update(sdt, this.rig.view); this.fx.update(sdt, this.rig.view, this.rig.cam.position, t);
    // Só há duas lanternas no terreno: ficam com quem está mais perto do centro da vista.
    const tg = this.rig.target, lit = this.people.list.filter((p) => p.root.visible).map((p) => ({ p, d: p.pos.x * tg.x + p.pos.y * tg.y + p.pos.z * tg.z })).sort((a, b) => b.d - a.d); for (let i = 0; i < 2; i++) { const p = lit[i]?.p; U.uLamp.value[i].set(p?.pos.x ?? 0, p?.pos.y ?? 0, p?.pos.z ?? 0, p ? 1 : 0); } const party = this.feast.glow; if (party) U.uLamp.value[0].copy(party); const beam = this.jeep.glow; if (beam && beam.x * tg.x + beam.y * tg.y + beam.z * tg.z > (R + this.rig.ground) * 0.96) U.uLamp.value[1].copy(beam);
    const core = this.sim.s.core; if (core.on) { const b = this.sim.s.buildings.find((x) => x.type === 'planetCore'); if (b) U.uWaveDir.value.set(b.dir.x, b.dir.y, b.dir.z); U.uWave.value = core.wave; } else U.uWave.value = -1;
    this.lens.update(dt, this.time); this.weather(); this.flash *= Math.exp(-dt * 7); this.post.u.uFlash.value.w = this.flash < 0.01 ? 0 : this.flash;
    this.buildings.overlay.visible = this.rig.space < 0.2; this.sky.shell.visible = this.sky.u.uShell.value > 0.01;
  }
  /** Dentro de um prédio: só a sala é desenhada. Quem conduz a visita preenche `guests` e `inAt`. */
  private rocks: NodeS[] = []; private readonly rockAt = new THREE.Vector3(9, 9, 9);
  room: RoomView | null = null; guests: Guest[] = []; inAt = { x: 0, z: 0 };
  enterRoom(kind: RoomKind, ctx: RoomCtx) { this.leaveRoom(); this.room = new RoomView(kind, ctx, this.modelMat, this.scene.environment); }
  leaveRoom() { this.room?.dispose(); this.room = null; this.guests = []; }
  /** Telas da Central: ligadas no painel ou nos monitores da sala. */
  central: CentralView | null = null; private filmT = 0; private camsOf: (() => (CamView | null)[]) | null = null; private panelOpen = false;
  openCentral(views: () => (CamView | null)[], panel: boolean) { if (!this.central) this.central = new CentralView(this.renderer, CENTRAL.cams); this.camsOf = views; this.panelOpen = panel; if (this.room?.kind === 'central') this.room.monitors(this.central); }
  livePhoto() { return this.central?.photo(this.renderer) ?? ''; }
  closeCentral() { this.central?.dispose(); this.central = null; this.camsOf = null; this.panelOpen = false; this.envKey = ''; }
  /** Um lugar por quadro: a câmera do jogo vai até lá, filma e volta para onde estava. */
  private filming(dt: number, sdt: number) {
    const C = this.central!, small = this.quality.effects <= 0.3; this.filmT += sdt; const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight, big = C.rects.find((r) => r.i < 0);
    C.step(dt, this.camsOf!(), (v, sway, to, post) => {
      const back = this.rig.hold(), cam = this.rig.cam, asp = cam.aspect, fov = cam.fov, gone = this.filmT; this.filmT = 0; const u = new THREE.Vector3(v.d.x, v.d.y, v.d.z).normalize(), e = new THREE.Vector3(0, 1, 0); if (Math.abs(u.y) > 0.9) e.set(1, 0, 0); e.addScaledVector(u, -e.dot(u)).normalize().applyAxisAngle(u, Math.sin(sway) * 0.55 + (v.dist > 200 ? sway : 0.7));
      this.rig.lookAt(u, e); this.rig.dist = this.rig.want = v.dist; cam.aspect = 16 / 9; this.rig.fitting = 30; this.live(0.0001, gone); this.rig.fitting = 0; const a = this.post.u, b = post.u; b.uExp.value = a.uExp.value; b.uSat.value = a.uSat.value; b.uTint.value.copy(a.uTint.value); b.uVig.value = 0.1; b.uHaze.value.copy(a.uHaze.value); b.uHeat.value = 0; b.uTime.value = a.uTime.value; b.uFlash.value.copy(a.uFlash.value); post.bloom = !small; post.render(this.scene, cam, to);
      back(); cam.aspect = asp; cam.fov = fov; cam.updateProjectionMatrix();
    }, this.panelOpen, big ? Math.round(Math.min(960, big.w * Math.min(1.5, this.renderer.getPixelRatio()))) : 0);
    if (this.panelOpen) { C.flat(cw, ch); this.renderer.setRenderTarget(null); this.renderer.render(C.scene, C.cam); }
  }
  /** De onde vem o sol agora. */
  get sunDir() { return U.uSun.value; }
  /** Cena de uma sonda distante, no lugar do planeta. */
  enterFar(to: FarId, stage: number) { this.leaveFar(); this.far = new FarView(to, stage); }
  leaveFar() { this.far?.dispose(); this.far = null; }
  /** Imagem da cena da sonda, para o álbum. */
  farPhoto(width: number, q = 0.72) { this.away(0); const el = this.canvas, k = Math.min(1, width / Math.max(el.width, el.height)), cv = document.createElement('canvas'); cv.width = Math.round(el.width * k); cv.height = Math.round(el.height * k); const c = cv.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(el, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); }
  private away(dt: number) { this.far!.frame(dt, this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight)); const p = this.post.u, keep = p.uHaze.value.w; p.uHaze.value.w = 0; p.uHeat.value = 0; p.uFlash.value.w = 0; p.uExp.value = 1; p.uSat.value = 1.02; p.uTint.value.set(1, 1, 1); p.uVig.value = 0.42; p.uTime.value = this.time % 100; this.renderer.info.reset(); this.post.render(this.far!.scene, this.far!.cam); p.uHaze.value.w = keep; }
  private indoors(sdt: number) {
    const day = this.sim.daylight; U.uNight.value = this.room!.kind.startsWith('n_') ? 0 : 1 - day; this.room!.sky.copy(this.sky.u.uSkyHor.value); this.room!.frame(this.sim, sdt, this.guests, this.inAt, this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight)); const p = this.post.u, keep = p.uHaze.value.w; p.uHaze.value.w = 0; p.uHeat.value = 0; p.uFlash.value.w = 0; p.uExp.value = 1.08; p.uSat.value = 1.04; p.uTint.value.set(1.02, 1, 0.97); p.uVig.value = 0.5; p.uTime.value = this.time % 100;
    this.renderer.info.reset(); this.post.render(this.room!.scene, this.room!.cam); p.uHaze.value.w = keep;
  }
  /** Intensidade da estação: sobe e desce perto da virada. */
  private get seasonK() { const t = this.sim.s.time % SEASON; return clamp(Math.min(t, SEASON - t) / 24); }
  /** Neve no chão, folhas e flores mudam devagar de uma estação para a outra. */
  private seasons(dt: number) {
    const l = season(this.sim).look, k = this.seasonFirst ? 1 : 1 - Math.exp(-dt * 0.35); this.seasonFirst = false; const bl = this.sim.eventPower('blizzard') * 0.4;
    U.uSnow.value += (Math.min(1, (l.snow ?? 0) + bl) - U.uSnow.value) * k; U.uLeaf.value += ((l.leaf ?? 0) - U.uLeaf.value) * k; U.uPetal.value += ((l.bloom ?? 0) - U.uPetal.value) * k;
  }
  /** Partículas do ar conforme o tempo: poeira, areia, chuva, pólen ou vaga-lumes. */
  private weather() {
    const sim = this.sim, A = this.ambient, e = sim.s.env, d = this.rig.view, up = this.rig.target, q = this.quality.effects;
    A.frame(tmp.copy(up).multiplyScalar(R + this.rig.ground - 1), up, new THREE.Vector3().crossVectors(this.rig.heading, up)); A.mesh.visible = d < 150; const amb = this.hemi.color, sun = 1 - U.uNight.value * 0.85;
    const dirty = 1 - U.uAir.value, sand = sim.eventPower('sandstorm'), acid = sim.eventPower('acid'), box = clamp(d * 1.5, 30, 130), alive = U.uAlive.value;
    this.clouds.update(clamp(e.hydro / 100 * 0.75 + (e.press - 40) / 400 + sim.eventPower('lightning') * 0.4 + acid * 0.4 + sim.eventPower('flood') * 0.5), d, amb, dirty);
    if (d >= 150) return;
    const rain = Math.max(acid, sim.eventPower('lightning') * 0.7, sim.eventPower('flood') * 0.95);
    const pole = snowAt(sim, up); const ash = sim.ash, bliz = sim.eventPower('blizzard'), fall = season(sim).look.fall, sk = this.seasonK, W = sim.wind;
    if (bliz > 0.05) A.set(1500 * bliz * q, { box: [box, 18, box], vel: [21, -5, 6], c: c1.set('#f4f9ff').multiplyScalar(1.1 * sun), size: 0.07 + d * 0.0009, len: 4, a: 0.85 });
    else if (ash > 0.05) A.set(1100 * ash * q, { box: [box, 20, box], vel: [1.6, -1.7, 0.7], c: c1.set('#8b827c').multiplyScalar(0.8 * sun), size: 0.07 + d * 0.0006, len: 1.2, a: 0.75, tw: 0.4 });
    else if (sand > 0.05) A.set(1500 * sand * q, { box: [box, 18, box], vel: [26, 0.6, 7], c: c1.copy(U.uDust.value).lerp(c2.set('#ffe9c8'), 0.45).multiplyScalar(1.25 * sun), size: 0.07 + d * 0.0009, len: 14, a: 0.6 });
    else if (rain > 0.05) A.set(1300 * rain * q, { box: [box, 26, box], vel: [2.5, -30, 1], c: acid > 0 ? c1.set('#c6e86a').multiplyScalar(0.8 * sun) : c1.set('#a9c8e8').multiplyScalar(0.8 * sun), size: 0.022 + d * 0.0004, len: 17, a: 0.55 });
    else if (pole > 0.35) A.set(420 * pole * q, { box: [box, 16, box], vel: [3.2 * W, -1.3, 1.1], c: c1.set('#f7fbff').multiplyScalar(1.05 * sun), size: 0.055 + d * 0.0006, len: 1.2, a: 0.8, tw: 0.35 });
    else if (fall === 'snow') A.set(620 * sk * q, { box: [box, 18, box], vel: [1.6 * W, -2.1, 0.7], c: c1.set('#f7fbff').multiplyScalar(1.05 * sun), size: 0.06 + d * 0.0006, len: 1, a: 0.85, tw: 0.35 });
    else if (fall === 'rain') A.set(620 * sk * q, { box: [box, 24, box], vel: [2, -24, 0.8], c: c1.set('#b4d2ea').multiplyScalar(0.75 * sun), size: 0.02 + d * 0.0004, len: 15, a: 0.45 });
    else if (fall === 'leaves' && alive > 0.3) A.set(150 * sk * q, { box: [box, 13, box], vel: [2.4 * W, -1.1, 0.9], c: c1.set('#d9772a').multiplyScalar(1.1 * sun), size: 0.1 + d * 0.0006, len: 1.7, a: 0.95, tw: 0.7 });
    else if (fall === 'petals' && alive > 0.3 && U.uNight.value < 0.7) A.set(200 * sk * q, { box: [box, 12, box], vel: [1.7 * W, -0.6, 0.7], c: c1.set('#ffc3d6').multiplyScalar(1.1 * sun), size: 0.075 + d * 0.0005, len: 1.4, a: 0.9, tw: 0.8 });
    else if (alive > 0.42 && U.uNight.value > 0.6) A.set(260 * alive * q, { box: [box, 5, box], vel: [0.35, 0.05, 0.2], c: '#d8ff6a', size: 0.075, a: 1, add: 1, tw: 1 });
    else if (alive > 0.3) A.set(220 * q, { box: [box, 11, box], vel: [1.1 * sim.wind, 0.12, 0.4], c: c1.set('#fff3c4').multiplyScalar(sun), size: 0.055, a: 0.6 * alive, tw: 0.6 });
    else A.set((160 + 420 * dirty) * sim.wind * q, { box: [box, 12, box], vel: [7 * sim.wind, 0.15, 1.6], c: c1.copy(U.uDust.value).multiplyScalar(1.35 * sun), size: 0.05 + d * 0.0005, len: 2.2, a: 0.34 * dirty });
  }

  // ------------------------------------------------------------ do cursor ao mundo e de volta
  private ray = new THREE.Raycaster(); private ndc = new THREE.Vector2();
  private aim(x: number, y: number) { this.ndc.set((x / this.canvas.clientWidth) * 2 - 1, -(y / this.canvas.clientHeight) * 2 + 1); this.ray.setFromCamera(this.ndc, this.rig.cam); return this.ray.ray; }
  /** Ponto do chão sob o cursor. */
  pickGround(x: number, y: number): V3 | null {
    if (this.rig.body) return null;
    const r = this.aim(x, y), o = r.origin, d = r.direction, P = this.sim.planet, hit = (rad: number) => { const b = o.dot(d), c = o.lengthSq() - rad * rad, D = b * b - c; return D < 0 ? -1 : -b - Math.sqrt(D); };
    let t = hit(R + 16); if (t < 0) t = hit(R - 9); if (t < 0) return null; const p = new THREE.Vector3(), at = (s: number) => { p.copy(o).addScaledVector(d, s); const l = p.length(); return l - R - P.heightAt({ x: p.x / l, y: p.y / l, z: p.z / l }); };
    const step = Math.max(0.6, this.rig.view / 130); let a = t, b = -1; for (let i = 0; i < 420; i++) { const s = t + i * step; if (at(s) < 0) { b = s; a = Math.max(t, s - step); break; } if (s > t + 340) break; }
    if (b < 0) return null; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (at(m) < 0) b = m; else a = m; }
    at(b); p.normalize(); return { x: p.x, y: p.y, z: p.z };
  }
  /** O que está sob o cursor: pessoa, construção, local histórico ou recurso. */
  pick(x: number, y: number): { colonist?: string; building?: number; poi?: string; node?: number; robot?: string; boat?: number; sub?: boolean; deep?: string; vault?: string; moon?: string; comet?: boolean; stone?: string; chest?: string; dial?: boolean; giant?: string; ship?: number; volcano?: number; isle?: number; orb?: OrbRef; legend?: LegendId; balloon?: number; fall?: number; cable?: number; spring?: number; dig?: number; jeep?: boolean; memory?: string } | null {
    const r = this.aim(x, y), px = this.rig.unitsPerPx(this.canvas.clientHeight), v = new THREE.Vector3(); let best = 1e9, out: ReturnType<World['pick']> = null;
    const near = (p: THREE.Vector3, rad: number) => { const t = r.direction.dot(tmp.copy(p).sub(r.origin)); return t > 0 && r.distanceSqToPoint(p) < rad * rad ? t : -1; };
    if (this.rig.body) { for (const q of this.moon.targets()) { if (tmp.copy(q.p).sub(this.moon.pos).dot(c1v.copy(r.origin).sub(q.p)) < 0) continue; const t = near(q.p, Math.max(q.r, px * 20)); if (t > 0 && t < best) { best = t - (q.what[0] === 'm' ? 8 : 0); out = { moon: q.what }; } } return out; }
    if (this.comet.shown && this.rig.orbitK > 0.3 && !this.eclipsed(this.comet.pos) && near(this.comet.pos, Math.max(14, px * 24)) > 0) return { comet: true };
    if (this.moon.fade > 0.5 && this.rig.orbitK > 0.3 && !this.eclipsed(this.moon.pos) && near(this.moon.pos, Math.max(30, px * 24)) > 0) return { moon: 'all' };
    for (const q of this.orbit.targets()) { if (this.eclipsed(q.p)) continue; const t = near(q.p, Math.max(q.r, px * 20)); if (t > 0 && t < best) { best = t - 2; out = { orb: q.ref }; } } if (out) return out;
    for (const q of this.legends.targets()) { const t = near(q.p, Math.max(q.r * 0.8, px * 22)); if (t > 0 && t < best) { best = t; out = { legend: q.id }; } }
    for (const q of this.balloons.list.values()) { up1.copy(q.o.position).normalize(); for (const [h, r1] of [[0.6, 1.4], [8, 3.9]]) { const t = near(v.copy(q.o.position).addScaledVector(up1, h), Math.max(r1, px * 18)); if (t > 0 && t < best) { best = t; out = { balloon: q.b.id }; } } }
    for (const p of this.people.list) if (p.root.visible) { v.copy(p.pos).addScaledVector(tmp.copy(p.pos).normalize(), 0.9 * p.size); const t = near(v, Math.max(1, px * 16)); if (t > 0 && t - 3 < best) { best = t - 3; out = { colonist: p.c.id }; } }
    for (const p of this.robots.list) { v.copy(p.pos).addScaledVector(tmp.copy(p.pos).normalize(), 0.7); const t = near(v, Math.max(0.9, px * 16)); if (t > 0 && t - 3 < best) { best = t - 3; out = { robot: p.r.id }; } }
    for (const p of this.sea.boats.values()) { const t = near(p.pos, Math.max(2, px * 20)); if (t > 0 && t - 3 < best) { best = t - 3; out = { boat: p.b.id }; } }
    { const p = this.deep.subPos, t = p ? near(p, Math.max(2.2, px * 20)) : -1; if (t > 0 && t - 4 < best) { best = t - 4; out = { sub: true }; } }
    if (this.jeep.shown) { const t = near(v.copy(this.jeep.pos).addScaledVector(tmp.copy(this.jeep.pos).normalize(), 1), Math.max(2.2, px * 20)); if (t > 0 && t - 3 < best) { best = t - 3; out = { jeep: true }; } }
    for (const g of this.sim.s.life.gone) { const t = near(v.set(g.dir.x, g.dir.y, g.dir.z).multiplyScalar(R + this.sim.planet.heightAt(g.dir) + 1.4), Math.max(1.1, px * 14)); if (t > 0 && t < best) { best = t; out = { memory: g.id }; } }
    for (const q of this.giant.targets()) { const t = near(q.p, Math.max(q.r, px * 20)); if (t > 0 && t < best) { best = t - (q.what === 'body' ? 0 : 2); out = { giant: q.what }; } }
    for (const q of this.stones.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = { stone: q.id }; } }
    for (const q of this.old.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = q.k === 'chest' ? { chest: q.id } : { dial: true }; } }
    for (const q of this.digs.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = { dig: q.id }; } }
    for (const q of this.springs.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = { spring: q.id }; } }
    for (const q of this.freight.list.values()) { const t = near(q.o.position, Math.max(3, px * 18)); if (t > 0 && t < best) { best = t; out = { ship: q.x.id }; } }
    for (const q of this.vaults.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = { vault: q.id }; } }
    for (const w of this.buildings.views.values()) { const b = BUILDINGS[w.b.type]; const bh = heightOf(w.b); v.copy(surf(this.sim.planet, w.b.dir, bh * 0.4)); if (near(v, Math.max(b.radius, bh * 0.6) + 0.5) < 0) continue; const h = this.ray.intersectObject(w.body, false)[0]; const t = h ? h.distance : near(surf(this.sim.planet, w.b.dir, 0.3), b.radius); if (t > 0 && t < best) { best = t; out = { building: w.b.id }; } }
    for (const p of this.sim.planet.pois) { if (this.sim.s.pois[p.def.id] === 'hidden') continue; const t = near(surf(this.sim.planet, p.dir, 1), Math.max((p.def.radius ?? 5) * 0.85, px * 18)); if (t > 0 && t < best) { best = t; out = { poi: p.def.id }; } }
    this.sim.isles.forEach((q, i) => { if (!this.sim.explored[this.sim.planet.grid.cellAt(q.shore)]) return; const t = near(surf(this.sim.planet, q.center, 0.6), Math.max(4, px * 18)); if (t > 0 && t < best) { best = t; out = { isle: i }; } });
    for (const q of this.falls.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = { fall: q.i }; } }
    if (!out) for (const l of this.sim.s.lines) { const a = this.sim.b(l.a)?.dir, b = this.sim.b(l.b)?.dir; if (!a || !b) continue; const s = shapeOf(this.sim, l), n = Math.ceil(l.len / 2); for (let i = 1; i < n; i++) { const t = i / n; v.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t).normalize().multiplyScalar(R + cableH(s, t) - 0.6); const u = near(v, Math.max(1.5, px * 12)); if (u > 0 && u < best) { best = u; out = { cable: l.id }; } } }
    if (!out && this.sim.s.sub) for (const q of this.deep.targets()) { const t = near(q.p, Math.max(q.r, px * 18)); if (t > 0 && t < best) { best = t; out = { deep: q.id }; } }
    if (!out) this.sim.s.volcanoes.forEach((q, i) => { const t = near(surf(this.sim.planet, q.d, -2), Math.max(9, px * 18)); if (t > 0 && t < best) { best = t + 6; out = { volcano: i }; } });
    if (this.rig.view < 210) this.sim.s.nodes.forEach((n, i) => { if (n.amount <= 0 || Math.abs(n.dir.x - this.rig.target.x) > 0.9) return; const t = near(surf(this.sim.planet, n.dir, n.type === 'tree' ? 1.4 : 0.6), Math.max(1.35, px * 9)); if (t > 0 && t < best - 0.6) { best = t; out = { node: i }; } });
    return out;
  }
  /** Posição na tela de um ponto do planeta; `on` = visível (não está atrás do horizonte). */
  project(d: V3, lift = 0): { x: number; y: number; on: boolean } {
    const p = surf(this.sim.planet, d, lift), c = this.rig.cam.position, toC = tmp.copy(c).sub(p).normalize(), up = c1v.copy(p).normalize(), on = toC.dot(up) > 0.02; p.project(this.rig.cam);
    return { x: (p.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-p.y * 0.5 + 0.5) * this.canvas.clientHeight, on: on && p.z < 1 };
  }
  /** O planeta está na frente deste ponto? */
  private eclipsed(p: THREE.Vector3): boolean { const c = this.rig.cam.position, d = tmp.copy(p).sub(c), L = d.length(); d.divideScalar(L); const b = -d.dot(c); return b > 0 && b < L && c.lengthSq() - b * b < (R - 2) * (R - 2); }
  /** Posição na tela de um ponto qualquer do espaço. */
  projectAt(at: THREE.Vector3): { x: number; y: number; on: boolean } { const hid = this.eclipsed(at), p = c1v.copy(at).project(this.rig.cam); return { x: (p.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-p.y * 0.5 + 0.5) * this.canvas.clientHeight, on: !hid && p.z < 1 && p.z > -1 }; }
  /** Fotografa a cena. Com `at`, do ângulo fixo sobre esse ponto, em 16:9; sem ele, o que está na tela. O próximo quadro volta ao normal. */
  photo(at: V3 | null, width: number, q = 0.8, view?: { dist: number; side: THREE.Vector3 }): string {
    const el = this.canvas, back = at ? this.rig.hold() : null, r = this.rig;
    if (at) { r.lookAt(at, view?.side ?? new THREE.Vector3(0.35, 1, 0.2)); r.dist = r.want = view?.dist ?? 64; r.ground = this.sim.planet.heightAt(at); }
    this.buildings.select(null); this.buildings.range(null); this.frame(0, 0);
    const sw = el.width, sh = el.height, k = at ? 16 / 9 : sw / sh, w = Math.min(sw, sh * k), h = w / k, cv = document.createElement('canvas'), big = Math.min(width, at ? width : Math.max(sw, sh));
    cv.width = Math.round(k >= 1 ? big : big * k); cv.height = Math.round(k >= 1 ? big / k : big); const c = cv.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(el, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, cv.width, cv.height); back?.();
    return cv.toDataURL('image/jpeg', q);
  }
  /** Recortes do que está na tela em volta de cada ponto, para as páginas do guia. `s` é o lado, em pixels da tela. */
  crops(l: { x: number; y: number; s: number }[], size: number, q: number): string[] {
    this.buildings.select(null); this.buildings.range(null); this.frame(0, 0); const el = this.canvas, k = el.width / el.clientWidth;
    return l.map((p) => { const s = Math.min(el.width, el.height, Math.max(p.s, 72) * k), x = clamp(p.x * k - s / 2, 0, el.width - s), y = clamp(p.y * k - s / 2, 0, el.height - s), cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(el, x, y, s, s, 0, 0, size, size); return cv.toDataURL('image/jpeg', q); });
  }
  private thumbCache = new Map<string, string>();
  /** Fotografa uma cena avulsa com a mesma luz e os mesmos materiais do jogo e devolve a imagem com fundo transparente. */
  private shoot(sc: THREE.Scene, cam: THREE.Camera, W: number, H: number, night: number): string {
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.UnsignedByteType }), n = U.uNight.value, al = U.uAlive.value; U.uNight.value = night; U.uAlive.value = 0; const prev = this.renderer.getRenderTarget(), cc = this.renderer.getClearColor(new THREE.Color()), ca = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0, 0); this.renderer.setRenderTarget(rt); this.renderer.clear(); this.renderer.render(sc, cam); const px = new Uint8Array(W * H * 4); this.renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); this.renderer.setRenderTarget(prev); this.renderer.setClearColor(cc, ca); U.uNight.value = n; U.uAlive.value = al;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d')!, im = cx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4; for (let c = 0; c < 3; c++) im.data[b + c] = 255 * Math.pow(px[a + c] / 255, 1 / 2.2); im.data[b + 3] = px[a + 3]; }
    cx.putImageData(im, 0, 0); rt.dispose(); return cv.toDataURL();
  }
  /** Retrato de um animal lendário, para o painel. */
  portrait(id: LegendId): string {
    const hit = this.thumbCache.get('leg:' + id); if (hit) return hit; const b = beast(id, this.sim.def.id, modelMaterial()), sc = new THREE.Scene(), g = new THREE.Group(); g.add(b.rig.mesh); sc.add(g); b.rig.mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(b.rig.mesh, true), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), k = new THREE.DirectionalLight('#fff0dc', 2.6), rim = new THREE.DirectionalLight('#9fd4ff', 1.6); k.position.set(6, 8, 7); rim.position.set(-6, 5, -7); sc.add(k, rim, new THREE.HemisphereLight('#d8ebff', '#5a4a50', 1.5)); sc.environment = this.scene.environment; sc.environmentIntensity = 0.7;
    const sea = LEGEND[id].realm === 'sea', sky = LEGEND[id].realm === 'sky', v = sky ? new THREE.Vector3(0.5, 1.05, 0.72) : sea ? new THREE.Vector3(1, 0.42, 0.5) : new THREE.Vector3(0.82, 0.24, 0.78), W = 420, H = 300, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200); cam.position.copy(c).addScaledVector(v.normalize(), 60); cam.lookAt(c); cam.updateMatrixWorld();
    // Enquadra pelos cantos da caixa vistos da câmera.
    let mx = 0, my = 0; const q = new THREE.Vector3(); for (let i = 0; i < 8; i++) { q.set(i & 1 ? s.x : 0, i & 2 ? s.y : 0, i & 4 ? s.z : 0).add(box.min).applyMatrix4(cam.matrixWorldInverse); mx = Math.max(mx, Math.abs(q.x)); my = Math.max(my, Math.abs(q.y)); } const h = Math.max(my, (mx * H) / W) * 0.94; cam.top = h; cam.bottom = -h; cam.right = (h * W) / H; cam.left = -cam.right; cam.updateProjectionMatrix();
    const url = this.shoot(sc, cam, W, H, 0.3); this.thumbCache.set('leg:' + id, url); return url;
  }
  /** Miniatura de um móvel das casas. */
  furnThumb(id: FurnId): string {
    const hit = this.thumbCache.get('fu:' + id); if (hit) return hit; const k = new Kit(), sc = new THREE.Scene(); FURN_KIT[id](k); const g = k.geo(), m = new THREE.Mesh(g, this.modelMat); sc.add(m); const l = new THREE.DirectionalLight('#fff3e0', 2.6); l.position.set(3, 6, 6); sc.add(l, new THREE.HemisphereLight('#cfe6ff', '#6a5a4a', 1.7)); sc.environment = this.scene.environment; sc.environmentIntensity = 0.6;
    g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * 0.46, cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 40); cam.position.set(c.x + 6, c.y + 5, c.z + 11); cam.lookAt(c); cam.updateMatrixWorld(); const url = this.shoot(sc, cam, 120, 120, 0.15); g.dispose(); this.thumbCache.set('fu:' + id, url); return url;
  }
  /** Miniatura 3D de uma construção, renderizada com o mesmo modelo do jogo. */
  thumb(id: BId): string {
    const hit = this.thumbCache.get(id); if (hit) return hit;
    const S = 132, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4, type: THREE.UnsignedByteType }), sc = new THREE.Scene(), g = new THREE.Group(), mat = this.modelMat, m = buildingModel(id), def = BUILDINGS[id];
    g.add(new THREE.Mesh(bodyGeo(id), mat)); m.parts.forEach((p, i) => { const o = new THREE.Mesh(partGeo(id, i), mat); o.position.set(...p.at); g.add(o); }); if (id === 'banner') { const f = flagMesh(2.4); f.position.set(0.06, 3.78, 0); g.add(f); } sc.add(g);
    const k = new THREE.DirectionalLight('#fff3e0', 2.5); k.position.set(5, 9, 6); const h = new THREE.HemisphereLight('#cfe6ff', '#5a4a40', 1.5); sc.add(k, h); sc.environment = this.scene.environment; sc.environmentIntensity = 0.7;
    const H = Math.max(def.height, 1.5), r = Math.max(def.radius * 1.12, H * 0.62), cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 90); cam.position.set(18, 17, 22); cam.lookAt(0, H * 0.42, 0);
    const n = U.uNight.value, al = U.uAlive.value; U.uNight.value = 0.25; U.uAlive.value = 0; const prev = this.renderer.getRenderTarget(), cc = this.renderer.getClearColor(new THREE.Color()), ca = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0, 0); this.renderer.setRenderTarget(rt); this.renderer.clear(); this.renderer.render(sc, cam); const px = new Uint8Array(S * S * 4); this.renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); this.renderer.setRenderTarget(prev); this.renderer.setClearColor(cc, ca); U.uNight.value = n; U.uAlive.value = al;
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d')!, im = cx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = ((S - 1 - y) * S + x) * 4, b = (y * S + x) * 4; for (let c = 0; c < 3; c++) im.data[b + c] = 255 * Math.pow(px[a + c] / 255, 1 / 2.2); im.data[b + 3] = px[a + 3]; }
    cx.putImageData(im, 0, 0); rt.dispose(); const url = cv.toDataURL(); this.thumbCache.set(id, url); return url;
  }

  /** Reduz a resolução interna se a máquina não acompanhar (e, por último, sombras e brilho); a resolução volta quando sobra folga. */
  adapt(ms: number) {
    this.frameMs = lerp(this.frameMs, ms, 0.06);
    this.slow = this.frameMs > 24 ? this.slow + Math.min(6, this.frameMs / 24) : this.frameMs < 13 ? this.slow - 0.5 : this.slow * 0.96;
    if (this.slow > 50 && this.scaleK > 0.5) { this.scaleK = Math.max(0.5, this.scaleK - 0.12); this.slow = 0; this.resize(); }
    else if (this.slow > 90 && this.frameMs > 40 && this.sun.castShadow) { this.sun.castShadow = false; this.post.bloom = false; this.slow = 0; }
    else if (this.slow < -160 && this.scaleK < 1) { this.scaleK = Math.min(1, this.scaleK + 0.08); this.slow = 0; this.resize(); }
  }
  dispose() { this.leaveRoom(); for (const f of this.off) f(); this.moon.dispose(); this.paths.dispose(); this.orbit.dispose(); this.renderer.dispose(); this.post.dispose(); this.pmrem.dispose(); }
}
