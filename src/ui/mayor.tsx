import { game } from '../game/game';
import { FIGHT, LEAD, MAYOR, VOWS } from '../data/mayor';
import type { MultKey } from '../data/techs';
import { cityHall, back, decree, felt, mayorOf, mood, poll, startRace, vowPart, whyNoDecree, whyNoRace } from '../sim/systems/mayor';
import { fightText, settle, type Verdict } from '../sim/systems/peace';
import { TRAIT } from '../data/traits';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Ic, Portrait } from './icons';
import { Face } from './portrait';
import { gone } from '../sim/systems/life';
import { hue } from './hud';
import { anyone, buildIt } from './folk';
import { num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
const dayOf = (t: number) => Math.floor(t / 480) + 1;
const KEY: Record<MultKey, string> = { gather: 'Coleta', carry: 'Carga por viagem', build: 'Obras', crop: 'Colheitas', speed: 'Passo', regen: 'Natureza', cold: 'Desgaste do clima', research: 'Pesquisa', boat: 'Barcos', rest: 'Descanso', rocket: 'Foguetes' };
const pct = (v: number) => `${v >= 1 ? '+' : '−'}${num(Math.abs(v - 1) * 100)}%`;
/** Bônus e desvantagens de um jeito de liderar, com a aprovação de agora ou no valor de partida. */
export function Sides({ k, app }: { k: keyof typeof LEAD; app?: number }) {
  const d = LEAD[k], v = (n: number, good: boolean) => (app === undefined ? n : felt(n, app, good)); const row = (l: Partial<Record<MultKey, number>>, good: boolean) => (Object.entries(l) as [MultKey, number][]).map(([m, n]) => <li key={m} class={good ? 'up' : 'dn'}><b>{pct(v(n, good))}</b>{KEY[m]}</li>);
  return <ul class="lsides">{row(d.up, true)}{d.friend && <li class="up"><b>{pct(v(d.friend, true))}</b>Amizades</li>}{d.peace && <li class="up"><b>menos</b>Brigas</li>}{d.care && <li class="up"><b>sozinhos</b>Prédios se consertam</li>}{row(d.down, false)}</ul>;
}
export function Mayor() {
  const S = game.sim, M = S.s.mayor, hall = cityHall(S), q = M.race, o = M.on, c = mayorOf(S), d = o && LEAD[o.k], p = q && poll(S), tot = p ? p.votes.reduce((a, b) => a + b, 0) : 0, why = whyNoDecree(S), wr = whyNoRace(S), md = o && mood(S), fx = M.fx && M.fx.until > S.s.time ? LEAD[M.fx.k].decree : null, P = S.s.peace;
  return <Modal wide title="Prefeitura" sub={q ? `Votação em ${span(Math.max(0, MAYOR.race - q.t))}` : o ? `Mandato termina em ${span(Math.max(0, o.until - S.s.time))}` : hall ? wr ?? 'A campanha começa em instantes' : 'A vila ainda não tem uma Prefeitura'} onClose={shut} extra={!hall ? <Btn icon="cityhall" onClick={() => buildIt('cityhall')}>Prefeitura</Btn> : undefined}>
    {q && p && <><p class="desc">Cada pessoa vota em quem conhece melhor e em quem combina com ela. O seu apoio vale {p.push === 1 ? 'um voto' : `${p.push} votos`} a mais, e pode não bastar.</p>
      <div class="opts race">{q.list.map((r, i) => { const x = anyone(r.id), l = LEAD[r.k]; if (!x) return null; const fans = Object.entries(p.by).filter(([, v]) => v === i).map(([id]) => anyone(id)).filter((f) => !!f); return <article key={r.id} class={cx(q.back === i && 'win')} style={{ '--c': l.c } as never}><header><Portrait c={x} s={54} /><span><b>{x.name}</b><em style={{ color: l.c }}><Ic n={l.icon} s={14} />{l.name}</em></span><Btn small kind={q.back === i ? undefined : 'main'} icon={q.back === i ? 'check' : 'vote'} onClick={() => { back(S, q.back === i ? null : i); game.chime('tick'); game.ui(); }}>{q.back === i ? 'Apoiado' : 'Apoiar'}</Btn></header><blockquote>{l.say}</blockquote><Sides k={r.k} /><p class="vow"><Ic n={VOWS[r.vow].icon} s={15} />Promete: {VOWS[r.vow].name(VOWS[r.vow].n).toLowerCase()}</p><Bar v={tot ? p.votes[i] / tot : 0} c={l.c} label="Votos" /><div class="fans">{fans.slice(0, 9).map((f) => <Portrait key={f!.id} c={f!} s={24} />)}{fans.length > 9 && <em>+{fans.length - 9}</em>}<em class="n">{p.votes[i]}</em></div></article>; })}</div></>}
    {o && d && c && <div class="gov" style={{ '--c': d.c } as never}><div class="speech"><Portrait c={c} s={72} /><div><small>{o.row > 1 ? 'Segundo mandato seguido' : 'À frente da vila'}</small><h3>{c.name} <em><Ic n={d.icon} s={15} />{d.name}</em></h3><blockquote>{d.say}</blockquote></div></div>
      <div class="cgrid"><div><h4>Aprovação <em>{num(o.app)}%</em></h4><Bar v={o.app / 100} c={hue(o.app / 100)} label="Aprovação" /><p class="mut">Quanto maior, mais fortes os bônus e mais leves as desvantagens. {o.app < 35 ? 'Abaixo de 18% a vila pede outra eleição.' : ''}</p><ul class="whys">{md!.why.map(([t, n]) => <li key={t} class={n > 0 ? 'up' : 'dn'}><b>{n > 0 ? `+${n}` : `−${-n}`}</b>{t}</li>)}</ul></div>
        <div><h4>Agora na vila</h4><Sides k={o.k} app={o.app} /><p class="mut">Costume do dia: {d.habit.name.toLowerCase()}.</p></div>
        <div><h4>Promessa de campanha</h4><p class="line"><span>{VOWS[o.vow.k].name(VOWS[o.vow.k].n)}</span><b>{o.vow.done ? 'Cumprida' : `${num(vowPart(S, o.vow) * 100)}%`}</b></p><Bar v={o.vow.done ? 1 : vowPart(S, o.vow)} c={d.c} label="Promessa" />
          <h4>Decreto</h4><p class="line"><span>{d.decree.name}</span></p><p class="mut">{d.decree.text}.</p><div class="row"><Btn kind={why ? undefined : 'main'} icon="cityhall" disabled={!!why} onClick={() => { if (decree(S)) game.chime('good'); game.ui(); }}>Assinar</Btn>{why && <small class="lim">{o.decree > S.s.time ? `Outro em ${span(o.decree - S.s.time)}` : why}</small>}</div>{fx && <p class="why">{fx.name}: ainda valendo por {span(M.fx!.until - S.s.time)}</p>}</div></div></div>}
    {!o && !q && <><p class="desc">{hall ? 'Quando houver pessoas adultas para disputar, a vila escolhe quem lidera. Cada jeito de liderar melhora umas coisas e atrapalha outras.' : 'Construa a Prefeitura para a vila eleger quem lidera. Cada jeito de liderar melhora umas coisas e atrapalha outras, e quem está no cargo pode assinar decretos.'}</p>{hall && <div class="row"><Btn kind={wr ? undefined : 'main'} icon="vote" disabled={!!wr} onClick={() => { startRace(S); game.ui(); }}>Chamar eleição</Btn>{wr && <small class="lim">{wr}</small>}</div>}</>}
    {P.list.length > 0 && <div class="row"><Btn icon="fight" onClick={() => { game.panel = 'peace'; game.ui(); }}>{P.list.length === 1 ? 'Há uma briga sem solução' : `Há ${P.list.length} brigas sem solução`}</Btn></div>}
    {M.past.length > 0 && <><h4>Retratos na parede</h4><div class="wall">{[...M.past].reverse().map((x) => { const l = LEAD[x.k], g = anyone(x.id) ?? gone(S, x.id); return <figure key={x.from}>{g ? <Face look={g.look} stage="adult" s={52} /> : <Ic n="cityhall" s={40} />}<figcaption><b>{x.name}</b><small style={{ color: l.c }}>{l.name}</small><small>Dias {dayOf(x.from)} a {dayOf(x.to)}, saiu com {x.app}%{x.kept ? ', cumpriu a promessa' : ''}</small></figcaption></figure>; })}</div></>}</Modal>;
}
/** Brigas em aberto: duas versões e três saídas. */
export function Peace() {
  const S = game.sim, P = S.s.peace;
  return <Modal wide title="Brigas e pazes" sub={P.list.length ? 'Escute os dois lados antes de decidir' : P.solved ? `${P.solved} ${P.solved === 1 ? 'briga resolvida' : 'brigas resolvidas'}` : 'Tudo em paz'} onClose={shut}>
    {P.list.map((f) => { const d = fightText(f), a = anyone(f.a), b = anyone(f.b); if (!a || !b) return null; const end = (v: Verdict) => { settle(S, f, v); game.ui(); }, soul = (c: typeof a) => c.soul ? c.soul.traits.map((t) => TRAIT[t].name.toLowerCase()).join(' e ') : ''; return <article class="fightc" key={f.k + f.a}><h3><Ic n={d.icon} s={19} />{d.title}</h3><div class="mduel"><div><Portrait c={a} s={62} /><b>{a.name}</b><small>{soul(a)}</small><blockquote>{d.a}</blockquote></div><Ic n="fight" s={26} /><div><Portrait c={b} s={62} /><b>{b.name}</b><small>{soul(b)}</small><blockquote>{d.b}</blockquote></div></div>
      <div class="mpicks">{(['a', 'mid', 'b'] as Verdict[]).map((v) => <Btn key={v} icon={v === 'mid' ? 'heart' : 'check'} onClick={() => end(v)}>{d.opts[v]}<small>{v === 'mid' ? 'Meio-termo' : `Dar razão a ${v === 'a' ? a.name : b.name}`}</small></Btn>)}</div><p class="mut">Enquanto durar, os dois trabalham {num((1 - FIGHT.work) * 100)}% mais devagar e não se falam. Uma saída justa deixa a amizade mais forte do que antes.</p></article>; })}
    {!P.list.length && <Empty>Ninguém está de mal com ninguém. Quando duas pessoas se desentenderem, as duas versões aparecem aqui.</Empty>}
    {P.log.length > 0 && <><h4>Como terminou</h4>{[...P.log].reverse().slice(0, 8).map((l) => <p class="tale" key={l.t + l.a}><span><Ic n={l.how === 'fair' ? 'heart' : l.how === 'fine' ? 'check' : 'fight'} s={14} /> {l.a} e {l.b}. {l.end}</span><em>dia {dayOf(l.t)}</em></p>)}</>}</Modal>;
}
export function CityHallP() { const S = game.sim, M = S.s.mayor, c = mayorOf(S), o = M.on; return <>{o && c ? <><p class="line"><span>{c.name}, {LEAD[o.k].name}</span><b>{num(o.app)}%</b></p><Bar v={o.app / 100} c={LEAD[o.k].c} label="Aprovação" /></> : <p class="mut">{M.race ? 'A campanha está na rua.' : whyNoRace(S) ?? 'A eleição começa logo.'}</p>}<div class="row"><Btn small kind="main" icon="cityhall" onClick={() => game.toggle('mayor')}>Prefeitura</Btn>{S.s.peace.list.length > 0 && <Btn small icon="fight" onClick={() => game.toggle('peace')}>Brigas</Btn>}</div></>; }
/** Quem lidera, na ficha da pessoa; ou com quem ela está de mal. */
export function CivicTag({ id }: { id: string }) {
  const S = game.sim, o = S.s.mayor.on, f = S.s.peace.list.find((x) => x.a === id || x.b === id), e = f && anyone(f.a === id ? f.b : f.a); return <>{o?.id === id && <button type="button" class="civic" style={{ '--c': LEAD[o.k].c } as never} onClick={() => game.toggle('mayor')}><Ic n="cityhall" s={15} /><span>Lidera a vila: {LEAD[o.k].name}</span><em>{num(o.app)}%</em></button>}{e && <button type="button" class="civic mad" onClick={() => game.toggle('peace')}><Ic n="fight" s={15} /><span>De mal com {e.name}</span><em>Resolver</em></button>}</>;
}
/** Avisos no alto da tela: campanha na rua e brigas esperando alguém. */
export function MayorPill() {
  const S = game.sim, q = S.s.mayor.race, f = S.s.peace.list[0], a = f && anyone(f.a), b = f && anyone(f.b);
  return <>{q && game.panel !== 'mayor' && <button type="button" class="riding glass soon call2" onClick={() => game.toggle('mayor')}><Ic n="vote" s={18} /><span><b>Eleição na vila</b><small>{q.back === null ? 'Escolha quem apoiar' : `Você apoia ${anyone(q.list[q.back]?.id)?.name ?? ''}`}, votação em {span(Math.max(0, MAYOR.race - q.t))}</small></span></button>}{f && a && b && game.panel !== 'peace' && <button type="button" class="riding glass soon call2 mad" onClick={() => game.toggle('peace')}><Portrait c={a} s={26} /><Portrait c={b} s={26} /><span><b>{fightText(f).title}</b><small>{a.name} e {b.name} estão de mal</small></span></button>}</>;
}
