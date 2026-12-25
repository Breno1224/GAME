import { useEffect, useState } from 'preact/hooks';
import { game } from '../game/game';
import { BLESS, BOND_NAMES, LEGEND, type LegendDef, type LegendId } from '../data/legends';
import type { LegendS } from '../sim/state';
import { legendAt, legendsOf, near, whyNoGreet } from '../sim/systems/legends';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { Bar, Btn, Modal, cx } from './kit';
import { Cost, Ic } from './icons';
import { num, span } from './text';
import { Head } from './select';

/** Retrato feito com o próprio modelo do jogo. Quem ainda não apareceu mostra só a silhueta. */
export function BeastPic({ id, w = 300, off }: { id: LegendId; w?: number; off?: boolean }) {
  const [u, set] = useState<string | null>(null); useEffect(() => { let live = true; const t = setTimeout(() => { if (live) try { set(game.world.portrait(id)); } catch (e) { console.warn(e); } }, 60); return () => { live = false; clearTimeout(t); }; }, [id]);
  return <span class={cx('beast', off && 'off')} style={{ '--c': LEGEND[id].color, maxWidth: `${w}px` } as never}>{u ? <img src={u} alt="" draggable={false} /> : null}</span>;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const Bond = ({ n }: { n: number }) => <span class="bond" role="img" aria-label={`Confiança: ${BOND_NAMES[n]}`}>{[1, 2, 3].map((k) => <Ic key={k} n="heart" s={16} fill={k <= n} />)}<b>{BOND_NAMES[n]}</b></span>;
const doing = (l: LegendS, d: LegendDef) => (l.phase === 'greet' ? 'Encontro em paz' : l.phase === 'come' ? 'Esperando por alguém' : l.phase === 'rest' ? (d.realm === 'land' && game.sim.daylight <= 0 ? 'Dormindo' : d.realm === 'sea' ? 'Ouvindo o fundo do mar' : 'Descansando') : { land: 'Passeando', sea: 'Nadando devagar', sky: 'Planando' }[d.realm]);
export const blessLeft = () => { const b = game.sim.s.bless; return b && b.until > game.sim.s.time ? { d: LEGEND[b.id], left: b.until - game.sim.s.time } : null; };

export function LegendP({ id }: { id: LegendId }) {
  const S = game.sim, d = LEGEND[id], l = legendAt(S, id); if (!l) return null; const no = whyNoGreet(S, l), b = blessLeft();
  return <><Head pic={<span class="npic lpic" style={{ '--c': d.color } as never}><BeastPic id={id} w={58} /></span>} title={d.name} sub={`${cap(d.title)}. ${doing(l, d)}`} dir={l.pos} />
    <Bond n={l.bond} /><p class="desc">{l.bond ? d.bond[l.bond - 1] : d.desc}</p>
    <div class="gift"><Ic n="star" s={17} /><span><b>{d.gift.text}</b><small>Presente de cada encontro, por {span(BLESS)}</small></span></div>{d.gift.bag && <p class="line"><span>E mais</span><Cost bag={d.gift.bag} s={16} /></p>}
    {b?.d.id === id && <p class="why">Bênção ativa: faltam {span(b.left)}</p>}
    <div class="row"><Btn small kind="main" icon="heart" disabled={!!no} tip={no} onClick={() => game.approach(id)}>Chegar perto em paz</Btn><Btn small icon="eye" onClick={() => game.tail({ k: 'legend', id })}>Acompanhar</Btn></div>{no && <small class="lim">{no}</small>}
    <p class="hints">{{ land: 'Alguém vai até lá sem pressa e de mãos vazias.', sea: 'Alguém espera na praia, e ela vem até a margem.', sky: 'Alguém espera em um descampado, e ela pousa.' }[d.realm]} Ninguém se machuca, nunca.</p><div class="row foot"><Btn small icon="legend" onClick={() => game.toggle('legends')}>Todas as lendas</Btn></div></>;
}
export function Legends() {
  const S = game.sim, l = legendsOf(S), n = S.s.legends.length, b = blessLeft(), shut = () => { game.panel = null; game.ui(); };
  return <Modal wide title="Animais lendários" sub={n ? `${n} de ${l.length} já voltaram. São mansos: basta chegar com calma.` : 'Quando o planeta sarar, eles voltam. São mansos e curiosos.'} onClose={shut}>{b && <p class="blessed" style={{ '--c': b.d.color } as never}><Ic n="star" s={18} /><b>Bênção de {b.d.name}</b><span>{b.d.gift.text}</span><em>{span(b.left)}</em></p>}<div class="legs">{l.map((d) => { const q = legendAt(S, d.id), k = near(S, d), no = q && whyNoGreet(S, q); return <article key={d.id} class={cx(q && 'on')} style={{ '--c': d.color } as never}>
    <button type="button" class="stage" aria-label={q ? `Ir até ${d.name}` : 'Ainda não apareceu'} onClick={() => { if (!q) return; game.panel = null; game.selectThing({ k: 'legend', id: d.id }); game.focus(q.pos, d.realm === 'sky' ? 70 : 40); }}><BeastPic id={d.id} w={290} off={!q} /></button>
    <header><b>{q ? d.name : d.realm === 'sea' ? 'Algo no fundo do mar' : d.realm === 'sky' ? 'Uma sombra no céu' : 'Pegadas enormes'}</b><small>{q ? cap(d.title) : `Aparece com: ${d.need.charAt(0).toLowerCase()}${d.need.slice(1)}`}</small></header>
    {q ? <><Bond n={q.bond} /><p>{q.bond ? d.bond[q.bond - 1] : d.desc}</p><p class="mut">{d.gift.text}</p><footer><Btn small kind="main" icon="heart" disabled={!!no} tip={no} onClick={() => { game.panel = null; game.approach(d.id); game.focus(q.pos, d.realm === 'sky' ? 70 : 40); }}>Chegar perto</Btn><Btn small icon="eye" onClick={() => { game.selectThing({ k: 'legend', id: d.id }); game.tail({ k: 'legend', id: d.id }); }}>Acompanhar</Btn>{no ? <small class="lim">{no}</small> : <small>A {num(angle(q.pos, S.planet.base) * R)} m da base</small>}</footer></>
      : <><div class="kv"><span>O planeta está</span><Bar v={k} c={d.color} h={7} label="Quanto falta" /><em>{num(k * 100)}%</em></div><p class="mut">{k > 0.85 ? 'Está muito perto. Fique de olho no horizonte.' : k > 0.5 ? 'Alguma coisa já mudou de lugar durante a noite.' : 'Por enquanto, só uma história antiga.'}</p></>}</article>; })}</div></Modal>;
}
