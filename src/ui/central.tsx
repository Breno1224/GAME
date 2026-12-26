import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { CAM_GROUPS, CENTRAL } from '../data/central';
import type { Building } from '../sim/state';
import { camList, camView, central, centralOn, helpFor, sendHelp, setCam, whyNoHelp } from '../sim/systems/central';
import { Btn, cx } from './kit';
import { Ic, Portrait } from './icons';
import { clock, listed, num } from './text';

/** Painel das telas. As imagens são desenhadas na tela do jogo, embaixo das molduras vazias daqui. */
export function CentralOver() {
  const S = game.sim, root = useRef<HTMLDivElement>(null), [big, setBig] = useState(0), [pick, setPick] = useState(false), on = centralOn(S), cams = S.s.central.cams, views = cams.map((k) => camView(S, k)), v = views[big], h = v && helpFor(S, v), why = v && h ? whyNoHelp(S, v) : null;
  useEffect(() => { let f = 0; const run = () => { f = requestAnimationFrame(run); const C = game.world.central, el = root.current; if (!C || !el) return; C.on = centralOn(game.sim); C.rects = (Array.from(el.querySelectorAll('[data-cam]')) as HTMLElement[]).map((x) => { const r = x.getBoundingClientRect(); return { i: +x.dataset.cam!, x: r.left, y: r.top, w: r.width, h: r.height }; }); }; run(); return () => cancelAnimationFrame(f); }, []);
  const show = (i: number) => { setBig(i); game.world.central?.swap(i); game.chime('tick'); }, list = pick ? camList(S) : [];
  return <div class="ctr" ref={root}><header><Ic n="screens" s={22} /><span><b>Central de comando</b><small>{on ? `Dia ${S.day}, ${clock(S.hour)}. ${S.s.central.helped ? `${S.s.central.helped} ${S.s.central.helped === 1 ? 'pessoa enviada' : 'pessoas enviadas'} daqui` : 'Toque em uma tela para ampliar'}` : 'Sem energia: as telas apagaram'}</small></span><Btn small icon={game.paused ? 'play' : 'pause'} label={game.paused ? 'Continuar' : 'Pausar'} onClick={() => game.togglePause()} /><Btn small icon="x" label="Sair da Central" onClick={() => game.closeCentral()} /></header>
    <section class="ctrbig"><div class={cx('scam', v?.alert && 'alert')}><i data-cam="-1" /><p class="camtag">{on && <em />}<b>{v?.name ?? 'Sem sinal'}</b><small>{v ? v.sub : 'O que esta câmera filmava não está mais aqui'}</small></p></div>
      <div class="row">{v && h && <Btn kind="main" icon="users" disabled={!!why} onClick={() => { const l = sendHelp(S, v); if (l.length) { game.chime('order'); S.toast('good', `${listed(l.map((c) => c.name))}: ${h.done}`, v.d, 'users'); } game.ui(); }}>{h.label}</Btn>}<Btn icon="eye" disabled={!v} onClick={() => { if (!v) return; const { d, dist } = v; game.closeCentral(); game.stopWalk(); if (v.c) game.selectColonist(v.c.id); game.focus(d, Math.min(dist, 420)); }}>Ir até lá</Btn><Btn icon="screens" on={pick} onClick={() => setPick(!pick)}>Trocar câmera</Btn><Btn icon="camera" label="Guardar foto" disabled={!v || !on} onClick={() => v && game.liveShot(v.name)} /></div>{why && <small class="lim">{why}</small>}</section>
    {!pick ? <section class="ctrgrid">{views.map((x, i) => <button type="button" key={i} class={cx('scam', big === i && 'on', x?.alert && 'alert')} aria-pressed={big === i} aria-label={`Câmera ${i + 1}: ${x?.name ?? 'sem sinal'}`} onClick={() => show(i)}><i data-cam={i} /><p class="camtag"><b>{cams[i] === 'auto' ? `Auto: ${x?.name ?? ''}` : x?.name ?? 'Sem sinal'}</b><small>{x?.sub}</small></p></button>)}</section>
      : <section class="ctrpick"><p>O que a câmera {big + 1} deve mostrar?</p>{CAM_GROUPS.map((g) => { const l = list.filter((x) => x.g === g.id); return l.length > 0 && <div key={g.id}><h4>{g.name}</h4><div class="camrow">{l.map(({ v: x }) => <button type="button" key={x.key} class={cx(cams[big] === x.key && 'on', x.alert && 'alert')} onClick={() => { if (setCam(S, big, x.key)) { setPick(false); game.world.central?.recut(big); game.chime('select'); } game.ui(); }}>{x.c && <Portrait c={x.c} s={26} />}<span><b>{x.name}</b><small>{x.sub}</small></span></button>)}</div></div>; })}</section>}</div>;
}
/** Trecho da ficha da construção. */
export function CentralP({ b }: { b: Building }) {
  const S = game.sim; return <><p class="line"><span>Telas</span><b class={centralOn(S) ? '' : 'bad'}>{centralOn(S) ? `${CENTRAL.cams} no ar` : 'Apagadas: falta energia'}</b></p>{S.s.central.helped > 0 && <p class="line"><span>Pessoas enviadas daqui</span><b>{num(S.s.central.helped)}</b></p>}<div class="row"><Btn small kind="main" icon="screens" disabled={b.state !== 'active'} onClick={() => game.openCentral()}>Ver as telas</Btn></div></>;
}
export const hasCentral = () => !!central(game.sim);
