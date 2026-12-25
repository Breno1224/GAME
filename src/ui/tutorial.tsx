import { game } from '../game/game';
import { STEPS, stepsOf } from '../game/tutorial';
import { Bar, Btn } from './kit';
import { Ic } from './icons';
import { num } from './text';
import { touch } from './screen';

/** Guia do começo: um passo por vez, medido pelo estado real da partida. */
export function Guide() {
  const n = game.sim.s.tutorial, st = STEPS[n]; if (!st || game.sim.s.scene) return null; const list = st.list?.(game) ?? [], act = st.act && (st.act.show?.(game) ?? true) ? st.act : null, ok = st.done?.(game) ?? false, all = stepsOf(game), k = Math.max(0, all.indexOf(st));
  return <section class={`guide glass ${ok ? 'ok' : ''}`} aria-label="Guia inicial" key={st.id}><header><small>Guia inicial, passo {k + 1} de {all.length}</small><button type="button" onClick={() => game.endGuide()}>Dispensar guia</button></header>
    <h3>{ok && <Ic n="check" s={17} />}{st.title}</h3><p>{st.text(game, touch())}</p>
    {list.length > 0 && <ul>{list.map((l) => { const d = l.v >= l.n; return <li key={l.t} class={d ? 'ok' : ''}><Ic n={d ? 'check' : 'target'} s={13} /><span>{l.t}</span><Bar v={l.v / l.n} h={4} c={d ? '#23b8a2' : '#ffb648'} label={l.t} />{l.n > 1 && l.n !== 100 && <em>{num(Math.min(l.v, l.n))}/{num(l.n)}</em>}</li>; })}</ul>}
    {(act || st.next) && <div class="row">{act && <Btn small kind="main" icon={act.icon} onClick={() => { act.run(game); game.ui(); }}>{act.label}</Btn>}{st.next && <Btn small kind={act ? undefined : 'main'} icon={act ? undefined : 'chev'} onClick={() => game.tut.go(game, n + 1)}>{st.next}</Btn>}</div>}
    <div class="dots">{all.map((x, i) => <i key={x.id} class={i < k ? 'ok' : i === k ? 'on' : ''} />)}</div></section>;
}
