import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { audio } from '../audio/audio';
import { DIAL } from '../data/radio';
import { DAY } from '../sim/sim';
import { hear, isNight, needFor, newPart, stations, story, tuned, whyNoRadio, antenna, type Station } from '../sim/systems/radio';
import { clamp } from '../core/math';
import { Btn, Modal, cx } from './kit';
import { Ic } from './icons';
import { num, span } from './text';

/** Posição do botão e o que tocou por último: o rádio fica como foi deixado. */
const set = { f: 93.4 }; let heard: { sim: unknown; kind: string; title: string; text: string[]; note?: string } | null = null;
const PX = 64, CLEAR = 0.82, show = (f: number) => f.toFixed(1).replace('.', ',');
/** Letras que o chiado engole: quanto melhor o sinal, mais texto aparece. */
function garble(t: string, k: number, seed: number): string { let o = '', h = seed * 7919 + 13; for (const c of t) { h = (h * 1103515245 + 12345) & 0x7fffffff; o += c === ' ' || (h >> 8) % 1000 < k * 1000 ? c : '·~-.'[(h >> 5) % 4]; } return o; }
/** Frase que se ouve antes de o sinal firmar. */
const tease = (st: Station) => (st.kind === 'story' && newPart(game.sim) ? story(game.sim).parts[game.sim.s.radio.part].text[0] : st.desc);

