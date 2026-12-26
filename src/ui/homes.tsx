import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { ARTS, ART_OF, FLOORS_IN, FURN, FURN_OF, HUES, LAMPS_IN, RUGS, type FurnId } from '../data/homes';
import { LIKE } from '../data/traits';
import type { Building, Colonist, HomeDecor } from '../sim/state';
import { charmFor, decorOf, decorate, dwellers, hueOf, isHome, letThem, nowIn, owns, priceOf, tasteOf, withPick, type Slot } from '../sim/systems/homes';
import { bedsOf, stage } from '../sim/systems/population';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Cost, Ic, Portrait } from './icons';
import { Who } from './folk';
import { listed, num } from './text';

/** O quadro, com as mesmas formas da pintura na parede. */
export function Art({ id, w = 72 }: { id: string; w?: number }) {
  const a = ART_OF[id], h = w * 0.74; return <svg class="artp" viewBox="0 0 100 74" width={w} height={h} aria-hidden="true"><rect width="100" height="74" fill={a.bg} />{a.s.map(([k, x, y, sw, sh, c], i) => { const X = x * 100, Y = (1 - y) * 74, W = sw * 100, H = sh * 74; return k === 'r' ? <rect key={i} x={X - W / 2} y={Y - H / 2} width={W} height={H} fill={c} /> : k === 'o' ? <ellipse key={i} cx={X} cy={Y} rx={W / 2} ry={H / 2} fill={c} /> : <path key={i} d={`M${X - W / 2} ${Y + H / 2}L${X + W / 2} ${Y + H / 2}L${X} ${Y - H / 2}Z`} fill={c} />; })}</svg>;
}
const queue: (() => void)[] = []; let busy = false; const pump = () => { const f = queue.shift(); if (!f) { busy = false; return; } f(); requestAnimationFrame(pump); };
function Furn({ id, s = 58 }: { id: FurnId; s?: number }) { const [u, set] = useState<string | null>(null); useEffect(() => { let live = true; queue.push(() => { if (live) set(game.world.furnThumb(id)); }); if (!busy) { busy = true; requestAnimationFrame(pump); } return () => { live = false; }; }, [id]); return u ? <img src={u} width={s} height={s} alt="" draggable={false} /> : <span style={{ width: `${s}px`, height: `${s}px` }} />; }

