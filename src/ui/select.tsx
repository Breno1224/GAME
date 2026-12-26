import { LibraryP } from './library';
import { RuinP } from './lens';
import { CentralP } from './central';
import { HomeRow, LivesP } from './homes';
import { TALL, TOWERS, floorCost } from '../data/floors';
import { addFloor, canTower, floorSway, floorsOf, whyNoFloor } from '../sim/systems/floors';
import { CityHallP, CivicTag } from './mayor';
import { CanoeP, GroveP, SoilP } from './waters';
import { whyNoPilot } from '../sim/systems/pilot';
import { game, type Who } from '../game/game';
import { BUILDINGS, RECIPES, levelPower, upgradeCost, type Recipe } from '../data/buildings';
import { RESOURCES, isFluid, type Bag, type ResId } from '../data/resources';
import { TECHS } from '../data/techs';
import { NEED_NAMES, SKILL_NAMES, type Building, type Colonist, type NeedKey, type SkillKey } from '../sim/state';
import { efficiency } from '../sim/systems/colonists';
import { bagKg, bagN, carryKg, NODE_NAME, NODE_YIELD, siteMissing } from '../sim/systems/jobs';
import { DEFAULT_LIMIT, demandOf, drillOut, outputCap, outputTotal, recipeTime } from '../sim/systems/production';
import { genOf } from '../sim/systems/power';
import { activateCore, CORE_REQ, whyNoCore } from '../sim/systems/environment';
import { IND } from '../data/indicators';
import { Bar, Btn, Empty, Thumb, cx } from './kit';
import { Cost, Ic, Portrait, Res } from './icons';
import { GrowBar } from './people';
import { angle } from '../core/math';
import { R } from '../sim/planet/planet';
import { CHILD, ELDER, STAGE } from '../data/people';
import { DISEASE, DISEASES } from '../data/diseases';
import { beds, bedsOf, expecting, haveChild, headcount, isAdult, isKid, person, stage, whyNoChild } from '../sim/systems/population';
import { studyTarget } from '../sim/systems/health';
import { STATUS, describe, effects, envFx, listed, num, recipeOf, span, taskText } from './text';
import { hue } from './hud';
import { BayP, DecorP, HarborP, ThingP } from './things';
import { PadP } from './orbit';
import { AntennaP, BeeLine, FieldP, HiveP, StationP, WaterP, WindP } from './works';
import { isTurbine } from '../sim/systems/wind';
import { FlagP } from './flag';
import { ShieldP } from './guard';
import { LookP, MuseumP } from './museum';
import { ages } from '../sim/systems/aging';
import { CARGO } from '../data/orbit';
import { RelayP } from './trade';
import { iceLock } from '../sim/systems/ice';
import { isDecor } from '../sim/systems/decor';
import { useState } from 'preact/hooks';
import { away } from '../sim/systems/orbit';
import { ageOf, isBday } from '../sim/systems/family';
import { grieving, lastYears } from '../sim/systems/life';
import { PostP } from './rescue';
import { AtelierP, BdayP, HallP, HurtBox, SoulP, WedP, anyone } from './folk';
import { NurseryP, SourceP } from './wild';
import { GarageP } from './roam';

/** As pessoas adultas mais próximas e livres, até cinco: mais gente só se atrapalha. */
const team = (at: { x: number; y: number; z: number }) => game.sim.adults.filter((c) => c.down <= 0 && !c.sick).sort((a, b) => +!!a.task?.order - +!!b.task?.order || angle(a.pos, at) - angle(b.pos, at)).slice(0, 5);
const E = <K extends string>(b: Partial<Record<K, number>>) => Object.entries(b) as [K, number][];
export function Selection() {
  const g = game, S = g.sim; if (g.mode || S.s.scene) return null;
  const b = S.b(g.building ?? undefined); if (b) return <Side><BuildingP b={b} /></Side>;
  if (g.multi.length) return <Side><Multi /></Side>; if (g.nodes.length) return <Side><Nodes /></Side>; if (g.poi) return <Side><Poi id={g.poi} /></Side>; if (g.thing && (g.thing.k === 'moon' || g.thing.k === 'comet' || g.thingDir(g.thing))) return <Side><ThingP t={g.thing} /></Side>;
  if (g.colonists.size) return <Side><Crew ids={[...g.colonists]} /></Side>; return null;
}
const close = () => { game.clearSel(); game.colonists.clear(); game.ui(); };
const Side = ({ children }: { children: preact.ComponentChildren }) => <aside class="side glass" aria-label="Seleção">{children}</aside>;
export const Head = ({ pic, title, sub, dir }: { pic: preact.ComponentChildren; title: string; sub: preact.ComponentChildren; dir?: { x: number; y: number; z: number } }) => <header class="shead">{pic}<div><h3>{title}</h3><p>{sub}</p></div><span>{dir && <Btn small icon="eye" kind="ghost" tip="Centralizar câmera (F)" onClick={() => game.focus(dir, 34)} />}<Btn small icon="x" kind="ghost" label="Fechar" onClick={close} /></span></header>;

