import { angle, clamp, offsetBearing, tangentTo, frame, dot, type V3 } from '../../core/math';
import { DIAL, LISTEN, MAP_STATION, SONG_STATION, STORIES, TIP_STATION } from '../../data/radio';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { reveal, setPoi } from './exploration';
import { addRelic } from './museum';
import { nextSeason, seasonLeft } from './seasons';

export type StationKind = 'story' | 'tip' | 'map' | 'song';
export interface Station { kind: StationKind; name: string; freq: number; desc: string }
export const story = (sim: Sim) => STORIES[sim.def.id];
export const stations = (sim: Sim): Station[] => [{ kind: 'tip', ...TIP_STATION }, { kind: 'story', name: story(sim).name, freq: story(sim).freq, desc: story(sim).intro }, { kind: 'map', ...MAP_STATION }, { kind: 'song', ...SONG_STATION }];
/** O céu só carrega vozes distantes do anoitecer ao amanhecer. */
export const isNight = (sim: Sim) => sim.dayPhase >= 0.6;
export const antenna = (sim: Sim) => sim.s.buildings.find((b) => b.type === 'antenna' && b.state === 'active');
export function whyNoRadio(sim: Sim): string | null {
  const a = antenna(sim); if (!a) return 'Construa a Antena de rádio, na aba Básicas'; if (a.hp <= 0) return 'A antena está danificada'; if (a.paused) return 'A antena está pausada'; if (a.pw < 0.1) return 'A antena está sem energia';
  return isNight(sim) ? null : 'De dia só há chiado. Volte ao anoitecer';
}
/** Força do sinal de 0 a 1 em uma frequência. Tempestade atrapalha. */
export const signal = (sim: Sim, st: Station, f: number) => (whyNoRadio(sim) ? 0 : Math.exp(-(((f - st.freq) / DIAL.width) ** 2)) * (1 - 0.35 * clamp(sim.storm + sim.eventPower('blizzard') + sim.eventPower('flare'))));
export const tuned = (sim: Sim, f: number) => stations(sim).map((st) => ({ st, k: signal(sim, st, f) })).sort((a, b) => b.k - a.k)[0];
/** Um capítulo por noite. */
export const newPart = (sim: Sim) => sim.s.radio.part < story(sim).parts.length && sim.s.radio.day < sim.day;
export const needFor = (k: StationKind) => (k === 'story' ? LISTEN.part : LISTEN.tip);

