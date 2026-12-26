import { library } from './library';
import { angle } from '../../core/math';
import { RESOURCES, isFluid, type Bag, type ResId } from '../../data/resources';
import { BUILDINGS, RECIPES } from '../../data/buildings';
import { TECHS } from '../../data/techs';
import type { NodeType } from '../../data/campaigns/types';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Building, Colonist, JobCat, Robot, Task } from '../state';
import { bufferCycles, canCycle, inputRoom, outputTotal, overLimit } from './production';
import { labFor } from './research';
import { studyTarget } from './health';
import { stage } from './population';
import { autoKeep } from './auto';
import { sewing } from './clothes';
import { toStudy } from './fossils';
import { giantJobs } from './giant';
import { desk, pendingInsc } from './lang';
import { shapeSpot } from './shape';
import { traitCarry } from './social';

export const NODE_YIELD: Record<NodeType, ResId[]> = {
  tree: ['wood'], bush: ['fiber', 'fiber', 'fiber', 'seeds'], rock: ['stone'], sand: ['sand'], soil: ['soil'],
  iron: ['iron'], copper: ['copper'], aluminum: ['aluminum'], silicon: ['silicon'], coal: ['coal'], crystal: ['crystal'],
  scrap: ['parts', 'plates', 'parts', 'electronics'], puddle: ['rawWater'], ice: ['rawWater'],
};
export const NODE_NAME: Record<NodeType, string> = {
  tree: 'Árvore morta', bush: 'Arbusto seco', rock: 'Afloramento de pedra', sand: 'Duna de areia', soil: 'Barranco de terra', iron: 'Jazida de ferro',
  copper: 'Jazida de cobre', aluminum: 'Jazida de alumínio', silicon: 'Jazida de silício', coal: 'Veio de carvão', crystal: 'Cristais energéticos', scrap: 'Sucata', puddle: 'Poça contaminada', ice: 'Bloco de gelo antigo',
};
/** Segundos por unidade coletada à mão. */
export const NODE_TIME: Record<NodeType, number> = {
  tree: 1.15, bush: 0.95, rock: 1.35, sand: 0.95, soil: 0.95, iron: 1.8, copper: 1.8, aluminum: 1.8, silicon: 1.8, coal: 1.6, crystal: 3.2, scrap: 1.7, puddle: 0.7, ice: 0.9,
};

export const bagKg = (b: Bag) => (Object.entries(b) as [ResId, number][]).reduce((s, [r, n]) => s + n * RESOURCES[r].kg, 0);
export const bagN = (b: Bag) => Object.values(b).reduce((s, n) => s + (n ?? 0), 0);
export const carryKg = (sim: Sim, c?: Colonist) => 26 * sim.mult('carry') * (c && stage(c) !== 'adult' ? (stage(c) === 'elder' ? 0.75 : 0.6) : 1) * (c ? traitCarry(c) : 1);

/** O que já está a caminho de uma construção, para ninguém levar em dobro. */
export function incoming(sim: Sim, id: number, except?: object): Bag {
  const out: Bag = {};
  const add = (b?: Bag) => { if (b) for (const [r, n] of Object.entries(b) as [ResId, number][]) out[r] = (out[r] ?? 0) + n; };
  for (const c of sim.crew) if (c !== except && c.task && c.task.b === id && (c.task.kind === 'haul' || c.task.kind === 'build')) add(c.task.bag);
  for (const d of sim.s.drones) if (d !== except && d.job?.b === id && d.job.kind === 'haul') add(d.job.bag);
  for (const l of sim.s.links) if (l.to === id) for (const it of l.items) out[it.res] = (out[it.res] ?? 0) + 1;
  return out;
}
const linked = (sim: Sim, b: Building, dir: 'in' | 'out', r: ResId) =>
  sim.s.links.some((l) => (dir === 'in' ? l.to === b.id && sim.isStore(sim.b(l.from)!) : l.from === b.id) && (l.kind === 'pipe') === isFluid(r));

/** Materiais que faltam em uma obra ou melhoria. */
export function siteMissing(sim: Sim, b: Building, except?: object): Bag {
  const src = b.state === 'site' ? b : b.up; if (!src) return {};
  const inc = incoming(sim, b.id, except), out: Bag = {}, trip = !!b.up?.cargo;
  for (const [r, n] of Object.entries(src.cost) as [ResId, number][]) {
    let m = n - (src.got[r] ?? 0) - (inc[r] ?? 0);
    // Foguete nenhum vale a água e a comida de hoje.
    if (trip && RESERVE[r]) m = Math.min(m, Math.floor(sim.s.stock[r] - RESERVE[r]!));
    if (m > 0) out[r] = m;
  }
  return out;
}
export const siteReady = (b: Building) => { const s = b.state === 'site' ? b : b.up; return !!s && (Object.entries(s.cost) as [ResId, number][]).every(([r, n]) => (s.got[r] ?? 0) >= n); };

