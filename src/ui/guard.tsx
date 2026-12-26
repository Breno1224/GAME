import { game } from '../game/game';
import { SHIELD } from '../data/shield';
import type { V3 } from '../core/math';
import type { Building } from '../sim/state';
import { fieldArea, fieldOf, towerOn } from '../sim/systems/shield';
import { Bar } from './kit';
import { num } from './text';

const round = (n: number) => num(Math.round(n / 50) * 50);
/** Torre de proteção: o campo que ela forma com as vizinhas. */
export function ShieldP({ b }: { b: Building }) {
  const S = game.sim, f = fieldOf(S, b); if (!f) return null; const n = f.towers.length, k = 1 - f.leak, miss = SHIELD.flare - n;
  return <><h4>{n > 1 ? 'Cúpula unida' : 'Cúpula'} <em style={{ color: 'var(--teal)' }}>{n > 1 ? `${n} torres` : 'uma torre'}</em></h4><Bar v={k} c="#59c8ff" h={8} label="Força da cúpula" />
    <p class="line"><span>Segura do estrago das tempestades</span><b>{num(k * 100)}%</b></p><p class="line"><span>Área coberta</span><b>{round(fieldArea(S, f))} m²</b></p><p class="line"><span>Radiação solar</span><b>{miss <= 0 ? 'barrada' : miss === 1 ? 'falta 1 torre' : `faltam ${miss} torres`}</b></p>
    {towerOn(b) ? <p class="hints">{n > 1 ? 'Torres próximas somam força em uma só cúpula. Cada torre nova aumenta a cúpula inteira.' : 'Construa outra torre por perto: as duas viram uma cúpula só, maior e mais forte.'}</p> : <p class="why warn">Sem energia, esta torre fica fora da cúpula.</p>}</>;
}
/** Ao posicionar uma torre: com quantas ela vai se unir e quanto a cúpula passa a cobrir. */
export function shieldHint(d: V3): { t: string; c?: string } {
  const S = game.sim, f = fieldOf(S, { id: -1, type: 'shieldTower', dir: d, level: 1 } as Building); if (!f) return { t: '' }; const n = f.towers.length - 1;
  return { t: `${n ? `Une-se a ${n === 1 ? 'outra torre' : `${n} torres`}: ` : 'Cúpula nova: '}${round(fieldArea(S, f))} m² protegidos`, c: '#7fd6ff' };
}