const TABS: { s: Slot; icon: string; name: string }[] = [
  { s: 'wall', icon: 'sofa', name: 'Paredes' }, { s: 'a', icon: 'sofa', name: 'Móvel da direita' }, { s: 'b', icon: 'sofa', name: 'Móvel da esquerda' }, { s: 'art0', icon: 'camera', name: 'Quadro do fundo' }, { s: 'art1', icon: 'camera', name: 'Quadro da esquerda' }, { s: 'art2', icon: 'camera', name: 'Quadro da direita' }, { s: 'rug', icon: 'sofa', name: 'Tapete' }, { s: 'lamp', icon: 'bulb', name: 'Luz' }, { s: 'floor', icon: 'floors', name: 'Piso' }, { s: 'front', icon: 'home', name: 'Fachada' },
];
type Opt = { id: string | null; name: string; pic: preact.ComponentChild };
const optsOf = (s: Slot): Opt[] => {
  const dot = (c: string) => <i class="dotc" style={{ background: c }} />; if (s === 'wall' || s === 'front') return HUES.map((h) => ({ id: h.id, name: h.name, pic: dot(h.dot) })); if (s === 'floor') return FLOORS_IN.map((f) => ({ id: f.id, name: f.name, pic: dot(f.c) }));
  if (s === 'rug') return RUGS.map((r) => ({ id: r.id, name: r.name, pic: r.a ? <i class="dotc round" style={{ background: `radial-gradient(circle, ${r.a} 38%, ${r.b} 40% 52%, ${r.a} 54%)` }} /> : <Ic n="x" s={22} /> })); if (s === 'lamp') return LAMPS_IN.map((l) => ({ id: l.id, name: l.name, pic: <i class="dotc round lit" style={{ background: l.light }} /> }));
  if (s === 'a' || s === 'b') return [{ id: null, name: 'Nada', pic: <Ic n="x" s={24} /> }, ...FURN.map((f) => ({ id: f.id, name: f.name, pic: <Furn id={f.id} /> }))];
  return [{ id: null, name: 'Parede livre', pic: <Ic n="x" s={24} /> }, ...(s === 'art0' ? [{ id: 'album', name: 'Fotos do álbum', pic: <Ic n="camera" s={28} /> }] : []), ...ARTS.map((a) => ({ id: a.id, name: a.name, pic: <Art id={a.id} /> }))];
};
const mood = (v: number) => (v > 1 ? 'love' : v < 0 ? 'no' : 'ok');
export const homeName = (b: Building) => { const l = dwellers(game.sim, b).filter((c) => stage(c) !== 'baby'); return l.length ? `Casa de ${listed(l.slice(0, 3).map((c) => c.name))}${l.length > 3 ? ' e mais gente' : ''}` : BUILDINGS[b.type].name; };
const wishName = (s: Slot, id: string) => (s === 'a' || s === 'b' ? FURN_OF[id as FurnId].name : s.startsWith('art') ? `o quadro “${ART_OF[id].name}”` : `paredes na cor ${HUES.find((h) => h.id === id)?.name ?? ''}`);
/** Falas dos moradores, em cima da cabeça de cada um. */
function Says() {
  const ref = useRef<HTMLDivElement>(null), q = game.decorSay; useEffect(() => { let f = 0; const run = () => { f = requestAnimationFrame(run); const r = game.world.room, el = ref.current; if (!r || !el) return; const w = innerWidth, h = innerHeight; for (const x of Array.from(el.children) as HTMLElement[]) { const g = game.world.guests.find((y) => y.c.id === x.dataset.id); if (!g) { x.style.opacity = '0'; continue; } const p = r.project(g.x, 1.95 * (0.55 + 0.45 * Math.min(1, g.c.grow / 4800)), g.z, w, h); x.style.opacity = '1'; x.style.transform = `translate(${Math.max(8, Math.min(w - x.offsetWidth - 8, p.x - x.offsetWidth / 2))}px, ${Math.max(58, p.y - x.offsetHeight - 6)}px)`; } }; run(); return () => cancelAnimationFrame(f); }, []);
  if (!q || game.world.time - q.t > 6) return <div class="dsays" ref={ref} />; const best = [...q.l].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 2); return <div class="dsays" ref={ref}>{best.map((x) => <p key={x.c.id + q.t} data-id={x.c.id} class={cx('glass', x.v > 0 && 'up', x.v < 0 && 'down')}>{x.say}</p>)}</div>;
}
export function DecorOver() {
  const S = game.sim, b = S.b(game.decorAt ?? undefined)!, d = decorOf(b), [tab, setTab] = useState<Slot>('wall'), [pick, setPick] = useState<{ s: Slot; id: string | null } | null>(null), drag = useRef<{ x: number; y: number } | null>(null), box = useRef<HTMLDivElement>(null), l = dwellers(S, b), adults = l.filter((c) => stage(c) !== 'baby');
  useEffect(() => { const f = () => { const r = game.world.room, el = box.current; if (r && el) { const wide = innerWidth > innerHeight && innerHeight <= 500; r.aside = wide ? el.offsetWidth / innerWidth + 0.02 : 0; r.lift = wide ? 0 : Math.min(0.62, el.offsetHeight / innerHeight + 0.03); } }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }); const wish = S.s.homes.list.find((w) => w.b === b.id);
  const show = pick ? withPick(d, pick.s, pick.id) : d, put = (s: Slot, id: string | null) => { const r = decorate(S, b, s, id); if (!r) return; setPick(null); game.showDecor(); game.react(r); game.ui(); };
  const tap = (s: Slot, id: string | null) => { if (nowIn(d, s) === id) { setPick(null); game.showDecor(); return; } if (owns(d, s, id)) return put(s, id); setPick({ s, id }); game.showDecor(withPick(d, s, id)); game.chime('select'); };
  const go = (s: Slot) => { setTab(s); game.aimDecor(s); setPick(null); if (pick) game.showDecor(); }, tabs = TABS.filter((t) => t.s !== 'front' || b.type === 'home'), cost = pick && pick.id ? priceOf(pick.s, pick.id) : null, can = cost && S.has(cost);
  return <div class="farov decov"><div class="fardrag" onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const q = drag.current; if (!q) return; game.world.room?.look((q.x - e.clientX) * 0.004, (e.clientY - q.y) * 0.003); drag.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} /><Says />
    <div class="dectop glass"><span><b>{homeName(b)}</b><small>{adults.length ? 'O gosto de quem mora aqui muda o descanso e o trabalho' : 'Ninguém mora aqui ainda'}</small></span><Btn small icon="x" label="Fechar" onClick={() => game.closeDecor()} /></div>
    <div class="decwho">{adults.slice(0, 5).map((c) => { const v = charmFor(c, b, show), t = pick ? tasteOf(c, pick.s, pick.id) : 0; return <span key={c.id} class={cx('glass', pick && mood(t))}><Portrait c={c} s={34} /><span><b>{c.name}</b><small class="lk">{c.soul && <Ic n={LIKE[c.soul.like].icon} s={13} />}<i class="dotc tiny" style={{ background: HUES.find((h) => h.id === hueOf(c))!.dot }} /></small><Bar v={(v + 0.3) / 1.3} c={v > 0.6 ? '#ff9db5' : v > 0.2 ? '#7ef5a2' : '#ffcf6e'} h={4} label={`${c.name} gosta da casa`} /></span>{pick && <Ic n={t > 1 ? 'heart' : t < 0 ? 'down' : 'check'} s={16} />}</span>; })}</div>
    <div class="farbot glass decbot" ref={box}>{wish && !pick && <button type="button" class="wishrow" onClick={() => { setTab(wish.s); game.aimDecor(wish.s); tap(wish.s, wish.id); }}><Ic n="heart" s={16} /><span><b>{l.find((c) => c.id === wish.who)?.name}</b> pediu: {wishName(wish.s, wish.id)}</span><Ic n="chev" s={14} /></button>}
      <div class="dectabs" role="tablist">{tabs.map((t) => <button type="button" role="tab" aria-selected={tab === t.s} key={t.s} class={cx(tab === t.s && 'on')} onClick={() => go(t.s)}>{t.name}</button>)}</div>
      <div class="decopts" key={tab}>{optsOf(tab).map((o) => { const on = nowIn(show, tab) === o.id, own = owns(d, tab, o.id), fan = o.id && adults.some((c) => tasteOf(c, tab, o.id) > 1); return <button type="button" key={o.id ?? 'none'} class={cx(on && 'on')} aria-pressed={on} onClick={() => tap(tab, o.id)}><span class="pic">{o.pic}{fan && <em class="fan"><Ic n="heart" s={11} /></em>}</span><small>{o.name}</small>{!own && o.id && <Cost bag={priceOf(tab, o.id)} stock={S.s.stock} s={12} />}</button>; })}</div>
      <div class="decgo">{pick && cost ? <><Btn kind="main" icon="check" disabled={!can} onClick={() => put(pick.s, pick.id)}>Colocar</Btn><Cost bag={cost} stock={S.s.stock} s={16} /><Btn small kind="ghost" onClick={() => { setPick(null); game.showDecor(); }}>Desfazer</Btn>{!can && <small class="lim">Faltam materiais</small>}</> : <><Btn small icon="users" disabled={!adults.length} onClick={() => { const n = letThem(S, b); setPick(null); game.showDecor(); game.note(n ? `Os moradores mudaram ${n} ${n === 1 ? 'coisa' : 'coisas'}` : 'Já está do jeito deles, ou faltam materiais'); if (n) { game.react(adults.map((c) => ({ c, v: 1 as const, say: 'Agora sim. Agora é nossa.' }))); } game.ui(); }}>Moradores escolhem</Btn><small class="mut">O que já foi feito troca de graça.</small></>}</div></div></div>;
}
/** Lista de casas: quem mora, como se sente e o que pediu. */
export function Homes() {
  const S = game.sim, l = S.s.buildings.filter((b) => isHome(b) && b.state === 'active'), wishes = S.s.homes.list; return <Modal title="Casas" sub={`${l.length} ${l.length === 1 ? 'moradia' : 'moradias'}, ${S.s.homes.n} ${S.s.homes.n === 1 ? 'pedido atendido' : 'pedidos atendidos'}`} onClose={() => { game.panel = null; game.ui(); }}>
    <p class="desc">Cada pessoa tem uma casa. Um lugar do gosto dela faz descansar até 35% mais rápido, trabalhar até 6% melhor e brigar menos.</p>{!l.length && <Empty>Nenhuma moradia pronta.</Empty>}
    <div class="homes">{l.map((b) => { const who = dwellers(S, b), w = wishes.find((x) => x.b === b.id), adults = who.filter((c) => stage(c) !== 'baby'), v = adults.length ? adults.reduce((a, c) => a + charmFor(c, b), 0) / adults.length : 0, d = decorOf(b); return <article key={b.id}><header><i class="dotc" style={{ background: HUES.find((h) => h.id === d.wall)!.wall }} /><span><b>{homeName(b)}</b><small>{BUILDINGS[b.type].name}, {who.length} de {bedsOf(b)} camas</small></span><Btn small icon="sofa" onClick={() => game.openDecor(b.id)}>Decorar</Btn></header>
      {who.length > 0 && <div class="kinrow">{who.map((c) => <Who key={c.id} c={c} s={30} />)}</div>}{adults.length > 0 && <div class="kv"><span>Do gosto deles</span><Bar v={(v + 0.3) / 1.3} c="#ff9db5" label="Do gosto dos moradores" /><em>{num(Math.max(0, v) * 100)}%</em></div>}{w && <p class="asked"><Ic n="heart" s={14} /><span>{who.find((c) => c.id === w.who)?.name} pediu: {wishName(w.s, w.id)}</span></p>}</article>; })}</div></Modal>;
}
/** Trecho da ficha de uma moradia. */
export function HomeRow({ b }: { b: Building }) {
  const S = game.sim, who = dwellers(S, b), w = S.s.homes.list.find((x) => x.b === b.id); return <>{who.length > 0 && <><h4>Moram aqui</h4><div class="kinrow">{who.map((c) => <Who key={c.id} c={c} s={32} />)}</div></>}{w && <p class="asked"><Ic n="heart" s={14} /><span>{who.find((c) => c.id === w.who)?.name} pediu: {wishName(w.s, w.id)}</span></p>}<div class="row"><Btn small kind="main" icon="sofa" onClick={() => game.openDecor(b.id)}>Decorar por dentro</Btn></div></>;
}
/** Na ficha da pessoa: onde mora e se gosta. */
export function LivesP({ c }: { c: Colonist }) {
  const S = game.sim, b = c.home === undefined ? undefined : S.b(c.home); if (!b) return null; const v = charmFor(c, b); return <p class="line"><span>Mora em</span><button type="button" class="lnk" onClick={() => game.selectBuilding(b.id)}>{BUILDINGS[b.type].name}<em class="mut">{v > 0.75 ? ', a casa dos sonhos' : v > 0.35 ? ', e gosta de lá' : v > 0 ? ', simples' : ', sem graça'}</em></button></p>;
}
export type { HomeDecor };
