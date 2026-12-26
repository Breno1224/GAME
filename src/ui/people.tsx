import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { CHILD, GROW, INHERIT, PEOPLE, POP_MAX, RECRUITS, RECRUIT_COST, STAGE, STAGES, TRAVEL } from '../data/people';
import { DISEASE, DISEASES } from '../data/diseases';
import type { Colonist } from '../sim/state';
import { beds, bornChance, eats, expecting, haveChild, headcount, isAdult, pair, person, recruit, split, stage, whyNoChild, whyNoPair, whyNoRecruit } from '../sim/systems/population';
import { ageOf } from '../sim/systems/family';
import { callVaccine, lacks, riskOf, studied, studyTarget } from '../sim/systems/health';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Cost, Ic, Portrait, Res } from './icons';
import { listed, num, span, taskText } from './text';
import { hue } from './hud';

const shut = () => { game.panel = null; game.ui(); };
const see = (c: Colonist) => { game.panel = null; game.selectColonist(c.id); game.focus(c.pos, 24); };
const build = (id: 'home' | 'medlab') => { game.focusBuild = id; game.panel = null; game.toggle('build'); };
/** Tempo até a próxima fase, em minutos redondos. */
export const nextStage = (c: Colonist) => { const next = STAGES[STAGES.indexOf(STAGE[stage(c)]) + 1], t = next.from - c.grow; return `${next.name.toLowerCase()} em ${t > 60 ? Math.ceil(t / 60) + ' min' : span(t)}`; };
export const ageText = (c: Colonist) => (isAdult(c) ? c.role : `${STAGE[stage(c)].name}, ${nextStage(c)}`);
/** Barra do nascimento à vida adulta, com as quatro fases marcadas. */
export function GrowBar({ c }: { c: Colonist }) {
  const k = Math.min(1, c.grow / GROW); return <div class="grow" data-tip={`${STAGE[stage(c)].desc}\nVida adulta em ${span(GROW - c.grow)}`}><div><i style={{ width: `${k * 100}%` }} />{STAGES.slice(1, 3).map((s) => <b key={s.id} style={{ left: `${(s.from / GROW) * 100}%` }} />)}</div><p>{STAGES.map((s) => <span key={s.id} class={s.id === stage(c) ? 'on' : ''}>{s.id === 'adult' ? 'Adulto' : s.name}</span>)}</p></div>;
}
const Mini = ({ c, on, click, note }: { c: Colonist; on?: boolean; click?: () => void; note?: string }) => <button type="button" class={cx('mini', on && 'on', !!c.sick && 'ill')} onClick={click ?? (() => see(c))} data-tip={`${c.name}: ${ageText(c)}${c.sick ? `\n${DISEASE[c.sick.id].name}` : ''}${note ? '\n' + note : ''}`}><Portrait c={c} s={38} /><span><b>{c.name}</b><small>{c.sick ? DISEASE[c.sick.id].name : isAdult(c) ? c.role : STAGE[stage(c)].name}</small></span>{c.sick && <Ic n="cross" s={13} />}</button>;

/** Quanto a colônia consome por minuto, em unidades. */
function appetite() { const S = game.sim, k = S.def.needsRate * S.s.colonists.reduce((a, c) => a + eats(c), 0); return { food: (100 / 17 / 13) * k, water: (100 / 11.5 / 14) * k }; }

