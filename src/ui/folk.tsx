import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS, type BId } from '../data/buildings';
import { DYES, DYE_NAMES, HATS, SEW, SUIT, SUITS, type Fit } from '../data/clothes';
import { COUNCIL, MOTION, MOTIONS } from '../data/council';
import { FAMILY, GIFTS, PLACES, type PlaceId } from '../data/family';
import { HURT } from '../data/jeep';
import { BONDS, DREAM, LIKE, MENTOR } from '../data/traits';
import { SKILL_NAMES, type AlbumPage, type Colonist, type SkillKey } from '../sim/state';
import { away } from '../sim/systems/orbit';
import { gone } from '../sim/systems/life';
import { isAdult, isKid, person, stage } from '../sim/systems/population';
import { bestMentor, bondLevel, dreamNeed, dreamPart, dropMentor, friendsOf, masterTitle, pupilsOf, setMentor, talesOf, traitsOf, whyNoMentor } from '../sim/systems/social';
import { ageOf, bdayIn, giveGift, happy, isBday, planWed, wedCost, wedWait, whyNoGift, whyNoWed } from '../sim/systems/family';
import { cancelFit, fitCost, fitOf, orderFit, orderOf, sewing, whyNoFit } from '../sim/systems/clothes';
import { councilReady, decide, hallOpen, pace, tally, whyNoVote } from '../sim/systems/council';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Cost, Ic, Portrait } from './icons';
import { Face } from './portrait';
import { listed, num, one, span } from './text';
import { hue } from './hud';

const shut = () => { game.panel = null; game.ui(); };
const all = () => [...game.sim.s.colonists, ...away(game.sim)];
/** Qualquer pessoa da colônia, esteja na vila, em viagem ou no céu. */
export const anyone = (id?: string) => all().find((c) => c.id === id);
/** Inclui quem já partiu: para álbuns e lembranças. */
const ever = (id: string) => anyone(id) ?? gone(game.sim, id);
const go = (c: Colonist) => { game.panel = null; if (person(game.sim, c.id)) { game.selectColonist(c.id); game.focus(c.pos, 24); } else game.note(`${c.name} está longe da vila agora`); };
export const buildIt = (id: BId) => { game.focusBuild = id; game.panel = null; game.toggle('build'); };
export const Who = ({ c, s = 34, t }: { c: Colonist; s?: number; t?: string }) => <button type="button" class="kin" onClick={() => go(c)}><Portrait c={c} s={s} /><small>{t ?? c.name}</small></button>;
const dayOf = (t: number) => Math.floor(t / 480) + 1;

