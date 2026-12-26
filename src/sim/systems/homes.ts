
import { angle } from '../../core/math';
import { hash01 } from '../../core/rng';
import { ARTS, ART_COST, ART_OF, FLOOR_COST, FURN, FURN_OF, HOMES, HUES, HUE_LOVE, LAMP_COST, MEH, PAINT_COST, RUG_COST, YUCK, type FurnId, type HueId } from '../../data/homes';
import type { Bag } from '../../data/resources';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, HomeDecor, HomesS } from '../state';
import { cheer } from './family';
import { bedsOf, isKid, stage } from './population';

/** Cada pessoa tem uma casa, e cada casa tem a cara (ou não) de quem mora nela. */
export const blankHomes = (): HomesS => ({ list: [], next: 0, n: 0, made: 0 });
export const plainDecor = (): HomeDecor => ({ wall: 'sand', front: 'sand', floor: 'oak', rug: 'brick', lamp: 'pendant', a: 'plant', b: null, art: ['album', null, null], own: ['wall:sand', 'front:sand', 'floor:oak', 'rug:brick', 'rug:none', 'lamp:pendant', 'furn:plant', 'art:album'] });
export const decorOf = (b: Building): HomeDecor => b.decor ?? plainDecor();
export const isHome = (b: Building) => b.type === 'capsule' || b.type === 'shelter' || b.type === 'home';
export const dwellers = (sim: Sim, b: Building) => sim.s.colonists.filter((c) => c.home === b.id);
export const homeOf = (sim: Sim, c: Colonist) => (c.home === undefined ? undefined : sim.b(c.home));
const num = (id: string) => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973; return h; };
/** Cor preferida: nasce com a pessoa. */
export const hueOf = (c: Colonist): HueId => HUES[1 + Math.floor(hash01(num(c.id), 41) * (HUES.length - 1)) % (HUES.length - 1)].id;

