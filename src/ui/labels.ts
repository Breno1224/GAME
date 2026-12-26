import { PART, PART_IDS } from '../data/giant';
import type { Game } from '../game/game';
import { tall, type Walk } from '../game/walk';
import { R } from '../sim/planet/planet';
import { BUILDINGS } from '../data/buildings';
import { RESOURCES } from '../data/resources';
import { STATUS } from './text';
import type { V3 } from '../core/math';
import { DISEASE } from '../data/diseases';
import { GROW } from '../data/people';
import { ROBOT, ROBOT_ROLES } from '../data/robots';
import { tutorTarget } from '../game/tutorial';
import { CARGO, JUNK_NAMES } from '../data/orbit';
import type { OrbRef } from '../render/orbitView';
import { satName } from './orbit';
import { LEGEND } from '../data/legends';
import { fallFlow, fallSeen } from '../sim/systems/falls';
import { angle } from '../core/math';
import { arkName, arkThere } from '../sim/systems/ark';
import { stationName } from './works';
import { MOON_SITES } from '../data/moon';
import { HOME, moonName, siteDir } from '../sim/systems/moon';
import { cometName } from '../sim/systems/heavens';
import { taleOf } from '../sim/systems/vaults';
import { deepOf } from '../sim/systems/sub';
import { CONTACTS } from '../data/trade';
import { esc, span } from './text';
import { ROCK } from '../data/asteroids';
import { threatIn } from '../sim/systems/asteroids';
import { LIKE } from '../data/traits';
import { DOMES } from '../data/mooncity';
import { slotDir } from '../sim/systems/mooncity';
import { POLE_NAME } from '../data/poles';
import { poleDir } from '../sim/systems/poles';
import { icon } from './icons';

