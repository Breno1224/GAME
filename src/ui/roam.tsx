import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { DISEASE } from '../data/diseases';
import { EXT, type SpId } from '../data/fossils';
import { HURT, JEEP, KITS, REGIONS, TRIP_EVENTS, type KitId, type RegionId } from '../data/jeep';
import { RELIC } from '../data/relics';
import { SHAPES, SHAPE_IDS, SHAPING } from '../data/shape';
import { TRAIT } from '../data/traits';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import type { JeepS, TripLog } from '../sim/state';
import { isAdult } from '../sim/systems/population';
import { answer, buildJeep, garage, jeepFolk, regionDir, regions, startTrip, supplies, travellers, tripBack, whyNoJeep, whyNoTrip } from '../sim/systems/jeep';
import { cancelShape } from '../sim/systems/shape';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Cost, Ic, Portrait, Res } from './icons';
import { Head, IO } from './select';
import { anyone, buildIt, Who } from './folk';
import { bagText, num, span } from './text';
import { touch } from './screen';

const shut = () => { game.panel = null; game.ui(); };
const DAY = 480, away = (J: JeepS) => ['go', 'camp', 'ask'].includes(J.ph);
export const jeepText = (): string => { const J = game.sim.s.jeep; if (!J) return 'Sem jipe'; const r = J.region && REGIONS[J.region].name; return J.ph === 'build' ? `Em montagem, ${num(J.prog * 100)}%` : J.ph === 'dock' ? 'Na garagem, pronto' : J.ph === 'board' ? 'Equipe embarcando' : J.ph === 'ask' ? 'No rádio: a equipe pede uma decisão' : J.ph === 'camp' ? `Acampamento: ${r}` : J.cut || (J.days * DAY - J.left) / (J.days * DAY) > 0.58 ? 'Voltando para casa' : `A caminho: ${r}`; };
const dayN = (J: JeepS) => Math.min(J.days, Math.floor((J.days * DAY - J.left) / DAY) + 1);

