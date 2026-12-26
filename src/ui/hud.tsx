import { booksIn, library } from '../sim/systems/library';
import { hasCentral } from './central';
import { EyePill, WonderPill } from './skywatch';
import { MayorPill } from './mayor';
import { RapidPill } from './waters';
import { PART_IDS } from '../data/giant';
import { pendingInsc } from '../sim/systems/lang';
import { whyNoFetch, whyNoFit } from '../sim/systems/giant';
import { useEffect, useState } from 'preact/hooks';
import { game, type Panel } from '../game/game';
import { RES_IDS, RESOURCES, type ResId } from '../data/resources';
import { INDICATORS, IND, stateName } from '../data/indicators';
import { TECHS } from '../data/techs';
import { envReport, progress, restoration } from '../sim/systems/environment';
import { powerTotals } from '../sim/systems/power';
import { currentMission, goalText, measure } from '../sim/systems/missions';
import { eventInfo } from '../sim/systems/events';
import { nextSeason, season, seasonLeft } from '../sim/systems/seasons';
import { thawPct } from '../sim/systems/ice';
import { availableTechs } from '../sim/systems/research';
import { Bar, Btn, cx } from './kit';
import { Cost, Ic, Portrait, Res } from './icons';
import { WHO, clock, envVal, listed, num, seasonFx, span, taskText } from './text';
import { NEED_NAMES, type Colonist, type NeedKey } from '../sim/state';
import { FOUNDERS, PEOPLE, POP_MAX, RECRUITS, STAGE } from '../data/people';
import { DISEASE } from '../data/diseases';
import { canCall, isAdult, isKid, stage } from '../sim/systems/population';
import { whyNoPilot } from '../sim/systems/pilot';
import { STEPS } from '../game/tutorial';
import { lying, phone, touch, upright } from './screen';
import { RockPill } from './asteroids';
import { forecastText, openOrbit } from './orbit';
import { antenna, isNight, newPart } from '../sim/systems/radio';
import { legendsOf, near } from '../sim/systems/legends';
import { cometIn, cometName, cometNow, observatory } from '../sim/systems/heavens';
import { contactsOf, knows, relay } from '../sim/systems/trade';
import { feastIn } from '../sim/systems/feast';
import { airUse, moonName } from '../sim/systems/moon';
import { MOON } from '../data/moon';
import { DiveCard } from './dive';
import { FeastPill } from './feast';
import { CouncilPill, FamilyPill } from './folk';
import { CallPill } from './rescue';
import { post } from '../sim/systems/rescue';
import { JeepCard } from './roam';
import { EXTINCT } from '../data/fossils';
import { councilReady } from '../sim/systems/council';
import { isBday } from '../sim/systems/family';
import { whyNoEgg } from '../sim/systems/fossils';

const CORE: ResId[] = ['water', 'food', 'wood', 'stone'], NEXT: ResId[] = ['planks', 'plates', 'parts', 'electronics', 'seeds', 'glass', 'bricks', 'pipes', 'battery', 'polymer', 'alloy', 'core'];
export const hue = (p: number) => `hsl(${Math.round(8 + Math.min(1, p) * 150)} ${68 - p * 12}% ${54}%)`;

