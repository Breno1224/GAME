import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { LIFE, MODES, WHY } from '../data/life';
import { GROW, STAGE } from '../data/people';
import { SKILL_NAMES, type Colonist, type Gone } from '../sim/state';
import { away } from '../sim/systems/orbit';
import { ageOf } from '../sim/systems/family';
import { isAdult, isElder, person, stage } from '../sim/systems/population';
import { caresOf, childrenOf, dreamOf, grieving, isGone, lastYears, relation, spanOf, topSkill } from '../sim/systems/life';
import { CARE } from '../data/life';
import { Btn, Empty, Modal, cx } from './kit';
import { Ic, Portrait } from './icons';
import { kinMap, NODE } from './kinmap';
import { num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
type P = Colonist | Gone;
const folk = (): P[] => [...game.sim.s.colonists, ...away(game.sim), ...game.sim.s.life.gone];
const dayOf = (t: number) => Math.floor(t / 480) + 1;
const years = (p: P) => (isGone(p) ? p.age : isAdult(p) ? ageOf(p) : Math.floor((p.grow / GROW) * 18));
const tell = (n: number) => (n < 1 ? 'menos de 1 ano' : `${n} ${n === 1 ? 'ano' : 'anos'}`);

const Row = ({ t, l, pick }: { t: string; l: P[]; pick: (id: string) => void }) => (l.length ? <div class="kins"><span>{t}</span><div class="kinrow">{l.map((x) => <button type="button" class={cx('kin', isGone(x) && 'mem')} key={x.id} onClick={() => pick(x.id)}><Portrait c={x} s={30} /><small>{x.name}</small></button>)}</div></div> : null);
/** Cartão de memória ou de vida da pessoa escolhida. */
function Card({ p, pick }: { p: P; pick: (id: string) => void }) {
  const S = game.sim, g = isGone(p) ? p : null, c = g ? null : (p as Colonist), all = folk(), kids = childrenOf(S, p.id), mate = all.find((x) => x.id === p.partner), par = (p.parents ?? []).map((i) => all.find((x) => x.id === i)).filter((x): x is P => !!x), sib = p.parents ? all.filter((x) => x.id !== p.id && relation(S, p, x) === 'irmão ou irmã') : [], grand = kids.flatMap((k) => childrenOf(S, k.id)), dream = g && dreamOf(g);
  return <aside class={cx('lcard', g && 'mem')}><header><Portrait c={p} s={60} /><div><h3>{p.name}</h3><p>{c && !isAdult(c) ? STAGE[stage(c)].name : p.role}, {tell(years(p))}</p></div></header>
    {g ? <><p>{g.name} {WHY[g.why]}, no dia {dayOf(g.at)}. {S.s.colonists.length > 0 && `Quem conviveu lembra das mãos: habilidade em ${SKILL_NAMES[g.best].toLowerCase()}.`}{dream ? ` Sonhava em ${dream.name[0].toLowerCase()}${dream.name.slice(1)}${g.soul?.done ? ', e conseguiu.' : '.'}` : ''}</p><blockquote>{g.note}</blockquote></>
      : c && isAdult(c) ? <p>Melhor em {SKILL_NAMES[topSkill(c)].toLowerCase()}.{(c.wise ?? 0) > 0 && ` Cresceu ouvindo histórias: ${num((c.wise ?? 0) * 100)}% a mais de jeito para o trabalho.`}{grieving(S, c) && ' Está de luto.'}</p> : null}
    <Row t="Par" l={mate ? [mate] : []} pick={pick} /><Row t="Nasceu de" l={par} pick={pick} /><Row t={sib.length > 1 ? 'Irmãos' : 'Irmandade'} l={sib} pick={pick} /><Row t={kids.length > 1 ? 'Filhos' : 'Filho'} l={kids} pick={pick} /><Row t={grand.length > 1 ? 'Netos' : 'Neto'} l={grand} pick={pick} />
    <div class="row">{g ? <Btn small kind="main" icon="tree" onClick={() => { game.panel = null; game.unfollow(); game.focus(g.dir, 13); }}>Ver a árvore</Btn> : person(S, p.id) ? <Btn small icon="eye" onClick={() => { game.panel = null; game.selectColonist(p.id); game.focus((p as Colonist).pos, 20); }}>Ver na vila</Btn> : <small class="mut">Longe da vila agora</small>}</div></aside>;
}
function Tree() {
  const S = game.sim, all = folk(), key = all.map((p) => p.id + (p.partner ?? '') + +isGone(p)).join(), map = useMemo(() => kinMap(all.map((p) => ({ id: p.id, parents: p.parents, partner: p.partner }))), [key]), [sel, set] = useState<string | null>(game.focusWho && all.some((p) => p.id === game.focusWho) ? game.focusWho : null), [k, setK] = useState(innerHeight <= 500 ? 0.78 : 1), box = useRef<HTMLDivElement>(null), me = all.find((p) => p.id === sel);
  const show = (id: string) => { set(id); const n = map.nodes.find((q) => q.id === id), b = box.current; if (n && b) b.scrollTo({ left: (n.x + NODE.w / 2) * k - b.clientWidth / 2 + 14, top: (n.y + NODE.h / 2) * k - b.clientHeight / 2 + 14, behavior: 'smooth' }); };
  useEffect(() => { game.focusWho = null; if (sel) show(sel); }, []);
  // Arrastar com o mouse; no toque, a rolagem é a do próprio aparelho.
  const grab = useRef<{ x: number; y: number; l: number; t: number } | null>(null), size = { width: `${map.w * k + 28}px`, height: `${map.h * k + 28}px` };
  return <div class={cx('lin', me && 'open')}><div class="lbox" ref={box} onPointerDown={(e) => { if (e.pointerType === 'mouse' && box.current) grab.current = { x: e.clientX, y: e.clientY, l: box.current.scrollLeft, t: box.current.scrollTop }; }} onPointerMove={(e) => { const g = grab.current, b = box.current; if (g && b && e.buttons) { b.scrollLeft = g.l - (e.clientX - g.x); b.scrollTop = g.t - (e.clientY - g.y); } else grab.current = null; }}>
    <div class="lmap" style={size}><div style={{ transform: `translate(14px, 14px) scale(${k})`, width: `${map.w}px`, height: `${map.h}px` }}>
      <svg width={map.w} height={map.h} aria-hidden="true">{map.links.map((l) => <path key={l.pair} d={l.d} style={{ stroke: `hsl(${l.hue} 62% 66%)` }} class={cx(sel && !l.pair.split('|').includes(sel) && !me?.parents?.every((q) => l.pair.includes(q)) && 'dim')} />)}</svg>
      {map.couples.map((c) => <i key={c.ids.join()} class="lheart" style={{ left: `${c.x + c.w / 2 - 9}px`, top: `${c.y - 9}px` }}><Ic n="heart" s={13} fill /></i>)}
      {map.nodes.map((n) => { const p = all.find((x) => x.id === n.id)!, rel = me && me !== p ? relation(S, me, p) : null, g = isGone(p); return <button type="button" key={n.id} class={cx('lnode', g && 'mem', sel === n.id && 'on', !!me && me !== p && !rel && 'dim')} style={{ left: `${n.x}px`, top: `${n.y}px`, width: `${NODE.w}px`, height: `${NODE.h}px` }} onClick={() => set(sel === n.id ? null : n.id)}><Portrait c={p} s={46} />{g && <Ic n="leaf" s={14} />}<b>{p.name}</b><small>{rel ?? tell(years(p))}</small></button>; })}
    </div></div></div>
    <div class="lzoom"><Btn small icon="minus" label="Diminuir" disabled={k < 0.5} onClick={() => setK(k * 0.8)} /><Btn small icon="plus" label="Aumentar" disabled={k > 1.4} onClick={() => setK(k * 1.25)} /></div>
    {me && <Card key={me.id} p={me} pick={show} />}</div>;
}
function Time() {
  const S = game.sim, L = S.s.life, old = [...S.s.colonists, ...away(S)].filter(isElder).sort((a, b) => b.years! - a.years!), next = S.s.colonists.filter((c) => isAdult(c) && !isElder(c)).sort((a, b) => ageOf(b) - ageOf(a)).slice(0, 4), some = old[0] ?? next[0], on = some ? caresOf(S, some).map((q) => q.id) : [];
  return <div class="ltime"><h4>Como o tempo passa</h4><div class="lmodes">{MODES.map((m, i) => <button type="button" key={m.name} class={cx(L.mode === i && 'on')} aria-pressed={L.mode === i} onClick={() => { L.mode = i as 0 | 1 | 2; game.ui(); }}><b>{m.name}</b><span>{m.text}</span></button>)}</div>
    <p class="mut">Ninguém corre risco enquanto a vila tiver menos de {LIFE.min} pessoas adultas. Crianças e adolescentes nunca correm risco. Um ferimento grave dá tempo de socorrer: a equipe de resgate faz a diferença.</p>
    <h4>O que alonga a vida aqui</h4><div class="lcare">{CARE.map((q) => <p key={q.id} class={cx(on.includes(q.id) && 'ok')}><Ic n={on.includes(q.id) ? 'check' : 'plus'} s={15} />{q.name}<em>+{q.years} {q.years === 1 ? 'ano' : 'anos'}</em></p>)}</div>
    <h4>Idosos da vila</h4>{old.length ? <div class="folk">{old.map((c) => <button type="button" key={c.id} onClick={() => { if (person(S, c.id)) { game.panel = null; game.selectColonist(c.id); game.focus(c.pos, 20); } }}><Portrait c={c} s={44} /><span><b>{c.name}</b><small>{tell(ageOf(c))}{L.mode > 0 && (lastYears(S, c) ? ', nos últimos anos' : `, deve chegar perto dos ${Math.round(spanOf(S, c) / 5) * 5}`)}</small><small>{c.tell === S.day ? 'Já contou uma história hoje' : 'À tardinha, reúne as crianças para uma história'}</small></span></button>)}</div> : <Empty>{next[0] ? `Ninguém chegou aos ${LIFE.elder} ainda. ${next[0].name} tem ${ageOf(next[0])} e é quem está mais perto: faltam ${span((LIFE.elder - next[0].years!) * LIFE.year[L.mode])}.` : 'Ninguém aqui ainda.'}</Empty>}</div>;
}
function Wood() {
  const S = game.sim, l = [...S.s.life.gone].reverse(); return l.length ? <div class="lwood">{l.map((g) => <button type="button" key={g.id} onClick={() => { game.panel = null; game.unfollow(); game.focus(g.dir, 13); }}><Portrait c={g} s={52} /><span><b>{g.name}</b><small>{tell(g.age)}, dia {dayOf(g.at)}</small><q>{g.note}</q></span></button>)}</div> : <Empty>Quando alguém partir, uma árvore com o nome da pessoa cresce no Bosque da memória, perto da vila.</Empty>;
}
/** Gerações, passagem do tempo e lembranças. */
export function Lineage() {
  const S = game.sim, L = S.s.life, [tab, set] = useState<'tree' | 'time' | 'wood'>('tree'), n = folk().length - L.gone.length, gens = useMemo(() => kinMap(folk().map((p) => ({ id: p.id, parents: p.parents, partner: p.partner }))).gens, [n, L.gone.length]);
  return <Modal wide title="Árvore da família" sub={`${gens === 1 ? 'Uma geração' : `${gens} gerações`}, ${n} ${n === 1 ? 'pessoa' : 'pessoas'}${L.gone.length ? ` e ${L.gone.length} ${L.gone.length === 1 ? 'lembrança' : 'lembranças'}` : ''}`} onClose={shut} extra={<div class="tabs">{([['tree', 'Árvore'], ['time', 'O tempo'], ['wood', 'Bosque']] as const).map(([k, t]) => <button type="button" key={k} class={cx(tab === k && 'on')} onClick={() => set(k)}>{t}</button>)}</div>}>{tab === 'tree' ? <Tree /> : tab === 'time' ? <Time /> : <Wood />}</Modal>;
}
