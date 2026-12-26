import { FarTab } from './skywatch';
import { useState } from 'preact/hooks';
import { ARK, ARK_END } from '../data/ark';
import { arkName, arkThere } from '../sim/systems/ark';
import { game } from '../game/game';
import type { OrbRef } from '../render/orbitView';
import { CARGO, CARGO_IDS, JUNK, JUNK_NAMES, ORBIT, type CargoId } from '../data/orbit';
import { ROCK } from '../data/asteroids';
import { RESOURCES, type ResId } from '../data/resources';
import type { Orb, SatS } from '../sim/state';
import { R } from '../sim/planet/planet';
import { aboard, badSky, berths, cargoHere, costOf, eatsUp, fitToFly, forecast, hasMod, launch, launchRisk, markJunk, orbPos, orderRocket, padOf, recall, sats, scrapRocket, sky, whyNoCargo, whyNoLaunch } from '../sim/systems/orbit';
import { EVENTS } from '../sim/systems/events';
import { siteMissing } from '../sim/systems/jobs';
import { saveSettings, settings } from '../game/saves';
import { AsterP, AsterTab } from './asteroids';
import { Bar, Btn, Empty, Modal, cx, useStable } from './kit';
import { moonSeats } from '../sim/systems/mooncity';
import { CometInfo } from './sky';
import { Cost, Ic, Portrait } from './icons';
import { hue } from './hud';
import { Head, IO } from './select';
import { listed, num, span } from './text';

const E = <K extends string>(b: Partial<Record<K, number>>) => Object.entries(b) as [K, number][];
const shut = () => { game.panel = null; game.ui(); };
const riskTone = (r: number) => (r > 0.18 ? 'bad' : r > 0.07 ? 'lim' : 'good');
export const satName = (x: SatS) => { const c = CARGO[x.k]; return c.max > 1 ? `${c.short} ${x.n}` : c.short; };
/** O que um satélite está fazendo agora. */
export function satText(x: SatS): string {
  const O = game.sim.s.orbit;
  if (x.k === 'tug') { if (x.fix !== undefined) return 'Consertando um satélite'; if (x.job !== undefined) return `Recolhendo: ${JUNK_NAMES[O.junk.find((j) => j.id === x.job)?.kind ?? 0].toLowerCase()}`; return O.junk.length ? 'Procurando a próxima peça' : 'Órbita limpa, à disposição'; }
  if (x.k === 'mapper') return O.map >= 1 ? 'Mapa completo' : `Mapeando: ${num(O.map * 100)}% do planeta`;
  if (x.k === 'sunsat') return `Enviando ${ORBIT.sun} kW para a plataforma`; if (x.k === 'weather') return 'Vigiando o tempo e os vulcões';
  return { shade: 'Fazendo sombra', crown: 'Desvirando espelhos', truce: 'Repetindo a ordem de parar', sentinel: 'De olho em meteoritos' }[x.k as string] ?? 'Em órbita';
}
export const forecastText = () => { const f = forecast(game.sim); return !f ? null : f.id ? { name: EVENTS[f.id].name, in: f.in, tip: EVENTS[f.id].tip } : { name: 'Tempo firme', in: f.in, tip: 'Nenhum desastre se formando.' }; };

