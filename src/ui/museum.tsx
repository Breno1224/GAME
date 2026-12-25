import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { BUILDINGS } from '../data/buildings';
import { AGING, LOOKS, PAINTS } from '../data/aging';
import { RELIC, SETS, type RelicDef, type SetId } from '../data/relics';
import { DAY } from '../sim/sim';
import type { Building } from '../sim/state';
import { hasRelic, museumOpen, relicsOf, setDone } from '../sim/systems/museum';
import { hasRoof, stageOf } from '../sim/systems/aging';
import { Bar, Btn, Modal, cx } from './kit';
import { Ic } from './icons';
import { RelicPic } from './relicart';
import { num } from './text';

/** Onde procurar uma peça que ainda falta, sem entregar a história dela. */
function hint(r: RelicDef): string {
  const S = game.sim; if (r.poi) { const st = S.s.pois[r.poi], p = S.planet.pois.find((x) => x.def.id === r.poi); return st === 'known' && p ? `Explore: ${p.def.name}` : st === 'signal' ? 'Siga o sinal desconhecido no mapa' : 'Em um local ainda não encontrado'; }
  if (r.isle !== undefined) return S.tech('sailing') ? 'Em uma ilha, à espera de um barco' : 'Em uma ilha: pesquise Navegação';
  return r.how ?? SETS.find((x) => x.id === r.set)!.from;
}
const lastSet: { id: SetId | null } = { id: null };
export function Museum() {
  const S = game.sim, open = museumOpen(S), site = S.s.buildings.find((b) => b.type === 'museum'), all = relicsOf(S), got = all.filter((r) => hasRelic(S, r.id)).length;
  const fresh = game.focusRelic ?? S.s.relics[S.s.relics.length - 1]?.id ?? null, [set, setSet] = useState<SetId>((game.focusRelic ? RELIC[game.focusRelic]?.set : lastSet.id) ?? RELIC[fresh ?? '']?.set ?? 'ruins'), list = useMemo(() => relicsOf(S, set), [set]);
  const [sel, setSel] = useState<string | null>(fresh && RELIC[fresh]?.set === set ? fresh : null); lastSet.id = set; const nav = useRef<HTMLElement>(null); useEffect(() => { game.focusRelic = null; game.seenRelics = S.s.relics.length; nav.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, []);
  const cur = RELIC[sel ?? ''] ?? list.find((r) => hasRelic(S, r.id)) ?? list[0], has = cur && hasRelic(S, cur.id), D = SETS.find((x) => x.id === set)!, n = list.filter((r) => hasRelic(S, r.id)).length, done = setDone(S, set);
  return <Modal wide title="Museu" sub={`${got} de ${all.length} peças encontradas`} onClose={() => { game.panel = null; game.ui(); }} extra={!open ? <Btn small kind="main" icon="build" onClick={() => { game.panel = null; if (site) { game.selectBuilding(site.id); game.focus(site.dir, 34); } else game.startBuild('museum'); game.ui(); }}>{site ? 'Ver o museu' : 'Construir museu'}</Btn> : <Btn small icon="eye" onClick={() => { game.panel = null; game.selectBuilding(site!.id); game.focus(site!.dir, 26); }}>Visitar</Btn>}>
    <div class="mus"><nav ref={nav} class="sets" aria-label="Coleções">{SETS.map((x) => { const l = relicsOf(S, x.id), k = l.filter((r) => hasRelic(S, r.id)).length; return l.length ? <button type="button" key={x.id} class={cx(x.id === set && 'on', k === l.length && 'full')} style={{ '--c': x.color } as never} aria-pressed={x.id === set} onClick={() => { setSet(x.id); setSel(null); }}><Ic n={x.icon} s={20} /><span>{x.name}</span><em>{k}/{l.length}</em></button> : null; })}</nav>
      <div class="hall"><p class={cx('bonus', done && 'on')} style={{ '--c': D.color } as never}><Ic n={done ? 'check' : 'lock'} s={17} /><span><b>{D.bonus.text}</b><small>{done ? (open ? 'Coleção completa: bônus ativo' : 'Coleção completa. Falta o museu de portas abertas') : `Complete a coleção: ${n} de ${list.length}. ${D.from}.`}</small></span></p>
        <div class="shelf">{list.map((r) => { const h = hasRelic(S, r.id); return <button type="button" key={r.id} class={cx('piece', cur?.id === r.id && 'on', !h && 'miss')} style={{ '--c': D.color } as never} aria-pressed={cur?.id === r.id} aria-label={h ? r.name : 'Peça não encontrada'} onClick={() => setSel(r.id)}><RelicPic art={r.art} c={r.c} s={64} off={!h} /><b>{h ? r.name : 'Falta achar'}</b></button>; })}</div></div>
      {cur && <aside class="plaque" style={{ '--c': D.color } as never}><div class="case"><RelicPic art={cur.art} c={cur.c} s={132} off={!has} /></div><h3>{has ? cur.name : 'Peça não encontrada'}</h3><p>{has ? cur.text : hint(cur) + '.'}</p>{has && <small>Encontrada no dia {Math.floor((S.s.relics.find((r) => r.id === cur.id)!.t + 40) / DAY) + 1}</small>}{!has && cur.poi && ['known', 'signal'].includes(S.s.pois[cur.poi] ?? '') && <Btn small icon="target" onClick={() => { const p = S.planet.pois.find((x) => x.def.id === cur.poi)!; game.panel = null; game.selectPoi(cur.poi!); game.focus(p.dir, 60); }}>Ir até lá</Btn>}</aside>}</div></Modal>;
}

/** O museu quando selecionado na vila. */
export function MuseumP() {
  const S = game.sim, all = relicsOf(S), n = S.s.relics.length, full = SETS.filter((x) => setDone(S, x.id)), last = [...S.s.relics].reverse().slice(0, 4).map((r) => RELIC[r.id]);
  return <><h4>Acervo <em>{n} de {all.length}</em></h4><Bar v={n / all.length} c="#ffd57a" label="Acervo" />{last.length > 0 ? <div class="mini4">{last.map((r) => <button type="button" key={r.id} aria-label={r.name} data-tip={r.name} onClick={() => { game.focusRelic = r.id; game.toggle('museum'); }}><RelicPic art={r.art} c={r.c} s={46} /></button>)}</div> : <p class="mut">As vitrines estão vazias. Explore ruínas e ilhas para enchê-las.</p>}
    {full.length > 0 && <p class="tags">{full.map((x) => <i key={x.id}>{x.bonus.text}</i>)}</p>}<div class="row"><Btn small kind="main" icon="museum" onClick={() => game.toggle('museum')}>Ver o acervo</Btn></div></>;
}

/** A cara do prédio: estágio, cor e, nas casas, a horta. */
export function LookP({ b }: { b: Building }) {
  const v = b.look ?? 0, st = stageOf(v), next = st === 0 ? AGING.clean : AGING.green, ice = !!game.sim.ice;
  return <><h4>Aparência <em>{st === 0 && ice ? 'Coberto de geada' : LOOKS[st].name}</em></h4><Bar v={v} mark={st < 2 ? next : undefined} c={['#c98b55', '#8fb9c9', '#7cc95a'][st]} label="Aparência" />
    <p class="hints look">{st === 0 && ice ? 'Gelo nos cantos e metal riscado. A cara muda quando houver vida em volta.' : LOOKS[st].desc}{st === 2 ? ` Desgasta ${num(AGING.guard * 100)}% menos e alegra a vila.` : ' Plante e regue por perto para mudar mais depressa.'}</p>
    {st > 0 && <div class="paints" role="radiogroup" aria-label="Cor da fachada">{PAINTS.map((p, i) => <button type="button" key={p.name} role="radio" aria-checked={(b.paint ?? 0) === i} aria-label={p.name} data-tip={p.name} class={cx((b.paint ?? 0) === i && 'on', !i && 'orig')} style={{ '--c': p.c || '#cfd6d8' } as never} onClick={() => { b.paint = i; game.chime('select'); game.ui(); }}>{!i && <Ic n="rot" s={15} />}</button>)}</div>}
    {hasRoof(b) ? <p class="line"><span><Ic n="leafy" s={15} />Horta no telhado</span><b>{num((60 / AGING.roof) * b.level, 1)} alimento/min</b></p> : BUILDINGS[b.type].beds && b.type !== 'capsule' ? <p class="line"><span><Ic n="leafy" s={15} />Horta no telhado</span><b class="mut">quando ficar verde</b></p> : null}</>;
}