// ------------------------------------------------------------ ficha da pessoa
export function HurtBox({ c, rest }: { c: Colonist; rest: () => void }) {
  const h = c.hurt; if (!h) return null; const d = HURT[h.id];
  return <div class="sickbox" style={{ '--c': '#ffb27a' } as never}><b><Ic n="band" s={16} />{d.name}</b><p>{d.desc}</p><div class="kv"><span>Curando</span><Bar v={h.t / h.dur} c="#ffb27a" label="Curando" /><em>{num((h.t / h.dur) * 100)}%</em></div><Btn small kind="main" icon="bed" onClick={rest}>Repousar (sara 3 vezes mais rápido)</Btn></div>;
}
/** Quem é a pessoa: jeito, gostos, sonho, amigos, mestre e histórias. */
export function SoulP({ c }: { c: Colonist }) {
  const S = game.sim, s = c.soul, fr = friendsOf(S, c, 5), tl = talesOf(S, c.id).slice(0, 4), title = masterTitle(S, c), dream = s && DREAM[s.dream], need = dreamNeed(c), part = dreamPart(S, c); if (!s) return null;
  return <>{(happy(S, c) || title) && <p class="tags">{happy(S, c) && <i class="joy"><Ic n="smile" s={13} /> Alegria: trabalha {num((FAMILY.boost - 1) * 100)}% melhor</i>}{title && <i><Ic n="cap" s={13} /> {title}</i>}</p>}
    <h4>Jeito de ser</h4><div class="traits">{traitsOf(c).map((t) => <div key={t.id}><Ic n={t.icon} s={19} /><span><b>{t.name}</b><small>{t.desc}</small></span></div>)}</div>
    <p class="line"><span>Gosta de</span><b class="like"><Ic n={LIKE[s.like].icon} s={15} />{LIKE[s.like].name}</b></p><p class="line"><span>Dispensa</span><b class="like no"><Ic n={LIKE[s.not].icon} s={15} />{LIKE[s.not].name}</b></p>
    {!isKid(c) && dream && <><h4>Sonho</h4><div class={cx('dream', !!s.done && 'done')}><Ic n="star" s={20} fill={!!s.done} /><span><b>{dream.name}</b><small>{s.done ? `Realizado no dia ${dayOf(s.done)}: ${dream.done}.` : dream.how}</small>{!s.done && <Bar v={part} c="#ffd97a" h={4} label="Sonho" />}{!s.done && need > 1 && <em>{num(Math.floor(part * need + 1e-6))} de {need}</em>}</span></div></>}
    <h4>Amizades</h4>{fr.length ? <div class="pals">{fr.map(({ c: o, v }) => <button type="button" key={o.id} onClick={() => go(o)}><Portrait c={o} s={32} /><span><b>{o.name}</b><small><Ic n={BONDS[bondLevel(v)].icon} s={12} />{BONDS[bondLevel(v)].name}</small><Bar v={v / 100} c="#ff9cc2" h={4} label="Amizade" /></span></button>)}</div> : <Empty>Ainda está conhecendo todo mundo. Conversas nas horas livres viram amizade.</Empty>}
    <MentorP c={c} />
    {tl.length > 0 && <><h4>Histórias</h4>{tl.map((t, i) => <p class="tale" key={i}><Ic n={t.icon} s={15} /><span>{t.text}</span><em>dia {dayOf(t.t)}</em></p>)}</>}</>;
}
function MentorP({ c }: { c: Colonist }) {
  const S = game.sim, [open, set] = useState(false), pu = pupilsOf(S, c.id), m = c.mentor && anyone(c.mentor.id), best = m || isKid(c) ? null : bestMentor(S, c), k0 = best?.k ?? 'build', [k, setK] = useState<SkillKey>(k0); if (isKid(c)) return null;
  const list = open ? S.adults.map((x) => ({ x, why: whyNoMentor(S, x, c, k) })).filter((o) => o.x !== c).sort((a, b) => +!!a.why - +!!b.why || S.skillLevel(b.x, k) - S.skillLevel(a.x, k)) : [];
  return <>{(pu.length > 0 || m || best || open) && <h4>Mestres e aprendizes</h4>}
    {pu.length > 0 && <div class="kins"><span>Ensina</span><div class="kinrow">{pu.map((p) => <Who key={p.id} c={p} s={32} t={`${p.name}: ${SKILL_NAMES[p.mentor!.k].toLowerCase()}`} />)}</div></div>}
    {m ? <div class="task now"><Portrait c={m} s={28} /><span class="grow1">Aprende {SKILL_NAMES[c.mentor!.k].toLowerCase()} com {m.name}{c.mentor!.near ? ', lado a lado agora' : ''}</span><Btn small icon="x" kind="ghost" label="Encerrar" onClick={() => { dropMentor(c); game.ui(); }} /></div>
      : best && !open ? <div class="row"><Btn small kind="main" icon="cap" onClick={() => { setMentor(S, best.m, c, best.k); game.ui(); }}>Aprender {SKILL_NAMES[best.k].toLowerCase()} com {best.m.name}</Btn><Btn small onClick={() => { setK(best.k); set(true); }}>Escolher</Btn></div> : null}
    {open && !m && <div class="pickm"><div class="seg wrap">{(Object.keys(SKILL_NAMES) as SkillKey[]).map((q) => <Btn small key={q} on={k === q} onClick={() => setK(q)}>{SKILL_NAMES[q]}</Btn>)}</div>{list.slice(0, 5).map(({ x, why }) => <div class="helper" key={x.id}><Portrait c={x} s={32} /><span class="gw"><b>{x.name}</b><small>{why ?? `Nível ${S.skillLevel(x, k)} em ${SKILL_NAMES[k].toLowerCase()}`}</small></span><Btn small kind={why ? undefined : 'main'} disabled={!!why} onClick={() => { if (setMentor(S, x, c, k)) set(false); game.ui(); }}>Aprender</Btn></div>)}<p class="mut">Perto de quem ensina, a prática rende {num((MENTOR.near - 1) * 100)}% mais.</p></div>}</>;
}
/** Aniversário e presente. */
export function BdayP({ c }: { c: Colonist }) {
  const S = game.sim, today = isBday(S, c), n = bdayIn(S, c), a = ageOf(c); return <><p class="line"><span><Ic n="cake" s={15} /> Aniversário</span><b>{today ? 'Hoje!' : n === 1 ? 'amanhã' : `em ${n} dias`}{a > 0 && <small class="mut">, {a} {a === 1 ? 'ano' : 'anos'}</small>}</b></p>
    {today && (c.gift === S.day ? <p class="why">Já ganhou presente hoje.</p> : <div class="gifts">{GIFTS.map((g) => { const why = whyNoGift(S, c, g.id), hit = c.soul && g.likes.includes(c.soul.like); return <button type="button" key={g.id} class={cx(hit && 'hit', why && 'off')} onClick={() => { if (why) game.note(why); else { giveGift(S, c, g.id); game.chime('good'); game.ui(); } }}><Ic n={g.icon} s={20} /><b>{g.name}</b><Cost bag={g.cost} stock={S.s.stock} s={13} />{hit && <em>vai amar</em>}</button>; })}</div>)}</>;
}
/** Casamento de um casal que ainda não festejou. */
export function WedP({ c }: { c: Colonist }) {
  const S = game.sim, F = S.s.family, b = anyone(c.partner), [pl, setP] = useState<PlaceId>('plaza'), [rich, setR] = useState(false); if (!b) return null; if (c.wed) return <p class="line"><span><Ic n="heart" s={15} /> Casamento</span><b>Celebrado com {b.name}</b></p>;
  const mine = F.plan && (F.plan.a === c.id || F.plan.b === c.id), now = F.on?.k === 'wed' && (F.on.a === c.id || F.on.b === c.id); if (mine || now) return <p class="why"><Ic n="heart" s={14} /> {now ? 'O casamento está acontecendo agora!' : `Casamento marcado ${PLACES[F.plan!.place].name.toLowerCase()}. ${wedWait(S) ?? 'Começa em instantes'}.`}</p>;
  const why = whyNoWed(S, c, rich); return <div class="wedp"><h4>Casamento de {c.name} e {b.name}</h4><div class="places">{(Object.keys(PLACES) as PlaceId[]).map((p) => <button type="button" key={p} class={cx(pl === p && 'on')} onClick={() => setP(p)}><Ic n={PLACES[p].icon} s={20} /><b>{PLACES[p].name}</b><small>{PLACES[p].text}</small></button>)}</div>
    <div class="row"><div class="seg"><Btn small on={!rich} onClick={() => setR(false)}>Simples</Btn><Btn small on={rich} onClick={() => setR(true)}>Festão</Btn></div><Btn small kind={why ? undefined : 'main'} icon="heart" disabled={!!why} onClick={() => { if (planWed(S, c, pl, rich)) { game.chime('good'); shut(); } }}>Marcar <Cost bag={wedCost(S, rich)} stock={S.s.stock} s={14} /></Btn></div>{why && <small class="lim">{why}</small>}</div>;
}

