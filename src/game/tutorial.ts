import { BUILDINGS, type BId } from '../data/buildings';
import { PEOPLE, RECRUITS, RECRUIT_COST } from '../data/people';
import type { ResId } from '../data/resources';
import { RESOURCES } from '../data/resources';
import { angle, type V3 } from '../core/math';
import { R } from '../sim/planet/planet';
import { NODE_YIELD } from '../sim/systems/jobs';
import type { Game } from './game';

/** Um passo do guia: o que fazer, como saber que foi feito e o atalho que ajuda. */
export interface Step {
  id: string; title: string; text: (g: Game, touch: boolean) => string;
  /** Vazio: o passo avança pelo botão. */
  done?: (g: Game) => boolean;
  list?: (g: Game) => { t: string; v: number; n: number }[];
  act?: { label: string; icon: string; run: (g: Game) => void; show?: (g: Game) => boolean };
  /** Botão da barra de ações que pisca. */
  glow?: string; next?: string;
  /** Passo que só existe em alguns planetas. */
  only?: (g: Game) => boolean;
}
export const stepsOf = (g: Game) => STEPS.filter((s) => !s.only || s.only(g));
const has = (g: Game, id: BId, active = false) => g.sim.s.buildings.some((b) => b.type === id && (!active || b.state === 'active'));
const cost = (...ids: BId[]) => { const o: Partial<Record<ResId, number>> = {}; for (const i of ids) for (const [r, n] of Object.entries(BUILDINGS[i].cost) as [ResId, number][]) o[r] = (o[r] ?? 0) + n; return o; };
/** A jazida mais próxima da base que rende o recurso pedido. */
export function nearest(g: Game, r: ResId, skip = new Set<number>()): number | null {
  const S = g.sim; let best: number | null = null, bd = 1e9;
  S.s.nodes.forEach((n, i) => { if (n.amount <= 0 || skip.has(i) || !NODE_YIELD[n.type].includes(r) || !S.explored[n.cell]) return; const d = angle(n.dir, S.planet.base); if (d < bd) { bd = d; best = i; } });
  return best;
}
const openBuild = (id: BId) => (g: Game) => { g.focusBuild = id; g.panel = null; g.toggle('build'); };
const NEED = cost('shelter');
/** Metas que cobrem o abrigo e as primeiras obras. */
const STOCK: [ResId, number][] = [['wood', 60], ['stone', 40], ['fiber', 24]];
export const STEPS: Step[] = [
  { id: 'hello', title: 'Primeiro, sobreviver', next: 'Começar', text: (g) => `Três coisas mantêm a colônia viva: ${g.sim.ice ? 'calor, água limpa e alimento' : 'um abrigo contra o calor, água limpa e alimento'}. Este guia mostra a ordem e termina em poucos minutos.` },
  { id: 'camera', title: 'Olhe em volta', text: (_g, t) => (t ? 'Arraste com um dedo para andar pelo planeta. Afaste e aproxime com dois dedos.' : 'Segure o botão direito e arraste para andar pelo planeta. Gire a rolagem para aproximar e afastar.'), done: (g) => g.tut.pan > 7 && g.tut.zoom > 0.12,
    list: (g) => [{ t: 'Mover a câmera', v: Math.min(1, g.tut.pan / 7), n: 1 }, { t: 'Aproximar ou afastar', v: Math.min(1, g.tut.zoom / 0.12), n: 1 }] },
  { id: 'order', title: 'Dê a primeira ordem', text: (_g, t) => (t ? 'Toque em Alex. Depois segure o dedo sobre uma árvore seca até a ordem sair.' : 'Clique em Alex com o botão esquerdo. Depois clique com o botão direito em uma árvore seca.'), done: (g) => g.sim.s.colonists.some((c) => c.task?.order && c.task.kind === 'gather') || (g.sim.s.stats.gathered.wood ?? 0) >= 4,
    act: { label: 'Mostrar uma árvore', icon: 'eye', run: (g) => { const i = nearest(g, 'wood'); if (i !== null) { const d = g.sim.s.nodes[i].dir; g.focus(d, 28); g.ping(d, '#ffb648'); } } } },
  { id: 'fire', title: 'Acenda o primeiro braseiro', glow: 'build', only: (g) => !!g.sim.ice, text: (g) => (has(g, 'brazier') ? 'A equipe leva pedra e madeira até a obra. Depois de aceso, abasteça: ele queima madeira ou carvão dia e noite.' : 'O chão está congelado e nada cresce nele. Um Braseiro de degelo abre um círculo de terra úmida e aquece quem trabalha perto.'), done: (g) => has(g, 'brazier', true),
    list: (g) => { const b = g.sim.s.buildings.find((x) => x.type === 'brazier'); return b ? [{ t: 'Obra', v: Math.round(b.progress * 100), n: 100 }] : []; },
    act: { label: 'Abrir Construção', icon: 'build', run: openBuild('brazier'), show: (g) => !has(g, 'brazier') } },
  { id: 'stock', title: 'Junte material para o abrigo', text: () => 'Com metas de estoque, a equipe sai sozinha para coletar o que falta, sem ordem para cada viagem. Se preferir não pensar nisso, ligue a Coleta automática, logo abaixo da equipe.', done: (g) => has(g, 'shelter') || (Object.entries(NEED) as [ResId, number][]).every(([r, n]) => g.sim.s.stock[r] >= n),
    list: (g) => (Object.entries(NEED) as [ResId, number][]).map(([r, n]) => ({ t: RESOURCES[r].name, v: Math.floor(g.sim.s.stock[r]), n })),
    act: { label: 'Definir metas de estoque', icon: 'target', show: (g) => STOCK.some(([r, n]) => (g.sim.s.targets[r] ?? 0) < n), run: (g) => { for (const [r, n] of STOCK) g.sim.s.targets[r] = Math.max(g.sim.s.targets[r] ?? 0, n); g.sim.toast('info', 'Metas definidas: a equipe já saiu para coletar. Ajuste quando quiser em Trabalho.'); } } },
  { id: 'shelter', title: 'Erga o abrigo', glow: 'build', text: (g) => (has(g, 'shelter') ? 'A obra começou. A equipe leva os materiais e constrói sozinha.' : 'Abra Construção, escolha Abrigo e clique em um terreno plano perto da cápsula.'), done: (g) => has(g, 'shelter', true),
    list: (g) => { const b = g.sim.s.buildings.find((x) => x.type === 'shelter'); return b ? [{ t: 'Obra', v: Math.round(b.progress * 100), n: 100 }] : []; },
    act: { label: 'Abrir Construção', icon: 'build', run: openBuild('shelter'), show: (g) => !has(g, 'shelter') } },
  { id: 'water', title: 'Garanta água e alimento', glow: 'build', text: () => 'O Coletor tira água limpa do ar. O Campo de cultivo dá alimento, com alguém para semear e colher. Se faltar material para uma obra, a equipe vai buscar.', done: (g) => has(g, 'collector', true) && has(g, 'field', true),
    list: (g) => (['collector', 'field'] as BId[]).map((i) => ({ t: BUILDINGS[i].name, v: has(g, i, true) ? 1 : has(g, i) ? 0.5 : 0, n: 1 })),
    act: { label: 'Abrir Construção', icon: 'build', run: (g) => openBuild(has(g, 'collector') ? 'field' : 'collector')(g), show: (g) => !has(g, 'collector') || !has(g, 'field') } },
  { id: 'people', title: 'Traga mais gente', glow: 'people', next: 'Agora não', text: () => `Lia cuida de medicina e pesquisa, Téo de mineração. Cada chegada pede uma cama, ${RECRUIT_COST.water} de água e ${RECRUIT_COST.food} de alimento. Chame alguém quando der.`, done: (g) => RECRUITS.some((i) => g.sim.s.colonists.some((c) => c.id === i) || g.sim.s.pop.arrivals.some((a) => a.id === i)),
    list: (g) => RECRUITS.map((i) => ({ t: PEOPLE[i].name, v: g.sim.s.colonists.some((c) => c.id === i) ? 1 : g.sim.s.pop.arrivals.some((a) => a.id === i) ? 0.5 : 0, n: 1 })),
    act: { label: 'Abrir População', icon: 'users', run: (g) => { g.panel = null; g.toggle('people'); } } },
  { id: 'end', title: 'A colônia é sua', next: 'Concluir guia', text: (g) => `${g.sim.s.auto.on ? '' : 'Ligue a Coleta automática para a equipe buscar materiais por conta própria. '}Siga as missões no quadro à esquerda. Uma Moradia familiar abre espaço para filhos. Quando alguém adoecer, construa o Laboratório médico para estudar a doença e vacinar a todos.` },
];
/** Lugar do mundo que o passo atual aponta, para o marcador. */
export function tutorTarget(g: Game): { dir: V3; text: string } | null {
  const st = STEPS[g.sim.s.tutorial]; if (!st || g.panel || g.mode) return null;
  if (st.id === 'order') { const i = nearest(g, 'wood'); return i === null ? null : { dir: g.sim.s.nodes[i].dir, text: 'Árvore seca' }; }
  return null;
}
/** Acompanha a câmera e avança o guia quando o passo foi cumprido. */
export class Tutor {
  pan = 0; zoom = 0; hold = 0; private last: { x: number; y: number; z: number; d: number } | null = null;
  tick(g: Game, dt: number) {
    const s = g.sim.s, st = STEPS[s.tutorial]; if (!st) return; const t = g.world.rig.target, w = Math.log(g.world.rig.want);
    if (this.last && st.id === 'camera') { const mv = angle(t, this.last) * R; if (mv < 30) this.pan += mv; this.zoom += Math.abs(w - this.last.d); }
    this.last = { x: t.x, y: t.y, z: t.z, d: w };
    if (st.only && !st.only(g)) return this.go(g, s.tutorial + 1);
    if (st.done?.(g)) { this.hold += dt; if (this.hold > 0.9) this.go(g, s.tutorial + 1); } else this.hold = 0;
  }
  go(g: Game, n: number) {
    this.hold = 0; this.last = null; if (n >= STEPS.length) return g.endGuide();
    g.sim.s.tutorial = n; if (n > 1) g.chime('good'); g.ui();
  }
}
