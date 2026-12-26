import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { audio } from '../audio/audio';
import { PUZZLE_TEXT, SYMBOLS, VAULT, VAULTS } from '../data/vaults';
import { beam, glow, lit, type CodeS, type EchoS, type LightS, type PowerS } from '../sim/puzzles';
import { hint, openVault, taleOf, vault, vaultsDone } from '../sim/systems/vaults';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { Btn, cx } from './kit';
import { Cost, Ic, Portrait } from './icons';
import { Head } from './select';
import { num } from './text';

// ------------------------------------------------------------ tabuleiros
export function Power({ p, turn = (i) => game.solve({ k: 'rot', i }) }: { p: PowerS; turn?: (i: number) => void }) {
  const on = lit(p), n = p.n; return <svg class="pz power" viewBox={`0 0 ${n * 100} ${n * 100}`} role="group" aria-label="Placas de energia">{p.m.map((m, i) => { const x = (i % n) * 100, y = Math.floor(i / n) * 100, L = on.has(i), lamp = p.lamps.includes(i); return <g key={i} class={cx('cell', L && 'lit')} role="button" tabIndex={0} aria-label={`Placa ${Math.floor(i / n) + 1}, ${(i % n) + 1}`} transform={`translate(${x} ${y})`} onClick={() => turn(i)}><rect class="bg" x="4" y="4" width="92" height="92" rx="13" />{[[1, 'M50 50V4'], [2, 'M50 50H96'], [4, 'M50 50V96'], [8, 'M50 50H4']].map(([b, d]) => m & (b as number) ? <path key={b} class="wire" d={d as string} /> : null)}{i === p.src ? <><circle class="src" cx="50" cy="50" r="25" /><path class="bolt" d="M54 32L40 54h9l-3 15 15-22h-9z" /></> : lamp ? <><circle class="lamp" cx="50" cy="50" r="21" /><path class="glint" d="M42 46a10 10 0 018-7" /></> : <circle class="hub" cx="50" cy="50" r="9" />}</g>; })}</svg>;
}
function Light({ p }: { p: LightS }) {
  const n = p.n, path = beam(p), on = glow(p), V = [[0, -1], [1, 0], [0, 1], [-1, 0]], pts = [`-26 ${p.row * 100 + 50}`]; for (const s of path) { const x = (s.i % n) * 100 + 50, y = Math.floor(s.i / n) * 100 + 50; pts.push(`${x} ${y}`); } const e = path[path.length - 1]; if (e) pts.push(`${(e.i % n) * 100 + 50 + V[e.b][0] * 50} ${Math.floor(e.i / n) * 100 + 50 + V[e.b][1] * 50}`);
  return <svg class="pz light" viewBox={`-30 0 ${n * 100 + 30} ${n * 100}`} role="group" aria-label="Sala dos espelhos">{p.m.map((v, i) => { const x = (i % n) * 100, y = Math.floor(i / n) * 100, flip = v === 1 || v === 2; return <g key={i} class={cx('cell', flip && 'mir')} transform={`translate(${x} ${y})`} role={flip ? 'button' : undefined} tabIndex={flip ? 0 : undefined} aria-label={flip ? `Espelho ${Math.floor(i / n) + 1}, ${(i % n) + 1}` : undefined} onClick={flip ? () => game.solve({ k: 'flip', i }) : undefined}><rect class="bg" x="4" y="4" width="92" height="92" rx="11" />{v === 4 && <rect class="block" x="14" y="14" width="72" height="72" rx="8" />}</g>; })}
    <polyline class="ray wide" points={pts.join(' ')} /><polyline class="ray" points={pts.join(' ')} /><path class="lens" d={`M-26 ${p.row * 100 + 34}l18 16-18 16z`} />
    {p.m.map((v, i) => { const x = (i % n) * 100, y = Math.floor(i / n) * 100; return v === 1 || v === 2 ? <path key={i} class="mirror" d={v === 1 ? `M${x + 22} ${y + 78}L${x + 78} ${y + 22}` : `M${x + 22} ${y + 22}L${x + 78} ${y + 78}`} /> : p.gems.includes(i) ? <path key={i} class={cx('gem', on.has(i) && 'on')} d={`M${x + 50} ${y + 20}l22 22-22 38-22-38z`} /> : null; })}</svg>;
}
const COL = ['#ffd15c', '#6cc6ff', '#86e07a', '#ffa05c', '#c3b1ff', '#ff8fa8'];
const Sy = ({ i }: { i: number }) => <span class="sym" style={{ '--c': COL[i] } as never}><Ic n={SYMBOLS[i]} s={24} /></span>;
function Code({ p }: { p: CodeS }) {
  const [v, set] = useState<number[]>([]), end = useRef<HTMLDivElement>(null); useEffect(() => { end.current?.scrollTo({ top: 1e5 }); }, [p.tries.length]); useEffect(() => set([]), [p]);
  return <div class="pz code"><div class="tries" ref={end}>{p.tries.length ? p.tries.map((t, k) => <div key={k}>{t.g.map((i, j) => <Sy key={j} i={i} />)}<em aria-label={`${t.hit} no lugar certo, ${t.near} fora do lugar`}>{Array.from({ length: p.n }, (_, q) => <i key={q} class={cx(q < t.hit ? 'hit' : q < t.hit + t.near && 'near')} />)}</em></div>) : <p class="mut">Nenhuma tentativa ainda. Comece por qualquer combinação.</p>}</div>
    <div class="slotsy">{Array.from({ length: p.n }, (_, i) => <button type="button" key={i} class={cx(v[i] !== undefined && 'full')} aria-label={`Posição ${i + 1}`} onClick={() => set(v.filter((_, k) => k !== i))}>{v[i] !== undefined && <Sy i={v[i]} />}</button>)}<Btn kind="main" icon="check" disabled={v.length < p.n} onClick={() => { game.solve({ k: 'guess', v }); set([]); }}>Testar</Btn></div>
    <div class="keys">{SYMBOLS.map((s, i) => <button type="button" key={s} aria-label={s} disabled={v.includes(i) || v.length >= p.n} onClick={() => { audio.play('tick'); set([...v, i]); }}><Sy i={i} /></button>)}</div></div>;
}
function Echo({ p }: { p: EchoS }) {
  const [on, light] = useState(-1), [seq, set] = useState<number[]>([]), [busy, wait] = useState(false), [bad, fail] = useState(false), tm = useRef<number[]>([]);
  const off = () => { tm.current.forEach(clearTimeout); tm.current = []; }, play = (after = 0) => { off(); set([]); wait(true); fail(false); const T = 560; for (let i = 0; i < p.len; i++) { tm.current.push(window.setTimeout(() => { light(p.notes[i]); audio.play(`echo:${p.notes[i]}`); }, after + i * T), window.setTimeout(() => light(-1), after + i * T + 360)); } tm.current.push(window.setTimeout(() => wait(false), after + p.len * T)); };
  useEffect(() => { play(700); return off; }, [p.len, p]);
  const tap = (i: number) => { if (busy) return; light(i); audio.play(`echo:${i}`); tm.current.push(window.setTimeout(() => light(-1), 220)); const s = [...seq, i]; if (p.notes[s.length - 1] !== i) { wait(true); fail(true); set([]); tm.current.push(window.setTimeout(() => { game.solve({ k: 'echo', seq: s }); }, 260), window.setTimeout(() => play(), 1300)); return; } set(s); if (s.length === p.len) { wait(true); tm.current.push(window.setTimeout(() => { set([]); game.solve({ k: 'echo', seq: s }); }, 420)); } };
  return <div class="pz echo"><p class="mut" aria-live="polite">{bad ? 'Quase. Escute outra vez.' : busy ? 'Escute.' : 'Sua vez.'}</p><div class="stones">{[0, 1, 2, 3, 4].map((i) => <button type="button" key={i} class={cx(on === i && 'on')} style={{ '--c': COL[[5, 3, 0, 2, 1][i]], '--h': `${100 - i * 11}%` } as never} aria-label={`Pedra ${i + 1}`} onClick={() => tap(i)}><i /></button>)}</div><div class="beats">{Array.from({ length: p.notes.length }, (_, i) => <i key={i} class={cx(i < p.len && 'in', i < seq.length && 'ok')} />)}</div><Btn small icon="play" disabled={busy} onClick={() => play()}>Ouvir de novo</Btn></div>;
}

