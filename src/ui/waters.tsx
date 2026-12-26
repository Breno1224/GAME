import { game } from '../game/game';
import type { Bag, ResId } from '../data/resources';
import { RESOURCES } from '../data/resources';
import { CARES, CROP, CROPS, SOIL, type CareId } from '../data/soil';
import { CANOE, GROVE, LANES, type LaneKind } from '../data/waters';
import { hash01 } from '../core/rng';
import type { Building } from '../sim/state';
import { bagN } from '../sim/systems/jobs';
import { choose, launchRun, medal, paddlers, river, riverFill, steer, whyNoRun } from '../sim/systems/canoe';
import { groveK, groveSpots } from '../sim/systems/grove';
import { advise, care, landOf, living, netOf, turnOf, vigor, whyNoCare, yieldOf } from '../sim/systems/soil';
import { listed } from '../core/text';
import { Bar, Btn, cx } from './kit';
import { Ic, Portrait, Res } from './icons';
import { num, span } from './text';

const Costs = ({ bag }: { bag: Bag }) => <span class="mix">{(Object.entries(bag) as [ResId, number][]).map(([r, n]) => <span key={r} class={(game.sim.s.stock[r] ?? 0) < n ? 'lack' : ''}><Res id={r} s={14} />{n}</span>)}</span>;
/** Corte da terra: raízes, nutrientes, minhocas e os fios dos fungos, na quantidade que o campo tem agora. */
function Cut({ b }: { b: Building }) {
  const S = game.sim, l = landOf(b), v = vigor(l), c = CROP[l.crop], g = b.stage === 'ready' ? 1 : b.stage === 'growing' ? b.cycle : 0.08, W = 280, top = 40, dark = [96 - v * 52, 70 - v * 36, 50 - v * 26].map(Math.round), low = [128 - v * 34, 92 - v * 28, 64 - v * 22].map(Math.round), h = (i: number, k: number) => hash01(i + b.id * 7, k), worms = Math.round(l.w * 7), dots = Math.round(l.n * 34), threads = Math.round(l.f * 12);
  return <svg class="soilv" viewBox={`0 0 ${W} 112`} role="img" aria-label={`Terra com ${num(l.n * 100)}% de nutrientes, ${num(l.w * 100)}% de minhocas e ${num(l.f * 100)}% de fungos`}>
    <defs><linearGradient id={`sg${b.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={`rgb(${dark})`} /><stop offset="1" stop-color={`rgb(${low})`} /></linearGradient></defs>
    {Array.from({ length: 9 }, (_, i) => { const x = 18 + i * 30.5 + h(i, 1) * 6, H = 5 + g * (20 + h(i, 2) * 6); return <g key={i} stroke={c.leaf} stroke-width="2.4" fill="none" stroke-linecap="round"><path d={`M${x} ${top}V${top - H}M${x} ${top - H * 0.45}q-6 -2 -8 ${-H * 0.3}M${x} ${top - H * 0.62}q6 -2 8 ${-H * 0.28}`} />{g > 0.6 && <circle cx={x} cy={top - H - 1} r={2 + g * 2.4} fill={c.c} stroke="none" />}<path d={`M${x} ${top}q${h(i, 3) * 8 - 4} ${8 + g * 12} ${h(i, 4) * 12 - 6} ${12 + g * 24}M${x} ${top + 5}q-5 5 -8 ${7 + g * 9}`} stroke="#e8dcc0" stroke-width="1.1" opacity=".75" /></g>; })}
    <path d={`M0 ${top}q35 -5 70 0t70 0 70 0 70 0V112H0z`} fill={`url(#sg${b.id})`} style="mix-blend-mode:normal" />
    {Array.from({ length: 9 }, (_, i) => { const x = 18 + i * 30.5 + h(i, 1) * 6; return <path key={i} d={`M${x} ${top}q${h(i, 3) * 8 - 4} ${8 + g * 12} ${h(i, 4) * 12 - 6} ${12 + g * 24}M${x} ${top + 5}q-5 5 -8 ${7 + g * 9}`} stroke="#e8dcc0" stroke-width="1.2" fill="none" opacity=".7" />; })}
    {Array.from({ length: 7 }, (_, i) => <ellipse key={i} cx={h(i, 9) * W} cy={68 + h(i, 10) * 38} rx={3 + h(i, 11) * 4} ry={2.4 + h(i, 12) * 2} fill="#8a8378" opacity=".6" />)}
    {Array.from({ length: threads }, (_, i) => { const x = h(i, 20) * W, y = 56 + h(i, 21) * 44; return <path key={i} d={`M${x} ${y}q14 -9 26 1t28 -3 22 6M${x + 26} ${y + 1}q6 9 14 10`} stroke="#fff4dc" stroke-width=".9" fill="none" opacity=".62" />; })}
    {Array.from({ length: dots }, (_, i) => <circle key={i} cx={h(i, 30) * W} cy={48 + h(i, 31) * 56} r="1.5" fill="#ffd27a" opacity=".9" />)}
    {Array.from({ length: worms }, (_, i) => { const x = 20 + ((i * 83 + h(i, 40) * 40) % (W - 50)), y = 58 + h(i, 41) * 40; return <path key={i} class="wormy" style={{ animationDelay: `${-i * 0.7}s` }} d={`M${x} ${y}q5 -7 10 0t10 0 7 -2`} stroke="#e58f86" stroke-width="3.6" stroke-linecap="round" fill="none" />; })}
    {l.straw > S.s.time && Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${i * 11 + h(i, 50) * 6} ${top - 1 + h(i, 51) * 3}l${10 + h(i, 52) * 5} ${h(i, 53) * 5 - 2.5}`} stroke="#ecd58f" stroke-width="2" stroke-linecap="round" />)}
  </svg>;
}
export function SoilP({ b }: { b: Building }) {
  const S = game.sim; if (!living(S)) return S.techExists('livingSoil') && b.state === 'active' ? <p class="mut">Com a tecnologia Solo vivo, este campo aceita cinco culturas, minhocas e fungos.</p> : null; const l = landOf(b), next = l.next ?? (S.s.turns ? advise(l) : l.crop), y = yieldOf(l, l.crop), net = netOf(S, b).length;
  return <><h4>Terra <em>colheita ×{num(y, 2)}</em></h4><Cut b={b} />
    <ul class="soilk"><li style="--c:#ffd27a"><i /><span>Nutrientes</span><b>{num(l.n * 100)}%</b></li><li style="--c:#e58f86"><i /><span>Minhocas</span><b>{num(l.w * 100)}%</b></li><li style="--c:#fff4dc"><i /><span>Fungos</span><b>{num(l.f * 100)}%</b></li></ul>
    {net > 0 && <p class="mut">Os fios dos fungos ligam este campo a {net === 1 ? 'outro' : `outros ${net}`}: eles dividem nutrientes.</p>}
    <p class="line"><span>Agora</span><b>{CROP[l.crop].name}</b></p><p class="line"><span>Antes</span><b>{l.past.length ? l.past.slice(0, 3).map((k) => CROP[k].name).join(', ') : 'nada ainda'}</b></p>
    <h4>Próxima cultura</h4><div class="cropl">{CROPS.map((c) => { const past = b.stage === 'empty' ? l.past : [l.crop, ...l.past], t = turnOf({ ...l, past }, c.id); return <button type="button" key={c.id} class={cx(next === c.id && 'on')} style={{ '--c': c.c } as never} aria-pressed={next === c.id} onClick={() => { l.next = l.next === c.id ? null : c.id; if (l.next) S.s.turns = false; game.ui(); }}><Ic n={c.icon} s={17} /><span><b>{c.name}</b><small>{c.say}</small></span><em class={t < 1 ? 'dn' : t > 1 ? 'up' : ''}>{t === 1 ? '' : t > 1 ? `+${num((t - 1) * 100)}%` : `−${num((1 - t) * 100)}%`}</em></button>; })}</div>
    <div class="row"><Btn small on={S.s.turns} icon="rot" onClick={() => { S.s.turns = !S.s.turns; if (S.s.turns) for (const x of S.s.buildings) if (x.land) x.land.next = null; game.ui(); }}>{S.s.turns ? 'Rodízio automático ligado' : 'Rodízio automático'}</Btn></div>
    <h4>Cuidados</h4><div class="carel">{(Object.keys(CARES) as CareId[]).map((k) => { const q = CARES[k], w = whyNoCare(S, b, k), mine = l.todo === k; return <button type="button" key={k} disabled={!!w} class={cx(mine && 'on')} onClick={() => { if (care(S, b, k)) game.chime('good'); game.ui(); }}><b><Ic n={q.icon} s={16} />{q.name}</b><small>{mine ? 'Alguém já vai cuidar disso' : w && w !== 'Falta material' && !l.todo ? w : q.say}</small><Costs bag={q.cost} /></button>; })}</div>
    {l.straw > S.s.time && <p class="mut">Palha por mais {span(l.straw - S.s.time)}: a terra fica úmida e a planta cresce mais rápido.</p>}</>;
}
export function GroveP({ b }: { b: Building }) {
  const S = game.sim, k = groveK(b), n = groveSpots(S, b).length; return <><p class="line"><span>Mata</span><b>{num(k * 100)}%, {Math.round(n * Math.min(1, k * 1.2))} de {n} árvores</b></p><Bar v={k} c="#6fd08a" label="Mata" />
    <ul class="soilk two"><li style="--c:#7fdcff"><i /><span>Peixe para os barcos</span><b>+{num(k * GROVE.fish * 100)}%</b></li><li style="--c:#6fd08a"><i /><span>Cheia segurada em {GROVE.guard} m</span><b>{num(k * GROVE.block * 100)}%</b></li></ul><p class="mut">{S.s.env.waterQ < 30 ? 'A água suja atrasa as mudas.' : k < 0.5 ? 'As raízes ainda são finas. Os peixes chegam quando a mata fechar.' : 'Filhotes de peixe, caranguejos e garças vivem entre as raízes.'}</p></>;
}
const PH = { dock: 'No atracadouro', board: 'Esperando quem vai remar', up: 'Subindo o rio', run: 'Descendo', rapid: 'Na corredeira', home: 'Voltando' } as const, RPH = { dock: 'Parada', go: 'A caminho', load: 'Carregando', home: 'Voltando' } as const;
/** Mapa do rio em linha: nascente à esquerda, foz à direita, com corredeiras, canoa e balsa. */
function Line() {
  const S = game.sim, C = S.s.canoe!, r = river(S)!; const X = (x: number) => 10 + (x / r.len) * 260, wave = (x: number) => 26 + Math.sin(x * 0.05) * 6; let d = `M10 ${wave(10)}`; for (let x = 14; x <= 270; x += 4) d += `L${x} ${wave(x)}`;
  return <svg class="riverl" viewBox="0 0 280 62" role="img" aria-label="Rio da nascente à foz"><path d={d} stroke="#2f7f9e" stroke-width="13" fill="none" stroke-linecap="round" /><path d={d} stroke="#6fd0ee" stroke-width="2" stroke-dasharray="7 9" fill="none" opacity=".7" />{r.rapids.map((q) => <g key={q.x} transform={`translate(${X(q.x)} ${wave(X(q.x))})`}><path d="M-6 -4q3 -4 6 0t6 0M-6 1q3 -4 6 0t6 0M-6 6q3 -4 6 0t6 0" stroke="#fff" stroke-width="1.8" fill="none" /></g>)}{S.b(C.hub) && <circle cx={X(C.raft.ph === 'dock' && C.ph === 'dock' ? C.x : C.raft.x)} cy={wave(X(C.raft.x)) + 9} r="4.5" fill="#d9a35a" stroke="#0b1a20" stroke-width="1.5" />}<path d="M-8 -3q8 8 16 0l-3 6h-10z" transform={`translate(${X(C.x)} ${wave(X(C.x)) - 9})`} fill="#ff7a4d" stroke="#0b1a20" stroke-width="1" /><text x="8" y="58">nascente</text><text x="272" y="58" text-anchor="end">foz</text></svg>;
}
export function CanoeP() {
  const S = game.sim, C = S.s.canoe; if (!river(S)) return <p class="mut">Não há rio que dê para descer daqui.</p>; if (!C) return <p class="mut">Colocando a canoa na água.</p>; const w = whyNoRun(S), crew = paddlers(S), r = river(S)!, m = medal(S), out = C.ph !== 'dock';
  return <><h4>{C.name} <em>{PH[C.ph]}</em></h4><Line /><div class="kv"><span>Casco</span><Bar v={C.hull / 100} c={C.hull > 60 ? '#6ff0d8' : '#ffb35c'} label="Casco" /><em>{num(C.hull)}%</em></div>
    {out ? <><p class="line"><span>{crew.length ? listed(crew.map((c) => c.name)) : ''}</span><b>{r.rapids.length - Math.max(0, C.rap + 1)} corredeiras à frente</b></p>{bagN(C.loot) > 0 && <p class="line"><span>Na canoa</span><Costs bag={C.loot} /></p>}{C.ph !== 'board' && <div class="row"><Btn small icon="eye" onClick={() => game.rideCanoe()}>Acompanhar</Btn></div>}</>
      : <><div class="row"><Btn small kind="main" icon="canoe" disabled={!!w} onClick={() => { if (!launchRun(S)) { game.chime('dive'); game.rideCanoe(); } game.ui(); }}>Descer o rio</Btn>{w && <small class="lim">{w}{/raso/.test(w) ? `: ${num(riverFill(S) * 100)}% dele já tem água` : ''}</small>}</div><p class="mut">Duas pessoas remam até a nascente e descem {r.rapids.length} corredeiras. Você escolhe por onde passar, lendo a água.</p></>}
    <p class="line"><span>Descidas</span><b>{C.runs}{C.clean ? `, ${C.clean} sem bater` : ''}</b></p>{C.best !== null && <p class="line"><span>Melhor tempo</span><b>{span(C.best)}</b></p>}{m > 0 && <p class="mut">Quem rema aqui já tem nome: barcos {m * 5}% mais rápidos e {m * 2}% mais carga por pessoa.</p>}
    <details class="reads"><summary>Como ler a água</summary>{(Object.keys(LANES) as LaneKind[]).map((k) => <div key={k}><Lane k={k} n={3} /><span><b>{LANES[k].name}</b><small>{LANES[k].clue}</small></span></div>)}</details>
    <h4>Balsa de carga <em>{RPH[C.raft.ph]}</em></h4><p class="line"><span>A bordo</span>{bagN(C.raft.hold) ? <Costs bag={C.raft.hold} /> : <b>vazia</b>}</p><p class="line"><span>Já trouxe</span><b>{num(C.raft.got)} em {C.raft.trips} {C.raft.trips === 1 ? 'viagem' : 'viagens'}</b></p>
    <div class="row"><Btn small on={C.raft.on} icon="box" onClick={() => { C.raft.on = !C.raft.on; game.ui(); }}>{C.raft.on ? 'Balsa ligada' : 'Balsa parada'}</Btn></div><p class="mut">Recolhe materiais a até {CANOE.reach} m das margens, de lugares já explorados.</p></>;
}
/** Desenho da água em um dos três caminhos. */
function Lane({ k, n }: { k: LaneKind; n: number }) {
  const f = (i: number) => hash01(n * 5 + i, 3); return <svg viewBox="0 0 90 96" class="lanev" aria-hidden="true"><rect width="90" height="96" rx="9" fill={k === 'loot' ? '#2c6d80' : '#2a7d9c'} />
    {k === 'tongue' && <><path d="M8 0Q34 40 42 96H48Q56 40 82 0Z" fill="#4fb4d4" /><path d="M6 0Q34 42 41 96M84 0Q56 42 49 96" stroke="#d9f5ff" stroke-width="3" fill="none" /><path d="M8 40q8 6 14 22M82 40q-8 6-14 22M10 64q7 5 11 18M80 64q-7 5-11 18" stroke="#fff" stroke-width="2.4" fill="none" opacity=".7" /></>}
    {k === 'rock' && <><path d="M8 14q10 10 37 8t37-8M10 0q10 8 35 7t35-7" stroke="#9fdff2" stroke-width="2.4" fill="none" opacity=".7" /><path d="M22 46Q45 22 68 46Q45 38 22 46Z" fill="#66c3de" /><path d="M22 46Q45 22 68 46" stroke="#e8fbff" stroke-width="3" fill="none" />{Array.from({ length: 13 }, (_, i) => <circle key={i} cx={20 + f(i) * 50} cy={52 + f(i + 20) * 24} r={2.5 + f(i + 40) * 3.5} fill="#fff" opacity={0.9 - f(i) * 0.3} />)}<path d="M26 80q-4 8-10 16M64 80q4 8 10 16" stroke="#e8fbff" stroke-width="2.4" fill="none" opacity=".6" /></>}
    {k === 'loot' && <><path d="M8 18h30M50 26h28M10 84h24M56 78h24M12 40h16" stroke="#7fb9c6" stroke-width="2" opacity=".6" /><g stroke-linecap="round"><path d="M12 62L74 40" stroke="#6b4a33" stroke-width="9" /><path d="M20 38L70 66" stroke="#8a6245" stroke-width="7" /><path d="M56 34l9-10M30 68l-6 11" stroke="#6b4a33" stroke-width="4" /></g><rect x="38" y="44" width="16" height="13" rx="2" fill="#d9a35a" stroke="#6b4a33" stroke-width="1.5" /><path d="M38 50h16" stroke="#6b4a33" stroke-width="1.5" /></>}
  </svg>;
}
/** A escolha na corredeira: três caminhos, poucos segundos. */
export function RapidPill() {
  const S = game.sim, C = S.s.canoe, r = C && river(S); if (!C || !r || C.ph === 'dock' || C.ph === 'board') return null; const q = r.rapids[C.rap], crew = paddlers(S);
  if (C.ph !== 'rapid') return <button type="button" class="riding glass soon call2" onClick={() => game.rideCanoe()}><Ic n="canoe" s={18} /><span><b>{C.name}</b><small>{PH[C.ph]}{C.ph === 'run' && r.rapids[C.rap + 1] ? `, ${r.rapids[C.rap + 1].name} em ${num(Math.max(0, r.rapids[C.rap + 1].x - C.x))} m` : ''}</small></span></button>;
  return <div class="rapidc glass" role="group" aria-label={`Corredeira ${q.name}`}><header><span><b>{q.name}</b><small>{C.pick === null ? 'Por onde passar? Leia a água' : 'Segurem firme!'}</small></span>{crew.map((c) => <Portrait key={c.id} c={c} s={30} />)}</header><div class="lanes">{C.lanes.map((k, i) => <button type="button" key={i} class={cx(C.pick === i && 'on')} disabled={C.pick !== null} onClick={() => { choose(S, i); game.chime('select'); game.ui(); }}><Lane k={k} n={C.rap * 3 + i + C.runs} /><span>{['Esquerda', 'Meio', 'Direita'][i]}</span></button>)}</div><Bar v={C.pick === null ? 1 - C.t / CANOE.pick : 0} c="#ffb35c" h={5} label="Tempo para escolher" /><small class="mut">Sem resposta, a dupla decide: acerta em {num(steer(crew) * 100)}% das vezes.</small></div>;
}
