import { DIAL } from '../data/sundial';
import { chestOf } from '../sim/systems/library';
import { dialBasis, dialMan, whyNoTurn } from '../sim/systems/sundial';
import { LENS } from '../data/lens';
import { echoNear, foundIn, keep, raise, ruinOf, wearer, whyNoLens, whyNoRaise } from '../sim/systems/lens';
import { camView, central, centralOn } from '../sim/systems/central';
import { dwellers, isHome, type React, type Slot } from '../sim/systems/homes';
import type { FarId } from '../data/far';
import { probeTo } from '../sim/systems/far';
import { chase } from '../sim/systems/eye';
import { Sim } from '../sim/sim';
import { deserialize, type SaveData } from '../sim/save';
import type { Building, Colonist, HomeDecor } from '../sim/state';
import { isKid, stage } from '../sim/systems/population';
import type { CampaignId, Line } from '../data/campaigns/types';
import { CAMPAIGNS } from '../data/campaigns';
import { BUILDINGS, type BId } from '../data/buildings';
import type { ResId } from '../data/resources';
import type { CargoId } from '../data/orbit';
import { World } from '../render/world';
import { viewLevel } from '../render/camera';
import { angle, clamp, lerp, offsetBearing, slerp, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import { restoration } from '../sim/systems/environment';
import { studyTarget } from '../sim/systems/health';
import { audio } from '../audio/audio';
import { Input } from './input';
import { listSaves, loadGame, saveGame, saveSettings, settings, storage } from './saves';
import { Tutor } from './tutorial';
import { isDecor, layPath, liftPath, pathAt, whyNoPath } from '../sim/systems/decor';
import { FINDERS, findSpot } from './spots';
import { sendWidget } from './widget';
import { isTurbine } from '../sim/systems/wind';
import { fallFlow } from '../sim/systems/falls';
import { cabAt, cableH, shapeOf } from '../sim/systems/cable';
import { flight, flying, inRange, whyNoLanding } from '../sim/systems/balloon';
import { greet, legendAt } from '../sim/systems/legends';
import { setAuto } from '../sim/systems/auto';
import { CABLE } from '../data/cable';
import { LEGEND, type LegendId } from '../data/legends';
import { VOLCANO } from '../data/volcano';
import { CARGO } from '../data/orbit';
import { padOf } from '../sim/systems/orbit';
import type { OrbRef } from '../render/orbitView';
import { addPhoto, savePicture } from './photos';
import { MOON, MOON_SITE } from '../data/moon';
import { SHOWS } from '../data/feasts';
import { VAULT_R } from '../data/vaults';
import { HOME, hasMoonMod, moonName, sendTo, siteDir } from '../sim/systems/moon';
import { cometName } from '../sim/systems/heavens';
import { deepOf } from '../sim/systems/sub';
import { act, leaveVault, taleOf, vault, type VaultAct } from '../sim/systems/vaults';
import { SHAPES, type ShapeKind } from '../data/shape';
import { planShape, startShape, type ShapePlan } from '../sim/systems/shape';
import { pagePhoto } from '../sim/systems/family';
import { slotDir } from '../sim/systems/mooncity';
import { pendingInsc, stoneOf } from '../sim/systems/lang';
import { askGiant } from '../sim/systems/giant';
import { shapeSpot } from '../sim/systems/shape';
import type { GiantTask } from '../sim/state';
import type { PartId } from '../data/glyphs';
import { framed, openSide, register, type Subject } from './guide';
import { ARK_END, type ArkEnd } from '../data/ark';
import { arkHome, decideArk } from '../sim/systems/ark';
import { ArkWalk } from './arkwalk';
import { Walk, roomCtx } from './walk';

export type Panel = 'build' | 'research' | 'tech' | 'missions' | 'map' | 'inventory' | 'planet' | 'log' | 'work' | 'people' | 'health' | 'past' | 'orbit' | 'museum' | 'legends' | 'radio' | 'flag' | 'sky' | 'trade' | 'moon' | 'dive' | 'feast' | 'family' | 'tree' | 'rescue' | 'lang' | 'giant' | 'wear' | 'council' | 'mayor' | 'peace' | 'homes' | 'library' | 'ark' | 'guide' | 'fossil' | 'jeep' | 'menu' | 'help' | null;
export type Mode = null | { k: 'build'; type: BId; rot: number; dir: V3 | null; why: string | null } | { k: 'link'; kind: 'belt' | 'pipe'; from: number | null; over: number | null; why: string | null; cost: Partial<Record<ResId, number>>; len: number } | { k: 'plant' } | { k: 'giant'; act: 'build' | 'clear' | 'sow' | 'move' } | { k: 'path'; from: V3 | null; dir: V3 | null; why: string | null; lift: boolean; n: number } | { k: 'photo' } | { k: 'shape'; t: ShapeKind; dir: V3 | null; from: V3 | null; plan: ShapePlan | null } | { k: 'fly'; b: number; goal: 'look' | 'land'; dir: V3 | null; why: string | null };
/** O que dá para selecionar além de pessoas, construções, jazidas e locais. */
export type Thing = { k: 'robot'; id: string } | { k: 'legend'; id: LegendId } | { k: 'boat' | 'isle' | 'volcano' | 'balloon' | 'fall' | 'cable' | 'ship' | 'sub' | 'comet' | 'spring' | 'dig' | 'jeep'; id: number } | { k: 'vault'; id: string } | { k: 'stone'; id: string } | { k: 'chest'; id: string } | { k: 'dial'; id: number } | { k: 'giant'; id: string } | { k: 'deep'; id: string } | { /** `all` é a lua vista do planeta; lá em cima, `home`, `site:x` ou `man:x`. */ k: 'moon'; id: string } | OrbRef;
const inSky = (t: Thing | null): t is OrbRef => t?.k === 'ark' || t?.k === 'sat' || t?.k === 'junk' || t?.k === 'station' || t?.k === 'rock' || t?.k === 'claw';
export interface Toast { id: number; kind: string; text: string; dir?: V3; icon?: string; born: number; n: number }
export interface Banner { title: string; sub: string; kind: string; until: number; bag?: Partial<Record<ResId, number>> }
export interface Floater { id: number; dir: V3; text: string; res?: ResId; born: number }
export type Who = string;

/** Liga simulação, mundo 3D, entrada e interface. É o único lugar que conhece todos eles. */
export class Game {
  screen: 'title' | 'loading' | 'play' = 'title';
  sim!: Sim; world!: World; private input!: Input;
  speed: 1 | 2 | 3 = 1; paused = false;
  colonists = new Set<Who>(); building: number | null = null; multi: number[] = []; nodes: number[] = []; poi: string | null = null; thing: Thing | null = null;
  panel: Panel = null; mode: Mode = null; /** Inscrição a abrir e quantas já foram vistas no painel Escrita. */ insc: string | null = null; seenInsc = 0; focusTech: string | null = null; focusRes: ResId | null = null; focusRelic: string | null = null; /** Peças do museu já vistas no painel. */ seenRelics = 0; focusBuild: BId | null = null;
  toasts: Toast[] = []; dialogue: Line[] = []; dlgT = 0; banner: Banner | null = null; floaters: Floater[] = [];
  intro: { t: number; lines: string[] } | null = null; ending: { t: number; closed: boolean } | null = null;
  confirm: { text: string; yes: string; act: () => void } | null = null;
  box: { x0: number; y0: number; x1: number; y1: number } | null = null; hover: ReturnType<World['pick']> = null; cursor = { x: 0, y: 0 };
  saveNote = ''; error: string | null = null; pings: { dir: V3; t: number; c: string }[] = [];
  perf = { fps: 60, sim: 0, render: 0, calls: 0, tris: 0 };
  tut = new Tutor();
  /** Aba aberta no painel de trabalho, pessoas por voo de balão e setas de vento sempre à vista. */
  workTab: 'gente' | 'auto' | 'bots' = 'gente'; crewN = 1; showWind = false; private spots: V3[] = [];
  /** Lançamento que a câmera está acompanhando sozinha; termina se alguém mexer na câmera. */
  /** Câmera automática de um lançamento, até quando. */
  show: { f: unknown; until: number } | null = null;
  /** Foto da vila esperando um momento com sol e sem tempestade. */
  private shot: string | null = null;
  /** Outra colônia aberta no painel de comércio, lugar da lua e do mar em destaque. */
  focusColony: CampaignId | null = null;
  /** Pessoa aberta no ateliê, gaveta de botões aberta e notícia da expedição ainda não lida. */
  focusWho: string | null = null; drawer: 'vila' | 'mundo' | 'espaco' | null = null; jeepNews = false;
  /** Espécies no visor do modo foto. */
  seen: Subject[] = []; private seenT = 0;
  private listeners = new Set<() => void>(); private raf = 0; private last = 0; private nextId = 1; private autoT = 0; private uiT = 0; private follow: Who | null = null; private wasOver = false;

  on(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  /** Pede novo desenho da interface. */
  ui() { for (const f of this.listeners) f(); }

  // ------------------------------------------------------------ início e fim de partida
  async start(c: CampaignId, slot: string | null, data?: SaveData) {
    this.screen = 'loading'; this.error = null; this.ui(); await new Promise((r) => setTimeout(r, 60));
    try {
      const d = data ?? (slot ? loadGame(c, slot) : null);
      this.sim = d ? deserialize(d) : new Sim(c); this.neighbours();
      const canvas = document.getElementById('view') as HTMLCanvasElement;
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement; canvas.replaceWith(fresh); // contexto WebGL novo por partida
      this.world = new World(fresh, this.sim); this.applySettings();
      fresh.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.error = 'A placa de vídeo interrompeu o jogo. Seu progresso foi salvo; recarregue a página para continuar.'; this.save('auto'); this.paused = true; this.ui(); });
      this.reset(); this.seenRelics = this.sim.s.relics.length; this.seenInsc = pendingInsc(this.sim).length; this.wire(); this.input?.dispose(); this.input = new Input(this, fresh);
      this.screen = 'play';
      if (!d) { this.intro = { t: 0, lines: this.introLines(c) }; this.world.rig.want = this.world.rig.dist = this.world.rig.whole * 0.93; }
      else { this.world.rig.dist = 70; this.world.rig.want = 42; }
      audio.start(); this.last = performance.now(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop);
    } catch (e) {
      console.error(e); this.screen = 'title'; this.error = e instanceof Error && /WebGL/i.test(e.message) ? 'Este navegador não conseguiu iniciar o WebGL2. Ative a aceleração de hardware ou use outro navegador.' : `Não foi possível abrir a partida: ${e instanceof Error ? e.message : e}`;
    }
    this.ui();
  }
  /** As outras colônias são as suas outras partidas, quando existem. */
  private neighbours() {
    for (const id of Object.keys(CAMPAIGNS) as CampaignId[]) if (id !== this.sim.def.id) {
      const i = listSaves(id)[0]; if (!i) continue; let { pop, ended } = i; if (pop === undefined) { const o = loadGame(id, i.slot)?.state; if (!o) continue; pop = o.colonists?.length ?? 2; ended = !!o.ended; }
      this.sim.net[id] = { pop, rest: i.green, ended: !!ended };
    }
  }
  private introLines(c: CampaignId) { const d = CAMPAIGNS[c]; return [...d.story.split(/(?<=\.)\s+/).slice(0, 3), d.objective]; }
  private reset() {
    this.colonists.clear(); this.clearSel(); this.panel = null; this.mode = null; this.toasts = []; this.dialogue = []; this.banner = null; this.floaters = []; this.pings = []; this.paused = false; this.speed = 1; this.ending = null; this.intro = null; this.autoT = 0; this.follow = null; this.confirm = null; this.tut = new Tutor(); this.shot = null; this.focusWho = null; this.drawer = null; this.jeepNews = false; this.seen = [];
  }
  quit() { this.leaveArk(); this.stopWalk(); this.save('auto'); cancelAnimationFrame(this.raf); this.input?.dispose(); this.world.dispose(); audio.stop(); this.reset(); this.screen = 'title'; this.ui(); }
  save(slot: string) { if (this.screen !== 'play') return; const ok = saveGame(this.sim, slot); sendWidget(this.sim); this.saveNote = ok ? `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : storage.ok ? 'Sem espaço para salvar' : 'O navegador bloqueou o armazenamento: exporte o salvamento pelo menu'; }
  applySettings() {
    const w = this.world; if (!w) return; w.sun.castShadow = settings.shadows; w.quality = { shadows: settings.shadows, effects: settings.effects }; w.post.bloom = settings.bloom; w.veg.density = settings.vegetation; w.scaleK = settings.resolution; w.resize(); audio.volumes(settings.music, settings.sfx);
  }
  finishIntro() {
    if (!this.intro) return; this.intro = null; const b = this.sim.planet.base; this.world.rig.lookAt(b, this.world.rig.heading.clone()); this.world.rig.want = 44; this.sim.begin(); this.shot = 'Dia do pouso'; if (settings.guided) this.sim.s.tutorial = -1; this.ui();
  }
  /** Encerra o guia; ele pode ser reaberto em Como jogar. */
  endGuide() { this.sim.s.tutorial = -1; settings.guided = true; saveSettings(); this.ui(); }
  startGuide() { this.tut = new Tutor(); this.sim.s.tutorial = 0; this.panel = null; this.ui(); }
  chime(k: string) { audio.play(k); }
  private wire() {
    const bus = this.sim.bus, S = this.sim;
    bus.on('toast', (t) => {
      const same = this.toasts.find((x) => x.text === t.text); if (same) { same.born = performance.now(); same.n++; return; }
      this.toasts.push({ id: this.nextId++, ...t, born: performance.now(), n: 1 }); if (this.toasts.length > 5) this.toasts.shift(); audio.play(t.kind === 'warn' ? 'warn' : t.kind === 'bad' ? 'bad' : t.kind === 'find' ? 'find' : t.kind === 'good' ? 'good' : 'tick');
    });
    bus.on('dialogue', ({ lines }) => { this.dialogue.push(...lines); if (this.dialogue.length === lines.length) this.startLine(); });
    bus.on('gained', ({ res, n, dir }) => { if (this.floaters.length < 14 && n >= 1) this.floaters.push({ id: this.nextId++, dir, res, text: `+${Math.round(n)}`, born: performance.now() }); });
    this.world.giant.onStep = (p) => audio.at('stomp', this.near(p.clone().normalize())); this.world.giant.onHit = (p) => audio.at('clank', this.near(p.clone().normalize()));
    bus.on('hit', ({ dir, kind }) => audio.at('hit:' + kind, this.near(dir)));
    bus.on('built', ({ b }) => { audio.at('built', this.near(b.dir)); if (b.type === 'planetCore') this.world.rig.shake(0.6); });
    bus.on('placed', ({ b }) => { if (b.state === 'site') audio.at('place', 1); }); bus.on('upgraded', ({ b }) => audio.at('built', this.near(b.dir)));
    bus.on('tech', () => audio.play('tech')); bus.on('species', () => audio.play('species')); bus.on('wild', () => audio.play('species'));
    bus.on('person', ({ id, how }) => { if (how === 'left') { this.colonists.delete(id); if (this.follow === id) this.follow = null; } audio.play(how === 'born' ? 'birth' : how === 'grown' || how === 'left' ? 'good' : 'find'); }); bus.on('sick', () => audio.play('sick')); bus.on('studied', () => audio.play('tech'));
    bus.on('landing', ({ dir }) => { audio.play('landing'); if (!this.busy) { this.follow = null; this.world.rig.flyTo(dir, Math.min(this.world.rig.want, 40)); } });
    bus.on('launch', ({ cargo, phase }) => this.liftoff(cargo, phase)); bus.on('relic', () => audio.play('relic')); bus.on('look', ({ b, stage }) => { if (stage === 2) audio.at('species', this.near(b.dir) * 0.5); });
    bus.on('auto', ({ on }) => audio.play(on ? 'good' : 'tick')); bus.on('flag', () => audio.play('flag')); bus.on('cable', () => audio.play('robot'));
    bus.on('fall', ({ i }) => { const f = S.planet.falls[i]; audio.at('species', f ? Math.max(0.4, this.near(f.lip)) : 0.4); });
    bus.on('balloon', ({ id, what }) => { const b = S.s.balloons.find((x) => x.id === id); if (b && what === 'up') audio.at('burner', Math.max(0.35, this.near(b.pos))); });
    bus.on('legend', ({ id, what }) => { audio.play(what === 'seen' ? 'legend' : 'bless'); const l = legendAt(S, id); if (what === 'seen' && l && !this.busy && !this.riding) { this.follow = null; this.world.rig.flyTo(l.pos, LEGEND[id].realm === 'sky' ? 70 : 46); } });
    bus.on('orbit', ({ what }) => { if (what === 'hit') audio.at('impact', 0.3); });
    bus.on('strike', ({ dir, kind }) => audio.at(kind === 'lightning' ? 'thunder' : 'impact', Math.max(0.35, this.near(dir))));
    bus.on('mission', ({ index, phase }) => {
      const m = S.def.missions[index]; if (!m) return;
      if (phase === 'done') { this.banner = { kind: 'done', title: 'Missão concluída', sub: m.title, bag: m.reward, until: performance.now() + 5200 }; audio.play('mission'); this.shot = `Missão ${index + 1}: ${m.title}`; this.save('auto'); }
      else if (index > 0) { const at = performance.now(); setTimeout(() => { if (this.screen === 'play' && this.sim === S && !S.s.ended) { this.banner = { kind: 'new', title: `Missão ${index + 1}`, sub: m.title, until: performance.now() + 4600 }; this.ui(); } }, Math.max(0, 5400 - (performance.now() - at))); }
    });
    bus.on('event', ({ phase, e }) => { if (phase === 'warn') audio.play('alert'); else if (phase === 'start' && e.id === 'eruption') { const v = S.s.volcanoes[e.vol ?? 0]; audio.at('eruption', Math.max(0.3, v ? this.near(v.d) : 0.3) * (e.strong ? 1 : 0.6)); } });
    bus.on('bomb', ({ dir }) => audio.at('impact', this.near(dir) * 0.7)); bus.on('season', () => audio.play('season')); bus.on('isle', () => audio.play('species')); bus.on('robot', () => audio.play('robot'));
    bus.on('feast', ({ phase }) => { const on = S.s.feast.on; if (phase === 'open') { audio.play('feast'); if (on && !this.busy && !this.riding) { this.follow = null; this.world.rig.flyTo(on.at, 34); } } else if (phase === 'set') audio.play('good'); });
    bus.on('sky', ({ what }) => audio.play(what === 'comet' ? 'comet' : what === 'figure' ? 'bless' : 'select'));
    bus.on('moon', ({ what }) => {
      if (what === 'dig') { if (this.onMoon) audio.at('hit:crystal', 0.5); return; } audio.play(what === 'land' ? 'moon' : what === 'mod' ? 'built' : what === 'shot' ? 'shot' : what === 'home' ? 'freight' : what === 'tale' ? 'relic' : 'orbit');
      if ((what === 'land' || what === 'mod') && this.show && this.world.rig.ride === this.show.f) this.visitMoon();
    });
    bus.on('trade', ({ what }) => audio.play(what === 'contact' ? 'signal' : what === 'deal' || what === 'help' ? 'coin' : what === 'ask' ? 'iris' : 'freight'));
    bus.on('sub', ({ what }) => audio.play(what === 'built' || what === 'home' ? 'built' : what === 'out' ? 'dive' : what === 'deep' ? 'sonar' : what === 'room' ? 'relic' : 'species'));
    bus.on('vault', ({ id, what }) => { audio.play(what === 'door' ? 'door' : what === 'open' ? 'scene' : what === 'known' ? 'find' : 'tick'); const v = vault(S, id); if (what === 'open' && v) { this.panel = null; this.mode = null; this.focus(v.d, 24); } this.ui(); });
    this.world.springs.heard = (d) => { const n = this.near(d); if (n > 0.08) audio.at('jet', n); };
    this.world.feast.heard = (k) => { const at = S.s.feast.on?.at; audio.at(k === 'rise' ? 'whistle' : 'boom', at ? Math.max(0.12, this.near(at)) : 0.3); };
    bus.on('family', ({ what, at, page }) => {
      audio.play(what === 'wed' ? 'wed' : what === 'vows' ? 'bell' : what === 'petals' || what === 'cake' ? 'cheer' : what === 'bday' ? 'bday' : 'tick');
      if ((what === 'wed' || what === 'bday') && !this.busy && !this.riding && !this.follow && !this.side) this.world.rig.flyTo(at, 24);
      // Foto do álbum: um instante depois, com pétalas ou velas no ar.
      if (page) setTimeout(() => { if (this.screen === 'play' && this.sim === S) { pagePhoto(S, page, this.world.photo(at, 300, 0.7, { dist: 21, side: openSide(S, at, 19) })); audio.play('photo'); this.ui(); } }, what === 'cake' ? 900 : 1700);
    });
    bus.on('social', ({ what }) => audio.play(what === 'bond' ? 'select' : what === 'grad' ? 'mission' : 'bless')); bus.on('wear', () => audio.play('good')); bus.on('soil', () => audio.play('good')); bus.on('wonder', ({ id }) => audio.play(id === 'shower' ? 'comet' : id === 'bow' ? 'bless' : 'select')); bus.on('eye', ({ what }) => { audio.play(what === 'in' ? 'horn' : what === 'hit' ? 'bad' : 'mission'); if (what === 'in') { this.speed = 1; if (!this.busy) { this.tail({ k: 'balloon', id: S.s.eye.b! }); this.world.rig.low = true; this.world.rig.skyward = 0.02; } } else if (what === 'back') this.world.rig.low = false; }); bus.on('far', ({ what }) => audio.play(what === 'there' ? 'signal' : what === 'found' ? 'find' : what === 'move' ? 'dive' : 'bless')); bus.on('canoe', ({ what }) => audio.play(what === 'hit' ? 'warn' : what === 'loot' ? 'relic' : what === 'rapid' ? 'bell' : 'dive')); bus.on('mayor', ({ what }) => audio.play(what === 'win' ? 'cheer' : what === 'race' ? 'bell' : what === 'fight' ? 'warn' : what === 'peace' ? 'bless' : 'good')); bus.on('life', ({ what }) => audio.play(what === 'story' ? 'select' : 'farewell')); bus.on('rock', ({ what, dir }) => { if (what === 'impact' || what === 'broken') audio.at('boom', Math.max(0.5, dir ? this.near(dir) : 0.5)); else audio.play(what === 'go' ? 'jet' : what === 'grab' || what === 'park' ? 'clank' : what === 'threat' ? 'siren' : what === 'miss' ? 'warn' : what === 'push' ? 'good' : 'select'); }); bus.on('rescue', ({ what }) => audio.play(what === 'out' ? 'good' : 'siren')); bus.on('lang', ({ what }) => audio.play(what === 'read' ? 'relic' : what === 'copy' ? 'select' : 'good')); bus.on('giant', ({ what }) => audio.play(what === 'awake' ? 'giant' : what === 'wake' ? 'quake' : what === 'sow' ? 'tick' : 'relic')); bus.on('council', ({ what }) => audio.play(what === 'open' ? 'bell' : 'good'));
    bus.on('fossil', ({ what }) => audio.play(what === 'bone' ? 'relic' : what === 'born' ? 'birth' : what === 'fail' ? 'bad' : what === 'free' ? 'species' : 'good'));
    bus.on('jeep', ({ what }) => { if (what === 'home') this.jeepNews = true; audio.play(what === 'ask' ? 'signal' : what === 'out' ? 'horn' : what === 'home' ? 'horn' : what === 'built' ? 'built' : 'tick'); });
    bus.on('pole', () => audio.play('scene')); bus.on('guide', () => audio.play('good'));
    bus.on('book', () => { audio.play('mission'); this.ui(); }); bus.on('dial', ({ ok }) => { audio.play(ok ? 'built' : 'bad'); this.ui(); });
    bus.on('lens', ({ what, id }) => { const p = ruinOf(S, id); if (what === 'there' && p) { S.toast('find', `Os óculos chegaram a ${p.def.name}. Toque no lugar para olhar`, p.dir, 'glasses'); audio.play('signal'); if (this.poi === id && !this.walk && !this.panel) this.openLens(id); } if (what === 'up') audio.play('built'); this.ui(); });
    bus.on('scene', ({ scene }) => { if (scene) { this.world.rig.leaveBody(); const p = S.planet.pois.find((x) => x.def.id === scene.poi); if (p) this.world.rig.flyTo(p.dir, 30); this.panel = null; this.mode = null; audio.play('scene'); } this.ui(); });
    bus.on('coreOn', ({ dir }) => { this.panel = null; this.clearSel(); this.focus(dir, 60); audio.play('core'); setTimeout(() => { if (this.screen === 'play') this.world.rig.want = this.world.rig.whole; }, 3800); });
    bus.on('ended', () => { this.stopWalk(); this.world.rig.leaveBody(); this.ending = { t: 0, closed: false }; this.panel = null; this.save('auto'); audio.play('ending'); });
  }
  /** Som e câmera de cada etapa do lançamento. */
  private liftoff(cargo: CargoId, phase: 'built' | 'ready' | 'count' | 'hold' | 'go' | 'up' | 'lost') {
    const rig = this.world.rig, o = this.world.orbit, pad = padOf(this.sim), kind = CARGO[cargo].kind, sky = kind === 'sat';
    if (phase === 'count') {
      audio.play('count'); if (!settings.launchCam || this.busy || this.ending) return;
      const f = () => o.flight(); this.follow = null; this.clearSel(); this.colonists.clear(); rig.track(f, 34); this.show = { f, until: Infinity };
    } else if (phase === 'go') audio.at('launch', this.show ? 1 : Math.max(0.35, pad ? this.near(pad.dir) : 0.35));
    else if (phase === 'up') {
      audio.play('orbit'); if (!this.show || rig.ride !== this.show.f) return; const last = this.sim.s.orbit.sats[this.sim.s.orbit.sats.length - 1];
      if (kind === 'moon' || kind === 'probe') { const m = this.world.moon, far = () => m.at(kind === 'moon' ? 'ship' : 'probe'); rig.track(far, 46); this.show = { f: far, until: kind === 'moon' ? Infinity : this.sim.s.time + 11 }; return; }
      const f = sky && last ? () => o.where({ k: 'sat', id: last.id }) : () => o.escort(); rig.track(f, sky ? 24 : 40); this.show = { f, until: this.sim.s.time + (sky ? 7 : 13) };
    } else if (phase === 'hold' || phase === 'lost') { if (phase === 'lost') audio.at('impact', 0.7); if (this.show && rig.ride === this.show.f) { rig.release(); if (pad) rig.flyTo(pad.dir, 50); } this.show = null; }
  }
  /** Leva a câmera para perto de um satélite, da estação ou de um pedaço de lixo. */
  visit(r: OrbRef) { this.follow = null; this.show = null; this.panel = null; this.world.rig.track(() => this.world.orbit.where(r), r.k === 'ark' ? 46 : r.k === 'station' ? 36 : r.k === 'sat' ? 20 : r.k === 'rock' || r.k === 'claw' ? 26 : 15); if (r.k === 'ark' && this.world.orbit.broad.lengthSq() > 0.5) this.world.rig.heading.copy(this.world.orbit.broad); this.selectThing(r); }
  /** Volta a acompanhar o foguete que está subindo. */
  chase() { const f = () => this.world.orbit.flight(); this.follow = null; this.world.rig.track(f, 40); this.show = { f, until: Infinity }; }
  /** Volta do espaço para a base. */
  land() { if (this.onMoon) { this.clearSel(); this.focus(this.sim.planet.base, 46); return this.ui(); } if (this.tailing) { this.tailing = null; this.world.rig.release(); return this.ui(); } const p = padOf(this.sim); this.clearSel(); this.focus(p?.dir ?? this.sim.planet.base, 46); this.ui(); }
  get riding() { return !!this.world?.rig.ride; }
  /** Nada deve mexer na câmera agora: há um painel, um modo, uma cena, um enigma ou uma visita à lua. */
  private get busy() { return !!(this.walk || this.ark || this.mode || this.panel || this.sim.s.scene || this.sim.s.vaultAt || this.onMoon); }

  // ------------------------------------------------------------ lua, cometa, submarino e salas seladas
  get onMoon() { return !!this.world?.rig.body; }
  /** Leva a câmera até a superfície da lua. */
  visitMoon(spot: V3 = HOME, dist = 38) {
    this.follow = null; this.show = null; this.tailing = null; this.panel = null; if (this.mode) this.cancelMode(); this.colonists.clear(); if (this.thing?.k !== 'moon' || this.thing.id === 'all') this.clearSel();
    if (this.onMoon) this.world.rig.flySpot(spot, dist); else { this.world.rig.landOn(this.world.moon.body, spot, dist); audio.play('orbit'); } this.ui();
  }
  /** De pé no Mirante, olhando o planeta inteiro no céu preto. */
  watchPlanet() { const d = siteDir(MOON_SITE.view); if (!this.onMoon) this.visitMoon(d); this.clearSel(); this.world.rig.watch(d); this.ui(); }
  get gazing() { return this.onMoon && this.world.rig.gaze; }
  moonDir(id: string): V3 | null { return id === 'home' ? HOME : id.startsWith('slot:') ? slotDir(+id.slice(5)) : id.startsWith('site:') ? siteDir(MOON_SITE[id.slice(5)]) : id.startsWith('man:') ? this.sim.s.moon.men.find((m) => m.id === id.slice(4))?.d ?? null : null; }
  sendMoon(site: string, who?: string) { const w = sendTo(this.sim, site, who); if (w) this.note(w); else audio.play('order'); this.ui(); }
  /** Câmera presa à canoa. */
  rideCanoe() { this.panel = null; this.follow = null; this.clearSel(); this.colonists.clear(); const f = () => { const C = this.sim.s.canoe, p = this.world.waters.at; return C && p && C.ph !== 'dock' ? { d: { x: p.x / p.length(), y: p.y / p.length(), z: p.z / p.length() }, alt: p.length() - R + 0.6 } : null; }; if (f()) this.world.rig.track(f, 17); this.ui(); }
  visitComet() { this.follow = null; this.show = null; this.panel = null; const f = this.world.comet.where; if (!f()) return this.note('O cometa está longe demais para ver'); this.world.rig.track(f, 120); this.tailing = { f, name: cometName(this.sim) }; this.selectThing({ k: 'comet', id: 0 }); }
  /** Manda alguém até a porta de uma sala selada. */
  enter(id: string, who = this.workers(vault(this.sim, id)?.d)) {
    const v = vault(this.sim, id); if (!v) return; if (v.open >= 2) return this.note(`${taleOf(this.sim, id).name}: todas as portas já estão abertas`); const c = who[0]; if (!c) return this.note('Ninguém disponível no momento');
    this.sim.order(c, { kind: 'enter', poi: id }); this.ping(v.d, '#ffd97a'); audio.play('order'); this.ui();
  }
  /** Jogada em um enigma. */
  solve(a: VaultAct): 'open' | 'ok' | 'no' { const r = act(this.sim, a); if (r === 'no') audio.play('bad'); else if (r === 'ok') audio.play(a.k === 'echo' || a.k === 'guess' ? 'good' : 'stone'); this.ui(); return r; }
  leaveVault() { leaveVault(this.sim); this.ui(); }
  /** O que a câmera acompanha aqui embaixo: animal lendário, balão ou cabine. */
  private tailing: { f: unknown; name: string } | null = null;
  get tailName(): string | null { return this.tailing && this.world.rig.ride === this.tailing.f ? this.tailing.name : null; }
  private near(d: V3) { if (this.onMoon || this.ark) return 0; if (this.walk?.room) return 0.12; const t = this.world.rig.target; return clamp(1.25 - angle(d, { x: t.x, y: t.y, z: t.z }) * R / 60) * clamp(1.4 - this.world.rig.dist / 170); }

  /** Barulho das cachoeiras perto da câmera. */
  private roar(): number { let v = 0; for (const q of this.sim.s.springs) if (q.known) { const n = this.near(q.d); if (q.k === 'pool') v = Math.max(v, n * 0.22); } for (const f of this.sim.planet.falls) { const n = this.near(f.lip); if (n > v && fallFlow(this.sim, f) > 0.05) v = Math.max(v, n * Math.sqrt(fallFlow(this.sim, f)) * clamp(f.drop / 4, 0.6, 1.2)); } return v; }
  private callT = 6;
  /** De tempos em tempos, um animal lendário por perto chama, e o maçarico do balão sopra. */
  private calls(dt: number) { this.callT -= dt; if (this.callT > 0) return; this.callT = 9 + Math.random() * 12; const s = this.sim.s; for (const l of s.legends) { const n = this.near(l.pos); if (n > 0.2 && l.phase !== 'rest') { audio.at(`call:${l.id}`, n); break; } } for (const b of s.balloons) if (flying(b)) audio.at('burner', this.near(b.pos) * 0.8); }

  // ------------------------------------------------------------ laço principal
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const real = Math.min(0.25, Math.max(0, (now - this.last) / 1000)); // o relógio do quadro pode vir antes de `last` logo após carregar
    this.last = now; if (document.hidden) return;
    try { this.tick(real, now); } catch (e) { console.error(e); this.error = `Erro inesperado: ${e instanceof Error ? e.message : e}. O progresso foi salvo.`; this.paused = true; try { this.save('auto'); } catch { /* nada a fazer */ } cancelAnimationFrame(this.raf); this.ui(); }
  };
  tick(dt: number, now = performance.now()) {
    const { sim, world: w } = this, run = !this.paused && !this.intro && !sim.s.scene && !this.error, t0 = performance.now();
    if (run) sim.advance(dt * this.speed);
    const t1 = performance.now();
    if (this.intro) { // Descida da órbita até a cápsula.
      this.intro.t += dt; const k = clamp((this.intro.t - this.introHold) / 4.2), e = k * k * (3 - 2 * k); w.rig.rotate(dt * 0.05 * (1 - k)); w.rig.want = w.rig.dist = Math.exp(lerp(Math.log(520), Math.log(48), e)); if (k >= 1) this.finishIntro();
    } else if (this.ending && !this.ending.closed) { this.ending.t += dt; w.rig.want = w.rig.whole; w.rig.rotate(dt * 0.045); }
    else { if (this.lensAt) this.lensTick(dt); if (this.decorAt !== null) this.decorGuests(dt); if (this.ark) this.ark.tick(dt, this.input.axes()); else if (this.walk) this.walk.tick(dt, this.input.axes()); else this.input.update(dt); this.tut.tick(this, dt); if (this.follow) { const c = this.col(this.follow); w.rig.flyTo(c.pos); } }
    if (this.show && (w.rig.ride !== this.show.f || sim.s.time > this.show.until)) { if (w.rig.ride === this.show.f) this.land(); this.show = null; }
    if (viewLevel(w.rig.dist) === 'orbita' && w.rig.dist > 400 && !this.intro && !sim.s.stats.orbit) sim.s.stats.orbit = true;
    this.preview(); this.autoShot(); w.adapt(dt * 1000); // antes de desenhar: mudar a resolução apaga a tela
    w.frame(dt, run || this.intro || sim.s.scene ? dt * (run ? Math.min(2, this.speed) : 1) : 0);
    const t2 = performance.now(), i = w.renderer.info; this.perf.sim += (t1 - t0 - this.perf.sim) * 0.08; this.perf.render += (t2 - t1 - this.perf.render) * 0.08; this.perf.fps += (1 / Math.max(0.001, dt) - this.perf.fps) * 0.05; this.perf.calls = i.render.calls; this.perf.tris = i.render.triangles;
    this.floaters = this.floaters.filter((f) => now - f.born < 1500); for (const p of this.pings) p.t += dt; this.pings = this.pings.filter((p) => p.t < 0.9);
    const before = this.toasts.length; this.toasts = this.toasts.filter((t) => now - t.born < (t.kind === 'info' ? 4200 : 6500)); if (this.banner && now > this.banner.until) this.banner = null;
    if (this.dialogue.length && !this.intro && !(this.ending && !this.ending.closed)) { this.dlgT += dt; if (this.dlgT > Math.max(3.4, this.dialogue[0].text.length * 0.062 + 1.2)) this.nextLine(); }
    this.autoT += dt; if (this.autoT > 60) { this.autoT = 0; if (run) this.save('auto'); }
    audio.update(dt, { alive: restoration(sim), night: 1 - sim.daylight, wind: sim.wind, storm: sim.storm + sim.eventPower('acid') * 0.5, danger: sim.s.events.active.some((e) => e.warn <= 0), orbit: Math.max(w.rig.orbitK, w.rig.bodyK), feast: sim.s.feast.on ? this.near(sim.s.feast.on.at) : 0, band: sim.s.feast.on ? SHOWS.findIndex((x) => x.id === sim.s.feast.on!.show) : 0, water: sim.s.env.hydro / 100, machines: clamp(sim.s.buildings.reduce((a, b) => a + (b.run > 0 ? 1 : 0), 0) / 14) * clamp(1.3 - w.rig.dist / 130), birds: Math.max((sim.s.species.bird ?? 0) / 100, sim.s.wild.bird * 0.8), insects: Math.max((sim.s.species.insect ?? 0) / 100, sim.s.wild.insect * 0.8), frogs: sim.s.wild.frog, wave: sim.s.core.on && !sim.s.ended ? 1 : 0, fall: this.roar(), paused: this.paused }); if (run) this.calls(dt);
    this.uiT += dt; if (this.uiT > 0.18 || before !== this.toasts.length) { this.uiT = 0; this.ui(); }
    this.frameHook?.();
  }
  /** A interface registra aqui os rótulos que acompanham o mundo a cada quadro. */
  frameHook: (() => void) | null = null;
  get introHold() { return this.intro ? 1.2 + this.intro.lines.length * 4.4 : 0; }
  // ------------------------------------------------------------ falas
  private startLine() { this.dlgT = 0; const l = this.dialogue[0]; if (l) { audio.play(l.who === 'iris' ? 'iris' : 'voice'); audio.speak(l.who, l.text, settings.voice); } this.ui(); }
  nextLine() { this.dialogue.shift(); audio.hush(); if (this.dialogue.length) this.startLine(); else this.ui(); }
  skipDialogue() { this.dialogue = []; audio.hush(); this.ui(); }

  // ------------------------------------------------------------ seleção
  col(id: Who): Colonist { return this.sim.s.colonists.find((c) => c.id === id) ?? this.sim.s.colonists[0]; }
  clearSel() { this.building = null; this.multi = []; this.nodes = []; this.poi = null; this.thing = null; }
  selectColonist(id: Who, add = false) { if (!add) this.colonists.clear(); if (add && this.colonists.has(id)) this.colonists.delete(id); else this.colonists.add(id); this.clearSel(); audio.play('select'); this.ui(); }
  selectBuilding(id: number) { this.clearSel(); this.building = id; this.colonists.clear(); audio.play('select'); this.ui(); }
  selectThing(t: Thing) { this.clearSel(); this.colonists.clear(); this.thing = t; audio.play('select'); this.ui(); }
  selectPoi(id: string) { this.clearSel(); this.poi = id; audio.play('select'); this.ui(); }
  click(x: number, y: number, shift: boolean) {
    const w = this.world, m = this.mode; if (this.gazing && !m) { this.visitMoon(siteDir(MOON_SITE.view), 26); return; }
    if (m?.k === 'build') { this.hoverAt(x, y); this.preview(); this.placeGhost(shift); return; }
    if (m?.k === 'photo') return;
    if (m?.k === 'giant') { this.giantAt(w.pick(x, y), w.pickGround(x, y), shift, m.act); if (!shift) this.mode = null; this.ui(); return; }
    if (m?.k === 'shape') { this.hoverAt(x, y); this.stepShape(); return; }
    if (m?.k === 'fly') { this.hoverAt(x, y); this.takeOff(); return; }
    if (m?.k === 'path') { this.hoverAt(x, y); this.stepPath(); return; }
    const h = w.pick(x, y);
    if (m?.k === 'link') { if (h?.building === undefined) { this.cancelMode(); return; } if (m.from === null) { m.from = h.building; audio.play('select'); } else { const a = this.sim.b(m.from), b = this.sim.b(h.building); if (a && b) { const p = this.sim.planLink(m.kind, a, b); if (p.why) this.note(p.why); else { this.sim.link(m.kind, a, b); audio.play('place'); this.mode = null; this.building = a.id; } } } this.ui(); return; }
    if (m?.k === 'plant') { const d = w.pickGround(x, y); if (d) { this.workers()[0] && this.sim.order(this.workers()[0], { kind: 'plant', dir: d }, shift); this.ping(d, '#8dff9c'); if (!shift) this.mode = null; } this.ui(); return; }
    if (h?.colonist) return this.selectColonist(h.colonist, shift);
    if (h?.building !== undefined) return this.selectBuilding(h.building);
    if (h?.poi) return this.selectPoi(h.poi);
    if (h?.memory) { this.focusWho = h.memory; return this.toggle('tree'); }
    const th = thingOf(h); if (th) return this.selectThing(th);
    if (h?.node !== undefined) { const had = shift ? this.nodes : []; this.clearSel(); this.nodes = [...new Set([...had, h.node])]; audio.play('select'); this.ui(); return; }
    this.clearSel(); if (!shift) this.colonists.clear(); this.ui();
  }
  doubleClick(x: number, y: number) { const h = this.world.pick(x, y); if (h?.colonist) { this.focus(this.col(h.colonist).pos, 24); this.follow = h.colonist; } else if (h?.building !== undefined) this.focus(this.sim.b(h.building)!.dir, 32); else if (h?.poi) this.focus(this.sim.planet.pois.find((p) => p.def.id === h.poi)!.dir, 32); else { const t = thingOf(h), at = t && this.thingDir(t); if (inSky(t)) return this.visit(t); if (t?.k === 'comet') return this.visitComet(); if (t?.k === 'moon') return this.visitMoon(this.moonDir(t.id) ?? HOME, t.id === 'all' ? 38 : 20); if (at) t.k === 'legend' || t.k === 'balloon' || t.k === 'sub' || t.k === 'jeep' ? this.tail(t) : this.focus(at, t.k === 'robot' ? 24 : t.k === 'boat' || t.k === 'fall' || t.k === 'spring' || t.k === 'dig' ? 34 : 70); } }
  /** Onde está o que foi selecionado; null se já não existe. */
  thingDir(t: Thing): V3 | null { const s = this.sim.s; if (inSky(t)) return this.world.orbit.where(t)?.d ?? null; if (t.k === 'moon' || t.k === 'comet') return null; return (t.k === 'chest' ? chestOf(this.sim, t.id)?.d : t.k === 'dial' ? s.sundial.d : t.k === 'stone' ? stoneOf(this.sim, t.id)?.d : t.k === 'giant' ? (t.id === 'body' ? s.giant.pos.y === 1 && !s.giant.d ? null : s.giant.pos : s.giant.parts[t.id as PartId]?.d) : t.k === 'spring' ? s.springs.find((q) => q.id === t.id)?.d : t.k === 'dig' ? s.fossils.sites.find((q) => q.id === t.id)?.d : t.k === 'jeep' ? s.jeep?.pos : t.k === 'vault' ? vault(this.sim, t.id)?.d : t.k === 'deep' ? deepOf(this.sim, t.id)?.d : t.k === 'sub' ? s.sub?.pos : t.k === 'ship' ? s.trade.ships.find((x) => x.id === t.id)?.dir : t.k === 'robot' ? s.robots.find((r) => r.id === t.id)?.pos : t.k === 'boat' ? s.boats.find((b) => b.id === t.id)?.pos : t.k === 'isle' ? this.sim.isles[t.id]?.center : t.k === 'legend' ? legendAt(this.sim, t.id)?.pos : t.k === 'balloon' ? s.balloons.find((b) => b.id === t.id)?.pos : t.k === 'fall' ? this.sim.planet.falls[t.id]?.lip : t.k === 'cable' ? this.midLine(t.id) : s.volcanoes[t.id]?.d) ?? null; }
  private midLine(id: number): V3 | null { const l = this.sim.s.lines.find((x) => x.id === id), a = this.sim.b(l?.a), b = this.sim.b(l?.b); return a && b ? slerp(a.dir, b.dir, 0.5) : null; }
  /** Arrastar com o botão esquerdo: pessoas primeiro, depois construções, depois recursos. */
  boxSelect(x0: number, y0: number, x1: number, y1: number, add: boolean) {
    if (this.onMoon) return;
    const [a, b, c, d] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)], w = this.world, inside = (v: V3, l = 0.8) => { const p = w.project(v, l); return p.on && p.x >= a && p.x <= b && p.y >= c && p.y <= d; };
    const cs = this.sim.s.colonists.filter((q) => inside(q.pos)); const keep = add ? this.nodes : []; this.clearSel(); if (!add) this.colonists.clear();
    if (cs.length) for (const q of cs) this.colonists.add(q.id);
    else {
      const bs = this.sim.s.buildings.filter((q) => inside(q.dir)); if (bs.length === 1) this.building = bs[0].id; else if (bs.length) this.multi = bs.map((q) => q.id);
      else { const ns: number[] = []; this.sim.s.nodes.forEach((n, i) => { if (n.amount > 0 && this.sim.explored[n.cell] && inside(n.dir, 0.4)) ns.push(i); }); this.nodes = [...new Set([...keep, ...ns])].slice(0, 80); }
    }
    audio.play('select'); this.ui();
  }

  // ------------------------------------------------------------ ordens
  /** Quem recebe a ordem: os selecionados ou, sem seleção, quem estiver disponível. */
  workers(near?: V3): Colonist[] {
    const all = this.sim.adults.filter((c) => c.down <= 0); const sel = this.sim.s.colonists.filter((c) => c.down <= 0 && this.colonists.has(c.id) && this.sim.canDo(c, 'move')); if (sel.length) return sel;
    return all.sort((a, b) => (a.task?.order ? 1 : 0) - (b.task?.order ? 1 : 0) || (near ? angle(a.pos, near) - angle(b.pos, near) : 0)).slice(0, 1);
  }
  command(x: number, y: number, append: boolean) {
    if (this.mode) { if (this.mode.k !== 'photo') this.cancelMode(); return; }
    const w = this.world, h = w.pick(x, y), g = w.pickGround(x, y), S = this.sim, near = g ?? undefined, who = this.workers(near);
    if (this.thing?.k === 'giant' && S.s.giant.ph === 'awake') return this.giantAt(h, g, append);
    if (this.onMoon) { if (h?.moon?.startsWith('site:')) { const t = this.thing; this.sendMoon(h.moon.slice(5), t?.k === 'moon' && t.id.startsWith('man:') ? t.id.slice(4) : undefined); } return; }
    if (h?.moon || h?.comet) return;
    if (!who.length) return this.note('Ninguém disponível no momento');
    if (this.colonists.size && !who.some((c) => this.colonists.has(c.id))) return this.note('Bebês e crianças não recebem ordens: brincam e catam coisas por conta própria');
    if (h?.legend) { this.approach(h.legend); return; }
    if (h?.dig !== undefined) return this.dig(h.dig, who);
    if (h?.stone) return this.copyStone(h.stone, who); if (h?.chest) return this.digChest(h.chest, who); if (h?.dial) return this.selectThing({ k: 'dial', id: 0 });
    if (h?.node !== undefined) { const n = S.s.nodes[h.node]; who.forEach((c, i) => S.order(c, { kind: 'gather', node: i ? this.sibling(h.node!, i) : h.node! }, append)); this.ping(n.dir, '#ffb648'); }
    else if (h?.vault) return this.enter(h.vault, who);
    else if (h?.poi) this.explore(h.poi, who, append);
    else if (h?.building !== undefined) this.orderBuilding(S.b(h.building)!, who, append);
    else if (g) { who.forEach((c, i) => S.order(c, { kind: 'move', dir: i ? this.beside(g, i) : g }, append)); this.ping(g, '#6ff0d8'); }
    audio.play('order'); this.ui();
  }
  explore(id: string, who = this.workers(), append = false) { const p = this.sim.planet.pois.find((q) => q.def.id === id)!; if (this.sim.s.pois[id] === 'done') return this.note('Este local já foi explorado'); who.forEach((c) => this.sim.order(c, { kind: 'explore', poi: id }, append)); this.ping(p.dir, '#ffb648'); this.ui(); }
  /** Escolhe a ação que faz sentido para o estado da construção. */
  orderBuilding(b: Building, who: Colonist[], append = false) {
    const S = this.sim, d = BUILDINGS[b.type], study = b.type === 'medlab' && studyTarget(S), rc = b.recipe ? (d.recipes ?? []).find((r) => r.id === b.recipe) : null; this.ping(b.dir, '#6ff0d8');
    for (const c of who) {
      if (b.state === 'site' || b.up) S.order(c, { kind: 'build', b: b.id }, append);
      else if (b.hp < 95) S.order(c, { kind: 'repair', b: b.id }, append);
      else if (d.research && S.s.research?.paid) S.order(c, { kind: 'research', b: b.id }, append);
      else if (c.sick && d.rest) S.order(c, { kind: 'care', b: b.id }, append);
      else if (study) S.order(c, { kind: 'study', b: b.id }, append);
      else if (rc?.manual) S.order(c, { kind: 'operate', b: b.id }, append);
      else if (d.rest) S.order(c, { kind: 'care', b: b.id }, append);
      else if (Object.values(b.out).some((n) => (n ?? 0) >= 1)) S.order(c, { kind: 'collect', b: b.id }, append);
      else S.order(c, { kind: 'move', dir: b.dir }, append);
    }
  }
  gather(ids: number[], who = this.workers(), append = false) { who.forEach((c, i) => ids.filter((_, k) => k % who.length === i).forEach((n, k) => this.sim.order(c, { kind: 'gather', node: n }, append || k > 0))); audio.play('order'); this.ui(); }
  mark(ids: number[], on: boolean) { for (const i of ids) this.sim.s.nodes[i].marked = on; audio.play('select'); this.ui(); }
  /** A k-ésima jazida igual mais próxima, para um grupo se espalhar. */
  private sibling(i: number, k: number): number { const N = this.sim.s.nodes, n = N[i], l: [number, number][] = []; N.forEach((m, j) => { if (j !== i && m.type === n.type && m.amount > 0) { const d = angle(m.dir, n.dir); if (d < 0.12) l.push([d, j]); } }); l.sort((a, b) => a[0] - b[0]); return l.length ? l[(k - 1) % l.length][1] : i; }
  /** Lugares em volta do ponto, em espiral, para um grupo não se empilhar. */
  private beside(g: V3, i: number): V3 { return offsetBearing(g, i * 2.4, (1.35 * Math.sqrt(i)) / R); }
  ping(dir: V3, c: string) { this.pings.push({ dir, t: 0, c }); }
  note(text: string) { this.sim.toast('warn', text); this.ui(); }

  // ------------------------------------------------------------ modos de construção
  startBuild(type: BId) { this.world.rig.leaveBody(); this.spots = []; this.mode = { k: 'build', type, rot: this.lastRot, dir: null, why: null }; this.panel = null; this.clearSel(); this.world.buildings.setGhost(type); if (this.world.rig.dist > 130) this.world.rig.want = 70; audio.play('select'); this.ui(); }
  private lastRot = 0.6;
  /** Põe a obra onde está a prévia. Enfeites continuam na mão: ninguém planta uma flor só. */
  placeGhost(keep = false) {
    const m = this.mode; if (m?.k !== 'build') return;
    if (m.dir && !m.why) { const b = this.sim.place(m.type, m.dir, m.rot); if (b) { audio.play('place'); if ((keep || isDecor(m.type)) && !BUILDINGS[m.type].unique) m.dir = null; else this.cancelMode(); } } else if (m.why) this.note(m.why);
    this.ui();
  }
  /** Leva a câmera a um bom lugar para a peça escolhida; tocar de novo mostra o seguinte. */
  findPlace() {
    const m = this.mode, f = m?.k === 'build' ? FINDERS[m.type] : null; if (m?.k !== 'build' || !f) return; let d = findSpot(this.sim, m.type, this.spots); if (!d && this.spots.length) { this.spots = []; d = findSpot(this.sim, m.type, []); }
    if (!d) return this.note(f.none); this.spots.push(d); m.dir = d; m.why = this.sim.whyNot(m.type, d); this.focus(d, 56); this.ui();
  }
  get found() { return this.spots.length; }
  // ------------------------------------------------------------ caminhos
  startPath() { this.world.rig.leaveBody(); this.mode = { k: 'path', from: null, dir: null, why: null, lift: false, n: 0 }; this.panel = null; this.clearSel(); if (this.world.rig.dist > 90) this.world.rig.want = 50; audio.play('select'); this.ui(); }
  private stepPath() {
    const m = this.mode, S = this.sim; if (m?.k !== 'path' || !m.dir) return;
    if (m.lift) { const i = pathAt(S, m.dir); if (i < 0) this.note('Toque em uma laje para retirar'); else { liftPath(S, i); audio.play('select'); } }
    else if (m.why) this.note(m.why);
    else if (S.s.stock.stone < 1) this.note('Falta pedra para calçar');
    else { layPath(S, m.dir, m.from); m.from = m.dir; audio.play('place'); }
    this.ui();
  }

  // ------------------------------------------------------------ obras de terra e fósseis
  startShape(t: ShapeKind = 'canal') { this.world.rig.leaveBody(); this.panel = null; this.clearSel(); if (this.world.rig.ride) this.world.rig.release(); this.mode = { k: 'shape', t, dir: null, from: null, plan: null }; if (this.world.rig.dist > 130) this.world.rig.want = 70; audio.play('select'); this.ui(); }
  /** Refaz o projeto para onde a pessoa aponta. */
  private replan() { const m = this.mode; if (m?.k === 'shape') m.plan = m.dir ? planShape(this.sim, m.t, m.dir, m.from ?? undefined) : null; }
  /** Clique no terreno: o canal precisa de começo e fim; as outras obras, de um lugar só. */
  private stepShape() { const m = this.mode; if (m?.k !== 'shape' || !m.dir) return; if (m.plan?.why) return this.note(m.plan.why); if (m.t === 'canal' && !m.from) { m.from = m.dir; m.plan = null; audio.play('select'); return this.ui(); } this.digHere(); }
  digHere() {
    const m = this.mode; if (m?.k !== 'shape' || !m.plan) return; if (m.plan.why) return this.note(m.plan.why); const o = startShape(this.sim, m.plan); if (!o) return;
    this.sim.toast('info', `${SHAPES[o.k].name}: a equipe vai começar a obra`, o.d, SHAPES[o.k].icon); audio.play('place'); m.from = null; m.dir = null; m.plan = null; this.ui();
  }
  /** Manda alguém copiar uma pedra escrita. */
  digChest(id: string, who?: Colonist[]) { const S = this.sim, q = chestOf(S, id); if (!q || q.open) return; const c = (who ?? this.workers(q.d)).find((x) => S.canDo(x, 'chest')); if (!c) return this.note('Ninguém disponível no momento'); S.order(c, { kind: 'chest', poi: id }); q.known = true; this.ping(q.d, '#ffcf7a'); this.note(`${c.name} vai desenterrar o baú`); audio.play('order'); this.ui(); }
  mendBook(b: number) { const S = this.sim, q = S.b(b); if (!q || !S.s.library.torn.length) return this.note('Nenhum livro para restaurar'); const c = this.workers(q.dir).find((x) => S.canDo(x, 'book')); if (!c) return this.note('Ninguém disponível no momento'); S.order(c, { kind: 'book', b }); this.ping(q.dir, '#ffcf7a'); audio.play('order'); this.ui(); }
  /** Combina a hora: alguém vai, espera a sombra e gira a coroa. −1 é sombra nenhuma. */
  dialAim(i: number) { const S = this.sim, D = S.s.sundial, w = whyNoTurn(S); if (!D.d || w) return this.note(w ?? ''); const c = S.s.colonists.find((x) => x.task?.kind === 'dial') ?? dialMan(S) ?? this.workers(D.d).find((x) => S.canDo(x, 'dial')); if (!c) return this.note('Ninguém disponível no momento'); S.order(c, { kind: 'dial', node: i }); this.ping(D.d, '#ffcf7a'); this.note(`${c.name} vai esperar a hora`); audio.play('order'); this.ui(); }
  /** Câmera de frente para o disco. */
  faceDial() { const D = this.sim.s.sundial; if (!D.d) return; const n = dialBasis(this.sim, D.d).z; this.follow = null; this.world.rig.leaveBody(); this.world.rig.lookAt(D.d, this.world.rig.heading.clone().set(-n.x, -n.y, -n.z)); this.world.rig.want = 20; audio.play('tick'); }
  dialNow() { const S = this.sim, c = dialMan(S), w = whyNoTurn(S); if (w || !c) return this.note(w ?? 'Ninguém está no relógio'); S.order(c, { kind: 'dial' }); audio.play('order'); this.ui(); }
  copyStone(id: string, who?: Colonist[]) { const S = this.sim, q = stoneOf(S, id); if (!q) return; if (S.s.lang.copied.includes(id)) return this.toggle('lang'); const c = (who ?? this.workers(q.d))[0]; if (!c) return this.note('Ninguém disponível no momento'); S.order(c, { kind: 'copy', poi: id }); this.ping(q.d, '#ffd98f'); this.note(`${c.name} vai copiar a inscrição`); audio.play('order'); this.ui(); }
  /** Pedido ao gigante: o que está sob o dedo decide o trabalho. */
  giantAt(h: ReturnType<World['pick']>, g: V3 | null, append = false, act?: 'build' | 'clear' | 'sow' | 'move') {
    const S = this.sim, b = S.b(h?.building); let t: GiantTask | null = null, at = g; if (act === 'sow') t = g ? { k: 'sow', d: g } : null; else if (act === 'move') t = g ? { k: 'move', d: g } : null;
    else if (act === 'clear' && h?.node === undefined) return this.note('Toque em uma jazida, árvore ou sucata'); else if (act === 'build' && !b) return this.note('Toque em uma obra');
    else if (b) { t = b.fire || b.wet ? { k: 'help', b: b.id } : { k: 'build', b: b.id }; at = b.dir; } else if (h?.node !== undefined) { t = { k: 'clear', node: h.node }; at = S.s.nodes[h.node].dir; } else if (g) { const o = S.s.shapes.find((x) => !x.done && angle(shapeSpot(S, x), g) * R < x.r + 3); t = o ? { k: 'shape', id: o.id } : { k: 'move', d: g }; }
    if (!t || !at) return; if (askGiant(S, t, append)) { this.ping(at, '#9ff4e6'); audio.play('order'); } this.ui();
  }
  /** Assume o controle do gigante. */
  pilotGiant() { this.startWalk('giant'); }
  /** Passeio a pé em curso: alguém da vila ou o gigante. */
  walk: Walk | null = null;
  startWalk(id: string) { this.leaveArk(); const y = Walk.why(this, id); if (y) return this.note(y); if (this.sim.s.scene || this.sim.s.vaultAt) return; this.world.rig.leaveBody(); if (this.world.rig.ride) this.world.rig.release(); this.follow = null; this.show = null; this.drawer = null; this.panel = null; if (this.mode) this.cancelMode(); this.clearSel(); this.colonists.clear(); if (this.walk) this.walk.swap(id); else this.walk = new Walk(this, id); this.ui(); }
  stopWalk() { const w = this.walk; if (!w) return; this.walk = null; w.end(); this.ui(); }
  /** Dentro da nave-mãe, a pé. */
  ark: ArkWalk | null = null;
  enterArk() { if (this.sim.s.ark.ph !== 'in' || this.ark) return; this.stopWalk(); if (this.world.rig.ride) this.land(); this.world.rig.leaveBody(); this.follow = null; this.show = null; this.drawer = null; this.panel = null; this.clearSel(); if (this.mode) this.cancelMode(); this.paused = false; this.speed = 1; this.ark = new ArkWalk(this); audio.play('latch'); this.ui(); }
  leaveArk() { const w = this.ark; if (!w) return; this.ark = null; w.end(); this.ui(); }
  arkBack() { const n = this.sim.s.ark.crew.length; this.confirm = { text: `Chamar a equipe de volta? ${n > 1 ? 'Eles descem' : 'A cápsula desce'} com tudo o que foi guardado, e a nave continua como está.`, yes: 'Chamar', act: () => { arkHome(this.sim); this.panel = null; } }; this.ui(); }
  chooseArk(id: ArkEnd) { const E = ARK_END[id]; this.confirm = { text: `${E.name}? ${E.gain}. A escolha não tem volta.`, yes: E.name, act: () => { if (!decideArk(this.sim, id)) return; audio.play('built'); if (id === 'farol') { if (this.ark) { this.ark.helm = false; this.ark.refresh(); } return; } arkHome(this.sim); this.leaveArk(); this.visit({ k: 'ark', id: 0 }); } }; this.ui(); }
  startGiant(act: 'build' | 'clear' | 'sow' | 'move') { this.panel = null; this.mode = { k: 'giant', act }; this.ui(); }
  selectGiant(near = 46) { const G = this.sim.s.giant; if (!G.d) return; this.panel = null; this.selectThing({ k: 'giant', id: 'body' }); this.focus(G.pos, near); }
  /** Manda escavar um sítio de fósseis. */
  dig(id: number, who?: Colonist[]) { const q = this.sim.s.fossils.sites.find((x) => x.id === id); if (!q) return; if (q.left <= 0) return this.note('Tudo já foi desenterrado aqui'); const c = (who ?? this.workers(q.d))[0]; if (!c) return this.note('Ninguém disponível no momento'); this.sim.order(c, { kind: 'excavate', node: id }); this.ping(q.d, '#e9dcc0'); audio.play('order'); this.selectThing({ k: 'dig', id }); this.focus(q.d, 40); }

  // ------------------------------------------------------------ balão, animais lendários, teleférico e coleta
  /** Escolher no planeta o destino do balão. */
  startFlight(b: number, goal: 'look' | 'land') { this.world.rig.leaveBody(); this.panel = null; this.clearSel(); this.colonists.clear(); this.mode = { k: 'fly', b, goal, dir: null, why: null }; if (this.world.rig.ride) this.world.rig.release(); if (this.world.rig.want < 70) this.world.rig.want = 90; audio.play('select'); this.ui(); }
  /** Quem embarca: os selecionados primeiro, depois quem está mais perto. */
  private flyers(hub: V3): string[] { return this.sim.adults.filter((c) => c.down <= 0 && !c.sick && c.aboard === undefined).sort((a, b) => angle(a.pos, hub) - angle(b.pos, hub)).slice(0, this.crewN).map((c) => c.id); }
  takeOff() {
    const m = this.mode; if (m?.k !== 'fly' || !m.dir) return; if (m.why) return this.note(m.why);
    const b = this.sim.s.balloons.find((x) => x.id === m.b), w = b ? flight(this.sim, b, m.goal, m.dir, this.flyers(b.pos)) : 'O balão não está mais aqui'; if (w) return this.note(w);
    this.ping(m.dir, '#ffb648'); audio.play('order'); this.cancelMode(); this.selectThing({ k: 'balloon', id: m.b });
  }
  /** Vira a câmera para o fenômeno: baixa, com o céu na imagem. */
  watchWonder() { const o = this.sim.s.wonder.on, r = this.world.rig; if (!o) return; const tall = r.cam.aspect < 1, b = this.sim.planet.base; if (r.ride) r.release(); this.panel = null; this.clearSel(); this.focus(b, o.id === 'bow' ? (tall ? 140 : 108) : o.id === 'mist' ? 40 : 52); r.low = true; r.skyward = o.id === 'shower' ? 0.24 : o.id === 'bow' ? 0.11 : 0.05; if (o.id === 'bow') { const h = this.world.sunDir.clone().negate(), a = r.target.clone(); h.addScaledVector(a, -h.dot(a)).normalize(); r.rotate(Math.atan2(a.clone().cross(r.heading).dot(h), r.heading.dot(h))); } audio.play('select'); this.ui(); }
  /** Balão rumo à tempestade. */
  goStorm(id: number) { const q = this.sim.s.balloons.find((x) => x.id === id), w = q ? chase(this.sim, q) : 'O balão não está mais aqui'; if (w) this.note(w); else { audio.play('order'); this.panel = null; this.tail({ k: 'balloon', id }); } this.ui(); }
  /** Ruína vista agora com os Óculos do passado, e há quanto tempo o mesmo ano está parado. */ lensAt: string | null = null; lensHold = 0; private lensK = -1;
  /** Põe os óculos se já houver alguém no lugar; se não, manda a pessoa mais próxima. */
  wearLens(id: string, who?: Colonist[]) { const S = this.sim, w = whyNoLens(S, id), p = ruinOf(S, id); if (w || !p) return this.note(w ?? 'Lugar desconhecido'); if (wearer(S, id)) return this.openLens(id); const c = (who ?? this.workers(p.dir)).find((x) => stage(x) !== 'baby'); if (!c) return this.note('Ninguém disponível no momento'); S.order(c, { kind: 'lens', poi: id }); this.ping(p.dir, '#ffcf7a'); audio.play('order'); S.toast('info', `${c.name} leva os óculos até ${p.def.name}`, p.dir, 'glasses'); this.ui(); }
  openLens(id: string) { const p = ruinOf(this.sim, id); if (!p || whyNoLens(this.sim, id)) return; this.lensAt = id; this.lensHold = 0; this.lensK = -1; this.panel = null; this.drawer = null; this.mode = null; if (this.speed > 1) this.speed = 1; this.world.lens.open(id); if (!this.walk) { this.clearSel(); this.follow = null; this.world.rig.leaveBody(); this.world.rig.lookAt(p.dir, this.world.lens.front); this.world.rig.want = Math.min(this.world.rig.max, this.world.rig.cam.aspect < 1 ? 11 + (p.def.radius ?? 5) * 2.2 : 18 + (p.def.radius ?? 5) * 2.4); } audio.play('signal'); this.ui(); }
  closeLens() { this.lensAt = null; this.world.lens.shut(); this.world.rig.cam.clearViewOffset(); audio.play('tick'); this.ui(); }
  raiseRuin(id: string) { const S = this.sim, w = whyNoRaise(S, id), p = ruinOf(S, id); if (w || !p) return this.note(w ?? ''); const l = this.workers(p.dir).filter((c) => S.canDo(c, 'build')).slice(0, 3); if (!raise(S, id, l)) return this.note('Ninguém disponível no momento'); this.ping(p.dir, '#ffcf7a'); audio.play('order'); this.ui(); }
  private lensTick(dt: number) {
    const id = this.lensAt; if (!id) return; if (this.sim.s.scene || !ruinOf(this.sim, id)) return this.closeLens(); const cm = this.world.rig.cam; cm.setViewOffset(1000, 1000, 0, cm.aspect < 1 ? 60 : 130, 1000, 1000); const k = this.world.lens.k, n = echoNear(id, k), new1 = !!n && n.sharp > 0.86 && !foundIn(this.sim, id).includes(n.i); if (Math.abs(k - this.lensK) > 0.012) { this.lensHold = 0; this.lensK = k; } else if (new1) { this.lensHold += dt; if (this.lensHold >= LENS.hold && keep(this.sim, id, n!.i)) { this.lensHold = 0; audio.play('mission'); this.ui(); } } else this.lensHold = 0;
  }
  /** Painel das telas da Central. */ centralOpen = false;
  private camViews = () => this.sim.s.central.cams.map((k) => camView(this.sim, k));
  openCentral() { if (!central(this.sim)) return this.note('A Central de comando ainda não está pronta'); if (!centralOn(this.sim)) this.note('A Central está sem energia'); this.centralOpen = true; this.panel = null; this.drawer = null; this.mode = null; this.clearSel(); this.world.openCentral(this.camViews, true); audio.play('signal'); this.ui(); }
  /** Fecha o painel. Quem estiver dentro da sala continua vendo os monitores na parede. */
  closeCentral() { this.centralOpen = false; if (this.walk?.room?.kind === 'central') this.world.openCentral(this.camViews, false); else this.world.closeCentral(); audio.play('tick'); this.ui(); }
  /** Os monitores da sala acendem quando alguém entra a pé. */
  roomScreens(on: boolean) { if (on) this.world.openCentral(this.camViews, false); else if (!this.centralOpen) this.world.closeCentral(); }
  liveShot(label: string) { const img = this.world.livePhoto(); if (!img) return; addPhoto(this.sim, { t: Math.round(this.sim.s.time), label: `Central: ${label}`, img }); audio.play('photo'); this.sim.toast('good', 'Foto guardada no álbum', undefined, 'camera'); this.ui(); }
  /** Casa aberta para decorar, com a sala ao vivo atrás das opções. */ decorAt: number | null = null; decorSay: { l: React[]; t: number } | null = null;
  openDecor(id: number) { const b = this.sim.b(id); if (!b || !isHome(b) || b.state !== 'active') return; if (this.walk && this.walk.room?.b !== id) this.stopWalk(); this.decorAt = id; this.decorSay = null; this.decorTurn = 0; this.panel = null; this.mode = null; this.clearSel(); if (!this.walk) this.world.enterRoom('casa', roomCtx(this.sim, b)); audio.play('latch'); this.ui(); }
  /** Mostra a casa com uma escolha ainda não feita, ou como ela está. */
  showDecor(d?: HomeDecor) { const b = this.sim.b(this.decorAt ?? undefined), r = this.world.room; if (!b) return; const eye = r && { yaw: r.yaw, tilt: r.tilt, zoom: r.zoom, lift: r.lift, aside: r.aside }, l = this.world.guests; this.world.enterRoom('casa', { ...roomCtx(this.sim, b), ...(d ? { decor: d } : {}) }); if (eye) Object.assign(this.world.room!, eye); this.world.guests = l; }
  react(l: React[]) { this.decorSay = { l, t: this.world.time }; if (l.length) audio.play(l.some((q) => q.v > 0) ? 'good' : l.some((q) => q.v < 0) ? 'tick' : 'select'); }
  closeDecor() { const b = this.sim.b(this.decorAt ?? undefined); this.decorAt = null; this.decorSay = null; if (this.walk?.room && b) { this.world.enterRoom('casa', roomCtx(this.sim, b)); } else this.world.leaveRoom(); audio.play('latch'); this.ui(); }
  /** Canto da casa que a câmera procura. */ private decorSlot: Slot = 'wall'; private decorTurn = 0; aimDecor(s: Slot) { this.decorSlot = s; this.decorTurn = 1.4; }
  /** Os moradores vêm dar opinião. */
  private decorGuests(dt: number) {
    const b = this.sim.b(this.decorAt ?? undefined); if (!b || b.state !== 'active') return this.closeDecor(); if (this.walk?.room) return; const q = this.decorSay, fresh = q && this.world.time - q.t < 4; const at = [[-1.5, 1.5], [1.95, 1.35], [-0.55, 1.75], [1.05, 1.85], [-2.35, 0.5]];
    this.world.guests = dwellers(this.sim, b).filter((c) => stage(c) !== 'baby').slice(0, 5).map((c, i) => { const v = fresh ? q!.l.find((x) => x.c.id === c.id)?.v ?? 0 : 0; return { c, x: at[i][0], y: 0, z: at[i][1], fx: i % 2 ? -0.35 : 0.35, fz: 1, anim: v > 0 ? (isKid(c) ? 'jump' : 'clap') : v < 0 ? 'talk' : 'idle', pace: 0 }; }); const s = this.decorSlot, side = s === 'a' || s === 'art2' ? 1 : s === 'b' || s === 'art1' ? -1 : 0, r = this.world.room!; const far = s === 'b' ? 1.55 : 1; this.world.inAt = { x: side * (r.aside ? 4 : 2.1) * far, z: side ? 1 : 0.4 }; if (this.decorTurn > 0) { this.decorTurn -= dt; r.yaw += (-side * (s === 'b' ? 0.32 : 0.5) - r.yaw) * (1 - Math.exp(-dt * 5)); }
  }
  /** A bordo de uma sonda distante. */ farTo: FarId | null = null;
  visitFar(to: FarId) { const p = probeTo(this.sim, to); if (!p || p.ph !== 'there') return; this.stopWalk(); this.farTo = to; this.panel = null; this.mode = null; this.world.enterFar(to, p.stage); audio.play('signal'); this.ui(); }
  farStage() { const p = this.farTo && probeTo(this.sim, this.farTo); if (p && p.ph === 'there') this.world.enterFar(p.to, p.stage); }
  leaveFar() { this.farTo = null; this.world.leaveFar(); this.ui(); }
  farShot(label: string) { addPhoto(this.sim, { t: Math.round(this.sim.s.time), label, img: this.world.farPhoto(400) }); audio.play('photo'); this.sim.toast('good', 'Foto guardada no álbum', undefined, 'camera'); this.ui(); }
  sail(b: number, goal: 'tour' | 'home') { const q = this.sim.s.balloons.find((x) => x.id === b); if (!q) return; const w = flight(this.sim, q, goal, null, this.flyers(q.pos)); if (w) this.note(w); else audio.play('order'); this.ui(); }
  /** Câmera que acompanha um animal lendário, o balão ou uma cabine do teleférico. */
  tail(t: Thing, cab: 0 | 1 = 0) {
    const s = this.sim.s; this.follow = null; this.show = null; this.panel = null;
    if (t.k === 'legend') { const sky = LEGEND[t.id].realm === 'sky'; this.world.rig.track(() => { const l = legendAt(this.sim, t.id); return l ? { d: l.pos, alt: l.alt } : null; }, sky ? 40 : 30); }
    else if (t.k === 'balloon') this.world.rig.track(() => { const b = s.balloons.find((x) => x.id === t.id); return b ? { d: b.pos, alt: b.alt + 4 } : null; }, 38);
    else if (t.k === 'sub') this.world.rig.track(this.world.deep.where, 26);
    else if (t.k === 'jeep') this.world.rig.track(() => (s.jeep ? { d: s.jeep.pos, alt: 0.6 } : null), 30);
    else if (t.k === 'cable') this.world.rig.track(() => { const l = s.lines.find((x) => x.id === t.id), a = this.sim.b(l?.a), b = this.sim.b(l?.b); if (!l || !a || !b) return null; const q = cabAt(l, cab), d = slerp(a.dir, b.dir, q); return { d, alt: Math.max(0, cableH(shapeOf(this.sim, l), q) - Math.max(0, this.sim.planet.heightAt(d)) - 1.5) }; }, 24);
    this.tailing = this.world.rig.ride ? { f: this.world.rig.ride, name: t.k === 'legend' ? `Junto de ${LEGEND[t.id].name}` : t.k === 'sub' ? s.sub?.name ?? '' : t.k === 'jeep' ? `Com o jipe ${s.jeep?.name ?? ''}` : t.k === 'balloon' ? `No balão ${s.balloons.find((x) => x.id === t.id)?.name ?? ''}` : `Na cabine ${cab + 1}` } : null; this.ui();
  }
  approach(id: LegendId) { const w = greet(this.sim, id, [...this.colonists].find((c) => this.sim.canDo(this.col(c), 'move'))); if (w) this.note(w); else { const l = legendAt(this.sim, id)!; this.ping(l.pos, LEGEND[id].color); audio.play('order'); } this.selectThing({ k: 'legend', id }); }
  toggleAuto() { setAuto(this.sim, !this.sim.s.auto.on); this.ui(); }

  // ------------------------------------------------------------ fotos
  /** Painel que volta a abrir ao sair do modo foto. */ photoFrom: Panel = 'past';
  startPhoto() { this.photoFrom = this.panel === 'guide' || this.panel === 'fossil' ? 'guide' : 'past'; this.panel = null; this.seen = []; this.seenT = 0; this.clearSel(); this.colonists.clear(); this.mode = { k: 'photo' }; audio.play('tick'); this.ui(); }
  /** Fotografa o que está na tela, guarda no álbum da partida e devolve a imagem grande para salvar no aparelho. */
  snap(): string { const w = this.world, l = framed(this.sim, w), big = w.photo(null, Math.min(1920, w.canvas.width), 0.9), small = w.photo(null, 400, 0.72); addPhoto(this.sim, { t: Math.round(this.sim.s.time), label: `Foto do dia ${this.sim.day}`, img: small }); audio.play('photo'); if (l.length) register(this.sim, w, l); this.ui(); return big; }
  async keepPicture(img: string, name: string) { const r = await savePicture(img, name); this.sim.toast(r.ok ? 'good' : 'warn', r.text, undefined, 'camera'); this.ui(); }
  /** Retrato automático da vila, sempre do mesmo ângulo, para comparar depois. */
  private autoShot() {
    const S = this.sim; if (!this.shot || this.intro || this.ending || S.s.scene || this.mode || this.onMoon || document.hidden) return;
    if (S.daylight < 0.75 || S.storm > 0.1 || S.ash > 0.1 || S.s.events.active.some((e) => e.warn <= 0)) return;
    const label = this.shot; this.shot = null; addPhoto(S, { t: Math.round(S.s.time), label, auto: true, img: this.world.photo(S.planet.base, 384, 0.72) });
  }
  rotateGhost(a: number) { if (this.mode?.k === 'build') { this.mode.rot += a; this.lastRot = this.mode.rot; } }
  startLink(kind: 'belt' | 'pipe', from: number | null) { this.mode = { k: 'link', kind, from, over: null, why: null, cost: {}, len: 0 }; this.panel = null; this.ui(); }
  cancelMode() { this.mode = null; this.seen = []; this.world.shapes.preview(null, true); this.world.buildings.setGhost(null); this.world.buildings.select(null); this.world.buildings.range(null); this.wasOver = false; this.ui(); }
  hoverAt(x: number, y: number) {
    this.cursor = { x, y }; const m = this.mode;
    if (m?.k === 'fly') { m.dir = this.world.pickGround(x, y); const b = this.sim.s.balloons.find((q) => q.id === m.b); m.why = !m.dir || !b ? null : !inRange(this.sim, b, m.dir) ? 'Longe demais para ir e voltar com esta lenha' : m.goal === 'land' && this.sim.explored[this.sim.planet.grid.cellAt(m.dir)] ? whyNoLanding(this.sim, m.dir) : null; }
    else if (m?.k === 'build') { m.dir = this.world.pickGround(x, y); m.why = m.dir ? this.sim.whyNot(m.type, m.dir) : null; }
    else if (m?.k === 'shape') { m.dir = this.world.pickGround(x, y); this.replan(); }
    else if (m?.k === 'path') { m.dir = this.world.pickGround(x, y); m.why = !m.dir || m.lift ? null : whyNoPath(this.sim, m.dir); m.n = m.from && m.dir && !m.lift ? Math.max(1, Math.round((angle(m.from, m.dir) * R) / 1.75)) : 1; }
    else { this.hover = this.world.pick(x, y); if (m?.k === 'link') { m.over = this.hover?.building ?? null; const a = this.sim.b(m.from ?? undefined), b = this.sim.b(m.over ?? undefined); if (a && b && a !== b) { const p = this.sim.planLink(m.kind, a, b); m.why = p.why; m.cost = p.cost; m.len = p.len; } else { m.why = null; m.len = 0; m.cost = {}; } } }
  }
  private preview() {
    const v = this.world.buildings, m = this.mode;
    this.world.wind.on = (m?.k === 'build' && isTurbine(m.type)) || (this.showWind && !m && !this.intro);
    { const q = this.sim.b(this.building ?? undefined), A = this.world.shieldAim; A.b = q?.type === 'shieldTower' ? q : null; A.at = m?.k === 'build' && m.type === 'shieldTower' ? m.dir : null; }
    if (m?.k === 'build') { v.moveGhost(m.dir, m.rot, !m.why, m.dir ? this.sim.liftAt(m.type, m.dir) : 0); this.wasOver = true; return; }
    if (this.wasOver) { v.setGhost(null); this.wasOver = false; }
    this.world.paths.ghost(m?.k === 'path' && !m.lift ? m.from : null, m?.k === 'path' && !m.lift && !m.why ? m.dir : null);
    if (m?.k === 'path') { v.select(m.dir, 1, m.lift ? '#ffb648' : m.why ? '#ff5a4a' : '#6ff0a8'); v.range(null); return; }
    if (m?.k === 'fly') { v.select(m.dir, m.goal === 'land' ? 3 : 1.6, m.why ? '#ff5a4a' : '#ffd166'); v.range(m.dir, m.dir ? (m.goal === 'land' ? 26 : 34) : 0, m.why ? '#ff7a5a' : '#ffd166'); return; }
    if (m?.k === 'photo') { v.select(null); v.range(null); const t = performance.now(); if (t - this.seenT > 260) { this.seenT = t; this.seen = framed(this.sim, this.world); } return; }
    this.world.shapes.preview(m?.k === 'shape' ? m.plan?.line ?? null : null, m?.k === 'shape' && !m.plan?.why);
    if (m?.k === 'shape') { const a = m.from ?? m.dir; v.select(a, m.from ? 1.4 : m.t === 'canal' ? 1 : 0.8, m.plan?.why ? '#ff5a4a' : m.from ? '#59c8ff' : '#6ff0a8'); v.range(null); return; }
    const b = this.sim.b(this.building ?? (m?.k === 'link' ? m.from ?? undefined : undefined));
    if (b) { const d = BUILDINGS[b.type]; v.select(b.dir, d.radius + 0.4); v.range(b.dir, d.heal ?? (this.sim.ice ? d.warm : undefined) ?? d.cooling ?? (b.type === 'seismo' ? VOLCANO.station : b.type === 'cableStation' ? CABLE.max : d.pollen ?? (d.drones ? 75 : 0)), d.heal ? '#86e07a' : d.warm && this.sim.ice ? '#ffb27a' : '#59c8ff'); }
    else if (this.thing) { const t = this.thing, at = this.thingDir(t); if (t.k === 'comet' ? !this.world.comet.shown : t.k === 'moon' ? t.id.startsWith('man:') && !this.moonDir(t.id) : !at) this.thing = null; v.select(inSky(t) ? null : at, t.k === 'vault' ? VAULT_R + 0.8 : t.k === 'deep' ? 4.4 : t.k === 'giant' ? (t.id === 'body' ? 4 : 2.6) : t.k === 'stone' ? 1.9 : t.k === 'chest' ? 1.4 : t.k === 'dial' ? DIAL.r + 0.6 : t.k === 'sub' ? 2.6 : t.k === 'ship' ? 4.2 : t.k === 'robot' ? 0.9 : t.k === 'boat' ? 2.6 : t.k === 'isle' ? 6 : t.k === 'legend' ? (LEGEND[t.id].realm === 'sea' ? 7 : 4.6) : t.k === 'balloon' ? 3.2 : t.k === 'fall' ? 4 : t.k === 'cable' ? 1.4 : t.k === 'spring' || t.k === 'dig' ? 3 : t.k === 'jeep' ? 2.4 : VOLCANO.radius, t.k === 'volcano' ? '#ff8f5a' : t.k === 'legend' ? LEGEND[t.id].color : '#6ff0d8'); v.range(null); }
    else if (this.poi) { const p = this.sim.planet.pois.find((q) => q.def.id === this.poi)!; v.select(p.dir, (p.def.radius ?? 5) + 1, '#ffb648'); v.range(null); }
    else if (this.colonists.size) { const c = this.col([...this.colonists][0]); void c; v.select(null); v.range(null); }
    else { v.select(null); v.range(null); }
  }

  // ------------------------------------------------------------ câmera e painéis
  focus(d: V3, dist?: number) { this.stopWalk(); this.world.rig.low = false; this.follow = null; this.world.rig.leaveBody(); this.world.rig.flyTo(d, dist); }
  unfollow() { this.follow = null; }
  home() { this.focus(this.sim.planet.base, 44); }
  toggle(p: Panel) { this.drawer = null; if (p === 'jeep') this.jeepNews = false; this.panel = this.panel === p ? null : p; if (this.panel && this.mode) this.cancelMode(); audio.play('tick'); this.ui(); }
  setSpeed(s: 1 | 2 | 3) { this.speed = s; this.paused = false; this.ui(); }
  togglePause() { this.paused = !this.paused; audio.play('tick'); this.ui(); }
  escape() { if (this.confirm) this.confirm = null; else if (this.ark) return this.ark.back(); else if (this.lensAt) return this.closeLens(); else if (this.centralOpen) return this.closeCentral(); else if (this.decorAt !== null) return this.closeDecor(); else if (this.farTo) return this.leaveFar(); else if (this.walk && !this.panel && !this.sim.s.vaultAt && !this.side) return this.walk.back(); else if (this.drawer) this.drawer = null; else if (this.sim.s.vaultAt) return this.leaveVault(); else if (this.onMoon && !this.panel && !this.mode) return this.gazing ? this.visitMoon(siteDir(MOON_SITE.view), 26) : this.side ? (this.clearSel(), this.ui()) : this.land(); else if (this.riding && !this.panel && !this.mode && !this.intro) return this.land(); else if (this.intro) return this.finishIntro(); else if (this.mode) return this.cancelMode(); else if (this.panel) this.panel = null; else if (this.side) { this.clearSel(); this.colonists.clear(); } else this.panel = 'menu'; this.ui(); }
  /** Há algo selecionado, e o painel lateral está aberto. */
  get side() { return this.building !== null || this.multi.length > 0 || this.nodes.length > 0 || !!this.poi || !!this.thing || this.colonists.size > 0; }
  /** Botão voltar do celular: fecha o que estiver aberto. Devolve false na tela inicial, quando o aplicativo pode sair. */
  back(): boolean {
    if (this.screen === 'title') { if (!this.confirm) return false; this.confirm = null; this.ui(); return true; }
    if (this.screen === 'play' && (this.confirm || (!this.sim.s.scene && !(this.ending && !this.ending.closed)))) this.escape();
    return true;
  }
  /** Rolagem: em planejamento gira a peça com Alt; caso contrário, aproxima ou afasta. */
  wheel(dy: number, alt: boolean) { if (alt && this.mode?.k === 'build') { this.rotateGhost(Math.sign(dy) * 0.26); return; } this.world.rig.zoom(Math.exp(clamp(dy, -160, 160) * 0.0016)); }
}
const thingOf = (h: ReturnType<World['pick']>): Thing | null => (!h ? null : h.orb ? h.orb : h.robot !== undefined ? { k: 'robot', id: h.robot } : h.boat !== undefined ? { k: 'boat', id: h.boat } : h.isle !== undefined ? { k: 'isle', id: h.isle } : h.volcano !== undefined ? { k: 'volcano', id: h.volcano } : h.legend ? { k: 'legend', id: h.legend } : h.balloon !== undefined ? { k: 'balloon', id: h.balloon } : h.fall !== undefined ? { k: 'fall', id: h.fall } : h.cable !== undefined ? { k: 'cable', id: h.cable } : h.sub ? { k: 'sub', id: 0 } : h.ship !== undefined ? { k: 'ship', id: h.ship } : h.vault ? { k: 'vault', id: h.vault } : h.deep ? { k: 'deep', id: h.deep } : h.jeep ? { k: 'jeep', id: 0 } : h.spring !== undefined ? { k: 'spring', id: h.spring } : h.dig !== undefined ? { k: 'dig', id: h.dig } : h.moon ? { k: 'moon', id: h.moon } : h.stone ? { k: 'stone', id: h.stone } : h.chest ? { k: 'chest', id: h.chest } : h.dial ? { k: 'dial', id: 0 } : h.giant ? { k: 'giant', id: h.giant } : h.comet ? { k: 'comet', id: 0 } : null);
export const game = new Game();