// ------------------------------------------------------------ álbum da família
const PK: Record<AlbumPage['k'], { t: string; i: string }> = { wed: { t: 'Casamento', i: 'heart' }, bday: { t: 'Aniversário', i: 'cake' }, born: { t: 'Nascimento', i: 'baby' }, grad: { t: 'Formatura', i: 'cap' }, dream: { t: 'Sonho', i: 'star' }, moon: { t: 'Na lua', i: 'moon' }, bye: { t: 'Despedida', i: 'leaf' } };
export function Album() {
  const [pair, setPair] = useState<Colonist | null>(null), S = game.sim, F = S.s.family, [flt, set] = useState<AlbumPage['k'] | 'all'>('all'), [big, setBig] = useState<AlbumPage | null>(null), next = [...S.s.colonists].map((c) => ({ c, n: isBday(S, c) && F.day < S.day ? 0 : bdayIn(S, c) })).sort((a, b) => a.n - b.n).slice(0, 6), pages = [...F.album].reverse(), kinds = (Object.keys(PK) as AlbumPage['k'][]).filter((k) => pages.some((p) => p.k === k)), couples = S.s.colonists.filter((c) => c.partner && c.id < c.partner && !c.wed && person(S, c.partner) && !(F.on?.k === 'wed' && F.on.who.includes(c.id)));
  const list = pages.filter((p) => flt === 'all' || p.k === flt); return <Modal wide title="Álbum da família" sub={pages.length ? `${pages.length} ${pages.length === 1 ? 'lembrança' : 'lembranças'}` : 'As primeiras páginas ainda estão em branco'} onClose={shut} extra={<Btn icon="tree" onClick={() => game.toggle('tree')}>Árvore</Btn>}>
    <h4>Próximos aniversários <label class="ck"><input type="checkbox" checked={F.auto} onChange={(e) => { F.auto = e.currentTarget.checked; game.ui(); }} />Fazer bolo e reunir a vila</label></h4><div class="kinrow">{next.map(({ c, n }) => <Who key={c.id} c={c} s={42} t={`${c.name}, ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `${n} dias`}`} />)}</div>
    {couples.length > 0 && (couples.length === 1 ? <WedP c={couples[0]} /> : <><h4>Casais que ainda não festejaram</h4><div class="seg wrap">{couples.map((c) => <Btn small key={c.id} icon="heart" on={pair?.id === c.id} onClick={() => setPair(pair?.id === c.id ? null : c)}>{c.name} e {anyone(c.partner)?.name}</Btn>)}</div>{pair && <WedP key={pair.id} c={pair} />}</>)}
    {kinds.length > 1 && <div class="seg wrap albf"><Btn small on={flt === 'all'} onClick={() => set('all')}>Tudo</Btn>{kinds.map((k) => <Btn small key={k} icon={PK[k].i} on={flt === k} onClick={() => set(k)}>{PK[k].t}</Btn>)}</div>}
    {list.length ? <div class="keeps">{list.map((p) => <button type="button" key={p.t + p.text} class="page" onClick={() => setBig(big === p ? null : p)}>{p.img ? <img src={p.img} alt="" loading="lazy" /> : <span class="faces2">{p.who.slice(0, 4).map((id) => { const c = ever(id); return c ? <Portrait key={id} c={c} s={p.who.length > 2 ? 46 : 62} /> : null; })}</span>}<b><Ic n={PK[p.k].i} s={14} />{PK[p.k].t}<em>dia {dayOf(p.t)}</em></b><small>{p.text}</small></button>)}</div> : <Empty>Aniversários, casamentos, formaturas e sonhos realizados aparecem aqui, com foto.</Empty>}
    {big && <div class="scrim over" onClick={() => setBig(null)}><figure class="bigpage">{big.img ? <img src={big.img} alt="" /> : <span class="faces2">{big.who.map((id) => { const c = ever(id); return c ? <Portrait key={id} c={c} s={84} /> : null; })}</span>}<figcaption>{big.text}<em>Dia {dayOf(big.t)}</em></figcaption></figure></div>}
  </Modal>;
}

