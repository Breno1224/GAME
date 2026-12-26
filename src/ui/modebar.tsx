import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { islesFrom } from '../sim/systems/sea';
import { isDecor, comfort, comfortName } from '../sim/systems/decor';
import { Btn, cx } from './kit';
import { Cost, Ic } from './icons';
import { num } from './text';
import { touch } from './screen';
import { FINDERS } from '../game/spots';
import { spotHint } from './works';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { BALLOON } from '../data/balloon';
import { NODE_YIELD } from '../sim/systems/jobs';
import { RESOURCES } from '../data/resources';
import { iceLock } from '../sim/systems/ice';
import { ShapeBar } from './roam';

/** Barra do rodapé enquanto se constrói, liga, planta, calça ou fotografa. */
export function ModeBar() {
  const m = game.mode; if (!m) return null; const tap = touch() ? 'Toque' : 'Clique', out = (t = 'Cancelar') => <Btn small icon="x" onClick={() => game.cancelMode()}>{t}</Btn>;
  if (m.k === 'photo') return <PhotoBar />;
  if (m.k === 'shape') return <ShapeBar />;
  if (m.k === 'build') return <BuildBar />;
  if (m.k === 'giant') return <div class="modebar glass"><b>{game.sim.s.giant.name}</b><span class="why">{m.act === 'build' ? `${tap} na obra: ele leva o material e constrói` : m.act === 'clear' ? `${tap} na jazida, árvore ou sucata para recolher` : m.act === 'sow' ? `${tap} onde ele vai semear` : `${tap} no lugar para onde ele deve ir`}</span>{out()}</div>;
  if (m.k === 'fly') return <FlyBar />;
  if (m.k === 'path') return <div class="modebar glass"><b>Caminho</b><Cost bag={{ stone: Math.max(1, m.n) }} stock={game.sim.s.stock} s={18} /><span class={cx('why', m.why && 'no')}>{m.why ?? (m.lift ? `${tap} em uma laje para retirar` : m.from ? `${tap} no próximo ponto: o caminho se completa` : `${tap} onde o caminho começa`)}</span>{m.from && !m.lift && <Btn small icon="target" onClick={() => { m.from = null; m.n = 1; game.ui(); }}>Outro começo</Btn>}<Btn small icon="trash" on={m.lift} onClick={() => { m.lift = !m.lift; m.from = null; game.ui(); }}>Retirar</Btn>{out('Concluir')}</div>;
  if (m.k === 'link') return <div class="modebar glass"><b>{m.kind === 'belt' ? 'Esteira' : 'Tubulação'}</b><span class={cx('why', m.why && 'no')}>{m.why ?? (m.from === null ? `${tap} na origem` : m.len ? `Ligar: ${num(m.len)} m` : `${tap} no destino`)}</span>{m.len > 0 && <Cost bag={m.cost} stock={game.sim.s.stock} s={18} />}{out()}</div>;
  return <div class="modebar glass"><b>Plantar muda</b><span class="why">{tap} no terreno. Usa 2 sementes e 1 água.</span>{out()}</div>;
}
function BuildBar() {
  const m = game.mode; if (m?.k !== 'build') return null; const S = game.sim, d = BUILDINGS[m.type], decor = isDecor(m.type), port = m.type === 'harbor', n = port && m.dir && !m.why ? islesFrom(S, m.dir) : -1;
  const ok = n >= 0 ? (n === 0 ? 'Mar sem ilhas: serve para pescar e limpar a água' : n === 1 ? 'Mar com 1 ilha' : `Mar com ${n} ilhas`) : touch() ? (m.dir ? 'Confirme em Construir ou toque em outro ponto' : 'Toque no terreno para escolher o lugar') : m.dir ? (decor ? 'Clique para posicionar quantos quiser' : 'Clique para posicionar. Shift mantém a peça.') : 'Aponte para o terreno';
  const tip = m.dir && !m.why ? spotHint(m.type, m.dir) : null, fd = FINDERS[m.type];
  return <div class="modebar glass"><b>{d.name}</b><Cost bag={d.cost} stock={S.s.stock} s={18} /><span class={cx('why', m.why && 'no')} style={{ color: tip?.c }}>{m.why ?? tip?.t ?? ok}</span>{decor && <small class="cozyt"><Ic n="smile" s={15} />{comfortName(comfort(S))}</small>}{fd && <Btn small icon={fd.icon} onClick={() => game.findPlace()}>{game.found && !port ? 'Outro lugar' : fd.label}</Btn>}<Btn small icon="rot" onClick={() => game.rotateGhost(Math.PI / 6)} tip="Girar (R)">Girar</Btn><Btn small kind="main" icon="check" disabled={!m.dir || !!m.why} onClick={() => game.placeGhost()}>Construir</Btn><Btn small icon="x" onClick={() => game.cancelMode()}>{decor ? 'Concluir' : 'Cancelar'}</Btn></div>;
}
/** O que espera o balão no ponto escolhido, até onde o mapa permite saber. */
function whatsThere(d: { x: number; y: number; z: number }): string {
  const S = game.sim, P = S.planet, m = (q: typeof d) => angle(q, d) * R; if (!S.explored[P.grid.cellAt(d)]) return 'Lugar desconhecido: ninguém sabe o que há lá';
  const p = P.pois.find((q) => S.s.pois[q.def.id] && S.s.pois[q.def.id] !== 'hidden' && S.s.pois[q.def.id] !== 'done' && m(q.dir) < BALLOON.reach); if (p) return iceLock(S, p.def.id) ? 'Há um local preso no gelo aqui: derreta antes' : `A equipe vai explorar: ${S.s.pois[p.def.id] === 'signal' ? 'sinal desconhecido' : p.def.name}`;
  if (S.isles.some((q, i) => !S.s.isles[i]?.done && m(q.center) < 20)) return 'A equipe vai explorar esta ilha';
  const n = new Map<string, number>(); for (const q of S.s.nodes) if (q.amount > 0 && m(q.dir) < BALLOON.reach) { const r = RESOURCES[NODE_YIELD[q.type][0]].name.toLowerCase(); n.set(r, (n.get(r) ?? 0) + q.amount); }
  const l = [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r]) => r); return l.length ? `Dá para coletar ${l.join(', ')}` : 'Nada para coletar por perto';
}
function FlyBar() {
  const m = game.mode, b = m?.k === 'fly' ? game.sim.s.balloons.find((q) => q.id === m.b) : null; if (m?.k !== 'fly' || !b) return null; const land = m.goal === 'land', tap = touch() ? 'Toque' : 'Clique';
  return <div class="modebar glass"><b>{land ? 'Pousar o balão' : 'Olhar um lugar'}</b><span class={cx('why', m.why && 'no')}>{m.why ?? (m.dir ? land ? whatsThere(m.dir) : `A ${num(angle(b.pos, m.dir) * R)} m daqui, cerca de ${num((angle(b.pos, m.dir) * R) / BALLOON.speed)} s de voo` : `${tap} no planeta para escolher o destino`)}</span><Btn small kind="main" icon="balloon" disabled={!m.dir || !!m.why} onClick={() => game.takeOff()}>Voar para lá</Btn><Btn small icon="x" onClick={() => { const id = m.b; game.cancelMode(); game.selectThing({ k: 'balloon', id }); }}>Cancelar</Btn></div>;
}
function PhotoBar() {
  const [last, set] = useState<string | null>(null); return <div class="modebar glass shotbar"><b>Modo foto</b><span class="why finder">{game.seen.length ? game.seen.slice(0, 3).map((q) => { const had = game.sim.s.guide[q.id]?.n ?? 0; return <i key={q.id} class={cx(q.stars > had && 'new')}>{q.name}<em>{[1, 2, 3].map((k) => <Ic key={k} n="star" s={12} fill={k <= q.stars} />)}</em></i>; }) : last ? 'Guardada no álbum desta partida' : 'Aproxime um bicho ou uma planta e centralize. Para o céu, use “Olhar o céu”'}</span><Btn small icon="eye" on={game.world.rig.low} onClick={() => { game.world.rig.low = !game.world.rig.low; if (game.world.rig.low && game.world.rig.want > 160) game.world.rig.want = 120; game.ui(); }}>Olhar o céu</Btn><Btn small kind="main" icon="camera" onClick={() => set(game.snap())}>Fotografar</Btn>{last && <Btn small icon="save" onClick={() => void game.keepPicture(last, `planet-reborn-dia-${game.sim.day}`)}>Salvar no aparelho</Btn>}<Btn small icon="x" onClick={() => { game.cancelMode(); game.toggle(game.photoFrom); }}>Sair</Btn></div>;
}
