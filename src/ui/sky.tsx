import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { audio } from '../audio/audio';
import { CHART, COMET, COMET_NAMES, FIGURES, MOON_NAMES, STARS, STAR_NAMES, type FigureDef } from '../data/sky';
import { MOON } from '../data/moon';
import type { CampaignId } from '../data/campaigns/types';
import { addOwn, answerStar, cometIn, cometName, cometNow, dropOwn, findFigure, heaven, matchFigure, nameSky, nameStar, observatory, starName, whyNoStars } from '../sim/systems/heavens';
import { moonDirAt, moonLit, moonName, moonPhase, phaseName } from '../sim/systems/moon';
import { frame, dot } from '../core/math';
import { Btn, Empty, cx } from './kit';
import { Cost, Ic } from './icons';
import { num, span } from './text';
import { touch } from './screen';
import { SkyView, paintMoon, phaseLight, type SkyMarks, type SkySel } from './skyview';

type Tab = 'look' | 'chart' | 'draw';
const shut = () => { game.panel = null; game.ui(); };
/** Aba e estrela abertas da última vez. */
let last: Tab = 'look';
export const daysIn = (s: number) => { const d = s / 480; return d >= 1.05 ? `${num(d, d < 3 ? 1 : 0)} dias` : span(Math.max(10, Math.round(s / 10) * 10)); };

/** Campo de nome com sugestões prontas, para não depender do teclado do celular. */
export function NameBox({ value, hint, ideas, max = STARS.nameMax, save, action = 'Dar nome' }: { value: string; hint: string; ideas: string[]; max?: number; save: (n: string) => void; action?: string }) {
  const [t, set] = useState(value); useEffect(() => { set(value); }, [value]); const ok = t.trim() !== value.trim();
  return <form class="namebox" onSubmit={(e) => { e.preventDefault(); if (ok) save(t); (document.activeElement as HTMLElement | null)?.blur?.(); }}><div><input type="text" value={t} maxLength={max} placeholder={hint} aria-label={hint} enterkeyhint="done" onInput={(e) => set(e.currentTarget.value)} /><Btn small kind="main" disabled={!ok} onClick={() => save(t)}>{action}</Btn></div>{ideas.length > 0 && <div class="ideas">{ideas.map((n) => <button type="button" key={n} class={cx(t === n && 'on')} onClick={() => set(n)}>{n}</button>)}</div>}</form>;
}
/** A lua como está hoje, desenhada com a luz da fase. */
export function MoonFace({ s = 120 }: { s?: number }) { const ref = useRef<HTMLCanvasElement>(null), p = Math.round(moonPhase(game.sim) * 90) / 90; useEffect(() => { paintMoon(ref.current!, phaseLight(p)); }, [p]); return <canvas ref={ref} class="moonface" style={{ width: `${s}px`, height: `${s}px` }} aria-label={phaseName(p)} />; }
const Figure = ({ f, on }: { f: FigureDef; on?: boolean }) => <svg class={cx('figure', on && 'on')} viewBox="-1.25 -1.25 2.5 2.5" aria-hidden="true">{f.lines.map(([a, b], i) => <line key={i} x1={f.pts[a][0]} y1={-f.pts[a][1]} x2={f.pts[b][0]} y2={-f.pts[b][1]} />)}{f.pts.map(([x, y], i) => <circle key={i} cx={x} cy={-y} r={0.09} />)}</svg>;