// ------------------------------------------------------------ painel
type Tab = 'rocket' | 'sky' | 'station' | 'rocks' | 'far'; let lastTab: Tab = 'rocket';
/** Abre o painel direto em uma aba. */
export const openOrbit = (t: Tab) => { lastTab = t; if (game.panel === 'orbit') game.ui(); else game.toggle('orbit'); };
export function Orbit() {
  const S = game.sim, O = S.s.orbit, [tab, set] = useState<Tab>(lastTab), n = O.sats.length; lastTab = tab;
  const T = useStable(({ k, icon, children }: { k: Tab; icon: string; children: preact.ComponentChildren }) => <Btn small icon={icon} on={tab === k} onClick={() => set(k)}>{children}</Btn>);
  return <Modal wide title="Órbita" sub={O.launches ? `${O.launches} ${O.launches > 1 ? 'lançamentos' : 'lançamento'}, ${n} ${n === 1 ? 'satélite' : 'satélites'}${O.station ? `, ${O.station.crew.length} a bordo` : ''}` : 'O céu ainda é dos antigos'} onClose={shut} extra={<div class="seg wide3 five"><T k="rocket" icon="rocket">Foguete</T><T k="sky" icon="planet">Céu</T><T k="station" icon="station">Estação</T><T k="rocks" icon="asteroid">Asteroides</T><T k="far" icon="probe">Sondas</T></div>}>
    {tab === 'rocket' ? <RocketTab /> : tab === 'sky' ? <SkyTab /> : tab === 'rocks' ? <AsterTab rocket={() => set('rocket')} /> : tab === 'far' ? <FarTab rocket={() => set('rocket')} /> : <StationTab />}</Modal>;
}
const PHASE = { build: 'Montagem', fuel: 'Abastecimento', ready: 'Pronto', board: 'Embarque', count: 'Contagem', fly: 'Voo' };
/** Foguete em corte: enche conforme a montagem e, depois, o tanque. */
function Rocket({ c, build, fuel, s = 128 }: { c: string; build: number; fuel: number; s?: number }) {
  const h = 112 * build; return <svg class="rktpic" width={s * 0.6} height={s} viewBox="0 0 72 120" aria-hidden="true"><defs><clipPath id="rkc"><rect x="0" y={118 - h} width="72" height={h + 2} /></clipPath><clipPath id="rkb"><path d="M24 34h24v62H24z" /></clipPath></defs>
    <path d="M36 4q14 14 13 32v60H23V36Q22 18 36 4zM23 74L10 98v10l13-9zM49 74l13 24v10l-13-9zM28 96h16l4 12H24z" fill="rgba(255,255,255,.05)" stroke="rgba(160,215,212,.45)" stroke-width="1.300" stroke-dasharray="3 3" />
    <g clip-path="url(#rkc)"><path d="M28 96h16l4 12H24z" fill="#59666d" /><path d="M23 74L10 98v10l13-9zM49 74l13 24v10l-13-9z" fill={c} /><path d="M23 36h26v60H23z" fill="#e8ece9" /><path d="M41 36h8v60h-8z" fill="#c3cccb" /><path d="M36 4q14 14 13 32H23Q22 18 36 4z" fill={c} /><path d="M23 36h26v5H23zM23 90h26v3H23z" fill="#22323a" /><circle cx="36" cy="26" r="4.500" fill="#12242c" stroke="#fff" stroke-width="1.500" /></g>
    <g clip-path="url(#rkb)">{build >= 1 && <><rect x="29" y="47" width="14" height="39" rx="4" fill="#22323a" /><rect x="31" y={49 + 35 * (1 - fuel)} width="10" height={35 * fuel} rx="2" fill="#59c8ff" /></>}</g></svg>;
}
function RocketTab() {
  const S = game.sim, O = S.s.orbit, pad = padOf(S), site = S.s.buildings.find((b) => b.type === 'launchPad'), r = O.rocket, risk = launchRisk(S), sky0 = badSky(S), list = CARGO_IDS.map((i) => CARGO[i]).filter((c) => cargoHere(S, c));
  const need = !S.tech('rocketry') ? <div class="curres"><div><h3>Falta aprender a subir</h3><p>A tecnologia Foguetes libera a Plataforma de lançamento e os primeiros satélites.</p></div><Btn kind="main" icon="tree" onClick={() => { game.focusTech = 'rocketry'; game.toggle('tech'); }}>Ver a tecnologia</Btn></div>
    : !site ? <div class="curres"><div><h3>Nenhuma plataforma ainda</h3><p>Construa a Plataforma de lançamento e ligue-a na rede de energia. A água vira combustível ali mesmo.</p></div><Btn kind="main" icon="build" onClick={() => { game.panel = null; game.startBuild('launchPad'); }}>Construir plataforma</Btn></div>
    : !pad ? <div class="curres"><div><h3>Plataforma em obra</h3><p>Assim que ficar pronta, escolha abaixo o que vai subir primeiro.</p></div><Btn icon="eye" onClick={() => { game.panel = null; game.selectBuilding(site.id); game.focus(site.dir, 40); }}>Ver a obra</Btn></div> : null;
  const Card = useStable(({ id }: { id: CargoId }) => { const c = CARGO[id], no = whyNoCargo(S, id), cost = costOf(S, id), there = no === 'Já está em órbita' || no === 'Já está na estação' || no === 'Já está na lua', have = c.kind === 'sat' ? sats(S, id) : id === 'rig' ? S.s.asters.rigs : 0; return <article class={cx('cargo', there && 'got')} style={{ '--c': c.color } as never}><header><i><Ic n={c.icon} s={21} /></i><span><b>{c.name}</b>{have > 0 && <small>{have} de {c.max} em órbita</small>}{!have && c.kind === 'module' && <small>{there ? 'Na estação' : 'Módulo'}</small>}</span></header><p>{c.effect}</p><footer>{there ? <span class="st ok"><Ic n="check" s={14} />{no}</span> : <><Cost bag={cost} stock={S.s.stock} s={15} />{no ? <small class="lim">{no}</small> : <Btn small kind={S.has(cost) ? 'main' : undefined} icon="wrench" onClick={() => { if (orderRocket(S, id)) game.chime('place'); game.ui(); }}>Montar</Btn>}</>}</footer></article>; });
  const G = useStable(({ t, k }: { t: string; k: string }) => { const l = list.filter((c) => c.kind === k); return <><h4>{t}</h4><div class="cargos">{l.map((c) => <Card key={c.id} id={c.id} />)}</div></>; });
  return <>{need ?? (r && pad ? <RocketNow /> : <p class="padline"><span><Ic n="check" s={15} />Plataforma livre. Escolha a carga do próximo foguete.</span><Weather sky0={sky0} risk={risk} /></p>)}
    {pad && <div class="toggles"><label class="ck"><input type="checkbox" checked={O.auto} onChange={(e) => { O.auto = e.currentTarget.checked; game.ui(); }} />Lançar sozinho quando estiver pronto</label><label class="ck"><input type="checkbox" checked={settings.launchCam} onChange={(e) => { settings.launchCam = e.currentTarget.checked; saveSettings(); game.ui(); }} />Câmera acompanha os lançamentos</label></div>}
    <G t="Satélites" k="sat" />{S.tech('asteroids') && <G t="Asteroides" k="rock" />}<G t="Estação espacial" k="module" />{O.station && <G t="Viagens" k="trip" />}{(S.tech('astronomy') || S.s.comet.told >= 0) && <G t="Cometa" k="probe" />}{S.tech('lunar') && <G t="Lua" k="moon" />}{S.s.ark.known && <G t="Nave-mãe" k="ark" />}</>;
}
const Weather = ({ sky0, risk }: { sky0: string | null; risk: number }) => <span class="wx"><em class={sky0 ? 'lim' : 'good'}><Ic n={sky0 ? 'storm' : 'sun'} s={15} />{sky0 ? 'Céu fechado' : 'Céu aberto'}</em><em class={riskTone(risk)} data-tip="Chance de a carga bater em lixo espacial na subida"><Ic n="magnet" s={15} />Risco {num(risk * 100)}%</em></span>;
/** O foguete da vez: fases, o que falta e o botão que importa. */
export function RocketNow({ small }: { small?: boolean }) {
  const S = game.sim, O = S.s.orbit, r = O.rocket!, pad = padOf(S)!, c = CARGO[r.cargo], up = pad.up?.cargo ? pad.up : undefined, [who, setWho] = useState<string[]>([]), moon = r.cargo === 'lander', ship = r.cargo === 'tender', ferry = r.cargo === 'ferry' || moon || ship, seats = ship ? ARK.seats : moon ? moonSeats(S) : ORBIT.crew.seats;
  const flies = S.adults.filter(fitToFly), ids = who.filter((i) => flies.some((p) => p.id === i)), no = whyNoLaunch(S, ids), miss = up ? E<ResId>(siteMissing(S, pad)).filter(([k, n]) => S.s.stock[k] < n) : [], total = up ? E<ResId>(up.cost).reduce((a, [, n]) => a + n, 0) : 1, got = up ? E<ResId>(up.got).reduce((a, [, n]) => a + n, 0) : 1, build = r.phase !== 'build' ? 1 : (got / total) * 0.5 + (up?.progress ?? 0) * 0.5, order = ['build', 'fuel', 'ready', 'fly'], at = r.phase === 'board' || r.phase === 'count' ? 2 : order.indexOf(r.phase), busy = r.phase === 'board' || r.phase === 'count' || r.phase === 'fly', risk = launchRisk(S);
  return <div class={cx('rkt', small && 'small')} style={{ '--c': c.color } as never}>{!small && <Rocket c={c.color} build={build} fuel={r.phase === 'fuel' ? r.fuel : at >= 2 ? 1 : 0} />}<div><h3>{c.name}</h3><ol class="phases">{order.map((p, i) => <li key={p} class={cx(i < at && 'ok', i === at && 'now')}>{PHASE[i === at ? r.phase : (p as 'build')]}</li>)}</ol>
    {r.phase === 'build' && <><div class="kv"><span>Peças entregues</span><Bar v={got / total} c="#ffb648" label="Peças" /><em>{num(got)}/{num(total)}</em><span>Montagem</span><Bar v={up?.progress ?? 0} c={c.color} label="Montagem" /><em>{num((up?.progress ?? 0) * 100)}%</em></div>{miss.length > 0 && <p class="why warn">Faltam no estoque: {miss.map(([k, n]) => `${num(Math.ceil(n - S.s.stock[k]))} ${RESOURCES[k].name.toLowerCase()}`).join(', ')}</p>}</>}
    {r.phase === 'fuel' && <><div class="kv"><span>Combustível</span><Bar v={r.fuel} c="#59c8ff" label="Combustível" /><em>{num(r.fuel * 100)}%</em></div>{pad.run < 0.1 ? <p class="why bad">A plataforma está sem energia: o tanque não enche.</p> : <p class="why">A água vira combustível com a energia da rede.</p>}</>}
    {r.phase === 'ready' && ferry && <><p class="desc">{ship ? 'Quem vai à nave-mãe?' : moon ? 'Quem vai à lua?' : 'Quem vai?'} Até {seats} pessoas.</p><div class="minis crewpick">{flies.map((p) => { const on = ids.includes(p.id); return <button type="button" key={p.id} class={cx('mini', on && 'on')} aria-pressed={on} onClick={() => setWho(on ? ids.filter((x) => x !== p.id) : [...ids, p.id].slice(-seats))}><Portrait c={p} s={34} helmet /><span><b>{p.name}</b><small>{p.flights ? `${p.flights} ${p.flights > 1 ? 'voos' : 'voo'}` : p.role}</small></span></button>; })}</div></>}
    {r.cargo === 'probe' && r.phase !== 'fly' && !small && <CometInfo act={false} />}
    {r.phase === 'board' && <p class="why">{(r.aboard?.length ?? 0) > 0 ? `${listed(r.aboard!.map((p) => p.name))} a bordo. ` : ''}Esperando a tripulação chegar à plataforma.</p>}
    {r.phase === 'count' && <p class="count">{Math.max(1, Math.ceil(r.t))}</p>}{r.phase === 'fly' && <div class="kv"><span>Subida</span><Bar v={r.t / ORBIT.flight} c={c.color} label="Subida" /><em>{num((r.t / ORBIT.flight) * 100)}%</em></div>}
    {r.phase === 'ready' && no && !(ferry && !ids.length) && !no.startsWith('Esperando o cometa') && <p class="why warn">{no}</p>}{!busy && !small && <Weather sky0={badSky(S)} risk={c.kind === 'sat' ? risk : 0} />}
    <div class="row">{r.phase === 'ready' && <Btn kind="main" icon="rocket" disabled={!!no} tip={no} onClick={() => { game.panel = null; if (launch(S, ids) && !ferry && !settings.launchCam) game.focus(pad.dir, 46); game.ui(); }}>{ferry ? 'Embarcar e lançar' : 'Lançar'}</Btn>}{r.phase === 'build' && <Btn small icon="users" onClick={() => { game.orderBuilding(pad, game.workers(pad.dir)); game.ui(); }}>Chamar equipe</Btn>}{r.phase === 'build' && miss.length > 0 && <Btn small icon="target" onClick={() => { for (const [k, n] of miss) S.s.targets[k] = Math.max(S.s.targets[k] ?? 0, Math.ceil(n)); game.note('Metas de estoque ajustadas para este foguete'); }}>Pedir o que falta</Btn>}{!busy && <Btn small kind="danger" icon="trash" onClick={() => { game.confirm = { text: `Desmontar o foguete? ${r.phase === 'build' ? 'O que já foi entregue volta ao estoque.' : 'Voltam 80% dos materiais.'}`, yes: 'Desmontar', act: () => scrapRocket(S) }; game.ui(); }}>Desmontar</Btn>}{(r.phase === 'fly' || r.phase === 'count') && !small && <Btn small icon="eye" onClick={() => { game.panel = null; if (r.phase === 'fly') game.chase(); else game.focus(pad.dir, 40); game.ui(); }}>Assistir</Btn>}</div></div></div>;
}

