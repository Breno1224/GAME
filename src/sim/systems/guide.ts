import { angle, type V3 } from '../../core/math';
import { CHAPTERS, GUIDE, PAGES, type ChapterId, type PageDef } from '../../data/guide';
import { EXTINCT } from '../../data/fossils';
import { LEGENDS } from '../../data/legends';
import type { MultKey } from '../../data/techs';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { rejoice } from './family';
import { hasRelic, addRelic } from './museum';

const memo = new WeakMap<Sim, PageDef[]>();
/** Todas as páginas deste planeta. */
export function pagesOf(sim: Sim, ch?: ChapterId): PageDef[] {
  let l = memo.get(sim); if (!l) {
    l = [...PAGES.filter((p) => !p.only || p.only === sim.def.id), ...LEGENDS.filter((d) => !d.only || d.only === sim.def.id).map((d): PageDef => ({ id: 'l_' + d.id, ch: 'legends', name: d.name, sci: d.title, hint: `Aparece com: ${d.need.charAt(0).toLowerCase()}${d.need.slice(1)}`, facts: d.bond })), ...EXTINCT.map((d): PageDef => ({ id: 'x_' + d.id, ch: 'past', name: d.name, sci: d.desc, hint: 'Junte os ossos, choque o ovo no Viveiro e solte na natureza.', facts: [d.first, d.fact, d.bonus.text + '.'] }))]; memo.set(sim, l);
  } return ch ? l.filter((p) => p.ch === ch) : l;
}
export const pageDef = (sim: Sim, id: string) => pagesOf(sim).find((p) => p.id === id);
export const chapterDone = (sim: Sim, ch: ChapterId) => pagesOf(sim, ch).every((p) => sim.s.guide[p.id]);
export const guideCount = (sim: Sim) => pagesOf(sim).filter((p) => sim.s.guide[p.id]).length;
export function guideMult(sim: Sim, k: MultKey): number { const n = Object.keys(sim.s.guide).length; if (n < 4) return 1; let m = 1; for (const c of CHAPTERS) if (c.bonus.k === k && chapterDone(sim, c.id)) m *= c.bonus.v; return m; }
/** Nota de uma foto: perto e no centro. `off` é a distância até o meio da tela, de 0 a 1. */
export const starsOf = (dist: number, size: number, off: number): number => { const d = dist / Math.max(0.5, size); return off > GUIDE.off || d > GUIDE.near[0] ? 0 : d < GUIDE.near[2] && off < GUIDE.center ? 3 : d < GUIDE.near[1] && off < GUIDE.mid ? 2 : 1; };
/** Guarda a foto se for a primeira ou melhor que a anterior. Devolve o que mudou. */
export function record(sim: Sim, id: string, n: number, img?: string): 'new' | 'better' | null {
  const p = pageDef(sim, id), G = sim.s.guide, old = G[id]; if (!p || n < 1 || (old && old.n >= n && !(old.n === n && !old.img && img))) return null; const ch = CHAPTERS.find((c) => c.id === p.ch)!, was = chapterDone(sim, p.ch); G[id] = { t: old?.t ?? Math.round(sim.s.time), n, img: img ?? old?.img }; if (old) return 'better';
  sim.toast('find', `Guia: ${p.name}`, undefined, 'guide'); sim.once('guide'); sim.bus.emit('guide', { id }); if (!was && chapterDone(sim, p.ch)) { sim.toast('good', `Capítulo completo: ${ch.name}. ${ch.bonus.text}.`, undefined, 'guide'); rejoice(sim, sim.s.colonists, 1); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `completou o capítulo "${ch.name}" do guia` }); sim.once('guide:chapter'); if (CHAPTERS.every((c) => chapterDone(sim, c.id)) && !hasRelic(sim, 'k_guide')) addRelic(sim, 'k_guide'); } return 'new';
}
/** O que há de fotografável no chão perto deste ponto, vindo da própria simulação. Bichos soltos quem informa é o desenho. */
export function* groundSubjects(sim: Sim, at: V3, r: number): Generator<{ id: string; d: V3; up: number; size: number }> {
  const s = sim.s, near = (d: V3) => angle(d, at) * R < r;
  for (const n of s.nodes) if (n.amount > 0 && (n.type === 'tree' || n.type === 'bush') && near(n.dir)) yield { id: n.type, d: n.dir, up: n.type === 'tree' ? 1.8 : 0.5, size: n.type === 'tree' ? 2.4 : 1.2 };
  for (const p of s.plants) if (near(p.d)) yield { id: 'sapling', d: p.d, up: 0.4, size: 1 };
  for (const b of s.buildings) if (b.state === 'active' && near(b.dir)) { if (b.type === 'hive') yield { id: 'hive', d: b.dir, up: 0.8, size: 1.6 }; if (b.type === 'field' && b.stage && b.stage !== 'empty' && (b.stage !== 'growing' || b.cycle > 0.5)) yield { id: 'crop', d: b.dir, up: 0.5, size: 2.6 }; }
  for (const [id, q] of Object.entries(s.deep)) if (id.startsWith('coral') && q.coral > 0.3 && near(q.d)) yield { id: 'coral', d: q.d, up: -1, size: 4 };
}