// ------------------------------------------------------------ a porta
/** Tela da sala selada: o enigma, a ajuda da ÍRIS e o que havia atrás da porta. */
export function VaultV() {
  const S = game.sim, at = S.s.vaultAt, [say, setSay] = useState(''), [room, setRoom] = useState<number | null>(null), seen = useRef<{ id: string; open: number } | null>(null), v = at && vault(S, at.id);
  useEffect(() => { if (!v) { seen.current = null; setRoom(null); setSay(''); return; } if (seen.current?.id === v.id && v.open > seen.current.open) { const k = v.open - 1; const t = window.setTimeout(() => setRoom(k), 650); seen.current = { id: v.id, open: v.open }; return () => clearTimeout(t); } if (!seen.current || seen.current.id !== v.id) { seen.current = { id: v.id, open: v.open }; setRoom(null); setSay(''); } }, [v?.id, v?.open]);
  if (!at || !v) return null; const tale = taleOf(S, v.id), def = VAULT[v.id], who = S.s.colonists.find((c) => c.id === at.who), p = v.p, T = p && PUZZLE_TEXT[p.kind];
  return <div class="scrim over vaultv"><section class={cx('modal glass', !p && 'opened')} role="dialog" aria-label={tale.name}><header><div><h2>{room !== null && !p ? tale.name : T?.name ?? tale.name}</h2><p>{p ? `${tale.name}, porta ${v.open + 1} de 2` : tale.who}</p></div><Btn icon="x" kind="ghost" label="Sair" onClick={() => game.leaveVault()} /></header>
    <div class="mbody">{p ? <div class="puzzle"><div class="board">{p.kind === 'power' ? <Power p={p} /> : p.kind === 'light' ? <Light p={p} /> : p.kind === 'code' ? <Code p={p} /> : <Echo p={p} />}</div>
        <div class="rules"><p class="desc">{v.open === 0 && `${tale.seal} `}{T!.how}</p><p class="mut">O tempo lá fora fica parado enquanto você pensa.</p>{say && <p class="say"><Portrait who="iris" s={36} />{say}</p>}<div class="row"><Btn small icon="help" onClick={() => { setSay(hint(S)); audio.play('iris'); game.ui(); }}>Pedir ajuda à ÍRIS</Btn><Btn small kind="ghost" onClick={() => game.leaveVault()}>Voltar depois</Btn></div></div></div>
      : <div class="found"><div class="doorway" aria-hidden="true"><i /><i /><span /></div>{room !== null && <><blockquote><header><b>{room ? 'Sala de dentro' : 'Primeira sala'}</b></header><p>{tale.rooms[room as 0]}</p></blockquote><p class="line"><span>{who?.name ?? 'A equipe'} recolheu</span><Cost bag={def.gain[room]} s={18} /></p>{v.open >= 2 && <p class="why">Peça nova no Museu. {vaultsDone(S) ? 'As quatro salas estão abertas: a última página foi para o Diário.' : 'Tudo foi copiado para o Diário.'}</p>}<div class="row">{v.open < 2 && <Btn kind="main" icon="door" onClick={() => { setRoom(null); setSay(''); openVault(S, v.id, at.who); game.ui(); }}>Seguir para a porta de dentro</Btn>}<Btn kind={v.open < 2 ? undefined : 'main'} onClick={() => game.leaveVault()}>Sair</Btn></div></>}</div>}</div></section></div>;
}
/** Ficha da sala selada no mundo. */
export function VaultP({ id }: { id: string }) {
  const S = game.sim, v = vault(S, id); if (!v) return null; const t = taleOf(S, id), d = VAULT[id], far = angle(v.d, S.planet.base) * R, n = S.s.vaults.filter((x) => x.open >= 2).length, going = S.s.colonists.find((c) => c.task?.kind === 'enter' && c.task.poi === id), next = v.open < 2 ? PUZZLE_TEXT[d.doors[v.open].kind] : null;
  return <><Head pic={<span class="npic" style={{ color: '#ffd97a' }}><Ic n="door" s={34} /></span>} title={t.name} sub={`Sala selada, a ${num(far)} m da base`} dir={v.d} /><p class="desc">{v.open ? t.rooms[(v.open - 1) as 0] : t.seal}</p>{next ? <><p class="line"><span>Porta {v.open + 1} de 2</span><b><Ic n={next.icon} s={15} /> {next.name}</b></p><div class="row"><Btn small kind="main" icon="target" disabled={!!going} onClick={() => game.enter(id)}>{going ? `${going.name} a caminho` : 'Mandar alguém abrir'}</Btn></div></> : <p class="why">Aberta por inteiro.</p>}<p class="hints">Salas abertas neste planeta: {n} de {VAULTS.length}.</p></>;
}
