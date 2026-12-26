import { ChestP, SundialP } from './library';
import { GiantP, StoneP } from './ancient';
import { game, type Thing } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { RESOURCES, type Bag, type ResId } from '../data/resources';
import { ROBOT, ROBOT_IDS, ROBOT_ROLES, type RobotRole } from '../data/robots';
import { BOAT_ROLES, ISLES, POST, POST_COST, type BoatRole } from '../data/sea';
import { TECHS } from '../data/techs';
import { VOLCANO } from '../data/volcano';
import { angle } from '../core/math';
import type { Boat, Building, Robot } from '../sim/state';
import { boatsMax, fishy, harborFor, islesFrom, orderPost, setBoatRole } from '../sim/systems/sea';
import { dropRobot, robotCap, setRobotRole } from '../sim/systems/robots';
import { eruption, relieved, stationAt } from '../sim/systems/volcano';
import { comfort, comfortName } from '../sim/systems/decor';
import { eventInfo } from '../sim/systems/events';
import { bagKg, bagN, carryKg } from '../sim/systems/jobs';
import { R } from '../sim/planet/planet';
import { Bar, Btn, Empty, cx } from './kit';
import { Cost, Ic, Res } from './icons';
import { describe, num, span, taskText } from './text';
import { hue } from './hud';
import { Head, IO } from './select';
import { SkyP } from './orbit';
import { BalloonP, CableP, FallP } from './works';
import { LegendP } from './legends';
import { ShipP } from './trade';
import { MoonP } from './moon';
import { DeepP, SubP, SubYard } from './dive';
import { VaultP } from './vault';
import { DigP, SpringP } from './wild';
import { JeepP } from './roam';
import { CometInfo } from './sky';
import { cometName } from '../sim/systems/heavens';

const go = (t: Thing, dist: number) => { game.selectThing(t); const d = game.thingDir(t); if (d) game.focus(d, dist); };
const Pic = ({ n, c }: { n: string; c?: string }) => <span class="npic" style={{ color: c }}><Ic n={n} s={34} /></span>;
export function ThingP({ t }: { t: Thing }) {
  const S = game.sim;
  if (t.k === 'robot') { const r = S.s.robots.find((x) => x.id === t.id); return r ? <RobotP r={r} /> : null; }
  if (t.k === 'boat') { const b = S.s.boats.find((x) => x.id === t.id); return b ? <BoatP b={b} /> : null; }
  if (t.k === 'ark' || t.k === 'sat' || t.k === 'junk' || t.k === 'station' || t.k === 'rock' || t.k === 'claw') return <SkyP t={t} />;
  if (t.k === 'legend') return <LegendP id={t.id} />;
  if (t.k === 'balloon') { const b = S.s.balloons.find((x) => x.id === t.id); return b ? <BalloonP b={b} /> : null; }
  if (t.k === 'cable') { const l = S.s.lines.find((x) => x.id === t.id); return l ? <CableP l={l} /> : null; }
  if (t.k === 'ship') return <ShipP id={t.id} />;
  if (t.k === 'moon') return <MoonP id={t.id} />;
  if (t.k === 'sub') return <SubP />;
  if (t.k === 'deep') return <DeepP id={t.id} />;
  if (t.k === 'vault') return <VaultP id={t.id} />;
  if (t.k === 'spring') return <SpringP id={t.id} />;
  if (t.k === 'dig') return <DigP id={t.id} />;
  if (t.k === 'jeep') return <JeepP />; if (t.k === 'stone') return <StoneP id={t.id} />; if (t.k === 'chest') return <ChestP id={t.id} />; if (t.k === 'dial') return <SundialP />; if (t.k === 'giant') return <GiantP id={t.id} />;
  if (t.k === 'comet') return <><Head pic={<Pic n="comet" c="#c9e6ff" />} title={cometName(S)} sub="Gelo e poeira mais velhos que o planeta" /><CometInfo /></>;
  return t.k === 'fall' ? <FallP i={t.id} /> : t.k === 'isle' ? <IsleP i={t.id} /> : <VolcanoP i={t.id} />;
}