// ------------------------------------------------------------ ateliê
const Dye = ({ v, set, label }: { v: number; set: (n: number) => void; label: string }) => <div class="dyes" role="group" aria-label={label}><span>{label}</span>{DYES.map((d, i) => <button type="button" key={d} class={cx(v === i && 'on')} style={{ background: d }} aria-label={DYE_NAMES[i]} aria-pressed={v === i} onClick={() => set(i)} />)}</div>;
export function Atelier() {
  const S = game.sim, L = S.s.colonists.filter((c) => stage(c) !== 'baby'), c = L.find((x) => x.id === game.focusWho) ?? L[0], open = S.active('atelier').length > 0, [draft, setD] = useState<Record<string, Fit>>({}); if (!c) return null;
  const f = draft[c.id] ?? orderOf(S, c.id)?.fit ?? fitOf(c), set = (x: Partial<Fit>) => setD({ ...draft, [c.id]: { ...f, ...x } }), why = whyNoFit(S, c, f), ord = orderOf(S, c.id), kid = isKid(c), hats = HATS.filter((h) => !kid || h.kid), now = sewing(S);
  return <Modal wide title="Ateliê de roupas" sub={open ? `${S.s.wear.made} ${S.s.wear.made === 1 ? 'peça costurada' : 'peças costuradas'} até hoje` : 'Falta construir o Ateliê'} onClose={shut}>
    {!open && <p class="why warn">Dá para experimentar tudo no espelho. Para costurar, a colônia precisa do Ateliê. <Btn small kind="main" icon="shirt" onClick={() => buildIt('atelier')}>Construir</Btn></p>}
    <div class="wear"><div class="wearers">{L.map((x) => <button type="button" key={x.id} class={cx(x === c && 'on')} onClick={() => { game.focusWho = x.id; game.ui(); }}><Portrait c={x} s={40} /><small>{x.name}</small>{orderOf(S, x.id) && <Ic n="shirt" s={12} />}</button>)}</div>
      <div class="fitroom"><Face look={{ ...c.look, fit: f }} stage={stage(c)} s={196} /><b>{c.name}</b><small>{kid ? 'Crianças escolhem o chapéu' : `${SUIT[f.suit].name}${f.hat ? ` e ${HATS.find((h) => h.id === f.hat)!.name.toLowerCase()}` : ''}`}</small>
        {ord ? <><p class="line"><span>{ord.t >= 1 ? 'Pronta: falta vestir' : ord === now ? 'Na máquina de costura' : 'Na fila'}</span><b>{num(ord.t * 100)}%</b></p><Bar v={ord.t} c="#ff9cc2" label="Costura" /><Btn small icon="x" onClick={() => { cancelFit(S, c.id); game.ui(); }}>Cancelar encomenda</Btn></>
          : <><Btn kind={why ? undefined : 'main'} icon="shirt" disabled={!!why} onClick={() => { if (orderFit(S, c, f)) { game.chime('good'); const { [c.id]: _, ...rest } = draft; void _; setD(rest); } game.ui(); }}>Costurar <Cost bag={fitCost(c, f)} stock={S.s.stock} s={15} /></Btn>{why && <small class="lim">{why}</small>}{!why && <small class="mut">Cerca de {SEW.time} segundos de costura</small>}</>}</div>
      <div class="closet">{!kid && <><h4>Traje</h4><div class="suits">{SUITS.map((d) => <button type="button" key={d.id} class={cx(f.suit === d.id && 'on')} onClick={() => set({ suit: d.id })}><b>{d.name}</b><small>{d.gain}</small></button>)}</div><p class="mut">{SUIT[f.suit].desc}</p><Dye label="Cor" v={f.c} set={(n) => set({ c: n })} /><Dye label="Detalhe" v={f.d} set={(n) => set({ d: n })} /></>}
        <h4>Cabeça</h4><div class="suits"><button type="button" class={cx(!f.hat && 'on')} onClick={() => set({ hat: null })}><b>Nada</b><small>Vento no cabelo</small></button>{hats.map((d) => <button type="button" key={d.id} class={cx(f.hat === d.id && 'on')} onClick={() => set({ hat: d.id })}><b>{d.name}</b><small>{d.gain}</small></button>)}</div>{f.hat && <Dye label="Cor" v={f.h} set={(n) => set({ h: n })} />}</div></div></Modal>;
}
export function AtelierP() { const S = game.sim, n = S.s.wear.orders.length, o = sewing(S), c = o && anyone(o.id); return <>{c && <><p class="line"><span>Costurando para {c.name}</span><b>{num(o!.t * 100)}%</b></p><Bar v={o!.t} c="#ff9cc2" label="Costura" /></>}{n > 1 && <p class="mut">{n} encomendas na fila</p>}<div class="row"><Btn small kind="main" icon="shirt" onClick={() => game.toggle('wear')}>Abrir o ateliê</Btn></div></>; }