// ------------------------------------------------------------ jipe
const risk = (v: number) => (v < 0.4 ? ['Tranquilo', '#7ef5a2'] : v < 0.6 ? ['Arriscado', '#ffd166'] : ['Perigoso', '#ff8f6b']);
const Diary = ({ l }: { l: TripLog[] }) => <ol class="diary">{l.map((x, i) => <li key={i}><em>dia {x.day}</em><div><p>{x.text}{x.alone && <small> (decidiram sozinhos)</small>}</p>{(x.gain || x.hurt || x.sick || x.bone || x.relic) && <span class="loot">{x.gain && <IO bag={x.gain} />}{x.bone && <i class="ok"><Ic n="bone" s={14} />osso de {EXT[x.bone as SpId]?.name ?? 'espécie antiga'}</i>}{x.relic && <i class="ok"><Ic n="museum" s={14} />{RELIC[x.relic]?.name ?? 'peça para o museu'}</i>}{x.hurt && <i class="bad"><Ic n="band" s={14} />{HURT[x.hurt].name}</i>}{x.sick && <i class="bad"><Ic n="virus" s={14} />{DISEASE[x.sick as keyof typeof DISEASE]?.name}</i>}</span>}</div></li>)}</ol>;
function Radio() {
  const S = game.sim, J = S.s.jeep, a = J?.ask; if (!J || !a) return null; const ev = TRIP_EVENTS.find((e) => e.id === a.ev)!, w = J.crew.find((c) => c.id === a.who) ?? J.crew[0]; if (!w) return null; const say = (i: 0 | 1) => { answer(S, i); game.ui(); };
  return <div class="radioq"><div class="speech"><Portrait c={w} s={54} /><div><small>{w.name}, no rádio</small><p>{ev.text}</p></div></div><div class="row">{ev.opts.map((o, i) => <Btn small key={o.label} kind={i ? undefined : 'main'} onClick={() => say(i as 0 | 1)}>{o.label.replace('{x}', w.name)}</Btn>)}</div><small class="mut">Sem resposta em {span(Math.max(0, JEEP.wait - J.t))}, a equipe decide sozinha.</small></div>;
}
export function Jeep() {
  const S = game.sim, J = S.s.jeep, g = garage(S), site = S.s.buildings.some((b) => b.type === 'garage' && b.state === 'site'), [reg, setR] = useState<RegionId>('coast'), [who, setW] = useState<string[]>([]), [days, setD] = useState(1), [kits, setK] = useState<KitId[]>([]), [rep, setRep] = useState(!!J?.report);
  const can = travellers(S), ids = who.filter((i) => can.some((c) => c.id === i)), D = REGIONS[reg], d = Math.max(days, D.min), why = whyNoTrip(S, ids, reg, d, kits), nj = whyNoJeep(S), R0 = J?.report;
  return <Modal wide title={J ? `Jipe ${J.name}` : 'Jipe de exploração'} sub={J ? jeepText() : 'Quatro lugares e o mundo inteiro'} onClose={shut} extra={J && J.ph !== 'build' ? <div class="seg">{R0 && J.ph === 'dock' && <Btn small icon="log" on={rep} onClick={() => setRep(!rep)}>Última viagem</Btn>}<Btn small icon="eye" onClick={() => { shut(); game.tail({ k: 'jeep', id: 0 }); }}>Acompanhar</Btn></div> : undefined}>
    {!J ? <div class="curres"><div><h3>{g ? 'Montar o jipe' : 'Falta uma garagem'}</h3><p>{g ? 'Rodas largas, flutuadores e um rádio. A equipe da oficina monta em cerca de um minuto.' : site ? 'A Garagem está em obra.' : S.unlocked('garage') ? 'Construa a Garagem e monte o jipe nela. Depois é só escolher quem vai e para onde.' : 'A tecnologia Jipe anfíbio libera a Garagem.'}</p>{g && nj && <small class="lim">{nj}</small>}</div>{g ? <Btn kind={nj ? undefined : 'main'} icon="jeep" disabled={!!nj} onClick={() => { buildJeep(S); game.ui(); }}>Montar <Cost bag={JEEP.cost} stock={S.s.stock} s={16} /></Btn> : !site && <Btn kind="main" icon="build" disabled={!S.unlocked('garage')} onClick={() => buildIt('garage')}>Construir a Garagem</Btn>}</div>
      : J.ph === 'build' ? <><p class="desc">O jipe está sendo montado ao lado da Garagem.</p><Bar v={J.prog} c="#ffb648" h={9} label="Montagem" /></>
        : away(J) || J.ph === 'board' ? <Trip J={J} />
          : rep && R0 ? <Report J={J} close={() => setRep(false)} />
            : <><h4>Para onde</h4><div class="regs">{regions(S).map((r) => { const x = REGIONS[r], [t, c] = risk(x.risk); return <button type="button" key={r} class={cx(reg === r && 'on')} onClick={() => setR(r)}><Ic n={x.icon} s={24} /><span><b>{x.name}</b><small>{x.desc}</small><em style={{ color: c }}>{t}</em>{x.min > 1 && <em>mínimo {x.min} dias</em>}<em>a {num(angle(regionDir(S, r), S.planet.base) * R)} m</em></span></button>; })}</div>
              <h4>Quem vai <em>{ids.length} de {JEEP.seats}</em></h4><div class="minis">{S.s.colonists.filter(isAdult).map((c) => { const ok = can.includes(c), on = ids.includes(c.id), good = c.soul?.traits.map((t) => TRAIT[t]).find((t) => t.hurt || t.nurse || t.carry || t.learn); return <button type="button" key={c.id} class={cx('mini', on && 'on', !ok && 'off')} onClick={() => { if (!ok) return game.note(`${c.name} não está em condições de viajar agora`); setW(on ? ids.filter((x) => x !== c.id) : [...ids.slice(-(JEEP.seats - 1)), c.id]); }}><Portrait c={c} s={38} /><span><b>{c.name}</b><small>{c.sick ? 'Doente' : c.hurt ? 'Se recuperando' : good ? good.name : c.role}</small></span></button>; })}</div>
              <div class="tripset"><div><h4>Duração</h4><div class="seg">{JEEP.days.map((n) => <Btn key={n} small on={d === n} disabled={n < D.min} onClick={() => setD(n)}>{n} {n === 1 ? 'dia' : 'dias'}</Btn>)}</div><p class="mut">Cada dia de viagem dura {span(DAY)}. Mais dias, mais achados e mais sustos.</p></div>
                <div><h4>Levar também</h4><div class="kits">{(Object.keys(KITS) as KitId[]).map((k) => <button type="button" key={k} class={cx(kits.includes(k) && 'on')} aria-pressed={kits.includes(k)} onClick={() => setK(kits.includes(k) ? kits.filter((x) => x !== k) : [...kits, k])}><Ic n={KITS[k].icon} s={18} /><span><b>{KITS[k].name}</b><small>{KITS[k].text}</small></span><Cost bag={KITS[k].cost} stock={S.s.stock} s={13} /></button>)}</div></div></div>
              <div class="gobar"><span>Pode trazer {bagText(D.loot).replace(/\d+ /g, '')}, peças para o museu e ossos.{why && <small class="lim"> {why}.</small>}</span><Btn kind={why ? undefined : 'main'} icon="jeep" disabled={!!why} onClick={() => { if (startTrip(S, ids, reg, d, kits)) { game.chime('order'); setW([]); shut(); } }}>Partir <Cost bag={supplies(Math.max(1, ids.length), d, kits)} stock={S.s.stock} s={16} /></Btn></div></>}
  </Modal>;
}
function Trip({ J }: { J: JeepS }) {
  const D = REGIONS[J.region!], k = 1 - J.left / (J.days * DAY); return <><p class="desc">{D.desc}</p>{J.ph === 'board' ? <p class="why">{J.want.map((i) => anyone(i)?.name).join(', ')} {J.want.length > 1 ? 'estão embarcando' : 'embarca agora'}.</p> : <div class="kv"><span>Dia {dayN(J)} de {J.days}</span><Bar v={k} mark={J.cut ? undefined : 0.5} c="#ffb648" h={9} label="Viagem" /><em>volta em {span(J.left)}</em></div>}
    <Radio /><div class="moonp"><div><h4>Equipe</h4><div class="kinrow">{jeepFolk(game.sim).map((c) => <Who key={c.id} c={c} s={42} t={c.hurt ? `${c.name}: ${HURT[c.hurt.id].name.toLowerCase()}` : c.name} />)}</div><h4>No bagageiro</h4>{Object.keys(J.hold).length ? <IO bag={J.hold} /> : <p class="mut">Vazio por enquanto</p>}{away(J) && !J.cut && <div class="row"><Btn small icon="home" onClick={() => { game.confirm = { text: 'Chamar a equipe de volta antes da hora?', yes: 'Chamar', act: () => tripBack(game.sim) }; game.ui(); }}>Voltar mais cedo</Btn></div>}</div><div><h4>Diário de viagem</h4>{J.log.length ? <Diary l={[...J.log].reverse()} /> : <Empty>Ainda sem notícias.</Empty>}</div></div></>;
}
function Report({ J, close }: { J: JeepS; close: () => void }) {
  const r = J.report!; return <><div class="curres"><div><h3>{REGIONS[r.region].name}, {r.days} {r.days === 1 ? 'dia' : 'dias'}</h3><div class="kinrow">{r.who.map((id) => anyone(id)).map((c) => c && <Who key={c.id} c={c} s={42} />)}</div></div><div class="cr"><small>Trouxeram</small>{Object.keys(r.bag).length ? <IO bag={r.bag} /> : <b>Só histórias</b>}</div></div>
    {(r.hurt.length > 0 || r.ill.length > 0) && <p class="why warn">{[...r.hurt.map((h) => `${anyone(h.id)?.name}: ${HURT[h.h].name.toLowerCase()}`), ...r.ill.map((h) => `${anyone(h.id)?.name}: ${DISEASE[h.d as keyof typeof DISEASE].name.toLowerCase()}`)].join('; ')}. Repouso ou a Casa de banho ajudam a sarar.</p>}
    <h4>Diário de viagem</h4><Diary l={r.log} /><div class="row"><Btn kind="main" icon="jeep" onClick={close}>Planejar outra viagem</Btn></div></>;
}
/** Cartão do rádio no alto da tela: decisões da viagem e a chegada. */
export function JeepCard() {
  const S = game.sim, J = S.s.jeep; if (!J || game.panel === 'jeep' || game.onMoon) return null;
  if (J.ph === 'ask' && J.ask) return <div class="divecard glass jeepc"><header><Ic n="jeep" s={20} /><b>{REGIONS[J.region!].name}</b><small>dia {dayN(J)} de {J.days}</small><Btn small icon="eye" kind="ghost" label="Acompanhar" onClick={() => game.tail({ k: 'jeep', id: 0 })} /></header><Radio /></div>;
  if (game.jeepNews && J.report) return <button type="button" class="riding glass soon" onClick={() => { game.jeepNews = false; game.toggle('jeep'); }}><Ic n="jeep" s={18} /><span><b>A expedição voltou</b><small>Toque para ver o que trouxeram</small></span></button>;
  return null;
}
export function GarageP() { const J = game.sim.s.jeep; return <>{J && <p class="line"><span>{J.name}</span><b>{jeepText()}</b></p>}<div class="row"><Btn small kind="main" icon="jeep" onClick={() => game.toggle('jeep')}>{J ? 'Explorar o mundo' : 'Montar o jipe'}</Btn></div></>; }
export function JeepP() {
  const J = game.sim.s.jeep; if (!J) return null; return <><Head pic={<span class="npic" style={{ color: '#ff9a4a' }}><Ic n="jeep" s={34} /></span>} title={`Jipe ${J.name}`} sub={jeepText()} dir={J.pos} />{away(J) && <><div class="kv"><span>Dia {dayN(J)} de {J.days}</span><Bar v={1 - J.left / (J.days * DAY)} c="#ffb648" label="Viagem" /><em>{span(J.left)}</em></div><h4>No bagageiro</h4>{Object.keys(J.hold).length ? <IO bag={J.hold} /> : <p class="mut">Vazio por enquanto</p>}</>}<p class="line"><span>Viagens</span><b>{J.trips}</b></p><div class="row foot"><Btn small kind="main" icon="map" onClick={() => game.toggle('jeep')}>{J.ph === 'dock' ? 'Explorar o mundo' : 'Ver a viagem'}</Btn>{J.ph !== 'build' && <Btn small icon="eye" onClick={() => game.tail({ k: 'jeep', id: 0 })}>Acompanhar</Btn>}</div></>;
}