// ------------------------------------------------------------ robôs
/** Botões das cinco funções; a descrição da escolhida vem embaixo. */
function RoleGrid({ r }: { r: Robot }) {
  return <><div class="roles">{ROBOT_IDS.map((k) => <button type="button" key={k} class={cx(r.mode === k && 'on')} style={{ '--c': ROBOT_ROLES[k].color } as never} aria-pressed={r.mode === k} onClick={() => { setRobotRole(r, k); game.ui(); }}><Ic n={ROBOT_ROLES[k].icon} s={20} />{ROBOT_ROLES[k].name}</button>)}</div><p class="desc">{ROBOT_ROLES[r.mode].desc}</p></>;
}
function RobotP({ r }: { r: Robot }) {
  const S = game.sim, hub = S.b(r.hub), max = carryKg(S, r);
  return <><Head pic={<Pic n="robot" c={ROBOT_ROLES[r.mode].color} />} title={r.name} sub="Robô ajudante" dir={r.pos} />
    <div class="kv"><span>Bateria</span><Bar v={r.bat / 100} c={hue(r.bat / 70)} label="Bateria" /><em>{num(r.bat)}%</em></div>
    <h4>Função</h4><RoleGrid r={r} />
    <h4>Atividade</h4><div class="task now"><Ic n="play" s={13} fill />{taskText(S, r)}</div>{r.queue.map((t, i) => <div class="task" key={i}><em>{i + 1}</em>{describe(S, t)}</div>)}
    <h4>Carga <em>{num(bagKg(r.inv), 1)} / {num(max)} kg</em></h4>{bagN(r.inv) ? <IO bag={r.inv} /> : <Empty>Vazia</Empty>}
    <div class="row foot">{hub && <Btn small icon="home" onClick={() => { game.selectBuilding(hub.id); game.focus(hub.dir, 34); }}>Oficina</Btn>}<Btn small kind="danger" icon="trash" tip="Devolve 4 peças e 3 eletrônicos" onClick={() => { game.confirm = { text: `Desmontar ${r.name}? Voltam 4 peças e 3 eletrônicos.`, yes: 'Desmontar', act: () => { dropRobot(S, r); game.clearSel(); } }; game.ui(); }}>Desmontar</Btn></div></>;
}
export function RobotRow({ r }: { r: Robot }) {
  return <button type="button" class="duo" onClick={() => go({ k: 'robot', id: r.id }, 26)}><Ic n="robot" s={24} /><span><b>{r.name}</b><small>{taskText(game.sim, r)}</small></span><em style={{ color: ROBOT_ROLES[r.mode].color }}>{ROBOT_ROLES[r.mode].name}</em></button>;
}
export function BayP() {
  const S = game.sim, l = S.s.robots, cap = robotCap(S);
  return <><h4>Robôs <em>{l.length} de {cap}</em></h4>{l.length ? <div class="list">{l.map((r) => <RobotRow key={r.id} r={r} />)}</div> : <p class="mut">O primeiro sai assim que os materiais chegarem à oficina.</p>}{l.length >= cap && <p class="hints">Lotada. {cap >= ROBOT.max ? 'Este é o limite da colônia.' : 'Melhore a oficina ou construa outra para ter mais robôs.'}</p>}</>;
}

