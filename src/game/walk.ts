import { BOOKS } from '../data/library';
import { DIAL } from '../data/sundial';
import { crownAt, whyNoTurn } from '../sim/systems/sundial';
import { lensTech, whyNoLens } from '../sim/systems/lens';
import type { RoomCtx } from '../render/models/rooms';
import { decorOf, decorSolids } from '../sim/systems/homes';
import * as THREE from 'three';
import { angle, clamp, moveAlong, type V3 } from '../core/math';
import { BUILDINGS } from '../data/buildings';
import { GROW } from '../data/people';
import type { PartId } from '../data/glyphs';
import { LEGEND } from '../data/legends';
import { PART } from '../data/giant';
import { RELIC } from '../data/relics';
import { ROOM_OF, ROOMS, type RoomKind, type RoomSpot } from '../data/rooms';
import type { TopicId } from '../data/talk';
import { VAULT_R } from '../data/vaults';
import type { Guest } from '../render/roomView';
import { R } from '../sim/planet/planet';
import type { Building, Colonist, GiantTask } from '../sim/state';
import { reachOf } from '../sim/systems/colonists';
import { askGiant, drop as dropGiant, whyNoGiant } from '../sim/systems/giant';
import { NODE_NAME, bagKg, bagN, carryKg } from '../sim/systems/jobs';
import { greet, whyNoGreet } from '../sim/systems/legends';
import { letGo, meet, pilotOf, snack, stow, stowable, takeOver, talkAbout, topicsFor, whyNoPilot, whyNoTalk, workOf } from '../sim/systems/pilot';
import { isKid } from '../sim/systems/population';
import { startDrill, whyNoDrill } from '../sim/systems/rescue';
import { describe } from '../ui/text';
import { audio } from '../audio/audio';
import type { Game, Panel } from './game';
import { settings } from './saves';

export interface WalkAct { id: string; label: string; icon: string; dir?: V3; lift?: number; run: () => void }
const m = (a: V3, b: V3) => angle(a, b) * R, SEATS = new Set(['bench', 'pergola', 'fountain', 'starGarden', 'garden', 'moonLamp']);
/** Altura em relação a um adulto. */
export const tall = (c: Colonist) => (c.grow >= GROW ? 1 : 0.42 + 0.58 * (c.grow / GROW));
/** Andar pela vila na pele de alguém, ou conduzir o gigante. Só esta classe conhece o controle, a câmera a pé e a sala aberta. */
/** O que a sala mostra do estado de agora. */
export function roomCtx(S: Game['sim'], b: Building): RoomCtx {
  const s = S.s, cap = (r: 'wood' | 'stone' | 'iron' | 'food' | 'water' | 'fiber' | 'glass' | 'copper') => clamp((s.stock[r] ?? 0) / Math.max(1, S.capOf(r)));
  return { fill: [cap('wood'), cap('stone'), cap('iron'), cap('food'), cap('water'), cap('fiber'), cap('glass'), cap('copper')], relics: s.relics.map((r) => RELIC[r.id]?.set ?? 'ruins'), photos: s.family.album.length, grow: clamp(b.cycle && b.recipe ? 0.35 + b.cycle / 100 : 0.7), busy: b.status === 'ok' || b.busy === true, seed: b.id, ice: !!S.ice, flag: '#3f7d8f', shelf: b.type === 'library' ? BOOKS.map((q) => (s.library.read.includes(q.id) ? q.c : null)) : undefined, mending: s.library.torn.length > 0, decor: decorOf(b) };
}
/** Onde não dá para pisar, contando os móveis escolhidos. */
const solidsOf = (kind: RoomKind, b?: Building) => (kind === 'casa' && b ? [...ROOMS[kind].solid, ...decorSolids(decorOf(b))] : ROOMS[kind].solid);
export class Walk {
  /** Alavanca na tela, de -1 a 1; `rush` é correr. */
  stick = { x: 0, y: 0 }; rush = false; acts: WalkAct[] = []; talk: { id: string; text: string; up: number } | null = null; room: { b: number; kind: RoomKind; x: number; z: number; fx: number; fz: number; pace: number; spot: RoomSpot | null; t: number; /** Lugar de cada um na sala: ninguém troca de cadeira no meio da visita. */ seats: Record<string, number> } | null = null; fade = 0; hint = true; private seek = 0; private say = 0; private far = 0; private foot = 0; private rate: 1 | 2 | 3; readonly giant: boolean; private dead = false;
  constructor(private g: Game, public id: string) { this.giant = id === 'giant'; this.rate = g.speed; g.speed = 1; g.paused = false; takeOver(g.sim, id); this.mount(); audio.play('select'); }
  static why(g: Game, id: string): string | null { if (id === 'giant') return g.sim.s.giant.ph === 'awake' ? null : 'O gigante ainda dorme'; const c = g.sim.s.colonists.find((x) => x.id === id); return c ? whyNoPilot(c) : 'Essa pessoa está em viagem'; }
  get who(): Colonist | null { return this.giant ? null : pilotOf(this.g.sim); }
  private mount() {
    const { sim, world: w } = this.g, rig = w.rig; if (this.giant) { const G = sim.s.giant; rig.walkAs({ at: () => w.giant.pos, eye: 9, near: 15, far: 46, tilt: 0.3 }, 27); rig.heading.set(G.fwd.x, G.fwd.y, G.fwd.z); return; }
    const c = this.who!, v = w.people.get(c.id)!, eye = 1.42 * tall(c); rig.walkAs({ at: () => v.pos, eye, near: 2.4, far: 13, tilt: 0.2 }, 3.2 + 2.2 * tall(c)); rig.heading.set(c.fwd.x, c.fwd.y, c.fwd.z);
  }
  /** Troca de pessoa sem sair do passeio. */
  swap(id: string) { const y = Walk.why(this.g, id); if (y) return this.g.note(y); this.leave(); this.endTalk(); letGo(this.g.sim); this.id = id; (this as { giant: boolean }).giant = id === 'giant'; takeOver(this.g.sim, id); this.mount(); audio.play('select'); this.seek = 0; }
  end() { if (this.dead) return; this.dead = true; this.endTalk(); this.leave(); letGo(this.g.sim); this.g.world.rig.walkOff(); this.g.speed = this.rate; }
  /** Um passo para trás: fecha a conversa, sai da sala e, por fim, encerra o passeio. */
  back() { if (this.talk) this.endTalk(); else if (this.room) this.exit(); else this.g.stopWalk(); this.g.ui(); }

