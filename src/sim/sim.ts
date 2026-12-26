import { DIAL } from '../data/sundial';
import { arkMult, blankArk, updateArk } from './systems/ark';
import { blankLibrary, bookMult, placeChests, updateLibrary } from './systems/library';
import { blankSundial, dialMult, placeSundial, updateSundial } from './systems/sundial';
import { blankLens, lensMult } from './systems/lens';
import { blankCentral, centralMult } from './systems/central';
import { blankHomes, homeWork, updateHomes } from './systems/homes';
import { floorBuilt, floorCap, floorSpeed, floorSpent } from './systems/floors';
import { blankWonder, updateWonders, wonderMult } from './systems/wonders';
import { blankEye, updateEye } from './systems/eye';
import { farMult, updateFar } from './systems/far';
import { updateSoil } from './systems/soil';
import { blankFrost, iced, updateFrost } from './systems/frost';
import { updateGroves } from './systems/grove';
import { paddleMult, updateCanoe } from './systems/canoe';
import { EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { angle, clamp, copy, frame, moveAlong, offsetBearing, tangentTo, type V3 } from '../core/math';
import { RESOURCES, RES_IDS, isFluid, type Bag, type ResId } from '../data/resources';
import { BUILDINGS, RECIPES, levelSpeed, upgradeCost, type BId, type Recipe } from '../data/buildings';
import { TECHS } from '../data/techs';
import type { CampaignDef, Line } from '../data/campaigns/types';
import { CAMPAIGNS } from '../data/campaigns';
import { Planet, R } from './planet/planet';
import { Nav } from './planet/nav';
import type { Building, Colonist, GameState, Link, SimEvents, SkillKey, Task } from './state';
import { updateColonists } from './systems/colonists';
import { DEFAULT_LIMIT, updateProduction } from './systems/production';
import { updatePower, rebuildNets, type Net } from './systems/power';
import { updateLogistics } from './systems/logistics';
import { updateResearch } from './systems/research';
import { updateEnvironment, regrow, LifeField, startOf } from './systems/environment';
import { updateEvents } from './systems/events';
import { checkMissions, startMission } from './systems/missions';
import { reveal, updateExploration } from './systems/exploration';
import { beds, growUp, isAdult, stage, updatePopulation } from './systems/population';
import { blankDiseases, pickVaccine, studied, updateHealth } from './systems/health';
import { FOUNDERS, GROW, PEOPLE, STAGE, type PersonDef } from '../data/people';
import { OUTBREAK } from '../data/diseases';
import { WILD_IDS, type Wild } from '../data/wild';
import { COMMON } from '../data/chatter';
import { climateOf, seasonCount, sfx, updateSeasons, vitality } from './systems/seasons';
import { ash, restoreLava, setupVolcanoes, updateVolcanoes } from './systems/volcano';
import { IceField } from './systems/ice';
import { addBoat, dockAt, findIsles, updateSea, whyNoHarbor, type Isle } from './systems/sea';
import { updateRobots } from './systems/robots';
import { isDecor, layPath, pave, whyNoPath } from './systems/decor';
import { record } from './systems/evolution';
import { FIRST_SEASON } from '../data/seasons';
import type { MultKey } from '../data/techs';
import { asterMult, blankAsters, updateAsteroids } from './systems/asteroids';
import { blankOrbit, padGone, rocketBuilt, updateOrbit } from './systems/orbit';
import { backfill, checkOurs, museumMult } from './systems/museum';
import { ages, lookTarget, updateAging } from './systems/aging';
import { updateFalls, whyNoWater, riverNear, fallNear } from './systems/falls';
import { cutCable, isOutpost, linesOf, updateCable } from './systems/cable';
import { addBalloon, padLost, updateBalloons } from './systems/balloon';
import { blessing, updateLegends } from './systems/legends';
import { blankFeast, feastMult, updateFeast } from './systems/feast';
import { blankComet, blankHeaven, chartMult, updateHeavens } from './systems/heavens';
import { blankMoon, updateMoon } from './systems/moon';
import { blankTrade, updateTrade } from './systems/trade';
import { restoreDeeps, updateSub, type Deep } from './systems/sub';
import { placeVaults, updateVaults } from './systems/vaults';
import { VAULT_R } from '../data/vaults';
import type { CampaignId } from '../data/campaigns/types';
import { blankSocial, ensureSoul, traitSkill, updateSocial, did } from './systems/social';
import { blankFamily, updateFamily } from './systems/family';
import { blankWear, wearSkill } from './systems/clothes';
import { blankCouncil, lawMult, updateCouncil } from './systems/council';
import { blankMayor, leadMult, updateMayor } from './systems/mayor';
import { blankPeace, madWork, updatePeace } from './systems/peace';
import { healHurts, updateJeep } from './systems/jeep';
import { blankFossils, placeFossils, updateFossils, wildMult } from './systems/fossils';
import { placePolar, polarCold, updatePoles } from './systems/poles';
import { blockSprings, placeSprings, updateSprings, whyNoSpring } from './systems/springs';
import { replay, updateShapes } from './systems/shape';
import { blankCity, cityMult, updateCity } from './systems/mooncity';
import { guideMult } from './systems/guide';
import { blankLife, gone, inWood, updateLife } from './systems/life';
import { blankRescue, updateRescue } from './systems/rescue';
import { blankLang, langMult, placeStones, updateLang } from './systems/lang';
import { blankGiant, placeGiant, seekGiant, updateGiant } from './systems/giant';

export const DAY = 480;
export const STEP = 0.1;
/** Giro que põe a frente (+z) do modelo apontada para `to`; usa os mesmos eixos de `stand`, na parte 3D. */
export const facing = (at: V3, to: V3) => { const t = tangentTo(at, to), k = 1 / Math.max(1e-6, 1 + at.y), w = t.y + t.x * at.x + t.y * at.y + t.z * at.z; return Math.atan2(t.x - at.x * k * w, t.z - at.z * k * w); };

export class Sim {
  readonly bus = new EventBus<SimEvents>();
  readonly def: CampaignDef;
  readonly planet: Planet;
  readonly nav: Nav;
  /** Caminhos por água funda, para os barcos. */
  readonly seaNav: Nav;
  readonly isles: Isle[];
  /** Lugares no fundo do mar: a cidade afundada, barcos e recifes. */
  deeps: Deep[] = [];
  /** O que se sabe das outras colônias de quem joga: quem carrega a partida é que informa. */
  net: Partial<Record<CampaignId, { pop: number; rest: number; ended: boolean }>> = {};
  /** Muda quando o terreno da margem muda. */
  seaV = 0;
  /** Só existe em mundos congelados. */
  readonly ice: IceField | null = null;
  /** Células com laje de pedra. */
  readonly paved = new Set<number>();
  s: GameState;
  rng: Rng;
  life: LifeField;
  nets: Net[] = [];
  cables: [number, number][] = [];
  /** Exploração por célula (0–255): névoa sobre o que ninguém viu. */
  explored: Uint8Array;
  navV = 1;
  /** Campos de proteção já calculados (ver `shield.ts`). */ shieldCache: { k: number; n: number; key: string; list: import('./systems/shield').Field[] } | null = null;
  /** Rotas que ainda podem ser calculadas neste passo. */
  routes = 4;
  netDirty = true;
  private acc = 0;
  private tick = 0;
  private byId = new Map<number, Building>();
  /** Modo sem visual (testes e robô): pula o campo de vegetação por célula. */
  headless = false;
  /** Quanto o cuidado de alguém da vila acelera a cura de todos. */
  nurse = 1;
  /** Índice da primeira jazida de vulcão em `nodes`. */
  oreAt = 0;

  constructor(campaign: keyof typeof CAMPAIGNS, saved?: Omit<GameState, 'nodes'>, nodeDiff: [number, number, number, number][] = []) {
    this.def = CAMPAIGNS[campaign];
    this.planet = new Planet(this.def, saved ? (saved.falls ? saved.dry ?? [] : (saved as GameState).buildings.map((b) => b.dir)) : []);
    this.nav = new Nav(this.planet); this.nav.iced = (c) => iced(this, c);
    this.explored = new Uint8Array(this.planet.grid.count);
    this.s = this.fresh();
    if (saved) {
      // O planeta limpo fornece as jazidas originais; o salvamento guarda só a diferença.
      this.s = { ...this.s, ...saved, nodes: this.s.nodes };
      this.migrate(saved); this.s.dry = this.planet.kept;
    }
    this.isles = findIsles(this);
    while (this.s.isles.length < this.isles.length) this.s.isles.push({ done: false, post: 0, store: 0, t: 0 });
    setupVolcanoes(this); placePolar(this);
    if (!saved?.vaults?.length) this.s.vaults = placeVaults(this, this.s.buildings.map((b) => b.dir)); for (const v of this.s.vaults) this.planet.flatten(v.d, VAULT_R);
    for (const [i, amount, marked, k] of nodeDiff) { const n = this.s.nodes[i]; if (n && n.max > 0) { n.amount = amount; n.marked = !!marked; n.k = k; } }
    this.rng = new Rng(this.s.rng);
    replay(this);
    if (!this.s.springs.length) placeSprings(this); if (!this.s.fossils.sites.length) placeFossils(this); placeStones(this); placeGiant(this); placeSundial(this); placeChests(this); if (this.s.sundial.d) this.planet.flatten(this.s.sundial.d, DIAL.r);
    restoreDeeps(this);
    this.planet.dirtyCells.clear();
    if (this.def.ice) this.ice = new IceField(this);
    this.seaNav = new Nav(this.planet, true, this.ice ? (c) => !this.ice!.melted(c) : null);
    this.life = new LifeField(this);
    if (saved) {
      for (const b of this.s.buildings) { this.byId.set(b.id, b); this.block(b, 1); }
      this.ice?.update(0); this.life.settle();
      if (!saved.relics) backfill(this);
      for (const b of this.s.buildings) if (b.look === undefined && ages(b)) b.look = lookTarget(this, b);
    } else {
      this.place('capsule', this.planet.base, 0.6, true);
      FOUNDERS.forEach((id, i) => this.s.colonists.push(this.fromDef(PEOPLE[id], offsetBearing(this.planet.base, i ? 2.2 : 0.9, 5.6 / R)))); for (const c of this.s.colonists) ensureSoul(this, c);
      this.ice?.update(0); this.life.settle();
    }
    this.blockStatics(); restoreLava(this); pave(this);
    rebuildNets(this); record(this);
  }

  // ------------------------------------------------------------ criação
  private fresh(): GameState {
    const d = this.def, i = d.env.init;
    return {
      v: 1, campaign: d.id, time: 0, nextId: 1, rng: d.gen.seed * 7 + 3,
      stock: Object.fromEntries(RES_IDS.map((r) => [r, d.start[r] ?? 0])) as Record<ResId, number>,
      targets: {}, colonists: [], buildings: [], links: [], drones: [],
      nodes: this.planet.nodes.map((n) => ({ type: n.type, dir: n.dir, cell: n.cell, amount: n.amount, max: n.amount, marked: false, k: 0 })),
      flat: [], plants: [],
      env: { ...i, rad: startOf(d, 'rad'), veg: 0, cool: 0 },
      techs: [], research: null, techQueue: [], finds: [],
      pois: Object.fromEntries(d.pois.map((p) => [p.id, p.known ? 'signal' : 'hidden'])),
      scene: null, logs: [], mission: -1, missionDone: false, goals: [], missionT: 0, species: {},
      wild: Object.fromEntries(WILD_IDS.map((w) => [w, 0])) as Wild,
      pop: { arrivals: [], expecting: [], born: 0, auto: false },
      health: { dis: blankDiseases(), next: OUTBREAK.first, auto: true, focus: null },
      tutorial: 0,
      events: { active: [], next: d.events.first }, seen: [],
      season: { n: FIRST_SEASON[climateOf(this)], v: 0 }, orbit: blankOrbit(d.id, d.gen.seed), relics: [], volcanoes: [], boats: [], isles: [], robots: [], paths: [], past: [], photos: [],
      auto: { on: false, lvl: 1, keep: {} }, balloons: [], lines: [], falls: [], dry: [], legends: [], bless: null, radio: { part: 0, day: -1, tip: -1, found: [], lull: 0 }, flag: '',
      feast: blankFeast(), sky: blankHeaven(), comet: blankComet(), moon: blankMoon(), trade: blankTrade(), sub: null, deep: {}, vaults: [], vaultAt: null,
      mayor: blankMayor(), peace: blankPeace(), homes: blankHomes(), lens: blankLens(), library: blankLibrary(), sundial: blankSundial(), ark: blankArk(), central: blankCentral(), turns: false, frost: blankFrost(), canoe: null, wonder: blankWonder(), eye: blankEye(), far: { list: [], found: [], n: 0, last: null },
      life: blankLife(), rescue: blankRescue(), lang: blankLang(), giant: blankGiant(), asters: blankAsters(),
      social: blankSocial(), family: blankFamily(), wear: blankWear(), council: blankCouncil(), fossils: blankFossils(), springs: [], shapes: [], jeep: null, poles: {}, guide: {},
      stats: { gathered: {}, produced: {}, built: {}, run: {}, walked: 0, maxKw: 0, orbit: false, timeline: [] },
      core: { on: false, wave: 0 }, ended: false, history: [],
    };
  }
  /** Ficha em branco de uma pessoa, com necessidades em dia. */
  blank(id: string, name: string, pos: V3): Omit<Colonist, 'look' | 'apt'> {
    return {
      id, name, role: STAGE.baby.name, pos, fwd: tangentTo(pos, offsetBearing(pos, 2, 0.05)),
      grow: GROW, sick: null, immune: {}, resist: {},
      needs: { food: 82, water: 78, energy: 100, rest: 92, temp: 88 }, health: 100, inv: {}, task: null, queue: [],
      prio: { build: 2, haul: 2, craft: 2, research: 2, farm: 2, gather: 2, repair: 2, health: 2 },
      xp: { build: 0, craft: 0, gather: 0, research: 0, farm: 0 }, anim: 'idle', inside: 0, down: 0, idle: 0,
    };
  }
  fromDef(d: PersonDef, pos: V3): Colonist { return { ...this.blank(d.id, d.name, pos), role: d.role, look: { ...d.look }, apt: { ...d.apt }, prio: { ...d.prio } }; }
  /** Salvamentos antigos não conheciam famílias, doenças nem vida selvagem: completa o que falta. */
  private migrate(saved: Partial<GameState>) {
    const s = this.s;
    if (saved.tutorial === undefined) s.tutorial = -1;
    if (!saved.health) s.health.next = s.time + 240;
    s.stock = { ...(Object.fromEntries(RES_IDS.map((r) => [r, 0])) as Record<ResId, number>), ...s.stock };
    s.health.dis = { ...blankDiseases(), ...s.health.dis };
    s.wild = { ...this.fresh().wild, ...s.wild }; s.ark = { ...blankArk(), ...s.ark }; s.moon = { ...blankMoon(), ...s.moon, city: { ...blankCity(), ...s.moon.city } };
    if (!saved.season) s.season = { n: seasonCount(this), v: vitality(this) };
    s.colonists = s.colonists.map((c) => { const d = PEOPLE[c.id] ?? PEOPLE.alex, base = this.fromDef(d, c.pos); return { ...base, ...c, prio: { ...base.prio, ...c.prio }, xp: { ...base.xp, ...c.xp } }; });
    for (const c of s.colonists) ensureSoul(this, c);
    if (!saved.family) s.family.day = this.day;
  }
  /** Começa a campanha: diálogo de abertura e primeira missão. */
  begin() {
    if (this.s.mission >= 0) return;
    this.say(this.def.intro);
    startMission(this, 0);
  }

  // ------------------------------------------------------------ laço
  /** Avança `dt` segundos de jogo em passos fixos. */
  /** Quem o jogador está conduzindo de perto, e para onde. Não vai para o salvamento. */
  pilot: { id: string; v: V3 | null; run: boolean; /** Prédio em que entrou. */ room?: number; /** Com quem conversa, e se é a vez da pessoa falar. */ talk?: string; says?: boolean; /** Sentou para descansar. */ sit?: boolean } | null = null;
  /** Hora contínua, para animar entre um passo e outro. */
  get clock() { return this.s.time + this.acc; }
  advance(dt: number) {
    if (this.s.scene || this.s.vaultAt) return;
    this.acc += Math.min(dt, 1.2);
    while (this.acc >= STEP) { this.acc -= STEP; this.step(); if (this.s.scene || this.s.vaultAt) { this.acc = 0; break; } }
  }
  step() {
    const s = this.s, dt = STEP;
    s.time += dt; s.missionT += dt; this.tick++;
    this.routes = 4; if (s.lines.length) updateCable(this, dt); updateColonists(this, dt); if (s.balloons.length) updateBalloons(this, dt); updateCanoe(this, dt); updateEye(this, dt); updateLegends(this, dt); updateRobots(this, dt);
    updateLogistics(this, dt); updateSea(this, dt); updateSub(this, dt); updateMoon(this, dt);
    updateProduction(this, dt);
    if (this.tick % 10 === 8) { updatePopulation(this, dt * 10); updateHealth(this, dt * 10); if (this.tick % 50 === 8) for (const b of this.active('medlab')) pickVaccine(this, b); }
    if (this.tick % 5 === 0) { updatePower(this, dt * 5); updateResearch(this); }
    if (this.tick % 10 === 6) { updateOrbit(this, dt * 10); updateAsteroids(this, dt * 10); updateArk(this, dt * 10); updateFalls(this, dt * 10); }
    if (this.tick % 10 === 3) { updateHeavens(this, dt * 10); updateFeast(this, dt * 10); updateTrade(this, dt * 10); updateVaults(this); }
    if (s.jeep) updateJeep(this, dt); updateGiant(this, dt);
    if (this.tick % 10 === 1) { updateLife(this, dt * 10); updateRescue(this, dt * 10); updateLang(this); updateLibrary(this); updateSundial(this); seekGiant(this); }
    if (this.tick % 10 === 5) { updateSocial(this, dt * 10); updateFamily(this, dt * 10); healHurts(this, dt * 10, this.nurse); }
    if (this.tick % 10 === 9) { updateCouncil(this, dt * 10); updateMayor(this, dt * 10); updatePeace(this, dt * 10); updateHomes(this, dt * 10); updateSoil(this, dt * 10); updateFrost(this, dt * 10); updateGroves(this, dt * 10); updateWonders(this, dt * 10); updateFar(this, dt * 10); updateFossils(this, dt * 10); updatePoles(this, (c) => { if (Math.abs(c.pos.y) > 0.985) did(this, c, 'pole'); }); updateSprings(this); updateShapes(this, dt * 10); updateCity(this, dt * 10, (c, k) => growUp(this, c, k)); }
    if (this.tick % 5 === 2) { updateExploration(this); checkMissions(this); }
    if (this.tick % 10 === 4) { updateSeasons(this); updateEnvironment(this, dt * 10); updateEvents(this, dt * 10); updateVolcanoes(this, dt * 10); if (this.tick % 50 === 4) { this.ice?.update(dt * 50); this.thawLines(); record(this); updateAging(this, dt * 50); checkOurs(this); } }
    if (this.tick % 100 === 7) regrow(this, dt * 100);
    if (!this.headless) this.life.pass(dt);
    s.rng = this.rng.s;
  }

  // ------------------------------------------------------------ tempo e clima
  /** 0–1 ao longo do dia; 0 = amanhecer. */
  get dayPhase() { return ((this.s.time + 40) % DAY) / DAY; }
  get day() { return Math.floor((this.s.time + 40) / DAY) + 1; }
  get hour() { return (6 + this.dayPhase * 24) % 24; }
  /** Luz do sol disponível (0 à noite). */
  get daylight() { const p = this.dayPhase; return p < 0.64 ? clamp(Math.sin((p / 0.64) * Math.PI) * 1.5) : 0; }
  get storm() { return this.eventPower('sandstorm') + this.eventPower('lightning') * 0.5; }
  eventPower(id: string): number {
    const e = this.s.events.active.find((x) => x.id === id);
    if (!e || e.warn > 0) return 0;
    return clamp(Math.min(e.t / 6, (e.dur - e.t) / 6)) * this.def.events.power * (this.hasRunning('climate') ? 0.5 : 1);
  }
  get wind() { return sfx(this, 'wind') * clamp(0.5 + 0.28 * Math.sin(this.s.time * 0.021) + 0.18 * Math.sin(this.s.time * 0.0073 + 2) + this.storm * 0.8 + this.eventPower('blizzard') * 0.7, 0.12, 1.5); }
  /** Temperatura do ar no local de um colono. */
  ambientAt(d: V3): number {
    const e = this.s.env, sw = this.def.env.swing * (1.2 - e.press / 100);
    let t = e.temp + (this.daylight - 0.45) * sw * 2 + this.eventPower('heatwave') * 16 - this.eventPower('blizzard') * 13 + sfx(this, 'temp') - polarCold(this, d);
    for (const b of this.s.buildings) {
      const def = BUILDINGS[b.type];
      if (def.cooling && b.state === 'active' && b.run > 0 && angle(b.dir, d) * R < def.cooling) { t += (this.def.env.tIdeal - t) * (this.ice ? 0.75 : 0.55); return t; }
    }
    // No mundo gelado, chão descongelado por uma máquina quente também aquece o ar em volta.
    if (this.ice) t += (this.def.env.tIdeal - t) * 0.62 * this.ice.local[this.planet.grid.cellAt(d)];
    return t;
  }
  get helmetsOff() { const e = this.s.env; return e.o2 >= 14.5 && e.air >= 50 && e.press >= 72; }

  // ------------------------------------------------------------ estoque
  capOf(r: ResId): number {
    const fl = RESOURCES[r].store === 'fluid'; let c = 0;
    for (const b of this.s.buildings) if (b.state === 'active') {
      const d = BUILDINGS[b.type]; c += ((fl ? d.capFluid : d.cap) ?? 0) * (1 + (b.level - 1) * 0.6 + floorCap(b));
    }
    return Math.round(c);
  }
  addStock(r: ResId, n: number): number {
    const free = Math.max(0, this.capOf(r) - this.s.stock[r]), k = Math.min(n, free);
    this.s.stock[r] += k;
    return k;
  }
  /** Entrega de bônus (missão, descoberta): pode ultrapassar a capacidade. */
  give(bag: Bag) { for (const [r, n] of Object.entries(bag) as [ResId, number][]) this.s.stock[r] += n; }
  has(bag: Bag, k = 1): boolean { return (Object.entries(bag) as [ResId, number][]).every(([r, n]) => this.s.stock[r] >= n * k); }
  pay(bag: Bag) { for (const [r, n] of Object.entries(bag) as [ResId, number][]) this.s.stock[r] -= n; }
  count(kind: 'gathered' | 'produced', r: ResId, n: number) { const m = this.s.stats[kind]; m[r] = (m[r] ?? 0) + n; }

  // ------------------------------------------------------------ consulta
  b(id: number | undefined): Building | undefined { return id === undefined ? undefined : this.byId.get(id); }
  /** Gente e robôs: todo mundo que carrega, planta e conserta. */
  get crew(): Colonist[] { return this.s.robots.length ? [...this.s.colonists, ...this.s.robots] : this.s.colonists; }
  /** Existe neste planeta? Braseiros e espelhos só fazem sentido no gelo. */
  exists(type: BId) { return (!BUILDINGS[type].ice || !!this.def.ice) && BUILDINGS[type].gift !== this.def.id; }
  /** Nome de outra colônia, como aparece no rádio. */
  homeName(id: CampaignId) { return CAMPAIGNS[id].name; }
  techExists(id: string) { return !TECHS[id].ice || !!this.def.ice; }
  get ash() { return ash(this); }
  active(type: BId) { return this.s.buildings.filter((b) => b.type === type && b.state === 'active'); }
  hasRunning(type: BId) { return this.s.buildings.some((b) => b.type === type && b.state === 'active' && b.run > 0); }
  tech(id: string) { return this.s.techs.includes(id); }
  mult(k: MultKey): number { let m = museumMult(this, k) * (k === 'gather' && this.s.orbit.map >= 1 ? 1.1 : 1) * blessing(this, k) * (k === 'rest' && this.s.radio.lull > this.s.time ? 1.15 : 1) * feastMult(this, k) * (k === 'research' ? chartMult(this) : 1) * lawMult(this, k) * leadMult(this, k) * paddleMult(this, k) * wonderMult(this, k) * farMult(this, k) * wildMult(this, k) * guideMult(this, k) * cityMult(this, k) * langMult(this, k) * asterMult(this, k) * centralMult(this, k) * lensMult(this, k) * bookMult(this, k) * dialMult(this, k) * arkMult(this, k); for (const t of this.s.techs) m *= TECHS[t].effects?.[k] ?? 1; return m; }
  get vegStage() { let v = 0; for (const t of this.s.techs) v = Math.max(v, TECHS[t].veg ?? 0); return v; }
  recipesOf(type: BId): Recipe[] { return (BUILDINGS[type].recipes ?? []).filter((r) => (!r.tech || this.tech(r.tech)) && (!r.vaccine || studied(this, r.vaccine))); }
  unlocked(type: BId) { if (!this.exists(type)) return false; const { tech, gift } = BUILDINGS[type]; return (!tech || this.tech(tech)) && (!gift || !!this.s.trade.who[gift]?.gift); }
  isStore(b: Building) { return b.state === 'active' && (!!BUILDINGS[b.type].cap || (b.type === 'cableStation' && isOutpost(this, b))); }
  /** Guarda no depósito. Em uma estação de teleférico distante, a carga espera a próxima cabine. */
  storeAt(b: Building | undefined, r: ResId, n: number): number {
    if (b?.type !== 'cableStation') return this.addStock(r, n);
    const k = Math.min(n, Math.max(0, this.capOf(r) - this.s.stock[r] - (b.in[r] ?? 0))); if (k > 0) b.in[r] = (b.in[r] ?? 0) + k; return k;
  }
  nearestStore(d: V3): Building | undefined {
    let best: Building | undefined, bd = 1e9;
    for (const b of this.s.buildings) if (this.isStore(b)) { const q = angle(b.dir, d); if (q < bd) { bd = q; best = b; } }
    return best;
  }
  skill(c: Colonist, k: SkillKey): number { return c.apt[k] * (STAGE[stage(c)].work || 0.3) * (1 + 0.06 * this.skillLevel(c, k)) * traitSkill(this, c, k) * wearSkill(c, k) * madWork(this, c) * homeWork(this, c); }
  get adults() { return this.s.colonists.filter(isAdult); }
  get beds() { return beds(this); }
  skillLevel(c: Colonist, k: SkillKey) { return Math.min(5, Math.floor(Math.sqrt(c.xp[k] / 80))); }
  speedOf(b: Building) { return levelSpeed(b.level) * floorSpeed(b) * (b.hp < 40 ? 0.6 : 1); }

  // ------------------------------------------------------------ construção
  /** Motivo pelo qual a construção não pode ser posicionada, ou null se puder. */
  whyNot(type: BId, dir: V3): string | null {
    const def = BUILDINGS[type], P = this.planet, r = def.radius, soft = isDecor(type), port = type === 'harbor', wet = !!def.offshore && this.seaBed(dir, r), river = !!def.water;
    if (type === 'path') return whyNoPath(this, dir) ?? (this.s.stock.stone < 1 ? 'Falta pedra' : null);
    if (def.unique && this.s.buildings.some((b) => b.type === type)) return 'Só pode existir uma';
    for (const b of this.s.buildings) if (angle(b.dir, dir) * R < BUILDINGS[b.type].radius + r + (soft || isDecor(b.type) ? 0.15 : 0.7)) return 'Sobrepõe outra construção';
    for (const p of P.pois) if (angle(p.dir, dir) * R < (p.def.radius ?? 5) + r + 1) return 'Área de um local histórico';
    if (inWood(this, dir, r)) return 'Bosque da memória'; if (this.s.lang.stones.some((q) => angle(q.d, dir) * R < r + 2.2)) return 'Há uma pedra antiga aqui'; if (this.s.sundial.d && angle(this.s.sundial.d, dir) * R < DIAL.r + r + 1.2) return 'Área do Relógio de sol'; if (this.s.library.chests.some((q) => !q.open && angle(q.d, dir) * R < r + 1.4)) return 'Há um baú enterrado aqui';
    for (const v of this.s.vaults) if (angle(v.d, dir) * R < VAULT_R + r + 1.4) return 'Área de uma sala selada';
    for (const v of this.s.volcanoes) if (angle(v.d, dir) * R < 12 + r) return 'Encosta do vulcão';
    { const w = whyNoSpring(this, type, dir); if (w) return w; }
    if (port) { const w = whyNoHarbor(this, dir); if (w) return w; }
    if (wet) { const w = this.whyNoSea(dir, r); if (w) return w; }
    if (def.water) { const w = whyNoWater(this, def.water, dir, type); if (w) return w; }
    for (const c of P.grid.within(dir, (river ? r * 0.55 : r) / R)) {
      if (!port && !wet && P.finalDepth(c) > (river ? -0.02 : -0.12)) return 'Leito que voltará a ter água';
      if (!this.explored[c]) return 'Território desconhecido';
    }
    if (!port && !wet && P.slopeIn(dir, river ? r * 0.6 : r) > (river ? 3.2 : 1.5) + r * 0.32) return 'Terreno muito inclinado';
    for (const n of this.s.nodes) if (n.amount > 0 && Math.abs(n.dir.x - dir.x) < 0.08 && angle(n.dir, dir) * R < r + 0.9) return 'Há um recurso no caminho';
    if (type === 'drill' && this.depositNear(dir) < 0) return 'Longe de uma jazida (até 7 m)';
    if (this.ice && (type === 'field' || type === 'garden') && !this.ice.soft(dir)) return 'Solo congelado: aqueça a área primeiro';
    return null;
  }
  /** Uma parte da base fica onde vai ter mar ou lago? */
  private seaBed(dir: V3, r: number) { for (const c of this.planet.grid.within(dir, r / R)) if (this.planet.finalDepth(c) > -0.12 && this.planet.wKind[c] !== 3) return true; return false; }
  /** Altura da plataforma quando a obra fica dentro da água. */
  liftAt(type: BId, dir: V3): number {
    const def = BUILDINGS[type], P = this.planet; if (!def.offshore || !this.seaBed(dir, def.radius)) return 0;
    let top = -99; for (const c of P.grid.within(dir, def.radius / R)) top = Math.max(top, P.wKind[c] ? P.wHigh[c] : -99); return Math.max(0.5, top + 0.7 - P.heightAt(dir));
  }
  private whyNoSea(dir: V3, r: number): string | null {
    const P = this.planet; for (const c of P.grid.within(dir, r / R)) { if (P.wKind[c] === 3) return 'Leito de rio: deixe a água passar'; if (P.finalDepth(c) > 4.6) return 'Água funda demais para a fundação (até 4,6 m)'; }
    for (const c of P.grid.within(dir, 11 / R)) if (P.finalDepth(c) < -0.05 && !P.steep[c]) return null; return 'Longe demais da margem (até 11 m)';
  }
  /** Chão livre encostado em uma construção. */
  beside(b: Building): V3 {
    const P = this.planet, r = (BUILDINGS[b.type].radius + 1.4) / R, k0 = this.tick % 12; for (const q of [1, 1.35, 1.8]) for (let k = 0; k < 12; k++) { const d = offsetBearing(b.dir, ((k + k0) / 12) * 6.283, r * q), c = P.grid.cellAt(d); if (!P.obst[c] && !P.steep[c] && P.depth(c, this.s.env.hydro / 100) < 0.3) return d; }
    return offsetBearing(b.dir, 0, r);
  }
  depositNear(dir: V3, exclude?: number): number {
    let best = -1, bd = 7 + 2.4;
    this.s.nodes.forEach((n, i) => {
      if (n.amount <= 0 || i === exclude || n.type === 'tree' || n.type === 'bush' || n.type === 'scrap' || n.type === 'puddle' || n.type === 'ice') return;
      if (Math.abs(n.dir.x - dir.x) > 0.09) return;
      const d = angle(n.dir, dir) * R; if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  /** Inicia a obra (ou cria pronta, no caso da cápsula). */
  place(type: BId, dir: V3, rot: number, instant = false): Building | null {
    if (!instant) { if (!this.unlocked(type) || this.whyNot(type, dir)) return null; }
    if (type === 'path') { layPath(this, dir); return null; }
    const def = BUILDINGS[type], P = this.planet; let dock = type === 'harbor' ? dockAt(this, dir) : null, lift = 0;
    // Fundação no mar raso: o terreno fica como está e a base sobe até acima do nível cheio.
    lift = this.liftAt(type, dir);
    // O porto encosta na água: o piso fica um palmo acima do nível cheio, virado para o fundo.
    const h = dock ? P.flatten(dir, def.radius, Math.max(P.h[P.grid.cellAt(dir)], P.wHigh[P.grid.cellAt(dock)] + 0.45)) : lift ? 0 : P.flatten(dir, def.radius * (def.water ? 0.55 : 1));
    // O aterro empurra a margem um pouco: procura de novo onde a água é funda.
    if (dock) { this.seaV++; dock = dockAt(this, dir, 13) ?? dock; rot = facing(dir, dock); }
    if (!lift) this.s.flat.push({ d: copy(dir), r: def.radius * (def.water ? 0.55 : 1), h }); else this.seaV++;
    let mill: V3 | null = null; if (def.water === 'river') { const c = riverNear(this, dir); if (c >= 0) mill = P.grid.dir(c); } else if (def.water === 'fall') mill = fallNear(this, dir)?.pool ?? null; if (mill) rot = facing(dir, mill);
    const b: Building = {
      id: this.s.nextId++, type, dir: copy(dir), rot, level: 1, state: instant ? 'active' : 'site', progress: instant ? 1 : 0,
      got: {}, cost: { ...def.cost }, hp: 100, recipe: null, paused: false, prio: 2, limit: DEFAULT_LIMIT[type] ?? 0,
      in: {}, out: {}, cycle: 0, busy: false, heal: 0, healMax: 0, status: instant ? 'ok' : 'site', pw: 0, net: -1, run: 0,
    };
    b.recipe = this.recipesOf(type)[0]?.id ?? null; if (dock) b.dock = dock; if (mill) b.dock = copy(mill); if (lift) b.lift = lift;
    if (type === 'field') b.stage = 'empty';
    if (type === 'drill') b.node = this.depositNear(dir);
    this.s.buildings.push(b); this.byId.set(b.id, b);
    this.block(b, 1); this.navV++;
    this.bus.emit('terrain', {});
    this.bus.emit('placed', { b });
    if (instant) { this.netDirty = true; reveal(this, dir, 26); if (dock) addBoat(this, b); }
    return b;
  }
  finish(b: Building) {
    b.state = 'active'; b.progress = 1; b.status = 'ok';
    this.s.stats.built[b.type] = (this.s.stats.built[b.type] ?? 0) + 1;
    this.s.stats.timeline.push({ t: Math.round(this.s.time), what: `construiu ${BUILDINGS[b.type].name}` });
    if (BUILDINGS[b.type].drones) for (let i = 0; i < BUILDINGS[b.type].drones!; i++) this.addDrone(b);
    if (b.type === 'harbor') { addBoat(this, b); this.once('boat'); } if (b.type === 'balloonPad') addBalloon(this, b);
    this.netDirty = true; reveal(this, b.dir, isDecor(b.type) ? 6 : 26);
    this.bus.emit('built', { b });
    if (['launchPad', 'museum', 'hive', 'windBig', 'hydro', 'antenna', 'balloonPad', 'observatory', 'relay', 'moonLamp', 'starGarden', 'skyStone', 'atelier', 'viveiro', 'garage', 'hall', 'geyserPlant', 'bath', 'rescuePost', 'cityhall', 'command', 'mangrove', 'canoeDock', 'library'].includes(b.type)) this.once(b.type);
    if (isDecor(b.type)) this.once('decor'); this.toast('good', `${BUILDINGS[b.type].name}: obra concluída`, b.dir, b.type);
  }
  addDrone(b: Building) { this.s.drones.push({ id: this.s.nextId++, hub: b.id, pos: copy(b.dir), alt: 1.6, job: null, phase: 0, t: this.rng.next() * 2, cargo: {} }); }
  /** Remove uma construção e devolve parte dos materiais. */
  demolish(b: Building) {
    if (b.type === 'capsule' || (b.type === 'planetCore' && this.s.core.on)) return;
    if (b.type === 'launchPad') padGone(this); if (b.type === 'balloonPad') padLost(this, b); if (b.type === 'cableStation') for (const l of linesOf(this, b)) cutCable(this, l);
    if (b.state === 'site') this.give(b.got);
    else for (const g of [b.cost, floorSpent(b)]) for (const [r, n] of Object.entries(g) as [ResId, number][]) this.addStock(r, Math.floor(n * 0.6));
    for (const bag of [b.in, b.out, b.up?.got ?? {}]) for (const [r, n] of Object.entries(bag) as [ResId, number][]) this.addStock(r, n);
    for (const l of this.s.links.filter((l) => l.from === b.id || l.to === b.id)) this.unlink(l);
    this.s.drones = this.s.drones.filter((d) => d.hub !== b.id); this.s.boats = this.s.boats.filter((x) => x.hub !== b.id);
    this.block(b, -1);
    this.s.buildings = this.s.buildings.filter((x) => x !== b); this.byId.delete(b.id);
    this.netDirty = true; this.navV++;
    this.bus.emit('removed', { b });
  }
  canUpgrade(b: Building): string | null {
    const d = BUILDINGS[b.type];
    if (b.state !== 'active') return 'Obra em andamento';
    if (b.up) return b.up.cargo ? 'Montando um foguete' : b.up.floor ? 'Erguendo um andar' : 'Melhoria em andamento';
    if (b.level >= (d.maxLevel ?? 3)) return 'Nível máximo';
    if (b.level === 2 && !this.tech('alloys')) return 'Exige Ligas especiais';
    return null;
  }
  upgrade(b: Building) { if (!this.canUpgrade(b)) b.up = { got: {}, cost: upgradeCost(BUILDINGS[b.type], b.level), progress: 0 }; }
  finishUpgrade(b: Building) {
    if (b.up?.cargo) return rocketBuilt(this, b); if (b.up?.floor) return floorBuilt(this, b);
    b.level++; b.up = undefined; b.hp = 100;
    if (b.type === 'droneHub') this.addDrone(b); if (b.type === 'harbor') addBoat(this, b);
    this.netDirty = true;
    this.bus.emit('upgraded', { b });
    this.toast('good', `${BUILDINGS[b.type].name} agora é nível ${b.level}`, b.dir, b.type);
  }
  private block(b: Building, k: 1 | -1) {
    const P = this.planet, r = Math.max(0.6, BUILDINGS[b.type].radius - 0.35);
    for (const c of P.grid.within(b.dir, r / R)) P.obst[c] = Math.max(0, P.obst[c] + k);
  }
  private blockStatics() {
    const P = this.planet;
    for (const p of P.pois) for (const c of P.grid.within(p.dir, ((p.def.radius ?? 5) - 1) / R)) P.obst[c]++;
    for (const v of this.s.vaults) for (const c of P.grid.within(v.d, (VAULT_R - 0.4) / R)) P.obst[c]++;
    blockSprings(this); if (this.s.sundial.d) for (const c of P.grid.within(this.s.sundial.d, 1.9 / R)) P.obst[c]++;
    for (const n of this.s.nodes) if (n.amount > 0 && n.type !== 'tree' && n.type !== 'bush' && n.type !== 'puddle') P.obst[n.cell]++;
  }
  nodeGone(i: number) {
    const n = this.s.nodes[i]; n.amount = 0; n.marked = false;
    if (n.type !== 'tree' && n.type !== 'bush' && n.type !== 'puddle') { this.planet.obst[n.cell] = Math.max(0, this.planet.obst[n.cell] - 1); this.navV++; }
    this.bus.emit('nodeGone', { i });
  }

  // ------------------------------------------------------------ esteiras e tubos
  linkCost(kind: 'belt' | 'pipe', len: number): Bag { return kind === 'belt' ? { planks: Math.max(1, Math.round(len / 4)), parts: Math.max(1, Math.round(len / 6)) } : { pipes: Math.max(2, Math.round(len / 3)) }; }
  /** O que uma ligação deste tipo consegue levar de uma construção à outra, somando todas as receitas possíveis. */
  carries(kind: 'belt' | 'pipe', from: Building, to: Building): ResId[] {
    const side = (b: Building, k: 'in' | 'out') => [...new Set([...(BUILDINGS[b.type].recipes ?? []).flatMap((r) => Object.keys(r[k])), ...(k === 'in' ? (BUILDINGS[b.type].fuel ?? []).map((f) => f.res) : [])])] as ResId[];
    const out = this.isStore(from) ? RES_IDS : side(from, 'out'), into = this.isStore(to) ? RES_IDS : side(to, 'in');
    return out.filter((r) => into.includes(r) && isFluid(r) === (kind === 'pipe'));
  }
  planLink(kind: 'belt' | 'pipe', from: Building, to: Building): { pts: V3[]; len: number; cost: Bag; why: string | null } {
    const bad = (why: string) => ({ pts: [], len: 0, cost: {}, why });
    if (!this.s.techs.some((t) => TECHS[t].link === kind)) return bad(kind === 'belt' ? 'Pesquise Esteiras transportadoras' : 'Pesquise Tubulações');
    if (from === to) return bad('Escolha outra construção');
    if (from.state !== 'active' || to.state !== 'active') return bad('Obra em andamento');
    if (this.isStore(from) && this.isStore(to)) return bad('Os depósitos já compartilham o estoque');
    if (this.s.links.some((l) => l.kind === kind && l.from === from.id && l.to === to.id)) return bad('Ligação já existe');
    if (!this.carries(kind, from, to).length) return bad(kind === 'belt' ? 'Nada sólido para levar neste sentido' : 'Nenhum fluido para levar neste sentido');
    const ra = BUILDINGS[from.type].radius, rb = BUILDINGS[to.type].radius;
    const a = moveAlong(from.dir, tangentTo(from.dir, to.dir), (ra + 0.4) / R);
    const path = this.nav.find(a, to.dir, rb + 1.9, this.s.env.hydro / 100);
    if (!path) return bad('Sem caminho livre');
    const last = path[path.length - 1] ?? a;
    const pts = [moveAlong(from.dir, tangentTo(from.dir, path[0] ?? to.dir), (ra - 0.3) / R), ...path, moveAlong(to.dir, tangentTo(to.dir, last), (rb - 0.3) / R)];
    let len = 0; for (let i = 1; i < pts.length; i++) len += angle(pts[i - 1], pts[i]) * R;
    const cost = this.linkCost(kind, len);
    return { pts, len, cost, why: len > 70 ? 'Distância maior que 70 m' : this.has(cost) ? null : 'Faltam materiais' };
  }
  link(kind: 'belt' | 'pipe', from: Building, to: Building): Link | null {
    const p = this.planLink(kind, from, to);
    if (p.why) return null;
    this.pay(p.cost);
    const l: Link = { id: this.s.nextId++, kind, from: from.id, to: to.id, pts: p.pts, len: p.len, acc: 0, items: [] };
    this.s.links.push(l); this.bus.emit('linked', { l });
    return l;
  }
  unlink(l: Link) {
    for (const it of l.items) this.addStock(it.res, 1);
    this.s.links = this.s.links.filter((x) => x !== l);
    this.bus.emit('unlinked', { l });
  }

  // ------------------------------------------------------------ ordens
  order(c: Colonist, t: Omit<Task, 'phase' | 't'>, append = false) {
    if (c.down > 0 || !this.canDo(c, t.kind)) return;
    const task: Task = { ...t, phase: 0, t: 0, order: true };
    if (append) { c.queue.push(task); return; }
    c.queue = [task];
    if (c.task) this.drop(c);
  }
  /** Crianças só brincam; adolescentes fazem o que é leve; adultos fazem tudo. */
  canDo(c: Colonist, k: Task['kind']): boolean {
    const st = stage(c); if (st === 'elder' && ['trip', 'dive', 'fly'].includes(k)) return false; if (st === 'adult' || st === 'elder' || k === 'care' || k === 'vaccine') return true; if (st !== 'baby' && ['soak', 'chat', 'attend', 'dress', 'read', 'lens'].includes(k)) return true;
    return st === 'teen' && ['move', 'gather', 'haul', 'collect', 'operate', 'plant', 'deposit', 'stroll', 'lesson'].includes(k);
  }
  /** Interrompe a tarefa atual. O que estiver nas mãos é levado ao depósito antes da próxima. */
  drop(c: Colonist) { c.task = null; c.path = undefined; c.pathKey = undefined; }
  setRecipe(b: Building, id: string) {
    if (b.recipe === id) return;
    if (b.busy && RECIPES[b.recipe!]) for (const [r, n] of Object.entries(RECIPES[b.recipe!].in) as [ResId, number][]) this.addStock(r, n);
    b.recipe = id; b.cycle = 0; b.busy = false;
    for (const [r, n] of Object.entries(b.in) as [ResId, number][]) if (!(RECIPES[id].in[r])) { this.addStock(r, n); delete b.in[r]; }
  }

  // ------------------------------------------------------------ comunicação
  toast(kind: SimEvents['toast']['kind'], text: string, dir?: V3, icon?: string) { this.bus.emit('toast', { kind, text, dir, icon }); }
  /** Quem já partiu continua presente pelo diário que deixou. */
  say(lines: Line[]) { if (!lines.length) return; if (this.s.life.gone.length) lines = lines.map((l) => (gone(this, l.who) ? { ...l, past: true as const } : l)); this.s.history.push(...lines); if (this.s.history.length > 160) this.s.history.splice(0, this.s.history.length - 160); this.bus.emit('dialogue', { lines }); }
  /** Falas únicas disparadas por um acontecimento. */
  once(key: string) {
    if (this.s.seen.includes(key)) return; this.s.seen.push(key);
    const own = this.def.chatter.find((x) => x.when === key), c = own ?? COMMON.find((x) => x.when === key); if (!c) return;
    // Falas da história viram lembrança quando quem falava já partiu; comentários do dia a dia simplesmente não acontecem.
    this.say(own ? c.lines : c.lines.filter((l) => !gone(this, l.who)));
  }
  /** Marcos do degelo, contados por quem está vendo. */
  private thawLines() { if (!this.ice) return; const f = this.ice.frac * 100; for (const n of [10, 35, 75]) if (f >= n && !this.s.seen.includes('thaw:' + n)) { this.toast('find', `${n}% do planeta já está sem gelo`); this.once('thaw:' + n); } }
  worldPos(d: V3, up = 0): V3 { const h = R + this.planet.heightAt(d) + up; return { x: d.x * h, y: d.y * h, z: d.z * h }; }
  frame = frame;
}
