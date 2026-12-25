import { game } from '../game/game';
import { MOON, MOON_BASE, MOON_SITE, MOON_SITES, moonDir, type MoonMod } from '../data/moon';
import { CARGO } from '../data/orbit';
import type { ResId } from '../data/resources';
import type { MoonMan } from '../sim/state';
import { angle } from '../core/math';
import { airUse, hasMoonMod, moonBeds, moonFolk, moonHome, moonName, moonShot, siteDir, whyNoSite } from '../sim/systems/moon';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Ic, Portrait } from './icons';
import { Head, IO } from './select';
import { MoonInfo } from './sky';
import { num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
const MODS: MoonMod[] = ['moonhab', 'moondrill', 'moongun', 'moongreen'];
const ICON = { ore: 'drill', ice: 'snow', old: 'log', mark: 'spark', view: 'eye' } as const;
const inHold = () => Object.values(game.sim.s.moon.hold).reduce((a, n) => a + (n ?? 0), 0);
export function manText(m: MoonMan): string { const q = m.site ? MOON_SITE[m.site] : null; return !q || m.ph === 'idle' ? 'Na base, à disposição' : m.ph === 'go' ? `Pulando até ${q.name}` : m.ph === 'back' ? `Voltando de ${q.name}` : q.kind === 'ore' ? `Minerando: ${q.name}` : q.kind === 'ice' ? 'Quebrando gelo' : `Explorando: ${q.name}`; }
const Air = () => { const S = game.sim, M = S.s.moon, use = airUse(S); return <><div class="kv"><span><Ic n="air" s={15} />Ar da base</span><Bar v={M.air / 100} c={M.air < MOON.air.warn ? '#ff6a55' : '#8fe3ff'} mark={MOON.air.back / 100} label="Ar" /><em>{num(M.air)}%</em></div>{M.crew.length > 0 && <p class={M.air < MOON.air.warn ? 'why warn' : 'mut'}>{use > 0 ? `Dura mais ${span(Math.max(0, (M.air - MOON.air.back) / use))}. Quando chega na marca branca, todos voltam sozinhos.` : 'A estufa produz o ar da base: ninguém precisa ter pressa.'}</p>}</>; };
const Hold = () => { const S = game.sim, n = inHold(), home = S.s.moon.crew.map((c) => c.id); return <><h4>Depósito da base <em>{num(n)} de {MOON.hold}</em></h4>{n ? <p class="line"><IO bag={S.s.moon.hold} /></p> : <p class="mut">Vazio. {S.s.moon.crew.length ? 'Mande alguém a uma jazida.' : ''}</p>}{n > 0 && <div class="row">{hasMoonMod(S, 'moongun') ? <Btn small icon="magnet" kind="main" onClick={() => { moonShot(S); game.ui(); }}>Lançar para casa</Btn> : <p class="mut">{home.length ? 'A carga desce com quem voltar para casa.' : 'Só sai de lá com alguém ou com a catapulta.'}</p>}</div>}</>; };
function Site({ id, who }: { id: string; who?: string }) {
  const S = game.sim, M = S.s.moon, q = MOON_SITE[id], why = whyNoSite(S, id), left = M.left[id], done = M.done.includes(id), at = M.men.filter((m) => m.site === id && m.ph !== 'back').length, far = angle(moonDir(MOON_BASE.lat, MOON_BASE.lon), siteDir(q)) * MOON.R;
  return <div class={cx('msite', done && 'done')}><Ic n={ICON[q.kind]} s={24} /><button type="button" onClick={() => { game.visitMoon(siteDir(q), 22); game.selectThing({ k: 'moon', id: 'site:' + id }); }}><b>{q.name}</b><small>{done ? 'Visitado' : left !== undefined ? `${num(left)} de ${q.n} de selenita` : q.kind === 'ice' ? `Mais ${MOON.air.ice}% de ar e água para casa` : 'Por explorar'}{!done && `, a ${num(far)} m`}{at > 0 && `, ${at} lá`}</small></button><Btn small kind={why ? undefined : 'main'} disabled={!!why} tip={why} onClick={() => game.sendMoon(id, who)}>Mandar</Btn></div>;
}
/** Painel da lua: quem está lá, o que falta e o que há para fazer. */
export function Moon() {
  const S = game.sim, M = S.s.moon, folk = moonFolk(S), pad = S.s.buildings.some((b) => b.type === 'launchPad' && b.state === 'active');
  return <Modal wide title={moonName(S)} sub={M.crew.length ? `${M.crew.map((c) => c.name).join(' e ')} na base` : M.landed ? 'A base está vazia' : 'Ninguém daqui pisou nela ainda'} onClose={shut} extra={<div class="seg"><Btn small icon="eye" onClick={() => game.visitMoon()}>Visitar</Btn>{M.landed && <Btn small icon="planet" onClick={() => game.watchPlanet()}>Ver o planeta</Btn>}</div>}>
    {!M.landed && !M.ship && <div class="curres"><div><h3>Como chegar lá</h3><p>{!S.tech('lunar') ? 'A tecnologia Viagem à lua libera a nave de pouso.' : !pad ? 'Falta uma Plataforma de lançamento.' : 'Monte a Nave lunar na plataforma, escolha até duas pessoas adultas e lance. Pelo menos duas ficam cuidando da colônia.'}</p></div>{!S.tech('lunar') ? <Btn kind="main" icon="tree" onClick={() => { game.focusTech = 'lunar'; game.toggle('tech'); }}>Ver a tecnologia</Btn> : <Btn kind="main" icon="rocket" onClick={() => game.toggle('orbit')}>Preparar o foguete</Btn>}</div>}
    {M.ship && <div class="curres"><div><h3>{M.ship.crew.length ? `${M.ship.crew.map((c) => c.name).join(' e ')} a caminho` : `${CARGO[M.ship.mod!].name} a caminho`}</h3><Bar v={M.ship.t / MOON.trip} label="Viagem" /></div></div>}
    <div class="moonp"><div>{M.landed && <><h4>Equipe <em>{folk.length} de {moonBeds(S)}</em></h4>{M.crew.length ? <div class="folk">{M.crew.map((c) => { const m = M.men.find((x) => x.id === c.id); return <div class="helper" key={c.id}><Portrait c={c} s={38} helmet /><span class="gw"><b>{c.name}</b><small>{m ? manText(m) : ''}</small></span><Btn small icon="home" onClick={() => { moonHome(S, [c.id]); game.ui(); }}>Trazer</Btn></div>; })}</div> : <p class="mut">Para mandar alguém, prepare outra Nave lunar em Órbita.</p>}{M.crew.length > 1 && <div class="row"><Btn small icon="home" onClick={() => { moonHome(S, M.crew.map((c) => c.id)); game.ui(); }}>Trazer todo mundo</Btn></div>}<Air /><Hold /></>}
      <h4>Construções</h4><div class="mods">{MODS.map((k) => { const on = hasMoonMod(S, k), c = CARGO[k]; return <div key={k} class={cx(on && 'on')} style={{ '--c': c.color } as never}><Ic n={c.icon} s={22} /><b>{c.short}</b><small>{on ? 'Funcionando' : c.effect}</small></div>; })}</div></div>
      <div><h4>Lugares</h4>{MOON_SITES.map((q) => <Site key={q.id} id={q.id} />)}<h4>No céu</h4><MoonInfo /></div></div></Modal>;
}
const Pic = ({ n }: { n: string }) => <span class="npic" style={{ color: '#e9e2d2' }}><Ic n={n} s={34} /></span>;
/** Ficha do que foi tocado na lua, ou da própria lua vista de casa. */
export function MoonP({ id }: { id: string }) {
  const S = game.sim, M = S.s.moon;
  if (id === 'all') return <><Head pic={<Pic n="moon" />} title={moonName(S)} sub={M.crew.length ? `${M.crew.length} ${M.crew.length > 1 ? 'pessoas' : 'pessoa'} lá em cima` : 'O outro mundo do seu céu'} /><MoonInfo /></>;
  if (id === 'home') return <><Head pic={<Pic n="moonhab" />} title="Base lunar" sub={M.crew.length ? M.crew.map((c) => c.name).join(' e ') : 'Ninguém agora'} /><Air /><Hold /><div class="row foot"><Btn small kind="main" icon="moonhab" onClick={() => game.toggle('moon')}>Abrir a base</Btn><Btn small icon="planet" onClick={() => game.watchPlanet()}>Ver o planeta</Btn></div></>;
  if (id.startsWith('site:')) { const q = MOON_SITE[id.slice(5)], left = M.left[q.id], why = whyNoSite(S, q.id); return <><Head pic={<Pic n={ICON[q.kind]} />} title={q.name} sub={left !== undefined ? `${num(left)} de ${q.n} de selenita` : M.done.includes(q.id) ? 'Já visitado' : 'Por explorar'} /><p class="desc">{q.desc}</p>{left !== undefined && <div class="kv"><span>Jazida</span><Bar v={left / q.n!} c="#cfe6ff" label="Jazida" /><em>{num((left / q.n!) * 100)}%</em></div>}<div class="row"><Btn small kind="main" icon="target" disabled={!!why} onClick={() => game.sendMoon(q.id)}>Mandar alguém</Btn>{q.kind === 'view' && <Btn small icon="planet" onClick={() => game.watchPlanet()}>Olhar daqui</Btn>}</div>{why && <p class="why warn">{why}</p>}</>; }
  const m = M.men.find((x) => 'man:' + x.id === id), c = m && M.crew.find((x) => x.id === m.id); if (!m || !c) return null;
  return <><Head pic={<Portrait c={c} s={58} helmet />} title={c.name} sub={manText(m)} />{Object.keys(m.bag).length ? <p class="line"><span>Mochila</span><IO bag={m.bag as Partial<Record<ResId, number>>} cap={MOON.bag} /></p> : <Empty>Mochila vazia</Empty>}<h4>Mandar para</h4>{MOON_SITES.filter((q) => !M.done.includes(q.id)).map((q) => <Site key={q.id} id={q.id} who={m.id} />)}<div class="row foot"><Btn small icon="home" onClick={() => { moonHome(S, [c.id]); game.clearSel(); game.ui(); }}>Trazer para casa</Btn></div></>;
}
