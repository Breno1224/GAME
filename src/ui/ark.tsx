import { ARK, ARK_END, ARK_ENDS, ARK_IDS, ARK_LOGS, ARK_ROOMS, type ArkEnd, type ArkRoom } from '../data/ark';
import { listed } from '../core/text';
import { game } from '../game/game';
import { arkName, arkThere, doorOpen, turnPlate } from '../sim/systems/ark';
import { whyNoCargo } from '../sim/systems/orbit';
import { audio } from '../audio/audio';
import { Cost, Ic, Portrait } from './icons';
import { Bar, Btn, cx, Modal } from './kit';
import { openOrbit } from './orbit';

import { Power } from './vault';
import { coarse, Pad } from './walk';

const has = (b: object) => Object.keys(b).length > 0;
/** Nave em corte: cada sala acende quando alguém entra. */
export function ArkMap({ here }: { here?: ArkRoom }) {
  const S = game.sim, A = S.s.ark; return <svg class="arkmap" viewBox="0 0 290 160" role="img" aria-label={`Desenho da nave, ${A.seen.length} de ${ARK_IDS.length} salas visitadas`}>
    <path class="hullp" d="M8 79q0-22 22-24l14-1 6-28h138l8 14 34 4q48 6 54 35-6 29-54 35l-8 6-6 14H50l-6-24-14-1q-22-2-22-30z" /><path class="jet" d="M8 66L0 58v42l8-8" />
    {ARK_IDS.map((r) => { const [x, y, w, h] = ARK_ROOMS[r].map, seen = A.seen.includes(r), open = doorOpen(S, r); return <g key={r} class={cx('rm', seen && 'seen', here === r && 'here', !open && 'shut')}><rect x={x} y={y} width={w} height={h} rx="3" /><g transform={`translate(${x + w / 2 - 8} ${y + h / 2 - 8})`}><Ic n={!open ? 'lock' : ARK_ROOMS[r].icon} s={16} /></g></g>; })}</svg>;
}
const Rooms = ({ here }: { here?: ArkRoom }) => { const S = game.sim, A = S.s.ark; return <ul class="arkrms">{ARK_IDS.map((r) => <li key={r} class={cx(A.seen.includes(r) && 'seen', here === r && 'here')}><Ic n={ARK_ROOMS[r].icon} s={15} /><span>{ARK_ROOMS[r].name}</span>{!doorOpen(S, r) && <em>{ARK_ROOMS[r].cost === 'main' ? 'sem força' : `${ARK_ROOMS[r].cost} ${ARK_ROOMS[r].cost === 1 ? 'célula' : 'células'}`}</em>}</li>)}</ul>; };

