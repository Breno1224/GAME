import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { INDICATORS } from '../data/indicators';
import type { Photo, Snap } from '../sim/state';
import { firstSnap, takeSnap } from '../sim/systems/evolution';
import { clamp } from '../core/math';
import { Btn, Empty, Modal, cx } from './kit';
import { Ic } from './icons';
import { Globe, blend, frameOf } from './globe';
import { envVal, num, span } from './text';
import { touch } from './screen';

const dayOf = (t: number) => Math.floor((t + 40) / 480) + 1;
const SIZE = 340;
/** Arrasta um divisor sobre um elemento; devolve a posição de 0 a 1. */
const drag = (set: (v: number) => void) => ({
  onPointerDown: (e: PointerEvent) => { const el = e.currentTarget as HTMLElement; el.setPointerCapture(e.pointerId); move(el, e, set); },
  onPointerMove: (e: PointerEvent) => { const el = e.currentTarget as HTMLElement; if (el.hasPointerCapture(e.pointerId)) move(el, e, set); },
});
const move = (el: HTMLElement, e: PointerEvent, set: (v: number) => void) => { const r = el.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width)); };

export function Past() {
  const [tab, set] = useState<'planet' | 'album'>('planet');
  return <Modal wide title="Antes e depois" sub="Do pouso até agora, com os dados desta partida" onClose={() => { game.panel = null; game.ui(); }} extra={<div class="seg"><Btn small on={tab === 'planet'} onClick={() => set('planet')}>Planeta</Btn><Btn small on={tab === 'album'} onClick={() => set('album')}>Fotos</Btn></div>}>{tab === 'planet' ? <Evolution /> : <Album />}</Modal>;
}

// ------------------------------------------------------------ o planeta no tempo
function Evolution() {
  const S = game.sim, snaps = useMemo<Snap[]>(() => { const l = S.s.past.length ? [...S.s.past] : [firstSnap(S)], now = takeSnap(S); if (now.t - l[l.length - 1].t > 5) l.push(now); else if (l.length > 1) l[l.length - 1] = now; else l.push(now); return l; }, []), end = snaps.length - 1;
  const cv = useRef<HTMLCanvasElement>(null), [at, setAt] = useState(end), [cut, setCut] = useState(0.5), [play, setPlay] = useState(false), st = useRef({ at: end, cut: 0.5, play: false, turn: 0.1 }); st.current.at = at; st.current.cut = cut; st.current.play = play;
  useEffect(() => {
    const x = cv.current!.getContext('2d')!, G = new Globe(S, SIZE), fr = snaps.map(frameOf), A = G.texture(fr[0]); let B = A, rb = fr[0].rest, key = -1, raf = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop); if (now - last < 30) return; const q = st.current, dt = Math.min(0.1, (now - last) / 1000); last = now; q.turn += dt * (q.play ? 0.05 : 0.02);
      if (q.play) { const v = Math.min(end, q.at + dt * (end / 9)); q.at = v; setAt(v); if (v >= end) { q.play = false; setPlay(false); } }
      const k = Math.round(q.at * 40) / 40; if (k !== key) { key = k; const i = Math.min(end - 1, Math.floor(k)), f = blend(fr[Math.max(0, i)], fr[Math.min(end, i + 1)], k - i); B = G.texture(f); rb = f.rest; }
      G.paint(x, q.turn, A, B, fr[0].rest, rb, q.play ? 0 : q.cut);
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, []);
  const a = snaps[0], b = snaps[Math.round(at)], start = () => { if (play) { setPlay(false); return; } st.current.at = 0; setAt(0); setPlay(true); }, row = (n: string, v0: string, v1: string, up: boolean | null) => <tr key={n}><th>{n}</th><td>{v0}</td><td class={up === null ? '' : up ? 'up' : 'dn'}>{v1}</td></tr>;
  return <div class="past"><div class="pglobe"><div class="globe" {...drag((v) => { setPlay(false); setCut(v); })}><canvas ref={cv} width={SIZE} height={SIZE} aria-label="Planeta antes e depois" />{!play && <span class="cut" style={{ left: `${cut * 100}%` }}><i><Ic n="chev" s={13} /><Ic n="chev" s={13} /></i></span>}{!play && cut > 0.12 && <em class="l">Pouso</em>}{(play || cut < 0.88) && <em class="r">Dia {dayOf(b.t)}</em>}</div>
    <div class="scrub"><Btn icon={play ? 'pause' : 'play'} kind="main" label={play ? 'Pausar' : 'Ver a transformação'} onClick={start} /><input type="range" min={0} max={end} step={0.05} value={at} aria-label="Momento" onInput={(e) => { setPlay(false); setAt(+e.currentTarget.value); }} /><b>Dia {dayOf(b.t)}<small>{span(b.t)}</small></b></div><p class="hints">{touch() ? 'Arraste o divisor' : 'Arraste o divisor sobre o planeta'} para comparar. O botão mostra a transformação inteira em alguns segundos.</p></div>
    <table class="ba"><thead><tr><th /><td>Pouso</td><td>Dia {dayOf(b.t)}</td></tr></thead><tbody>{row('Restauração', '0%', `${num(b.rest * 100)}%`, b.rest > 0)}{S.ice && row('Sem gelo', `${num(a.thaw ?? 0)}%`, `${num(b.thaw ?? 0)}%`, (b.thaw ?? 0) > (a.thaw ?? 0) + 0.5)}{INDICATORS.map((d) => { const v0 = a.env[d.key], v1 = b.env[d.key], good = d.key === 'temp' ? Math.abs(v1 - S.def.env.tIdeal) < Math.abs(v0 - S.def.env.tIdeal) : d.low ? v1 < v0 : v1 > v0, eq = Math.abs(v1 - v0) < 0.05; return row(d.name, envVal(d.key, v0), envVal(d.key, v1), eq ? null : good); })}{row('Cobertura verde', `${num(a.green * 100)}%`, `${num(b.green * 100)}%`, b.green > a.green ? true : null)}{row('População', num(a.pop), num(b.pop), b.pop > a.pop ? true : null)}{row('Construções', num(a.blds), num(b.blds), b.blds > a.blds ? true : null)}</tbody></table></div>;
}

