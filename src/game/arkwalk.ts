import { ARK_ROOMS, ARK_THINGS, type ArkRoom } from '../data/ark';
import { ROOMS } from '../data/rooms';
import { clamp } from '../core/math';
import type { RoomCtx } from '../render/models/rooms';
import type { Guest } from '../render/roomView';
import type { Sim } from '../sim/sim';
import type { Colonist } from '../sim/state';
import { arkHome, doorOpen, goRoom, lightsOn, logEntry, thingsIn, useThing, whyNoDoor } from '../sim/systems/ark';
import { restoration } from '../sim/systems/environment';
import { audio } from '../audio/audio';
import type { Game } from './game';
import type { WalkAct } from './walk';

const LAND = { eden: '#b9824f', nexus: '#7d7462', helios: '#8f7f86', boreas: '#d7e6ee' }, ICON = { light: 'bulb', log: 'log', cell: 'bolt', loot: 'bag', book: 'book', power: 'bolt', helm: 'ark', hatch: 'home', look: 'eye' };
export const arkCtx = (S: Sim, r: ArkRoom): RoomCtx => { const A = S.s.ark; return { fill: [], relics: [], photos: 0, grow: 0, busy: false, seed: 1, ice: false, flag: '', ark: { lit: lightsOn(S, r), main: A.main, took: A.took, open: A.open, end: A.end, land: LAND[S.def.id], green: restoration(S) } }; };
interface Pal { id: string; x: number; z: number; fx: number; fz: number; pace: number }
/** Andar pela nave-mãe. A regra fica em `ark.ts`; aqui só há controle, câmera e o que está aberto na tela. */
export class ArkWalk {
  stick = { x: 0, y: 0 }; rush = false; acts: WalkAct[] = []; x = 0; z = 0; fx = -1; fz = 0; pace = 0; fade = 1; hint = true; /** Papel aberto, quadro de força, comando e mapa. */ read: { title: string; author: string; text: string } | null = null; board = false; helm = false; map = false; say = { text: '', t: 0 };
  private pals: Pal[] = []; private lead = 0; private seek = 0; private foot = 0; private walked = 0;
  constructor(private g: Game) { this.mount('n_eclusa'); }
  get room() { return this.g.sim.s.ark.at as ArkRoom; }
  get who(): Colonist | undefined { const c = this.g.sim.s.ark.crew; return c[this.lead % Math.max(1, c.length)]; }
  /** Algo aberto por cima: ninguém anda. */
  get held() { return !!(this.read || this.board || this.helm || this.map || this.g.confirm || this.g.paused); }
  swap() { const c = this.g.sim.s.ark.crew, p = this.pals[0]; if (c.length < 2 || !p) return; const me = this.who!; this.lead = c.findIndex((o) => o.id === p.id); const q = { x: this.x, z: this.z, fx: this.fx, fz: this.fz }; this.x = p.x; this.z = p.z; this.fx = p.fx; this.fz = p.fz; this.pals = [...this.pals.slice(1), { id: me.id, ...q, pace: 0 }]; audio.play('select'); this.g.ui(); }
  private tell(t: string) { this.say = { text: t, t: clamp(t.length * 0.075, 3, 8) }; }
  /** Lugar e olhar de quem acabou de entrar. */
  private mount(from: ArkRoom) {
    const r = this.room, D = ROOMS[r], w = D.w / 2, d = D.d / 2, k = ARK_ROOMS[from].door; if (r === 'n_eclusa' && from === 'n_eclusa') [this.x, this.z, this.fx, this.fz] = [-w + 1.4, 1.2, 1, 0]; else if (r === 'n_corredor') [this.x, this.z, this.fx, this.fz] = k === 'l' ? [-w + 0.9, 0.55, 1, 0] : k === 'r' ? [w - 0.9, 0.55, -1, 0] : [(k as number) ?? 0, -d + 0.8, 0, 1]; else [this.x, this.z, this.fx, this.fz] = [w - 0.95, d - 0.95, -1, -0.15];
    this.pals = this.g.sim.s.ark.crew.filter((c) => c.id !== this.who?.id).map((c, i) => ({ id: c.id, x: this.x - this.fx * 0.3 + this.fz * (i ? -0.75 : 0.75), z: clamp(this.z - this.fz * 0.3 + this.fx * (i ? -0.7 : 0.7), -d + 0.4, d - 0.35), fx: this.fx, fz: this.fz, pace: 0 })); this.draw(); this.fade = 1; this.seek = 0;
  }
  /** Refaz a sala com a luz e as coisas de agora, sem mexer na câmera. */
  private draw() { const w = this.g.world, V = w.room, r = this.room, keep = V && V.kind === r ? { yaw: V.yaw, tilt: V.tilt, zoom: V.zoom } : null; w.enterRoom(r, arkCtx(this.g.sim, r)); if (keep) Object.assign(w.room!, keep); }
  refresh() { this.draw(); this.seek = 0; }
  end() { this.g.world.leaveRoom(); }
  look(dx: number, dy: number) { this.g.world.room?.look(-dx * 0.6, dy * 0.6); }
  zoom(f: number) { const r = this.g.world.room; if (r) r.zoom = clamp(r.zoom * f, 0.55, 1.2); }
  /** Um passo para trás: fecha o que estiver aberto e, por fim, volta a olhar a vila. */
  back() { if (this.read) this.read = null; else if (this.board) this.board = false; else if (this.helm) this.helm = false; else if (this.map) this.map = false; else return this.g.leaveArk(); audio.play('tick'); this.g.ui(); }
  private hit(x: number, z: number) { return ROOMS[this.room].solid.some(([a, b, w, d]) => Math.abs(x - a) < w + 0.27 && Math.abs(z - b) < d + 0.27); }
  /** Anda o que der, deslizando pelos móveis. */
  private slide(o: { x: number; z: number }, vx: number, vz: number) { const D = ROOMS[this.room]; let x = clamp(o.x + vx, -D.w / 2 + 0.42, D.w / 2 - 0.42), z = clamp(o.z + vz, -D.d / 2 + 0.42, D.d / 2 - 0.27); if (this.hit(x, z)) { if (!this.hit(x, o.z)) z = o.z; else if (!this.hit(o.x, z)) x = o.x; else if (!this.hit(o.x, o.z)) { x = o.x; z = o.z; } } const n = Math.hypot(x - o.x, z - o.z); o.x = x; o.z = z; return n; }