// ------------------------------------------------------------ equipe
function Crew({ ids }: { ids: Who[] }) {
  const S = game.sim, cs = ids.map((i) => person(S, i)).filter((c): c is Colonist => !!c); if (!cs.length) return null; if (cs.length === 1) return <One c={cs[0]} />;
  const able = cs.filter((c) => S.canDo(c, 'move')); return <><header class="shead"><div><h3>{cs.length === 2 ? `${cs[0].name} e ${cs[1].name}` : `${cs.length} pessoas`}</h3><p>{able.length === cs.length ? 'Ordens valem para todos' : `${able.length} recebem ordens; as crianças só brincam`}</p></div><span><Btn small icon="x" kind="ghost" label="Fechar" onClick={close} /></span></header>
    <div class="list">{cs.map((c) => <button type="button" class="duo" key={c.id} onClick={() => game.selectColonist(c.id)}><Portrait c={c} s={cs.length > 6 ? 30 : 40} helmet={!S.helmetsOff} /><span><b>{c.name}</b><small>{taskText(S, c)}</small></span><em>{isKid(c) ? STAGE[stage(c)].name : `${num(efficiency(c) * 100)}%`}</em></button>)}</div>
    <div class="row"><Btn small icon="moon" onClick={() => { restAll(cs); }}>Descansar</Btn>{able.some((c) => c.task) && <Btn small icon="x" onClick={() => { for (const c of able) { c.queue = []; S.drop(c); } game.ui(); }}>Liberar das ordens</Btn>}</div><Hints both /></>;
}
/** Doentes vão para o laboratório médico; os demais, para a moradia mais próxima. */
function restAll(cs: Colonist[]) { const S = game.sim, homes = S.s.buildings.filter((b) => b.state === 'active' && BUILDINGS[b.type].rest); for (const c of cs) { const lab = c.sick ? S.active('medlab')[0] : undefined, h = lab ?? homes.filter((b) => b.type !== 'medlab').sort((a, b) => angle(a.dir, c.pos) - angle(b.dir, c.pos) + (BUILDINGS[b.type].rest! - BUILDINGS[a.type].rest!) * 0.05)[0]; if (h) S.order(c, { kind: 'care', b: h.id }); } game.ui(); }
const Hints = ({ both }: { both?: boolean }) => <p class="hints">Botão direito no terreno {both ? 'move o grupo' : 'move'}; sobre um recurso, coleta; sobre uma construção, trabalha nela. Shift enfileira.</p>;
const Kin = ({ c, t }: { c: Colonist; t?: string }) => <button type="button" class="kin" onClick={() => { game.selectColonist(c.id); game.focus(c.pos, 24); }} data-tip={`Ver ${c.name}`}><Portrait c={c} s={32} /><small>{t ?? c.name}</small></button>;
const Kins = ({ t, l }: { t: string; l: Colonist[] }) => (l.length ? <div class="kins"><span>{t}</span><div class="kinrow">{l.map((c) => <Kin key={c.id} c={c} />)}</div></div> : null);
type Tab = 'now' | 'soul' | 'kin';
const TABS: [Tab, string, string][] = [['now', 'Agora', 'target'], ['soul', 'Quem é', 'smile'], ['kin', 'Família', 'heart']];
function One({ c }: { c: Colonist }) {
  const S = game.sim, [tab, setTab] = useState<Tab>('now'), today = isBday(S, c), kg = bagKg(c.inv), max = carryKg(S, c), ef = efficiency(c), worst = (Object.keys(c.needs) as NeedKey[]).reduce((a, k) => (c.needs[k] < c.needs[a] ? k : a), 'food' as NeedKey), kid = isKid(c), adult = isAdult(c), imm = DISEASES.filter((d) => c.immune[d.id]), sick = c.sick && DISEASE[c.sick.id];
  return <><Head pic={<Portrait c={c} s={58} helmet={!S.helmetsOff} />} title={c.name} sub={<>{adult ? `${c.role}, ${ageOf(c)} anos` : STAGE[stage(c)].name}{today && <i class="bd"><Ic n="cake" s={13} /> faz aniversário hoje</i>}</>} dir={c.pos} />
    <div class="tabs" role="tablist">{TABS.map(([k, n, ic]) => <button type="button" role="tab" aria-selected={tab === k} key={k} class={cx(tab === k && 'on')} onClick={() => setTab(k)}><Ic n={ic} s={15} />{n}</button>)}</div>
    {tab === 'soul' && <SoulP c={c} />}{tab === 'kin' && <KinP c={c} />}{tab !== 'now' ? null : <>
    {c.crit && <div class="sickbox" style={{ '--c': '#ff7a6a' } as never}><b><Ic n="band" s={16} />Ferimento grave</b><p>{c.crit.held !== undefined ? 'O socorro chegou. Agora é levar para um leito.' : 'Precisa de alguém agora. Quem estiver mais perto já foi chamado.'}</p><div class="kv"><span>Tempo</span><Bar v={1 - c.crit.t / c.crit.dur} c="#ff7a6a" label="Tempo para socorrer" /><em>{span(c.crit.dur - c.crit.t)}</em></div></div>}
    {c.lost && <p class="why warn">Perdeu o caminho na tempestade e anda em círculos até alguém achar.</p>}{grieving(S, c) && <p class="why">Está de luto. Trabalha mais devagar, e tudo bem.</p>}{stage(c) === 'elder' && <p class="desc">{ELDER.desc}{lastYears(S, c) ? ' Está nos últimos anos: é bom ter gente por perto.' : ''}</p>}
    <CivicTag id={c.id} /><HurtBox c={c} rest={() => restAll([c])} />
    {stage(c) !== 'baby' && !game.walk && <Btn kind="main" icon="walk" disabled={!!whyNoPilot(c)} tip={whyNoPilot(c) ?? undefined} onClick={() => game.startWalk(c.id)}>Andar com {c.name}</Btn>}{stage(c) !== 'baby' && game.walk && game.walk.id !== c.id && <Btn icon="walk" disabled={!!whyNoPilot(c)} tip={whyNoPilot(c) ?? undefined} onClick={() => game.startWalk(c.id)}>Trocar para {c.name}</Btn>}
    {!adult && <><GrowBar c={c} /><p class="desc">{STAGE[stage(c)].desc}</p></>}
    {sick && <div class="sickbox" style={{ '--c': sick.color } as never}><b><Ic n="virus" s={16} />{sick.name}</b><p>{sick.desc}</p><div class="kv"><span>Recuperação</span><Bar v={c.sick!.t / c.sick!.dur} c={sick.color} label="Recuperação" /><em>{num((c.sick!.t / c.sick!.dur) * 100)}%</em></div><Btn small kind="main" icon="cross" onClick={() => restAll([c])}>Mandar se tratar</Btn></div>}
    <div class="kv"><span>Saúde</span><Bar v={c.health / 100} c={hue(c.health / 100)} label="Saúde" /><em>{num(c.health)}%</em>{!kid && <><span data-tip={sick ? `Reduzida por: ${sick.name}` : ef < 0.98 ? `Reduzida por: ${NEED_NAMES[worst].toLowerCase()} baixa` : 'Trabalhando em ritmo pleno'}>Eficiência</span><Bar v={ef} c="#6ff0d8" label="Eficiência" /><em>{num(ef * 100)}%</em></>}</div>
    <h4>Necessidades</h4><div class="kv">{(Object.keys(NEED_NAMES) as NeedKey[]).map((k) => <><span>{NEED_NAMES[k]}</span><Bar v={c.needs[k] / 100} c={hue(c.needs[k] / 70)} label={NEED_NAMES[k]} /><em>{num(c.needs[k])}%</em></>)}</div>
    <h4>Atividade</h4><div class="task now"><Ic n="play" s={13} fill />{taskText(S, c)}{c.task && !kid && <Btn small icon="x" kind="ghost" tip="Interromper tarefa" onClick={() => { S.drop(c); game.ui(); }} />}</div>
    {c.queue.map((t, i) => <div class="task" key={i}><em>{i + 1}</em>{describe(S, t)}<Btn small icon="up" kind="ghost" disabled={!i} tip="Fazer antes" onClick={() => { c.queue.splice(i - 1, 0, c.queue.splice(i, 1)[0]); game.ui(); }} /><Btn small icon="x" kind="ghost" tip="Remover da fila" onClick={() => { c.queue.splice(i, 1); game.ui(); }} /></div>)}
    <div class="row"><Btn small icon="moon" onClick={() => restAll([c])}>Descansar</Btn>{!kid && <Btn small icon="leaf" tip="Planta uma muda onde você clicar" onClick={() => { game.mode = { k: 'plant' }; game.ui(); }}>Plantar</Btn>}{!kid && <Btn small icon="sliders" onClick={() => game.toggle('work')}>Prioridades</Btn>}</div>
    <h4>Imunidade</h4>{imm.length ? <p class="tags">{imm.map((d) => <i key={d.id}>{d.name}: {c.immune[d.id] === 'born' ? 'de nascença' : 'vacina'}</i>)}</p> : <Empty>Nenhuma ainda</Empty>}
    {(!kid || bagN(c.inv) > 0) && <><h4>Inventário <em>{num(kg, 1)} / {num(max)} kg</em></h4>{bagN(c.inv) ? <div class="slots">{E<ResId>(c.inv).filter(([, n]) => n > 0).map(([r, n]) => <span key={r} class="slot" data-tip={`${RESOURCES[r].name}\n${num(n * RESOURCES[r].kg, 1)} kg`}><Res id={r} s={26} /><b>{num(n)}</b></span>)}</div> : <Empty>Mãos livres</Empty>}</>}
    {!kid && <><h4>Habilidades</h4><div class="skills">{(Object.keys(SKILL_NAMES) as SkillKey[]).map((k) => { const l = S.skillLevel(c, k); return <span key={k} data-tip={`Velocidade ${num(S.skill(c, k) * 100)}%`}>{SKILL_NAMES[k]}<i>{[1, 2, 3, 4, 5].map((n) => <u key={n} class={n <= l ? 'on' : ''} />)}</i></span>; })}</div><Hints /></>}</>}</>;
}
/** Aniversário, par, filhos e casamento. */
function KinP({ c }: { c: Colonist }) {
  const S = game.sim, adult = isAdult(c), mate = anyone(c.partner), par = (c.parents ?? []).map((p) => anyone(p)).filter((x): x is Colonist => !!x), kids = [...S.s.colonists, ...away(S)].filter((x) => x.parents?.includes(c.id)), wait = expecting(S, c), no = whyNoChild(S, c);
  return <><BdayP c={c} />
    <h4>Família</h4>{mate || par.length || kids.length ? <><Kins t="Par" l={mate ? [mate] : []} /><Kins t="Nasceu de" l={par} /><Kins t={kids.length > 1 ? 'Filhos' : 'Filho'} l={kids} /></> : <Empty>{adult ? 'Ainda sem família aqui' : ''}</Empty>}
    {adult && (wait ? <><p class="line"><span><Ic n="baby" s={15} /> Bebê a caminho</span><b>{span(CHILD.wait - wait.t)}</b></p><Bar v={wait.t / CHILD.wait} c="#ff9cc2" label="Espera" /></> : mate ? <div class="row"><Btn small kind={no ? undefined : 'main'} icon="baby" disabled={!!no} tip={no} onClick={() => { haveChild(S, c); game.ui(); }}>Ter um filho <Cost bag={CHILD.cost} stock={S.s.stock} s={14} /></Btn>{no && <small class="lim">{no}</small>}</div> : <div class="row"><Btn small icon="heart" onClick={() => game.toggle('people')}>Formar família</Btn></div>)}
    <LivesP c={c} />{mate && adult && <WedP c={c} />}{c.moonborn && <p class="tags"><i><Ic n="moon" s={13} /> Nasceu na lua</i></p>}
    <div class="row"><Btn small icon="tree" onClick={() => { game.focusWho = c.id; game.toggle('tree'); }}>Árvore da família</Btn><Btn small icon="cake" onClick={() => game.toggle('family')}>Álbum</Btn>{stage(c) !== 'baby' && <Btn small icon="shirt" onClick={() => { game.focusWho = c.id; game.toggle('wear'); }}>Roupas</Btn>}</div></>;
}
/** Quem mora aqui e o que ainda cabe. */
function HomeP({ b }: { b: Building }) {
  const S = game.sim, d = BUILDINGS[b.type], inn = S.s.colonists.filter((c) => c.inside > 0 && c.task?.b === b.id), total = beds(S), hc = headcount(S);
  return <><p class="line"><span>Camas aqui</span><b>{bedsOf(b)}</b></p><p class="line"><span>Camas ocupadas na colônia</span><b class={hc >= total ? 'bad' : ''}>{hc} de {total}</b></p>{inn.length > 0 && <div class="kinrow">{inn.map((c) => <Kin key={c.id} c={c} t={c.sick ? 'Em repouso' : 'Descansando'} />)}</div>}<HomeRow b={b} /><div class="row"><Btn small icon="users" onClick={() => game.toggle('people')}>População</Btn></div></>;
}
function MedP({ b }: { b: Building }) {
  const S = game.sim, id = studyTarget(S), H = S.s.health, who = S.s.colonists.filter((c) => c.task?.kind === 'study' && c.task.b === b.id), inn = S.s.colonists.filter((c) => c.inside > 0 && c.task?.b === b.id && c.task.kind === 'care');
  return <>{id ? <><h4>Estudo</h4><div class="kv"><span>{DISEASE[id].name}</span><Bar v={H.dis[id].study} c="#8f7bff" label="Estudo" /><em>{num(H.dis[id].study * 100)}%</em></div><p class="mut">{who.length ? `${listed(who.map((c) => c.name))} na bancada` : 'Ninguém na bancada agora'}</p><div class="row"><Btn small icon="lab" onClick={() => { for (const c of game.workers(b.dir)) S.order(c, { kind: 'study', b: b.id }); game.ui(); }}>Mandar estudar</Btn></div></> : <p class="mut">{DISEASES.some((d) => H.dis[d.id].seen) ? 'Todas as doenças conhecidas já foram estudadas.' : 'Nenhuma doença registrada. Quando alguém adoecer, o estudo começa aqui.'}</p>}
    {inn.length > 0 && <><h4>Em tratamento</h4><div class="kinrow">{inn.map((c) => <Kin key={c.id} c={c} t={c.sick ? `${num((c.sick.t / c.sick.dur) * 100)}%` : 'Repouso'} />)}</div></>}<div class="row"><Btn small icon="cross" onClick={() => game.toggle('health')}>Doenças e vacinas</Btn></div></>;
}