// ------------------------------------------------------------ céu
/** O planeta visto de longe, com tudo que passa por cima dele agora. */
function SkyMap() {
  const S = game.sim, O = S.s.orbit, W = 150, K = 58, cam = S.planet.base, l = Math.hypot(cam.x, cam.z) || 1, ex = { x: cam.z / l, z: -cam.x / l }, tilt = 0.35, L = S.def.look;
  const at = (o: Orb) => { const p = orbPos(o, S.s.time), a = p.x * ex.x + p.z * ex.z, f = (p.x * cam.x + p.z * cam.z) / l, y = p.y * Math.cos(tilt) - f * Math.sin(tilt), d = f * Math.cos(tilt) + p.y * Math.sin(tilt), k = K * (1 + (o.alt / R) * 1.5); return { x: W + a * k, y: W - y * k, back: d < 0 && Math.hypot(a, y) * k < K, dim: d < 0 }; };
  const Dot = useStable(({ o, r, c, on, n, sq }: { o: Orb; r: number; c: string; on: () => void; n: string; sq?: boolean }) => { const p = at(o); return p.back ? null : <g class="sdot" role="button" aria-label={n} data-tip={n} onClick={on} opacity={p.dim ? 0.5 : 1}><circle cx={p.x} cy={p.y} r="15" fill="transparent" />{sq ? <rect x={p.x - r} y={p.y - r * 0.6} width={r * 2} height={r * 1.2} rx="1.500" fill={c} /> : <circle cx={p.x} cy={p.y} r={r} fill={c} />}{sq && <path d={`M${p.x - r * 2.3} ${p.y}h${r * 4.6}`} stroke={c} stroke-width="2" />}</g>; });
  return <svg class="skymap" viewBox="0 0 300 300" aria-label="Objetos em órbita"><defs><radialGradient id="skp" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".45" /><stop offset=".45" stop-color="#fff" stop-opacity="0" /><stop offset="1" stop-color="#02060a" stop-opacity=".75" /></radialGradient></defs>
    {[ORBIT.alt.sat, ORBIT.alt.module].map((a) => <circle key={a} cx={W} cy={W} r={K * (1 + (a / R) * 1.5)} fill="none" stroke="rgba(160,215,212,.13)" />)}<circle cx={W} cy={W} r={K} style={{ fill: `color-mix(in oklab, ${L.dust}, #3f9d62 ${num(S.s.env.veg)}%)` }} /><circle cx={W} cy={W} r={K} fill="url(#skp)" />
    {O.junk.map((j) => <Dot key={'j' + j.id} o={j.o} r={j.big ? 3 : 2} c={j.id === O.mark ? '#ffb648' : '#8d9da1'} n={JUNK_NAMES[j.kind]} on={() => game.visit({ k: 'junk', id: j.id })} />)}{O.sats.map((x) => <Dot key={'s' + x.id} o={x.o} r={4.500} c={CARGO[x.k].color} n={satName(x)} sq on={() => game.visit({ k: 'sat', id: x.id })} />)}{S.s.asters.held.map((r) => <Dot key={'r' + r.id} o={r.o} r={5 + r.size} c={ROCK[r.kind].glow ?? ROCK[r.kind].color} n={r.name} on={() => game.visit({ k: 'rock', id: r.id })} />)}{O.station && <Dot o={O.station.o} r={7} c="#fff" sq n={O.station.name} on={() => game.visit({ k: 'station', id: 0 })} />}</svg>;
}
function SkyTab() {
  const S = game.sim, O = S.s.orbit, f = forecastText(), risk = launchRisk(S), clean = O.junk0 ? 1 - Math.min(1, O.junk.length / O.junk0) : 1;
  return <div class="skytab"><div><SkyMap /><p class="hints">Toque em um ponto para ver de perto. Cinza é lixo espacial.</p></div><div>
    <h4>Previsão do tempo</h4>{f ? <div class="fore"><Ic n={f.name === 'Tempo firme' ? 'sun' : 'storm'} s={24} /><span><b>{f.name}{f.name !== 'Tempo firme' && `, em ${span(Math.max(10, Math.round(f.in / 10) * 10))}`}</b><small>{f.tip}</small></span></div> : <p class="mut">{sky(S) ? 'O céu está quieto.' : 'Lance um satélite meteorológico para saber qual desastre vem aí antes de ele se formar.'}</p>}
    <h4>Satélites <em>{O.sats.length}</em></h4>{O.sats.length ? <div class="list">{O.sats.map((x) => <SatRow key={x.id} x={x} />)}</div> : <Empty>Nada nosso lá em cima, por enquanto.</Empty>}
    <h4>Lixo espacial <em>{O.junk.length ? `${O.junk.length} pedaços` : 'nenhum'}</em></h4><Bar v={clean} c="#7ef5a2" label="Órbita limpa" /><p class="mut">{O.junk.length ? <>{JUNK[S.def.id].from}. Risco de <b class={riskTone(risk)}>{num(risk * 100)}%</b> por satélite lançado. {sats(S, 'tug') ? 'O rebocador está trabalhando nisso.' : 'Um rebocador recolhe tudo e ainda manda peças para baixo.'}</> : 'Órbita limpa. Lançamentos sem risco e painéis solares 10% melhores.'}</p></div></div>;
}
const SatRow = ({ x }: { x: SatS }) => <button type="button" class="duo" onClick={() => game.visit({ k: 'sat', id: x.id })}><Ic n={CARGO[x.k].icon} s={22} /><span><b>{satName(x)}</b><small>{satText(x)}</small></span><em style={{ color: hue(x.hp / 100) }}>{num(x.hp)}%</em></button>;