// ------------------------------------------------------------ mar
function boatText(b: Boat): string {
  const isle = b.isle !== undefined ? ISLES[b.isle]?.name : undefined, known = b.isle !== undefined && game.sim.s.isles[b.isle]?.done;
  if (b.phase === 'dock') return b.why ?? 'No porto, descarregando';
  if (b.phase === 'out') return b.role === 'isle' ? (known ? `A caminho: ${isle}` : 'A caminho de uma ilha nova') : b.role === 'fish' ? 'A caminho do pesqueiro' : 'A caminho da mancha de lixo';
  if (b.phase === 'work') return b.role === 'isle' ? (known ? `Na ${isle}` : 'Desembarcando') : b.role === 'fish' ? 'Pescando' : 'Recolhendo lixo e óleo';
  return 'Voltando ao porto';
}
const BoatRoles = ({ b }: { b: Boat }) => <div class="roles three">{(Object.keys(BOAT_ROLES) as BoatRole[]).map((k) => <button type="button" key={k} class={cx(b.role === k && 'on')} aria-pressed={b.role === k} onClick={() => { setBoatRole(b, k); game.ui(); }}><Ic n={BOAT_ROLES[k].icon} s={19} />{BOAT_ROLES[k].name}</button>)}</div>;
function BoatP({ b }: { b: Boat }) {
  const S = game.sim, hub = S.b(b.hub);
  return <><Head pic={<Pic n="boat" c="#8fd3ff" />} title={b.name} sub={boatText(b)} dir={b.pos} />
    <h4>Função</h4><BoatRoles b={b} /><p class="desc">{BOAT_ROLES[b.role].desc}</p>{b.why && b.phase === 'dock' && <p class="why warn">{b.why}</p>}{b.role === 'fish' && <p class="line"><span>Peixes no mar</span><b>{num(fishy(S) * 100)}%</b></p>}
    <h4>Carga</h4>{bagN(b.cargo) ? <IO bag={b.cargo} /> : <Empty>Vazia</Empty>}{hub && <div class="row foot"><Btn small icon="home" onClick={() => { game.selectBuilding(hub.id); game.focus(hub.dir, 40); }}>Porto</Btn></div>}</>;
}
export function HarborP({ b }: { b: Building }) {
  const S = game.sim, l = S.s.boats.filter((x) => x.hub === b.id), max = boatsMax(b), n = b.dock ? islesFrom(S, b.dir) : 0, near = S.isles.filter((q) => harborFor(S, q.i)?.id === b.id);
  return <><h4>Barcos <em>{l.length} de {max}</em></h4>{l.map((x) => <div class="boat" key={x.id}><button type="button" onClick={() => go({ k: 'boat', id: x.id }, 34)}><b>{x.name}</b><small class={x.why && x.phase === 'dock' ? 'lim' : ''}>{boatText(x)}</small></button><BoatRoles b={x} /></div>)}{l.length < 3 && b.level < 3 && <p class="hints">Cada nível do porto traz mais um barco.</p>}
    <h4>Ilhas deste mar <em>{near.length || n}</em></h4>{near.length ? <div class="list">{near.map((q) => <IsleRow key={q.i} i={q.i} />)}</div> : <p class="mut">{n ? 'O caminho até elas ainda está bloqueado.' : 'Este mar não tem ilhas. Os barcos podem pescar e limpar a água.'}</p>}<SubYard b={b} /></>;
}
export function IsleRow({ i }: { i: number }) { const o = game.sim.s.isles[i]; return <button type="button" class="duo" onClick={() => go({ k: 'isle', id: i }, 70)}><Ic n={o.done ? 'flag' : 'eye'} s={20} /><span><b>{o.done ? ISLES[i].name : 'Ilha sem nome'}</b><small>{!o.done ? 'Nenhum barco chegou lá' : o.post === 2 ? `Posto: ${num(o.store)} de ${POST.max} ${RESOURCES[ISLES[i].res].name.toLowerCase()}` : o.post === 1 ? 'Material do posto a caminho' : 'Pode receber um posto'}</small></span></button>; }
function IsleP({ i }: { i: number }) {
  const S = game.sim, d = ISLES[i], o = S.s.isles[i], h = harborFor(S, i), sail = S.active('harbor').length > 0, crew = S.s.boats.some((b) => b.role === 'isle' && b.hub === h?.id);
  return <><Head pic={<Pic n="map" c="#ffd58a" />} title={o.done ? d.name : 'Ilha sem nome'} sub={o.done ? (o.post === 2 ? 'Posto funcionando' : 'Explorada') : 'Só se chega de barco'} dir={S.isles[i].center} />
    {o.done ? <p class="desc">{d.text}</p> : <p class="desc">Terra cercada de água por todos os lados. Ninguém sabe o que ficou lá.</p>}
    {!o.done && <p class={cx('why', !crew && 'warn')}>{crew ? 'Um barco vai até lá na próxima viagem.' : h ? 'Mude um barco deste mar para a função Ilhas.' : sail ? 'O porto que existe fica em outro mar. Construa um na margem deste.' : S.tech('sailing') ? 'Construa um Porto na margem deste mar.' : `Pesquise ${TECHS.sailing.name} para construir um porto.`}</p>}
    {o.done && o.post === 0 && <><h4>Posto avançado</h4><p class="desc">Um posto junta {RESOURCES[d.res].name.toLowerCase()} sozinho, e os barcos trazem quando passam.</p><div class="row"><Btn small kind="main" icon="build" disabled={!h || !S.has(POST_COST)} tip={!h ? 'Nenhum porto alcança esta ilha' : null} onClick={() => { if (orderPost(S, i)) game.chime('place'); game.ui(); }}>Montar posto <Cost bag={POST_COST} stock={S.s.stock} s={14} /></Btn></div>{!h && <small class="lim">Nenhum porto alcança esta ilha</small>}</>}
    {o.post === 1 && <p class="why">{crew ? 'O material sai no próximo barco da função Ilhas.' : 'Falta um barco com a função Ilhas para levar o material.'}</p>}
    {o.post === 2 && <div class="kv"><span><Res id={d.res} s={17} /> {RESOURCES[d.res].name}</span><Bar v={o.store / POST.max} c={RESOURCES[d.res].color} label="Guardado" /><em>{num(o.store)}/{POST.max}</em></div>}
    {h && <div class="row foot"><Btn small icon="home" onClick={() => { game.selectBuilding(h.id); game.focus(h.dir, 40); }}>Porto</Btn></div>}</>;
}

