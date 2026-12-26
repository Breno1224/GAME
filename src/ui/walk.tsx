import { useEffect, useRef } from 'preact/hooks';
import { DISEASE } from '../data/diseases';
import { HURT } from '../data/jeep';
import { BUILDINGS } from '../data/buildings';
import { STAGE } from '../data/people';
import { game } from '../game/game';
import { settings, saveSettings } from '../game/saves';
import type { Walk } from '../game/walk';
import { NEED_NAMES, type NeedKey } from '../sim/state';
import { stage } from '../sim/systems/population';
import { bondLevel, bondOf } from '../sim/systems/social';
import { BONDS } from '../data/traits';
import { bagN } from '../sim/systems/jobs';
import { Cost, Ic } from './icons';
import { cx } from './kit';
import { Portrait } from './portrait';
import { clock, taskText } from './text';

const STICK = 58; export const coarse = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
/** Metade esquerda: alavanca que nasce onde o polegar toca. Metade direita: girar o olhar. Dois dedos: aproximar. */
export function Pad({ w }: { w: Pick<Walk, 'stick' | 'rush' | 'look' | 'zoom'> }) {
  const el = useRef<HTMLDivElement>(null), base = useRef<HTMLElement>(null), knob = useRef<HTMLElement>(null);
  useEffect(() => {
    const E = el.current!, pts = new Map<number, { x: number; y: number }>(); let st: { id: number; x: number; y: number } | null = null, gap = 0;
    const show = (on: boolean, x = 0, y = 0, dx = 0, dy = 0) => { const b = base.current!, k = knob.current!; b.classList.toggle('on', on); if (on) { b.style.left = `${x}px`; b.style.top = `${y}px`; } else { b.style.left = ''; b.style.top = ''; } k.style.transform = `translate(${dx}px, ${dy}px)`; };
    const at = (e: PointerEvent) => { const r = E.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; };
    const down = (e: PointerEvent) => { (document.activeElement as HTMLElement | null)?.blur?.(); if (e.button > 0 && e.pointerType === 'mouse') e.preventDefault(); const p = at(e); try { E.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ } if (e.pointerType !== 'mouse' && !st && p.x < p.w * 0.45) { st = { id: e.pointerId, x: p.x, y: p.y }; show(true, p.x, p.y); return; } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = 0; };
    const move = (e: PointerEvent) => {
      if (st?.id === e.pointerId) { const p = at(e); let dx = p.x - st.x, dy = p.y - st.y; const l = Math.hypot(dx, dy); if (l > STICK) { dx *= STICK / l; dy *= STICK / l; } w.stick.x = dx / STICK; w.stick.y = -dy / STICK; w.rush = l > STICK * 1.35; base.current!.classList.toggle('rush', w.rush); show(true, st.x, st.y, dx, dy); return; }
      const q = pts.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
      if (pts.size === 1) w.look(dx * 0.0062, dy * 0.0046); else { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap) w.zoom(gap / Math.max(20, d)); gap = d; }
    };
    const up = (e: PointerEvent) => { if (st?.id === e.pointerId) { st = null; w.stick.x = w.stick.y = 0; w.rush = false; base.current?.classList.remove('rush'); show(false); } pts.delete(e.pointerId); gap = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); w.zoom(Math.exp(Math.max(-160, Math.min(160, e.deltaY)) * 0.0016)); }, menu = (e: Event) => e.preventDefault();
    E.addEventListener('pointerdown', down); E.addEventListener('pointermove', move); E.addEventListener('pointerup', up); E.addEventListener('pointercancel', up); E.addEventListener('wheel', wheel, { passive: false }); E.addEventListener('contextmenu', menu);
    return () => { w.stick.x = w.stick.y = 0; w.rush = false; E.removeEventListener('pointerdown', down); E.removeEventListener('pointermove', move); E.removeEventListener('pointerup', up); E.removeEventListener('pointercancel', up); E.removeEventListener('wheel', wheel); E.removeEventListener('contextmenu', menu); };
  }, [w]);
  return <div class="wkpad" ref={el}>{coarse() && <i class="wkstick" ref={base}><i ref={knob} /></i>}{!coarse() && <i class="wkstick off" ref={base} hidden><i ref={knob} /></i>}</div>;
}
const NEEDS: NeedKey[] = ['food', 'water', 'energy', 'rest'], NICON: Record<string, string> = { food: 'food', water: 'drop', energy: 'bolt', rest: 'moon' };
function Talk({ w }: { w: Walk }) {
  const S = game.sim, c = w.who, o = S.s.colonists.find((x) => x.id === w.talk?.id); if (!c || !o || !w.talk) return null; const v = o.soul && c.soul ? bondOf(S, c.id, o.id) : null, L = v === null ? null : BONDS[bondLevel(v)];
  return <div class="wktalk glass" role="dialog" aria-label={`Conversa com ${o.name}`}><Portrait c={o} s={74} helmet={!S.helmetsOff && !w.room} /><div class="wksay"><b>{o.name}{L && <em><Ic n={L.icon} s={13} />{L.name}{w.talk.up > 0 && <i>+</i>}</em>}</b><p key={w.talk.text}>{w.talk.text}</p></div>
    <div class="wkask">{w.topics.map((t) => <button type="button" key={t.id} onClick={() => w.pick(t.id)}><Ic n={t.icon} s={16} />{t.ask}</button>)}<button type="button" class="bye" onClick={() => { w.endTalk(); game.ui(); }}><Ic n="hand" s={16} />Até logo</button></div></div>;
}
/** Tela do passeio: quase tudo some, ficam a pessoa, o que dá para fazer ali e a saída. */
export function WalkHud() {
  const w = game.walk!, S = game.sim, c = w.who, G = S.s.giant, main = w.acts[0], rest = w.acts.slice(1), busy = w.giant ? null : c?.task && c.task.order ? taskText(S, c) : S.pilot?.sit ? 'Descansando' : null, b = w.room ? S.b(w.room.b) : null, tip = !settings.walked && w.hint && !game.dialogue.length;
  useEffect(() => { if (!w.hint && !settings.walked) { settings.walked = true; saveSettings(); } }, [w.hint]);
  return <div class={cx('hud wk', game.panel && 'dimmed', w.talk && 'talking')}><Pad w={w} />{w.fade > 0.02 && <div class="wkfade" style={{ opacity: String(Math.min(1, w.fade * 1.3)) }} />}
    <div class="wkme glass">{w.giant ? <><span class="gico"><Ic n="giant" s={34} /></span><div><b>{G.name}</b><small>{G.task ? 'Trabalhando' : `Energia ${Math.round(G.q)}%`}</small></div></> : c && <><Portrait c={c} s={46} helmet={!S.helmetsOff && !w.room} /><div><b>{c.name}</b><small>{b ? BUILDINGS[b.type].name : c.hurt ? HURT[c.hurt.id].name : c.sick ? DISEASE[c.sick.id].name : STAGE[stage(c)].name}</small><span class="nd">{NEEDS.map((k) => <i key={k} class={cx(c.needs[k] < 30 && 'low')} aria-label={`${NEED_NAMES[k]} ${Math.round(c.needs[k])}%`}><Ic n={NICON[k]} s={11} /><u style={{ width: `${Math.round(c.needs[k] * 0.26)}px` }} /></i>)}</span></div></>}</div>
    <div class="wktop glass"><span class="clk"><Ic n={S.daylight > 0.2 ? 'sun' : 'moon'} s={16} />Dia {S.day}, {clock(S.hour)}</span><button type="button" onClick={() => game.togglePause()} aria-label={game.paused ? 'Continuar' : 'Pausar'}><Ic n={game.paused ? 'play' : 'pause'} s={19} /></button><button type="button" class="out" onClick={() => w.back()}><Ic n={w.room ? 'door' : 'globe'} s={18} /><span>{w.room ? 'Sair' : 'Vista de cima'}</span></button></div>
    {c && bagN(c.inv) > 0 && <div class="wkbag glass"><Ic n="bag" s={16} /><Cost bag={c.inv} s={17} /></div>}
    {!w.talk && !game.panel && !game.side && <div class="wkacts">{busy && <div class="wkdoing glass"><span class="wkspin" /><b>{busy}</b><button type="button" onClick={() => w.stop()}>Parar</button></div>}
      {rest.length > 0 && !busy && <div class="wkmore">{rest.map((a, i) => <button type="button" key={a.id} class="glass" onClick={() => { w.act(i + 1); game.ui(); }}><Ic n={a.icon} s={18} />{a.label}</button>)}</div>}{main && !busy && <button type="button" class="wkgo" key="go" onClick={() => { w.act(0); game.ui(); }}><Ic n={main.icon} s={30} /><span>{main.label}</span>{!coarse() && <kbd>E</kbd>}</button>}</div>}
    <Talk w={w} />{tip && !w.talk && <div class="wktip glass">{coarse() ? <><p><Ic n="move" s={20} />Polegar esquerdo: andar. Arraste mais longe para correr.</p><p><Ic n="eye" s={20} />Lado direito: olhar em volta. Dois dedos aproximam.</p></> : <><p><Ic n="move" s={20} />W, A, S e D: andar. Shift: correr.</p><p><Ic n="eye" s={20} />Arraste com o mouse para olhar. E faz a ação em destaque.</p></>}</div>}</div>;
}