// ------------------------------------------------------------ estação
const MODS: CargoId[] = ['core', 'olab', 'ogarden', 'forge', 'dome'];
function Mods() { const O = game.sim.s.orbit; return <div class="mods">{MODS.map((m) => { const on = !!O.station?.mods.includes(m); return <div key={m} class={cx(on && 'on')} style={{ '--c': CARGO[m].color } as never}><Ic n={CARGO[m].icon} s={22} /><b>{CARGO[m].short}</b><small>{on ? 'Encaixado' : 'Falta lançar'}</small></div>; })}</div>; }
function Crew() {
  const S = game.sim, T = S.s.orbit.station!, room = berths(S), use = eatsUp(S); return <><h4>Tripulação <em>{T.crew.length} de {room}</em></h4>{T.crew.length ? <><div class="folk">{T.crew.map((c) => <div class="helper" key={c.id}><Portrait c={c} s={36} helmet={false} /><span class="gw"><b>{c.name}</b><small>{hasMod(S, 'olab') ? 'Pesquisando' : hasMod(S, 'forge') ? 'Na oficina' : 'Cuidando da estação'}</small></span><Btn small icon="down" onClick={() => { recall(S, [c.id]); game.ui(); }}>Trazer</Btn></div>)}</div></> : <p class="mut">Ninguém a bordo. Mande uma Nave de tripulação: quem fica lá conserta satélites{hasMod(S, 'olab') ? ', faz a pesquisa andar' : ''}{hasMod(S, 'forge') ? ' e fabrica peças' : ''}.</p>}
    <div class="kv"><span>Mantimentos</span><Bar v={T.sup / ORBIT.supply.max} c={T.sup < ORBIT.supply.warn ? '#ff6a55' : '#8fd06a'} label="Mantimentos" /><em>{num(T.sup)}%</em></div>{use > 0 && <p class={T.sup < ORBIT.supply.warn ? 'why warn' : 'mut'}>Duram mais {span(T.sup / use)}. Quando acabam, a tripulação volta sozinha.</p>}{E<ResId>(T.hold).some(([, n]) => n > 0) && <p class="line"><span>Próxima cápsula</span><IO bag={T.hold} cap={ORBIT.hold} /></p>}</>;
}
function StationTab() {
  const S = game.sim, O = S.s.orbit; if (!O.station) return <><div class="curres"><div><h3>Uma casa acima das nuvens</h3><p>A estação começa com o Módulo central e cresce a cada lançamento. Precisa da tecnologia Estação espacial e da plataforma no nível 2.</p></div>{!S.tech('station') && <Btn kind="main" icon="tree" onClick={() => { game.focusTech = 'station'; game.toggle('tech'); }}>Ver a tecnologia</Btn>}</div><h4>Módulos</h4><Mods /></>;
  return <div class="skytab st2"><div><h3>{O.station.name}</h3><Mods /><div class="row"><Btn small kind="main" icon="eye" onClick={() => game.visit({ k: 'station', id: 0 })}>Ver de perto</Btn></div></div><div><Crew /></div></div>;
}

