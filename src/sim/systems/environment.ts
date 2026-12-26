import { nursery } from './grove';
import { CORAL } from '../../data/deep';
import { coralSum } from './sub';
import { angle, clamp, lerp, smoothstep, type V3 } from '../../core/math';
import { BUILDINGS, RECIPES, levelSpeed, type EnvKey } from '../../data/buildings';
import { TRAIL } from '../../data/legends';
import { INDICATORS, IND } from '../../data/indicators';
import { SPECIES, speciesOk } from '../../data/species';
import { WILD, wildTarget } from '../../data/wild';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { EnvState } from '../state';
import { sfx } from './seasons';
import { ash } from './volcano';
import { orbitCool } from './orbit';
import { SHAPING } from '../../data/shape';
import { damCount, greenways } from './shape';
import { wildBio } from './fossils';

export interface EnvInfo { cap: number; by: string | null; trend: number; machines: number }
export type EnvReport = Record<EnvKey, EnvInfo>;
const reports = new WeakMap<Sim, EnvReport>();
export const envReport = (sim: Sim): EnvReport => {
  let r = reports.get(sim);
  if (!r) { r = Object.fromEntries(INDICATORS.map((i) => [i.key, { cap: i.max, by: null, trend: 0, machines: 0 }])) as EnvReport; reports.set(sim, r); }
  return r;
};

/** Radiação no solo para um dado escudo e oxigênio. */
export const radOf = (base: number, mag: number, o2: number) => base * (1 - 0.82 * Math.pow(mag / 100, 1.2)) * (1 - 0.2 * (o2 / 21));
export const startOf = (d: Sim['def'], k: EnvKey) => (k === 'rad' ? radOf(d.env.radBase, d.env.init.mag, d.env.init.o2) : d.env.init[k]);
/** Progresso 0–1 de um indicador, do estado inicial da campanha até o valor recuperado. */
export function progress(sim: Sim, k: EnvKey): number {
  const i = IND[k], v = sim.s.env[k], v0 = startOf(sim.def, k);
  if (k === 'temp') return clamp(1 - (Math.abs(v - sim.def.env.tIdeal) - 5) / Math.max(1, Math.abs(v0 - sim.def.env.tIdeal) - 5));
  return clamp((v - v0) / ((i.good - v0) || 1));
}
export const restoration = (sim: Sim) => (sim.s.ended ? 1 : INDICATORS.reduce((s, i) => s + progress(sim, i.key), 0) / INDICATORS.length);

