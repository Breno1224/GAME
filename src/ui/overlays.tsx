import { game } from '../game/game';
import { choiceLock, choose, continueScene, poiDef } from '../sim/systems/exploration';
import { audio } from '../audio/audio';
import { Btn, cx } from './kit';
import { Cost, Ic, Portrait } from './icons';
import { num, span } from './text';
import { SPECIES } from '../data/species';
import { PEOPLE } from '../data/people';

export function Intro() {
  const i = game.intro; if (!i) return null; const k = Math.floor((i.t - 0.8) / 4.4), l = i.lines[Math.min(k, i.lines.length - 1)], show = i.t > 0.8 && i.t < game.introHold;
  return <div class="cine" onClick={() => { if (i.t < game.introHold) i.t = game.introHold; else game.finishIntro(); game.ui(); }}><div class="ctop"><h1>{game.sim.def.name}</h1><p>{game.sim.def.tagline}</p></div>{show && <p class="cline" key={k}>{l}</p>}<button type="button" class="skip">{i.t < game.introHold ? 'Pousar' : 'Pular'}<Ic n="chev" s={16} /></button></div>;
}
export function SceneV() {
  const S = game.sim, sc = S.s.scene; if (!sc) return null; const d = poiDef(S, sc.poi), st = d.steps[sc.step], who = S.s.colonists.find((c) => c.id === sc.who)!;
  return <div class="scrim low"><section class="scene glass" role="dialog" aria-label={d.name}><header><Portrait who={sc.who} s={64} helmet={!S.helmetsOff} /><div><small>Exploração{d.steps.length > 1 ? `, parte ${sc.step + 1} de ${d.steps.length}` : ''}</small><h2>{d.name}</h2><p>{who.name} no local</p></div></header>
    <p class="stxt">{sc.result ? sc.result.text : st.text}</p>
    {sc.result ? <>{(sc.result.gain || sc.result.hurt) && <p class="line">{sc.result.gain && <Cost bag={sc.result.gain} s={22} />}{sc.result.hurt ? <span class="bad"><Ic n="heart" s={16} />−{sc.result.hurt} de saúde</span> : null}</p>}{sc.step + 1 >= d.steps.length && d.gain && <p class="line"><span>Material recolhido no local</span><Cost bag={d.gain} s={22} /></p>}<Btn kind="main" icon="chev" onClick={() => { continueScene(S); audio.play('select'); game.ui(); }}>{sc.step + 1 < d.steps.length ? 'Seguir em frente' : 'Voltar ao trabalho'}</Btn></>
      : <div class="choices">{st.choices.map((c, i) => { const lk = choiceLock(S, c, sc.who); return <button type="button" key={i} class={cx('choice', lk && 'lock')} aria-disabled={!!lk} onClick={() => { if (!lk) { choose(S, i); audio.play('order'); game.ui(); } }}><b>{c.label}</b><span>{c.who && c.who !== sc.who && <em>chama {PEOPLE[c.who]?.name}</em>}{c.need && <Cost bag={c.need} stock={S.s.stock} s={16} />}{lk && <em class="bad">{lk}</em>}</span></button>; })}</div>}</section></div>;
}
export function Ending() {
  const e = game.ending; if (!e || e.closed) return null; const S = game.sim, s = S.s, E = S.def.ending, n = Math.floor(e.t / 5), all = n > E.text.length; const made = Object.values(s.stats.produced).reduce((a, b) => a + (b ?? 0), 0);
  return <div class="cine end" onClick={() => { if (!all) { e.t = Math.ceil((e.t + 0.01) / 5) * 5; game.ui(); } }}>{!all ? <><div class="ctop"><h1>{E.title}</h1></div>{n > 0 && <p class="cline" key={n}>{E.text[n - 1]}</p>}<button type="button" class="skip">Continuar<Ic n="chev" s={16} /></button></> : <section class="glass endcard"><h2>{S.def.name} está vivo</h2><div class="est"><span><b>{S.day}</b>dias no planeta</span><span><b>{span(s.time)}</b>de trabalho</span><span><b>{s.buildings.filter((b) => b.state === 'active').length}</b>construções ativas</span><span><b>{num(made)}</b>itens produzidos</span><span><b>{s.logs.length}</b>registros encontrados</span><span><b>{Object.keys(s.species).length}/{SPECIES.length}</b>espécies de volta</span><span><b>{s.colonists.length}</b>{s.pop.born ? `pessoas, ${s.pop.born} nascidas aqui` : 'pessoas'}</span><span><b>{num(s.stats.walked / 1000, 1)} km</b>a pé</span></div><p class="nexts">{E.next}</p><div class="row"><Btn kind="main" icon="leaf" onClick={() => { e.closed = true; game.home(); game.ui(); }}>Continuar cuidando do planeta</Btn><Btn icon="past" onClick={() => { e.closed = true; game.home(); game.panel = 'past'; game.ui(); }}>Ver antes e depois</Btn><Btn icon="planet" onClick={() => game.quit()}>Escolher outro planeta</Btn></div></section>}</div>;
}
export function Confirm() { const c = game.confirm; if (!c) return null; return <div class="scrim over"><section class="glass confirm" role="alertdialog" aria-label={c.text}><p>{c.text}</p><div class="row"><Btn onClick={() => { game.confirm = null; game.ui(); }}>Voltar</Btn><Btn kind="main" onClick={() => { game.confirm = null; c.act(); game.ui(); }}>{c.yes}</Btn></div></section></div>; }
export function ErrorV() { if (!game.error || game.screen !== 'play') return null; return <div class="scrim over"><section class="glass confirm" role="alertdialog"><p>{game.error}</p><div class="row"><Btn kind="main" onClick={() => location.reload()}>Recarregar</Btn></div></section></div>; }
