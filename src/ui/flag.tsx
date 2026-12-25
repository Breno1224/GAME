import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { DEFAULT_FLAG, FH, FLAG_COLORS, FLAG_TPL, FW, flagOk } from '../data/flag';
import { setFlag } from '../sim/systems/decor';
import { drawFlag } from '../render/flag';
import { Btn, Modal, cx } from './kit';
import { Ic } from './icons';

const current = () => (flagOk(game.sim.s.flag) ? game.sim.s.flag : DEFAULT_FLAG);
/** Rascunho por partida: fechar o painel sem hastear não perde o desenho. */
let draft: { sim: unknown; px: string } | null = null;
type Tool = 'pen' | 'roll' | 'fill';
const TOOLS: { id: Tool; icon: string; name: string }[] = [{ id: 'pen', icon: 'brush', name: 'Pincel' }, { id: 'roll', icon: 'roll', name: 'Pincel largo' }, { id: 'fill', icon: 'bucket', name: 'Balde' }];
const NAMES = ['Creme', 'Noite', 'Vermelho', 'Laranja', 'Amarelo', 'Verde', 'Verde-água', 'Azul-claro', 'Azul', 'Violeta', 'Rosa', 'Marrom', 'Cinza-claro', 'Cinza', 'Vinho', 'Menta'];
const put = (px: string[], x: number, y: number, c: string, mir: boolean) => { if (x < 0 || y < 0 || x >= FW || y >= FH) return; px[y * FW + x] = c; if (mir) px[y * FW + FW - 1 - x] = c; };
function flood(px: string[], x: number, y: number, c: string) { const a = px[y * FW + x]; if (a === c) return; const q = [[x, y]]; while (q.length) { const [i, j] = q.pop()!; if (i < 0 || j < 0 || i >= FW || j >= FH || px[j * FW + i] !== a) continue; px[j * FW + i] = c; q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } }

export function FlagPic({ px, w = 96, label = '' }: { px: string; w?: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const c = ref.current!.getContext('2d')!; drawFlag(c, px, 0, 0, 4); }, [px]);
  return <canvas ref={ref} class="flagpic" width={FW * 4} height={FH * 4} style={{ width: `${w}px`, height: `${(w * FH) / FW}px` }} role="img" aria-label={label || 'Bandeira'} />;
}
/** A bandeira no mastro, ondulando com o vento de agora. */
function Waving({ px }: { px: string }) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef(px); now.current = px;
  useEffect(() => {
    let raf = 0; const src = document.createElement('canvas'); src.width = FW * 8; src.height = FH * 8; const s = src.getContext('2d')!; let last = '';
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop); const cv = ref.current; if (!cv) return; if (last !== now.current) { last = now.current; drawFlag(s, last, 0, 0, 8); }
      const c = cv.getContext('2d')!, W = cv.width, H = cv.height, w = game.sim.wind, fw = W * 0.76, fh = (fw * FH) / FW, x0 = W * 0.13, y0 = H * 0.13, k = t / 1000, n = 96; c.clearRect(0, 0, W, H);
      c.fillStyle = '#8d6f4e'; c.fillRect(x0 - 9, 14, 9, H - 14); c.fillStyle = '#c79a62'; c.fillRect(x0 - 9, 14, 3, H - 14); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x0 - 4.5, 12, 8, 0, 7); c.fill();
      for (let i = 0; i < n; i++) { const u = i / n, a = u * 7.5 - k * (2.6 + w * 3), y = y0 + Math.sin(a) * u * 15 * (0.6 + 0.5 * w) + u * u * 14 * (1.2 - Math.min(1, w)), sh = Math.cos(a) * u; c.drawImage(src, u * src.width, 0, src.width / n + 0.6, src.height, x0 + u * fw, y, fw / n + 1, fh); c.fillStyle = sh > 0 ? `rgba(0,0,0,${0.26 * sh})` : `rgba(255,255,255,${-0.2 * sh})`; c.fillRect(x0 + u * fw, y, fw / n + 1, fh); }
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} class="waving" width={420} height={320} aria-hidden="true" />;
}
/** Trecho do painel do mastro. */
export function FlagP() { return <><div class="flagrow"><FlagPic px={current()} w={108} label="Bandeira da colônia" /><p class="hints">A mesma bandeira vai nos barcos, nos foguetes, no balão e nos postos das ilhas.</p></div><div class="row"><Btn small kind="main" icon="brush" onClick={() => game.toggle('flag')}>Desenhar a bandeira</Btn></div></>; }

