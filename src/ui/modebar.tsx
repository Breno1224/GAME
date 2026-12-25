import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { islesFrom } from '../sim/systems/sea';
import { isDecor, comfort, comfortName } from '../sim/systems/decor';
import { Btn, cx } from './kit';
import { Cost, Ic } from './icons';
import { num } from './text';
import { touch } from './screen';

/** Barra do rodapé enquanto se constrói, liga, planta, calça ou fotografa. */
export function ModeBar() {
  const m = game.mode; if (!m) return null; const tap = touch() ? 'Toque' : 'Clique', out = (t = 'Cancelar') => <Btn small icon="x" onClick={() => game.cancelMode()}>{t}</Btn>;
  if (m.k === 'photo') return <PhotoBar />;
  if (m.k === 'build') return <BuildBar />;
  if (m.k === 'path') return <div class="modebar glass"><b>Caminho</b><Cost bag={{ stone: Math.max(1, m.n) }} stock={game.sim.s.stock} s={18} /><span class={cx('why', m.why && 'no')}>{m.why ?? (m.lift ? `${tap} em uma laje para retirar` : m.from ? `${tap} no próximo ponto: o caminho se completa` : `${tap} onde o caminho começa`)}</span>{m.from && !m.lift && <Btn small icon="target" onClick={() => { m.from = null; m.n = 1; game.ui(); }}>Outro começo</Btn>}<Btn small icon="trash" on={m.lift} onClick={() => { m.lift = !m.lift; m.from = null; game.ui(); }}>Retirar</Btn>{out('Concluir')}</div>;
  if (m.k === 'link') return <div class="modebar glass"><b>{m.kind === 'belt' ? 'Esteira' : 'Tubulação'}</b><span class={cx('why', m.why && 'no')}>{m.why ?? (m.from === null ? `${tap} na origem` : m.len ? `Ligar: ${num(m.len)} m` : `${tap} no destino`)}</span>{m.len > 0 && <Cost bag={m.cost} stock={game.sim.s.stock} s={18} />}{out()}</div>;
  return <div class="modebar glass"><b>Plantar muda</b><span class="why">{tap} no terreno. Usa 2 sementes e 1 água.</span>{out()}</div>;
}
function BuildBar() {
  const m = game.mode; if (m?.k !== 'build') return null; const S = game.sim, d = BUILDINGS[m.type], decor = isDecor(m.type), port = m.type === 'harbor', n = port && m.dir && !m.why ? islesFrom(S, m.dir) : -1;
  const ok = n >= 0 ? (n === 0 ? 'Mar sem ilhas: serve para pescar e limpar a água' : n === 1 ? 'Mar com 1 ilha' : `Mar com ${n} ilhas`) : touch() ? (m.dir ? 'Confirme em Construir ou toque em outro ponto' : 'Toque no terreno para escolher o lugar') : m.dir ? (decor ? 'Clique para posicionar quantos quiser' : 'Clique para posicionar. Shift mantém a peça.') : 'Aponte para o terreno';
  return <div class="modebar glass"><b>{d.name}</b><Cost bag={d.cost} stock={S.s.stock} s={18} /><span class={cx('why', m.why && 'no')}>{m.why ?? ok}</span>{decor && <small class="cozyt"><Ic n="smile" s={15} />{comfortName(comfort(S))}</small>}{port && <Btn small icon="boat" onClick={() => game.findShore()}>Achar margem</Btn>}<Btn small icon="rot" onClick={() => game.rotateGhost(Math.PI / 6)} tip="Girar (R)">Girar</Btn><Btn small kind="main" icon="check" disabled={!m.dir || !!m.why} onClick={() => game.placeGhost()}>Construir</Btn><Btn small icon="x" onClick={() => game.cancelMode()}>{decor ? 'Concluir' : 'Cancelar'}</Btn></div>;
}
function PhotoBar() {
  const [last, set] = useState<string | null>(null); return <div class="modebar glass shotbar"><b>Modo foto</b><span class="why">{last ? 'Guardada no álbum desta partida' : 'Mova e aproxime a câmera à vontade'}</span><Btn small kind="main" icon="camera" onClick={() => set(game.snap())}>Fotografar</Btn>{last && <Btn small icon="save" onClick={() => void game.keepPicture(last, `planet-reborn-dia-${game.sim.day}`)}>Salvar no aparelho</Btn>}<Btn small icon="x" onClick={() => { game.cancelMode(); game.toggle('past'); }}>Sair</Btn></div>;
}
