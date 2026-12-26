import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { CALLS, RESCUE } from '../data/rescue';
import type { CallS, Colonist } from '../sim/state';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { isAdult, isElder, person } from '../sim/systems/population';
import { dispatch, drillWait, fillTeam, inTeam, join, leaveTeam, onCall, post, ready, seats, startDrill, teamOf, whyNoDrill, whyNoTeam } from '../sim/systems/rescue';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Ic, Portrait } from './icons';
import { buildIt } from './folk';
import { listed, num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
const place = (q: CallS) => (q.who ? person(game.sim, q.who)?.name ?? 'Alguém' : BUILDINGS[game.sim.b(q.b)?.type ?? 'depot'].name);
/** Quem pode correr agora, do mais perto ao mais longe. */
const free = (q: CallS): Colonist[] => game.sim.s.colonists.filter((c) => c.id !== q.who && isAdult(c) && !(isElder(c) && q.k !== 'hurt') && c.down <= 0 && !c.crit && !c.lost && c.aboard === undefined && c.via?.ph !== 2 && !['aid', 'douse', 'pump', 'seek'].includes(c.task?.kind ?? '')).sort((a, b) => angle(a.pos, q.dir) - (inTeam(game.sim, a) ? 0.5 : 0) - angle(b.pos, q.dir) + (inTeam(game.sim, b) ? 0.5 : 0));
const sendOne = (q: CallS) => { const c = free(q)[0]; if (!c) return game.note('Todo mundo que podia ajudar já está correndo'); dispatch(game.sim, q, c); game.note(`${c.name} está a caminho`); game.ui(); };
const see = (q: CallS) => { game.panel = null; game.unfollow(); game.focus(q.dir, 22); };
/** Quanto falta, em palavras, para o chamado piorar. */
function state(q: CallS): string {
  const S = game.sim; if (q.k === 'hurt') { const c = person(S, q.who)?.crit; return !c ? '' : c.held !== undefined ? 'nas mãos de quem socorre' : `restam ${span(c.dur - c.t)}`; }
  return q.k === 'fire' ? `fogo em ${num(q.lv * 100)}%` : q.k === 'flood' ? `água em ${num(q.lv * 100)}%` : 'andando em círculos';
}
function Call({ q }: { q: CallS }) {
  const d = CALLS[q.k], on = onCall(game.sim, q); return <article class="call" style={{ '--c': d.c } as never}><Ic n={d.icon} s={22} /><div><b>{d.name}: {place(q)}</b><small>{state(q)}. {on.length ? `${listed(on.map((c) => c.name))} ${on.length === 1 ? 'está' : 'estão'} no chamado` : 'Ninguém a caminho ainda'}</small><Bar v={q.lv} c={d.c} h={4} label={d.name} /></div><span><Btn small icon="eye" label="Ver" onClick={() => see(q)} /><Btn small kind="main" icon="hand" onClick={() => sendOne(q)}>Mandar</Btn></span></article>;
}
export function Rescue() {
  const S = game.sim, Q = S.s.rescue, p = post(S), site = S.s.buildings.find((b) => b.type === 'rescuePost'), team = teamOf(S), max = seats(S), [add, setAdd] = useState(false), can = S.s.colonists.filter((c) => !team.includes(c) && isAdult(c) && !isElder(c)), no = whyNoDrill(S, true), wait = drillWait(S);
  return <Modal wide title="Equipe de resgate" sub={Q.calls.length ? `${Q.calls.length} ${Q.calls.length === 1 ? 'chamado aberto' : 'chamados abertos'}` : 'Tudo calmo agora'} onClose={shut}>
    {Q.calls.length > 0 && <><h4>Chamados</h4><div class="calls">{Q.calls.map((q) => <Call key={q.id} q={q} />)}</div></>}
    {!p ? <p class="why warn">{site ? 'O Posto de resgate ainda está em obra.' : 'Sem Posto de resgate, quem estiver perto corre como pode. Com ele, uma equipe treinada chega antes.'} {!site && (S.unlocked('rescuePost') ? <Btn small kind="main" icon="rescuePost" onClick={() => buildIt('rescuePost')}>Construir</Btn> : <Btn small icon="tree" onClick={() => { game.focusTech = 'rescue'; game.toggle('tech'); }}>Ver a pesquisa</Btn>)}</p> : <>
      <h4>Equipe <em>{team.length} de {max}</em>{team.length < max && <Btn small icon="users" onClick={() => { fillTeam(S); game.ui(); }}>Escolher por mim</Btn>}</h4>
      <div class="crew3">{team.map((c) => <article key={c.id}><Portrait c={c} s={46} /><div><b>{c.name}</b><small>Treino {num((c.resq ?? 0) * 100)}%</small><Bar v={c.resq ?? 0} c="#ff9a6a" h={4} label="Treino" /></div><Btn small icon="x" kind="ghost" label={`Tirar ${c.name} da equipe`} onClick={() => { leaveTeam(S, c.id); game.ui(); }} /></article>)}{Array.from({ length: Math.max(0, max - team.length) }, (_, i) => <button type="button" class="seat" key={'v' + i} onClick={() => setAdd(!add)}><Ic n="plus" s={18} />Vaga</button>)}</div>
      {add && team.length < max && (can.length ? <div class="minis">{can.map((c) => { const w = whyNoTeam(S, c); return <button type="button" class="mini" key={c.id} aria-disabled={!!w} data-tip={w ?? `Chamar ${c.name}`} onClick={() => { if (w) game.note(w); else { join(S, c); if (team.length + 1 >= max) setAdd(false); game.ui(); } }}><Portrait c={c} s={38} /><span><b>{c.name}</b><small>{w ?? c.role}</small></span></button>; })}</div> : <Empty>Não há mais ninguém livre para a equipe.</Empty>)}
      <h4>Treino <label class="ck"><input type="checkbox" checked={Q.auto} onChange={(e) => { Q.auto = e.currentTarget.checked; game.ui(); }} />A cada {RESCUE.every} dias, sem precisar pedir</label></h4>
      <div class="kv"><span>Preparo</span><Bar v={ready(S)} c="#ff9a6a" label="Preparo da equipe" /><em>{num(ready(S) * 100)}%</em></div><p class="mut">Com preparo completo, a equipe corre {num((RESCUE.fast + RESCUE.train) * 100 - 100)}% mais rápido, atende em {RESCUE.aid[1]} segundos e apaga fogo {num((RESCUE.fire.crew + RESCUE.fire.train) / RESCUE.fire.douse, 1)} vezes melhor. {Q.auto && wait > 0 && !Q.drill ? `Próximo treino em ${span(wait)}.` : ''}</p>
      <div class="row"><Btn small kind={no ? undefined : 'main'} icon="flag" disabled={!!no} onClick={() => { if (startDrill(S, true)) { shut(); game.focus(p.dir, 26); } }}>Treinar agora</Btn>{no && <small class="lim">{no}</small>}</div></>}
    <h4>Até hoje</h4><div class="pstat"><div><span><Ic n="band" s={15} /> Vidas salvas</span><b>{Q.saved}</b></div><div><span><Ic n="fire" s={15} /> Incêndios apagados</span><b>{Q.fires}</b></div><div><span><Ic n="drop" s={15} /> Prédios secos</span><b>{Q.pumped}</b></div><div><span><Ic n="eye" s={15} /> Pessoas achadas</span><b>{Q.found}</b></div></div>
  </Modal>;
}
/** O chamado mais urgente, sempre à vista. */
export function CallPill() {
  const Q = game.sim.s.rescue, q = Q.calls[0]; if (!q || game.panel === 'rescue') return null; const d = CALLS[q.k], n = onCall(game.sim, q).length;
  return <div class={cx('riding glass soon sos', q.k === 'hurt' && 'hot')} style={{ '--c': d.c, '--p': q.lv } as never}><button type="button" class="sosb" onClick={() => see(q)}><Ic n={d.icon} s={20} /><span><b>{d.name}: {place(q)}</b><small>{state(q)}{n ? `, ${n} a caminho` : ''}</small></span></button><Btn small icon="hand" onClick={() => (Q.calls.length > 1 ? game.toggle('rescue') : sendOne(q))}>{Q.calls.length > 1 ? `Ver ${Q.calls.length}` : 'Mandar'}</Btn></div>;
}
/** Resumo na ficha do Posto. */
export function PostP() { const S = game.sim, t = teamOf(S); return <><p class="line"><span>Equipe</span><b>{t.length} de {seats(S)}</b></p><div class="kv"><span>Preparo</span><Bar v={ready(S)} c="#ff9a6a" label="Preparo" /><em>{num(ready(S) * 100)}%</em></div>{t.length > 0 && <div class="kinrow">{t.map((c) => <button type="button" class="kin" key={c.id} onClick={() => { game.selectColonist(c.id); game.focus(c.pos, 24); }}><Portrait c={c} s={32} /><small>{c.name}</small></button>)}</div>}<div class="row"><Btn small kind="main" icon="rescuePost" onClick={() => game.toggle('rescue')}>Equipe e treino</Btn></div></>; }
