import { PEOPLE, stageOf, type Look, type Stage } from '../data/people';
import { CONTACTS } from '../data/trade';
import { game } from '../game/game';
import type { Colonist } from '../sim/state';

const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const CAP = 'M19 28c-1.500-12.500 5-18.500 13-18.500s14.500 6 13 18.500c-1.300-5-3.300-8-6-10.200-4.700 2.400-9.600 2.500-14 .9-3 2.300-4.700 5.300-6 9.300z';
const SWEEP = 'M18.500 29c-1.500-13 5.500-19 13.500-19s15 6 13.500 19c-1-5.500-4-8.700-9-11.500-4 4.200-10.500 5.300-14 5.300-1.500 1.700-3 3.700-4 6.200z';
/** Cabelo em duas camadas: a de trás e a da frente. */
const HAIR: Record<Look['style'], { back?: (c: string) => preact.JSX.Element; front: (c: string, d: string) => preact.JSX.Element }> = {
  short: { front: (c) => <path d={CAP} fill={c} /> },
  long: { back: (c) => <path d="M16.500 29c0-14.500 6.500-20 15.500-20s15.500 5.500 15.500 20c0 10 2.500 13 3.500 19H13c1-6 3.500-9 3.500-19z" fill={c} />, front: (c) => <path d={SWEEP} fill={c} /> },
  bun: { back: (c) => <circle cx="32" cy="8.500" r="6.200" fill={c} />, front: (c, d) => <><path d={SWEEP} fill={c} /><path d="M27 12.500c3-1.500 7-1.500 10 0" stroke={d} stroke-width="1.200" fill="none" /></> },
  curly: { front: (c) => <g fill={c}>{[[19.500, 24, 4.500], [20, 17.500, 5], [25, 12.500, 5.300], [32, 10.500, 5.600], [39, 12.500, 5.300], [44, 17.500, 5], [44.500, 24, 4.500], [28, 16, 4.500], [36, 16, 4.500]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g> },
  buzz: { front: (c) => <path d="M20 26.500c-1-10.500 5-15 12-15s13 4.500 12 15c-1.300-4.500-3-7-5-8.500-4.500 1-9.500 1-14 0-2 1.500-3.700 4-5 8.500z" fill={c} opacity=".88" /> },
  braid: { back: (c) => <path d="M17 28c0-13 6-19 15-19s15 6 15 19v8H17z" fill={c} />, front: (c, d) => <><path d={SWEEP} fill={c} />{[38, 43, 48, 52.500].map((y, i) => <ellipse key={y} cx={46.500 + (i % 2) * 0.800} cy={y} rx={3.600 - i * 0.350} ry="3.200" fill={i % 2 ? d : c} />)}</> },
  bob: { back: (c) => <path d="M15.500 30c0-15 7-21 16.500-21s16.500 6 16.500 21v10c0 2.500-2 3.500-4 3.500h-25c-2 0-4-1-4-3.500z" fill={c} />, front: (c) => <path d="M18.500 29V19c3-7 8-9.500 13.500-9.500S42.500 12 45.500 19v10c-.8-4.500-2-7-3.500-8.500H22c-1.500 1.500-2.700 4-3.500 8.500z" fill={c} /> },
  tuft: { front: (c, d) => <><path d="M20 26.500c-1-10.500 5-15 12-15s13 4.500 12 15c-1.300-4.500-3-7-5-8.500h-14c-2 1.500-3.700 4-5 8.500z" fill={d} /><path d="M24 17c0-6 1-8 3-11 1.500 2 2 3 2.500 4.500C31 7 32 5 34 3.500c.8 2.500 1 4 .8 6C37 7.500 39 7 41 7c-.5 5-2 8-3 10z" fill={c} /></> },
};

/** Retrato desenhado a partir da mesma ficha de aparência e da mesma idade do modelo 3D. */
export function Face({ look, stage, s = 56, helmet, sick }: { look: Look; stage: Stage; s?: number; helmet?: boolean; sick?: boolean }) {
  const { skin, trim, eyes } = look, dk = mix(skin, '#2a1208', 0.24), hair = look.hair, hd = mix(hair, '#ffffff', 0.12), kid = stage === 'child' || stage === 'baby', baby = stage === 'baby', H = HAIR[look.style], ey = kid ? 31.500 : 30, er = baby ? 2.900 : kid ? 2.600 : 2.100, ex = kid ? 5.600 : 5.200;
  const head = <><path d={kid ? 'M19 28c0-10.500 5-15 13-15s13 4.500 13 15c0 10-6 17-13 17s-13-7-13-17z' : 'M20 27c0-10.500 5-14.500 12-14.500S44 16.500 44 27c0 10-5 19-12 19s-12-9-12-19z'} fill={skin} /><path d="M32 12.700c7.500 0 12 4.300 12 14.300 0 10-5 19-12 19 5.500-6 7.500-22 0-33.300z" fill={dk} opacity=".28" /></>;
  const face = <>{[-1, 1].map((k) => <g key={k}><ellipse cx={32 + ex * k} cy={ey} rx={er} ry={er * 1.080} fill="#f4f1ea" /><circle cx={32 + ex * k} cy={ey + 0.200} r={er * 0.780} fill={eyes} /><circle cx={32 + ex * k} cy={ey + 0.200} r={er * 0.450} fill="#0f0b09" /><circle cx={32 + ex * k + 0.600} cy={ey - 0.700} r={er * 0.240} fill="#fff" /></g>)}
    <path d={`M${32 - ex - 2.600} ${ey - 4.300}c1.500-1 3.500-1 5-.2M${32 + ex - 2.400} ${ey - 4.500}c1.500-.8 3.500-.8 5 .2`} stroke={hair} stroke-width={kid ? 1.100 : 1.500} fill="none" stroke-linecap="round" /><path d={kid ? 'M31.300 36.200c.5.500 1 .5 1.500 0' : 'M32.300 31v4.200l-1.600.9'} stroke={dk} stroke-width="1.300" fill="none" stroke-linecap="round" /><path d={sick ? 'M28.500 41.300c2-1.300 5-1.300 7 0' : kid ? 'M28.500 39.500c2 2 5 2 7 0' : 'M28 39.800c2.500 1.800 5.500 1.800 8 0'} stroke={mix(skin, '#5a1810', 0.6)} stroke-width="1.500" fill="none" stroke-linecap="round" />
    {(kid || sick) && [-1, 1].map((k) => <circle key={k} cx={32 + 9 * k} cy="36.500" r="2.400" fill={sick ? '#e8503c' : '#ff7a6a'} opacity={sick ? 0.500 : 0.300} />)}</>;
  return <svg width={s} height={s} viewBox="0 0 64 64" class="portrait"><rect width="64" height="64" fill={mix(trim, '#0c1a1f', 0.78)} />
    {baby ? <g transform="translate(0 5)"><path d="M12 64c1-12 9-17 20-17s19 5 20 17z" fill={mix(trim, '#fff4dc', 0.62)} /><circle cx="19" cy="11.500" r="5.500" fill={mix(trim, '#fff4dc', 0.5)} /><circle cx="45" cy="11.500" r="5.500" fill={mix(trim, '#fff4dc', 0.5)} /><ellipse cx="32" cy="29" rx="18.500" ry="20" fill={mix(trim, '#fff4dc', 0.62)} />{head}<path d="M26 14c3-3 9-3 12 0-1 2-2 3-4 3.500.2-1.300 0-2-.500-2.700-1 2-3.500 3-7.500-.8z" fill={hair} />{face}</g>
      : <g transform={kid ? 'translate(0 3)' : stage === 'teen' ? 'translate(1.300 2.500) scale(.96)' : ''}>{H.back?.(hair)}
        {stage === 'adult' ? <><path d="M10 64c1-11 9-15 22-15s21 4 22 15z" fill="#e4e8e6" /><path d="M20 51c3 5 21 5 24 0l2 5c-6 6-22 6-28 0z" fill={trim} /></> : stage === 'teen' ? <><path d="M11 66c1-13 9-17 21-17s20 4 21 17z" fill={trim} /><path d="M27 50l5 6 5-6 1 16H26z" fill="#f2ede2" /></> : <><path d="M15 64c1-11 8-14 17-14s16 3 17 14z" fill="#f6f0e2" /><path d="M22 51l3.500-1v14H22zM38.500 50l3.500 1v13h-3.500zM24 58h16v6H24z" fill={trim} /></>}
        <path d="M27.500 41h9v9.500c-2 3.500-7 3.500-9 0z" fill={dk} />{head}{H.front(hair, hd)}{face}</g>}
    {helmet && stage === 'adult' && <><circle cx="32" cy="29" r="23.500" fill="#bfeaf2" opacity=".08" /><circle cx="32" cy="29" r="23.500" fill="none" stroke="#eef4f2" stroke-width="2.600" opacity=".8" /><path d="M16 21c3-7 8-10 14-10.500" stroke="#fff" stroke-width="2.200" opacity=".5" fill="none" stroke-linecap="round" /></>}</svg>;
}
/** Retrato pelo nome de quem fala ou pela pessoa da colônia. */
export function Portrait({ who, c, s = 56, helmet }: { who?: string; c?: Colonist; s?: number; helmet?: boolean }) {
  if (who === 'iris') return <svg width={s} height={s} viewBox="0 0 64 64" class="portrait"><rect width="64" height="64" fill="#0d2a30" /><circle cx="32" cy="32" r="21" fill="none" stroke="#4fe3cf" stroke-width="1.500" stroke-dasharray="22 7" class="spin" /><circle cx="32" cy="32" r="14" fill="none" stroke="#4fe3cf" stroke-width="2.500" opacity=".6" /><circle cx="32" cy="32" r="6.500" fill="#c9fff4" /></svg>;
  if (who === 'log') return <svg width={s} height={s} viewBox="0 0 64 64" class="portrait"><rect width="64" height="64" fill="#2c241c" /><path d="M10 34h5l3-12 5 24 5-32 5 36 5-26 4 14 3-4h9" fill="none" stroke="#ffb648" stroke-width="2.200" stroke-linejoin="round" /></svg>;
  const p = c ?? game.sim?.s.colonists.find((x) => x.id === who), look = p?.look ?? PEOPLE[who ?? '']?.look ?? Object.values(CONTACTS).find((k) => k.key === who)?.look ?? PEOPLE.alex.look, far = !p && !PEOPLE[who ?? ''];
  return <Face look={look} stage={p ? stageOf(p.grow) : 'adult'} s={s} helmet={helmet && !far} sick={!!p?.sick} />;
}