export function FlagEditor() {
  const S = game.sim; if (!draft || draft.sim !== S) draft = { sim: S, px: current() };
  const [px, set] = useState(draft.px), [col, setCol] = useState(2), [tool, setTool] = useState<Tool>('pen'), [mir, setMir] = useState(false), [un, setUn] = useState<string[]>([]), ref = useRef<HTMLCanvasElement>(null), st = useRef<{ px: string[]; x: number; y: number } | null>(null);
  const shut = () => { game.panel = null; game.ui(); }, commit = (n: string) => { draft!.px = n; set(n); }, save = (n: string) => { if (n === px) return; setUn([...un.slice(-39), px]); commit(n); }, c = col.toString(36);
  const paint = (q: string) => { const g = ref.current!.getContext('2d')!; drawFlag(g, q, 0, 0, 20); g.strokeStyle = 'rgba(0,0,0,.13)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < FW; i++) { g.moveTo(i * 20 + 0.5, 0); g.lineTo(i * 20 + 0.5, FH * 20); } for (let j = 1; j < FH; j++) { g.moveTo(0, j * 20 + 0.5); g.lineTo(FW * 20, j * 20 + 0.5); } g.stroke(); if (mir) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([7, 7]); g.beginPath(); g.moveTo(FW * 10, 0); g.lineTo(FW * 10, FH * 20); g.stroke(); g.setLineDash([]); } };
  useEffect(() => { paint(px); }, [px, mir]);
  const cell = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: Math.floor(((e.clientX - r.left) / r.width) * FW), y: Math.floor(((e.clientY - r.top) / r.height) * FH) }; };
  const dab = (x: number, y: number) => { const q = st.current!.px, r = tool === 'roll' ? 1 : 0; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) put(q, x + i, y + j, c, mir); };
  /** Liga os pontos entre dois eventos: o dedo rápido não deixa buracos. */
  const line = (x: number, y: number) => { const s = st.current!, n = Math.max(1, Math.abs(x - s.x), Math.abs(y - s.y)); for (let i = 1; i <= n; i++) dab(Math.round(s.x + ((x - s.x) * i) / n), Math.round(s.y + ((y - s.y) * i) / n)); s.x = x; s.y = y; };
  const down = (e: PointerEvent) => { e.preventDefault(); (e.target as Element).setPointerCapture(e.pointerId); const { x, y } = cell(e), q = px.split(''); if (tool === 'fill') { flood(q, x, y, c); if (mir) flood(q, FW - 1 - x, y, c); save(q.join('')); return; } st.current = { px: q, x, y }; dab(x, y); paint(q.join('')); };
  const move = (e: PointerEvent) => { if (!st.current) return; const { x, y } = cell(e); if (x === st.current.x && y === st.current.y) return; line(x, y); paint(st.current.px.join('')); }, up = () => { const s = st.current; st.current = null; if (s) save(s.px.join('')); };
  const same = px === current();
  return <Modal wide title="Bandeira da colônia" sub="Vai no mastro, nos barcos, nos foguetes, no balão e nos postos das ilhas" onClose={shut} extra={<Btn kind="main" icon="flag" disabled={same} onClick={() => { setFlag(S, px); game.note('Bandeira hasteada'); shut(); }}>{same ? 'Já está no mastro' : 'Hastear'}</Btn>}><div class="flaged">
    <div class="draw"><canvas ref={ref} class="grid" width={FW * 20} height={FH * 20} role="img" aria-label="Desenho da bandeira. Pinte com o mouse ou o dedo" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div class="pal" role="radiogroup" aria-label="Cores">{FLAG_COLORS.map((h, i) => <button type="button" key={h} role="radio" aria-checked={i === col} aria-label={NAMES[i]} class={cx(i === col && 'on')} style={{ background: h }} onClick={() => setCol(i)} />)}</div>
      <div class="tools">{TOOLS.map((t) => <Btn small key={t.id} icon={t.icon} on={tool === t.id} onClick={() => setTool(t.id)}>{t.name}</Btn>)}<Btn small icon="mirror" on={mir} onClick={() => setMir(!mir)}>Espelho</Btn><Btn small icon="undo" disabled={!un.length} onClick={() => { commit(un[un.length - 1]); setUn(un.slice(0, -1)); }}>Desfazer</Btn><Btn small icon="trash" onClick={() => save(c.repeat(FW * FH))}>Cor única</Btn></div></div>
    <div class="side"><Waving px={px} /><h4>Modelos prontos</h4><div class="tpls">{FLAG_TPL.map((t) => <button type="button" key={t.id} class={cx(px === t.px && 'on')} onClick={() => save(t.px)}><FlagPic px={t.px} w={72} label={t.name} /><small>{t.name}</small></button>)}</div>
      {!same && <div class="row"><Btn small icon="x" onClick={() => save(current())}>Voltar à bandeira atual</Btn></div>}{!S.s.buildings.some((b) => b.type === 'banner') && <p class="hints"><Ic n="flag" s={14} /> Para ver o mastro na vila, construa o Mastro da bandeira na aba Decoração.</p>}</div></div></Modal>;
}