/** Reserva que as máquinas nunca tocam: a equipe bebe, come e semeia primeiro. */
export const RESERVE: Bag = { water: 14, food: 14, seeds: 5 };
/** Pesquisa à espera de material: as máquinas que só cuidam do planeta não gastam o que falta para ela começar. */
const promised = (sim: Sim, b: Building, r: ResId) => { const q = sim.s.research, rc = b.recipe ? RECIPES[b.recipe] : null; return q && !q.paid && rc && (rc.env || rc.species) ? TECHS[q.id].cost[r] ?? 0 : 0; };
export const spare = (sim: Sim, b: Building, r: ResId) => Math.floor(sim.s.stock[r] - (b.state === 'active' && !b.up && b.type !== 'field' ? Math.max(RESERVE[r] ?? 0, promised(sim, b, r)) : 0));

/** Enche uma bolsa com o que há em estoque, até o limite de peso. */
export function pack(sim: Sim, want: Bag, kg: number, dest?: Building): Bag {
  const out: Bag = {}; let left = kg;
  for (const [r, n] of Object.entries(want) as [ResId, number][]) {
    const have = dest ? spare(sim, dest, r) : Math.floor(sim.s.stock[r]);
    const k = Math.min(n, have, Math.floor(left / RESOURCES[r].kg + 1e-6));
    if (k > 0) { out[r] = k; left -= k * RESOURCES[r].kg; }
  }
  return out;
}

/** O que uma máquina gostaria de receber agora. */
export function wants(sim: Sim, b: Building, except?: object): Bag {
  const out: Bag = {}, def = BUILDINGS[b.type];
  if (b.state !== 'active' || b.paused || b.hp <= 0) return out;
  const inc = incoming(sim, b.id, except);
  if (def.fuel) {
    // Usa o primeiro combustível disponível.
    const f = def.fuel.find((x) => sim.s.stock[x.res] >= 2) ?? def.fuel[0];
    const have = def.fuel.reduce((s, x) => s + (b.in[x.res] ?? 0) + (inc[x.res] ?? 0), 0);
    if (have < 5) out[f.res] = 12 - have;
  }
  const rc = b.recipe ? RECIPES[b.recipe] : null;
  if (rc && !overLimit(sim, b)) for (const [r, n] of Object.entries(rc.in) as [ResId, number][]) {
    const m = inputRoom(b, r, n) - (inc[r] ?? 0);
    // Só pede quando couber meia carga, ou quando a máquina está prestes a parar.
    if (m >= (n * bufferCycles(b)) / 2 || ((b.in[r] ?? 0) + (inc[r] ?? 0) < n * 2 && m > 0)) out[r] = m;
  }
  return out;
}

const RAW = new Set<ResId>(Object.values(NODE_YIELD).flat());
/** Metas do jogador e da coleta automática, somadas ao que as obras em andamento pedem e só se consegue coletando. */
export function demand(sim: Sim): Bag {
  const out: Bag = { ...sim.s.targets }, sites: Bag = {}, auto = autoKeep(sim);
  for (const r of Object.keys(auto) as ResId[]) out[r] = Math.max(out[r] ?? 0, auto[r]!);
  for (const b of sim.s.buildings) if (b.state === 'site' || b.up) for (const [r, n] of Object.entries(siteMissing(sim, b)) as [ResId, number][]) if (RAW.has(r)) sites[r] = (sites[r] ?? 0) + n;
  for (const r of Object.keys(sites) as ResId[]) out[r] = Math.max(out[r] ?? 0, Math.min(sites[r]!, sim.capOf(r)));
  return out;
}

/** O que um adolescente já ajuda a fazer. */
const LIGHT = new Set<JobCat>(['haul', 'gather', 'farm']);
/** Gente demais na mesma obra só atrapalha. */
const CREW = 5, DIGGERS = 3;
interface Cand { task: Task; cat: JobCat; score: number }