// ------------------------------------------------------------ construções
export const IO = ({ bag, cap }: { bag: Bag; cap?: number }) => <span class="io">{E<ResId>(bag).filter(([, n]) => n > 0.05).map(([r, n]) => <span key={r} data-tip={RESOURCES[r].name}><Res id={r} s={18} />{num(n)}</span>)}{!bagN(bag) && <em>vazio</em>}{cap !== undefined && <em>de {num(cap)}</em>}</span>;
function RecipeRow({ b, r }: { b: Building; r: Recipe }) {
  const S = game.sim, on = b.recipe === r.id, k = 60 / recipeTime(S, b, r), outs = b.type === 'drill' ? Object.fromEntries(drillOut(S, b).map((x) => [x, Object.values(r.out)[0] ?? 1])) as Bag : r.out;
  return <button type="button" class={cx('recipe', on && 'on')} onClick={() => { S.setRecipe(b, r.id); game.ui(); }} aria-pressed={on}><b>{r.name}</b><span><Cost bag={r.in} s={16} />{bagN(r.in) > 0 && bagN(outs) > 0 && <Ic n="chev" s={12} />}<Cost bag={outs} s={16} />{r.vaccine && <i class="fx">{r.doses} doses</i>}{envFx(r.env, S.speedOf(b)).map((x) => <i key={x.key} class="fx">{x.text}</i>)}</span><em>{bagN(outs) > 0 ? `${num(bagN(outs) * k, 1)}/min` : span(recipeTime(S, b, r))}</em></button>;
}
function BuildingP({ b }: { b: Building }) {
  const S = game.sim, d = BUILDINGS[b.type], st = STATUS[b.status], rc = recipeOf(b), site = b.state === 'site', net = S.nets[b.net], gen = genOf(S, b), use = demandOf(S, b), up = S.canUpgrade(b), recs = S.recipesOf(b.type), locked = (d.recipes ?? []).filter((r) => !recs.includes(r)), links = S.s.links.filter((l) => l.from === b.id || l.to === b.id);
  const why = b.status === 'cond' && b.type === 'planetCore' ? whyNoCore(S) : b.status === 'cond' && rc?.minHydro ? `Precisa de hidrosfera ${rc.minHydro}%` : b.status === 'noInput' && rc ? `Falta: ${E<ResId>(rc.in).filter(([r, n]) => (b.in[r] ?? 0) < n).map(([r]) => RESOURCES[r].name.toLowerCase()).join(', ')}` : st.help;
  return <><Head pic={<Thumb id={b.type} s={62} />} title={d.name} sub={<><span class={cx('st', st.c)}><Ic n={st.icon} s={13} />{b.up ? (b.up.cargo ? 'Montando foguete' : b.up.floor ? 'Ganhando um andar' : 'Em melhoria') : st.t}</span>{(d.maxLevel ?? 3) > 1 && !site && <> Nível {b.level}{b.floors ? `, ${b.floors + 1} andares` : ''}</>}</>} dir={b.dir} />
    {why && (st.c === 'warn' || st.c === 'bad') && <p class={cx('why', st.c)}>{why}</p>}<p class="desc">{d.desc}</p>
    {(site || (b.up && !b.up.cargo)) && <SiteP b={b} />}
    {!site && <>
      <div class="kv"><span>Estrutura</span><Bar v={b.hp / 100} c={hue(b.hp / 100)} label="Estrutura" /><em>{num(b.hp)}%</em>{d.storeKJ && net ? <><span>Carga da rede</span><Bar v={net.stored / Math.max(1, net.cap)} c="#ffd166" label="Carga" /><em>{num(net.stored)} kJ</em></> : null}</div>
      {(d.use || d.gen) && <div class="stats">{d.gen ? <span><Ic n="bolt" s={15} />Gera <b>{num(gen, 1)} kW</b></span> : <span><Ic n="bolt" s={15} />Consome <b>{num(use, 1)} kW</b><small>máx. {num((d.use ?? 0) * levelPower(b.level), 1)}</small></span>}{net ? <span>Rede <b>{num(net.supply)} / {num(net.demand)} kW</b></span> : <span class="bad">Fora da rede</span>}</div>}
      {d.fuel && <p class="line"><span>Combustível</span><IO bag={b.in} /></p>}
      {d.beds && <HomeP b={b} />}{b.type === 'medlab' && <MedP b={b} />}{b.type === 'command' && b.state === 'active' && <CentralP b={b} />}{b.type === 'rescuePost' && <PostP />}{b.type === 'library' && b.state === 'active' && <LibraryP b={b} />}{b.type === 'harbor' && <HarborP b={b} />}{b.type === 'robotBay' && <BayP />}{isDecor(b.type) && <DecorP />}{b.type === 'launchPad' && <PadP />}{b.type === 'museum' && <MuseumP />}{isTurbine(b.type) && <WindP b={b} />}{(b.type === 'hydro' || b.type === 'waterWheel') && <WaterP b={b} />}{b.type === 'hive' && <HiveP b={b} />}{b.type === 'shieldTower' && b.state === 'active' && <ShieldP b={b} />}{b.type === 'balloonPad' && <FieldP b={b} />}{b.type === 'cableStation' && <StationP b={b} />}{b.type === 'antenna' && <AntennaP />}{b.type === 'banner' && <FlagP />}{b.type === 'relay' && <RelayP />}{b.type === 'atelier' && <AtelierP />}{b.type === 'viveiro' && <NurseryP />}{b.type === 'garage' && <GarageP />}{b.type === 'hall' && <HallP />}{b.type === 'cityhall' && <CityHallP />}{b.type === 'mangrove' && b.state === 'active' && <GroveP b={b} />}{b.type === 'canoeDock' && b.state === 'active' && <CanoeP />}{(b.type === 'geyserPlant' || b.type === 'bath') && <SourceP b={b} />}{b.type === 'observatory' && <div class="row"><Btn small kind="main" icon="telescope" onClick={() => game.toggle('sky')}>Olhar o céu</Btn></div>}
      {b.type === 'planetCore' && <CoreP />}
      {recs.length > 0 && b.type !== 'planetCore' && <><h4>{b.type === 'medlab' ? 'Vacinas' : recs.length > 1 ? 'Produção' : 'Processo'}</h4><div class="recipes">{recs.map((r) => <RecipeRow key={r.id} b={b} r={r} />)}{locked.map((r) => <div key={r.id} class="recipe lock"><b>{r.name}</b><em><Ic n="lock" s={12} />{r.tech ? TECHS[r.tech].name : ''}</em></div>)}</div>
        {rc && b.type !== 'field' && <div class="kv"><span>Ciclo</span><Bar v={b.busy ? b.cycle : 0} c="#6ff0d8" label="Ciclo" /><em>{num(b.run * 100)}%</em></div>}
        {b.type === 'field' && <p class="line"><span>Cultivo</span><b>{b.stage === 'ready' ? 'Pronto para colher' : b.stage === 'growing' ? `Crescendo ${num(b.cycle * 100)}%` : 'Vazio, aguardando semeadura'}</b></p>}{(b.type === 'field' || b.type === 'greenhouse') && <BeeLine b={b} />}{b.type === 'field' && b.state === 'active' && <SoilP b={b} />}
        {rc && bagN(rc.in) > 0 && <p class="line"><span>Entrada</span><IO bag={b.in} /></p>}{(rc && (bagN(rc.out) > 0 || b.type === 'drill')) && <p class="line"><span>Saída</span><IO bag={b.out} cap={outputCap(b)} /></p>}</>}
      {rc && DEFAULT_LIMIT[b.type] !== undefined && <div class="line"><span data-tip="A máquina para quando o estoque da colônia chega a este número. Zero desliga o limite.">Parar em estoque de</span><Stepper v={b.limit} step={10} max={990} set={(n) => { b.limit = n; }} zero="sem limite" /></div>}
      {(rc || d.use || d.gen) && b.type !== 'planetCore' && <div class="line"><span>Prioridade</span><div class="seg">{([1, 2, 3] as const).map((p) => <Btn small key={p} on={b.prio === p} tip={['Última a receber energia e insumos', 'Normal', 'Primeira a receber energia e insumos'][p - 1]} onClick={() => { b.prio = p; game.ui(); }}>{['Baixa', 'Normal', 'Alta'][p - 1]}</Btn>)}</div></div>}
      {effects(b.type).length > 0 && <p class="tags">{effects(b.type).map((e) => <i key={e}>{e}</i>)}</p>}
      {(S.s.techs.includes('conveyors') || S.s.techs.includes('piping')) && (rc || d.cap || d.capFluid || d.fuel) && <><h4>Transporte automático</h4>{links.map((l) => { const out = l.from === b.id, o = S.b(out ? l.to : l.from); return <div class="task" key={l.id}><Ic n={l.kind} s={15} />{out ? 'Envia para' : 'Recebe de'} {o ? BUILDINGS[o.type].name : '?'}<Btn small icon="x" kind="ghost" tip="Remover ligação" onClick={() => { S.unlink(l); game.ui(); }} /></div>; })}<div class="row">{S.tech('conveyors') && <Btn small icon="belt" onClick={() => game.startLink('belt', b.id)}>Ligar esteira</Btn>}{S.tech('piping') && <Btn small icon="pipe" onClick={() => game.startLink('pipe', b.id)}>Ligar tubulação</Btn>}</div></>}
      {canTower(b) && <TowerP b={b} />}{ages(b) && b.look !== undefined && <LookP b={b} />}
      <div class="row foot">{(rc || d.use || d.gen) && b.type !== 'planetCore' && <Btn small icon={b.paused ? 'play' : 'pause'} on={b.paused} onClick={() => { b.paused = !b.paused; game.ui(); }}>{b.paused ? 'Retomar' : 'Pausar'}</Btn>}{b.hp < 95 && <Btn small icon="wrench" onClick={() => game.orderBuilding(b, game.workers(b.dir))}>Reparar</Btn>}{rc?.manual && <Btn small icon="hand" onClick={() => game.orderBuilding(b, game.workers(b.dir))}>Mandar alguém</Btn>}
        {(d.maxLevel ?? 3) > 1 && !b.up && b.level < (d.maxLevel ?? 3) && <Btn small icon="up" kind="main" disabled={!!up} tip={up ?? `Nível ${b.level + 1}: 50% mais rápida, 30% mais consumo`} onClick={() => { S.upgrade(b); game.ui(); }}>Melhorar <Cost bag={upgradeCost(d, b.level)} stock={S.s.stock} s={14} /></Btn>}</div></>}
    {!d.noBuild && <Btn small kind="danger" icon="trash" tip="Devolve 60% dos materiais" onClick={() => { game.confirm = { text: `Demolir ${d.name}?`, yes: 'Demolir', act: () => { S.demolish(b); game.clearSel(); } }; game.ui(); }}>{site ? 'Cancelar obra' : 'Demolir'}</Btn>}</>;
}
/** Empilhar andares: o que muda, o que custa e quanto chão se economizou. */
function TowerP({ b }: { b: Building }) {
  const S = game.sim, T = TOWERS[b.type]!, n = floorsOf(b), w = whyNoFloor(S, b), r = BUILDINGS[b.type].radius; if (!S.tech('highrise') && !n) return null; return <div class="tower"><svg viewBox="0 0 54 74" width="54" height="74" aria-hidden="true">{[0, 1, 2, 3].map((i) => <rect key={i} x="9" y={56 - i * 14} width="36" height="12" rx="2" fill={i <= n ? '#e8dcc2' : 'none'} stroke={i <= n ? '#e8dcc2' : 'rgba(255,255,255,.3)'} stroke-dasharray={i <= n ? undefined : '3 3'} />)}{[0, 1, 2, 3].filter((i) => i <= n).map((i) => <g key={i} fill="#ffb95c"><rect x="14" y={59 - i * 14} width="6" height="6" /><rect x="24" y={59 - i * 14} width="6" height="6" /><rect x="34" y={59 - i * 14} width="6" height="6" /></g>)}<path d="M3 70h48" stroke="#8fae6c" stroke-width="3" /></svg>
    <div><h4>Andares <em>{n + 1} de {TALL.max + 1}</em></h4><p>{T.say} Cada andar: mais {T.gain}.</p>{n > 0 && <small class="mut">{num(n * Math.PI * r * r)} m² de chão poupados. Fora da cúpula, tempestades estragam {num((floorSway(b) - 1) * 100)}% mais.</small>}{n < TALL.max && !b.up && <div class="row"><Btn small icon="floors" kind="main" disabled={!!w} onClick={() => { if (addFloor(S, b)) game.chime('order'); game.ui(); }}>Mais um andar</Btn><Cost bag={floorCost(n)} stock={S.s.stock} s={14} /></div>}{w && n < TALL.max && !b.up && <small class="lim">{w}</small>}</div></div>;
}
function SiteP({ b }: { b: Building }) {
  const S = game.sim, s = b.state === 'site' ? b : b.up!, miss = siteMissing(S, b), lack = E<ResId>(miss).filter(([r, n]) => S.s.stock[r] < n); return <div class="site"><h4>{b.up?.floor ? `Andar ${(b.floors ?? 0) + 2}` : b.up ? `Melhoria para o nível ${b.level + 1}` : 'Obra'}</h4>{E<ResId>(s.cost).map(([r, n]) => <div class="kv" key={r}><span><Res id={r} s={17} /> {RESOURCES[r].name}</span><Bar v={(s.got[r] ?? 0) / n} c="#ffb648" label={RESOURCES[r].name} /><em>{num(s.got[r] ?? 0)}/{num(n)}</em></div>)}<div class="kv"><span>Trabalho</span><Bar v={s.progress} c="#6ff0d8" label="Trabalho" /><em>{num(s.progress * 100)}%</em></div>
    {lack.length > 0 && <p class="why warn">Faltam no estoque: {lack.map(([r, n]) => `${num(Math.ceil(n - S.s.stock[r]))} ${RESOURCES[r].name.toLowerCase()}`).join(', ')}</p>}
    <div class="row"><Btn small kind="main" icon="users" onClick={() => { game.orderBuilding(b, team(b.dir)); game.ui(); }}>Chamar equipe</Btn>{lack.length > 0 && <Btn small icon="target" tip="Define metas de estoque para o que falta" onClick={() => { for (const [r, n] of lack) S.s.targets[r] = Math.max(S.s.targets[r] ?? 0, Math.ceil(n)); game.note('Metas de estoque ajustadas para esta obra'); }}>Pedir o que falta</Btn>}</div></div>;
}
function CoreP() {
  const S = game.sim, why = whyNoCore(S); if (S.s.core.on) return <div class="kv"><span>Sincronização</span><Bar v={S.s.core.wave} c="#6ff0d8" label="Sincronização" /><em>{num(S.s.core.wave * 100)}%</em></div>;
  return <><h4>Condições de sincronização</h4><div class="kv">{CORE_REQ.map((r) => { const v = S.s.env[r.key]; return <><span>{IND[r.key].name}</span><Bar v={v / r.min} c={v >= r.min ? '#6ff0d8' : '#ffb648'} label={IND[r.key].name} /><em>{num(v)}/{r.min}%</em></>; })}</div>{why && <p class="why warn">{why}</p>}<Btn kind="main" icon="planet" disabled={!!why} onClick={() => { game.confirm = { text: 'Sincronizar o Núcleo com o planeta? A partir daqui não há volta.', yes: 'Sincronizar', act: () => activateCore(S) }; game.ui(); }}>Iniciar sincronização</Btn></>;
}
export function Stepper({ v, set, step = 1, max = 999, zero }: { v: number; set: (n: number) => void; step?: number; max?: number; zero?: string }) { const go = (n: number) => { set(Math.max(0, Math.min(max, n))); game.ui(); }; return <div class="stepper"><Btn small icon="minus" label="Diminuir" onClick={() => go(v - step)} /><b>{v ? num(v) : zero ?? '0'}</b><Btn small icon="plus" label="Aumentar" onClick={() => go(v + step)} /></div>; }