/** Um passo do clima global. Cada indicador tem um teto imposto pelos outros. */
export function updateEnvironment(sim: Sim, dt: number) {
  const e = sim.s.env, D = sim.def.env, info = envReport(sim), m = dt / 60, before = { ...e };
  const fx = { air: 0, o2: 0, press: 0, mag: 0, waterQ: 0, hydro: 0, soil: 0, bio: 0, cool: orbitCool(sim) };
  for (const b of sim.s.buildings) {
    const rc = b.recipe ? RECIPES[b.recipe] : null;
    if (!rc?.env || b.run <= 0) continue;
    for (const [k, v] of Object.entries(rc.env) as [keyof typeof fx, number][]) fx[k] += v * b.run * levelSpeed(b.level);
  }
  const magP = e.mag / 100, pressP = e.press / 100, vegP = e.veg / 100, W = sim.s.wild, regen = sfx(sim, 'regen') * sim.mult('regen') * (sim.s.species.insect ? 1.2 : 1) * (1 + 0.1 * W.bird);
  const set = (k: EnvKey, rate: number, cap: number, by: string | null) => {
    let v = e[k];
    // Acima do teto o indicador recua; abaixo, avança mais devagar conforme se aproxima dele.
    v = v > cap ? Math.max(cap, v - Math.max(0.6, (v - cap) * 0.5) * m) + Math.min(0, rate) * m : Math.min(cap, v + rate * (rate > 0 ? clamp((cap - v) / (cap * 0.1 + 0.5) + 0.12, 0, 1) : 1) * m);
    const r = info[k]; r.cap = cap; r.by = cap < IND[k].max * 0.97 ? by : null;
    e[k] = clamp(v, 0, IND[k].max);
  };
  const stormAir = sim.eventPower('sandstorm') * 1.6 + sim.eventPower('leak') * 2.2 + ash(sim) * 1.6;
  info.mag.machines = fx.mag; info.press.machines = fx.press * (0.35 + 0.65 * magP); info.o2.machines = fx.o2 * (0.35 + 0.65 * pressP);
  info.air.machines = fx.air; info.waterQ.machines = fx.waterQ; info.hydro.machines = fx.hydro; info.soil.machines = fx.soil * (0.45 + 0.55 * clamp(e.waterQ / 50)); info.bio.machines = fx.bio;

  set('mag', fx.mag - D.magDecay * magP * (e.mag > D.init.mag ? 1 : 0), 100, null);
  set('press', info.press.machines - D.pressLeak * (1 - magP) * (e.press > D.init.press - 6 ? 1 : 0), 42 + 58 * magP, 'Campo magnético');
  set('o2', info.o2.machines + 0.5 * vegP * regen, Math.min(21, 8.5 + 13 * clamp((e.press - 50) / 45)), 'Pressão atmosférica');
  set('air', fx.air + 0.35 * vegP - 0.05 - stormAir, 62 + 38 * clamp(e.veg / 38), 'Vegetação (poeira do solo exposto)');
  const airN = clamp((e.air - D.init.air) / (100 - D.init.air));
  e.cool = 1 - Math.exp(-fx.cool / 52);
  const c = clamp(0.34 * airN + 0.24 * vegP + 0.14 * (e.hydro / 100) + 0.55 * e.cool);
  const swing = Math.sin(sim.s.time * 0.011) * D.swing * 0.35 * (1 - pressP);
  const tt = lerp(D.init.temp, D.tIdeal, c) + swing + sfx(sim, 'temp') * 0.3;
  e.temp += (tt - e.temp) * (1 - Math.exp(-dt / 260));
  info.temp.cap = tt; info.temp.by = e.cool < 0.4 ? 'Regulação térmica e ar limpo' : airN < 0.5 ? 'Qualidade atmosférica' : vegP < 0.4 ? 'Vegetação' : null; info.temp.machines = -fx.cool;
  const T = e.temp, tBad = Math.abs(T - D.tIdeal);
  const hT = 100 * smoothstep(38, 9, tBad), hP = 100 * smoothstep(38, 84, e.press), hTech = sim.tech('oceans') ? 100 : 62;
  const hMin = Math.min(hT, hP, hTech), hCap = Math.max(D.init.hydro, hMin);
  set('hydro', fx.hydro + (tBad < 20 ? 0.3 + 0.12 * Math.min(4, damCount(sim)) : 0) + (e.hydro > D.init.hydro + 2 ? sfx(sim, 'hydro') : 0), hCap, hMin === hT ? 'Temperatura global' : hMin === hP ? 'Pressão atmosférica' : 'Pesquisa: Recuperação dos oceanos');
  set('waterQ', fx.waterQ + 0.25 * vegP + 0.15 * W.fish + CORAL.water * coralSum(sim) + 1.6 * nursery(sim) - sim.eventPower('acid') * 2.5, 40 + 60 * clamp(e.air / 68), 'Qualidade atmosférica');
  const sW = 20 + 80 * clamp(e.waterQ / 62), sT = 100 * (0.3 + 0.7 * smoothstep(36, 13, tBad));
  set('soil', info.soil.machines + 0.55 * vegP * regen, Math.min(sW, sT), sW < sT ? 'Qualidade da água' : 'Temperatura global');
  // Vegetação: derivada de solo, água e temperatura, limitada pelo estágio pesquisado.
  const vT = 100 * Math.min(sim.vegStage, sim.ice ? 0.06 + sim.ice.frac : 1, (e.soil / 100) * 1.25, 0.16 + (e.hydro / 100) * 1.1, 0.12 + smoothstep(36, 10, tBad) * 0.9);
  const v0 = e.veg;
  e.veg += clamp(vT - e.veg, -1.5 * m, (1.1 + 0.05 * e.veg) * regen * m * 1.5);
  // Fauna
  let fauna = 0;
  for (const d of SPECIES) {
    const pop = sim.s.species[d.id]; if (!pop) continue;
    const ok = speciesOk(d, e);
    const np = ok ? Math.min(100, pop + pop * (1 - pop / 110) * 0.055 * dt * 0.35) : pop - pop * 0.006 * dt;
    if (np < 0.35) { delete sim.s.species[d.id]; sim.toast('bad', `${d.name}: a população não resistiu às condições atuais`); continue; }
    sim.s.species[d.id] = np; fauna += d.weight * clamp(np / 40);
  }
  const bT = 42 * vegP + (fauna + wildBio(sim)) * (1 - 0.4 * (e.rad / 100));
  e.bio += clamp(bT + Math.min(6, fx.bio * 2) - e.bio, -2 * m, 6 * m);
  info.bio.cap = 100; info.bio.by = fauna < 20 ? 'Espécies reintroduzidas' : 'Vegetação';
  e.rad = lerp(e.rad, radOf(D.radBase, e.mag, e.o2), 1 - Math.exp(-dt / 30));
  info.rad.by = 'Campo magnético';

  // Vida selvagem: chega aos poucos quando o ambiente permite e recua se ele piora.
  for (const d of WILD) {
    const t = wildTarget(d, e) * (d.id === 'bird' || d.id === 'fish' ? 1 : Math.min(1, sfx(sim, 'fauna'))) * (sim.ice ? smoothstep(0.08, 0.4, sim.ice.frac) : 1), v = W[d.id]; if (t === v) continue;
    W[d.id] = t > v ? Math.min(t, v + dt / 420) : Math.max(t, v - dt / 300);
    if (v < 0.04 && W[d.id] >= 0.04) { sim.bus.emit('wild', { id: d.id }); if (!sim.s.seen.includes('wild:' + d.id)) { sim.toast('find', d.first); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `viu voltar: ${d.name.toLowerCase()}` }); } sim.once('wild:' + d.id); }
  }
  if (sim.s.core.on) coreWave(sim, dt);
  for (const i of INDICATORS) info[i.key].trend = lerp(info[i.key].trend, (e[i.key] - before[i.key]) / m, 0.12);
  if (Math.floor(e.veg / 5) > Math.floor(v0 / 5) && e.veg >= 5) sim.once('green:5');
  if (e.hydro > 22) sim.once('river');
  if (sim.helmetsOff) sim.once('helmet');
}

