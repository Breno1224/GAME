import { game } from '../game/game';
import { FEAST, FEASTS, FEAST_ORDER, MENU, MENUS, SHOW, SHOWS } from '../data/feasts';
import { feastIn, feastOf, feastWait, guests, menuCost, plaza, setFeast } from '../sim/systems/feast';
import { restoration } from '../sim/systems/environment';
import { Bar, Btn, Modal, cx } from './kit';
import { Cost, Ic } from './icons';
import { num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
const inDays = (n: number) => (n <= 0 ? 'hoje, ao anoitecer' : n === 1 ? 'amanhã, ao anoitecer' : `em ${num(n)} dias`);
export function Feast() {
  const S = game.sim, F = S.s.feast, d = F.on ? FEASTS[F.on.k] : feastOf(S), n = feastIn(S), rest = restoration(S), wait = F.next ? feastWait(S) : null, who = guests(S).length, live = F.until > S.s.time, at = plaza(S);
  return <Modal title={F.on || n !== null ? d.name : 'Festas das estações'} sub={F.on ? 'Acontecendo agora' : n !== null ? `Começa ${inDays(n)}` : 'Quando metade do planeta voltar a viver'} onClose={shut} extra={<Btn small icon="eye" onClick={() => { shut(); game.focus(F.on?.at ?? at.dir, 34); }}>Ver a praça</Btn>}>
    <div class="feasts">{FEAST_ORDER.map((k) => <span key={k} class={cx((F.on || n !== null) && d.id === k && 'on')} style={{ '--c': FEASTS[k].color } as never}><Ic n={FEASTS[k].icon} s={22} />{FEASTS[k].name}</span>)}</div>
    {!F.on && n === null && <><div class="kv"><span>Planeta curado</span><Bar v={rest} mark={FEAST.need} c="#7ef5a2" h={9} label="Planeta curado" /><em>{num(rest * 100)}%</em></div><p class="desc">A primeira festa acontece quando o planeta chegar a {num(FEAST.need * 100)}%. Depois, uma a cada {FEAST.every} dias, cada vez de uma estação.</p></>}
    {(F.on || n !== null) && <p class="desc">{d.desc} {d.deco}</p>}{wait && <p class="why warn">{wait}. A festa espera.</p>}
    {F.on && <div class="kv"><span>{F.on.t < FEAST.gather ? 'Chegando à praça' : F.on.t >= FEAST.secs - FEAST.show ? SHOW[F.on.show].name : 'À mesa'}</span><Bar v={F.on.t / FEAST.secs} c={d.color} h={8} label="Festa" /><em>{span(FEAST.secs - F.on.t)}</em></div>}
    {live && F.boost && <p class="why">A última festa ainda anima a equipe: {SHOW[F.boost].gain.toLowerCase()}, por mais {span(F.until - S.s.time)}.</p>}
    {!F.on && <><h4>Mesa <em>para {who} {who === 1 ? 'pessoa' : 'pessoas'}</em></h4><div class="picks">{MENUS.map((m) => <button type="button" key={m.id} class={cx(F.menu === m.id && 'on')} aria-pressed={F.menu === m.id} onClick={() => { setFeast(S, { menu: m.id }); game.ui(); }}><b>{m.name}</b><small>{m.desc}</small><Cost bag={menuCost(S, m.id)} stock={S.s.stock} s={16} /></button>)}</div>
      <h4>Atração</h4><div class="picks three">{SHOWS.map((x) => <button type="button" key={x.id} class={cx(F.show === x.id && 'on')} aria-pressed={F.show === x.id} onClick={() => { setFeast(S, { show: x.id }); game.ui(); }}><Ic n={x.icon} s={24} /><b>{x.name}</b><small>{x.desc}</small><em>{x.gain}</em>{Object.keys(x.cost).length > 0 && <Cost bag={x.cost} stock={S.s.stock} s={16} />}</button>)}</div>
      <p class="mut">{at.type === 'capsule' ? 'Uma fonte, uma estátua ou um mastro perto da base vira a praça da festa.' : 'A praça fica pronta sozinha: luzes, mesas e gente chegando.'} Se faltar comida na hora, sai a {MENU.simple.name.toLowerCase()}.</p></>}
    {F.n > 0 && <p class="line"><span>Festas celebradas</span><b>{F.n}</b></p>}</Modal>;
}
/** Aviso no alto da tela: festa hoje, amanhã ou acontecendo. */
export function FeastPill() {
  const S = game.sim, F = S.s.feast, n = feastIn(S); if (!F.on && (n === null || n > 1)) return null; const d = F.on ? FEASTS[F.on.k] : feastOf(S);
  return <button type="button" class="riding glass fest" style={{ '--c': d.color } as never} onClick={() => { if (F.on) game.focus(F.on.at, 34); else game.toggle('feast'); }}><Ic n={d.icon} s={18} /><span><b>{d.name}</b> {F.on ? 'na praça agora' : feastWait(S) ? 'à espera' : inDays(n!)}</span></button>;
}