/** Ouviu a estação com o sinal limpo pelo tempo necessário. Devolve o texto a mostrar. */
export function hear(sim: Sim, kind: StationKind): { title: string; text: string[]; note?: string } {
  const s = sim.s, r = s.radio; if (!r.found.includes(kind)) { r.found.push(kind); if (kind === 'story') sim.once('radio'); }
  if (kind === 'tip') return { title: TIP_STATION.name, text: bulletin(sim) };
  if (kind === 'song') { r.lull = s.time + LISTEN.lull; return { title: SONG_STATION.name, text: ['Um violão, uma concha servindo de caixa de som e alguém que canta baixinho para não acordar o planeta.', 'Enquanto a música durar, a equipe descansa 15% mais rápido.'] }; }
  if (kind === 'map') { if (r.tip >= sim.day) return { title: MAP_STATION.name, text: ['"Fim da transmissão. Repito: fim da transmissão. Por hoje chega de números."'] }; r.tip = sim.day; return { title: MAP_STATION.name, text: coords(sim) }; }
  const st = story(sim); if (!newPart(sim)) { const done = r.part >= st.parts.length; return { title: st.name, text: done ? [st.end] : ['Só o mar de chiado, e um "até amanhã" bem no fundo.'] }; }
  const n = r.part, p = st.parts[n]; r.part++; r.day = sim.day; if (p.gain) sim.give(p.gain);
  s.logs.push({ poi: `radio${n}`, place: `Rádio ${st.freq.toFixed(1).replace('.', ',')}`, title: `${st.name}: ${p.title}`, author: st.who, text: p.text.join('\n\n') + (p.note ? `\n\n${p.note}` : ''), t: Math.round(s.time) });
  if (n === 0) s.stats.timeline.push({ t: Math.round(s.time), what: `sintonizou "${st.name}"` });
  if (r.part >= st.parts.length) { s.stats.timeline.push({ t: Math.round(s.time), what: `ouviu "${st.name}" até o fim` }); addRelic(sim, 'l_radio'); sim.once('radio:end'); }
  return { title: `${n + 1}. ${p.title}`, text: p.text, note: p.note };
}
const mins = (t: number) => { const m = Math.max(1, Math.round(t / 60)); return `${m} ${m > 1 ? 'minutos' : 'minuto'}`; };
function bulletin(sim: Sim): string[] {
  const s = sim.s, out = ['"Boa madrugada. Aqui é o Boletim, direto da minha cozinha."'], left = s.events.next - s.time, w = sim.wind, v = s.volcanoes.map((x) => x.p / x.at).sort((a, b) => b - a)[0] ?? 0;
  out.push(s.events.active.length ? '"Tem coisa feia no céu agora mesmo. Fecha a janela e abraça alguém."' : left < 150 ? `"O joelho da minha avó está doendo. Em uns ${mins(left)} o tempo vira."` : `"Céu tranquilo por uns ${mins(left)}. Bom para começar obra comprida."`);
  out.push(`"${nextSeason(sim).name} chega em ${mins(seasonLeft(sim))}. ${w > 0.9 ? 'O vento está de levar chapéu.' : w < 0.4 ? 'Vento nenhum. Até a poeira sentou.' : 'Vento médio, bom para balão.'}"`);
  if (v > 0.75) out.push('"E a montanha andou roncando. Eu não dormiria encostado nela."'); return out;
}
const COMPASS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
/** Coordenadas da noite: primeiro uma ruína que ninguém viu, depois uma jazida rara, depois só mapa. */
function coords(sim: Sim): string[] {
  const P = sim.planet, base = P.base, dark = (d: V3) => !sim.explored[P.grid.cellAt(d)], D = (d: V3) => angle(d, base) * R;
  const poi = P.pois.filter((p) => sim.s.pois[p.def.id] === 'hidden').sort((a, b) => D(a.dir) - D(b.dir))[0], node = sim.s.nodes.filter((n) => (n.type === 'crystal' || n.type === 'aluminum' || n.type === 'copper') && n.amount > 0 && dark(n.dir)).sort((a, b) => D(a.dir) - D(b.dir) + (a.type === 'crystal' ? -40 : 0) - (b.type === 'crystal' ? -40 : 0))[0], fall = P.falls.find((f) => dark(f.lip));
  let at: V3 | null = null, what = ''; if (poi) { at = poi.dir; setPoi(sim, poi.def.id, 'signal'); what = 'Um lugar com nome, segundo os números.'; } else if (node) { at = node.dir; what = node.type === 'crystal' ? 'Cristais, segundo os números.' : 'Uma jazida, segundo os números.'; } else if (fall) { at = fall.lip; what = 'Água caindo, segundo os números.'; }
  else for (let k = 0; k < 40 && !at; k++) { const q = offsetBearing(base, sim.rng.range(0, 6.283), sim.rng.range(40, 320) / R); if (dark(q)) { at = q; what = 'Só território, segundo os números. Mas agora é território conhecido.'; } }
  if (!at) return ['"Sete, sete, zero. Não resta nenhum ponto escuro no mapa. Parabéns. Vou ler receitas a partir de amanhã."'];
  reveal(sim, at, poi && at === poi.dir ? 16 : 26); const F = frame(base), t = tangentTo(base, at), b = (Math.atan2(dot(t, F.east), dot(t, F.north)) * 180) / Math.PI, deg = Math.round((b + 360) % 360), m = Math.round(D(at));
  sim.toast('find', `Coordenadas da noite: ${m} m a ${COMPASS[Math.round(deg / 45) % 8]}`, at, 'radio'); return [`"${String(deg).padStart(3, '0').split('').join(', ')}. Pausa. ${String(m).padStart(3, '0').split('').join(', ')}. Repito."`, `${what} Fica a ${m} metros da base, a ${COMPASS[Math.round(deg / 45) % 8]}. O mapa já mostra.`];
}