  tick(dt: number, keys: { x: number; y: number; run: boolean; turn: number }) {
    const g = this.g, S = g.sim, A = S.s.ark, V = g.world.room, c = this.who; if (A.ph !== 'in' || !c || !V) return g.leaveArk(); this.fade = Math.max(0, this.fade - dt * 2.2); if (this.say.t > 0) this.say.t -= dt;
    let x = this.held ? 0 : this.stick.x + keys.x, y = this.held ? 0 : this.stick.y + keys.y; const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; } const go = len > 0.12; if (keys.turn && !this.held) this.look(keys.turn * dt * 1.9, 0);
    if (go) { this.hint = false; const a = V.yaw, vx = x * Math.cos(a) - y * Math.sin(a), vz = -y * Math.cos(a) - x * Math.sin(a), sp = (this.rush || keys.run ? 3.4 : 2.3) * dt, l = Math.hypot(vx, vz) || 1; this.pace = this.slide(this, vx * sp, vz * sp) / Math.max(dt, 1e-4); this.fx = vx / l; this.fz = vz / l; this.walked += this.pace * dt; } else this.pace = 0;
    const st = Math.floor(this.walked / 0.72); if (st !== this.foot) { this.foot = st; audio.at('floor', 1); }
    this.pals.forEach((p, i) => { const tx = this.x - this.fx * 0.75 + this.fz * (i ? -0.85 : 0.85), tz = this.z - this.fz * 0.75 + this.fx * (i ? -0.8 : 0.8), dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), far = d > (p.pace > 0 ? 0.35 : 1.0); if (far) { const v = Math.min(d, 2.7 * dt * (d > 2.4 ? 1.5 : 1)); p.pace = this.slide(p, (dx / d) * v, (dz / d) * v) / Math.max(dt, 1e-4); p.fx = dx / d; p.fz = dz / d; if (p.pace < 0.2) p.pace = 0; } else p.pace = 0; });
    const look = this.near(1.2), l: Guest[] = [{ c, x: this.x, y: 0, z: this.z, fx: this.fx, fz: this.fz, anim: go ? 'walk' : this.read || this.board || this.helm || look ? 'inspect' : 'idle', pace: this.pace }]; for (const p of this.pals) { const o = A.crew.find((q) => q.id === p.id); if (o) l.push({ c: o, x: p.x, y: 0, z: p.z, fx: p.fx, fz: p.fz, anim: p.pace > 0 ? 'walk' : 'idle', pace: p.pace }); }
    g.world.guests = l; g.world.inAt = { x: this.x, z: this.z }; this.seek -= dt; if (this.seek <= 0) { this.seek = 0.14; this.acts = this.held ? [] : this.find(); }
  }
  private near(r: number) { return thingsIn(this.g.sim, this.room).find((q) => Math.hypot(q.x - this.x, q.z - this.z) < r); }
  /** O que os ícones flutuantes mostram: no escuro, só o que a lanterna alcança. */
  pins(): { id: string; icon: string; x: number; y: number; z: number; done: boolean }[] {
    const S = this.g.sim, A = S.s.ark, r = this.room, lit = lightsOn(S, r), D = ROOMS[r], l = thingsIn(S, r).filter((q) => q.k === 'light' || lit || Math.hypot(q.x - this.x, q.z - this.z) < 2.6).map((q) => ({ id: q.id, icon: ICON[q.k], x: q.x + Math.sin(q.ry) * 0.5, y: q.k === 'cell' ? 1.35 : 1.75, z: q.z + Math.cos(q.ry) * 0.5, done: q.k === 'log' && A.took.includes(q.id) }));
    if (r !== 'n_corredor') return l; for (const [k, q] of Object.entries(ARK_ROOMS)) if (q.door !== undefined && (lit || Math.hypot((typeof q.door === 'number' ? q.door : q.door === 'l' ? -D.w / 2 : D.w / 2) - this.x, 0) < 2.6)) l.push({ id: k, icon: doorOpen(S, k as ArkRoom) ? q.icon : 'lock', x: typeof q.door === 'number' ? q.door : (q.door === 'l' ? -1 : 1) * (D.w / 2 - 0.25), y: 2.72, z: typeof q.door === 'number' ? -D.d / 2 + 0.2 : 0.55, done: A.seen.includes(k) }); return l;
  }
  private find(): WalkAct[] {
    const S = this.g.sim, A = S.s.ark, r = this.room, D = ROOMS[r], l: (WalkAct & { d: number })[] = [];
    for (const q of thingsIn(S, r)) { const d = Math.hypot(q.x - this.x, q.z - this.z); if (d < 1.25) l.push({ d: d + (q.k === 'log' && A.took.includes(q.id) ? 0.7 : 0), id: q.id, label: q.label, icon: ICON[q.k], run: () => this.use(q.id) }); }
    if (r === 'n_corredor') for (const [k, q] of Object.entries(ARK_ROOMS) as [ArkRoom, (typeof ARK_ROOMS)[ArkRoom]][]) { if (q.door === undefined) continue; const [dx, dz] = typeof q.door === 'number' ? [q.door, -D.d / 2 + 0.6] : [(q.door === 'l' ? -1 : 1) * (D.w / 2 - 0.6), 0.55], d = Math.hypot(dx - this.x, dz - this.z); if (d < 1.15) l.push({ d, id: 'to:' + k, label: doorOpen(S, k) ? q.name : typeof q.cost === 'number' ? `Abrir ${q.name} (${q.cost} ${q.cost > 1 ? 'células' : 'célula'})` : `${q.name}: sem força`, icon: doorOpen(S, k) ? 'door' : 'lock', run: () => this.go(k) }); }
    else { const d = Math.hypot(D.w / 2 - 0.55 - this.x, D.d / 2 - 0.95 - this.z); if (d < 1.4) l.push({ d: d + 0.2, id: 'to:n_corredor', label: 'Corredor central', icon: 'door', run: () => this.go('n_corredor') }); } return l.sort((a, b) => a.d - b.d).slice(0, 3);
  }
  act(i = 0) { if (this.held) return; this.acts[i]?.run(); this.seek = 0; }
  go(k: ArkRoom) { const S = this.g.sim, from = this.room, fresh = !S.s.ark.seen.includes(k), w = goRoom(S, k); if (w) { audio.play('bad'); this.tell(w); return this.g.ui(); } audio.play('latch'); this.mount(from); this.stick.x = this.stick.y = 0; if (fresh) this.tell(ARK_ROOMS[k].dim); this.acts = []; this.g.ui(); }
  private use(id: string) {
    const g = this.g, S = g.sim, q = ARK_THINGS[this.room].find((x) => x.id === id)!; this.x = q.x; this.z = q.z; this.fx = Math.sin(q.ry); this.fz = Math.cos(q.ry);
    if (q.k === 'hatch') { const n = S.s.ark.crew.length; g.confirm = { text: `Voltar para casa agora? ${n > 1 ? 'A equipe desce' : 'A cápsula desce'} com tudo o que juntou. O que foi aberto na nave continua aberto.`, yes: 'Ir para casa', act: () => { arkHome(S); g.leaveArk(); } }; return g.ui(); }
    if (q.k === 'helm') { this.helm = true; audio.play('tick'); return g.ui(); } const r = useThing(S, id); if (!r.ok) return;
    if (q.k === 'log') { this.read = logEntry(S, id); audio.play('tick'); } else if (q.k === 'power') { this.board = true; audio.play('tick'); } else { audio.play(q.k === 'light' ? 'latch' : q.k === 'look' ? 'tick' : q.k === 'cell' ? 'signal' : 'relic'); if (q.k !== 'look') this.refresh(); } if (r.say) this.tell(r.say); g.ui();
  }
  whyNo(k: ArkRoom) { return whyNoDoor(this.g.sim, k); }
}