function Recruit({ id }: { id: string }) {
  const S = game.sim, d = PEOPLE[id], here = person(S, id), way = S.s.pop.arrivals.find((a) => a.id === id), why = whyNoRecruit(S, id);
  return <article class="rec"><Portrait who={id} s={64} helmet /><div><b>{d.name}</b><small>{d.role}</small><p>{d.about}</p>
    {here ? <span class="st ok"><Ic n="check" s={14} />Na colônia</span> : way ? <><span class="st build">{way.eta > 6 ? `Pousa em ${span(way.eta)}` : 'Pousando agora'}</span><Bar v={1 - way.eta / TRAVEL} c="#ffb648" h={5} label="Viagem" /></> : <><Btn kind={why ? undefined : 'main'} small icon="users" disabled={!!why} tip={why ?? `Chega em ${TRAVEL} segundos em um módulo de descida`} onClick={() => { recruit(S, id); game.ui(); }}>Trazer {d.name} <Cost bag={RECRUIT_COST} stock={S.s.stock} s={14} /></Btn>{why && <small class="lim">{why}</small>}</>}</div></article>;
}
function Family({ a, b }: { a: Colonist; b: Colonist }) {
  const S = game.sim, e = expecting(S, a), why = whyNoChild(S, a), kids = S.s.colonists.filter((c) => c.parents?.includes(a.id) || c.parents?.includes(b.id)), im = DISEASES.map((d) => ({ d, p: bornChance(a, b, d.id) })).filter((x) => x.p > 0);
  return <article class="fam"><header><Portrait c={a} s={44} /><Ic n="heart" s={18} fill /><Portrait c={b} s={44} /><div><b>{a.name} e {b.name}</b><small>{kids.length ? `${kids.length} ${kids.length === 1 ? 'filho' : 'filhos'}` : 'Ainda sem filhos'}</small></div><Btn small icon="x" kind="ghost" tip="Desfazer a família" disabled={!!e} onClick={() => { game.confirm = { text: `${a.name} e ${b.name} deixam de formar uma família?`, yes: 'Desfazer', act: () => split(S, a) }; game.ui(); }} /></header>
    {kids.length > 0 && <div class="kids">{kids.map((k) => <button type="button" key={k.id} onClick={() => see(k)} data-tip={`${k.name}: ${ageText(k)}`}><Portrait c={k} s={30} /></button>)}</div>}
    {e ? <><p class="line"><span><Ic n="baby" s={15} /> Bebê a caminho</span><b>{span(CHILD.wait - e.t)}</b></p><Bar v={e.t / CHILD.wait} c="#ff9cc2" h={6} label="Espera" /></> : <><Btn kind={why ? undefined : 'main'} small icon="baby" disabled={!!why} tip={why ?? `Nasce em ${span(CHILD.wait)}`} onClick={() => { haveChild(S, a); game.ui(); }}>Ter um filho <Cost bag={CHILD.cost} stock={S.s.stock} s={14} /></Btn>{why && <small class="lim">{why}</small>}</>}
    {im.length > 0 && <p class="tags">{im.map(({ d, p }) => <i key={d.id} data-tip="Chance de um bebê deste casal nascer imune">{d.name}: {num(p * 100)}% imune</i>)}</p>}</article>;
}
export function People() {
  const S = game.sim, s = S.s, [pick, setPick] = useState<string[]>([]), [flt, setF] = useState<'all' | 'adult' | 'kid' | 'sick'>('all'), n = s.colonists.length, bd = beds(S), hc = headcount(S), ap = appetite();
  const fams = s.colonists.filter((c) => c.partner && c.id < c.partner).map((c) => [c, person(S, c.partner)!] as const).filter(([, b]) => b), single = s.colonists.filter((c) => isAdult(c) && !c.partner), [pa, pb] = pick.map((i) => person(S, i)), why = pa && pb ? whyNoPair(S, pa, pb) : 'Escolha duas pessoas';
  const count = Object.fromEntries([...STAGES.map((x) => x.id), 'elder' as const].map((id) => [id, s.colonists.filter((c) => stage(c) === id).length])), list = s.colonists.filter((c) => flt === 'all' || (flt === 'adult' ? isAdult(c) : flt === 'kid' ? !isAdult(c) : !!c.sick)), lasts = (k: 'food' | 'water') => (ap[k] > 0 ? s.stock[k] / ap[k] : 0);
  return <Modal wide title="População" sub={([['adult', 'pessoa adulta', 'pessoas adultas'], ['elder', 'pessoa idosa', 'pessoas idosas'], ['teen', 'adolescente', 'adolescentes'], ['child', 'criança', 'crianças'], ['baby', 'bebê', 'bebês']] as const).filter(([k]) => count[k]).map(([k, a, b]) => `${count[k]} ${count[k] === 1 ? a : b}`).join(', ')} onClose={shut} extra={<><Btn icon="tree" onClick={() => game.toggle('tree')}>Gerações</Btn><Btn icon="cross" onClick={() => game.toggle('health')}>Saúde</Btn></>}>
    <div class="pstat"><div><span>Civilização</span><b>{n}<em>/{POP_MAX}</em></b><Bar v={n / POP_MAX} label="População" /></div><div><span>Camas</span><b class={hc >= bd ? 'bad' : ''}>{hc}<em>/{bd}</em></b><Bar v={hc / Math.max(1, bd)} c={hc >= bd ? '#ff6a55' : '#b39bff'} label="Camas" /></div>
      {(['water', 'food'] as const).map((k) => <div key={k}><span><Res id={k} s={16} /> {k === 'water' ? 'Água' : 'Alimento'}</span><b>{num(ap[k], 1)}<em>/min</em></b><small class={lasts(k) < 6 ? 'bad' : ''}>estoque dura {span(lasts(k) * 60)}</small></div>)}</div>
    {hc >= bd && hc < POP_MAX && <p class="why warn">Sem camas livres, ninguém novo chega nem nasce. <Btn small icon="home" onClick={() => build('home')}>Construir {BUILDINGS.home.name}</Btn></p>}
    {RECRUITS.some((i) => !person(S, i)) && <><h4>Reforços</h4><div class="recs">{RECRUITS.map((i) => <Recruit key={i} id={i} />)}</div></>}
    <h4>Famílias <label class="ck"><input type="checkbox" checked={s.pop.auto} onChange={(e) => { s.pop.auto = e.currentTarget.checked; game.ui(); }} />Famílias decidem sozinhas quando houver fartura</label></h4>
    {fams.length > 0 && <div class="fams">{fams.map(([a, b]) => <Family key={a.id} a={a} b={b} />)}</div>}
    {single.length > 1 ? <div class="pairing"><p class="mut">Duas pessoas adultas sem parentesco podem formar uma família e ter filhos. Escolha quem:</p><div class="minis">{single.map((c) => <Mini key={c.id} c={c} on={pick.includes(c.id)} click={() => setPick(pick.includes(c.id) ? pick.filter((x) => x !== c.id) : [...pick.slice(-1), c.id])} />)}</div><Btn small kind={why ? undefined : 'main'} icon="heart" disabled={!!why} tip={why} onClick={() => { if (pa && pb && pair(S, pa, pb)) { setPick([]); game.ui(); } }}>{pa && pb ? `Unir ${pa.name} e ${pb.name}` : 'Formar família'}</Btn>{pa && pb && why && <small class="lim">{why}</small>}</div> : !fams.length && <Empty>Só pessoas adultas formam família.</Empty>}
    <h4>Pessoas <span class="seg">{([['all', 'Todas'], ['adult', 'Adultas'], ['kid', 'Crescendo'], ['sick', 'Doentes']] as const).map(([k, t]) => <Btn small key={k} on={flt === k} onClick={() => setF(k)}>{t}</Btn>)}</span></h4>
    {list.length ? <div class="folk">{list.map((c) => <button type="button" key={c.id} class={cx(c.sick && 'ill')} onClick={() => see(c)}><Portrait c={c} s={44} /><span><b>{c.name}{c.sick && <em><Ic n="cross" s={12} />{DISEASE[c.sick.id].name}</em>}</b><small>{isAdult(c) ? `${c.role}, ${ageOf(c)} anos` : STAGE[stage(c)].name + ', ' + nextStage(c)}</small>{isAdult(c) ? <small>{taskText(S, c)}</small> : <Bar v={c.grow / GROW} c="#8bd450" h={4} label="Crescimento" />}</span></button>)}</div> : <Empty>Ninguém nesta lista.</Empty>}
  </Modal>;
}