/** Rótulos que seguem o mundo. DOM direto, reciclado, atualizado a cada quadro sem passar pela interface. */
export class Labels {
  private pool = new Map<string, HTMLElement>(); private used = new Set<string>(); private htm = new WeakMap<HTMLElement, string>();
  constructor(private root: HTMLElement, private g: Game) {}
  private put(key: string, cls: string, html: string, dir: V3, lift: number, o = 1, dy = 0) {
    this.place(key, cls, html, this.g.world.project(dir, lift), o, dy);
  }
  private place(key: string, cls: string, html: string, p: { x: number; y: number; on: boolean }, o = 1, dy = 0) {
    if (!p.on || p.x < -60 || p.y < -40 || p.x > innerWidth + 60 || p.y > innerHeight + 40) return;
    let e = this.pool.get(key); if (!e) { e = document.createElement('div'); this.pool.set(key, e); this.root.appendChild(e); } if (e.className !== cls) e.className = cls; if (this.htm.get(e) !== html) { e.innerHTML = html; this.htm.set(e, html); }
    e.style.transform = `translate3d(${p.x.toFixed(1)}px,${(p.y + dy).toFixed(1)}px,0)`; e.style.opacity = String(o); e.style.display = ''; this.used.add(key);
  }
  /** A pé: nome de quem está perto e uma marca no alvo da ação em destaque. */
  private walk(g: Game, w: Walk) {
    const s = g.sim.s, V = g.world.room, W = g.world.canvas.clientWidth, H = g.world.canvas.clientHeight; if (V) { for (const q of g.world.guests.slice(1)) this.place('c' + q.c.id, `lb who ${w.talk?.id === q.c.id ? 'sel' : ''}`, `<b style="--c:${q.c.look.trim}">${q.c.name}</b>`, V.project(q.x, q.y + (q.anim === 'down' ? 0.75 : q.anim === 'sit' ? 1.35 : 0.35 + 1.65 * tall(q.c)), q.z, W, H), 0.95); return; }
    const me = w.giant ? s.giant.pos : w.who?.pos; if (!me) return; const lim = (w.giant ? 60 : 24) / R; for (const c of s.colonists) { if (c.id === w.id || c.inside > 0) continue; const d = angle(c.pos, me); if (d > lim) continue; const kid = c.grow < GROW, alert = c.crit || c.down > 0 ? '<i class="bad">!</i>' : c.sick ? `<i class="sick" style="background:${DISEASE[c.sick.id].color}">+</i>` : ''; this.put('c' + c.id, `lb who ${w.talk?.id === c.id ? 'sel' : ''}`, `<b style="--c:${c.look.trim}">${c.name}</b>${alert}`, c.pos, 0.3 + 1.75 * tall(c) + (w.giant ? 0.8 : 0), 1 - (d / lim) * 0.6); }
    const a = w.acts[0]; if (a?.dir && !w.talk) this.put('act', 'lb act', '<i></i>', a.dir, a.lift ?? 1.5, 0.95);
  }
  update() {
    const g = this.g, s = g.sim.s, d = g.world.rig.view, now = performance.now(); this.used.clear(); const cine = !!g.intro || (!!g.ending && !g.ending.closed) || g.mode?.k === 'photo';
    if (g.ark) { const w = g.ark, V = g.world.room, W = g.world.canvas.clientWidth, H = g.world.canvas.clientHeight; if (V && !w.held) { for (const q of w.pins()) this.place('p' + q.id, `lb arkp ${q.done ? 'done' : ''} ${w.acts[0]?.id === q.id || w.acts[0]?.id === 'to:' + q.id ? 'sel' : ''}`, `<i>${icon(q.icon, 17)}</i>`, V.project(q.x, q.y, q.z, W, H), 1); for (const q of g.world.guests.slice(1)) this.place('c' + q.c.id, 'lb who', `<b style="--c:${q.c.look.trim}">${q.c.name}</b>`, V.project(q.x, 2.05, q.z, W, H), 0.9); } } else if (g.walk) { if (!s.scene && !s.vaultAt && !g.panel) this.walk(g, g.walk); } else if (!cine && g.onMoon) this.moon(g, s); else if (!cine) {
      // Com muita gente, só aparecem os nomes de quem está perto do centro da vista; alertas aparecem sempre.
      const many = s.colonists.length > 8, t = g.world.rig.target, near = many && d < 60 ? new Set([...s.colonists].filter((c) => c.inside <= 0).sort((a, b) => b.pos.x * t.x + b.pos.y * t.y + b.pos.z * t.z - (a.pos.x * t.x + a.pos.y * t.y + a.pos.z * t.z)).slice(0, 9).map((c) => c.id)) : null;
      for (const c of s.colonists) {
        const sel = g.colonists.has(c.id), low = Math.min(...Object.values(c.needs)), alert = c.down > 0 ? '<i class="bad">inconsciente</i>' : c.sick ? `<i class="sick" style="background:${DISEASE[c.sick.id].color}">+</i>` : low < 16 ? '<i class="bad">!</i>' : '';
        const name = sel || (many ? near?.has(c.id) : d < 150); if (!name && !(alert && d < 150)) continue; const kid = c.grow < GROW;
        this.put('c' + c.id, `lb who ${sel ? 'sel' : ''} ${kid ? 'kid' : ''}`, `${name ? `<b style="--c:${c.look.trim}">${c.name}</b>` : ''}${alert}`, c.pos, 0.55 + 2.3 * (kid ? 0.35 + 0.65 * (c.grow / GROW) : 1), d > 110 ? 0.85 : 1);
      }
      // Conversas: um balão com o assunto sobre quem está falando.
      if (d < 75) for (const c of s.colonists) { const k = c.task; if (k?.kind === 'chat' && k.phase === 1 && k.topic && c.anim === 'talk') this.put('t' + c.id, 'lb talk', icon(LIKE[k.topic as keyof typeof LIKE]?.icon ?? 'chat', 17), c.pos, 3.5, 0.95); }
      for (const r of s.robots) { const sel = g.thing?.k === 'robot' && g.thing.id === r.id; if (sel || d < 46) this.put('c' + r.id, `lb who bot ${sel ? 'sel' : ''}`, `<b style="--c:${ROBOT_ROLES[r.mode].color}">${r.name}</b>${r.bat < ROBOT.low ? '<i class="bad">⚡︎</i>' : ''}`, r.pos, 1.7, 0.92); }
      for (const b of s.boats) { const sel = g.thing?.k === 'boat' && g.thing.id === b.id; if (sel || d < 90) this.put('o' + b.id, `lb who bot ${sel ? 'sel' : ''}`, `<b style="--c:#8fd3ff">${b.name}</b>`, b.pos, 3.4, 0.92); }
      for (const l of s.legends) { const sel = g.thing?.k === 'legend' && g.thing.id === l.id, D = LEGEND[l.id], at = g.world.legends.at(l.id); if (at && (sel || d < 190)) { const p = g.world.projectAt(at); this.place('L' + l.id, `lb who leg ${sel ? 'sel' : ''}`, `<b style="--c:${D.color}">${D.name}</b>`, p, 0.95, D.realm === 'land' ? -Math.min(120, 4200 / d) : -Math.min(70, 2000 / d)); } }
      for (const b of s.balloons) { const v = g.world.balloons.list.get(b.id), sel = g.thing?.k === 'balloon' && g.thing.id === b.id; if (v && (sel || (d < 130 && b.phase !== 'dock'))) this.place('B' + b.id, `lb who bot ${sel ? 'sel' : ''}`, `<b style="--c:#ffb38a">${b.name}</b>`, g.world.projectAt(v.o.position), 0.95, 16); }
      if (d < 150) for (const f of g.sim.planet.falls) { const sel = g.thing?.k === 'fall' && g.thing.id === f.i, seek = g.mode?.k === 'build' && g.mode.type === 'hydro'; if (fallSeen(g.sim, f) && (sel || seek || (d < 95 && fallFlow(g.sim, f) > 0.1 && !g.mode && angle(f.lip, t) * 150 < 45))) this.put('w' + f.i, `lb poi done fallb ${sel || seek ? 'sel' : ''}`, `<b>${f.name}</b>`, f.lip, 3.2, 0.95); }
      if (d < 260 && ((g.mode?.k === 'build' && g.mode.type === 'cableStation') || (g.building !== null && g.sim.b(g.building)?.type === 'cableStation'))) for (const b of s.buildings) if (b.type === 'cableStation') this.put('k' + b.id, `lb who bot ${b.id === g.building ? 'sel' : ''}`, `<b style="--c:#ff8a70">${stationName(b)}</b>`, b.dir, 6.4);
      if (d < 330) { g.sim.isles.forEach((q, i) => { const o = s.isles[i]; if (o && g.sim.explored[g.sim.planet.grid.cellAt(q.shore)] && (d < 170 || (g.thing?.k === 'isle' && g.thing.id === i))) this.put('i' + i, `lb poi ${o.done ? 'done' : 'known'} ${g.thing?.k === 'isle' && g.thing.id === i ? 'sel' : ''}`, `<b>${o.done ? q.def.name : 'Ilha sem nome'}</b>`, q.center, 6); }); s.volcanoes.forEach((v, i) => { if (g.sim.explored[g.sim.planet.grid.cellAt(v.d)]) this.put('v' + i, `lb poi volc ${g.thing?.k === 'volcano' && g.thing.id === i ? 'sel' : ''}`, `<b>${v.name}</b>`, v.d, 7); }); }
      if (g.world.orbit.shown) {
        const O = s.orbit, sky = (key: string, ref: OrbRef, n: string, c: string, sel: boolean) => { const at = g.world.orbit.at(ref); if (!at) return; const p = g.world.projectAt(at); this.place(key, `lb who bot sky ${sel ? 'sel' : ''}`, `<b style="--c:${c}">${n}</b>`, p, 0.95, -14); }, on = (r: OrbRef) => g.thing?.k === r.k && g.thing.id === r.id;
        for (const x of O.sats) { const r: OrbRef = { k: 'sat', id: x.id }; sky('s' + x.id, r, satName(x), CARGO[x.k].color, on(r)); }
        if (g.world.orbit.at({ k: 'ark', id: 0 }) && arkThere(g.sim)) sky('ark', { k: 'ark', id: 0 }, `Nave-mãe ${arkName(g.sim)}`, '#e7c9ff', on({ k: 'ark', id: 0 })); if (O.station) sky('station', { k: 'station', id: 0 }, O.station.name, '#ffffff', on({ k: 'station', id: 0 }));
        if (g.thing?.k === 'junk') { const j = O.junk.find((q) => q.id === g.thing!.id); if (j) sky('junk', { k: 'junk', id: j.id }, JUNK_NAMES[j.kind], '#c3cdd0', true); }
      }
      const on = (k: string, id: string | number) => g.thing?.k === k && g.thing.id === id;
      // Asteroides: os nossos e os de passagem só com nome lá em cima; o que vai cair, sempre.
      { const A = s.asters, up = g.world.orbit.shown, name = (key: string, ref: OrbRef, n: string, c: string) => { const at = g.world.orbit.at(ref); if (at) this.place(key, `lb who bot sky ${on(ref.k, ref.id) ? 'sel' : ''}`, `<b style="--c:${c}">${n}</b>`, g.world.projectAt(at), 0.95, -16); };
        if (up) for (const p of A.pass) name('R' + p.id, { k: 'rock', id: p.id }, p.name, ROCK[p.kind].glow ?? '#d8c3b4'); for (const h of A.held) if (up || on('rock', h.id)) name('R' + h.id, { k: 'rock', id: h.id }, h.name, ROCK[h.kind].glow ?? '#ffcf9a'); if (A.claw && (on('claw', 0) || (up && (A.claw.ph !== 'home' || !A.held.length)))) name('RC', { k: 'claw', id: 0 }, 'Garra', '#ffb35c');
        if (A.threat) { const left = threatIn(g.sim); name('RT', { k: 'rock', id: A.threat.id }, A.threat.name, '#ff8a6a'); if (d < 330) this.put('RG', 'lb poi volc', `<b>${icon('asteroid', 14)}Impacto em ${span(left)}</b>`, A.threat.d, 2); } }
      for (const v of s.vaults) if (v.known && (d < 150 || on('vault', v.id)) && (v.open < 2 || d < 70)) this.put('u' + v.id, `lb poi ${v.open >= 2 ? 'done' : 'known'} ${on('vault', v.id) ? 'sel' : ''}`, `<b>${taleOf(g.sim, v.id).name}</b>`, v.d, 6);
      if (g.thing?.k === 'deep') { const q = deepOf(g.sim, g.thing.id); if (q) this.put('q' + q.def.id, 'lb poi known sel', `<b>${q.def.name}</b>`, q.d, 1); }
      for (const q of s.springs) if (q.known && (d < 120 || on('spring', q.id)) && !(g.mode && g.mode.k !== 'build')) this.put('y' + q.id, `lb poi done ${on('spring', q.id) ? 'sel' : ''}`, `<b>${q.name}</b>`, q.d, 3, 0.92);
      for (const q of s.fossils.sites) if (q.known && q.left > 0 && d < 210) this.put('x' + q.id, `lb poi known bonep ${on('dig', q.id) ? 'sel' : ''}`, `<b>${icon('bone', 14)}${d < 120 ? 'Fósseis' : ''}</b>`, q.d, 2.6, 0.95);
      for (const q of s.lang.stones) if (q.known && !s.lang.read.includes(q.id) && d < 190) this.put('w' + q.id, `lb poi known bonep ${on('stone', q.id) ? 'sel' : ''}`, `<b>${icon('glyph', 14)}${d < 100 ? (s.lang.copied.includes(q.id) ? 'Copiada' : 'Pedra escrita') : ''}</b>`, q.d, 3.4, 0.95);
      for (const q of s.library.chests) if (q.known && !q.open && d < 190) this.put('k' + q.id, `lb poi known bonep ${on('chest', q.id) ? 'sel' : ''}`, `<b>${icon('book', 14)}${d < 100 ? 'Baú' : ''}</b>`, q.d, 1.8, 0.95); if (s.sundial.known && s.sundial.d && (d < 170 || on('dial', 0))) this.put('dial', `lb poi ${s.sundial.locks >= 3 ? 'done' : 'known'} ${on('dial', 0) ? 'sel' : ''}`, '<b>Relógio de sol</b>', s.sundial.d, 4.4);
      { const G = s.giant; if (G.known && G.d) { if (G.ph === 'awake') { if (d < 170 || on('giant', 'body')) this.put('giant', `lb who bot ${on('giant', 'body') ? 'sel' : ''}`, `<b style="--c:#9ff4e6">${esc(G.name)}</b>${G.q < 18 ? '<i class="bad">!</i>' : ''}`, G.pos, G.act === 'sit' ? 9.6 : 13.6, 0.95); } else { if (d < 260) this.put('giant', `lb poi known ${on('giant', 'body') ? 'sel' : ''}`, '<b>Gigante adormecido</b>', G.d, 7); for (const id of PART_IDS) { const p = G.parts[id]; if (p && (p.st === 1 || p.st === 2) && d < 260) this.put('gp' + id, `lb poi known ${on('giant', id) ? 'sel' : ''}`, `<b>${PART[id].name}</b>`, p.d, 2.6, 0.95); } } } }
      const J = s.jeep; if (J && J.ph !== 'build' && (J.ph !== 'dock' ? d < 460 : d < 70 || on('jeep', 0))) this.put('jeep', `lb who bot ${on('jeep', 0) ? 'sel' : ''}`, `<b style="--c:#ff9a4a">${J.name}</b>${J.ph === 'ask' ? '<i class="bad">?</i>' : ''}`, J.pos, 3, 0.95);
      if (d > 90 && d < 480) for (const k of ['n', 's'] as const) if (s.poles[k]) this.put('pole' + k, 'lb poi done', `<b>${POLE_NAME[k]}</b>`, poleDir(k), 5, 0.9);
      const u = s.sub; if (u && u.ph !== 'build' && (d < 90 || on('sub', 0))) this.put('sub', `lb who bot ${on('sub', 0) ? 'sel' : ''}`, `<b style="--c:#ffd166">${u.name}</b>`, u.pos, 2.4, 0.92);
      for (const x of s.trade.ships) if (x.dir && x.ph === 'here' && d < 130) this.put('h' + x.id, `lb who bot ${on('ship', x.id) ? 'sel' : ''}`, `<b style="--c:${CONTACTS[x.who].color}">Cargueiro de ${g.sim.homeName(x.who)}</b>`, x.dir, 6.6, 0.92);
      if (g.world.comet.shown && (d > 300 || on('comet', 0))) this.place('comet', `lb who bot sky ${on('comet', 0) ? 'sel' : ''}`, `<b style="--c:#c9e6ff">${esc(cometName(g.sim))}</b>`, g.world.projectAt(g.world.comet.pos), 0.95, 22);
      if (g.world.moon.fade > 0.5 && (d > 300 || on('moon', 'all'))) this.place('moon', `lb who bot sky ${on('moon', 'all') ? 'sel' : ''}`, `<b style="--c:#f3ead6">${esc(moonName(g.sim))}</b>`, g.world.projectAt(g.world.moon.pos), 0.95, 0);
      const hint = tutorTarget(g); if (hint) this.put('guide', 'lb hint', `<b>${hint.text}</b>`, hint.dir, 1.6);
      if (d < 135) for (const b of s.buildings) {
        const def = BUILDINGS[b.type], st = STATUS[b.status], need = b.state === 'site' ? b : b.up;
        if (need) { const keys = Object.entries(need.cost), n = keys.reduce((a, [, x]) => a + x!, 0), got = Object.values(need.got).reduce((a, x) => a + (x ?? 0), 0), full = got >= n; this.put('b' + b.id, 'lb site', `<span class="pbar"><i style="width:${((full ? need.progress : got / Math.max(1, n)) * 100).toFixed(0)}%" class="${full ? 'w' : ''}"></i></span><small>${full ? 'obra' : 'materiais'} ${full ? Math.round(need.progress * 100) + '%' : `${got}/${n}`}</small>`, b.dir, def.height + 0.8); }
        else if (b.state === 'active' && (st.c === 'bad' || (st.c === 'warn' && b.status !== 'noStaff' && b.status !== 'cond'))) this.put('b' + b.id, `lb st ${st.c}`, `<span title="${st.t}">${b.status === 'noPower' ? '⚡︎' : b.status === 'full' ? '▣' : b.status === 'noInput' ? '⋯' : '!'}</span>`, b.dir, def.height + 1.1, d > 90 ? 0.7 : 1);
      }
      for (const p of g.sim.planet.pois) { const st = s.pois[p.def.id]; if (!st || st === 'hidden' || (st === 'done' && d > 60)) continue; if (d > 330) continue; this.put('p' + p.def.id, `lb poi ${st} ${g.poi === p.def.id ? 'sel' : ''}`, `<b>${st === 'signal' ? 'Sinal desconhecido' : p.def.name}</b>`, p.dir, 9); }
    }
    for (const f of g.floaters) { const k = (now - f.born) / 1500; this.put('f' + f.id, 'lb fl', `<span style="color:${f.res ? RESOURCES[f.res].color : '#fff'}">${f.text}</span> ${f.res ? RESOURCES[f.res].name.toLowerCase() : ''}`, f.dir, 2.2, 1 - k * k, -k * 34); }
    g.pings.forEach((p, i) => this.put('g' + i, 'lb ping', `<i style="border-color:${p.c}"></i>`, p.dir, 0.2, 1 - p.t / 0.9));
    for (const [k, e] of this.pool) if (!this.used.has(k)) { if (/^[fg]/.test(k)) { e.remove(); this.pool.delete(k); } else e.style.display = 'none'; }
  }
  /** Na lua só valem os lugares, a base e quem está lá. */
  private moon(g: Game, s: Game['sim']['s']) {
    const M = s.moon, w = g.world.moon, on = (id: string) => g.thing?.k === 'moon' && g.thing.id === id; if (g.gazing) return;
    for (const q of MOON_SITES) if (!M.done.includes(q.id) || on('site:' + q.id)) this.place('m' + q.id, `lb poi known ${on('site:' + q.id) ? 'sel' : ''}`, `<b>${q.name}</b>${M.left[q.id] !== undefined ? `<small>${Math.ceil(M.left[q.id])}</small>` : ''}`, g.world.projectAt(w.world(siteDir(q), 3)), 0.95);
    if (M.landed) this.place('mhome', `lb poi done ${on('home') ? 'sel' : ''}`, '<b>Base lunar</b>', g.world.projectAt(w.world(HOME, 6)), 0.95);
    M.city.slots.forEach((q, i) => { if ((q || M.city.kits > 0) && (q ? q.p < 1 || on('slot:' + i) : true)) this.place('mc' + i, `lb poi ${q ? 'done' : 'known'} ${on('slot:' + i) ? 'sel' : ''}`, q ? `<b>${DOMES[q.k].name}</b>${q.p < 1 ? `<small>${Math.round(q.p * 100)}%</small>` : ''}` : '<b>+</b>', g.world.projectAt(w.world(slotDir(i), q ? 4.4 : 0.8)), 0.95); });
    for (const m of M.men) { const c = M.crew.find((x) => x.id === m.id); if (c) this.place('mm' + m.id, `lb who ${on('man:' + m.id) ? 'sel' : ''}`, `<b style="--c:${c.look.trim}">${c.name}</b>`, g.world.projectAt(w.world(m.d, 3.1)), 1); }
  }
  dispose() { for (const e of this.pool.values()) e.remove(); this.pool.clear(); }
}