// ------------------------------------------------------------ conselho
const lawText = (name: string) => MOTIONS.flatMap((m) => m.options).find((o) => o.law?.name === name)?.text ?? '';
export function Council() {
  const S = game.sim, C = S.s.council, o = C.open, m = o && MOTION[o.id], by = o && anyone(o.by), n = tally(S), top = Math.max(...n, 0), q = C.quest, tr = C.trust, laws = C.laws.filter((l) => l.until > S.s.time), hall = hallOpen(S), left = COUNCIL.min - S.s.colonists.filter((c) => stage(c) !== 'baby').length;
  return <Modal wide title="Conselho dos moradores" sub={o ? 'Há um pedido em pauta' : councilReady(S) ? C.next > S.day ? `Próxima assembleia em ${C.next - S.day === 1 ? 'um dia' : `${C.next - S.day} dias`}` : 'Próxima assembleia pela manhã' : `Faltam ${left} ${left === 1 ? 'morador' : 'moradores'} para formar o conselho`} onClose={shut} extra={!hall ? <Btn icon="council" onClick={() => buildIt('hall')}>{BUILDINGS.hall.name}</Btn> : undefined}>
    {m && by ? <div class="motion"><div class="speech"><Portrait c={by} s={72} /><div><small>{by.name} pede a palavra</small><h3>{m.title}</h3><blockquote>{m.say}</blockquote></div></div>
      <div class="opts">{m.options.map((x, i) => { const why = whyNoVote(S, i), fans = Object.entries(o!.votes).filter(([, v]) => v === i).map(([id]) => anyone(id)).filter((c): c is Colonist => !!c); return <article key={x.label} class={cx(n[i] === top && 'win')}><header><b>{x.label}</b><em>{n[i]} {n[i] === 1 ? 'voto' : 'votos'}</em></header><p>{x.text}.{x.law && <small> Vale por {COUNCIL.days[hall ? 1 : 0]} dias.</small>}</p><div class="fans">{fans.slice(0, 12).map((c) => <Portrait key={c.id} c={c} s={28} />)}{fans.length > 12 && <em>+{fans.length - 12}</em>}</div><Btn kind={why ? undefined : 'main'} icon="check" disabled={!!why} onClick={() => { decide(S, i); game.chime('good'); game.ui(); }}>Decidir assim{x.cost && <Cost bag={x.cost} stock={S.s.stock} s={15} />}</Btn>{why && <small class="lim">{why}</small>}</article>; })}</div>
      <p class="mut">Seguir a maioria aumenta a confiança. Dá para ir contra, mas a vila lembra. Sem resposta em {span(Math.max(0, COUNCIL.wait - o!.t))}, o conselho decide sozinho.</p></div>
      : <p class="desc">{councilReady(S) ? 'De tempos em tempos alguém pede a palavra. A vila vota, e você decide: a escolha muda as regras do dia a dia.' : 'Com cinco pessoas já crescidas o bastante para falar, a vila começa a fazer assembleias.'}</p>}
    <div class="cgrid"><div><h4>Confiança <em>{num(tr)}%</em></h4><Bar v={tr / 100} c={hue(tr / 100)} label="Confiança" /><p class="mut">{C.n ? `Hoje a vila trabalha ${pace(S) >= 1 ? `${one((pace(S) - 1) * 100)}% mais rápido` : `${one((1 - pace(S)) * 100)}% mais devagar`} por causa dela.` : 'Vila que confia trabalha com mais gosto.'}</p>
      {q && <><h4>Promessa</h4><p class="why">{MOTION[q.id].title}: {MOTION[q.id].want!.slice(0, 3).map((t) => BUILDINGS[t].name).join(' ou ')}, em até {span(q.until - S.s.time)}.</p><div class="row"><Btn small kind="main" icon="build" onClick={() => buildIt(MOTION[q.id].want!.find((t) => S.unlocked(t)) ?? MOTION[q.id].want![0])}>Construir</Btn></div></>}</div>
      <div><h4>Leis em vigor <em>{laws.length} de {COUNCIL.laws[hall ? 1 : 0]}</em></h4>{laws.length ? laws.map((l) => <div class="law" key={l.name}><Ic n="council" s={18} /><span><b>{l.name}</b><small>{lawText(l.name)}</small></span><em>{span(l.until - S.s.time)}</em></div>) : <Empty>Nenhuma por enquanto.</Empty>}</div>
      {C.log.length > 0 && <div><h4>Ata</h4>{[...C.log].reverse().slice(0, 6).map((l) => <p class="tale" key={l.t}><span>{l.text}</span><em>dia {dayOf(l.t)}</em></p>)}</div>}</div></Modal>;
}
export function HallP() { const S = game.sim, C = S.s.council; return <><p class="line"><span>Confiança</span><b>{num(C.trust)}%</b></p><p class="mut">{C.open ? 'Há um pedido esperando a sua decisão.' : 'Aqui as leis duram mais e a pauta anda melhor.'}</p><div class="row"><Btn small kind="main" icon="council" onClick={() => game.toggle('council')}>Conselho</Btn></div></>; }
/** Aviso no alto da tela enquanto há pedido em pauta. */
export function CouncilPill() { const S = game.sim, o = S.s.council.open; if (!o || game.panel === 'council') return null; const by = anyone(o.by); return <button type="button" class="riding glass soon call2" onClick={() => game.toggle('council')}>{by ? <Portrait c={by} s={30} /> : <Ic n="council" s={18} />}<span><b>{MOTION[o.id].title}</b><small>{by?.name} pede a palavra. Toque para decidir</small></span></button>; }
/** Cerimônia marcada ou acontecendo. */
export function FamilyPill() {
  const S = game.sim, F = S.s.family, on = F.on; if (on?.k === 'bye') { const g = gone(S, on.a); return g ? <div class="riding glass soon"><Ic n="leaf" s={18} /><span><b>Despedida de {g.name}</b><small>A vila se reúne em volta da árvore nova</small></span><Btn small icon="eye" onClick={() => { game.unfollow(); game.focus(on.at, 18); }}>Ver</Btn></div> : null; }
  const a = anyone(on?.a ?? F.plan?.a), b = anyone(on?.b ?? F.plan?.b); if (!a || (!on && !F.plan) || on?.k === 'council') return null;
  const wed = on ? on.k === 'wed' : true; return <div class="riding glass soon fest"><Ic n={wed ? 'heart' : 'cake'} s={18} /><span><b>{wed ? `Casamento de ${a.name} e ${b?.name ?? ''}` : `Aniversário de ${listed(on!.who.slice(0, on!.n ?? 1).map((id) => anyone(id)?.name))}`}</b><small>{on ? (on.t < 8 ? 'Todo mundo está chegando' : wed ? (on.t < FAMILY.petals ? 'A cerimônia começou' : 'Viva o casal!') : 'Hora do bolo') : wedWait(S) ?? 'Começa em instantes'}</small></span>{on && <Btn small icon="eye" onClick={() => { game.unfollow(); game.focus(on.at, 20); }}>Ver</Btn>}</div>;
}
