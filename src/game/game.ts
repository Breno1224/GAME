import { Sim } from '../sim/sim';
import { deserialize, type SaveData } from '../sim/save';
import type { Building, Colonist } from '../sim/state';
import type { CampaignId, Line } from '../data/campaigns/types';
import { CAMPAIGNS } from '../data/campaigns';
import { BUILDINGS, type BId } from '../data/buildings';
import type { ResId } from '../data/resources';
import { World } from '../render/world';
import { viewLevel } from '../render/camera';
import { angle, clamp, lerp, offsetBearing, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import { currentMission } from '../sim/systems/missions';
import { restoration } from '../sim/systems/environment';
import { studyTarget } from '../sim/systems/health';
import { audio } from '../audio/audio';
import { Input } from './input';
import { loadGame, saveGame, saveSettings, settings, storage } from './saves';
import { Tutor } from './tutorial';

export type Panel = 'build' | 'research' | 'tech' | 'missions' | 'map' | 'inventory' | 'planet' | 'log' | 'work' | 'people' | 'health' | 'menu' | 'help' | null;
export type Mode = null | { k: 'build'; type: BId; rot: number; dir: V3 | null; why: string | null } | { k: 'link'; kind: 'belt' | 'pipe'; from: number | null; over: number | null; why: string | null; cost: Partial<Record<ResId, number>>; len: number } | { k: 'plant' };
export interface Toast { id: number; kind: string; text: string; dir?: V3; icon?: string; born: number; n: number }
export interface Banner { title: string; sub: string; kind: string; until: number; bag?: Partial<Record<ResId, number>> }
export interface Floater { id: number; dir: V3; text: string; res?: ResId; born: number }
export type Who = string;

/** Liga simulação, mundo 3D, entrada e interface. É o único lugar que conhece todos eles. */
export class Game {
  screen: 'title' | 'loading' | 'play' = 'title';
  sim!: Sim; world!: World; private input!: Input;
  speed: 1 | 2 | 3 = 1; paused = false;
  colonists = new Set<Who>(); building: number | null = null; multi: number[] = []; nodes: number[] = []; poi: string | null = null;
  panel: Panel = null; mode: Mode = null; focusTech: string | null = null; focusRes: ResId | null = null; focusBuild: BId | null = null;
  toasts: Toast[] = []; dialogue: Line[] = []; dlgT = 0; banner: Banner | null = null; floaters: Floater[] = [];
  intro: { t: number; lines: string[] } | null = null; ending: { t: number; closed: boolean } | null = null;
  confirm: { text: string; yes: string; act: () => void } | null = null;
  box: { x0: number; y0: number; x1: number; y1: number } | null = null; hover: ReturnType<World['pick']> = null; cursor = { x: 0, y: 0 };
  saveNote = ''; error: string | null = null; pings: { dir: V3; t: number; c: string }[] = [];
  perf = { fps: 60, sim: 0, render: 0, calls: 0, tris: 0 };
  tut = new Tutor();
  private listeners = new Set<() => void>(); private raf = 0; private last = 0; private nextId = 1; private autoT = 0; private uiT = 0; private follow: Who | null = null; private wasOver = false;

  on(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  /** Pede novo desenho da interface. */
  ui() { for (const f of this.listeners) f(); }

  // ------------------------------------------------------------ início e fim de partida
  async start(c: CampaignId, slot: string | null, data?: SaveData) {
    this.screen = 'loading'; this.error = null; this.ui(); await new Promise((r) => setTimeout(r, 60));
    try {
      const d = data ?? (slot ? loadGame(c, slot) : null);
      this.sim = d ? deserialize(d) : new Sim(c);
      const canvas = document.getElementById('view') as HTMLCanvasElement;
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement; canvas.replaceWith(fresh); // contexto WebGL novo por partida
      this.world = new World(fresh, this.sim); this.applySettings();
      fresh.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.error = 'A placa de vídeo interrompeu o jogo. Seu progresso foi salvo; recarregue a página para continuar.'; this.save('auto'); this.paused = true; this.ui(); });
      this.reset(); this.wire(); this.input?.dispose(); this.input = new Input(this, fresh);
      this.screen = 'play';
      if (!d) { this.intro = { t: 0, lines: this.introLines(c) }; this.world.rig.max = 560; this.world.rig.want = this.world.rig.dist = 520; }
      else { this.world.rig.dist = 70; this.world.rig.want = 42; }
      audio.start(); this.last = performance.now(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop);
    } catch (e) {
      console.error(e); this.screen = 'title'; this.error = e instanceof Error && /WebGL/i.test(e.message) ? 'Este navegador não conseguiu iniciar o WebGL2. Ative a aceleração de hardware ou use outro navegador.' : `Não foi possível abrir a partida: ${e instanceof Error ? e.message : e}`;
    }
    this.ui();
  }
  private introLines(c: CampaignId) { const d = CAMPAIGNS[c]; return [...d.story.split(/(?<=\.)\s+/).slice(0, 3), d.objective]; }
  private reset() {
    this.colonists.clear(); this.clearSel(); this.panel = null; this.mode = null; this.toasts = []; this.dialogue = []; this.banner = null; this.floaters = []; this.pings = []; this.paused = false; this.speed = 1; this.ending = null; this.intro = null; this.autoT = 0; this.follow = null; this.confirm = null; this.tut = new Tutor();
  }
  quit() { this.save('auto'); cancelAnimationFrame(this.raf); this.input?.dispose(); this.world.dispose(); audio.stop(); this.reset(); this.screen = 'title'; this.ui(); }
  save(slot: string) { if (this.screen !== 'play') return; const ok = saveGame(this.sim, slot); this.saveNote = ok ? `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : storage.ok ? 'Sem espaço para salvar' : 'O navegador bloqueou o armazenamento: exporte o salvamento pelo menu'; }
  applySettings() {
    const w = this.world; if (!w) return; w.sun.castShadow = settings.shadows; w.quality = { shadows: settings.shadows, effects: settings.effects }; w.post.bloom = settings.bloom; w.veg.density = settings.vegetation; w.scaleK = settings.resolution; w.resize(); audio.volumes(settings.music, settings.sfx);
  }
  finishIntro() {
    if (!this.intro) return; this.intro = null; const b = this.sim.planet.base; this.world.rig.lookAt(b, this.world.rig.heading.clone()); this.world.rig.want = 44; this.world.rig.max = this.maxDist(); this.sim.begin(); if (settings.guided) this.sim.s.tutorial = -1; this.ui();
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
    bus.on('hit', ({ dir, kind }) => audio.at('hit:' + kind, this.near(dir)));
    bus.on('built', ({ b }) => { audio.at('built', this.near(b.dir)); if (b.type === 'planetCore') this.world.rig.shake(0.6); });
    bus.on('placed', ({ b }) => { if (b.state === 'site') audio.at('place', 1); }); bus.on('upgraded', ({ b }) => audio.at('built', this.near(b.dir)));
    bus.on('tech', () => audio.play('tech')); bus.on('species', () => audio.play('species')); bus.on('wild', () => audio.play('species'));
    bus.on('person', ({ how }) => audio.play(how === 'born' ? 'birth' : how === 'grown' ? 'good' : 'find')); bus.on('sick', () => audio.play('sick')); bus.on('studied', () => audio.play('tech'));
    bus.on('landing', ({ dir }) => { audio.play('landing'); if (!this.mode && !this.panel && !S.s.scene) { this.follow = null; this.world.rig.flyTo(dir, Math.min(this.world.rig.want, 40)); } });
    bus.on('strike', ({ dir, kind }) => audio.at(kind === 'lightning' ? 'thunder' : 'impact', Math.max(0.35, this.near(dir))));
    bus.on('mission', ({ index, phase }) => {
      const m = S.def.missions[index]; if (!m) return;
      if (phase === 'done') { this.banner = { kind: 'done', title: 'Missão concluída', sub: m.title, bag: m.reward, until: performance.now() + 5200 }; audio.play('mission'); this.save('auto'); }
      else if (index > 0) { const at = performance.now(); setTimeout(() => { if (this.screen === 'play' && this.sim === S && !S.s.ended) { this.banner = { kind: 'new', title: `Missão ${index + 1}`, sub: m.title, until: performance.now() + 4600 }; this.ui(); } }, Math.max(0, 5400 - (performance.now() - at))); }
    });
    bus.on('event', ({ phase }) => { if (phase === 'warn') audio.play('alert'); });
    bus.on('scene', ({ scene }) => { if (scene) { const p = S.planet.pois.find((x) => x.def.id === scene.poi); if (p) this.world.rig.flyTo(p.dir, 30); this.panel = null; this.mode = null; audio.play('scene'); } this.ui(); });
    bus.on('coreOn', ({ dir }) => { this.world.rig.max = 560; this.panel = null; this.clearSel(); this.world.rig.flyTo(dir, 60); audio.play('core'); setTimeout(() => { if (this.screen === 'play') this.world.rig.want = 540; }, 3800); });
    bus.on('ended', () => { this.ending = { t: 0, closed: false }; this.panel = null; this.save('auto'); audio.play('ending'); });
  }
  private near(d: V3) { const t = this.world.rig.target; return clamp(1.25 - angle(d, { x: t.x, y: t.y, z: t.z }) * R / 60) * clamp(1.4 - this.world.rig.dist / 170); }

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
    } else if (this.ending && !this.ending.closed) { this.ending.t += dt; w.rig.max = 560; w.rig.want = 540; w.rig.rotate(dt * 0.045); }
    else { this.input.update(dt); this.tut.tick(this, dt); w.rig.max = this.maxDist(); if (w.rig.want > w.rig.max) w.rig.want = w.rig.max; if (this.follow) { const c = this.col(this.follow); w.rig.flyTo(c.pos); } }
    if (viewLevel(w.rig.dist) === 'orbita' && w.rig.dist > 400 && !this.intro && !sim.s.stats.orbit) sim.s.stats.orbit = true;
    this.preview();
    w.frame(dt, run || this.intro || sim.s.scene ? dt * (run ? Math.min(2, this.speed) : 1) : 0);
    const t2 = performance.now(), i = w.renderer.info; this.perf.sim += (t1 - t0 - this.perf.sim) * 0.08; this.perf.render += (t2 - t1 - this.perf.render) * 0.08; this.perf.fps += (1 / Math.max(0.001, dt) - this.perf.fps) * 0.05; this.perf.calls = i.render.calls; this.perf.tris = i.render.triangles;
    w.adapt(dt * 1000);
    this.floaters = this.floaters.filter((f) => now - f.born < 1500); for (const p of this.pings) p.t += dt; this.pings = this.pings.filter((p) => p.t < 0.9);
    const before = this.toasts.length; this.toasts = this.toasts.filter((t) => now - t.born < (t.kind === 'info' ? 4200 : 6500)); if (this.banner && now > this.banner.until) this.banner = null;
    if (this.dialogue.length && !this.intro && !(this.ending && !this.ending.closed)) { this.dlgT += dt; if (this.dlgT > Math.max(3.4, this.dialogue[0].text.length * 0.062 + 1.2)) this.nextLine(); }
    this.autoT += dt; if (this.autoT > 60) { this.autoT = 0; if (run) this.save('auto'); }
    audio.update(dt, { alive: restoration(sim), night: 1 - sim.daylight, wind: sim.wind, storm: sim.storm + sim.eventPower('acid') * 0.5, danger: sim.s.events.active.some((e) => e.warn <= 0), orbit: w.rig.orbitK, water: sim.s.env.hydro / 100, machines: clamp(sim.s.buildings.reduce((a, b) => a + (b.run > 0 ? 1 : 0), 0) / 14) * clamp(1.3 - w.rig.dist / 130), birds: Math.max((sim.s.species.bird ?? 0) / 100, sim.s.wild.bird * 0.8), insects: Math.max((sim.s.species.insect ?? 0) / 100, sim.s.wild.insect * 0.8), frogs: sim.s.wild.frog, wave: sim.s.core.on && !sim.s.ended ? 1 : 0, paused: this.paused });
    this.uiT += dt; if (this.uiT > 0.18 || before !== this.toasts.length) { this.uiT = 0; this.ui(); }
    this.frameHook?.();
  }
  /** A interface registra aqui os rótulos que acompanham o mundo a cada quadro. */
  frameHook: (() => void) | null = null;
  get introHold() { return this.intro ? 1.2 + this.intro.lines.length * 4.4 : 0; }
  /** Quanto maior a colônia, mais longe a câmera chega. */
  maxDist(): number {
    const s = this.sim.s, n = s.buildings.filter((b) => b.state === 'active').length, orbit = s.core.on || s.stats.orbit || currentMission(this.sim)?.goals.some((g) => g.o.k === 'orbit');
    return orbit ? 560 : Math.exp(lerp(Math.log(150), Math.log(560), clamp((n - 1) / 17)));
  }

  // ------------------------------------------------------------ falas
  private startLine() { this.dlgT = 0; const l = this.dialogue[0]; if (l) { audio.play(l.who === 'iris' ? 'iris' : 'voice'); audio.speak(l.who, l.text, settings.voice); } this.ui(); }
  nextLine() { this.dialogue.shift(); audio.hush(); if (this.dialogue.length) this.startLine(); else this.ui(); }
  skipDialogue() { this.dialogue = []; audio.hush(); this.ui(); }

  // ------------------------------------------------------------ seleção
  col(id: Who): Colonist { return this.sim.s.colonists.find((c) => c.id === id) ?? this.sim.s.colonists[0]; }
  clearSel() { this.building = null; this.multi = []; this.nodes = []; this.poi = null; }
  selectColonist(id: Who, add = false) { if (!add) this.colonists.clear(); if (add && this.colonists.has(id)) this.colonists.delete(id); else this.colonists.add(id); this.clearSel(); audio.play('select'); this.ui(); }
  selectBuilding(id: number) { this.clearSel(); this.building = id; this.colonists.clear(); audio.play('select'); this.ui(); }
  selectPoi(id: string) { this.clearSel(); this.poi = id; audio.play('select'); this.ui(); }
  click(x: number, y: number, shift: boolean) {
    const w = this.world, m = this.mode;
    if (m?.k === 'build') { this.hoverAt(x, y); this.preview(); if (m.dir && !m.why) { const b = this.sim.place(m.type, m.dir, m.rot); if (b) { audio.play('place'); if (!shift || BUILDINGS[m.type].unique) this.cancelMode(); else m.dir = null; } } else if (m.why) this.note(m.why); this.ui(); return; }
    const h = w.pick(x, y);
    if (m?.k === 'link') { if (h?.building === undefined) { this.cancelMode(); return; } if (m.from === null) { m.from = h.building; audio.play('select'); } else { const a = this.sim.b(m.from), b = this.sim.b(h.building); if (a && b) { const p = this.sim.planLink(m.kind, a, b); if (p.why) this.note(p.why); else { this.sim.link(m.kind, a, b); audio.play('place'); this.mode = null; this.building = a.id; } } } this.ui(); return; }
    if (m?.k === 'plant') { const d = w.pickGround(x, y); if (d) { this.workers()[0] && this.sim.order(this.workers()[0], { kind: 'plant', dir: d }, shift); this.ping(d, '#8dff9c'); if (!shift) this.mode = null; } this.ui(); return; }
    if (h?.colonist) return this.selectColonist(h.colonist, shift);
    if (h?.building !== undefined) return this.selectBuilding(h.building);
    if (h?.poi) return this.selectPoi(h.poi);
    if (h?.node !== undefined) { const had = shift ? this.nodes : []; this.clearSel(); this.nodes = [...new Set([...had, h.node])]; audio.play('select'); this.ui(); return; }
    this.clearSel(); if (!shift) this.colonists.clear(); this.ui();
  }
  doubleClick(x: number, y: number) { const h = this.world.pick(x, y); if (h?.colonist) { this.focus(this.col(h.colonist).pos, 24); this.follow = h.colonist; } else if (h?.building !== undefined) this.focus(this.sim.b(h.building)!.dir, 32); else if (h?.poi) this.focus(this.sim.planet.pois.find((p) => p.def.id === h.poi)!.dir, 32); }
  /** Arrastar com o botão esquerdo: pessoas primeiro, depois construções, depois recursos. */
  boxSelect(x0: number, y0: number, x1: number, y1: number, add: boolean) {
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
    if (this.mode) { this.cancelMode(); return; }
    const w = this.world, h = w.pick(x, y), g = w.pickGround(x, y), S = this.sim, near = g ?? undefined, who = this.workers(near);
    if (!who.length) return this.note('Ninguém disponível no momento');
    if (this.colonists.size && !who.some((c) => this.colonists.has(c.id))) return this.note('Bebês e crianças não recebem ordens: brincam e catam coisas por conta própria');
    if (h?.node !== undefined) { const n = S.s.nodes[h.node]; who.forEach((c, i) => S.order(c, { kind: 'gather', node: i ? this.sibling(h.node!, i) : h.node! }, append)); this.ping(n.dir, '#ffb648'); }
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
  startBuild(type: BId) { this.mode = { k: 'build', type, rot: this.lastRot, dir: null, why: null }; this.panel = null; this.clearSel(); this.world.buildings.setGhost(type); if (this.world.rig.dist > 130) this.world.rig.want = 70; audio.play('select'); this.ui(); }
  private lastRot = 0.6;
  rotateGhost(a: number) { if (this.mode?.k === 'build') { this.mode.rot += a; this.lastRot = this.mode.rot; } }
  startLink(kind: 'belt' | 'pipe', from: number | null) { this.mode = { k: 'link', kind, from, over: null, why: null, cost: {}, len: 0 }; this.panel = null; this.ui(); }
  cancelMode() { this.mode = null; this.world.buildings.setGhost(null); this.world.buildings.select(null); this.world.buildings.range(null); this.wasOver = false; this.ui(); }
  hoverAt(x: number, y: number) {
    this.cursor = { x, y }; const m = this.mode;
    if (m?.k === 'build') { m.dir = this.world.pickGround(x, y); m.why = m.dir ? this.sim.whyNot(m.type, m.dir) : null; }
    else { this.hover = this.world.pick(x, y); if (m?.k === 'link') { m.over = this.hover?.building ?? null; const a = this.sim.b(m.from ?? undefined), b = this.sim.b(m.over ?? undefined); if (a && b && a !== b) { const p = this.sim.planLink(m.kind, a, b); m.why = p.why; m.cost = p.cost; m.len = p.len; } else { m.why = null; m.len = 0; m.cost = {}; } } }
  }
  private preview() {
    const v = this.world.buildings, m = this.mode;
    if (m?.k === 'build') { v.moveGhost(m.dir, m.rot, !m.why); this.wasOver = true; return; }
    if (this.wasOver) { v.setGhost(null); this.wasOver = false; }
    const b = this.sim.b(this.building ?? (m?.k === 'link' ? m.from ?? undefined : undefined));
    if (b) { const d = BUILDINGS[b.type]; v.select(b.dir, d.radius + 0.4); v.range(b.dir, d.heal ?? d.shield ?? d.cooling ?? (d.drones ? 75 : 0), d.heal ? '#86e07a' : '#59c8ff'); }
    else if (this.poi) { const p = this.sim.planet.pois.find((q) => q.def.id === this.poi)!; v.select(p.dir, (p.def.radius ?? 5) + 1, '#ffb648'); v.range(null); }
    else if (this.colonists.size) { const c = this.col([...this.colonists][0]); void c; v.select(null); v.range(null); }
    else { v.select(null); v.range(null); }
  }

  // ------------------------------------------------------------ câmera e painéis
  focus(d: V3, dist?: number) { this.follow = null; this.world.rig.flyTo(d, dist); }
  unfollow() { this.follow = null; }
  home() { this.focus(this.sim.planet.base, 44); }
  toggle(p: Panel) { this.panel = this.panel === p ? null : p; if (this.panel && this.mode) this.cancelMode(); audio.play('tick'); this.ui(); }
  setSpeed(s: 1 | 2 | 3) { this.speed = s; this.paused = false; this.ui(); }
  togglePause() { this.paused = !this.paused; audio.play('tick'); this.ui(); }
  escape() { if (this.confirm) this.confirm = null; else if (this.intro) return this.finishIntro(); else if (this.mode) return this.cancelMode(); else if (this.panel) this.panel = null; else if (this.building !== null || this.poi || this.nodes.length || this.multi.length || this.colonists.size) { this.clearSel(); this.colonists.clear(); } else this.panel = 'menu'; this.ui(); }
  /** Rolagem: em planejamento gira a peça com Alt; caso contrário, aproxima ou afasta. */
  wheel(dy: number, alt: boolean) { if (alt && this.mode?.k === 'build') { this.rotateGhost(Math.sign(dy) * 0.26); return; } this.world.rig.zoom(Math.exp(clamp(dy, -160, 160) * 0.0016)); if (dy > 0 && this.world.rig.want >= this.world.rig.max - 1 && this.world.rig.max < 540 && !this.limitTold) { this.limitTold = true; this.sim.toast('info', 'A câmera sobe mais conforme a colônia cresce'); } }
  private limitTold = false;
}
export const game = new Game();
