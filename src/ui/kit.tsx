import type { ComponentChild, ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Ic } from './icons';
import { game } from '../game/game';
import type { BId } from '../data/buildings';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export function Bar({ v, c, mark, h = 6, label }: { v: number; c?: string; mark?: number; h?: number; label?: string }) { const p = Math.max(0, Math.min(1, v)) * 100; return <div class="bar" style={{ height: `${h}px` }} role="progressbar" aria-label={label} aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p}%`, background: c }} />{mark !== undefined && mark < 0.995 && <b style={{ left: `${mark * 100}%` }} />}</div>; }
export function Btn({ onClick, children, kind, disabled, tip, on, icon, small, label }: { onClick: () => void; children?: ComponentChildren; kind?: 'main' | 'danger' | 'ghost'; disabled?: boolean; tip?: string | null; on?: boolean; icon?: string; small?: boolean; label?: string }) {
  return <button type="button" class={cx('btn', kind, on && 'on', small && 'small', !children && 'sq')} aria-disabled={disabled} aria-pressed={on} aria-label={label ?? (children ? undefined : tip ?? undefined)} data-tip={tip ?? undefined} onClick={() => { if (!disabled) onClick(); }}>{icon && <Ic n={icon} s={small ? 15 : 18} />}{children}</button>;
}
export function Modal({ title, sub, children, onClose, wide, extra }: { title: string; sub?: string; children: ComponentChildren; onClose: () => void; wide?: boolean; extra?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { ref.current?.focus(); }, []);
  return <div class="scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><section ref={ref} tabIndex={-1} class={cx('modal glass', wide && 'wide')} role="dialog" aria-label={title}><header><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{extra}<Btn icon="x" kind="ghost" label="Fechar" onClick={onClose} /></header><div class="mbody">{children}</div></section></div>;
}
/** Miniatura gerada sob demanda, uma por quadro, para não travar a abertura do menu. */
const queue: (() => void)[] = []; let busy = false;
const pump = () => { const f = queue.shift(); if (!f) { busy = false; return; } f(); requestAnimationFrame(pump); };
export function Thumb({ id, s = 64 }: { id: BId; s?: number }) {
  const [u, set] = useState<string | null>(null);
  useEffect(() => { let live = true; queue.push(() => { if (live) try { set(game.world.thumb(id)); } catch (e) { console.warn(e); } }); if (!busy) { busy = true; requestAnimationFrame(pump); } return () => { live = false; }; }, [id]);
  return u ? <img class="thumb" src={u} width={s} height={s} alt="" draggable={false} /> : <span class="thumb" style={{ width: `${s}px`, height: `${s}px` }} />;
}
export const Empty = ({ children }: { children: ComponentChildren }) => <p class="empty">{children}</p>;

/** Peça de tela declarada dentro de outra: mantém a mesma identidade a cada atualização, senão o botão é recriado no meio do toque. */
export function useStable<P>(f: (p: P) => ComponentChild): (p: P) => ComponentChild { const now = useRef(f), own = useRef<((p: P) => ComponentChild) | null>(null); now.current = f; return (own.current ??= (p: P) => now.current(p)); }