/** Escolhe a próxima tarefa automática de um colono, por prioridade e distância. */
export function pickJob(sim: Sim, c: Colonist): Task | null {
  const s = sim.s, kg = carryKg(sim, c);
  let best: Cand | null = null;
  const T = (kind: Task['kind'], x: Partial<Task>): Task => ({ kind, phase: 0, t: 0, ...x });
  const offer = (cat: JobCat, d: { x: number; y: number; z: number }, make: () => Task | null, bonus = 0) => {
    const p = c.prio[cat]; if (!p || (teen && !LIGHT.has(cat))) return;
    const score = p * 100 + bonus - Math.min(90, angle(c.pos, d) * R * 0.6);
    if (best && score <= best.score) return;
    const task = make(); if (task) best = { task, cat, score };
  };
  // Quem já está em cada tarefa: ninguém disputa a mesma bancada nem a mesma jazida.
  const busy = new Map<string, number>(), at = (kind: string, key: number | undefined) => { if (key !== undefined) busy.set(kind + key, (busy.get(kind + key) ?? 0) + 1); };
  for (const x of sim.crew) if (x !== c && x.task) at(x.task.kind, x.task.b ?? x.task.node);
  const taken = (kind: Task['kind'], key: number) => (busy.get(kind + key) ?? 0) > 0, teen = stage(c) === 'teen', fixer = (c as Robot).mode === 'repair';

  for (const b of s.buildings) {
    const def = BUILDINGS[b.type];
    if ((b.state === 'site' || b.up) && (busy.get('build' + b.id) ?? 0) < CREW) {
      offer('build', b.dir, () => {
        if (siteReady(b)) return T('build', { b: b.id });
        const bag = pack(sim, siteMissing(sim, b), kg);
        return bagN(bag) ? T('build', { b: b.id, bag }) : null;
      }, b.state === 'site' ? 20 : 0);
    }
    if (b.state !== 'active' || b.fire) continue;
    if (b.hp < (fixer ? 88 : 65) && !taken('repair', b.id)) offer('repair', b.dir, () => T('repair', { b: b.id }), b.hp < 35 ? 60 : 10);
    // Abastecer
    const w = wants(sim, b);
    for (const r of Object.keys(w) as ResId[]) if (linked(sim, b, 'in', r)) delete w[r];
    if (bagN(w)) offer('haul', b.dir, () => {
      const bag = pack(sim, w, kg, b);
      const rc = b.recipe ? RECIPES[b.recipe] : null;
      // Não leva migalhas: só vale a viagem se completar ao menos um ciclo ou for combustível.
      if (rc && bagN(bag) && !def.fuel) { const ok = (Object.entries(bag) as [ResId, number][]).some(([r, n]) => n >= (rc.in[r] ?? 1) || (b.in[r] ?? 0) + n >= (rc.in[r] ?? 1)); if (!ok) return null; }
      return bagN(bag) ? T('haul', { b: b.id, bag }) : null;
    }, (def.fuel ? 40 : 0) + (b.prio - 2) * 25 + (b.status === 'noInput' ? 40 : 0));
    // Retirar produção
    const outN = outputTotal(b);
    if (outN >= 1 && b.type !== 'cableStation' && !taken('collect', b.id) && !s.drones.some((d) => d.job?.kind === 'collect' && d.job.b === b.id)) {
      const kinds = (Object.keys(b.out) as ResId[]).filter((r) => (b.out[r] ?? 0) >= 1 && !linked(sim, b, 'out', r) && s.stock[r] < sim.capOf(r));
      const n = kinds.reduce((q, r) => q + (b.out[r] ?? 0), 0);
      const low = kinds.some((r) => s.stock[r] < 6);
      if (n >= 14 || (n >= 2 && (low || b.status === 'full'))) offer('haul', b.dir, () => T('collect', { b: b.id }), low ? 30 : b.status === 'full' ? 20 : -10);
    }
    if (b.type === 'field' && b.land?.todo && !taken('tend', b.id)) offer('farm', b.dir, () => T('tend', { b: b.id }), 45);
    // Operar bancadas e cuidar de campos
    const rc = b.recipe ? RECIPES[b.recipe] : null;
    if (rc?.manual && !b.paused && !taken('operate', b.id)) {
      if (b.type === 'field') { if (b.stage === 'ready' || (b.stage === 'empty' && canCycle(sim, b))) offer('farm', b.dir, () => T('operate', { b: b.id }), b.stage === 'ready' ? 40 : 25); }
      else if ((canCycle(sim, b) || b.busy) && !overLimit(sim, b)) offer(b.type === 'medlab' ? 'health' : 'craft', b.dir, () => T('operate', { b: b.id }));
    }
    if (b.type === 'medlab' && !b.paused && b.hp > 0 && !taken('study', b.id) && studyTarget(sim)) offer('health', b.dir, () => T('study', { b: b.id }), 25);
    if (b.type === 'atelier' && !b.paused && b.hp > 0 && !taken('sew', b.id) && sewing(sim)) offer('craft', b.dir, () => T('sew', { b: b.id }), 35);
    if (b.type === 'viveiro' && !b.paused && b.hp > 0 && !taken('fossil', b.id) && toStudy(sim)) offer('research', b.dir, () => T('fossil', { b: b.id }), 20);
    if (def.research && !taken('research', b.id) && labFor(sim, b)) offer('research', b.dir, () => T('research', { b: b.id }), def.id === 'lab' ? 10 : 0);
  }
  // Obras de terra pedidas e sítios de fósseis já encontrados, quando alguém entende do assunto.
  for (const o of s.shapes) if (!o.done && (busy.get('shape' + o.id) ?? 0) < DIGGERS) offer('build', shapeSpot(sim, o), () => T('shape', { node: o.id }), 15);
  if (sim.tech('paleo')) for (const q of s.fossils.sites) if (q.known && q.left > 0 && !taken('excavate', q.id) && angle(q.d, sim.planet.base) * R < 95) offer('research', q.d, () => T('excavate', { node: q.id }), 5);
  for (const j of giantJobs(sim)) offer(j.kind === 'mend' ? 'build' : 'gather', j.d, () => T(j.kind, { poi: j.id }), 30);
  for (const q of s.lang.stones) if (q.known && !s.lang.copied.includes(q.id) && !s.colonists.some((o) => o.task?.kind === 'copy' && o.task.poi === q.id) && angle(q.d, sim.planet.base) * R < 70) offer('research', q.d, () => T('copy', { poi: q.id }), 8);
  for (const id of Object.keys(s.lens.work)) if (s.colonists.filter((o) => o.task?.kind === 'raise' && o.task.poi === id).length < 3) { const p = sim.planet.pois.find((q) => q.def.id === id); if (p) offer('build', p.dir, () => T('raise', { poi: id }), 25); }
  { const L = s.library, b = L.torn.length ? library(sim) : null; if (b && !b.paused && !taken('book', b.id)) offer('research', b.dir, () => T('book', { b: b.id }), 12); for (const q of L.chests) if (q.known && !q.open && !s.colonists.some((o) => o.task?.kind === 'chest' && o.task.poi === q.id) && angle(q.d, sim.planet.base) * R < 90) offer('research', q.d, () => T('chest', { poi: q.id }), 6); }
  if (!s.research && s.colonists.length > 2 && !s.colonists.some((o) => o.task?.kind === 'decode')) { const b = desk(sim); if (b && pendingInsc(sim).length) offer('research', b.dir, () => T('decode', { b: b.id }), -5); }
  // Coleta marcada e metas de estoque
  if (c.prio.gather) {
    const need = new Set<ResId>(), goal = demand(sim); let urge = 0;
    for (const [r, n] of Object.entries(goal) as [ResId, number][]) if (n > 0 && s.stock[r] < n) { need.add(r); urge = Math.max(urge, 1 - s.stock[r] / n); }
    let bi = -1, bs = -1e9, far = 0;
    s.nodes.forEach((n, i) => {
      if (n.amount <= 0) return;
      const main = NODE_YIELD[n.type];
      const want = n.marked ? 1 : main.some((r) => need.has(r)) && sim.explored[n.cell] ? 0.5 : 0;
      if (!want || !main.some((r) => s.stock[r] < sim.capOf(r))) return;
      const d = angle(n.dir, c.pos) * R; if (!n.marked && d > 150) return;
      // Entre as metas, primeiro o que está mais em falta.
      const lack = Math.max(0, ...main.map((r) => (need.has(r) ? 1 - s.stock[r] / goal[r]! : 0)));
      // O que acabou de vez compensa uma viagem longa.
      const q = want * 40 + lack * 45 + lack ** 4 * 70 - d - 12 * Math.min(4, busy.get('gather' + i) ?? 0);
      if (q > bs) { bs = q; bi = i; far = lack > 0.97 ? Math.min(24, d * 0.3) : 0; }
    });
    if (bi >= 0) offer('gather', s.nodes[bi].dir, () => T('gather', { node: bi }), s.nodes[bi].marked ? 30 : urge * 35 + far); // o que acabou não perde para uma tarefa qualquer só por ficar longe
  }
  return best ? (best as Cand).task : null;
}
