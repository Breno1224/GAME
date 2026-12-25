import { useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { EXT, EXTINCT, FOSSIL, NEST, PIECES, type NestKey, type SpId } from '../data/fossils';
import { CHAPTERS, guideStars, type ChapterId, type PageDef } from '../data/guide';
import { SPRINGS } from '../data/springs';
import { angle, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import type { Building, SpringS } from '../sim/state';
import { bonesOf, cluesOf, hatch, liveOf, setFree, studiedSp, toStudy, viveiro, whole, whyNoEgg, whyNoFree } from '../sim/systems/fossils';
import { chapterDone, guideCount, pagesOf } from '../sim/systems/guide';
import { genOf } from '../sim/systems/power';
import { jetOf, nextJet, springNear } from '../sim/systems/springs';
import { Bar, Btn, Empty, Modal, cx } from './kit';
import { Cost, Ic } from './icons';
import { Head } from './select';
import { buildIt } from './folk';
import { listed, num, span } from './text';

const shut = () => { game.panel = null; game.ui(); };
const far = (d: V3) => Math.round(angle(d, game.sim.planet.base) * R);
const Stars = ({ n }: { n: number }) => <span class="stars" aria-label={`${n} de 3 estrelas`}>{[1, 2, 3].map((k) => <Ic key={k} n="star" s={13} fill={k <= n} />)}</span>;

// ------------------------------------------------------------ guia de animais e plantas
export function GuideBook() {
  const S = game.sim, G = S.s.guide, [ch, setC] = useState<ChapterId>('beasts'), all = pagesOf(S), l = pagesOf(S, ch), [id, setI] = useState<string | null>(null), p = l.find((x) => x.id === id) ?? l.find((x) => G[x.id]) ?? l[0], C = CHAPTERS.find((c) => c.id === ch)!, e = G[p.id];
  return <Modal wide title="Guia de animais e plantas" sub={`${guideCount(S)} de ${all.length} páginas`} onClose={shut} extra={<Btn icon="camera" kind="main" onClick={() => game.startPhoto()}>Fotografar</Btn>}>
    <div class="seg wrap">{CHAPTERS.map((c) => { const q = pagesOf(S, c.id); return <Btn small key={c.id} icon={c.icon} on={ch === c.id} onClick={() => { setC(c.id); setI(null); }}>{c.name} <em class="cnt">{q.filter((x) => G[x.id]).length}/{q.length}</em></Btn>; })}</div>
    <div class="book"><div class="pages">{l.map((x) => <button type="button" key={x.id} class={cx(x === p && 'on', G[x.id] && 'got')} onClick={() => setI(x.id)}>{G[x.id]?.img ? <img src={G[x.id].img} alt="" loading="lazy" /> : <span class="blank"><Ic n={G[x.id] ? C.icon : 'camera'} s={24} /></span>}<b>{x.name}</b>{G[x.id] ? <Stars n={G[x.id].n} /> : <small>Falta a foto</small>}</button>)}</div>
      <PageV p={p} img={e?.img} n={e?.n ?? 0} t={e?.t} icon={C.icon} /></div>
    <p class={cx('why', !chapterDone(S, ch) && 'warn')}>{chapterDone(S, ch) ? `Capítulo completo. ${C.bonus.text}.` : `Complete o capítulo ${C.name} e ${C.bonus.text.charAt(0).toLowerCase()}${C.bonus.text.slice(1)}.`}</p></Modal>;
}
function PageV({ p, img, n, t, icon }: { p: PageDef; img?: string; n: number; t?: number; icon: string }) {
  return <article class="leaf"><div class="shot">{img ? <img src={img} alt={p.name} /> : <Ic n={n ? icon : 'camera'} s={46} />}</div><h3>{p.name}</h3><p class="sci">{p.sci}</p>
    {n ? <><p class="line"><span>{guideStars(n)}</span><Stars n={n} /></p><ul class="facts">{p.facts.slice(0, n).map((f) => <li key={f}>{f}</li>)}</ul>{n < 3 && <p class="mut">Uma foto mais de perto e no centro revela {n === 1 ? 'mais duas curiosidades' : 'a última curiosidade'}.</p>}<small class="mut">Primeiro registro no dia {Math.floor((t ?? 0) / 480) + 1}</small></> : <><p class="desc"><b>Onde encontrar:</b> {p.hint}</p><p class="mut">No modo foto, aproxime a câmera e centralize. De perto e no meio do quadro vale três estrelas.</p></>}</article>;
}

// ------------------------------------------------------------ viveiro
const K: NestKey[] = ['heat', 'food', 'bed'];
/** Situação de uma espécie, em poucas palavras. */
function state(sp: SpId): { t: string; c: string } {
  const S = game.sim, F = S.s.fossils, v = liveOf(S, sp), pup = F.pups.find((p) => p.sp === sp); return v > 0 ? { t: v < 1 ? `Solta na natureza, ${num(v * 100)}% da população` : 'Vive solta na natureza', c: 'ok' } : pup ? { t: pup.t < 1 ? `Filhote crescendo, ${num(pup.t * 100)}%` : 'Pronto para voltar à natureza', c: 'build' } : F.egg?.sp === sp ? { t: `Ovo na incubadora, ${num(F.egg.t * 100)}%`, c: 'build' } : studiedSp(S, sp) ? { t: 'Estudo completo: monte o ninho', c: 'build' } : whole(S, sp) ? { t: `Em estudo, ${num((F.study[sp] ?? 0) * 100)}%`, c: 'warn' } : { t: `${bonesOf(S, sp)} de ${FOSSIL.parts} ossos`, c: 'idle' };
}
export function Nursery() {
  const S = game.sim, F = S.s.fossils, known = (x: SpId) => bonesOf(S, x) > 0 || liveOf(S, x) > 0, act = EXTINCT.find((d) => F.egg?.sp === d.id || F.pups.some((p) => p.sp === d.id)) ?? EXTINCT.find((d) => studiedSp(S, d.id) && !liveOf(S, d.id)) ?? EXTINCT.find((d) => whole(S, d.id) && !liveOf(S, d.id)) ?? EXTINCT.find((d) => known(d.id)), [sel, setS] = useState<SpId | null>(null), sp = sel ?? act?.id ?? 'dodo', b = viveiro(S), site = S.s.buildings.some((x) => x.type === 'viveiro' && x.state === 'site'), sites = F.sites.filter((q) => q.known && q.left > 0).sort((x, y) => far(x.d) - far(y.d));
  return <Modal wide title="Viveiro" sub={`${EXTINCT.filter((d) => liveOf(S, d.id) > 0).length} de ${EXTINCT.length} espécies de volta`} onClose={shut} extra={<Btn icon="guide" onClick={() => game.toggle('guide')}>Guia</Btn>}>
    {!b && <p class="why warn">{site ? 'O Viveiro está em obra.' : S.unlocked('viveiro') ? 'Falta o Viveiro para estudar os ossos e chocar os ovos.' : 'A tecnologia Paleontologia libera o Viveiro. Enquanto isso, já dá para escavar.'} {!site && (S.unlocked('viveiro') ? <Btn small kind="main" icon="egg" onClick={() => buildIt('viveiro')}>Construir</Btn> : <Btn small icon="tree" onClick={() => { game.focusTech = 'paleo'; game.toggle('tech'); }}>Ver a tecnologia</Btn>)}</p>}
    <div class="book nurs"><div class="splist">{EXTINCT.map((d) => { const s = state(d.id), k = known(d.id); return <button type="button" key={d.id} class={cx(sp === d.id && 'on', !k && 'unk')} style={{ '--c': d.color } as never} onClick={() => setS(d.id)}><Ic n={liveOf(S, d.id) > 0 ? 'paw' : F.egg?.sp === d.id ? 'egg' : 'bone'} s={22} /><span><b>{k ? d.name : 'Espécie desconhecida'}</b><small class={cx('st', s.c)}>{s.t}</small></span></button>; })}
      <h4>Sítios de fósseis</h4>{sites.length ? sites.map((q) => <div class="helper" key={q.id}><Ic n="bone" s={18} /><span class="gw"><b>{q.left} {q.left === 1 ? 'osso' : 'ossos'} aqui</b><small>a {num(far(q.d))} m da base</small></span><Btn small icon="shovel" onClick={() => { shut(); game.dig(q.id); }}>Escavar</Btn></div>) : <p class="mut">Nenhum sítio aberto. Explore a pé ou mande o jipe: ossos aparecem no caminho.</p>}</div>
      <SpV sp={sp} known={known(sp)} /></div></Modal>;
}
function SpV({ sp, known }: { sp: SpId; known: boolean }) {
  const S = game.sim, F = S.s.fossils, d = EXT[sp], n = bonesOf(S, sp), cl = cluesOf(S, sp), v = liveOf(S, sp), pup = F.pups.find((p) => p.sp === sp), egg = F.egg?.sp === sp ? F.egg : null, tr = F.tries[sp] ?? [], [nest, setN] = useState<Record<string, Record<NestKey, number>>>({}), now = nest[sp] ?? tr[tr.length - 1]?.nest ?? { heat: 1, food: 1, bed: 1 }, why = whyNoEgg(S, sp), free = whyNoFree(S, sp), who = S.s.colonists.filter((c) => c.task?.kind === 'fossil');
  return <article class="leaf spv" style={{ '--c': d.color } as never}><h3>{known ? d.name : 'Espécie desconhecida'}</h3><p class="desc">{known ? d.desc : 'Um osso basta para dar nome a ela.'}</p>
    <div class="bones">{PIECES.map((p, i) => <div key={p} class={cx(i < n && 'on')}><Ic n="bone" s={24} /><small>{p}</small></div>)}</div>
    {v > 0 ? <><p class="why">{d.first}</p><div class="kv"><span>População</span><Bar v={v} c={d.color} label="População" /><em>{num(v * 100)}%</em></div><p class="tags"><i>{d.bonus.text}</i></p><div class="row"><Btn small icon="camera" onClick={() => game.startPhoto()}>Procurar e fotografar</Btn></div></>
      : pup ? <><p class="desc">{pup.t < 1 ? 'O filhote corre pelo cercado do Viveiro, tropeça e corre de novo.' : 'Cresceu. Fica na cerca, olhando para longe.'}</p><Bar v={pup.t} c={d.color} label="Crescimento" /><div class="row"><Btn small kind={free ? undefined : 'main'} icon="paw" disabled={!!free} onClick={() => { if (setFree(S, sp)) game.ui(); }}>Soltar na natureza</Btn></div>{free && <small class="lim">{pup.t >= 1 ? `Falta: ${free}` : free}</small>}</>
        : egg ? <><p class="desc">O ovo está no ninho. {egg.t > 0.7 ? 'Dá para ouvir batidinhas.' : 'Agora é esperar.'}</p><Bar v={egg.t} c={d.color} label="Incubação" /></>
          : n >= FOSSIL.parts ? <>
            <h4>Pistas</h4>{d.clues.map((c, i) => <p key={c} class={cx('clue', i >= cl && 'off')}><Ic n={NEST[K[i]].icon} s={17} /><span>{i < cl ? c : 'Ainda em estudo'}</span></p>)}
            {!studiedSp(S, sp) ? <><div class="kv"><span>Estudo</span><Bar v={F.study[sp] ?? 0} c="#8f7bff" label="Estudo" /><em>{num((F.study[sp] ?? 0) * 100)}%</em></div><p class="mut">{who.length && toStudy(S) === sp ? `${listed(who.map((c) => c.name))} na bancada` : 'Quem pesquisa estuda sozinho quando sobra tempo.'}</p>{toStudy(S) !== sp && <Btn small icon="lab" onClick={() => { F.focus = sp; game.ui(); }}>Estudar primeiro</Btn>}</>
              : <><h4>Monte o ninho</h4>{K.map((k) => <div class="nestrow" key={k}><span><Ic n={NEST[k].icon} s={16} />{NEST[k].name}</span><div class="seg wrap">{NEST[k].opts.map((o, i) => <Btn small key={o} on={now[k] === i} onClick={() => setN({ ...nest, [sp]: { ...now, [k]: i } })}>{o}</Btn>)}</div></div>)}
                <div class="row"><Btn small kind={why ? undefined : 'main'} icon="egg" disabled={!!why} onClick={() => { if (hatch(S, sp, now)) { game.chime('good'); game.ui(); } }}>Chocar o ovo <Cost bag={FOSSIL.cost} stock={S.s.stock} s={14} /></Btn></div>{why && <small class="lim">{why}</small>}</>}
            {tr.length > 0 && <><h4>Tentativas</h4>{tr.slice(-3).map((t, i) => <p class="tale" key={i}><span>{K.map((k) => NEST[k].opts[t.nest[k]]).join(', ')}</span><em>{t.n} de 3</em></p>)}</>}</>
            : <><p class="mut">{n ? `Faltam ${FOSSIL.parts - n} para o esqueleto. Escave outros sítios ou mande o jipe.` : 'Procure sítios de fósseis: aparecem como ossos na terra.'}</p>{!known && <Empty>Nenhum osso ainda.</Empty>}</>}</article>;
}

export function NurseryP() { const S = game.sim, F = S.s.fossils, sp = toStudy(S); return <>{F.egg && <><p class="line"><span><Ic n="egg" s={15} /> {EXT[F.egg.sp].name}</span><b>{num(F.egg.t * 100)}%</b></p><Bar v={F.egg.t} c={EXT[F.egg.sp].color} label="Incubação" /></>}{F.pups.map((p) => <p class="line" key={p.sp}><span><Ic n="paw" s={15} /> {EXT[p.sp].name}</span><b>{p.t < 1 ? `${num(p.t * 100)}%` : 'pronto'}</b></p>)}{sp && <p class="line"><span>Estudo: {EXT[sp].name}</span><b>{num((F.study[sp] ?? 0) * 100)}%</b></p>}<div class="row"><Btn small kind="main" icon="egg" onClick={() => game.toggle('fossil')}>Abrir o viveiro</Btn></div></>; }

// ------------------------------------------------------------ fichas no mapa: sítio de fósseis, fonte e gêiser
const Pic = ({ n, c }: { n: string; c?: string }) => <span class="npic" style={{ color: c }}><Ic n={n} s={34} /></span>;
export function DigP({ id }: { id: number }) {
  const S = game.sim, q = S.s.fossils.sites.find((x) => x.id === id); if (!q) return null; const d = EXT[q.sp], k = bonesOf(S, q.sp) > 0, on = S.s.colonists.filter((c) => c.task?.kind === 'excavate' && c.task.node === id);
  return <><Head pic={<Pic n="bone" c="#e9dcc0" />} title="Sítio de fósseis" sub={q.left ? `${q.left} ${q.left === 1 ? 'osso' : 'ossos'} para desenterrar` : 'Tudo já foi desenterrado'} dir={q.d} /><p class="desc">{k ? `Pelo formato, é ${d.name}. ${d.desc}` : 'Pontas de osso saindo da terra. Só escavando para saber de quem.'}</p>{on.length > 0 && <p class="why">{listed(on.map((c) => c.name))} com pincel e paciência</p>}
    <div class="row">{q.left > 0 && <Btn small kind="main" icon="shovel" onClick={() => game.dig(id)}>Escavar</Btn>}<Btn small icon="egg" onClick={() => game.toggle('fossil')}>Viveiro</Btn></div></>;
}
export function SpringP({ id }: { id: number }) {
  const S = game.sim, q = S.s.springs.find((x) => x.id === id) as SpringS | undefined; if (!q) return null; const gey = q.k === 'geyser', type = gey ? 'geyserPlant' : 'bath', near = S.s.buildings.find((b) => b.type === type && angle(b.dir, q.d) * R < (gey ? SPRINGS.plant : SPRINGS.bath) + 3), jet = gey ? jetOf(S, q) : 0, soak = S.s.colonists.filter((c) => c.task?.kind === 'soak' && c.anim === 'soak' && angle(c.pos, q.d) * R < 6);
  return <><Head pic={<Pic n={gey ? 'steam' : 'bath'} c={gey ? '#dff3ff' : '#8fe6e0'} />} title={q.name} sub={gey ? 'Gêiser' : 'Fonte termal'} dir={q.d} /><p class="desc">{gey ? 'Água fervendo sob pressão. De tempos em tempos, a terra espirra.' : 'Água quente que sobe da pedra. Quem entra sai descansado e jura que as ideias melhoram.'}</p>
    {gey && <p class="line"><span>{jet > 0 ? 'Jato agora' : 'Próximo jato'}</span><b>{jet > 0 ? <Ic n="steam" s={16} /> : `em ${span(nextJet(S, q))}`}</b></p>}{soak.length > 0 && <p class="why">{listed(soak.map((c) => c.name))} de molho</p>}
    {near ? <><p class="line"><span>{BUILDINGS[type].name}</span><b>{near.state === 'site' ? 'em obra' : gey ? `${num(genOf(S, near), 1)} kW` : 'aberta'}</b></p><div class="row"><Btn small icon="target" onClick={() => game.selectBuilding(near.id)}>Ver</Btn></div></> : <><p class="mut">{gey ? 'Uma Usina do gêiser aqui gera energia limpa, sem combustível.' : 'Uma Casa de banho aqui deixa a fonte aberta para a vila inteira relaxar.'}</p><div class="row"><Btn small kind="main" icon={gey ? 'bolt' : 'bath'} disabled={!S.unlocked(type)} onClick={() => { game.startBuild(type); game.focus(q.d, 40); }}>{S.unlocked(type) ? `Construir ${BUILDINGS[type].name}` : 'Falta a tecnologia'}</Btn></div></>}</>;
}
/** Usina do gêiser e Casa de banho: a fonte que usam. */
export function SourceP({ b }: { b: Building }) {
  const S = game.sim, gey = b.type === 'geyserPlant', q = springNear(S, b.dir, gey ? 'geyser' : 'pool', (gey ? SPRINGS.plant : SPRINGS.bath) + 3); if (!q) return null; const inn = S.s.colonists.filter((c) => c.task?.kind === 'soak' && c.task.b === b.id);
  return <><p class="line"><span>{gey ? 'Gêiser' : 'Fonte'}</span><b>{q.name}</b></p>{gey ? <p class="line"><span>{jetOf(S, q) > 0 ? 'Jato agora' : 'Próximo jato'}</span><b>{jetOf(S, q) > 0 ? 'energia extra' : `em ${span(nextJet(S, q))}`}</b></p> : inn.length > 0 && <p class="why">{listed(inn.map((c) => c.name))} de molho</p>}</>;
}