// ------------------------------------------------------------ vulcões
function VolcanoP({ i }: { i: number }) {
  const S = game.sim, v = S.s.volcanoes[i], st = stationAt(S, v), e = eruption(S, i), rel = relieved(S, v), far = angle(v.d, S.planet.base) * R, strong = v.at >= VOLCANO.strongAt, left = Math.max(0, (v.at - v.p) * VOLCANO.fill / (rel ? VOLCANO.relief : 1)), info = e && eventInfo(e), hot = v.flows.some((f) => f.heat > 0.05);
  return <><Head pic={<Pic n="volcano" c="#ff8f5a" />} title={v.name} sub={`${e ? info!.name : hot ? 'Lava esfriando' : 'Vulcão ativo, em repouso'}, a ${num(far)} m da base`} dir={v.d} />
    {e && <p class="why bad">{e.warn > 0 ? `Começa em ${span(e.warn)}. ` : `Termina em ${span(e.dur - e.t)}. `}{info!.tip}</p>}
    {!e && (st ? <><div class="kv"><span>Pressão</span><Bar v={v.p} mark={v.at} c={v.p > v.at * 0.8 ? '#ff6a55' : '#ffb648'} h={9} label="Pressão" /><em>{num(v.p * 100)}%</em></div><p class={cx('why', strong ? 'bad' : 'warn')}>Se nada mudar, a próxima erupção será {strong ? 'forte' : 'leve'}, {left < 20 ? 'a qualquer momento' : `em cerca de ${span(Math.max(30, Math.round(left / 30) * 30))}`}.</p><p class="hints">A marca branca é o ponto de erupção.{rel ? ' O poço de alívio está ligado: a pressão sobe devagar e nunca chega a uma erupção forte.' : ' Ligue a Estação sismológica na energia e na água para o poço de alívio funcionar.'}</p></>
      : <><p class="desc">Sem uma Estação sismológica por perto, ninguém sabe quando nem com que força ele entra em erupção.</p><div class="row">{S.unlocked('seismo') ? <Btn small kind="main" icon="build" onClick={() => { game.startBuild('seismo'); game.focus(v.d, 90); }}>Construir Estação sismológica</Btn> : <Btn small icon="tree" onClick={() => { game.focusTech = BUILDINGS.seismo.tech!; game.toggle('tech'); }}>Ver a tecnologia</Btn>}</div></>)}
    {v.last && <p class="line"><span>Última erupção</span><b>{v.last.strong ? 'Forte' : 'Leve'}, há {span(S.s.time - v.last.t)}</b></p>}<p class="line"><span>Erupções vistas</span><b>{v.count}</b></p>
    <h4>O que muda com a força</h4><div class="two"><p><b>Leve</b>Um rio de lava curto e pedras até {VOLCANO.bombs.light} m. Deixa minério novo ao pé da montanha.</p><p><b>Forte</b>Três rios de lava, pedras até {VOLCANO.bombs.strong} m e cinza cobrindo o sol. O solo em volta fica mais fértil e as jazidas, maiores.</p></div>
    <p class="hints">{S.ice ? 'O calor de uma erupção derrete o gelo em volta e aquece um pouco o planeta. ' : ''}Uma Central geotérmica a até {VOLCANO.geo} m daqui gera 50% mais energia.</p></>;
}