function Multi() {
  const S = game.sim, bs = game.multi.map((i) => S.b(i)).filter((b): b is Building => !!b), mach = bs.filter((b) => b.state === 'active' && (b.recipe || BUILDINGS[b.type].use)); return <><header class="shead"><div><h3>{bs.length} construções</h3><p>{mach.length} máquinas</p></div><span><Btn small icon="x" kind="ghost" label="Fechar" onClick={close} /></span></header>
    <div class="list">{bs.map((b) => <button type="button" class="task" key={b.id} onClick={() => game.selectBuilding(b.id)}><i class={cx('dotc', STATUS[b.status].c)} />{BUILDINGS[b.type].name}<em>{STATUS[b.status].t}</em></button>)}</div>
    <div class="row"><Btn small icon="pause" onClick={() => { mach.forEach((b) => { b.paused = true; }); game.ui(); }}>Pausar todas</Btn><Btn small icon="play" onClick={() => { mach.forEach((b) => { b.paused = false; }); game.ui(); }}>Retomar todas</Btn></div></>;
}

// ------------------------------------------------------------ jazidas e locais
function Nodes() {
  const S = game.sim, ids = game.nodes.filter((i) => S.s.nodes[i].amount > 0), ns = ids.map((i) => S.s.nodes[i]); if (!ns.length) return <><Head pic={null} title="Recurso esgotado" sub="Selecione outro" /></>; const one = ns.length === 1 ? ns[0] : null, all = ns.every((n) => n.marked), sum: Bag = {}; for (const n of ns) { const r = NODE_YIELD[n.type][0]; sum[r] = (sum[r] ?? 0) + n.amount; }
  return <><Head pic={<span class="npic"><Res id={NODE_YIELD[ns[0].type][0]} s={44} /></span>} title={one ? NODE_NAME[one.type] : `${ns.length} recursos`} sub={one ? `Restam ${num(one.amount)} de ${num(one.max)}` : 'Seleção múltipla'} dir={ns[0].dir} />
    {one && <Bar v={one.amount / one.max} c={RESOURCES[NODE_YIELD[one.type][0]].color} label="Quantidade" />}<div class="slots">{E<ResId>(sum).map(([r, n]) => <span class="slot" key={r} data-tip={RESOURCES[r].desc}><Res id={r} s={26} /><b>{num(n)}</b></span>)}</div>{one && <p class="desc">{[...new Set(NODE_YIELD[one.type])].map((r) => RESOURCES[r].name).join(', ')}. {RESOURCES[NODE_YIELD[one.type][0]].desc}</p>}
    <div class="row"><Btn small kind="main" icon="hand" onClick={() => game.gather(ids, game.colonists.size ? game.workers() : team(ns[0].dir))}>Coletar agora</Btn><Btn small icon="flag" on={all} tip="A equipe coleta sozinha quando estiver livre" onClick={() => game.mark(ids, !all)}>{all ? 'Desmarcar' : 'Marcar para coleta'}</Btn></div>
    {one && ['iron', 'copper', 'aluminum', 'silicon', 'coal', 'sand', 'soil', 'rock', 'crystal'].includes(one.type) && <p class="hints">{S.unlocked('drill') ? 'Uma perfuratriz sobre a jazida extrai sozinha.' : 'A tecnologia Mineração automática permite instalar uma perfuratriz aqui.'}</p>}</>;
}
function Poi({ id }: { id: string }) {
  const S = game.sim, p = S.planet.pois.find((q) => q.def.id === id)!, st = S.s.pois[id], ice = st === 'done' ? null : iceLock(S, id), fire = S.s.buildings.find((b) => b.type === 'brazier' && angle(b.dir, p.dir) * R < 20), going = S.s.colonists.filter((c) => c.task?.poi === id || c.queue.some((t) => t.poi === id));
  return <><Head pic={<span class="npic"><Ic n={st === 'done' ? 'check' : 'target'} s={34} /></span>} title={st === 'signal' ? 'Sinal desconhecido' : p.def.name} sub={st === 'done' ? 'Explorado' : st === 'known' ? 'Localizado, ainda não explorado' : 'Origem não identificada'} dir={p.dir} />
    {st === 'done' ? <>{S.s.logs.filter((l) => l.poi === id).map((l) => <blockquote key={l.title}><b>{l.title}</b><small>{l.author}</small><p>{l.text}</p></blockquote>)}<RuinP id={id} /></> : <><p class="desc">{st === 'signal' ? 'Uma transmissão fraca se repete neste ponto. Alguém precisa ir até lá.' : 'Pode conter registros, peças e projetos de tecnologia.'}</p>{ice && <><p class="why warn">{ice}</p>{fire ? <p class="why">{fire.state === 'site' ? 'Braseiro em obra ao lado do local.' : (fire.warm ?? 0) > 0.05 ? 'O braseiro ao lado está derretendo o gelo. Falta pouco.' : 'Há um braseiro ao lado: falta abastecer com madeira ou carvão.'}</p> : <div class="row"><Btn small kind="main" icon="fire" onClick={() => { game.startBuild('brazier'); game.focus(p.dir, 46); }}>Acender um braseiro aqui</Btn></div>}</>}{p.def.hazard ? <p class="why warn">Área perigosa: quem entra perde saúde enquanto investiga.</p> : null}<p class="line"><span>Tempo no local</span><b>{span(p.def.time)}</b></p>
      {ice ? null : going.length ? <p class="why">{listed(going.map((c) => c.name))} a caminho</p> : <div class="row">{(game.colonists.size ? game.workers() : team(p.dir)).slice(0, 4).map((c) => <Btn small key={c.id} kind="main" icon="flag" disabled={c.down > 0} onClick={() => game.explore(id, [c])}>Enviar {c.name}</Btn>)}</div>}</>}</>;
}
