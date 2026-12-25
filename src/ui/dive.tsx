import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { CITY_NAME, CORAL, SUB, type DeepKind } from '../data/deep';
import type { Building } from '../sim/state';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { buildSub, coralSum, deepOf, deepS, deeper, dive, roomAir, subBack, waterAt, whyNoDive, whyNoSub } from '../sim/systems/sub';
import { Bar, Btn, Modal, cx, useStable } from './kit';
import { Cost, Ic } from './icons';
import { Head, IO } from './select';
import { listed, num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
const ICON: Record<DeepKind, string> = { hall: 'door', wreck: 'boat', vent: 'temp', coral: 'coral' };
const KIND: Record<DeepKind, string> = { hall: 'Cidade afundada', wreck: 'Naufrágio', vent: 'Fonte quente', coral: 'Recife' };
const m = (v: number) => num(Math.max(0, v), 1);
export function subText(): string {
  const S = game.sim, u = S.s.sub; if (!u) return ''; const q = u.site ? deepOf(S, u.site)?.def.name : '';
  return { build: `Em montagem: ${num((u.prog ?? 0) * 100)}%`, dock: u.air < 70 ? 'No porto, enchendo os tanques' : 'No porto, pronto para mergulhar', board: 'Esperando a tripulação', out: `A caminho: ${q}`, down: `Descendo: ${num(u.deep, 1)} m`, look: q === '' ? 'Explorando' : `Explorando: ${q}`, ask: 'Esperando a sua ordem', up: `Subindo: ${num(u.deep, 1)} m`, back: 'Voltando ao porto' }[u.ph];
}
const Air = () => { const u = game.sim.s.sub!; return <div class="kv"><span><Ic n="air" s={15} />Ar</span><Bar v={u.air / 100} c={u.air < 30 ? '#ff6a55' : '#8fe3ff'} h={8} label="Ar" /><em>{num(u.air)}%</em></div>; };
/** Encomendar ou acompanhar o submarino, no painel do Porto. */
export function SubYard({ b }: { b: Building }) {
  const S = game.sim, u = S.s.sub; if (!u && !S.tech('deepsea')) return null; if (u && u.hub !== b.id) return null; const no = u ? null : whyNoSub(S, b);
  return <><h4>Submarino</h4>{!u ? <><p class="desc">Casco pequeno, luz forte e lugar para {SUB.seats}. Abre o fundo do mar: cidade afundada, naufrágios e recifes para replantar.</p><div class="row"><Btn small kind="main" icon="sub" disabled={!!no} onClick={() => { if (buildSub(S, b)) game.chime('place'); game.ui(); }}>Montar <Cost bag={SUB.cost} stock={S.s.stock} s={14} /></Btn></div>{no && <p class="why warn">{no}</p>}</>
    : u.ph === 'build' ? <div class="kv"><span>{u.name}</span><Bar v={u.prog ?? 0} c="#ffd166" label="Montagem" /><em>{num((u.prog ?? 0) * 100)}%</em></div> : <><button type="button" class="duo" onClick={() => { game.selectThing({ k: 'sub', id: 0 }); game.focus(u.pos, 28); }}><Ic n="sub" s={26} /><span><b>{u.name}</b><small>{subText()}</small></span></button><Air /><div class="row"><Btn small kind="main" icon="map" onClick={() => game.toggle('dive')}>Escolher mergulho</Btn></div></>}</>;
}
function Place({ id, two }: { id: string; two: boolean }) {
  const S = game.sim, q = deepOf(S, id)!, o = deepS(S, id), d = q.def, why = whyNoDive(S, id), D = waterAt(S, q.d), all = d.kind === 'coral' ? o.coral >= 1 : o.rooms >= d.rooms.length, far = S.s.sub ? angle(S.s.sub.pos, q.d) * R : 0;
  return <article class={cx('deep', 'k-' + d.kind, all && 'done')}><Ic n={ICON[d.kind]} s={26} /><div><b>{d.name}</b><small>{KIND[d.kind]}, {m(D)} m de água, a {num(far)} m</small>{d.kind === 'coral' ? o.coral > 0 && <Bar v={o.coral} c="#ff9d9d" h={4} label="Crescimento" /> : <span class="pips">{d.rooms.map((_, i) => <i key={i} class={cx(i < o.rooms && 'on')} />)}<small>{o.rooms} de {d.rooms.length} salas</small></span>}<p>{d.desc}</p>{!all && why && <small class="lim">{why}</small>}</div>
    <div class="act">{all ? <span class="st ok"><Ic n="check" s={14} />{d.kind === 'coral' ? 'Vivo' : 'Explorado'}</span> : <Btn small kind={why ? undefined : 'main'} disabled={!!why} onClick={() => { const w = dive(S, id, two ? 2 : 1); if (w) game.note(w); else { game.clearSel(); shut(); game.focus(S.s.sub!.pos, 34); } }}>{d.kind === 'coral' ? 'Replantar' : 'Mergulhar'}</Btn>}<Btn small icon="eye" label={`Ver ${d.name}`} onClick={() => { shut(); game.selectThing({ k: 'deep', id }); game.focus(q.d, 44); }} /></div></article>;
}
let pair = true;
export function Dive() {
  const S = game.sim, u = S.s.sub, [two, setTwo] = useState(pair), halls = S.deeps.filter((q) => q.def.kind === 'hall'), wrecks = S.deeps.filter((q) => q.def.kind === 'wreck' || q.def.kind === 'vent'), corals = S.deeps.filter((q) => q.def.kind === 'coral'), city = halls.reduce((a, q) => a + deepS(S, q.def.id).rooms, 0), total = halls.reduce((a, q) => a + q.def.rooms.length, 0); pair = two;
  const L = useStable(({ l }: { l: typeof halls }) => <div class="deeps">{l.map((q) => <Place key={q.def.id} id={q.def.id} two={two} />)}</div>);
  return <Modal wide title="Fundo do mar" sub={u ? `${u.name}: ${subText()}` : 'Nenhum submarino ainda'} onClose={shut} extra={u && <div class="seg"><Btn small on={!two} onClick={() => setTwo(false)}>1 pessoa</Btn><Btn small on={two} onClick={() => setTwo(true)}>2 pessoas</Btn></div>}>
    {!u ? <div class="curres"><div><h3>{S.tech('deepsea') ? 'Monte o submarino no Porto' : 'Falta a tecnologia Submarino'}</h3><p>Com ele você explora {CITY_NAME[S.def.id]}, a cidade que o mar cobriu, e devolve a cor aos recifes.</p></div>{!S.tech('deepsea') && <Btn kind="main" icon="tree" onClick={() => { game.focusTech = 'deepsea'; game.toggle('tech'); }}>Ver a tecnologia</Btn>}</div>
      : <><Air /><p class="mut">Cada sala gasta ar. Com duas pessoas a bordo gasta menos. Você decide a cada sala: ir mais fundo ou voltar com o que achou.</p><h4>{CITY_NAME[S.def.id]} <em>{city} de {total} salas</em></h4><L l={halls} /><h4>Naufrágios e fonte quente</h4><L l={wrecks} /><h4>Recifes <em>{num((coralSum(S) / Math.max(1, corals.length)) * 100)}% vivos</em></h4><p class="mut">Replantar leva pedra, sementes e composto. Crescido, um recife limpa a água e traz {num(CORAL.fish * 100)}% mais peixes.</p><L l={corals} /></>}</Modal>;
}
/** No alto da tela durante o mergulho: ar, o que foi achado e a decisão de ir mais fundo. */
export function DiveCard() {
  const S = game.sim, u = S.s.sub; if (!u || !['down', 'look', 'ask', 'up'].includes(u.ph) || !u.site) return null; const q = deepOf(S, u.site)!, o = deepS(S, u.site), n = q.def.rooms.length, more = o.rooms < n, [a, b] = roomAir(u), risk = u.air - b <= 0;
  return <div class={cx('divecard glass', u.ph)}><header><Ic n="sub" s={20} /><b>{q.def.name}</b>{n > 0 && <small>{u.ph === 'look' && q.def.kind !== 'coral' ? `sala ${o.rooms + 1} de ${n}` : `${o.rooms} de ${n} salas`}</small>}<Btn small icon="eye" kind="ghost" label="Acompanhar" onClick={() => game.tail({ k: 'sub', id: 0 })} /></header><Air />
    {u.ph === 'ask' && u.found ? <><p>{u.found.text}</p><p class="line"><span>Achado</span><IO bag={u.found.gain} /></p><div class="row">{more && <Btn small kind={risk ? undefined : 'main'} icon="down" onClick={() => { deeper(S, true); game.ui(); }}>Mais uma sala</Btn>}<Btn small kind={risk || !more ? 'main' : undefined} icon="home" onClick={() => { deeper(S, false); game.ui(); }}>Subir</Btn></div>{more && <small class={risk ? 'lim' : 'mut'}>A próxima gasta de {a} a {b}% do ar. {risk ? 'Se o ar acabar, metade da carga fica para trás.' : `Sobem sozinhos em ${span(SUB.wait - u.t)}.`}</small>}</>
      : <small class="mut">{subText()}{(u.ph === 'look' || u.ph === 'down') && <> <button type="button" class="linkb" onClick={() => { subBack(u); game.ui(); }}>Mandar subir</button></>}</small>}</div>;
}
export function SubP() {
  const S = game.sim, u = S.s.sub; if (!u) return null; const who = u.crew.map((id) => S.s.colonists.find((c) => c.id === id)?.name).filter(Boolean), hub = S.b(u.hub);
  return <><Head pic={<span class="npic" style={{ color: '#ffd166' }}><Ic n="sub" s={34} /></span>} title={u.name} sub={subText()} dir={u.pos} /><Air />{who.length > 0 && <p class="line"><span>A bordo</span><b>{listed(who)}</b></p>}<h4>Carga</h4>{Object.keys(u.hold).length ? <IO bag={u.hold} /> : <p class="mut">Vazia</p>}<p class="line"><span>Mergulhos</span><b>{u.dives}</b></p><div class="row foot"><Btn small kind="main" icon="map" onClick={() => game.toggle('dive')}>Fundo do mar</Btn>{u.ph !== 'dock' && u.ph !== 'build' && <Btn small icon="eye" onClick={() => game.tail({ k: 'sub', id: 0 })}>Acompanhar</Btn>}{(u.ph === 'out' || u.ph === 'look' || u.ph === 'down') && <Btn small icon="x" onClick={() => { subBack(u); game.ui(); }}>Voltar</Btn>}{hub && <Btn small icon="home" onClick={() => { game.selectBuilding(hub.id); game.focus(hub.dir, 40); }}>Porto</Btn>}</div></>;
}
export function DeepP({ id }: { id: string }) { const S = game.sim, q = deepOf(S, id); if (!q) return null; return <><Head pic={<span class="npic" style={{ color: '#8fd8ff' }}><Ic n={ICON[q.def.kind]} s={34} /></span>} title={q.def.name} sub={q.def.kind === 'hall' ? CITY_NAME[S.def.id] : KIND[q.def.kind]} dir={q.d} /><Place id={id} two={pair} /><div class="row foot"><Btn small icon="map" onClick={() => game.toggle('dive')}>Todos os lugares</Btn></div></>; }