// ------------------------------------------------------------ vila
export function ComfortBar() { const c = comfort(game.sim); return <div class="kv cozy"><span><Ic n="smile" s={16} />Aconchego da vila</span><Bar v={c} c="#ffb7c8" label="Aconchego" /><em>{comfortName(c)}</em></div>; }
export function DecorP() { const c = comfort(game.sim); return <><ComfortBar /><p class="hints">A equipe descansa {num(c * 40)}% mais rápido e as necessidades caem {num(c * 16)}% mais devagar. Variar os enfeites rende mais do que repetir o mesmo.</p></>; }

/** Aba de robôs e barcos no painel de trabalho. */
export function Helpers() {
  const S = game.sim, s = S.s, set = (r: Robot) => { const k = ROBOT_IDS[(ROBOT_IDS.indexOf(r.mode) + 1) % ROBOT_IDS.length] as RobotRole; setRobotRole(r, k); game.ui(); };
  return <><h4>Robôs ajudantes <em>{s.robots.length} de {robotCap(S)}</em></h4>{s.robots.length ? <div class="folk">{s.robots.map((r) => <div class="helper" key={r.id}><button type="button" onClick={() => { game.panel = null; go({ k: 'robot', id: r.id }, 26); }}><Ic n="robot" s={26} /><span><b>{r.name}</b><small>{taskText(S, r)}</small><Bar v={r.bat / 100} c={hue(r.bat / 70)} h={4} label="Bateria" /></span></button><Btn small icon={ROBOT_ROLES[r.mode].icon} label={`Trocar função de ${r.name}`} onClick={() => set(r)}>{ROBOT_ROLES[r.mode].name}</Btn></div>)}</div> : <Empty>{S.tech('robots') ? 'Nenhum robô ainda. Construa uma Oficina de robôs.' : `A tecnologia ${TECHS.robots.name} permite montar ajudantes que carregam, plantam, consertam, constroem e coletam.`}</Empty>}
    <h4>Barcos <em>{s.boats.length}</em></h4>{s.boats.length ? s.boats.map((b) => <div class="boat" key={b.id}><button type="button" onClick={() => { game.panel = null; go({ k: 'boat', id: b.id }, 34); }}><b>{b.name}</b><small>{boatText(b)}</small></button><BoatRoles b={b} /></div>) : <Empty>{S.tech('sailing') ? 'Nenhum barco ainda. Construa um Porto na margem de água funda.' : `A tecnologia ${TECHS.sailing.name} permite construir um porto e navegar.`}</Empty>}</>;
}
export type { Bag, ResId };