/** O que muda em uma casa: qual gaveta e qual opção. */
export type Slot = 'wall' | 'front' | 'floor' | 'rug' | 'lamp' | 'a' | 'b' | 'art0' | 'art1' | 'art2';
export const ownKey = (s: Slot, id: string) => `${s === 'a' || s === 'b' ? 'furn' : s.startsWith('art') ? 'art' : s}:${id}`;
export const nowIn = (d: HomeDecor, s: Slot): string | null => (s.startsWith('art') ? d.art[+s[3]] : d[s as 'wall']);
export const owns = (d: HomeDecor, s: Slot, id: string | null) => id === null || d.own.includes(ownKey(s, id));
export const priceOf = (s: Slot, id: string): Bag => (s === 'a' || s === 'b' ? FURN_OF[id as FurnId].cost : s.startsWith('art') ? ART_COST : s === 'lamp' ? LAMP_COST : s === 'rug' ? RUG_COST : s === 'floor' ? FLOOR_COST : PAINT_COST);
/** Como a casa ficaria, sem mexer nela. O mesmo móvel ou quadro troca de lugar em vez de se repetir. */
export function withPick(d: HomeDecor, s: Slot, id: string | null): HomeDecor {
  const o: HomeDecor = { ...d, art: [...d.art], own: d.own };
  if (s.startsWith('art')) { const i = +s[3], j = id ? o.art.indexOf(id) : -1; if (j >= 0) o.art[j] = o.art[i]; o.art[i] = id; }
  else if (s === 'a' || s === 'b') { const t = s === 'a' ? 'b' : 'a'; if (id && o[t] === id) o[t] = o[s]; o[s] = id as FurnId | null; } else (o as unknown as Record<string, string>)[s] = id!;
  return o;
}
/** O quanto a pessoa gosta de um detalhe: de −1 a 2. */
export function tasteOf(c: Colonist, s: Slot, id: string | null): number {
  if (id === null) return 0; if (s === 'wall' || s === 'front') return id === hueOf(c) ? 1.4 : 0; const L = c.soul; if (s === 'a' || s === 'b') { const f = FURN_OF[id as FurnId]; return f.kid && isKid(c) ? 2 : !L ? 0.4 : f.likes.includes(L.like) ? 2 : f.likes.includes(L.not) ? -1 : id === 'plant' ? 0.1 : 0.4; }
  if (s.startsWith('art')) { if (id === 'album') return 0.5; const a = ART_OF[id]; return !L || !a ? 0.2 : a.likes.includes(L.like) ? 1.4 : a.likes.includes(L.not) ? -0.8 : 0.25; } return (s === 'rug' && id !== 'brick' && id !== 'none') || (s === 'lamp' && id !== 'pendant') || (s === 'floor' && id !== 'oak') ? 0.25 : 0;
}
const SLOTS: Slot[] = ['wall', 'front', 'floor', 'rug', 'lamp', 'a', 'b', 'art0', 'art1', 'art2'];
/** De −0,3 (preferia dormir fora) a 1 (a casa dos sonhos). */
export function charmFor(c: Colonist, b: Building, d = decorOf(b)): number { let n = -0.6; for (const s of SLOTS) n += tasteOf(c, s, nowIn(d, s)); return Math.max(-0.3, Math.min(1, n / 5)); }
export const homeCharm = (sim: Sim, c: Colonist) => { const b = homeOf(sim, c); return b ? charmFor(c, b) : 0; };
export const homeWork = (sim: Sim, c: Colonist) => { const b = c.home === undefined ? undefined : sim.b(c.home); return b?.decor ? 1 + HOMES.work * Math.max(0, charmFor(c, b)) : 1; };
export const homeRest = (c: Colonist, b: Building) => (c.home === b.id && b.decor ? 1 + HOMES.rest * charmFor(c, b) : 1);
export interface React { c: Colonist; v: -1 | 0 | 1; say: string }
/** O que cada morador diz de uma mudança. */
export function reactions(sim: Sim, b: Building, s: Slot, id: string | null): React[] {
  return dwellers(sim, b).filter((c) => stage(c) !== 'baby').map((c) => { const n = tasteOf(c, s, id), k = num(c.id) + num(id ?? 'x'); return n > 1 ? { c, v: 1, say: s === 'wall' || s === 'front' ? HUE_LOVE : s === 'a' || s === 'b' ? FURN_OF[id as FurnId].love : ART_OF[id!]?.love ?? MEH[1] } : n < 0 ? { c, v: -1, say: YUCK[k % YUCK.length] } : { c, v: 0, say: MEH[k % MEH.length] }; });
}
export function whyNoPick(sim: Sim, b: Building, s: Slot, id: string | null): string | null { if (!isHome(b) || b.state !== 'active') return 'A casa precisa estar pronta'; const d = decorOf(b); if (nowIn(d, s) === id) return 'Já está assim'; return owns(d, s, id) || sim.has(priceOf(s, id!)) ? null : 'Faltam materiais'; }
/** Coloca de verdade: paga na primeira vez e guarda para trocar de graça depois. */
export function decorate(sim: Sim, b: Building, s: Slot, id: string | null): React[] | null {
  if (whyNoPick(sim, b, s, id)) return null; const d = decorOf(b), was = new Map(dwellers(sim, b).map((c) => [c.id, charmFor(c, b)])), mine = owns(d, s, id); if (!mine) sim.pay(priceOf(s, id!));
  b.decor = withPick(d, s, id); if (!mine) b.decor.own = [...d.own, ownKey(s, id!)]; const H = sim.s.homes, r = reactions(sim, b, s, id); if (!mine) H.made++; sim.once('decor:home');
  for (const w of [...H.list]) if (w.b === b.id && nowIn(b.decor, w.s) === w.id) { H.list = H.list.filter((x) => x !== w); H.n++; const c = sim.s.colonists.find((x) => x.id === w.who); if (c) { cheer(sim, c, HOMES.joy); sim.toast('good', `${c.name} ganhou o que tinha pedido para a casa`, b.dir, 'sofa'); if (H.n === 3) sim.once('decor:3'); } }
  for (const c of dwellers(sim, b)) if (charmFor(c, b) > 0.75 && (was.get(c.id) ?? 0) <= 0.75) sim.toast('good', `${c.name} agora mora na casa dos sonhos`, b.dir, 'heart'); return r;
}
/** Quem ainda não tem casa ganha uma: perto da família, onde houver cama. */
export function settleIn(sim: Sim) {
  const s = sim.s, left = new Map<number, number>(); for (const b of s.buildings) if (isHome(b)) { const n = bedsOf(b); if (n > 0) left.set(b.id, n); }
  for (const c of s.colonists) if (c.home !== undefined) { const n = left.get(c.home); if (n === undefined || n <= 0) c.home = undefined; else left.set(c.home, n - 1); }
  if (!left.size) return; const kin = (a: Colonist, b: Colonist) => a.partner === b.id || !!a.parents?.includes(b.id) || !!b.parents?.includes(a.id);
  for (const c of s.colonists) { if (c.home !== undefined) continue; const f = s.colonists.find((o) => o !== c && o.home !== undefined && kin(c, o) && (left.get(o.home) ?? 0) > 0); let id = f?.home, bs = -1; if (id === undefined) for (const [k, n] of left) { const b = sim.b(k)!, v = n > 0 ? (b.type === 'home' ? 3 : b.type === 'shelter' ? 2 : 1) + n * 0.01 : -1; if (v > bs) { bs = v; id = k; } } if (id === undefined || (left.get(id) ?? 0) <= 0) continue; c.home = id; left.set(id, left.get(id)! - 1); }
  // A família se reúne quando sobra cama: quem mora longe do par se muda para perto.
  for (const c of s.colonists) { const o = c.partner ? s.colonists.find((x) => x.id === c.partner) : isKid(c) ? s.colonists.find((x) => c.parents?.includes(x.id)) : undefined; if (!o || o.home === undefined || o.home === c.home || (left.get(o.home) ?? 0) <= 0) continue; if (c.home !== undefined) left.set(c.home, (left.get(c.home) ?? 0) + 1); c.home = o.home; left.set(o.home, left.get(o.home)! - 1); }
}
/** Um pedido do que a pessoa mais gosta e ainda não tem em casa. */
export function wishFor(sim: Sim, c: Colonist): { s: Slot; id: string } | null {
  const b = homeOf(sim, c), L = c.soul; if (!b || !L || stage(c) === 'baby') return null; const d = decorOf(b), f = isKid(c) && d.a !== 'toys' && d.b !== 'toys' ? FURN_OF.toys : FURN.find((x) => x.likes.includes(L.like) && x.id !== d.a && x.id !== d.b), a = ARTS.find((x) => x.likes.includes(L.like) && !d.art.includes(x.id));
  const l: { s: Slot; id: string }[] = []; if (f && ![d.a, d.b].some((x) => x && FURN_OF[x].likes.includes(L.like))) l.push({ s: d.b === null ? 'b' : 'a', id: f.id }); if (a) l.push({ s: d.art[1] === null ? 'art1' : d.art[2] === null ? 'art2' : 'art0', id: a.id }); if (d.wall !== hueOf(c) && !dwellers(sim, b).some((o) => o !== c && d.wall === hueOf(o))) l.push({ s: 'wall', id: hueOf(c) });
  return l.length ? l[Math.floor(hash01(num(c.id) + sim.s.homes.n, sim.day) * l.length) % l.length] : null;
}
const tick = new WeakMap<Sim, number>();
export function updateHomes(sim: Sim, dt: number) {
  const s = sim.s, H = s.homes, t = (tick.get(sim) ?? 0) - dt; tick.set(sim, t); if (t > 0) return; tick.set(sim, 3); settleIn(sim);
  H.list = H.list.filter((w) => { const c = s.colonists.find((x) => x.id === w.who), b = sim.b(w.b); return !!c && !!b && c.home === w.b; }); if (sim.day < HOMES.from) return; if (!H.next) { H.next = s.time + 160; return; } if (s.time < H.next) return;
  H.next = s.time + (HOMES.every[0] + hash01(H.n + sim.day, 5) * (HOMES.every[1] - HOMES.every[0])) * 480; if (H.list.length >= HOMES.max) return; const l = s.colonists.filter((c) => c.home !== undefined && !H.list.some((w) => w.who === c.id)); if (!l.length) return;
  const c = l[Math.floor(hash01(sim.def.gen.seed + H.n, sim.day) * l.length) % l.length], w = wishFor(sim, c); if (!w) return; H.list.push({ who: c.id, b: c.home!, ...w, t: s.time }); sim.once('wish:home');
}
/** Cada morador puxa um canto da casa para o próprio gosto, enquanto houver material. Devolve quantas coisas mudaram. */
export function letThem(sim: Sim, b: Building): number {
  const l = dwellers(sim, b).filter((c) => stage(c) !== 'baby'); let n = 0; if (!l.length) return 0; const go = (s: Slot, id: string | null | undefined) => { if (id && nowIn(decorOf(b), s) !== id && decorate(sim, b, s, id)) n++; };
  const spots: Slot[] = ['a', 'b'], arts: Slot[] = ['art1', 'art2', 'art0'], used = new Set<string>(); go('wall', hueOf(l[0])); if (b.type === 'home') go('front', hueOf(l[l.length - 1]));
  l.forEach((c, i) => { const d = decorOf(b); if (i < 2) { const f = isKid(c) && !used.has('toys') ? FURN_OF.toys : FURN.find((x) => c.soul && x.likes.includes(c.soul.like) && !used.has(x.id)); if (f) { used.add(f.id); if (d.a === f.id || d.b === f.id) return; go(spots[i], f.id); } } const a = ARTS.find((x) => c.soul && x.likes.includes(c.soul.like) && !used.has(x.id)); if (a && i < 3) { used.add(a.id); if (!decorOf(b).art.includes(a.id)) go(arts[i], a.id); } }); return n;
}
/** Casa do gosto de todos acalma os ânimos. */
export const homeCalm = (sim: Sim, a: Colonist, b: Colonist) => (a.home !== undefined && a.home === b.home ? HOMES.calm * Math.max(0, Math.min(homeCharm(sim, a), homeCharm(sim, b))) : 0);
/** Chão ocupado pelos móveis de canto: centro e meia largura. */
export const decorSolids = (d: HomeDecor): [number, number, number, number][] => [...(d.a ? [[3.42, 0.2, 0.32, d.a === 'plant' || d.a === 'globe' ? 0.35 : 0.62] as [number, number, number, number]] : []), ...(d.b ? [[-3.42, 2.06, 0.32, d.b === 'plant' || d.b === 'globe' ? 0.35 : 0.62] as [number, number, number, number]] : [])];
/** Casa mais perto de um ponto, para achar pelo mapa. */
export const nearHome = (sim: Sim, d: { x: number; y: number; z: number }) => sim.s.buildings.filter((b) => isHome(b) && b.state === 'active').sort((p, q) => angle(p.dir, d) * R - angle(q.dir, d) * R)[0];