// ------------------------------------------------------------ moldar o terreno
export function ShapeBar() {
  const m = game.mode; if (m?.k !== 'shape') return null; const S = game.sim, D = SHAPES[m.t], tap = touch() ? 'Toque' : 'Clique', p = m.plan, lens = p?.op && m.t === 'canal' && m.from && m.dir ? Math.round(angle(m.from, m.dir) * R) : 0, work = S.s.shapes.filter((o) => !o.done);
  const text = p?.why ?? (m.t === 'canal' ? (m.from ? (p?.op ? `${lens} m de canal. ${touch() ? 'Confirme em Abrir obra' : 'Clique para confirmar'}` : `${tap} aonde a água deve chegar`) : `${tap} na beira de um rio, lago ou mar`) : p?.op ? `${D.desc} ${touch() ? 'Confirme em Abrir obra.' : ''}` : `${tap} ${D.hint}`) + (p?.op && !p.why && p.dry ? ' Este trecho ainda está seco: a água chega quando voltar a correr.' : '');
  return <div class="modebar glass shapebar"><div class="digtools">{SHAPE_IDS.map((k) => <button type="button" key={k} class={cx(m.t === k && 'on')} aria-pressed={m.t === k} onClick={() => game.startShape(k)}><Ic n={SHAPES[k].icon} s={20} /><span>{SHAPES[k].name}</span></button>)}</div>
    <div class="shaperow">{Object.keys(p?.cost ?? D.cost).length > 0 && <Cost bag={p?.op ? p.cost : D.cost} stock={S.s.stock} s={17} />}{p?.op && Object.keys(p.gain).length > 0 && <small class="gainb">rende {(Object.entries(p.gain) as [keyof typeof p.gain, number][]).map(([r, n]) => <span key={r}><Res id={r} s={15} />{num(n!)}</span>)}</small>}<span class={cx('why', p?.why && 'no')}>{text}</span>
      {m.t === 'canal' && m.from && <Btn small icon="undo" onClick={() => { m.from = null; m.plan = null; game.ui(); }}>Outro começo</Btn>}<Btn small kind="main" icon="shovel" disabled={!p?.op || !!p.why} onClick={() => game.digHere()}>Abrir obra</Btn><Btn small icon="x" onClick={() => game.cancelMode()}>Concluir</Btn></div>
    {work.length > 0 && <div class="works">{work.map((o) => <span key={o.id}><Ic n={SHAPES[o.k].icon} s={14} />{SHAPES[o.k].name} {num(o.p * 100)}%<button type="button" aria-label={`Cancelar ${SHAPES[o.k].name}`} onClick={() => { cancelShape(S, o.id); game.ui(); }}><Ic n="x" s={13} /></button></span>)}<small class="mut">{S.s.shapes.length} de {SHAPING.max} obras</small></div>}</div>;
}