export function Radio() {
  const S = game.sim, [, up] = useState(0), tape = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; f: number } | null>(null), hold = useRef({ t: 0, k: 0, lock: '', step: 0, rep: 0 }), no = whyNoRadio(S), D = story(S), R = S.s.radio;
  const f = set.f, near = tuned(S, f), k = near.k, on = k > 0.12, clear = k >= CLEAR, need = needFor(near.st.kind), tick = Math.floor(performance.now() / 130), now = heard?.sim === S ? heard : null;
  const shut = () => { game.panel = null; game.ui(); }, turn = (n: number) => { set.f = clamp(Math.round(n * 100) / 100, DIAL.min, DIAL.max); up((x) => x + 1); };
  useEffect(() => {
    let raf = 0, last = performance.now(), ui = 0; const loop = (t: number) => {
      raf = requestAnimationFrame(loop); const dt = Math.min(0.5, (t - last) / 1000), h = hold.current; last = t; const q = tuned(game.sim, set.f), off = !!whyNoRadio(game.sim); audio.radio(antenna(game.sim) ? { k: off ? 0 : q.k, kind: q.st.kind } : null);
      if (h.step) { h.rep -= dt; if (h.rep <= 0) { h.rep = 0.045; turn(Math.round((set.f + h.step * 0.1) * 10) / 10); } }
      if (q.k < 0.45 || off) h.lock = ''; if (!off && q.k >= CLEAR && h.lock !== q.st.kind) { h.t += dt; if (h.t >= needFor(q.st.kind)) { h.t = 0; h.lock = q.st.kind; heard = { sim: game.sim, kind: q.st.kind, ...hear(game.sim, q.st.kind) }; audio.play('find'); game.ui(); } } else h.t = Math.max(0, h.t - dt * 2);
      ui += dt; if (ui > 0.12) { ui = 0; up((x) => x + 1); }
    }; raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); audio.radio(null); audio.hush(); };
  }, []);
  const press = (s: number) => ({ onPointerDown: (e: PointerEvent) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); turn(Math.round((set.f + s * 0.1) * 10) / 10); hold.current.step = s; hold.current.rep = 0.35; }, onPointerUp: () => { hold.current.step = 0; }, onPointerCancel: () => { hold.current.step = 0; }, onLostPointerCapture: () => { hold.current.step = 0; }, onKeyDown: (e: KeyboardEvent) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); turn(set.f + s * 0.1); } } });
  const list = stations(S), dawn = isNight(S) ? 0 : (0.6 - S.dayPhase) * DAY, playing = now && now.kind === near.st.kind && clear && !no ? now : null, page = playing ?? (now?.kind.startsWith('old') ? now : null), next = newPart(S), ticks: number[] = []; for (let i = Math.ceil((f - 8) * 5); i <= (f + 8) * 5; i++) if (i / 5 >= DIAL.min && i / 5 <= DIAL.max) ticks.push(i / 5);
  const say = (p: { text: string[]; note?: string }) => audio.speak('radio', p.text.join(' '), true);
  return <Modal wide title="Rádio noturno" sub="Gire o botão devagar. Quando a voz ficar limpa, espere um pouco" onClose={shut}><div class="radio"><div class="set">
    <div class={cx('dial', on && !no && 'live', clear && 'lock')} style={{ '--k': k } as never}><div class="lcd"><b>{show(f)}</b><small>MHz</small><span class="sig" role="img" aria-label={`Sinal em ${num(k * 100)}%`}>{[0.12, 0.28, 0.45, 0.62, CLEAR].map((q) => <i key={q} class={cx(k >= q && 'on')} />)}</span><em>{no ? (isNight(S) ? 'Sem sinal' : 'Só chiado') : clear ? near.st.name : on ? 'Tem alguém aqui…' : 'Chiado'}</em></div>
      <div ref={tape} class="tape" role="slider" tabIndex={0} aria-label="Frequência" aria-valuemin={DIAL.min} aria-valuemax={DIAL.max} aria-valuenow={f} aria-valuetext={`${show(f)} megahertz`} onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, f: set.f }; }} onPointerMove={(e) => { if (drag.current) turn(drag.current.f - (e.clientX - drag.current.x) / PX); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onWheel={(e) => { e.preventDefault(); turn(set.f + Math.sign(e.deltaY || e.deltaX) * 0.1); }} onKeyDown={(e) => { const s = { ArrowLeft: -0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowUp: 0.1, PageDown: -1, PageUp: 1 }[e.code]; if (s) { e.preventDefault(); e.stopPropagation(); turn(Math.round((set.f + s) * 10) / 10); } }}>
        {ticks.map((q) => <i key={q} class={cx(Number.isInteger(q) && 'big')} style={{ transform: `translateX(${(q - f) * PX}px)` }}>{Number.isInteger(q) ? q : ''}</i>)}{list.map((s) => R.found.includes(s.kind) && Math.abs(s.freq - f) < 8 && <u key={s.kind} style={{ transform: `translateX(${(s.freq - f) * PX}px)` }} />)}<b class="needle" /></div>
      <div class="knobs"><button type="button" class="kn" aria-label="Diminuir a frequência" {...press(-1)}><Ic n="chev" s={20} /></button><span class="hold"><i style={{ width: `${clear && !playing ? clamp(hold.current.t / need) * 100 : playing ? 100 : 0}%` }} /></span><button type="button" class="kn r" aria-label="Aumentar a frequência" {...press(1)}><Ic n="chev" s={20} /></button></div></div>
    <div class={cx('paper', page && 'on')} aria-live="polite">{page ? <><h3>{page.title}</h3>{page.text.map((t) => <p key={t}>{t}</p>)}{page.note && <p class="note">{page.note}</p>}<div class="row"><Btn small icon="vol" onClick={() => say(page)}>Ouvir</Btn>{page === now && now.kind.startsWith('old') && <Btn small icon="radio" onClick={() => { heard = null; up((x) => x + 1); }}>Voltar ao rádio</Btn>}</div></>
      : no ? <><p class="why warn">{no}.</p>{antenna(S) ? dawn > 0 && <p class="mut">Anoitece em {span(dawn)}. Enquanto isso, dá para reler os capítulos já ouvidos.</p> : <div class="row"><Btn small kind="main" icon="build" onClick={() => game.startBuild('antenna')}>Construir a antena</Btn></div>}</>
      : on ? <p class={cx('garb', clear && 'near')}>{garble(tease(near.st), clamp((k - 0.1) / 0.8), clear ? 1 : tick)}</p> : <p class="mut">{R.found.length ? 'Nada nesta faixa. As vozes costumam aparecer sempre na mesma frequência.' : 'Só chiado por aqui. Continue girando: há quatro estações entre 87 e 108.'}</p>}</div></div>
    <aside><h4>Estações</h4><div class="stns">{list.map((s) => { const ok = R.found.includes(s.kind), dot = ok && !no && ((s.kind === 'story' && next) || (s.kind === 'map' && R.tip < S.day)); return <button type="button" key={s.kind} class={cx(near.st.kind === s.kind && clear && 'on')} disabled={!ok} onClick={() => { audio.play('tick'); turn(s.freq); }}><b>{ok ? show(s.freq) : '???'}</b><span>{ok ? s.name : 'Ainda não encontrada'}{ok && <small>{s.kind === 'story' ? (R.part >= D.parts.length ? 'História completa' : next ? 'Capítulo novo hoje' : 'Continua amanhã à noite') : s.kind === 'map' ? (R.tip < S.day ? 'Coordenadas novas hoje' : 'Volta amanhã') : s.kind === 'song' ? (R.lull > S.s.time ? `Embala o descanso por ${span(R.lull - S.s.time)}` : 'Descanso 15% mais rápido') : 'Previsão do tempo'}</small>}</span>{dot && <i class="dot" />}</button>; })}</div>
      <h4>{R.found.includes('story') ? D.name : 'Uma história em partes'} <em>{R.part} de {D.parts.length}</em></h4>{R.found.includes('story') && <p class="mut">{D.intro}</p>}<ol class="chaps">{D.parts.map((p, i) => <li key={p.title}>{i < R.part ? <button type="button" class={cx(now?.kind === `old${i}` && 'on')} onClick={() => { audio.hush(); heard = { sim: S, kind: `old${i}`, title: `${i + 1}. ${p.title}`, text: p.text, note: p.note }; up((x) => x + 1); }}>{p.title}</button> : <span>{i === R.part ? (next ? 'Vai ao ar esta noite' : 'Amanhã à noite') : '· · ·'}</span>}</li>)}</ol></aside></div></Modal>;
}
