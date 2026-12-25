import { game } from '../game/game';
import { AUTO_KEEP, AUTO_LEVELS } from '../data/auto';
import { RESOURCES, type ResId } from '../data/resources';
import { autoStatus } from '../sim/systems/auto';
import { Bar, Btn, cx } from './kit';
import { Ic, Res } from './icons';
import { num } from './text';
import { Stepper } from './select';
import { blessLeft } from './legends';

/** Chaves sempre à vista: coleta automática, bênção em curso e música do rádio. */
export function Pills() {
  const S = game.sim, a = S.s.auto, b = blessLeft(), lull = S.s.radio.lull - S.s.time, short = a.on ? autoStatus(S).filter((x) => x.have < x.keep && x.from === 'none') : [];
  return <div class="pills"><span class={cx('cf auto', a.on && 'on')}><button type="button" role="switch" aria-checked={a.on} aria-label="Coleta automática" onClick={() => game.toggleAuto()} data-tip={a.on ? 'A equipe busca sozinha o que estiver acabando.\nClique para desligar (tecla 4)' : 'Desligada: só coletam com ordem ou meta de estoque.\nClique para ligar (tecla 4)'}><Ic n="auto" s={17} /><span class="lg">Coleta automática</span><span class="sm">Coleta</span><i class="sw" /></button><button type="button" class="cfg" aria-label="Ajustar a coleta" onClick={() => { game.workTab = 'auto'; game.panel = null; game.toggle('work'); }}><Ic n="sliders" s={15} />{short.length > 0 && <u class="dot" />}</button></span>
    {b && <button type="button" class="cf bless" style={{ '--c': b.d.color } as never} onClick={() => { game.selectThing({ k: 'legend', id: b.d.id }); }} data-tip={`Bênção de ${b.d.name}\n${b.d.gift.text}`}><Ic n="legend" s={16} /><span>{b.d.name}</span><em>{Math.ceil(b.left / 60)} min</em></button>}
    {lull > 0 && <button type="button" class="cf bless" style={{ '--c': '#c5a3ff' } as never} onClick={() => game.toggle('radio')} data-tip="Rádio Concha: todos descansam 15% mais rápido"><Ic n="radio" s={16} /><span>Rádio Concha</span><em>{Math.ceil(lull / 60)} min</em></button>}</div>;
}
/** Aba da coleta no painel de trabalho. */
export function AutoTab() {
  const S = game.sim, a = S.s.auto, l = autoStatus(S), by = new Map(l.map((x) => [x.r, x])), all = Object.keys(AUTO_KEEP) as ResId[], own = Object.keys(a.keep).length;
  const set = (r: ResId, n: number) => { a.keep[r] = n; };
  return <><button type="button" class={cx('bigsw', a.on && 'on')} role="switch" aria-checked={a.on} onClick={() => game.toggleAuto()}><Ic n="auto" s={30} /><span><b>Coleta automática {a.on ? 'ligada' : 'desligada'}</b><small>{a.on ? 'Quem estiver livre sai sozinho para buscar o que estiver abaixo da reserva, sempre nas áreas exploradas.' : 'Ligue para a equipe buscar madeira, pedra, minérios e o resto sem precisar de ordem.'}</small></span><i class="sw" /></button>
    <h4>Tamanho da reserva</h4><div class="lvls">{AUTO_LEVELS.map((x, i) => <button type="button" key={x.name} class={cx(a.lvl === i && 'on')} aria-pressed={a.lvl === i} onClick={() => { a.lvl = i as 0 | 1 | 2; game.ui(); }}><b>{x.name}</b><small>{x.desc}</small></button>)}</div>
    <h4>O que a equipe busca {own > 0 && <Btn small icon="undo" onClick={() => { a.keep = {}; game.ui(); }}>Voltar ao recomendado</Btn>}</h4><div class="autos">{all.map((r) => { const q = by.get(r), k = a.keep[r] ?? q?.keep ?? AUTO_KEEP[r]![a.lvl], have = Math.floor(S.s.stock[r]), lack = a.on && q && q.have < q.keep; return <div key={r} class={cx(a.on && !q && a.keep[r] === undefined && 'wait')}><Res id={r} s={26} /><span><b>{RESOURCES[r].name}</b><small class={lack && q.from === 'none' ? 'lim' : ''}>{a.on && !q && a.keep[r] === undefined ? 'Entra na lista com a tecnologia certa' : k === 0 ? 'Fora da lista' : lack && q.from === 'none' ? 'Nenhuma jazida conhecida por perto: explore' : lack ? `Buscando: ${num(have)} de ${num(q.keep)}` : `${num(have)} em estoque`}</small><Bar v={k ? have / k : 0} h={4} c={RESOURCES[r].color} label={RESOURCES[r].name} /></span><Stepper v={k} step={5} max={S.capOf(r)} set={(n) => set(r, n)} zero="não" /></div>; })}</div>
    <p class="hints">Máquinas ligadas e a pesquisa em espera aumentam a reserva sozinhas. Ordens suas, obras e as metas de estoque continuam valendo antes disso. Robôs coletores também seguem esta lista.</p></>;
}
