import { EyeRow } from './skywatch';
import { shieldHint } from './guard';
import { game, type Thing } from '../game/game';
import { BUILDINGS, type BId } from '../data/buildings';
import { TECHS } from '../data/techs';
import { CABLE } from '../data/cable';
import { angle, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import type { Balloon, Building, CableLine } from '../sim/state';
import { FARM, farmAt, windAt, windColor, windGuess, windName } from '../sim/systems/wind';
import { fallFlow, fallFrozen, fallNear, FALLS, waterGuess, waterPower } from '../sim/systems/falls';
import { cropsNear, flowers, hiveRate, HONEY, pollination } from '../sim/systems/hives';
import { airLeft, crewOf, flying, kgOf, seatsOf, whyNoFlight } from '../sim/systems/balloon';
import { addCable, cableRate, cutCable, hopsOf, isOutpost, linesOf, planCable } from '../sim/systems/cable';
import { towersTo } from '../sim/systems/power';
import { antenna, isNight, story, whyNoRadio } from '../sim/systems/radio';
import { bagKg, bagN } from '../sim/systems/jobs';
import { levelSpeed } from '../data/buildings';
import { Bar, Btn, Empty, cx, useStable } from './kit';
import { Cost, Ic, Portrait } from './icons';
import { num, span } from './text';
import { hue } from './hud';
import { Head, IO, Stepper } from './select';

const Pic = ({ n, c }: { n: string; c?: string }) => <span class="npic" style={{ color: c }}><Ic n={n} s={34} /></span>;
const pick = (t: Thing, d: number) => { game.selectThing(t); const at = game.thingDir(t); if (at) game.focus(at, d); };
const pct = (k: number) => `${k >= 1 ? '+' : '−'}${num(Math.abs(k - 1) * 100)}%`;
const meters = (a: V3, b: V3) => angle(a, b) * R;

/** Aviso para a usina que ainda não alcança a rede da vila. */
function NetP({ b }: { b: Building }) { const n = towersTo(game.sim, b.dir, b.type); return n ? <><p class="why warn">Longe da rede da vila: {n > 1 ? `faltam umas ${n} torres` : 'falta uma torre'} de transmissão no caminho.</p><div class="row"><Btn small icon="bolt" onClick={() => game.startBuild('pylon')}>Construir torre</Btn></div></> : null; }
const reach = (n: number) => (n ? `. Precisa de ${n > 1 ? `umas ${n} torres` : 'uma torre'} até a rede` : '');
// ------------------------------------------------------------ vento
export function WindP({ b }: { b: Building }) {
  const S = game.sim, big = b.type === 'windBig', v = windAt(S, b.dir), f = farmAt(S, b.dir, big ? 'windBig' : 'wind', b), bonus = f.farm >= FARM.min ? Math.min(FARM.max, FARM.each * (f.farm - 1)) : 0;
  return <><h4>Vento neste lugar <em style={{ color: windColor(v) }}>{windName(v)}</em></h4><Bar v={v / 1.95} mark={1 / 1.95} c={windColor(v)} h={8} label="Vento do lugar" /><p class="line"><span>Média esperada</span><b>{num(windGuess(S, b.dir, big ? 'windBig' : 'wind') * levelSpeed(b.level), 1)} kW</b></p><NetP b={b} />
    {f.near > 0 && <p class="why warn">Perto demais de {f.near > 1 ? `${f.near} turbinas` : 'outra turbina'}: rende {num((1 - Math.max(FARM.floor, FARM.wake ** f.near)) * 100)}% menos.</p>}
    {bonus > 0 ? <p class="why"><Ic n="wind" s={14} /> Parque eólico com {f.farm} turbinas: +{num(bonus * 100)}% para todas</p> : <p class="hints">Três turbinas a até {FARM.r} m umas das outras formam um parque e rendem mais.{b.lift ? ' No mar, o vento chega inteiro.' : ''}</p>}
    <div class="row"><Btn small icon="wind" on={game.showWind} onClick={() => { game.showWind = !game.showWind; game.ui(); }}>Ver os ventos</Btn></div></>;
}
// ------------------------------------------------------------ água
export function WaterP({ b }: { b: Building }) {
  const S = game.sim, f = b.type === 'hydro' ? fallNear(S, b.dir) : null, k = waterPower(S, b), g = waterGuess(S, b.type as 'hydro', b.dir);
  return <><h4>{f ? 'Queda' : 'Correnteza'} <em>{num(Math.min(1, f ? fallFlow(S, f) : k) * 100)}%</em></h4><Bar v={f ? fallFlow(S, f) : k} c="#6fd6ff" h={8} label="Vazão" />{k < 0.05 && <p class="why warn">{S.ice ? 'A água daqui ainda está congelada.' : 'O leito ainda está seco. A usina começa sozinha quando a água voltar.'}</p>}
    {k >= 0.05 && k < g.full * 0.95 && <p class="hints">Conforme a hidrosfera sobe, a água ganha força: até {num(BUILDINGS[b.type].gen! * g.full * levelSpeed(b.level), 1)} kW aqui.</p>}{f && <div class="row"><Btn small icon="fall" onClick={() => pick({ k: 'fall', id: f.i }, 40)}>{f.name}</Btn></div>}<NetP b={b} /></>;
}
export function FallP({ i }: { i: number }) {
  const S = game.sim, f = S.planet.falls[i], k = fallFlow(S, f), ice = fallFrozen(S, f), h = S.s.buildings.find((b) => b.type === 'hydro' && fallNear(S, b.dir)?.i === i), g = waterGuess(S, 'hydro', f.pool);
  return <><Head pic={<Pic n="fall" c="#7fdcff" />} title={f.name} sub={ice ? 'Congelada, à espera do degelo' : k < 0.1 ? 'Seca por enquanto' : k < 0.6 ? 'Um fio de água, cada dia mais forte' : 'Correndo com força'} dir={f.lip} />
    <div class="kv"><span>Vazão</span><Bar v={k} c="#6fd6ff" label="Vazão" /><em>{num(k * 100)}%</em></div><p class="line"><span>Altura da queda</span><b>{num(f.drop, 1)} m</b></p><p class="line"><span>Distância da base</span><b>{num(meters(f.lip, S.planet.base))} m</b></p>
    <p class="hints">{f.dist < FALLS.charm ? 'O barulho chega até a vila e deixa todos mais tranquilos. ' : ''}A queda enche a água de ar e limpa o rio aos poucos.</p>
    {h ? <div class="row"><Btn small icon="bolt" onClick={() => { game.selectBuilding(h.id); game.focus(h.dir, 36); }}>Ver a usina</Btn></div> : S.unlocked('hydro') ? <><p class="line"><span>Uma usina aqui daria</span><b>{num(BUILDINGS.hydro.gen! * Math.max(g.now, 0), 1)} kW{g.now < g.full * 0.95 ? `, até ${num(BUILDINGS.hydro.gen! * g.full, 1)}` : ''}</b></p><div class="row"><Btn small kind="main" icon="build" onClick={() => { game.startBuild('hydro'); game.focus(f.pool, 44); }}>Construir usina</Btn></div></> : <div class="row"><Btn small icon="tree" onClick={() => { game.focusTech = BUILDINGS.hydro.tech!; game.toggle('tech'); }}>Tecnologia da usina</Btn></div>}</>;
}
// ------------------------------------------------------------ abelhas
export function HiveP({ b }: { b: Building }) {
  const S = game.sim, n = cropsNear(S, b), r = hiveRate(S, b), fl = flowers(S);
  return <><h4>Abelhas <em>{r > 0 ? (r > 0.7 ? 'Trabalhando muito' : 'Trabalhando') : S.daylight <= 0 ? 'Dormindo' : 'Recolhidas'}</em></h4><div class="kv"><span>Flores em volta</span><Bar v={fl} c="#ff9cc2" label="Flores" /><em>{num(fl * 100)}%</em><span>Ritmo agora</span><Bar v={r} c="#ffc857" label="Ritmo" /><em>{num(r * 100)}%</em></div>
    <p class="line"><span>Plantações ao alcance ({BUILDINGS.hive.pollen} m)</span><b>{n}</b></p>{n ? <p class="why">Colheita até {num(HONEY.each * (1 + (b.level - 1) * 0.2) * Math.min(1, 0.4 + fl) * 100)}% maior em cada uma.</p> : <p class="why warn">Nenhum campo ou estufa por perto: dá mel, mas não ajuda na colheita.</p>}
    <p class="hints">Mel alimenta, deixa a equipe {num((HONEY.work - 1) * 100)}% mais disposta por {num(HONEY.secs / 60)} minutos e ajuda quem está doente. Mais flores, mais mel.</p></>;
}
/** Linha no painel da plantação quando há colmeias por perto. */
export function BeeLine({ b }: { b: Building }) { const k = pollination(game.sim, b); return k > 1.001 ? <p class="line"><span><Ic n="bee" s={15} />Abelhas por perto</span><b class="good">{pct(k)} na colheita</b></p> : null; }

// ------------------------------------------------------------ balão
export function balloonText(b: Balloon): string {
  switch (b.phase) {
    case 'dock': return whyNoFlight(game.sim, b) ?? (b.fuel < 99 ? 'Pronto, completando o tanque' : 'Pronto para voar'); case 'board': return 'Esperando a tripulação embarcar'; case 'rise': return 'Subindo'; case 'hover': return 'Parado no ar, olhando em volta'; case 'land': return 'Descendo para pousar'; case 'work': return b.why ?? 'Em terra, coletando'; case 'down': return 'Descendo no campo';
    default: return { look: 'A caminho do ponto escolhido', land: 'A caminho do pouso', tour: 'Passeando e revelando o mapa', eye: 'A caminho do olho da tempestade', home: 'Voltando para casa' }[b.goal];
  }
}
function BalloonCtl({ b }: { b: Balloon }) {
  const O = useStable(({ on, icon, t, act, off }: { on: boolean; icon: string; t: string; act: () => void; off?: boolean }) => <button type="button" class={cx(on && 'on')} aria-pressed={on} aria-disabled={off} onClick={() => { if (off) game.note(no ?? 'Já está no campo'); else act(); }}><Ic n={icon} s={20} />{t}</button>);
  const S = game.sim, hub = S.b(b.hub), no = whyNoFlight(S, b); if (!hub) return null; const crew = crewOf(S, b), up = flying(b), seats = seatsOf(hub), kg = bagKg(b.hold); game.crewN = Math.max(1, Math.min(seats, game.crewN));
  return <><div class="kv"><span>Lenha no tanque</span><Bar v={b.fuel / 100} c={hue(b.fuel / 80)} label="Lenha" /><em>{span(airLeft(b))}</em></div>
    <h4>Ordem de voo</h4><div class="roles four"><O on={up && b.goal === 'tour'} icon="eye" t="Passear" off={!!no} act={() => game.sail(b.id, 'tour')} /><O on={up && b.goal === 'look'} icon="target" t="Olhar um lugar" off={!!no} act={() => game.startFlight(b.id, 'look')} /><O on={up && b.goal === 'land'} icon="down" t="Pousar e coletar" off={!!no} act={() => game.startFlight(b.id, 'land')} /><O on={up && b.goal === 'home'} icon="home" t={b.phase === 'board' ? 'Cancelar' : 'Voltar'} off={b.phase === 'dock'} act={() => game.sail(b.id, 'home')} /></div>
    {no && b.phase === 'dock' && <p class="why warn">{no}</p>}{!up && b.phase === 'dock' && seats > 1 && <div class="line"><span>Pessoas por voo</span><Stepper v={game.crewN} max={seats} set={(n) => { game.crewN = Math.max(1, n); }} /></div>}
    <EyeRow id={b.id} /><p class="hints">Passear revela o mapa sozinho. No pouso, a equipe explora ruínas e ilhas ou enche o cesto com o que houver em volta. O balão sempre guarda lenha para voltar.</p>
    <h4>Cesto <em>{num(kg)} / {num(kgOf(hub))} kg</em></h4>{crew.length > 0 && <div class="kinrow">{crew.map((c) => <button type="button" class="kin" key={c.id} onClick={() => game.selectColonist(c.id)}><Portrait c={c} s={32} /><small>{c.aboard === b.id ? c.name : 'A caminho'}</small></button>)}</div>}{bagN(b.hold) ? <IO bag={b.hold} /> : !crew.length ? <Empty>Vazio</Empty> : null}</>;
}
export function BalloonP({ b }: { b: Balloon }) {
  const S = game.sim, hub = S.b(b.hub); return <><Head pic={<Pic n="balloon" c="#ffb38a" />} title={b.name} sub={balloonText(b)} dir={b.pos} /><BalloonCtl b={b} /><div class="row foot"><Btn small icon="eye" onClick={() => game.tail({ k: 'balloon', id: b.id })}>Ir junto</Btn>{hub && <Btn small icon="home" onClick={() => { game.selectBuilding(hub.id); game.focus(hub.dir, 40); }}>Campo</Btn>}<Btn small icon="flag" onClick={() => game.toggle('flag')}>Pintura</Btn></div></>;
}
export function FieldP({ b }: { b: Building }) { const q = game.sim.s.balloons.find((x) => x.hub === b.id); return q ? <><h4>{q.name} <em>{balloonText(q)}</em></h4><BalloonCtl b={q} />{flying(q) && <div class="row"><Btn small icon="balloon" onClick={() => { game.selectThing({ k: 'balloon', id: q.id }); game.tail({ k: 'balloon', id: q.id }); }}>Ir junto</Btn></div>}</> : null; }

// ------------------------------------------------------------ teleférico
export const stationName = (b: Building) => { const i = game.sim.s.buildings.filter((x) => x.type === 'cableStation').indexOf(b); return `Estação ${String.fromCharCode(65 + (i % 26))}${i > 25 ? Math.floor(i / 26) : ''}`; };
const short = (b: Building) => stationName(b).slice(8);
export function StationP({ b }: { b: Building }) {
  const S = game.sim, ls = linesOf(S, b), oth = S.s.buildings.filter((x) => x.type === 'cableStation' && x !== b && !ls.some((l) => l.a === x.id || l.b === x.id)).sort((p, q) => angle(p.dir, b.dir) - angle(q.dir, b.dir)), hop = hopsOf(S).get(b.id);
  return <><h4>{stationName(b)} <em>{ls.length} de 3 cabos</em></h4>{ls.map((l) => { const o = S.b(l.a === b.id ? l.b : l.a)!; return <div class="task" key={l.id}><Ic n="cable" s={16} /><button type="button" class="tx" onClick={() => pick({ k: 'cable', id: l.id }, 60)}>{stationName(o)}, {num(l.len)} m</button><Btn small icon="eye" kind="ghost" tip="Viajar na cabine" onClick={() => { game.selectThing({ k: 'cable', id: l.id }); game.tail({ k: 'cable', id: l.id }, l.a === b.id ? 0 : 1); }} /></div>; })}
    {oth.slice(0, 6).map((o) => { const p = planCable(S, b, o), far = p.len > CABLE.max; return <div class="link" key={o.id}><span><b>{stationName(o)}</b><small>{num(meters(b.dir, o.dir))} m{p.why && p.why !== 'Faltam materiais' ? `: ${p.why.toLowerCase()}` : ''}</small></span>{!far && p.len > 0 && <Cost bag={p.cost} stock={S.s.stock} s={14} />}<Btn small kind={p.why ? undefined : 'main'} disabled={!!p.why} tip={p.why} onClick={() => { if (addCable(S, b, o)) game.chime('place'); game.ui(); }}>Ligar</Btn></div>; })}
    {!ls.length && !oth.length && <p class="why warn">Falta a outra ponta: construa uma segunda estação a até {CABLE.max} m daqui.</p>}<div class="row"><Btn small icon="build" onClick={() => game.startBuild('cableStation')}>Outra estação</Btn></div>
    {ls.length > 0 && <p class="hints">{isOutpost(S, b) ? 'Longe do depósito, mas ligada a ele: quem coleta por aqui entrega nesta estação, e as cabines levam a carga.' : hop === 0 ? 'Vizinha de um depósito: a carga que chega pelas cabines entra direto no estoque.' : `Nenhum depósito a até ${CABLE.store} m das pontas: por enquanto o cabo só leva pessoas.`} A equipe usa o teleférico sozinha quando ele encurta o caminho.</p>}{bagN(b.in) > 0 && <p class="line"><span>Esperando a cabine</span><IO bag={b.in} /></p>}</>;
}
export function CableP({ l }: { l: CableLine }) {
  const S = game.sim, a = S.b(l.a)!, b = S.b(l.b)!, k = cableRate(S, l), who = S.s.colonists.filter((c) => c.via?.line === l.id && c.via.ph === 2), t = l.len / (CABLE.speed * k) + CABLE.dwell;
  return <><Head pic={<Pic n="cable" c="#ff8a70" />} title={`Teleférico ${short(a)} e ${short(b)}`} sub={l.wait > 0 ? 'Embarque nas estações' : 'Cabines a caminho'} dir={game.thingDir({ k: 'cable', id: l.id })!} />
    <p class="line"><span>Comprimento</span><b>{num(l.len)} m</b></p><p class="line"><span>Travessia</span><b>{span(t)}</b></p>{k < 1 && <p class="why warn">Sem energia: a manivela de emergência leva as cabines bem devagar.</p>}
    {([0, 1] as const).map((c) => { const ps = who.filter((x) => x.via!.cab === c); return <div key={c}><h4>Cabine {c + 1} <em>{ps.length} de {CABLE.seats} lugares</em></h4>{ps.length > 0 && <div class="kinrow">{ps.map((x) => <button type="button" class="kin" key={x.id} onClick={() => game.selectColonist(x.id)}><Portrait c={x} s={32} /><small>{x.name}</small></button>)}</div>}<p class="line"><span>Carga</span><IO bag={l.hold[c]} /></p><div class="row"><Btn small icon="eye" onClick={() => game.tail({ k: 'cable', id: l.id }, c)}>Viajar na cabine {c + 1}</Btn></div></div>; })}
    <Btn small kind="danger" icon="trash" tip="Devolve 60% dos materiais" onClick={() => { game.confirm = { text: 'Retirar este teleférico?', yes: 'Retirar', act: () => { cutCable(S, l); game.clearSel(); } }; game.ui(); }}>Retirar cabo</Btn></>;
}
// ------------------------------------------------------------ antena
export function AntennaP() {
  const S = game.sim, r = S.s.radio, n = story(S).parts.length, no = whyNoRadio(S); return <><p class="line"><span>História ouvida</span><b>{r.part} de {n} capítulos</b></p><Bar v={r.part / n} c="#c5a3ff" label="Capítulos" />{no && antenna(S) ? <p class="why warn">{no}.</p> : null}<div class="row"><Btn small kind="main" icon="radio" onClick={() => game.toggle('radio')}>{isNight(S) ? 'Sintonizar' : 'Abrir o rádio'}</Btn></div></>;
}

// ------------------------------------------------------------ dica na barra de obra
/** O que o lugar apontado oferece, para as obras que dependem dele. */
export function spotHint(type: BId, d: V3): { t: string; c?: string } | null {
  if (type === 'shieldTower') return shieldHint(d);
  const S = game.sim, g = BUILDINGS[type].gen ?? 0;
  if (type === 'wind' || type === 'windBig') { const v = windAt(S, d), f = farmAt(S, d, type); return { t: `${windName(v)}: média de ${num(windGuess(S, d, type), 1)} kW${f.near ? ', perto demais de outra turbina' : f.farm >= FARM.min ? `, parque de ${f.farm}` : ''}${reach(towersTo(S, d, type))}`, c: f.near ? 'var(--amber)' : windColor(v) }; }
  if (type === 'hydro' || type === 'waterWheel') { const q = waterGuess(S, type, d), f = type === 'hydro' ? fallNear(S, d) : null; return { t: `${f ? `${f.name}: ` : ''}${num(g * q.now, 1)} kW agora${q.full > q.now + 0.05 ? `, até ${num(g * q.full, 1)} com o rio cheio` : ''}${reach(towersTo(S, d, type))}`, c: q.now > 0.2 ? '#7fdcff' : 'var(--amber)' }; }
  if (type === 'hive') { const n = S.s.buildings.filter((b) => (b.type === 'field' || b.type === 'greenhouse') && meters(b.dir, d) < BUILDINGS.hive.pollen!).length; return { t: n ? `${n} ${n > 1 ? 'plantações' : 'plantação'} ao alcance das abelhas` : 'Nenhuma plantação ao alcance das abelhas', c: n ? '#ffc857' : 'var(--amber)' }; }
  if (type === 'field' || type === 'greenhouse') { const n = S.s.buildings.filter((b) => b.type === 'hive' && b.state === 'active' && meters(b.dir, d) < BUILDINGS.hive.pollen!).length; return n ? { t: 'Ao alcance das abelhas', c: '#ffc857' } : null; }
  if (type === 'cableStation') { const l = S.s.buildings.filter((b) => b.type === 'cableStation').map((b) => ({ b, m: meters(b.dir, d) })).sort((a, b) => a.m - b.m); if (!l.length) return { t: 'Primeira estação. A segunda pode ficar a até 130 m' }; const q = l[0]; return q.m > CABLE.max ? { t: `${num(q.m)} m da ${stationName(q.b)}: longe demais para ligar`, c: 'var(--amber)' } : q.m < 12 ? { t: 'Perto demais da outra estação', c: 'var(--amber)' } : { t: `${num(q.m)} m da ${stationName(q.b)}: dá para ligar`, c: 'var(--teal)' }; }
  return null;
}
export const techOf = (id: BId) => TECHS[BUILDINGS[id].tech!]?.name;