/** Arbustos rebrotam das raízes: devagar no deserto, depressa em terra viva. */
export function regrow(sim: Sim, dt: number) {
  const k = (dt / 60) * (0.45 + (sim.s.env.veg / 100) * 4) * sim.mult('regen') * (1 + 0.3 * sim.s.wild.butterfly);
  sim.s.nodes.forEach((n, i) => {
    if (n.type !== 'bush' || n.amount >= n.max) return;
    if (n.amount > 0) { n.amount = Math.min(n.max, n.amount + k); return; }
    n.amount -= k; // negativo = brotando sob a terra
    if (n.amount <= -4) { n.amount = 4; sim.bus.emit('nodeBack', { i }); }
  });
}

function coreWave(sim: Sim, dt: number) {
  const core = sim.s.core, b = sim.s.buildings.find((x) => x.type === 'planetCore'); if (!b) return;
  if (core.wave < 1) { core.wave = Math.min(1, core.wave + (dt / 75) * Math.max(0.15, b.pw)); sim.life.dirty = true; }
  const e = sim.s.env, k = 1 - Math.exp(-dt / 26), D = sim.def.env;
  const to: Partial<EnvState> = { mag: 98, press: 98, air: 96, o2: 20.8, temp: D.tIdeal, waterQ: 95, hydro: 97, soil: 92, veg: 92, bio: 90 };
  for (const [q, v] of Object.entries(to) as [keyof EnvState, number][]) e[q] += (v - e[q]) * k * smoothstep(0, 0.25, core.wave);
  if (core.wave >= 1 && !sim.s.ended) { sim.s.ended = true; sim.bus.emit('ended', {}); }
}
export const CORE_REQ: { key: EnvKey; min: number }[] = [{ key: 'mag', min: 60 }, { key: 'press', min: 74 }, { key: 'air', min: 50 }, { key: 'soil', min: 34 }];
export function whyNoCore(sim: Sim): string | null {
  const b = sim.active('planetCore')[0]; if (!b) return 'Construa o Núcleo planetário';
  if (sim.s.core.on) return 'Sincronização em andamento';
  for (const r of CORE_REQ) if (sim.s.env[r.key] < r.min) return `${IND[r.key].name} precisa chegar a ${r.min}%`;
  const n = sim.nets[b.net];
  if (!n || n.supply - n.demand < BUILDINGS.planetCore.use! && n.stored < 1500) return `Faltam ${BUILDINGS.planetCore.use} kW livres na rede`;
  return null;
}
export function activateCore(sim: Sim): boolean {
  if (whyNoCore(sim)) return false;
  sim.s.core.on = true;
  sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: 'sincronizou o Núcleo planetário' });
  sim.bus.emit('coreOn', { dir: sim.active('planetCore')[0].dir });
  return true;
}

/** Vida por célula: cresce em volta das máquinas e, com o clima global, pelo planeta todo. */
export class LifeField {
  readonly life: Float32Array;
  readonly boost: Float32Array;
  dirty = true;
  /** Fração de terra firme com vegetação. */
  green = 0;
  version = 0;
  private cursor = 0; private cnt = 0; private land = 0; private clock = 0; private last = new Map<number, number>();
  constructor(private sim: Sim) { const n = sim.planet.grid.count; this.life = new Float32Array(n); this.boost = new Float32Array(n); }

