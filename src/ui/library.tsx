import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BOOK, BOOKS, FROM_TEXT, LIB } from '../data/library';
import { DIAL, SIGNS } from '../data/sundial';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { booksIn, chestOf, hasBook, library, mending } from '../sim/systems/library';
import { clueOf, dialHour, dialMan, shadowAt, shadowNow, signNow, whyNoTurn } from '../sim/systems/sundial';
import type { Building } from '../sim/state';
import { Bar, Btn, Modal, cx } from './kit';
import { Ic } from './icons';
import { Head } from './select';
import { clock, listed, num } from './text';

const Spine = ({ id, on, pick }: { id: string; on: boolean; pick: () => void }) => {
  const S = game.sim, L = S.s.library, b = BOOK[id], i = BOOKS.indexOf(b), rd = L.read.includes(id), has = hasBook(S, id); return <button type="button" class={cx('spine', on && 'on', !has && 'gap', has && !rd && 'torn')} style={{ '--c': b.c, '--h': `${78 + ((i * 7) % 5) * 5}%` } as never} aria-pressed={on} aria-label={has ? b.title : `Livro ${i + 1}, ainda perdido`} onClick={pick}><span>{has ? b.title : '?'}</span>{has && !rd && <Bar v={L.work[id] ?? 0} c="#ffd9a0" h={4} label="Restauro" />}</button>;
};
let last: string | null = null;
export function LibraryPanel() {
  const S = game.sim, L = S.s.library, site = S.s.buildings.find((b) => b.type === 'library'), open = library(S), [sel, setSel] = useState<string>(last ?? L.read[L.read.length - 1] ?? L.torn[0] ?? BOOKS[0].id), [pg, setPg] = useState(0), b = BOOK[sel], rd = L.read.includes(sel), torn = L.torn.includes(sel), ch = chestOf(S, sel); last = sel; const shut = () => { game.panel = null; game.ui(); }, pick = (id: string) => { setSel(id); setPg(0); }, goBuild = () => { shut(); if (site) { game.selectBuilding(site.id); game.focus(site.dir, 34); } else game.startBuild('library'); };
  return <Modal wide title="Biblioteca perdida" sub={`${booksIn(S)} de ${BOOKS.length} livros encontrados, ${L.read.length} na prateleira`} onClose={shut} extra={!open ? <Btn small kind="main" icon="build" onClick={goBuild}>{site ? 'Ver a obra' : 'Construir a Biblioteca'}</Btn> : undefined}>
    <div class="libr"><div class="racks">{[0, 1].map((r) => <div class="shlf" key={r}>{BOOKS.slice(r * 6, r * 6 + 6).map((q) => <Spine key={q.id} id={q.id} on={q.id === sel} pick={() => pick(q.id)} />)}</div>)}</div>
      {rd ? <article class="openb" style={{ '--c': b.c } as never}><div class="pagel"><small>{b.by}</small><h3>{b.title}</h3><p class="gain"><Ic n="check" s={16} />{b.gain}</p></div><div class="pagel"><p key={pg}>{b.pages[pg]}</p><footer><Btn small disabled={pg === 0} onClick={() => setPg(pg - 1)}>Voltar</Btn><span>{pg + 1} de 3</span><Btn small disabled={pg === 2} onClick={() => setPg(pg + 1)}>Virar</Btn></footer></div></article>
        : <article class="openb shut" style={{ '--c': b.c } as never}><div class="pagel"><h3>{torn ? b.title : 'Livro perdido'}</h3>{torn ? <><p>Páginas coladas, capa solta, letras faltando. {open ? (mending(S) === sel ? 'É o próximo na mesa de restauro.' : 'Espera a vez na mesa de restauro.') : 'Falta uma Biblioteca com mesa de restauro.'}</p><Bar v={L.work[sel] ?? 0} c={b.c} label="Restauro" /><p class="gain off"><Ic n="book" s={16} />{b.gain}, depois de restaurado</p></> : <><p>{b.clue}</p><p class="gain off"><Ic n={FROM_TEXT[b.from].icon} s={16} />{FROM_TEXT[b.from].name}</p>{ch?.known && !ch.open && <Btn small kind="main" icon="target" onClick={() => { shut(); game.selectThing({ k: 'chest', id: ch.id }); game.focus(ch.d, 26); }}>Ver o baú, a {num(angle(ch.d, S.planet.base) * R)} m</Btn>}</>}</div></article>}</div></Modal>;
}
/** Ficha do prédio. */
export function LibraryP({ b }: { b: Building }) {
  const S = game.sim, L = S.s.library, id = mending(S), on = S.s.colonists.filter((c) => c.task?.b === b.id && c.task.kind === 'book'), rd = S.s.colonists.filter((c) => c.task?.b === b.id && c.task.kind === 'read' && c.task.phase);
  return <><h4>Prateleira <em>{L.read.length} de {BOOKS.length}</em></h4><Bar v={L.read.length / BOOKS.length} c="#ffd9a0" label="Prateleira" />{id ? <><p class="line"><span>Na mesa: “{BOOK[id].title}”</span><b>{num((L.work[id] ?? 0) * 100)}%</b></p>{on.length > 0 ? <p class="why">{listed(on.map((c) => c.name))} restaurando</p> : <div class="row"><Btn small icon="book" onClick={() => game.mendBook(b.id)}>Mandar alguém restaurar</Btn></div>}</> : <p class="mut">{L.read.length === BOOKS.length ? 'Os doze voltaram. Não falta nenhum.' : 'Nada para restaurar agora. Há baús enterrados pelo planeta.'}</p>}{rd.length > 0 && <p class="why">{listed(rd.map((c) => c.name))} lendo</p>}<div class="row"><Btn small kind="main" icon="book" onClick={() => game.toggle('library')}>Abrir os livros</Btn></div></>;
}
export function ChestP({ id }: { id: string }) {
  const S = game.sim, q = chestOf(S, id); if (!q) return null; const on = S.s.colonists.filter((c) => c.task?.kind === 'chest' && c.task.poi === id); return <><Head pic={<span class="npic" style={{ color: '#ffcf7a' }}><Ic n="book" s={34} /></span>} title="Baú enterrado" sub={q.open ? 'Aberto e vazio' : 'Madeira boa, latão e cheiro de papel'} dir={q.d} /><p class="desc">{q.open ? 'O livro que estava aqui já foi para a vila.' : `Dá para desenterrar em ${LIB.dig} segundos de trabalho. Dentro costuma haver um livro e alguma lembrança útil.`}</p>{on.length > 0 && <p class="why">{listed(on.map((c) => c.name))} a caminho com uma pá</p>}{!q.open && <div class="row"><Btn small kind="main" icon="shovel" onClick={() => game.digChest(id)}>Desenterrar</Btn></div>}</>;
}

