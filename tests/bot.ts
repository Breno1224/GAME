import { angle, offsetBearing } from '../src/core/math';
import { BUILDINGS, RECIPES, upgradeCost, type BId } from '../src/data/buildings';
import type { CampaignId } from '../src/data/campaigns/types';
import type { Bag, ResId } from '../src/data/resources';
import { TECHS } from '../src/data/techs';
import { R } from '../src/sim/planet/planet';
import { Sim } from '../src/sim/sim';
import type { Building } from '../src/sim/state';
import { NODE_YIELD } from '../src/sim/systems/jobs';
import { startResearch, techLock } from '../src/sim/systems/research';
import { choiceLock, choose, continueScene, poiDef } from '../src/sim/systems/exploration';
import { activateCore } from '../src/sim/systems/environment';
import { powerTotals } from '../src/sim/systems/power';
import { iceLock } from '../src/sim/systems/ice';
import { RECRUITS } from '../src/data/people';
import { recruit } from '../src/sim/systems/population';

/** Roteiro de um jogador aplicado: b=construir, t=pesquisar, e=explorar, u=melhorar, l=esteira. */
export const PLANS: Record<string, string> = {
  eden: `b:shelter b:collector b:field b:depot e:pod b:generator b:workshop t:tools t:sawmill b:sawmill t:smelting b:smelter t:packs t:mining b:drill:iron e:mine
    b:drill:coal t:solar b:solar b:solar b:generator b:lab t:farming t:soil b:composter b:soilStation e:cirrus t:conveyors l l t:factory b:factory b:solar b:solar b:drill:copper e:villa e:gaia t:storage t:waterTech
    b:purifier b:collector:raw t:refining b:refinery b:solar t:batteries b:batteryPlant b:bank t:air b:airPurifier e:satellite u:lab t:drones b:droneHub t:reforest b:reforest b:solar b:solar b:collector:raw t:alloys t:geothermal b:powerPlant t:magnetism b:magGen
    t:oxygen b:o2gen e:arca t:greenhouse b:greenhouse b:tank e:bastiao t:cores t:terraform b:airPurifier t:condensation b:condenser t:thermal b:tempControl b:powerPlant t:species b:bioCenter t:climate b:climate b:terraTower b:magGen b:o2gen e:prometeu
    t:atmosphere b:atmoCore t:fusion b:fusion t:planetCore b:planetCore core`,
  nexus: `b:shelter b:collector b:field b:depot e:n_pod b:generator b:workshop t:tools t:smelting b:smelter t:shielding b:shieldTower t:sawmill b:sawmill t:packs t:mining b:drill:iron b:drill:coal t:solar b:solar b:solar b:generator b:lab t:storage t:waterTech
    b:purifier b:collector:raw t:soil b:composter b:soilStation e:n_trench t:factory b:factory b:solar b:solar b:solar t:refining b:refinery t:air b:airPurifier e:n_lab b:drill:copper t:batteries b:batteryPlant b:bank e:n_base u:lab t:drones b:droneHub t:reforest b:reforest t:alloys t:geothermal b:powerPlant t:magnetism b:magGen b:magGen
    b:collector:raw t:oxygen b:o2gen e:n_vault t:cores t:terraform b:airPurifier b:shieldTower t:thermal b:tempControl b:powerPlant b:terraTower b:tank t:condensation b:condenser e:n_core t:atmosphere b:atmoCore t:fusion b:fusion t:planetCore b:planetCore core`,
  helios: `b:shelter b:collector b:field e:h_pod b:depot b:generator b:workshop t:tools t:smelting b:smelter t:shielding b:shieldTower t:sawmill b:sawmill t:packs t:mining b:drill:iron b:drill:coal b:field t:solar b:solar b:solar b:generator b:lab e:h_mine t:factory b:factory b:solar b:solar e:h_obs b:drill:copper t:batteries b:batteryPlant u:lab b:bank t:refining b:refinery e:h_sat t:drones b:droneHub
    t:alloys t:geothermal b:powerPlant t:magnetism b:magGen t:thermal b:tempControl b:tempControl t:storage t:waterTech t:oxygen b:o2gen b:magGen e:h_vault b:powerPlant t:air b:airPurifier t:soil b:composter b:soilStation b:purifier b:collector:raw b:magGen t:reforest b:reforest t:cores t:atmosphere b:atmoCore b:o2gen t:terraform b:airPurifier b:terraTower e:h_core
    t:fusion b:fusion b:atmoCore b:tempControl t:planetCore b:planetCore core`,
  boreas: `b:brazier b:shelter b:collector b:field b:depot e:b_light b:generator b:workshop t:tools t:smelting b:smelter t:sawmill b:sawmill t:suits t:packs b:heatTower b:field t:mining b:drill:iron b:drill:coal e:b_train t:solar b:solar b:solar b:generator b:lab t:factory b:factory e:b_school e:b_radio
    b:solar b:solar b:drill:copper t:batteries b:batteryPlant b:bank t:refining b:refinery u:lab t:alloys t:geothermal b:powerPlant t:thermal b:tempControl e:b_mirror t:cores t:mirrors b:sunMirror t:drones b:droneHub t:magnetism b:magGen b:magGen b:powerPlant b:sunMirror e:b_reactor t:storage t:waterTech b:purifier b:collector:raw t:soil b:composter b:soilStation
    t:oxygen b:o2gen b:magGen e:b_vault t:reforest b:reforest t:atmosphere b:atmoCore b:powerPlant t:air b:airPurifier t:terraform b:terraTower b:tempControl e:b_city t:fusion b:fusion b:atmoCore t:planetCore b:planetCore core`,
};
const RAW: ResId[] = ['wood', 'stone', 'sand', 'soil', 'fiber', 'iron', 'copper', 'aluminum', 'silicon', 'coal', 'crystal', 'seeds'];
const MAKES: Partial<Record<ResId, string[]>> = {};
for (const r of Object.values(RECIPES)) for (const o of Object.keys(r.out) as ResId[]) (MAKES[o] ??= []).push(r.id);