  // O que vale para o planeta inteiro é lido uma vez por varredura, não por célula.
  private hyd = 0; private stage = 0; private vig = 0; private wave = 0; private core: V3 | null = null;
  private sync() {
    const s = this.sim.s; this.hyd = s.env.hydro / 100; this.stage = Math.min(1, this.sim.vegStage); this.vig = (s.env.veg / 100) * 1.3;
    this.wave = s.core.wave * Math.PI * 1.03; this.core = s.core.wave > 0 ? s.buildings.find((b) => b.type === 'planetCore')?.dir ?? null : null;
  }
  targetAt(c: number): number { this.sync(); return this.at(c); }
  private at(c: number): number {
    const P = this.sim.planet;
    if (P.depth(c, this.hyd) > 0.12) return 0;
    if (this.sim.ice && !this.sim.ice.melted(c)) return 0;
    const th = P.threshold[c];
    let t = Math.max(this.boost[c], smoothstep(th - 0.1, th + 0.12, this.vig) * this.stage);
    if (this.core && angle(P.grid.dir(c), this.core) < this.wave) t = Math.max(t, clamp(1.35 - th * 0.75));
    if (P.steep[c]) t *= 0.4;
    return t * (1 - 0.7 * smoothstep(8, 12, P.h[c]));
  }
  private refreshBoost() {
    const { planet: P, s } = this.sim, B = this.boost;
    B.fill(0);
    const put = (d: { x: number; y: number; z: number }, r: number, v: number) => {
      if (v <= 0.01) return;
      for (const c of P.grid.within(d, r / R)) {
        const t = (angle(P.grid.dir(c), d) * R) / r + (P.threshold[c] - 0.34) * 0.9;
        const q = v * (1 - smoothstep(0.42, 1, t));
        if (q > B[c]) B[c] = q;
      }
    };
    for (const b of s.buildings) { const r = BUILDINGS[b.type].heal; if (r && b.heal > 0) put(b.dir, r * (1 + (b.level - 1) * 0.18) * (0.35 + 0.65 * clamp(b.heal / Math.max(0.2, b.healMax))), b.heal); }
    for (const p of s.plants) put(p.d, p.r * 1.7, p.s);
    // Onde passa água nova, a margem reverdece.
    if (s.shapes.length) { const v = Math.min(0.55, Math.max(0.2, this.sim.vegStage)) * clamp(s.env.waterQ / 45); for (const d of greenways(this.sim)) put(d, SHAPING.green, v); }
    // Por onde a criatura lendária passa, a vida brota.
    for (const l of s.legends) l.trail.forEach((d, i) => put(d, TRAIL.r, 0.5 + 0.5 * ((i + 1) / l.trail.length)));
  }
  /** Percorre uma fatia das células por passo; a volta completa leva cerca de 2 s. */
  pass(dt: number) {
    this.clock += dt;
    if (this.clock > 1.5) {
      this.clock = 0; let ch = this.dirty;
      for (const b of this.sim.s.buildings) if (b.heal > 0 && Math.abs((this.last.get(b.id) ?? 0) - b.heal) > 0.015) { this.last.set(b.id, b.heal); ch = true; }
      if (ch) { this.refreshBoost(); this.dirty = false; }
    }
    const n = this.life.length, k = Math.ceil(n / 20), end = Math.min(n, this.cursor + k), P = this.sim.planet;
    const up = this.sim.s.core.on ? 0.16 : 0.05; this.sync();
    for (let c = this.cursor; c < end; c++) {
      const t = this.at(c), v = this.life[c], d = t - v;
      if (d !== 0) this.life[c] = v + (d > up ? up : d < -0.03 ? -0.03 : d);
      if (P.h[c] > 0) { this.land++; if (this.life[c] > 0.22) this.cnt++; }
    }
    this.cursor = end;
    if (end >= n) { this.cursor = 0; this.green = this.cnt / Math.max(1, this.land); this.cnt = 0; this.land = 0; this.version++; }
  }
  /** Leva o campo direto ao alvo (início e carregamento). */
  settle() { this.refreshBoost(); this.sync(); let g = 0, l = 0; for (let c = 0; c < this.life.length; c++) { this.life[c] = this.at(c); if (this.sim.planet.h[c] > 0) { l++; if (this.life[c] > 0.22) g++; } } this.green = g / Math.max(1, l); this.version++; }
}