// ------------------------------------------------------------ relógio de sol
/** O mostrador visto de cima, com a sombra de agora. Tocar em um desenho combina a hora. */
function Dial({ pick, sel }: { pick: (i: number) => void; sel: number | null }) {
  const S = game.sim, D = S.s.sundial, a = shadowNow(S), now = signNow(S), at = (q: number, r: number): [number, number] => [100 + Math.sin(q) * r, 100 - Math.cos(q) * r]; return <svg class="sdial" viewBox="0 74 200 126" role="group" aria-label="Mostrador do relógio de sol"><circle cx="100" cy="100" r="98" class="rim" /><circle cx="100" cy="100" r="92" class="face" />{a !== null && <path class="shade" d={`M${at(a - 1.3, 5).join(' ')}L${at(a - 0.035, 90).join(' ')}L${at(a + 0.035, 90).join(' ')}L${at(a + 1.3, 5).join(' ')}z`} />}
    {D.signs.map((s, i) => { const h = shadowAt(S, dialHour(i)) ?? 0, [x, y] = at(h, 78), ok = D.want && ((i === D.want[0] && D.locks > 0) || (i === D.want[1] && D.locks > 1)); return <g key={i} class={cx('sign', now === i && 'now', sel === i && 'on', ok && 'ok')} role="button" tabIndex={0} aria-label={`${SIGNS[s].name}, por volta das ${clock(dialHour(i))}`} onClick={() => pick(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') pick(i); }}><circle cx={x} cy={y} r="8.7" /><path d={SIGNS[s].path} transform={`translate(${x - 7} ${y - 7}) scale(.58)`} /></g>; })}
    <g class={cx('crownv', a === null && 'dark')}><circle cx="100" cy="100" r="17" />{[0, 1, 2].map((i) => <circle key={i} cx={100 + (i - 1) * 9} cy="100" r="3.4" class={cx('lk', D.locks > i && 'in')} />)}</g></svg>;
}
export function SundialP() {
  const S = game.sim, D = S.s.sundial, w = whyNoTurn(S), man = dialMan(S), on = S.s.colonists.filter((c) => c.task?.kind === 'dial'), aim = on[0]?.task?.node, [sel, setSel] = useState<number | null>(null), done = D.locks >= 3, now = signNow(S), night = shadowNow(S) === null, name = (i: number) => (i < 0 ? 'nenhuma sombra' : SIGNS[D.signs[i]].name); if (!D.d) return null;
  return <><Head pic={<span class="npic" style={{ color: '#ffcf7a' }}><Ic n="sundial" s={34} /></span>} title="Relógio de sol" sub={done ? 'Aberto' : `${D.locks} de 3 travas abertas`} dir={D.d} />{!done && <blockquote class="riddle">{D.locks < 3 && clueOf(S)}</blockquote>}<Dial pick={(i) => setSel(i)} sel={sel} /><p class="line"><span>Agora, {clock(S.hour)}</span><b>{night ? 'sem sombra' : now >= 0 ? `sombra em: ${name(now)}` : 'entre dois desenhos'}</b></p>
    {done ? <p class="desc">{DIAL.text}. A coroa ainda aponta para o mesmo pedaço de céu: é lá que está a nave-mãe.</p> : <>{on.length > 0 && <p class="why">{listed(on.map((c) => c.name))} {on[0].task!.phase === 2 ? 'girando a coroa' : on[0].task!.phase ? `à espera: ${aim === undefined ? 'agora' : name(aim)}` : 'a caminho do relógio'}</p>}{w && <p class="lim">{w}</p>}
      <div class="row"><Btn small icon="eye" onClick={() => game.faceDial()}>Ver de frente</Btn></div><div class="row"><Btn small kind={sel === -1 ? 'main' : undefined} icon="moon" onClick={() => setSel(-1)}>Sem sombra</Btn><Btn small icon="hand" disabled={!!w || !man} onClick={() => game.dialNow()}>Girar agora</Btn></div><div class="row"><Btn small kind="main" icon="sundial" disabled={!!w || sel === null} onClick={() => { game.dialAim(sel!); setSel(null); }}>{sel === null ? 'Escolha um desenho' : sel < 0 ? 'Combinar: à noite' : `Combinar: ${name(sel)}, ${clock(dialHour(sel))}`}</Btn></div><small class="mut">Quem for até lá espera a sombra chegar e gira a coroa. Errar emperra a coroa por {DIAL.jam} segundos.</small></>}</>;
}
