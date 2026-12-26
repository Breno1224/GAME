import { useEffect, useRef } from 'preact/hooks';
import { game } from '../game/game';
import { LENS } from '../data/lens';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { dialAt, echoNear, echoesOf, foundIn, lensTech, restored, ruinOf, wearer, whole, whyNoLens, whyNoRaise, yearText } from '../sim/systems/lens';
import { Bar, Btn, cx } from './kit';
import { Cost } from './icons';
import { Ic } from './icons';
import { listed, num } from './text';

/** Os óculos postos: um botão de anos embaixo e a ruína inteira na tela. */
export function LensOver() {
  const S = game.sim, id = game.lensAt!, p = ruinOf(S, id)!, k = game.world.lens.k, near = echoNear(id, k), got = foundIn(S, id), e = near && echoesOf(id)[near.i], have = !!near && got.includes(near.i), clear = !!near && near.sharp > 0.86, root = useRef<HTMLDivElement>(null);
  useEffect(() => { let f = 0; const run = () => { f = requestAnimationFrame(run); root.current?.style.setProperty('--h', String(Math.min(1, game.lensHold / LENS.hold))); }; run(); return () => cancelAnimationFrame(f); }, []);
  const set = (v: number) => { game.world.lens.k = Math.max(0, Math.min(1, v)); game.ui(); };
  return <div class="lensv" ref={root}><header class="glass"><Ic n="glasses" s={22} /><span><b>{p.def.name}</b><small>{yearText(S, k)}</small></span><Btn small icon="x" label="Tirar os óculos" onClick={() => game.closeLens()} /></header>
    <div class={cx("echof", clear && 'on', have && clear && 'got')} aria-live="polite">{near && (clear && have ? <p>{e!.text}</p> : <p class="hunt"><i class="lring" />{clear ? 'Segure este ano' : 'Há alguém aqui. Ajuste o ano'}</p>)}</div>
    <footer class="glass"><div class="years"><input type="range" min="0" max="1" step="0.002" value={k} aria-label="Ano" aria-valuetext={yearText(S, k)} onInput={(ev) => set(+(ev.target as HTMLInputElement).value)} /><i class="fallm" style={{ left: `${LENS.fall * 100}%` }} />{got.map((i) => <button type="button" key={i} class="mem" style={{ left: `${dialAt(echoesOf(id)[i].y) * 100}%` }} aria-label="Voltar a esta lembrança" onClick={() => set(dialAt(echoesOf(id)[i].y))} />)}</div><div class="scale"><span>Hoje</span><span style={{ left: `${LENS.fall * 100}%` }}>Queda</span><span>{LENS.span} anos antes</span></div>
      <div class="row"><span class="mems">{echoesOf(id).map((_, i) => <Ic key={i} n={i < got.length ? 'check' : 'eye'} s={17} />)}<b>{got.length} de {echoesOf(id).length} lembranças</b></span>{whole(S, id) && <Btn small kind="main" icon="build" onClick={() => { game.closeLens(); game.selectPoi(id); }}>Reerguer este lugar</Btn>}</div></footer></div>;
}
/** Na ficha de um local já explorado. */
export function RuinP({ id }: { id: string }) {
  const S = game.sim, p = ruinOf(S, id)!, got = foundIn(S, id), up = restored(S, id), n = echoesOf(id).length, w = whyNoRaise(S, id), work = S.s.lens.work[id], on = S.s.colonists.filter((c) => c.task?.poi === id && c.task.kind === 'raise'), going = S.s.colonists.filter((c) => c.task?.poi === id && c.task.kind === 'lens' && !c.task.phase), here = wearer(S, id); if (!n) return null;
  if (up) return <><h4>De pé outra vez</h4><p class="desc">Quem passa por aqui descansa protegido de tempestade, frio e calor. A vila inteira gosta de saber que o lugar existe.</p>{got.map((i) => <p class="mline" key={i}>{echoesOf(id)[i].text}</p>)}</>;
  if (!lensTech(S)) return S.exists('command') ? <p class="why"><Ic n="glasses" s={14} /> Com os Óculos do passado (Tecnologias) dá para ver este lugar como era.</p> : null;
  return <><h4>Óculos do passado</h4><p class="line"><span>Lembranças guardadas</span><b>{got.length} de {n}</b></p>{got.map((i) => <p class="mline" key={i}>{echoesOf(id)[i].text}</p>)}{going.length > 0 && <p class="why">{listed(going.map((c) => c.name))} a caminho com os óculos</p>}
    <div class="row"><Btn small kind={whole(S, id) ? undefined : 'main'} icon="glasses" disabled={!!whyNoLens(S, id) || (!here && going.length > 0)} onClick={() => game.wearLens(id)}>{here ? 'Olhar agora' : `Mandar alguém (${num(angle(p.dir, S.planet.base) * R)} m)`}</Btn></div>
    {whole(S, id) && (work !== undefined ? <><p class="line"><span>Reerguendo</span><b>{num(work * 100)}%</b></p><Bar v={work} c="#ffcf7a" label="Reconstrução" />{on.length ? <p class="why">{listed(on.map((c) => c.name))} {on.length > 1 ? 'trabalham' : 'trabalha'} aqui</p> : <div class="row"><Btn small kind="main" icon="build" onClick={() => game.raiseRuin(id)}>Mandar gente para a obra</Btn></div>}</> : <><Cost bag={LENS.cost} stock={S.s.stock} s={18} /><div class="row"><Btn small kind="main" icon="build" disabled={!!w} onClick={() => game.raiseRuin(id)}>Reerguer o lugar</Btn></div>{w && <small class="lim">{w}</small>}</>)}</>;
}