// ------------------------------------------------------------ painéis de seleção
const Pic = ({ n, c }: { n: string; c?: string }) => <span class="npic" style={{ color: c }}><Ic n={n} s={34} /></span>;
export function PadP() {
  const S = game.sim, O = S.s.orbit, sun = sats(S, 'sunsat'); return <>{O.rocket ? <><h4>Foguete</h4><RocketNow small /></> : <p class="mut">Plataforma livre. Escolha em Órbita o que vai subir.</p>}{sun > 0 && <p class="line"><span><Ic n="sun" s={15} />Energia da órbita</span><b>{num(sun * ORBIT.sun)} kW</b></p>}<div class="row"><Btn small kind={O.rocket ? undefined : 'main'} icon="rocket" onClick={() => { lastTab = 'rocket'; game.toggle('orbit'); }}>{O.rocket ? 'Órbita' : 'Escolher carga'}</Btn></div></>;
}
export function SkyP({ t }: { t: OrbRef }) {
  const S = game.sim, O = S.s.orbit, ride = <div class="row foot">{!game.riding && <Btn small icon="eye" onClick={() => game.visit(t)}>Acompanhar</Btn>}<Btn small icon="rocket" onClick={() => { lastTab = t.k === 'station' ? 'station' : t.k === 'rock' || t.k === 'claw' ? 'rocks' : 'sky'; game.toggle('orbit'); }}>Órbita</Btn><Btn small icon="home" onClick={() => game.land()}>Voltar ao chão</Btn></div>;
  if (t.k === 'rock' || t.k === 'claw') return <AsterP k={t.k} id={t.id} foot={ride} />;
  if (t.k === 'ark') { const A = S.s.ark; return <><Head pic={<Pic n="ark" c="#e7c9ff" />} title={`Nave-mãe ${arkName(S)}`} sub={!arkThere(S) && A.end ? ARK_END[A.end].name : A.main ? 'Acesa de ponta a ponta' : 'Apagada há muito tempo'} />{arkThere(S) ? <p class="desc">{A.main ? 'Todas as janelas acesas. Dá para ver da vila, à noite.' : 'Doze berços de cápsula na barriga, todos vazios. No último, uma luz âmbar ainda pisca.'}</p> : <p class="desc">{A.end ? ARK_END[A.end].after : ''}</p>}<div class="row"><Btn small kind="main" icon="ark" onClick={() => game.toggle('ark')}>Abrir o painel</Btn></div>{ride}</>; }
  if (t.k === 'station') return O.station && <><Head pic={<Pic n="station" c="#ece7dc" />} title={O.station.name} sub={`${O.station.mods.length} de ${MODS.length} módulos, a ${num(O.station.o.alt)} m`} /><Mods /><Crew />{ride}</>;
  if (t.k === 'junk') { const j = O.junk.find((x) => x.id === t.id), tug = sats(S, 'tug') > 0, on = O.mark === t.id; return j ? <><Head pic={<Pic n="trash" c="#9fb4b5" />} title={JUNK_NAMES[j.kind]} sub={j.big ? 'Lixo espacial, peça grande' : 'Lixo espacial'} /><p class="desc">{JUNK[S.def.id].from}. Cada pedaço aumenta o risco dos lançamentos e pode acertar um satélite.</p>{O.sats.some((x) => x.job === t.id) ? <p class="why">O rebocador já está a caminho desta peça.</p> : tug ? <div class="row"><Btn small kind={on ? undefined : 'main'} on={on} icon="magnet" onClick={() => { markJunk(S, t.id); game.ui(); }}>{on ? 'Próxima da fila' : 'Recolher este primeiro'}</Btn></div> : <p class="why warn">Um Rebocador de sucata pode trazer isto para baixo em forma de peças.</p>}{ride}</> : null; }
  const x = O.sats.find((q) => q.id === t.id); if (!x) return null; const c = CARGO[x.k];
  return <><Head pic={<Pic n={c.icon} c={c.color} />} title={satName(x)} sub={satText(x)} /><div class="kv"><span>Estrutura</span><Bar v={x.hp / 100} c={hue(x.hp / 100)} label="Estrutura" /><em>{num(x.hp)}%</em>{x.k === 'tug' && <><span>Combustível</span><Bar v={(x.left ?? 0) / ORBIT.tug.trips} c="#7ef5a2" label="Combustível" /><em>{x.left} viagens</em></>}{x.k === 'mapper' && <><span>Mapa</span><Bar v={O.map} c={c.color} label="Mapa" /><em>{num(O.map * 100)}%</em></>}</div><p class="desc">{c.desc}</p><p class="why">{c.effect}</p>{x.k === 'tug' && x.hold && E<ResId>(x.hold).length > 0 && <p class="line"><span>Sucata a bordo</span><IO bag={x.hold} /></p>}{x.hp < 100 && <p class="hints">{aboard(S).length ? 'A tripulação da estação está consertando.' : 'Um rebocador ou a tripulação da estação podem consertar.'}</p>}{ride}</>;
}