  tick(dt: number, keys: { x: number; y: number; run: boolean; turn: number }) {
    const g = this.g, sim = g.sim, p = sim.pilot; if (!p) return g.stopWalk(); const c = this.who; if (!this.giant) { const y = c ? whyNoPilot(c) : 'O passeio terminou'; if (y) { g.stopWalk(); return g.note(y); } } else if (sim.s.giant.ph !== 'awake') return g.stopWalk();
    if (g.mode || g.onMoon || g.riding) return g.stopWalk(); this.fade = Math.max(0, this.fade - dt * 2.4); const held = !!(g.lensAt || g.centralOpen || g.decorAt !== null || g.panel || g.confirm || sim.s.scene || sim.s.vaultAt || this.talk || g.paused); let x = held ? 0 : this.stick.x + keys.x, y = held ? 0 : this.stick.y + keys.y; const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; } const go = len > 0.12; if (go) this.hint = false;
    if (keys.turn && !held) this.look(keys.turn * dt * 1.9, 0); if (this.room) { if (p.room === undefined) { this.leave(); g.note('Foi preciso sair às pressas'); } else this.inside(dt, x, y, go); }
    else {
      const rig = g.world.rig, h = rig.heading, u = rig.target; if (go) { const sx = h.y * u.z - h.z * u.y, sy = h.z * u.x - h.x * u.z, sz = h.x * u.y - h.y * u.x, v = { x: h.x * y + sx * x, y: h.y * y + sy * x, z: h.z * y + sz * x }, l = Math.hypot(v.x, v.y, v.z); p.v = { x: v.x / l, y: v.y / l, z: v.z / l }; p.run = this.rush || keys.run || len > 0.97; rig.look(x * dt * (y < -0.5 ? 0.35 : 0.95), 0); this.far += dt; if (g.side) { g.clearSel(); g.colonists.clear(); } } else p.v = null;
      if (this.talk) this.faceTalk(dt);
    }
    if (this.talk) { this.say -= dt; p.says = this.say > 0; const o = sim.s.colonists.find((q) => q.id === this.talk!.id); if (!o || o.task?.kind !== 'meet') this.endTalk(); }
    if (c) { const k = Math.floor(g.world.people.get(c.id)!.t / Math.PI + 0.5), mv = this.room ? this.room.pace > 0.4 : c.anim === 'walk' || c.anim === 'carry'; if (k !== this.foot) { this.foot = k; if (mv) audio.at(this.room ? 'floor' : 'step', isKid(c) ? 0.6 : 1); } }
    this.seek -= dt; if (this.seek <= 0) { this.seek = 0.16; this.acts = held && !this.talk ? this.acts : this.giant ? this.giantActs() : this.room ? this.roomActs() : this.look4(); }
  }
  look(dx: number, dy: number) { if (this.room) this.g.world.room?.look(-dx * 0.6, dy * 0.6); else this.g.world.rig.look(dx, dy); }
  zoom(f: number) { const r = this.g.world.room; if (r) r.zoom = clamp(r.zoom * f, 0.55, 1.2); else this.g.world.rig.footWant *= f; }

  // ------------------------------------------------------------ o que dá para fazer aqui
  /** Dá a ordem e deixa a pessoa trabalhar até acabar ou até o jogador andar. */
  private order(t: Parameters<Game['sim']['order']>[1]) { const c = this.who; if (!c) return; if (!this.g.sim.canDo(c, t.kind)) return this.g.note(`${c.name} ainda não pode fazer isso`); this.g.sim.order(c, t); audio.play('order'); this.g.ui(); }
  private look4(): WalkAct[] {
    const g = this.g, S = g.sim, s = S.s, c = this.who!, l: (WalkAct & { d: number })[] = [], at = c.pos, kid = isKid(c), add = (d: number, a: WalkAct) => l.push({ ...a, d });
    let near: Colonist | null = null, nd = 3; for (const o of s.colonists) { if (o === c || o.inside > 0) continue; const d = m(o.pos, at) - (o.task?.kind === 'follow' ? -0.9 : 0); if (d < nd) { nd = d; near = o; } } if (near) { const o = near; add(nd * 0.6, { id: 'talk', label: `Conversar com ${o.name}`, icon: 'chat', dir: o.pos, lift: 2.1, run: () => this.startTalk(o) }); }
    if (stowable(S, c)) add(-1, { id: 'stow', label: 'Guardar no depósito', icon: 'box', run: () => { stow(S, c); audio.play('place'); g.ui(); } });
    let b: Building | null = null, bd = 2.6; for (const q of s.buildings) { if (q.type === 'path') continue; const d = m(q.dir, at) - BUILDINGS[q.type].radius; if (d < bd) { bd = d; b = q; } }
    if (b) { const q = b, D = BUILDINGS[q.type], w = workOf(S, c, q), top = Math.min(D.height, 3.4), kind = ROOM_OF[q.type], open = q.state === 'active' && !q.fire && !q.wet;
      if (kind && open) add(bd * 0.7 + 0.1, { id: 'enter', label: `Entrar: ${D.name}`, icon: 'door', dir: q.dir, lift: top, run: () => this.enter(q) }); if (w && (!kind || !open)) add(bd * 0.7, { id: 'job', label: w.label, icon: w.icon, dir: q.dir, lift: top, run: () => this.order(w.t) });
      if (open && SEATS.has(q.type)) add(bd * 0.7 + 0.2, { id: 'sit', label: 'Sentar um pouco', icon: 'smile', dir: q.dir, lift: 1.4, run: () => { const p = S.pilot; if (p) { p.sit = true; c.task = null; } } });
      add(bd + 3, { id: 'info', label: `Ficha: ${D.name}`, icon: 'help', dir: q.dir, lift: top, run: () => g.selectBuilding(q.id) }); }
    const full = this.full(c); let ni = -1, dd = 2.7; for (let i = 0; i < s.nodes.length; i++) { const n = s.nodes[i]; if (n.amount <= 0 || Math.abs(n.dir.x - at.x) > 0.03 || Math.abs(n.dir.z - at.z) > 0.03) continue; const d = m(n.dir, at); if (d < dd) { dd = d; ni = i; } }
    if (ni >= 0 && S.canDo(c, 'gather')) { const n = s.nodes[ni], k = ni; add(dd * 0.8 + 0.2, { id: 'gather', label: full ? 'Mãos cheias: leve ao depósito' : `Coletar: ${NODE_NAME[n.type].toLowerCase()}`, icon: full ? 'bag' : 'hand', dir: n.dir, lift: 1.6, run: () => (full ? g.note('Chegue perto de um depósito para guardar') : this.order({ kind: 'gather', node: k })) }); }
    for (const q of S.planet.pois) if (s.pois[q.def.id] !== 'done' && !kid) { const d = m(q.dir, at) - (q.def.radius ?? 5); if (d < 4) add(Math.max(0, d) * 0.6, { id: 'poi', label: `Explorar: ${q.def.name}`, icon: 'eye', dir: q.dir, lift: 3, run: () => this.order({ kind: 'explore', poi: q.def.id }) }); }
    if (lensTech(S)) for (const q of S.planet.pois) { const d = m(q.dir, at) - (q.def.radius ?? 5); if (d < 5 && !whyNoLens(S, q.def.id)) add(Math.max(0, d) * 0.6 + 0.4, { id: 'lens', label: 'Pôr os óculos do passado', icon: 'glasses', dir: q.dir, lift: 3, run: () => g.openLens(q.def.id) }); }
    for (const q of s.library.chests) if (!q.open && !kid) { const d = m(q.d, at); if (d < 3.2) add(d * 0.5, { id: 'chest', label: 'Desenterrar o baú', icon: 'book', dir: q.d, lift: 1.6, run: () => this.order({ kind: 'chest', poi: q.id }) }); }
    { const D = s.sundial; if (D.d && D.locks < 3) { const d = m(crownAt(S), at) - 0.6; if (d < 2.6) add(Math.max(0, d) * 0.5, { id: 'dial', label: 'Girar a coroa agora', icon: 'sundial', dir: D.d, lift: 3, run: () => { D.known = true; const w = whyNoTurn(S); if (w) g.note(w); else this.order({ kind: 'dial' }); } }, ); add(Math.max(0, d) * 0.5 + 0.3, { id: 'dialv', label: 'Ler o mostrador', icon: 'eye', dir: D.d, lift: 3, run: () => { D.known = true; g.selectThing({ k: 'dial', id: 0 }); } }); } }
    for (const q of s.lang.stones) { const d = m(q.d, at); if (d < 4.5) { const done = s.lang.copied.includes(q.id); add(d * 0.5, { id: 'stone', label: done ? 'Ler a inscrição' : 'Copiar a inscrição', icon: 'glyph', dir: q.d, lift: 2.6, run: () => { if (done) { g.insc = q.id; g.panel = 'lang'; g.ui(); } else this.order({ kind: 'copy', poi: q.id }); } }); } }
    for (const q of s.fossils.sites) if (q.known && q.left > 0 && !kid) { const d = m(q.d, at); if (d < 4.5) add(d * 0.6, { id: 'dig', label: 'Escavar fósseis', icon: 'bone', dir: q.d, lift: 1.4, run: () => this.order({ kind: 'excavate', node: q.id }) }); }
    for (const q of s.vaults) if (q.open < 2 && !kid) { const d = m(q.d, at) - VAULT_R; if (d < 3) add(Math.max(0, d) * 0.6, { id: 'vault', label: 'Entrar na sala selada', icon: 'lock', dir: q.d, lift: 3, run: () => this.order({ kind: 'enter', poi: q.id }) }); }
    for (const q of s.springs) if (q.known && q.k === 'pool') { const d = m(q.d, at); if (d < 5) add(d * 0.6, { id: 'soak', label: 'Banho nas termas', icon: 'bath', dir: q.d, lift: 1.2, run: () => this.order({ kind: 'soak', node: q.id, dir: moveAlong(q.d, c.fwd, 0.001) }) }); }
    for (const q of s.life.gone) { const d = m(q.dir, at); if (d < 2.6) add(d * 0.7, { id: 'memory', label: `Lembrar de ${q.name}`, icon: 'tree', dir: q.dir, lift: 2, run: () => { c.needs.rest = Math.min(100, c.needs.rest + 3); g.focusWho = q.id; g.panel = 'tree'; g.ui(); } }); }
    for (const q of s.legends) if (m(q.pos, at) < 12 && !whyNoGreet(S, q)) add(1, { id: 'legend', label: `Chegar perto: ${LEGEND[q.id].name}`, icon: 'legend', dir: q.pos, lift: 3, run: () => { const w = greet(S, q.id, c.id); if (w) g.note(w); } });
    const G = s.giant; if (G.d && G.known) { if (G.ph === 'awake' && m(G.pos, at) < 9 && !kid) add(1.4, { id: 'giant', label: `Pilotar ${G.name}`, icon: 'giant', dir: G.pos, lift: 9, run: () => this.swap('giant') }); else if (G.ph === 'parts' && m(G.d, at) < 9) add(1.6, { id: 'giant', label: 'Ver o gigante', icon: 'giant', dir: G.d, lift: 4, run: () => { g.panel = 'giant'; g.ui(); } }); for (const id of Object.keys(G.parts) as PartId[]) { const q = G.parts[id]!; if (q.st === 1 && q.d && m(q.d, at) < 5 && !kid) add(0.8, { id: 'part', label: `Desenterrar ${PART[id].the}`, icon: 'giant', dir: q.d, lift: 2, run: () => { q.go = true; this.order({ kind: 'unearth', poi: id }); } }); } }
    if (!kid && s.stock.seeds >= 1 && S.unlocked('field')) add(6, { id: 'plant', label: 'Plantar uma muda', icon: 'leaf', run: () => this.order({ kind: 'plant', dir: moveAlong(c.pos, c.fwd, 1.6 / R) }) });
    if (kid || (c.needs.food < 45 && s.stock.food > 6)) { const d = s.buildings.find((q) => S.isStore(q) && q.state === 'active' && m(q.dir, at) < reachOf(q) + 1); if (d) add(0.4, { id: 'eat', label: 'Beliscar algo', icon: 'food', run: () => this.eat() }); }
    return l.sort((a, z) => a.d - z.d).slice(0, 4);
  }
  private full(c: Colonist) { return bagN(c.inv) > 0 && bagKg(c.inv) > carryKg(this.g.sim, c) - 1.2; }
  private eat() { const c = this.who; if (!c) return; const t = snack(this.g.sim, c); this.g.sim.toast('info', t, undefined, 'food'); audio.play('good'); this.g.ui(); }
  private giantActs(): WalkAct[] {
    const g = this.g, S = g.sim, s = S.s, G = s.giant, at = G.pos, l: WalkAct[] = [], ask = (t: GiantTask) => { if (askGiant(S, t)) audio.play('order'); g.ui(); }; if (G.task) return [{ id: 'stop', label: 'Parar', icon: 'x', run: () => { dropGiant(S); g.ui(); } }];
    const pick = <T,>(L: T[], d: (t: T) => V3, max: number) => { let b: T | null = null, bd = max; for (const q of L) { const v = m(d(q), at); if (v < bd) { bd = v; b = q; } } return b; }; const f = pick(s.buildings.filter((b) => b.fire || b.wet), (b) => b.dir, 34); if (f) l.push({ id: 'help', label: f.fire ? 'Apagar o fogo' : 'Escoar a água', icon: f.fire ? 'fire' : 'bucket', dir: f.dir, lift: 4, run: () => ask({ k: 'help', b: f.id }) });
    const w = pick(s.buildings.filter((b) => b.state === 'site' || b.up), (b) => b.dir, 26); if (w) l.push({ id: 'build', label: `Erguer: ${BUILDINGS[w.type].name}`, icon: 'build', dir: w.dir, lift: 4, run: () => ask({ k: 'build', b: w.id }) });
    let ni = -1, nd = 13; s.nodes.forEach((n, i) => { if (n.amount <= 0 || Math.abs(n.dir.x - at.x) > 0.1) return; const d = m(n.dir, moveAlong(at, G.fwd, 3 / R)); if (d < nd && !whyNoGiant(S, { k: 'clear', node: i })) { nd = d; ni = i; } }); if (ni >= 0) l.push({ id: 'clear', label: `Recolher: ${NODE_NAME[s.nodes[ni].type].toLowerCase()}`, icon: 'hand', dir: s.nodes[ni].dir, lift: 2, run: () => ask({ k: 'clear', node: ni }) });
    if (!whyNoGiant(S, { k: 'sow' })) l.push({ id: 'sow', label: 'Semear aqui', icon: 'leaf', run: () => ask({ k: 'sow', d: moveAlong(G.pos, G.fwd, 5 / R) }) }); return l.slice(0, 4);
  }
  /** A ação em destaque: a mesma do botão grande. */
  act(i = 0) { if (this.talk || this.g.panel) return; this.acts[i]?.run(); this.seek = 0; }
  stop() { const c = this.who; if (this.giant) dropGiant(this.g.sim); else if (c) { this.g.sim.drop(c); c.queue = []; const p = this.g.sim.pilot; if (p) p.sit = false; if (this.room) this.room.spot = null; } this.g.ui(); }

  // ------------------------------------------------------------ conversa
  startTalk(o: Colonist) { const c = this.who, S = this.g.sim; if (!c || !S.pilot) return; const y = whyNoTalk(S, o); if (y) return this.g.note(y); this.g.sim.drop(c); this.doing = o.task ? describe(S, o.task, o) : 'Nada demais, só olhando o dia'; S.pilot.v = null; S.pilot.talk = o.id; this.talk = { id: o.id, text: meet(S, c, o), up: 0 }; this.say = 2.6; audio.play('voice'); audio.speak(o.id, this.talk.text, settings.voice); this.g.ui(); }
  private doing = '';
  get topics() { const c = this.who, o = this.g.sim.s.colonists.find((q) => q.id === this.talk?.id); return c && o ? topicsFor(this.g.sim, c, o) : []; }
  pick(k: TopicId) { const c = this.who, S = this.g.sim, o = S.s.colonists.find((q) => q.id === this.talk?.id); if (!c || !o || !this.talk) return; const r = talkAbout(S, c, o, k, this.doing); this.talk = { id: o.id, text: r.say, up: r.up ? this.talk.up + 1 : this.talk.up }; this.say = clamp(r.say.length * 0.055, 2, 6); audio.play(r.up ? 'good' : 'voice'); this.g.ui(); }
  endTalk() { const p = this.g.sim.pilot; if (p) { p.talk = undefined; p.says = false; } if (this.talk) { const o = this.g.sim.s.colonists.find((q) => q.id === this.talk!.id); if (o?.task?.kind === 'meet') o.task = null; } this.talk = null; this.seek = 0; }
  private faceTalk(dt: number) { const o = this.g.sim.s.colonists.find((q) => q.id === this.talk?.id), c = this.who, rig = this.g.world.rig; if (!o || !c) return; const t = rig.target, d = new THREE.Vector3(o.pos.x - c.pos.x, o.pos.y - c.pos.y, o.pos.z - c.pos.z); d.addScaledVector(t, -d.dot(t)); if (d.lengthSq() < 1e-9) return; d.normalize().applyAxisAngle(t, 0.62); const s = new THREE.Vector3().crossVectors(rig.heading, d).dot(t), a = Math.atan2(s, rig.heading.dot(d)); rig.look(-a * Math.min(1, dt * 3), 0); rig.tilt += (0.12 - rig.tilt) * Math.min(1, dt * 3); }

  // ------------------------------------------------------------ dentro dos prédios
  enter(b: Building) {
    const S = this.g.sim, c = this.who, kind = ROOM_OF[b.type]; if (!c || !kind || !S.pilot) return; const D = ROOMS[kind];
    S.drop(c); c.queue = []; S.pilot.room = b.id; S.pilot.v = null; this.room = { b: b.id, kind, x: D.w / 2 - 1, z: D.d / 2 - 0.75, fx: -1, fz: -0.25, pace: 0, spot: null, t: 0, seats: {} }; this.fade = 1; this.g.clearSel();
    this.g.world.enterRoom(kind, roomCtx(S, b)); if (kind === 'central') this.g.roomScreens(true); audio.play('latch'); this.seek = 0; S.once('walk:in');
  }
  exit() { const S = this.g.sim, c = this.who; if (c) { S.drop(c); c.queue = []; c.inside = 0; } this.leave(); audio.play('latch'); this.g.ui(); }
  private leave() { if (!this.room) return; const p = this.g.sim.pilot; if (p) p.room = undefined; const was = this.room.kind; this.room = null; this.fade = 1; this.g.world.leaveRoom(); if (was === 'central') this.g.roomScreens(false); this.seek = 0; }
  /** Quem mais está no prédio agora. */
  mates(): Colonist[] { const S = this.g.sim, b = S.b(this.room?.b); if (!b) return []; const D = ROOMS[this.room!.kind]; return S.s.colonists.filter((o) => o.id !== this.id && (o.id === this.talk?.id || (o.task?.b === b.id && m(o.pos, b.dir) < reachOf(b) + 1 && (o.inside > 0 || ['work', 'rest', 'inspect'].includes(o.anim))) || (o.task?.kind === 'follow' && m(o.pos, b.dir) < reachOf(b) + 7))).slice(0, D.posts.length + 3); }
  private inside(dt: number, x: number, y: number, go: boolean) {
    const q = this.room!, g = this.g, S = g.sim, c = this.who!, D = ROOMS[q.kind], V = g.world.room; if (!V) return; q.t += dt; const busy = !!c.task?.order;
    if (go) { if (busy) { S.drop(c); c.queue = []; } q.spot = null; const a = V.yaw, vx = x * Math.cos(a) - y * Math.sin(a), vz = -y * Math.cos(a) - x * Math.sin(a), sp = this.rush ? 3.1 : 2.2, r = 0.27; let nx = clamp(q.x + vx * sp * dt, -D.w / 2 + r + 0.05, D.w / 2 - r - 0.05), nz = clamp(q.z + vz * sp * dt, -D.d / 2 + r + 0.05, D.d / 2 - r); const hit = (px: number, pz: number) => solidsOf(q.kind, S.b(q.b)).some(([sx, sz, w, d]) => Math.abs(px - sx) < w + r && Math.abs(pz - sz) < d + r); if (hit(nx, nz)) { if (!hit(nx, q.z)) nz = q.z; else if (!hit(q.x, nz)) nx = q.x; else if (!hit(q.x, q.z)) { nx = q.x; nz = q.z; } } q.pace = Math.hypot(nx - q.x, nz - q.z) / Math.max(dt, 1e-4); q.x = nx; q.z = nz; const l = Math.hypot(vx, vz) || 1; q.fx = vx / l; q.fz = vz / l; } else q.pace = 0;
    const sp = q.spot; if (sp && !busy && q.t > 1.6 && sp.act !== 'sit') q.spot = null; const on = sp?.on && busy ? sp.on : null, l: Guest[] = [{ c, x: on ? on[0] : q.x, y: on ? on[1] : 0, z: on ? on[2] : q.z, fx: on ? Math.sin(sp!.lie ?? 0) : sp && !go ? Math.sin(sp.ry) : q.fx, fz: on ? Math.cos(sp!.lie ?? 0) : sp && !go ? Math.cos(sp.ry) : q.fz, anim: go ? 'walk' : sp ? (on ? sp.pose ?? 'idle' : sp.pose === 'down' ? 'idle' : sp.pose ?? 'idle') : 'idle', pace: q.pace }];
    let pal = 0; const here = this.mates(); for (const id of Object.keys(q.seats)) if (!here.some((o) => o.id === id)) delete q.seats[id]; for (const o of here) { if (o.task?.kind === 'follow') { const k = pal++; l.push({ c: o, x: clamp(q.x + 0.9 + k * 0.5, -D.w / 2 + 0.4, D.w / 2 - 0.4), y: 0, z: clamp(q.z + 0.7, -D.d / 2 + 0.4, D.d / 2 - 0.3), fx: -0.8, fz: -0.6, anim: q.pace > 0.3 ? 'walk' : 'idle', pace: q.pace }); continue; } const rest = o.anim === 'rest' || o.inside > 0, used = Object.values(q.seats), fit = (z: (typeof D.posts)[number]) => (rest ? (z.pose === 'down' && !on) || z.pose === 'sit' : z.pose !== 'down'), free = D.posts.map((_, i) => i).filter((i) => !used.includes(i)), k = (q.seats[o.id] ??= free.find((i) => fit(D.posts[i])) ?? free[0] ?? used.length % D.posts.length), po = D.posts[k]; const tk = this.talk?.id === o.id, down = po.pose === 'down' && !tk, up = tk && po.pose === 'down'; l.push({ c: o, x: up ? po.x - Math.sin(po.ry) * 0.9 + Math.cos(po.ry) * 0.95 : po.x, y: tk ? 0 : po.y ?? 0, z: up ? po.z + (po.ry ? 1.15 : 0) : po.z, fx: tk ? q.x - po.x : Math.sin(po.ry), fz: tk ? q.z - po.z : Math.cos(po.ry), anim: tk ? (S.pilot?.says ? 'talk' : 'idle') : down ? 'down' : po.pose, pace: 0 }); }
    const tk = this.talk && l.find((v) => v.c.id === this.talk!.id); V.talk = tk ? { x: (tk.x + q.x) / 2, z: (tk.z + q.z) / 2 } : null; if (tk) { // fica ao lado de quem conversa, para os dois aparecerem
      const ok = (x: number, z: number) => Math.abs(x) < D.w / 2 - 0.35 && z < D.d / 2 - 0.35 && !solidsOf(q.kind, S.b(q.b)).some(([sx, sz, w, d]) => Math.abs(x - sx) < w + 0.27 && Math.abs(z - sz) < d + 0.27), side = q.x < tk.x ? -1 : 1, z = Math.max(tk.z, -D.d / 2 + 0.5), t = [[side, 0.1], [-side, 0.1], [side, 0.55], [-side, 0.55], [side * 0.8, 0.9]].map(([a, b]) => [tk.x + a * 1.05, z + b]).find(([x, y]) => ok(x, y)); if (t) { const k = 1 - Math.exp(-dt * 4); q.x += (t[0] - q.x) * k; q.z += (t[1] - q.z) * k; l[0].x = q.x; l[0].z = q.z; if (Math.hypot(t[0] - q.x, t[1] - q.z) > 0.15) { l[0].anim = 'walk'; l[0].pace = 1.6; } }
      l[0].fx = tk.x - q.x; l[0].fz = tk.z - q.z; }
    g.world.guests = l; g.world.inAt = { x: l[0].x, z: l[0].z };
  }
  private roomActs(): WalkAct[] {
    const q = this.room!, g = this.g, S = g.sim, c = this.who!, D = ROOMS[q.kind], b = S.b(q.b)!, l: (WalkAct & { d: number })[] = [], add = (d: number, a: WalkAct) => l.push({ ...a, d }); if (c.task?.order) return [{ id: 'stop', label: 'Parar', icon: 'x', run: () => this.stop() }];
    for (const p of D.spots) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d > 1.25) continue; const w = p.act === 'job' ? workOf(S, c, b) : null; if (p.act === 'job' && !w) continue; if (p.act === 'stow' && !bagN(c.inv)) continue; add(d, { id: p.id, label: w?.label ?? p.label, icon: w?.icon ?? p.icon, run: () => this.use(p, b) }); }
    for (const o of g.world.guests.slice(1)) { const d = Math.hypot(o.x - q.x, o.z - q.z); if (d < 1.9) add(d * 0.7, { id: 'talk:' + o.c.id, label: `Conversar com ${o.c.name}`, icon: 'chat', run: () => this.startTalk(o.c) }); }
    const dd = Math.hypot(D.w / 2 - 0.5 - q.x, D.d / 2 - 0.75 - q.z); if (dd < 1.5) add(dd + 0.4, { id: 'exit', label: 'Sair', icon: 'door', run: () => this.exit() }); return l.sort((a, z) => a.d - z.d).slice(0, 4);
  }
  /** Usa um lugar da sala. Tudo aqui muda o jogo ou abre a tela que cuida daquilo. */
  private use(p: RoomSpot, b: Building) {
    const g = this.g, S = g.sim, c = this.who!, q = this.room!; q.x = p.x; q.z = p.z; q.spot = p; q.t = 0;
    if (p.act.startsWith('panel:')) { const k = p.act.slice(6) as Panel; audio.play('tick'); if (k === 'wear') g.focusWho = c.id; if (k === 'work') g.workTab = 'bots'; if (k === 'lang') g.insc = null; g.panel = k; return g.ui(); }
    switch (p.act) { case 'sleep': return this.order({ kind: 'care', b: b.id }); case 'eat': return this.eat(); case 'read': return S.s.library.read.length ? this.order({ kind: 'read', b: b.id }) : g.note('A prateleira ainda está vazia'); case 'stow': stow(S, c); audio.play('place'); return g.ui(); case 'job': { const w = workOf(S, c, b); return w ? this.order(w.t) : undefined; } case 'decor': return g.openDecor(b.id); case 'central': return g.openCentral(); case 'album': g.panel = 'family'; audio.play('tick'); return g.ui(); case 'card': return g.selectBuilding(b.id);
      case 'drill': { if (!S.s.rescue.team.includes(c.id)) return g.note(`${c.name} não está na equipe: entre pelo quadro`); const w = whyNoDrill(S, true); if (w) return g.note(w); startDrill(S, true); this.exit(); S.order(c, { kind: 'drill', b: b.id }); return; } }
  }
}