export function TopBar() {
  const S = game.sim, s = S.s, seen = NEXT.filter((r) => s.stock[r] >= 1 || (s.stats.produced[r] ?? 0) > 0 || (s.stats.gathered[r] ?? 0) > 0), list = [...CORE, ...seen].slice(0, lying() ? Math.max(3, Math.floor((innerWidth - (innerWidth < 720 ? 372 : 436)) / 58)) : innerWidth > 1600 ? 14 : innerWidth > 1340 ? 10 : innerWidth > 1080 ? 7 : 5), pw = powerTotals(S), low = pw.demand > pw.supply + 0.5 && pw.stored < pw.cap * 0.15, dl = S.daylight, se = season(S);
  return <div class="top">
    <button type="button" class="chip glass world" onClick={() => game.toggle('planet')} data-tip="Saúde do planeta (G)"><span class="orb" style={{ '--p': restoration(S), '--dead': S.def.look.dust } as never} /><span><b>{S.def.name}</b><small>{num(restoration(S) * 100)}%<i> restaurado</i></small></span></button>
    <button type="button" class="chip glass strip" onClick={() => game.toggle('inventory')} aria-label="Abrir inventário">{list.map((r) => { const cap = S.capOf(r), n = Math.floor(s.stock[r]); return <span key={r} class={cx('rs', n >= cap && 'full', (r === 'water' || r === 'food') && n < 5 && 'low')} data-tip={`${RESOURCES[r].name}: ${num(n)} de ${num(cap)}${n >= cap ? ' (armazém cheio)' : ''}`}><Res id={r} s={21} />{num(n)}</span>; })}<Ic n="chev" s={14} /></button>
    <div class={cx('chip glass power', low && 'alarm')} data-tip={`Energia\nGerada: ${num(pw.supply, 1)} kW\nConsumida: ${num(pw.demand, 1)} kW\nBaterias: ${num(pw.stored)} de ${num(pw.cap)} kJ`}><Ic n="bolt" s={18} /><span><b>{num(pw.supply)}<em>/{num(pw.demand)} kW</em></b><Bar v={pw.cap ? pw.stored / pw.cap : 0} c={low ? '#ff6a55' : '#ffd166'} h={4} label="Carga das baterias" /></span></div>
    <button type="button" class={cx('chip glass seas', `s-${se.icon}`)} onClick={() => game.toggle('planet')} aria-label={`Estação: ${se.name}`} data-tip={`${se.name}\n${se.desc}\n${seasonFx(S, se).map((x) => x.text).join(', ')}\nDepois: ${nextSeason(S).name}, em ${span(seasonLeft(S))}`}><Ic n={se.icon} s={19} /><span><b>{se.name}</b><small>{span(Math.ceil(seasonLeft(S) / 30) * 30)}</small></span></button>
    <div class="chip glass time"><span class="sky" style={{ '--d': dl } as never}><Ic n={dl > 0.05 ? 'sun' : 'moon'} s={16} /></span><span><b>Dia {S.day}</b><small>{clock(S.hour)}</small></span>
      <div class="speeds"><Btn small icon={game.paused ? 'play' : 'pause'} on={game.paused} tip={game.paused ? 'Continuar (Espaço)' : 'Pausar (Espaço)'} onClick={() => game.togglePause()} />{([1, 2, 3] as const).map((k) => <Btn small key={k} on={!game.paused && game.speed === k} tip={`Velocidade ${k}× (tecla ${k})`} onClick={() => game.setSpeed(k)}>{k}×</Btn>)}</div></div>
    <Btn icon="gear" tip="Menu (Esc)" on={game.panel === 'menu'} onClick={() => game.toggle('menu')} />
  </div>;
}
const NCOL: Record<NeedKey, string> = { food: '#e9b44c', water: '#5cc8f2', energy: '#ffe06b', rest: '#b39bff', temp: '#ff8f6b' };
const ring = (c: Colonist) => (c.down > 0 ? 'var(--red)' : c.sick ? DISEASE[c.sick.id].color : Math.min(...Object.values(c.needs)) < 18 ? 'var(--red)' : c.look.trim);
/** Até quatro pessoas, fichas completas; daí em diante, retratos em grade com quem precisa de atenção na frente. */
export function Crew() {
  const S = game.sim, cs = S.s.colonists, call = RECRUITS.filter((i) => canCall(S, i)), way = S.s.pop.arrivals, ill = cs.filter((c) => c.sick).length, wait = S.s.pop.expecting.length;
  const foot = (call.length > 0 || way.length > 0 || ill > 0 || wait > 0 || cs.length > 4) && <div class="cfoot">{way.map((a) => <button type="button" key={a.id} class="cf build" onClick={() => game.toggle('people')}><Ic n="users" s={14} />{PEOPLE[a.id].name} pousa em {span(Math.max(0, a.eta))}</button>)}{call.length > 0 && <button type="button" class="cf call" onClick={() => game.toggle('people')} data-tip="Mais duas pessoas podem se juntar à colônia"><Ic n="plus" s={14} />Trazer {listed(call.map((i) => PEOPLE[i].name))}</button>}{wait > 0 && <button type="button" class="cf" onClick={() => game.toggle('people')}><Ic n="baby" s={14} />{wait === 1 ? 'Bebê a caminho' : `${wait} bebês a caminho`}</button>}{ill > 0 && <button type="button" class="cf ill" onClick={() => game.toggle('health')}><Ic n="cross" s={14} />{ill} {ill === 1 ? 'doente' : 'doentes'}</button>}</div>;
  if (cs.length <= 4) return <div class={cx('crew', cs.length > 2 && 'full')}>{cs.map((c) => <button type="button" key={c.id} style={{ '--c': c.look.trim } as never} class={cx('card glass', game.colonists.has(c.id) && 'on', c.down > 0 && 'down')} onClick={(e) => game.selectColonist(c.id, e.shiftKey)} onDblClick={() => game.focus(c.pos, 26)} data-tip={`${c.name}: ${c.role}\nClique seleciona, duplo clique aproxima`}>
    <Portrait c={c} s={cs.length > 2 ? 40 : 46} helmet={!S.helmetsOff} /><span class="ci"><b>{c.name}{c.sick ? <em class="hp" style={{ color: DISEASE[c.sick.id].color }}><Ic n="cross" s={12} /></em> : c.health < 60 && <em class="hp">{num(c.health)}%</em>}</b><small>{taskText(S, c)}</small><span class="needs">{(Object.keys(NCOL) as NeedKey[]).map((k) => <i key={k} class={c.needs[k] < 20 ? 'low' : ''} data-tip={`${NEED_NAMES[k]}: ${num(c.needs[k])}%`}><u style={{ width: `${c.needs[k]}%`, background: NCOL[k] }} /></i>)}</span></span>
  </button>)}{foot}</div>;
  const rank = (c: Colonist) => (c.down > 0 ? 0 : c.sick ? 1 : Math.min(...Object.values(c.needs)) < 18 ? 2 : FOUNDERS.includes(c.id as never) || RECRUITS.includes(c.id as never) ? 3 : isAdult(c) ? 4 : 5), all = [...cs].sort((a, b) => rank(a) - rank(b)), max = lying() ? 9 : upright() ? 7 : 17, show = all.length > max + 1 ? all.slice(0, max) : all;
  return <div class="crew many glass"><header><button type="button" onClick={() => game.toggle('people')} data-tip="Abrir população (N)"><b>População</b><em>{cs.length}/{POP_MAX}</em></button><button type="button" class="ca" onClick={() => { game.colonists = new Set(S.adults.map((c) => c.id)); game.clearSel(); game.ui(); }} data-tip="Selecionar todas as pessoas adultas (C)">Todos</button></header>
    <div class="faces">{show.map((c) => <button type="button" key={c.id} style={{ '--c': ring(c) } as never} class={cx(game.colonists.has(c.id) && 'on', c.down > 0 && 'down', !isAdult(c) && 'kid')} onClick={(e) => game.selectColonist(c.id, e.shiftKey)} onDblClick={() => game.focus(c.pos, 24)} data-tip={`${c.name}${isAdult(c) ? '' : `, ${STAGE[stage(c)].name.toLowerCase()}`}${c.sick ? `\n${DISEASE[c.sick.id].name}` : ''}\n${taskText(S, c)}`}><Portrait c={c} s={34} />{c.sick && <Ic n="cross" s={11} />}</button>)}{all.length > show.length && <button type="button" class="more" onClick={() => game.toggle('people')}>+{all.length - show.length}</button>}</div>{foot}</div>;
}
export function Tracker() {
  const S = game.sim, m = currentMission(S), [open, set] = useState(!phone()), side = game.side; useEffect(() => { if (side && lying()) set(false); }, [side]); if (!m || S.s.missionDone) return null; const done = S.s.goals.filter((g) => g >= 1).length;
  return <div class={cx('tracker glass', open && 'open')}><button type="button" class="thead" onClick={() => set(!open)} aria-expanded={open}><small>Missão {S.s.mission + 1} de {S.def.missions.length}</small><b>{m.title}</b><em>{done}/{m.goals.length}</em><Ic n={open ? 'down' : 'chev'} s={14} /></button>
    {open && <ul>{m.goals.map((g, i) => { const [v, n] = measure(S, g.o), k = S.s.goals[i], ok = k >= 1, simple = n <= 1 && g.o.k !== 'core'; return <li key={i} class={ok ? 'ok' : ''} onClick={() => { goGoal(i); if (phone()) set(false); }} data-tip={ok ? undefined : 'Clique para ver onde'}><Ic n={ok ? 'check' : 'target'} s={14} /><span>{g.text ?? goalText(S, g.o)}</span>{!ok && !simple && <em>{g.o.k === 'env' || g.o.k === 'core' ? `${num(k * 100)}%` : g.o.k === 'run' ? `${num(Math.min(v, n))}/${num(n)} s` : `${num(Math.min(v, n))}/${num(n)}`}</em>}{!ok && !simple && <Bar v={k} h={3} />}</li>; })}</ul>}
    {open && m.tip && done < m.goals.length && <p class="tip"><Ic n="help" s={14} />{m.tip}</p>}</div>;
}
/** Leva direto ao que o objetivo pede. */
export function goGoal(i: number) {
  const S = game.sim, g = currentMission(S)?.goals[i]; if (!g || S.s.goals[i] >= 1) return; const o = g.o;
  if (o.k === 'explore') { const p = S.planet.pois.find((x) => x.def.id === o.id)!; game.selectPoi(o.id); game.focus(p.dir, 60); }
  else if (o.k === 'build' || o.k === 'level' || o.k === 'run') { const b = S.s.buildings.find((x) => x.type === o.id); if (b && (o.k !== 'build' || b.state === 'site')) { game.selectBuilding(b.id); game.focus(b.dir, 36); } else { game.focusBuild = o.id; game.panel = null; game.toggle('build'); } }
  else if (o.k === 'tech') { game.focusTech = o.id; game.panel = null; game.toggle('tech'); } else if (o.k === 'env' || o.k === 'species') { game.panel = null; game.toggle('planet'); } else if (o.k === 'gather' || o.k === 'produce') { game.focusRes = o.res; game.panel = null; game.toggle('inventory'); } else if (o.k === 'total') game.toggle('build');
  else if (o.k === 'core') { const b = S.s.buildings.find((x) => x.type === 'planetCore'); if (b) { game.selectBuilding(b.id); game.focus(b.dir, 60); } }
}
export function Indicators() {
  const S = game.sim, rep = envReport(S); return <button type="button" class="inds glass" onClick={() => game.toggle('planet')} aria-label="Abrir saúde do planeta"><header><b>Planeta</b><em>{num(restoration(S) * 100)}%</em></header>{S.ice && <div class="ind" data-tip={'Sem gelo: parte do planeta que já descongelou.\nBraseiros e Torres de degelo abrem círculos; o calor do planeta inteiro faz o resto.'}><span>Degelo</span><Bar v={thawPct(S) / 100} c="#8fd8ff" h={5} label="Degelo" /><em>{num(thawPct(S))}%</em><i class="st" /></div>}{INDICATORS.map((d) => { const p = progress(S, d.key), v = S.s.env[d.key], t = rep[d.key].trend, up = d.key === 'temp' ? t * Math.sign(S.def.env.tIdeal - v) : d.low ? -t : t; return <div key={d.key} class="ind" data-tip={`${d.name}: ${stateName(p)}\n${d.desc}${rep[d.key].by && p < 0.98 ? `\nLimitado por: ${rep[d.key].by}` : ''}`}><span>{d.short}</span><Bar v={d.low ? p : v / d.max} c={hue(p)} h={5} label={d.name} /><em>{envVal(d.key, v)}</em><i class={Math.abs(t) < 0.05 ? 'st' : up > 0 ? 'up' : 'dn'}>{Math.abs(t) < 0.05 ? '' : up > 0 ? '▲' : '▼'}</i></div>; })}</button>;
}
interface Act { p: Panel; icon: string; name: string; key?: string }
/** Botões do dia a dia, sempre à mão. */
const ACT: Act[] = [
  { p: 'build', icon: 'build', name: 'Construção', key: 'B' }, { p: 'research', icon: 'lab', name: 'Pesquisa', key: 'P' }, { p: 'tech', icon: 'tree', name: 'Tecnologias', key: 'T' }, { p: 'missions', icon: 'flag', name: 'Missões', key: 'J' }, { p: 'map', icon: 'map', name: 'Mapa', key: 'M' }, { p: 'inventory', icon: 'box', name: 'Inventário', key: 'I' }, { p: 'people', icon: 'users', name: 'População', key: 'N' }, { p: 'health', icon: 'cross', name: 'Saúde', key: 'V' }, { p: 'work', icon: 'sliders', name: 'Trabalho', key: 'O' },
];
/** O resto mora em três gavetas. `shape` não é painel: abre o modo de obras de terra. */
type Item = Omit<Act, 'p'> & { p: Panel | 'shape' | 'walk' | 'central' };
const DRAWERS: { id: 'vila' | 'mundo' | 'espaco'; icon: string; name: string; list: Item[] }[] = [
  { id: 'vila', icon: 'heart', name: 'Vila', list: [{ p: 'walk', icon: 'walk', name: 'Andar' }, { p: 'central', icon: 'screens', name: 'Central' }, { p: 'mayor', icon: 'cityhall', name: 'Prefeitura' }, { p: 'homes', icon: 'sofa', name: 'Casas' }, { p: 'peace', icon: 'fight', name: 'Pazes' }, { p: 'council', icon: 'council', name: 'Conselho' }, { p: 'tree', icon: 'tree', name: 'Gerações' }, { p: 'rescue', icon: 'rescuePost', name: 'Resgate' }, { p: 'family', icon: 'cake', name: 'Álbum' }, { p: 'wear', icon: 'shirt', name: 'Ateliê' }, { p: 'feast', icon: 'music', name: 'Festas' }, { p: 'radio', icon: 'radio', name: 'Rádio', key: '6' }, { p: 'museum', icon: 'museum', name: 'Museu', key: 'Y' }, { p: 'library', icon: 'book', name: 'Livros' }, { p: 'past', icon: 'past', name: 'Evolução', key: 'K' }, { p: 'log', icon: 'log', name: 'Diário', key: 'L' }] },
  { id: 'mundo', icon: 'globe', name: 'Mundo', list: [{ p: 'jeep', icon: 'jeep', name: 'Jipe', key: ',' }, { p: 'shape', icon: 'shovel', name: 'Terreno' }, { p: 'guide', icon: 'guide', name: 'Guia', key: '.' }, { p: 'fossil', icon: 'egg', name: 'Viveiro' }, { p: 'lang', icon: 'glyph', name: 'Escrita' }, { p: 'giant', icon: 'giant', name: 'Gigante' }, { p: 'legends', icon: 'legend', name: 'Lendas', key: '5' }, { p: 'dive', icon: 'sub', name: 'Submarino' }] },
  { id: 'espaco', icon: 'rocket', name: 'Espaço', list: [{ p: 'orbit', icon: 'rocket', name: 'Órbita', key: 'U' }, { p: 'sky', icon: 'telescope', name: 'Céu', key: '8' }, { p: 'moon', icon: 'moonhab', name: 'Lua', key: '0' }, { p: 'ark', icon: 'ark', name: 'Nave-mãe' }, { p: 'trade', icon: 'dish', name: 'Colônias', key: '9' }] },
];
/** Um botão só aparece quando o assunto passa a existir para a colônia. */
const shown = (p: Item['p']): boolean => {
  const S = game.sim, has = (t: string) => S.s.buildings.some((b) => b.type === t); return p === 'orbit' ? S.tech('rocketry') || S.s.orbit.launches > 0 : p === 'museum' ? S.s.relics.length > 0 || has('museum') : p === 'legends' ? S.s.legends.length > 0 || legendsOf(S).some((d) => near(S, d) > 0.7) : p === 'radio' ? !!antenna(S) : p === 'sky' ? !!observatory(S) : p === 'trade' ? !!relay(S) || contactsOf(S).some((d) => knows(S, d.id)) : p === 'moon' ? S.s.moon.landed || !!S.s.moon.ship || S.tech('lunar') : p === 'dive' ? !!S.s.sub : p === 'feast' ? S.s.feast.n > 0 || !!S.s.feast.on || feastIn(S) !== null
    : p === 'central' ? hasCentral() : p === 'ark' ? S.s.ark.known : p === 'library' ? has('library') || booksIn(S) > 0 || S.s.library.chests.some((q) => q.known) : p === 'mayor' ? S.unlocked('cityhall') && (has('cityhall') || S.s.colonists.length >= 4) : p === 'peace' ? S.s.peace.n > 0 : p === 'council' ? councilReady(S) || S.s.council.n > 0 || !!S.s.council.open : p === 'lang' ? S.s.lang.copied.length > 0 || S.s.lang.stones.some((q) => q.known) : p === 'giant' ? S.s.giant.known : p === 'rescue' ? S.tech('rescue') || has('rescuePost') || S.s.rescue.calls.length > 0 : p === 'wear' ? S.unlocked('atelier') || has('atelier') : p === 'jeep' ? !!S.s.jeep || S.unlocked('garage') : p === 'shape' ? S.tech('earthworks') : p === 'fossil' ? S.unlocked('viveiro') || S.s.fossils.sites.some((q) => q.known) || Object.keys(S.s.fossils.bones).length > 0 : true;
};
/** Ponto de aviso: há algo novo ou esperando uma resposta. */
const dot = (p: Item['p']): boolean => {
  const S = game.sim; switch (p) {
    case 'orbit': return S.s.orbit.rocket?.phase === 'ready'; case 'museum': return S.s.relics.length > game.seenRelics; case 'radio': return isNight(S) && newPart(S); case 'trade': return contactsOf(S).some((d) => S.s.trade.who[d.id]?.ask); case 'sky': return !!cometNow(S)?.aim; case 'dive': return S.s.sub?.ph === 'dock' && S.s.sub.air >= 70 && Object.keys(S.s.deep).length === 0; case 'feast': return feastIn(S) === 0;
    case 'lang': return pendingInsc(S).length > game.seenInsc; case 'giant': return S.s.giant.ph === 'parts' && PART_IDS.some((id) => !whyNoFetch(S, id) || !whyNoFit(S, id));
    case 'rescue': return S.s.rescue.calls.length > 0 || (!!post(S) && !S.s.rescue.team.length);
    case 'ark': return S.s.ark.ph === 'in'; case 'council': return !!S.s.council.open; case 'mayor': return !!S.s.mayor.race && S.s.mayor.race.back === null; case 'peace': return S.s.peace.list.length > 0; case 'homes': return S.s.homes.list.length > 0; case 'library': return S.s.library.torn.length > 0 && !library(S); case 'family': return S.s.colonists.some((c) => isBday(S, c) && c.gift !== S.day); case 'jeep': return game.jeepNews || S.s.jeep?.ph === 'ask'; case 'fossil': return S.s.fossils.pups.some((q) => q.t >= 1) || (!S.s.fossils.egg && EXTINCT.some((d) => !whyNoEgg(S, d.id))); case 'moon': return S.s.moon.city.kits > 0; default: return false;
  }
};
const open = (p: Item['p']) => { if (p === 'walk') { const S = game.sim, t = game.world.rig.target, k = [...game.colonists][0], d = (c: { pos: { x: number; y: number; z: number } }) => c.pos.x * t.x + c.pos.y * t.y + c.pos.z * t.z, c = S.s.colonists.find((x) => x.id === k) ?? [...S.s.colonists].filter((x) => !whyNoPilot(x) && !isKid(x)).sort((a, b) => d(b) - d(a))[0]; if (c) game.startWalk(c.id); else game.note('Ninguém pode andar agora'); } else if (p === 'central') game.openCentral(); else if (p === 'shape') { game.drawer = null; if (game.mode?.k === 'shape') game.cancelMode(); else game.startShape(); } else game.toggle(p); };
export function Actions() {
  const S = game.sim, r = S.s.research, glow = STEPS[S.s.tutorial]?.glow, ill = S.s.colonists.some((c) => c.sick || c.hurt), avail = !r && availableTechs(S).some((t) => S.has(TECHS[t].cost)), dr = DRAWERS.map((d) => ({ ...d, list: d.list.filter((i) => shown(i.p)) })).filter((d) => d.list.length), cur = dr.find((d) => d.id === game.drawer);
  useEffect(() => { if (!game.drawer) return; const f = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.drawer, .grp')) { game.drawer = null; game.ui(); } }; addEventListener('pointerdown', f, true); return () => removeEventListener('pointerdown', f, true); }, [game.drawer]);
  return <>{cur && <div class="drawer glass" role="menu" aria-label={cur.name}>{cur.list.map((i) => <button type="button" role="menuitem" key={i.p} class={cx((game.panel === i.p || (i.p === 'shape' && game.mode?.k === 'shape')) && 'on')} onClick={() => open(i.p)}><Ic n={i.icon} s={24} /><span>{i.name}</span>{dot(i.p) && <u class="dot" />}</button>)}</div>}<nav class="actions glass">{ACT.map((a) => <button type="button" key={a.p} class={cx(game.panel === a.p && 'on', a.p === 'build' && 'pri', glow === a.p && !game.panel && 'glow')} onClick={() => game.toggle(a.p)} data-tip={a.key ? `${a.name} (${a.key})` : a.name}><Ic n={a.icon} s={23} /><span>{a.name}</span>{a.p === 'research' && r && <Bar v={r.done / TECHS[r.id].time} h={3} />}{a.p === 'research' && avail && <u class="dot" />}{a.p === 'health' && ill && <u class="dot red" />}</button>)}<i class="sep" />
    {dr.map((d) => <button type="button" key={d.id} class={cx('grp', (game.drawer === d.id || d.list.some((i) => i.p === game.panel)) && 'on')} aria-expanded={game.drawer === d.id} aria-haspopup="menu" onClick={() => { game.drawer = game.drawer === d.id ? null : d.id; game.chime('tick'); game.ui(); }} data-tip={d.list.map((i) => i.name).join(', ')}><Ic n={d.icon} s={23} /><span>{d.name}</span>{d.list.some((i) => dot(i.p)) && <u class="dot" />}</button>)}</nav></>;
}
export function Events() {
  const S = game.sim, E = S.s.events.active; const f = E.some((e) => e.warn > 0) ? null : forecastText(), soon = f && f.in < 150 && f.name !== 'Tempo firme'; return <div class="events"><RapidPill /><EyePill /><WonderPill /><RockPill open={() => openOrbit('rocks')} /><CallPill /><MoonPill /><JeepCard /><DiveCard /><CouncilPill /><MayorPill /><FamilyPill /><FeastPill /><CometPill />{game.riding && !game.onMoon && <div class="riding glass"><Ic n="eye" s={18} /><b>{game.show ? 'Acompanhando o lançamento' : game.riding ? game.tailName ?? 'Vista da órbita' : ''}</b><Btn small icon={game.tailName ? 'x' : 'home'} onClick={() => game.land()}>{game.tailName ? 'Soltar' : 'Voltar'}</Btn></div>}{soon && <button type="button" class="riding glass soon" onClick={() => game.toggle('orbit')}><Ic n="storm" s={18} /><span><b>{f.name}</b> em cerca de {span(Math.max(10, Math.round(f.in / 10) * 10))}</span></button>}{E.map((e, i) => { const d = eventInfo(e), w = e.warn > 0; return <div key={i} class={cx('event glass', w ? 'warn' : 'now')} data-tip={`${d.desc}\n${d.tip}`}><Ic n={e.id === 'eruption' ? 'volcano' : e.id === 'blizzard' ? 'snow' : 'warn'} s={20} /><span><b>{d.name}</b><small>{w ? `chega em ${span(e.warn)}` : `termina em ${span(e.dur - e.t)}`}</small></span><Bar v={w ? 1 - e.warn / d.warn0 : 1 - e.t / e.dur} h={3} c={w ? '#ffb648' : '#ff6a55'} /><p>{d.tip}</p></div>; })}{S.s.core.on && !S.s.ended && <div class="event glass core"><Ic n="planet" s={20} /><span><b>Sincronizando o planeta</b><small>{num(S.s.core.wave * 100)}%</small></span><Bar v={S.s.core.wave} h={4} c="#6ff0d8" /></div>}</div>;
}
/** Na lua: quem está lá, o ar que resta e o caminho de volta. */
function MoonPill() {
  if (!game.onMoon) return null; const S = game.sim, M = S.s.moon, use = airUse(S);
  return <div class="riding glass lunar"><Ic n="moon" s={18} /><span><b>{moonName(S)}</b>{M.crew.length > 0 && <small class={M.air < MOON.air.warn ? 'lim' : ''}>ar {num(M.air)}%{use > 0 && `, ${span(Math.max(0, (M.air - MOON.air.back) / use))}`}</small>}</span>{game.gazing ? <Btn small icon="moon" onClick={() => game.visitMoon()}>Ver a base</Btn> : <Btn small icon="planet" onClick={() => game.watchPlanet()}>Ver o planeta</Btn>}<Btn small icon="home" onClick={() => { game.clearSel(); game.land(); }}>Voltar</Btn></div>;
}
/** O cometa está no céu: aviso curto, e a janela de lançamento quando houver sonda pronta. */
function CometPill() {
  const S = game.sim, c = cometNow(S); if (!c || game.riding) return null; const ready = S.s.orbit.rocket?.cargo === 'probe' && S.s.orbit.rocket.phase === 'ready', t = cometIn(S); if (!ready && c.aim <= 0 && c.u > 0.5) return null;
  return <button type="button" class="riding glass soon" onClick={() => (ready ? game.toggle('orbit') : game.visitComet())}><Ic n="comet" s={18} /><span><b>{cometName(S)}</b> {ready ? (c.aim > 0 ? `janela aberta por ${span(t.left)}` : `janela em ${span(t.open)}`) : 'está passando'}</span></button>;
}
export function Toasts() { return <div class="toasts" role="status">{game.toasts.map((t) => <button type="button" key={t.id} class={cx('toast glass', t.kind)} onClick={() => { if (t.dir) game.focus(t.dir, 50); game.toasts = game.toasts.filter((x) => x !== t); game.ui(); }}><Ic n={t.icon ? t.icon : t.kind === 'good' ? 'check' : t.kind === 'find' ? 'star' : t.kind === 'info' ? 'help' : 'warn'} s={16} />{t.text}{t.n > 1 && <em>×{t.n}</em>}</button>)}</div>; }
export function Dialogue() {
  const l = game.dialogue[0]; if (!l || (game.sim.s.scene)) return null; return <div class={cx('dlg glass', l.who)} onClick={() => game.nextLine()} role="button" tabIndex={0} aria-label="Avançar diálogo"><Portrait who={l.who} s={66} helmet={!game.sim.helmetsOff} /><div><b>{l.past ? 'Diário de ' : ''}{WHO[l.who]}</b><p>{l.text}</p></div><footer>{game.dialogue.length > 1 && <button type="button" onClick={(e) => { e.stopPropagation(); game.skipDialogue(); }}>Pular</button>}<Ic n="chev" s={18} /></footer></div>;
}
export function BannerV() { const b = game.banner; if (!b) return null; return <div class={cx('banner', b.kind)} key={b.title + b.sub}><small>{b.title}</small><h2>{b.sub}</h2>{b.bag && <div class="rew">Suprimentos recebidos <Cost bag={b.bag} s={20} /></div>}</div>; }
export function Diag() { const p = game.perf, w = game.world, s = game.sim.s; return <pre class="diag glass">{`${num(p.fps)} fps   quadro ${num(w.frameMs, 1)} ms\nsimulação ${num(p.sim, 2)} ms   desenho ${num(p.render, 2)} ms\nchamadas ${p.calls}   triângulos ${num(p.tris / 1000)} mil\nresolução ${num(w.scaleK * 100)}%   câmera ${num(w.rig.dist)} m (máx ${num(w.rig.max)})\nconstruções ${s.buildings.length}   ligações ${s.links.length}   drones ${s.drones.length}\nredes ${game.sim.nets.length}   plantio ${s.plants.length}   tempo ${span(s.time)}`}</pre>; }
export { IND, RES_IDS };