// ------------------------------------------------------------ fotos da vila
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** Junta as duas fotos em uma imagem só, com a legenda de cada lado. */
async function pair(a: Photo, b: Photo): Promise<string> {
  const [x, y] = await Promise.all([load(a.img), load(b.img)]), W = 1200, H = 675, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high';
  const put = (im: HTMLImageElement, l: number) => { const w = W / 2, k = Math.max(w / im.width, H / im.height), sw = w / k, sh = H / k; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, l, 0, w, H); }; put(x, 0); put(y, W / 2);
  g.fillStyle = '#fff'; g.fillRect(W / 2 - 2, 0, 4, H); g.font = '600 30px Barlow, sans-serif'; const tag = (t: string, l: number) => { const w = g.measureText(t).width + 28; g.fillStyle = 'rgba(8,18,23,.78)'; g.fillRect(l, H - 66, w, 46); g.fillStyle = '#eaf4f2'; g.fillText(t, l + 14, H - 33); }; tag(`Dia ${dayOf(a.t)}`, 20); tag(`Dia ${dayOf(b.t)}`, W / 2 + 20); return c.toDataURL('image/jpeg', 0.9);
}
function Album() {
  const S = game.sim, l = S.s.photos, [ia, setA] = useState(0), [ib, setB] = useState(Math.max(0, l.length - 1)), [cut, setCut] = useState(0.5), [side, setSide] = useState<'a' | 'b'>('b'), A = l[Math.min(ia, l.length - 1)], B = l[Math.min(ib, l.length - 1)];
  const cam = <Btn kind={l.length ? undefined : 'main'} small icon="camera" onClick={() => game.startPhoto()}>Modo foto</Btn>; if (!l.length) return <><Empty>O jogo fotografa a vila no pouso e a cada missão concluída, sempre do mesmo ângulo e com sol. A primeira foto sai em instantes.</Empty><div class="row">{cam}</div></>;
  return <div class="album"><div class="duel" {...drag(setCut)}><img src={B.img} alt={B.label} draggable={false} /><img src={A.img} alt={A.label} draggable={false} style={{ clipPath: `inset(0 ${100 - cut * 100}% 0 0)` }} /><span class="cut" style={{ left: `${cut * 100}%` }}><i><Ic n="chev" s={13} /><Ic n="chev" s={13} /></i></span><em class="l">Dia {dayOf(A.t)}</em><em class="r">Dia {dayOf(B.t)}</em></div>
    <div class="shots"><div class="seg"><Btn small on={side === 'a'} onClick={() => setSide('a')}>Escolher antes</Btn><Btn small on={side === 'b'} onClick={() => setSide('b')}>Escolher depois</Btn></div><div class="thumbs">{l.map((p, i) => <button type="button" key={p.t + p.label} class={cx(i === ia && 'a', i === ib && 'b')} onClick={() => (side === 'a' ? setA(i) : setB(i))}><img src={p.img} alt="" draggable={false} /><b>{p.label}</b><small>Dia {dayOf(p.t)}</small></button>)}</div>
      <div class="row">{cam}<Btn small icon="save" onClick={() => { void pair(A, B).then((i) => game.keepPicture(i, `antes-e-depois-dia-${dayOf(B.t)}`)); }}>Salvar comparação</Btn>{l.length > 1 && <Btn small icon="trash" kind="ghost" tip="Apagar a foto da direita" onClick={() => { game.confirm = { text: `Apagar a foto "${B.label}"?`, yes: 'Apagar', act: () => { S.s.photos.splice(Math.min(ib, l.length - 1), 1); setB(Math.max(0, S.s.photos.length - 1)); setA(0); } }; game.ui(); }} />}</div></div></div>;
}