export class Bot {
  steps: string[]; done: string[] = [];
  private made: Record<string, number> = {};
  private linkTries = 0; private med = false;
  log: string[] = [];
  constructor(readonly sim: Sim, plan = PLANS[sim.def.id], readonly team = true) { this.steps = plan.trim().split(/\s+/); }

  /** Uma rodada de decisões, como um jogador que olha o painel a cada poucos segundos. */
  think() {
    const sim = this.sim, s = sim.s;
    if (s.scene) { this.scene(); return; }
    this.steps = this.steps.filter((st) => { if (!this.satisfied(st)) return true; this.done.push(st); return false; });
    if (s.time < 60 && !s.nodes.some((n) => n.marked)) s.nodes.map((n) => ({ n, d: angle(n.dir, sim.planet.base) })).filter((x) => x.n.type === 'scrap').sort((a, b) => a.d - b.d).slice(0, 1).forEach((x) => { x.n.marked = true; });
    // Pede reforços assim que há camas e provisões, e responde ao primeiro surto com um laboratório médico.
    if (this.team && s.stock.food > 24 && s.stock.water > 24) for (const id of RECRUITS) recruit(sim, id);
    if (this.team && !this.med && Object.values(s.health.dis).some((d) => d.seen) && sim.active('smelter').length) { this.med = true; this.steps.unshift('b:medlab'); }
    const win = this.steps.slice(0, 5);
    const need: Bag = {};
    const want = (b: Bag, k = 1) => { for (const [r, n] of Object.entries(b) as [ResId, number][]) need[r] = (need[r] ?? 0) + n * k; };
    let sites = s.buildings.filter((b) => b.state === 'site' || b.up).length;
    for (const b of s.buildings) { const x = b.state === 'site' ? b : b.up; if (x) for (const [r, n] of Object.entries(x.cost) as [ResId, number][]) want({ [r]: Math.max(0, n - (x.got[r] ?? 0)) }); }
    for (const st of win) {
      const [k, id, arg] = st.split(':');
      if (k === 'b') {
        const t = id as BId; if (!sim.unlocked(t)) continue;
        if (this.pending(st)) continue;
        want(BUILDINGS[t].cost);
        if (sites < 2 && this.nearly(BUILDINGS[t].cost)) { const b = this.build(t, arg); if (b) { this.made[st] = b.id; sites++; } }
      } else if (k === 't') {
        if (sim.tech(id) || s.research?.id === id) { if (s.research && !s.research.paid) want(TECHS[id].cost); continue; }
        if (techLock(sim, id)) continue;
        want(TECHS[id].cost);
        if (!s.research) startResearch(sim, id);
      } else if (k === 'u') {
        const b = sim.active(id as BId)[0]; if (b && !b.up && b.level < 2) { sim.upgrade(b); } if (b) want(upgradeCost(BUILDINGS[b.type], 1), b.up ? 0 : 1);
      } else if (k === 'e') this.explore(id);
      else if (k === 'l') this.link();
      else if (k === 'core') { if (!activateCore(sim) && !s.core.on) this.freePower(); }
    }
    if (sim.def.missions[s.mission]?.goals.some((g, i) => g.o.k === 'links' && s.goals[i] < 1) && sim.tech('conveyors')) this.link();
    this.supply(need);
    this.tune();
  }
  private pending(st: string) { const id = this.made[st]; return id !== undefined && !!this.sim.b(id); }
  private satisfied(st: string): boolean {
    const [k, id] = st.split(':'), sim = this.sim;
    if (k === 'b') { const b = sim.b(this.made[st]); if (b?.state === 'active') { delete this.made[st]; this.made[st + '#' + b.id] = b.id; return true; } return false; }
    if (k === 't') return sim.tech(id);
    if (k === 'u') return sim.active(id as BId).some((b) => b.level >= 2);
    if (k === 'e') return sim.s.pois[id] === 'done';
    if (k === 'l') { if (this.linkTries > 40) { this.linkTries = 0; return true; } if (sim.s.links.length >= this.done.filter((d) => d === 'l').length + 1) return true; return false; }
    if (k === 'core') return sim.s.ended;
    return true;
  }
  private nearly(cost: Bag) { let have = 0, tot = 0; for (const [r, n] of Object.entries(cost) as [ResId, number][]) { have += Math.min(n, this.sim.s.stock[r]); tot += n; } return tot === 0 || have / tot > 0.5; }