/** Tela de quem anda pela nave. */
export function ArkHud() {
  const w = game.ark!, S = game.sim, A = S.s.ark, c = w.who, main = w.acts[0], rest = w.acts.slice(1), over = w.read || w.board || w.helm || w.map; if (!c) return null;
  return <div class={cx('hud wk', over && 'dimmed')}><Pad w={w} />{w.fade > 0.02 && <div class="wkfade" style={{ opacity: String(Math.min(1, w.fade * 1.3)) }} />}
    <div class="wkme glass"><Portrait c={c} s={46} helmet={!A.main} /><div><b>{ARK_ROOMS[w.room].name}</b><small>{c.name}, nave-mãe {arkName(S)}</small></div></div>
    <div class="wktop glass"><span class="clk"><Ic n="bolt" s={16} />{A.main ? 'Força ligada' : `${A.cells} ${A.cells === 1 ? 'célula' : 'células'}`}</span>{A.crew.length > 1 && <button type="button" aria-label="Trocar de pessoa" onClick={() => w.swap()}><Ic n="users" s={19} /></button>}<button type="button" aria-label="Mapa da nave" onClick={() => { w.map = true; audio.play('tick'); game.ui(); }}><Ic n="map" s={19} /></button><button type="button" class="out" onClick={() => game.leaveArk()}><Ic n="globe" s={18} /><span>Ver a vila</span></button></div>
    {!A.main && <p class="arkcells glass"><Ic n="bolt" s={15} />{A.cells}</p>}{has(A.hold) && <div class="wkbag glass"><Ic n="bag" s={16} /><Cost bag={A.hold} s={17} /></div>}
    {!over && <div class="wkacts">{rest.length > 0 && <div class="wkmore">{rest.map((a, i) => <button type="button" key={a.id} class="glass" onClick={() => { w.act(i + 1); game.ui(); }}><Ic n={a.icon} s={18} />{a.label}</button>)}</div>}{main && <button type="button" class="wkgo" key="go" onClick={() => { w.act(0); game.ui(); }}><Ic n={main.icon} s={30} /><span>{main.label}</span>{!coarse() && <kbd>E</kbd>}</button>}</div>}
    {!over && w.say.t > 0 && <p class="arksay glass" key={w.say.text}>{w.say.text}</p>}{!over && w.hint && !game.dialogue.length && w.say.t <= 0 && w.fade < 0.1 && <div class="wktip glass"><p><Ic n="bulb" s={20} />Está escuro: a luz verde na parede é o interruptor.</p></div>}</div>;
}
/** O que se abre por cima da sala: registro, quadro de força, comando e mapa. */
export function ArkOver() {
  const w = game.ark; if (!w) return null; const S = game.sim, A = S.s.ark, shut = () => w.back();
  if (w.read) return <div class="scrim over" onPointerDown={(e) => { if (e.target === e.currentTarget) shut(); }}><section class="arkpaper" role="dialog" aria-label={w.read.title}><h2>{w.read.title}</h2><small>{w.read.author}</small><p>{w.read.text}</p><footer><span>{A.took.filter((k) => ARK_LOGS.some((l) => l.id === k)).length} de {ARK_LOGS.length} registros, guardados no Diário</span><Btn kind="main" icon="check" onClick={shut}>Fechar</Btn></footer></section></div>;
  if (w.board && A.puz?.kind === 'power') return <div class="scrim over vaultv"><section class="modal glass" role="dialog" aria-label="Quadro de força"><header><div><h2>Quadro de força</h2><p>Ligue a fonte a todas as lâmpadas</p></div><Btn icon="x" kind="ghost" label="Sair" onClick={shut} /></header><div class="mbody"><div class="puzzle"><div class="board"><Power p={A.puz} turn={(i) => { const done = turnPlate(S, i); audio.play(done ? 'built' : 'tick'); if (done) { w.board = false; w.refresh(); } game.ui(); }} /></div><div class="rules"><p class="desc">Toque nas placas para girar os fios. Quando a corrente chegar a todas as lâmpadas, a nave inteira acorda: luz, ar e portas.</p><Btn small kind="ghost" onClick={shut}>Voltar depois</Btn></div></div></div></section></div>;
  if (w.helm) return <div class="scrim over"><section class="modal glass wide" role="dialog" aria-label="O destino da nave"><header><div><h2>O destino da {arkName(S)}</h2><p>Só dá para escolher uma vez</p></div><Btn icon="x" kind="ghost" label="Fechar" onClick={shut} /></header><div class="mbody"><div class="arkends">{ARK_ENDS.map((e) => <button type="button" key={e.id} style={{ '--c': e.c } as never} onClick={() => game.chooseArk(e.id)}><i><Ic n={e.icon} s={26} /></i><b>{e.name}</b><p>{e.text}</p><em>{e.gain}</em></button>)}</div></div></section></div>;
  if (w.map) return <Modal title={`Nave-mãe ${arkName(S)}`} sub={`${A.seen.length} de ${ARK_IDS.length} salas visitadas`} onClose={shut}><ArkMap here={w.room} /><Rooms here={w.room} /></Modal>; return null;
}
/** Painel da nave-mãe: onde ela está, quem foi e o que falta ver. */
export function ArkPanel() {
  const S = game.sim, A = S.s.ark, n = A.took.filter((k) => ARK_LOGS.some((l) => l.id === k)).length, no = whyNoCargo(S, 'tender'), end = A.end as ArkEnd | null, r = S.s.orbit.rocket, close = () => { game.panel = null; game.ui(); };
  return <Modal wide title={`Nave-mãe ${arkName(S)}`} sub={A.ph === 'go' ? 'Equipe a caminho' : A.ph === 'in' ? `${listed(A.crew.map((c) => c.name))} a bordo` : end && end !== 'farol' ? ARK_END[end].name : 'Ninguém a bordo'} onClose={close}><div class="arkp"><div><ArkMap here={A.ph === 'in' ? (A.at as ArkRoom) : undefined} /><Rooms here={A.ph === 'in' ? (A.at as ArkRoom) : undefined} /></div><div>
    <p class="desc">{end ? ARK_END[end].after : A.main ? 'Luz, ar e portas funcionando. Falta decidir, na ponte, o que ela vai ser.' : A.trips ? 'Está escura e gelada. As células de energia abrem portas; o quadro na casa de máquinas acende o resto.' : 'É de onde saíram as cápsulas. Ficou vazia, no escuro, e ainda guarda coisas de quem morou lá.'}</p>
    <dl class="arkst"><div><dt>Salas</dt><dd>{A.seen.length}/{ARK_IDS.length}</dd></div><div><dt>Registros</dt><dd>{n}/{ARK_LOGS.length}</dd></div><div><dt>Força</dt><dd>{A.main ? 'ligada' : `${A.cells} cél.`}</dd></div></dl>{end && <p class="why">{ARK_END[end].gain}</p>}
    {A.ph === 'go' && <div class="kv"><span>Viagem</span><Bar v={A.t / ARK.go} c="#e7c9ff" label="Viagem" /><em>{Math.max(1, Math.ceil(ARK.go - A.t))} s</em></div>}{has(A.hold) && <p class="line"><span>Para levar</span><Cost bag={A.hold} s={17} /></p>}
    <div class="row">{A.ph === 'in' && <Btn kind="main" icon="walk" onClick={() => game.enterArk()}>Entrar na nave</Btn>}{A.ph === 'in' && <Btn icon="home" onClick={() => game.arkBack()}>Chamar de volta</Btn>}{A.ph === 'none' && arkThere(S) && <Btn kind="main" icon="rocket" onClick={() => openOrbit('rocket')}>{r?.cargo === 'tender' ? 'Ver o foguete' : 'Preparar a viagem'}</Btn>}{arkThere(S) && <Btn icon="eye" onClick={() => game.visit({ k: 'ark', id: 0 })}>Ver no céu</Btn>}</div>{A.ph === 'none' && arkThere(S) && no && r?.cargo !== 'tender' && <p class="why warn">{no}</p>}</div></div></Modal>;
}