/** Quando passa, quando dá para lançar a sonda e que nome ele tem. */
export function CometInfo({ act = true }: { act?: boolean }) {
  const S = game.sim, C = S.s.comet, now = cometNow(S), t = cometIn(S), seen = C.told >= 0, id = S.s.orbit.rocket?.cargo === 'probe';
  return <><div class="fore"><Ic n="comet" s={26} /><span><b>{now ? (now.aim > 0 ? 'Janela de lançamento aberta' : 'Cruzando o céu') : `Passa em ${daysIn(t.pass)}`}</b><small>{now ? (now.aim > 0 ? `Fecha em ${span(t.left)}. Pontaria de ${num(now.aim * 100)}%.` : t.open > 0 ? `Dá para alcançar em ${span(t.open)}` : 'Já se afasta. Volta em alguns dias.') : `Volta a cada ${COMET.every} dias, sempre de noite`}</small></span></div>
    <p class="mut">Uma sonda lançada bem no meio da janela traz gelo, cristal e poeira estelar, que não existe no planeta.{C.got > 0 && ` Sondas que voltaram: ${C.got}.`}</p>
    {seen && <NameBox value={S.s.sky.comet} hint="Nome do cometa" ideas={COMET_NAMES.slice(0, 5)} save={(n) => { nameSky(S, 'comet', n); game.ui(); }} />}
    {act && <div class="row">{now && <Btn small icon="eye" onClick={() => game.visitComet()}>Ver de perto</Btn>}<Btn small icon="rocket" kind={now && !id ? 'main' : undefined} onClick={() => game.toggle('orbit')}>{id ? 'Ver o foguete' : 'Preparar sonda'}</Btn></div>}</>;
}
export function MoonInfo() {
  const S = game.sim, p = moonPhase(S), full = ((0.5 - p + 1) % 1) * MOON.days * 480, d = moonDirAt(S), high = dot(d, frame(S.planet.base).up) > 0;
  return <><div class="moonrow"><MoonFace s={96} /><div><b>{phaseName(p)}</b><small>{num(moonLit(S) * 100)}% iluminada</small><small>{full < 200 ? 'Cheia agora' : `Cheia em ${daysIn(full)}`}</small><small>{high ? 'No céu neste momento' : 'Abaixo do horizonte'}</small></div></div>
    <NameBox value={S.s.sky.moon} hint="Nome da lua" ideas={MOON_NAMES[S.def.id]} save={(n) => { nameSky(S, 'moon', n); game.ui(); }} />
    <div class="row"><Btn small icon="eye" kind="main" onClick={() => game.visitMoon()}>Olhar de perto</Btn>{(S.s.moon.landed || S.tech('lunar')) && <Btn small icon="moonhab" onClick={() => game.toggle('moon')}>Base lunar</Btn>}</div></>;
}
function StarCard({ i, close }: { i: number; close: () => void }) {
  const S = game.sim, s = heaven(S).stars[i], n = S.s.sky.stars[i] ?? '', known = !!s.home && !!S.s.trade.who[s.home]?.known, why = whyNoStars(S), f = heaven(S).figs.find((x) => x.s.includes(i)), used = new Set(Object.values(S.s.sky.stars)), left = STARS.names - Object.keys(S.s.sky.stars).length, ideas = STAR_NAMES.filter((x) => !used.has(x)); const off = (i * 5) % Math.max(1, ideas.length - 5);
  return <div class="starcard"><header><h3>{starName(S, i)}</h3><Btn small icon="x" kind="ghost" label="Fechar" onClick={close} /></header>
    {s.home && !known ? <><p class="desc">Esta estrela pisca três vezes e descansa. Estrela não faz isso: é um rádio chamando.</p>{why ? <p class="why warn">{why}</p> : <Btn kind="main" small icon="dish" onClick={() => { if (answerStar(S, i)) { shut(); } game.ui(); }}>Responder ao sinal</Btn>}</>
      : known ? <><p class="desc">O sol de {S.homeName(s.home!)}. Tem gente acenando de lá.</p><Btn small icon="dish" onClick={() => { game.focusColony = s.home as CampaignId; game.toggle('trade'); }}>Falar com a colônia</Btn></>
        : <p class="desc">{f && S.s.sky.found.includes(f.def.id) ? `Faz parte de "${f.def.name}".` : s.m > 0.6 ? 'Uma das mais brilhantes desta noite.' : s.c >= 3 ? 'Avermelhada e antiga.' : 'Pequena e firme.'}</p>}
    {!s.home && (n || left > 0 ? <NameBox key={i} value={n} hint="Nome da estrela" ideas={n ? [] : ideas.slice(off, off + 5)} save={(v) => { nameStar(S, i, v); game.ui(); }} /> : <p class="mut">A carta já tem {STARS.names} estrelas batizadas. Apague um nome para dar outro.</p>)}{n && <Btn small icon="erase" kind="ghost" onClick={() => { nameStar(S, i, ''); game.ui(); }}>Apagar nome</Btn>}</div>;
}