  private build(t: BId, arg?: string): Building | null {
    const sim = this.sim, base = sim.planet.base;
    if (t === 'drill') {
      const want = arg ?? 'iron';
      const c = sim.s.nodes.map((n, i) => ({ n, i, d: angle(n.dir, base) * R })).filter((x) => x.n.type === want && x.n.amount > 60 && !sim.s.buildings.some((b) => b.node === x.i)).sort((a, b) => a.d - b.d);
      for (const x of c.slice(0, 4)) for (let j = 0; j < 14; j++) for (const r of [5.2, 6.6]) { const d = offsetBearing(x.n.dir, (j / 14) * 6.28, r / R); if (!sim.whyNot(t, d)) { const b = sim.place(t, d, 0); if (b) { b.node = x.i; this.cable(d); return b; } } }
      return null;
    }
    for (let r = 9; r < 95; r += 1.6) for (let j = 0, n = Math.ceil(r * 1.4); j < n; j++) {
      const d = offsetBearing(base, (j / n) * 6.283 + r, r / R);
      if (!sim.whyNot(t, d)) { const b = sim.place(t, d, 0); if (b && arg === 'raw') b.recipe = 'c_raw'; return b; }
    }
    return null;
  }
  /** Põe torres de transmissão até a rede alcançar o ponto. */
  private cable(d: { x: number; y: number; z: number }) {
    const sim = this.sim, near = sim.s.buildings.filter((b) => b.type !== 'field' && b.type !== 'drill' && (BUILDINGS[b.type].use || BUILDINGS[b.type].gen || b.type === 'pylon')).sort((a, b) => angle(a.dir, d) - angle(b.dir, d))[0];
    if (!near || angle(near.dir, d) * R < 18) return;
    for (let k = 0.35; k < 0.75; k += 0.05) for (let j = 0; j < 8; j++) { const L = angle(near.dir, d); const p = offsetBearing({ x: near.dir.x + (d.x - near.dir.x) * k, y: near.dir.y + (d.y - near.dir.y) * k, z: near.dir.z + (d.z - near.dir.z) * k }, j, (j * 0.6) / R); const q = Math.hypot(p.x, p.y, p.z); const u = { x: p.x / q, y: p.y / q, z: p.z / q }; if (L * R < 60 && !sim.whyNot('pylon', u)) { sim.place('pylon', u, 0); return; } }
  }
  private explore(id: string) {
    const sim = this.sim, st = sim.s.pois[id]; if (st === 'hidden' || st === 'done') return;
    // Local preso no gelo: acende um braseiro ao lado e espera.
    const site = sim.planet.pois.find((p) => p.def.id === id)!;
    if (iceLock(sim, id)) { if (!sim.s.buildings.some((b) => b.type === 'brazier' && angle(b.dir, site.dir) * R < 18)) for (let r = 6; r < 15; r += 1.5) for (let j = 0; j < 12; j++) { const d = offsetBearing(site.dir, j * 0.524, r / R); if (!sim.whyNot('brazier', d)) { sim.place('brazier', d, 0); return; } } return; }
    if (sim.s.colonists.some((c) => c.task?.kind === 'explore' || c.queue.some((q) => q.kind === 'explore'))) return;
    const c = [...sim.s.colonists].sort((a, b) => (b.id === 'maya' ? 1 : 0) - (a.id === 'maya' ? 1 : 0)).find((x) => x.down <= 0 && Math.min(x.needs.food, x.needs.water, x.needs.temp, x.needs.rest) > 45 && x.health > 55);
    if (c) sim.order(c, { kind: 'explore', poi: id });
  }
  private scene() {
    const sim = this.sim, sc = sim.s.scene!; if (sc.result) { continueScene(sim); return; }
    const ch = poiDef(sim, sc.poi).steps[sc.step].choices; choose(sim, Math.max(0, ch.findIndex((c) => !choiceLock(sim, c, sc.who))));
  }
  private link() {
    this.linkTries++;
    const sim = this.sim, stores = sim.s.buildings.filter((b) => sim.isStore(b));
    for (const t of ['sawmill', 'smelter', 'drill', 'factory'] as BId[]) for (const b of sim.active(t)) for (const st of stores.sort((x, y) => angle(x.dir, b.dir) - angle(y.dir, b.dir))) {
      if (sim.s.links.some((l) => l.from === b.id || l.to === b.id)) continue;
      const p = t === 'drill' ? sim.planLink('belt', b, st) : sim.planLink('belt', st, b);
      if (p.why === 'Faltam materiais') { this.sim.s.targets.wood = Math.max(this.sim.s.targets.wood ?? 0, 20); continue; }
      if (!p.why && (t === 'drill' ? sim.link('belt', b, st) : sim.link('belt', st, b))) return;
    }
  }
  /** Converte o que falta em metas de coleta e receitas. */
  private supply(need: Bag) {
    const sim = this.sim, s = sim.s, floor: Bag = { wood: 24, stone: 14, fiber: 14, coal: 12, soil: 10, sand: 4, planks: 12, plates: 8, parts: 6, seeds: 8 };
    const later: Bag = sim.active('smelter').length ? { iron: 12, glass: 6, bricks: 6, electronics: 6, copper: 8, silicon: 8, pipes: 6 } : {};
    if (sim.active('refinery').length) Object.assign(later, { polymer: 6 }); if (sim.active('airPurifier').length) later.filter = 6; if (sim.active('soilStation').length) later.compost = 10; if (sim.active('batteryPlant').length) Object.assign(later, { aluminum: 8, battery: 2 });
    const tgt: Bag = { ...floor, ...later };
    for (const [r, n] of Object.entries(need) as [ResId, number][]) tgt[r] = (tgt[r] ?? 0) + n;
    // Expande processados em matéria-prima.
    const raw: Bag = {};
    const expand = (r: ResId, n: number, depth: number) => {
      const lack = depth === 0 ? n - s.stock[r] : n; if (lack <= 0) return;
      if (RAW.includes(r)) { raw[r] = (raw[r] ?? 0) + lack; return; }
      const rc = (MAKES[r] ?? []).map((id) => RECIPES[id]).find((x) => !x.tech || sim.tech(x.tech)); if (!rc || depth > 3) return;
      const k = lack / rc.out[r]!; for (const [q, m] of Object.entries(rc.in) as [ResId, number][]) expand(q, m * k, depth + 1);
    };
    for (const [r, n] of Object.entries(tgt) as [ResId, number][]) expand(r, n, 0);
    s.targets = {};
    for (const r of RAW) if ((raw[r] ?? 0) > 0) s.targets[r] = Math.min(sim.capOf(r) - 5, Math.ceil(s.stock[r] + raw[r]!));
    // Receita de cada fábrica: o item mais em falta.
    for (const b of s.buildings) {
      if (b.state !== 'active' || !['workshop', 'smelter', 'factory', 'batteryPlant', 'refinery'].includes(b.type)) continue;
      const opts = sim.recipesOf(b.type); let best = '', bs = 0;
      const others = s.buildings.filter((x) => x !== b && x.state === 'active' && x.recipe && !x.paused && x.type !== 'workshop').map((x) => x.recipe);
      for (const rc of opts) for (const o of Object.keys(rc.out) as ResId[]) {
        if (b.limit && s.stock[o] >= b.limit) continue; // a máquina pararia no limite de estoque
        const inter = this.interm(o, tgt), lack = (inter - s.stock[o]) / Math.max(8, inter);
        const can = Object.entries(rc.in).every(([r, n]) => s.stock[r as ResId] + (b.in[r as ResId] ?? 0) >= (n as number));
        const sc = lack * (can ? 1 : 0.15) * (b.type === 'workshop' && others.some((q) => q && RECIPES[q].out[o]) ? 0.5 : 1);
        if (sc > bs) { bs = sc; best = rc.id; }
      }
      if (best && best !== b.recipe && !b.busy) sim.setRecipe(b, best);
      b.paused = !best && b.type !== 'workshop' ? true : false;
    }
  }
  private interm(r: ResId, tgt: Bag): number {
    let n = tgt[r] ?? 0;
    for (const [q, m] of Object.entries(tgt) as [ResId, number][]) { const lack = m - this.sim.s.stock[q]; if (lack <= 0) continue; const rc = (MAKES[q] ?? []).map((id) => RECIPES[id]).find((x) => (!x.tech || this.sim.tech(x.tech)) && x.in[r]); if (rc) n += (lack / rc.out[q]!) * rc.in[r]!; }
    return n;
  }
  private freePower() { for (const b of this.sim.s.buildings) if (BUILDINGS[b.type].cat === 'industriais' && BUILDINGS[b.type].use) b.paused = true; }
  private tune() {
    const sim = this.sim, s = sim.s, e = s.env;
    for (const b of s.buildings) {
      if (b.state !== 'active') continue;
      if (b.type === 'reforest') { const r = sim.recipesOf('reforest'); const id = r[r.length - 1].id; if (!b.busy) sim.setRecipe(b, id); }
      if (b.type === 'greenhouse' && !b.busy) sim.setRecipe(b, s.stock.food < 50 ? 'g_food' : 'g_fiber');
      if (b.type === 'collector' && !b.busy) { const i = sim.active('collector').indexOf(b); if (i === 0 && s.stock.water < 40) sim.setRecipe(b, 'c_water'); }
      if (b.type === 'bioCenter' && !b.busy) { const o = ['insect', 'bird', 'hare', 'fish', 'deer'].find((x) => !s.species[x] && this.ok(x)); if (o) sim.setRecipe(b, 'sp_' + o); }
      b.prio = BUILDINGS[b.type].cat === 'ambientais' || BUILDINGS[b.type].cat === 'avancadas' ? 3 : 2;
    }
    void e;
  }
  private ok(id: string) { const e = this.sim.s.env; return id === 'insect' ? e.veg > 9 && e.temp < 46 : id === 'bird' ? e.veg > 17 && e.air > 43 && e.o2 > 12.6 : id === 'hare' ? e.veg > 23 && e.temp < 41 : id === 'fish' ? e.hydro > 36 && e.waterQ > 41 : e.veg > 35 && e.o2 > 15.2 && e.press > 75; }
}

export interface RunResult { sim: Sim; bot: Bot; minutes: number; missions: { t: number; what: string }[] }
/** Joga até o fim ou até `maxMin` minutos de jogo. */
export function play(campaign: CampaignId, maxMin = 200, onMinute?: (sim: Sim, bot: Bot, m: number) => void, team = true): RunResult {
  const sim = new Sim(campaign); sim.headless = true; sim.begin();
  const bot = new Bot(sim, undefined, team);
  let next = 0, minute = 0;
  while (!sim.s.ended && sim.s.time < maxMin * 60) {
    if (sim.s.time >= next || sim.s.scene) { bot.think(); next = sim.s.time + 4; }
    if (!sim.s.scene) sim.step();
    if (onMinute && sim.s.time / 60 >= minute) onMinute(sim, bot, minute++);
  }
  return { sim, bot, minutes: sim.s.time / 60, missions: sim.s.stats.timeline.filter((x) => x.what.startsWith('concluiu')) };
}
export { NODE_YIELD, powerTotals };
