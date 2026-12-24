import type { Game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { RESOURCES } from '../data/resources';
import { STATUS } from './text';
import type { V3 } from '../core/math';

/** Rótulos que seguem o mundo. DOM direto, reciclado, atualizado a cada quadro sem passar pela interface. */
export class Labels {
  private pool = new Map<string, HTMLElement>(); private used = new Set<string>(); private htm = new WeakMap<HTMLElement, string>();
  constructor(private root: HTMLElement, private g: Game) {}
  private put(key: string, cls: string, html: string, dir: V3, lift: number, o = 1, dy = 0) {
    const p = this.g.world.project(dir, lift); if (!p.on || p.x < -60 || p.y < -40 || p.x > innerWidth + 60 || p.y > innerHeight + 40) return;
    let e = this.pool.get(key); if (!e) { e = document.createElement('div'); this.pool.set(key, e); this.root.appendChild(e); } if (e.className !== cls) e.className = cls; if (this.htm.get(e) !== html) { e.innerHTML = html; this.htm.set(e, html); }
    e.style.transform = `translate3d(${p.x.toFixed(1)}px,${(p.y + dy).toFixed(1)}px,0)`; e.style.opacity = String(o); e.style.display = ''; this.used.add(key);
  }
  update() {
    const g = this.g, s = g.sim.s, d = g.world.rig.dist, now = performance.now(); this.used.clear(); const cine = !!g.intro || (!!g.ending && !g.ending.closed);
    if (!cine) {
      for (const c of s.colonists) { const sel = g.colonists.has(c.id), low = Math.min(...Object.values(c.needs)); if (d < 150 || sel) this.put('c' + c.id, `lb who ${c.id} ${sel ? 'sel' : ''}`, `<b>${c.name}</b>${c.down > 0 ? '<i class="bad">inconsciente</i>' : low < 16 ? '<i class="bad">!</i>' : ''}`, c.pos, 2.9, d > 110 ? 0.85 : 1); }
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
  dispose() { for (const e of this.pool.values()) e.remove(); this.pool.clear(); }
}