export function Sky() {
  const S = game.sim, K = S.s.sky, cv = useRef<HTMLCanvasElement>(null), view = useRef<SkyView | null>(null), [tab, setTab] = useState<Tab>(last), [sel, setSel] = useState<SkySel>(null), [fig, setFig] = useState<string | null>(null), [pick, setPick] = useState<number[]>([]), [lines, setLines] = useState<[number, number][]>([]), [end, setEnd] = useState<number | null>(null), [hint, setHint] = useState(false), [flash, setFlash] = useState<SkyMarks['flash']>(null); last = tab;
  const figs = FIGURES[S.def.id], why = whyNoStars(S), marks = useRef<SkyMarks>(null!), f = fig ? figs.find((x) => x.id === fig)! : null, seek = tab === 'chart' && f && !K.found.includes(f.id);
  marks.current = { sel, pick: seek ? pick : [], lines: tab === 'draw' ? lines : [], end: tab === 'draw' ? end : null, hint: seek && hint ? heaven(S).figs.find((x) => x.def.id === fig)!.c : null, flash };
  const tap = useRef<(x: number, y: number) => void>(() => {});
  tap.current = (x, y) => {
    const v = view.current!, only = (tab === 'chart' && !!seek) || tab === 'draw', h = v.hit(x, y, only);
    if (tab === 'draw') { if (h?.k !== 'star') { setEnd(null); return; } audio.play('tick'); if (end === null) setEnd(h.i); else if (end === h.i) setEnd(null); else { const a = end, b = h.i, i = lines.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a)); if (i >= 0) setLines(lines.filter((_, k) => k !== i)); else if (lines.length < 24) setLines([...lines, [a, b]]); setEnd(b); } return; }
    if (tab === 'chart' && f && seek) {
      if (h?.k !== 'star') return; if (why) return game.note(why); const n = pick.includes(h.i) ? pick.filter((q) => q !== h.i) : [...pick, h.i].slice(-9); setPick(n); audio.play('tick');
      if (matchFigure(S, f.id, n).done && findFigure(S, f.id, n)) { setFlash({ id: f.id, at: performance.now() }); setPick([]); setHint(false); v.aim(heaven(S).figs.find((q) => q.def.id === f.id)!.c, 0.7); } return;
    }
    setSel(h); if (h) audio.play('select');
  };
  useEffect(() => {
    const el = cv.current; if (!el) return; const v = (view.current = new SkyView(el, S)), pts = new Map<number, { x: number; y: number }>(); let raf = 0, t0 = performance.now(), moved = false, start = { x: 0, y: 0 }, gap = 0;
    const loop = (now: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - t0) / 1000); t0 = now; v.draw(now, dt, marks.current); }; raf = requestAnimationFrame(loop);
    const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) { moved = false; start = at(e); } else { moved = true; gap = dist(); } };
    const move = (e: PointerEvent) => { const p = pts.get(e.pointerId); if (!p) return; const q = at(e); pts.set(e.pointerId, q); if (pts.size === 2) { const d = dist(); if (gap > 0) v.zoom(gap / Math.max(20, d)); gap = d; return; } if (!moved && Math.hypot(q.x - start.x, q.y - start.y) < 8) return; moved = true; v.pan(q.x - p.x, q.y - p.y); };
    const up = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; gap = 0; if (!moved && e.type === 'pointerup') { const q = at(e); tap.current(q.x, q.y); } }, wheel = (e: WheelEvent) => { e.preventDefault(); v.zoom(Math.exp(Math.max(-160, Math.min(160, e.deltaY)) * 0.0014)); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false });
    return () => { cancelAnimationFrame(raf); view.current = null; for (const [k, h] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel]] as const) el.removeEventListener(k, h as EventListener); };
  }, [!!observatory(S)]);
  const go = (t: Tab) => { setTab(t); setSel(null); setPick([]); setHint(false); setEnd(null); }, m = f && pick.length ? matchFigure(S, f.id, pick) : null, moonUp = dot(moonDirAt(S), frame(S.planet.base).up) > 0.05, comet = cometNow(S);
  if (!observatory(S)) return <div class="scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) shut(); }}><section class="modal glass" role="dialog" aria-label="Observatório"><header><div><h2>Observatório</h2><p>As estrelas daqui ainda não têm nome</p></div><Btn icon="x" kind="ghost" label="Fechar" onClick={shut} /></header><div class="mbody"><p class="desc">Construa o Observatório para ler a carta do céu, batizar estrelas, a lua e o cometa, desenhar constelações e descobrir quem mais está por aí.</p><h4>Cometa</h4><CometInfo act={false} /><h4>Lua</h4><MoonInfo />{!S.unlocked('observatory') ? <div class="row"><Btn kind="main" icon="tree" onClick={() => { game.focusTech = 'astronomy'; game.toggle('tech'); }}>Ver a tecnologia</Btn></div> : !S.s.buildings.some((b) => b.type === 'observatory') && <div class="row"><Btn kind="main" icon="build" onClick={() => game.startBuild('observatory')}>Construir o Observatório</Btn></div>}</div></section></div>;
  return <section class="skyv" role="dialog" aria-label="Observatório"><canvas ref={cv} aria-label="Céu da colônia" /><header><div><h2>Observatório</h2><p>{why ?? (touch() ? 'Arraste para girar, pinça aproxima, toque em uma estrela' : 'Arraste para girar, role para aproximar, clique em uma estrela')}</p></div><div class="seg">{([['look', 'Olhar'], ['chart', 'Carta antiga'], ['draw', 'Desenhar']] as const).map(([k, n]) => <Btn small key={k} on={tab === k} onClick={() => go(k)}>{n}</Btn>)}</div><Btn icon="x" kind="ghost" label="Fechar" onClick={shut} /></header>
    <aside class="glass">
      {tab === 'look' && (sel?.k === 'star' ? <StarCard i={sel.i} close={() => setSel(null)} /> : sel?.k === 'moon' ? <div class="starcard"><header><h3>{moonName(S)}</h3><Btn small icon="x" kind="ghost" label="Fechar" onClick={() => setSel(null)} /></header><MoonInfo /></div> : sel?.k === 'comet' ? <div class="starcard"><header><h3>{cometName(S)}</h3><Btn small icon="x" kind="ghost" label="Fechar" onClick={() => setSel(null)} /></header><CometInfo /></div>
        : <><button type="button" class="duo" onClick={() => { setSel({ k: 'moon' }); if (moonUp) view.current?.aim(moonDirAt(S), 0.6); }}><MoonFace s={40} /><span><b>{moonName(S)}</b><small>{phaseName(moonPhase(S))}{moonUp ? '' : ', abaixo do horizonte'}</small></span><Ic n="chev" s={15} /></button><button type="button" class="duo" onClick={() => { setSel({ k: 'comet' }); if (comet) view.current?.aim(comet.d, 0.9); }}><Ic n="comet" s={34} /><span><b>{cometName(S)}</b><small>{comet ? 'Passando agora' : `Passa em ${daysIn(cometIn(S).pass)}`}</small></span><Ic n="chev" s={15} /></button>
          <h4>Batizadas <em>{Object.keys(K.stars).length}</em></h4>{Object.keys(K.stars).length ? <div class="names">{Object.entries(K.stars).map(([i, n]) => <button type="button" key={i} onClick={() => { setSel({ k: 'star', i: +i }); view.current?.aim(heaven(S).stars[+i].d); }}>{n}</button>)}</div> : <p class="mut">Toque em uma estrela e dê um nome a ela. Ela passa a brilhar com esse nome no céu do jogo.</p>}
          {heaven(S).stars.some((s) => s.home && !S.s.trade.who[s.home]?.known) && <p class="hints"><Ic n="dish" s={14} /> Alguma coisa pisca no meio das estrelas. Procure um brilho verde que não fica quieto.</p>}</>)}
      {tab === 'chart' && (f ? <div class="starcard"><header><h3>{f.name}</h3><Btn small icon="x" kind="ghost" label="Voltar à lista" onClick={() => { setFig(null); setPick([]); setHint(false); }} /></header><Figure f={f} on={!seek} />{seek ? <><p class="desc">Ache no céu e toque nas {f.pts.length} estrelas desta figura. Ela pode estar um pouco inclinada.</p><p class={cx('why', m && m.bad > 0 && 'warn')}>{m ? `${m.ok} de ${f.pts.length} certas${m.bad ? `, ${m.bad} de fora` : ''}` : why ?? 'As estrelas da figura são mais brilhantes que as vizinhas.'}</p><div class="row"><Btn small icon="target" on={hint} onClick={() => { setHint(true); view.current?.aim(heaven(S).figs.find((x) => x.def.id === f.id)!.c, 1); }}>ÍRIS, onde fica?</Btn>{pick.length > 0 && <Btn small icon="erase" onClick={() => setPick([])}>Limpar</Btn>}</div></> : <><p class="desc">{f.text}</p><div class="row"><Btn small icon="eye" onClick={() => view.current?.aim(heaven(S).figs.find((x) => x.def.id === f.id)!.c, 0.7)}>Mostrar no céu</Btn></div></>}</div>
        : <><p class="desc">Cinco figuras que o povo daqui via no céu. Cada uma encontrada deixa a pesquisa {num(CHART.research * 100)}% mais rápida.</p><div class="figs">{figs.map((x) => { const on = K.found.includes(x.id); return <button type="button" key={x.id} class={cx(on && 'on')} onClick={() => { setFig(x.id); setPick([]); setHint(false); }}><Figure f={x} on={on} /><b>{x.name}</b><small>{on ? 'Encontrada' : `${x.pts.length} estrelas`}</small></button>; })}</div><p class="line"><span>Cada figura rende</span><Cost bag={CHART.reward} /></p></>)}
      {tab === 'draw' && <><h4>Nova constelação</h4><p class="desc">{lines.length ? `${lines.length} ${lines.length === 1 ? 'traço' : 'traços'}. Toque em outra estrela para continuar, ou na mesma para soltar a ponta.` : 'Toque em duas estrelas para ligá-las. Repita até formar o que você está vendo.'}</p>{lines.length > 0 && <><div class="row"><Btn small icon="undo" onClick={() => { setLines(lines.slice(0, -1)); setEnd(null); }}>Desfazer</Btn><Btn small icon="erase" onClick={() => { setLines([]); setEnd(null); }}>Limpar</Btn></div>{K.own.length < STARS.own ? <NameBox value="" hint="Nome da constelação" ideas={[]} action="Guardar" save={(n) => { if (addOwn(S, n, lines)) { setLines([]); setEnd(null); } else game.note('Dê um nome ao desenho'); game.ui(); }} /> : <p class="why warn">Já são {STARS.own} constelações. Apague uma para guardar outra.</p>}</>}
        <h4>Da colônia <em>{K.own.length}</em></h4>{K.own.length ? K.own.map((o) => <div class="task" key={o.id}><button type="button" onClick={() => view.current?.aim(heaven(S).stars[o.lines[0][0]].d, 0.8)}>{o.name}</button><Btn small icon="trash" kind="ghost" label={`Apagar ${o.name}`} onClick={() => { game.confirm = { text: `Apagar a constelação "${o.name}"?`, yes: 'Apagar', act: () => dropOwn(S, o.id) }; game.ui(); }} /></div>) : <Empty>Nenhuma ainda.</Empty>}</>}
    </aside></section>;
}