// ------------------------------------------------------------ saúde
export function Health() {
  const S = game.sim, s = S.s, H = s.health, lab = S.active('medlab')[0], site = s.buildings.find((b) => b.type === 'medlab' && b.state === 'site'), ill = s.colonists.filter((c) => c.sick), tgt = studyTarget(S), who = s.colonists.filter((c) => c.task?.kind === 'study'), n = s.colonists.length;
  return <Modal wide title="Saúde da colônia" sub={ill.length ? `${ill.length} ${ill.length === 1 ? 'pessoa doente' : 'pessoas doentes'} agora` : 'Ninguém doente agora'} onClose={shut} extra={<Btn icon="users" onClick={() => game.toggle('people')}>População</Btn>}>
    <ol class="steps"><li class={cx(DISEASES.some((d) => H.dis[d.id].seen) && 'ok')}><Ic n="virus" s={18} /><b>Descobrir</b>Alguém adoece e a doença entra no registro.</li><li class={cx(DISEASES.some((d) => studied(S, d.id)) && 'ok')}><Ic n="lab" s={18} /><b>Estudar</b>No Laboratório médico, por alguém da equipe.</li><li class={cx(DISEASES.some((d) => H.dis[d.id].doses > 0 || s.colonists.some((c) => c.immune[d.id])) && 'ok')}><Ic n="syringe" s={18} /><b>Vacinar</b>O laboratório produz doses. A imunidade é para sempre.</li><li class={cx(s.colonists.some((c) => Object.values(c.immune).includes('born')) && 'ok')}><Ic n="baby" s={18} /><b>Herdar</b>Filhos de um imune: {num(INHERIT[1] * 100)}% de chance. De dois: {num(INHERIT[2] * 100)}%.</li></ol>
    {!lab && <p class="why warn">{site ? 'O Laboratório médico está em obra.' : 'Sem Laboratório médico não há estudo nem vacina.'} {!site && <Btn small kind="main" icon="cross" onClick={() => build('medlab')}>Construir {BUILDINGS.medlab.name}</Btn>}</p>}
    {ill.length > 0 && <><h4>Em tratamento <Btn small icon="cross" onClick={() => { for (const c of ill) if (c.down <= 0) S.order(c, { kind: 'care', b: (lab ?? S.active('home')[0] ?? S.active('shelter')[0] ?? S.active('capsule')[0]).id }); game.note(lab ? 'Quem está doente vai para o laboratório médico' : 'Quem está doente vai repousar'); }}>Mandar tratar todos</Btn></h4><div class="folk">{ill.map((c) => <button type="button" key={c.id} class="ill" onClick={() => see(c)}><Portrait c={c} s={44} /><span><b>{c.name}</b><small style={{ color: DISEASE[c.sick!.id].color }}>{DISEASE[c.sick!.id].name}</small><Bar v={c.sick!.t / c.sick!.dur} c="#6ff0d8" h={4} label="Recuperação" /></span></button>)}</div></>}
    <h4>Doenças <label class="ck"><input type="checkbox" checked={H.auto} onChange={(e) => { H.auto = e.currentTarget.checked; game.ui(); }} />Vacinar sozinhos quando houver dose</label></h4>
    <div class="dis">{DISEASES.map((d) => { const x = H.dis[d.id], risk = Math.min(1, riskOf(S, d.id)), done = x.study >= 1, imm = n - s.colonists.filter((c) => !c.immune[d.id]).length, miss = lacks(S, d.id).length, going = lab && lab.recipe === 'vx_' + d.id && done && miss > x.doses; return <article key={d.id} style={{ '--c': d.color } as never} class={cx(!x.seen && 'unk')}><header><span class="vir"><Ic n="virus" s={22} /></span><div><b>{x.seen ? d.name : 'Doença desconhecida'}</b><small>{x.seen ? `${x.cases} ${x.cases === 1 ? 'caso' : 'casos'} até hoje` : 'Nenhum caso registrado'}</small></div></header>
      <div class="kv"><span>Risco agora</span><Bar v={risk} c={hue(1 - risk)} label="Risco" /><em>{risk < 0.05 ? 'nulo' : risk < 0.35 ? 'baixo' : risk < 0.7 ? 'médio' : 'alto'}</em>
        {x.seen && <><span>Estudo</span><Bar v={x.study} c="#8f7bff" label="Estudo" /><em>{num(x.study * 100)}%</em></>}<span>Imunes</span><Bar v={imm / Math.max(1, n)} c="#6ff0d8" label="Imunes" /><em>{imm}/{n}</em></div>
      <p><b>Causa:</b> {d.cause}. <b>Como evitar:</b> {d.prevent}</p>{x.seen && <p class="mut">{d.desc}</p>}
      {x.seen && !done && (tgt === d.id ? <span class="st build"><Ic n="lab" s={14} />{lab ? (who.length ? `${listed(who.map((c) => c.name))} estudando` : 'Próxima a ser estudada') : 'Espera o laboratório'}</span> : <Btn small icon="lab" onClick={() => { H.focus = d.id; game.ui(); }}>Estudar primeiro</Btn>)}
      {done && <div class="row"><span class="doses"><Ic n="syringe" s={16} /><b>{num(Math.floor(x.doses))}</b> {x.doses === 1 ? 'dose' : 'doses'}{going && lab!.busy ? `, ${num(lab!.cycle * 100)}% do próximo lote` : ''}</span>{miss > 0 ? <Btn small kind={x.doses >= 1 ? 'main' : undefined} icon="syringe" disabled={x.doses < 1} tip={x.doses < 1 ? 'O laboratório ainda está produzindo as doses' : `Chama ${Math.min(miss, Math.floor(x.doses))} para vacinar`} onClick={() => { const k = callVaccine(S, d.id); game.note(k ? `${k} a caminho da vacina` : 'Todos já estão a caminho'); }}>Vacinar agora</Btn> : <span class="st ok"><Ic n="check" s={14} />Colônia protegida</span>}</div>}
    </article>; })}</div>
  </Modal>;
}
