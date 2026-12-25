import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { FEAST, FEAST_ORDER, MENU } from '../src/data/feasts';
import { COMET, FIGURES } from '../src/data/sky';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import { feastIn, feastOf, joy, menuCost, setFeast } from '../src/sim/systems/feast';
import { addOwn, answerStar, chartMult, cometIn, cometNow, findFigure, heaven, nameSky, nameStar, observatory, starName, whyNoStars } from '../src/sim/systems/heavens';
import { launch, orderRocket, padOf, whyNoCargo, whyNoLaunch } from '../src/sim/systems/orbit';
import { restoration } from '../src/sim/systems/environment';
import { finishTech } from '../src/sim/systems/research';
import type { Sim } from '../src/sim/sim';
import { clean, fresh, has, people, put, reload, rich, run, space } from './kit';

/** Empurra o planeta até a restauração pedida e segura ali. */
const heal = (s: Sim, k: number) => { const e = s.s.env, d = s.def.env, set = () => { for (const [key, to] of Object.entries({ mag: 98, press: 98, air: 96, o2: 20.8, temp: d.tIdeal, waterQ: 95, hydro: 97, soil: 92, veg: 92, bio: 90, rad: 2 }) as [keyof typeof e, number][]) { const from = d.init[key as keyof typeof d.init] ?? e[key]; e[key] = from + (to - from) * k; } }; set(); return set; };
const toHour = (s: Sim, day: number, p: number) => { s.s.time = (day - 1 + p) * 480 - 40; };

describe('festas das estações', () => {
  it('não há festa enquanto o planeta não chega a 50%', () => {
    const s = rich2(); heal(s, 0.2); expect(restoration(s)).toBeLessThan(FEAST.need); toHour(s, 9, 0.55); run(s, 60); expect(s.s.feast.next).toBe(0); expect(s.s.feast.on).toBeNull(); expect(feastIn(s)).toBeNull();
  });
  it('a primeira é marcada ao chegar a 50%; depois, uma a cada 30 dias, na ordem das estações', () => {
    const s = rich2(); heal(s, 0.9); expect(restoration(s)).toBeGreaterThan(0.5); toHour(s, 9, 0.4); run(s, 2); expect(s.s.feast.next).toBe(10); expect(feastIn(s)).toBe(1); const k = FEAST_ORDER.indexOf(feastOf(s).id);
    toHour(s, 10, FEAST.from - 0.003); run(s, 5); expect(s.s.feast.on, 'começa ao cair da noite').not.toBeNull(); expect(s.s.feast.on!.k).toBe(FEAST_ORDER[k]); run(s, FEAST.secs + 2); expect(s.s.feast.on).toBeNull(); expect(s.s.feast.n).toBe(1);
    expect(s.s.feast.next).toBe(40); expect(feastOf(s).id).toBe(FEAST_ORDER[(k + 1) % 4]); heal(s, 0.9); toHour(s, 39, 0.62); run(s, 3); expect(s.s.feast.on).toBeNull(); toHour(s, 40, 0.62); run(s, 3); expect(s.s.feast.on).not.toBeNull();
  });
  it('a vila larga o trabalho, come a mesa posta e volta mais animada', () => {
    const s = rich2(); people(s, 9); heal(s, 0.9); setFeast(s, { menu: 'rich', show: 'dance' }); s.s.feast.next = 10; s.s.feast.k0 = 1; toHour(s, 10, 0.62); const cost = menuCost(s, 'rich'), was = s.s.stock.food; run(s, 2);
    expect(s.s.feast.on!.menu).toBe('rich'); expect(s.s.feast.on!.who.length).toBe(9); expect(was - s.s.stock.food).toBeGreaterThanOrEqual(cost.food!); run(s, 60);
    const n = s.s.colonists.filter((c) => c.task?.kind === 'party' && c.task.phase === 1).length; expect(n).toBeGreaterThanOrEqual(7); expect(s.s.colonists.some((c) => c.anim === 'dance')).toBe(true); for (const c of s.s.colonists.filter((x) => x.task?.phase === 1)) expect(angle(c.pos, s.s.feast.on!.at) * 150).toBeLessThan(18);
    const b = reload(s); expect(b.s.feast.on!.who.length).toBe(9); run(s, FEAST.secs); expect(joy(s)).toBe(FEAST.joy); expect(s.mult('gather')).toBeGreaterThan(1.1); s.s.time += MENU.rich.days * 480; expect(joy(s)).toBe(1); expect(s.s.logs.some((l) => l.poi.startsWith('feast'))).toBe(true);
  });
  it('sem comida, a festa acontece só com música; com tempestade ou recaída, espera', () => {
    const s = rich2(); heal(s, 0.9); s.s.feast.next = 10; s.s.stock.food = 0; s.s.stock.water = 0; s.s.stock.honey = 0; toHour(s, 10, 0.62); run(s, 2); expect(s.s.feast.on!.menu).toBeNull();
    const w = rich2(); heal(w, 0.1); w.s.feast.next = 10; toHour(w, 10, 0.62); run(w, 5); expect(w.s.feast.on).toBeNull(); heal(w, 0.9); run(w, 2); expect(w.s.feast.on).not.toBeNull();
  });
});
const rich2 = () => { const s = fresh(); rich(s); return s; };

describe('cometa e observatório', () => {
  it('passa de tempos em tempos, com o ponto mais próximo sempre à noite', () => {
    const s = fresh(); run(s, 2); const at = s.s.comet.at, mid = at + COMET.secs / 2; expect(((mid + 40) % 480) / 480).toBeCloseTo(0.82, 2); expect(cometNow(s)).toBeNull(); expect(cometNow(s, mid)!.aim).toBe(1); expect(cometNow(s, mid)!.dist).toBeCloseTo(COMET.near, 0);
    s.s.time = mid; run(s, 1); expect(s.s.seen).toContain('comet'); s.s.time = at + COMET.secs + 1; run(s, 1); expect(s.s.comet.at - at).toBeCloseTo(COMET.every * 480, 3); expect(angle(cometNow(s, mid)?.d ?? s.planet.base, s.planet.base)).toBeGreaterThanOrEqual(0);
  });
  it('a sonda só parte na janela, e a pontaria decide quanto ela traz', () => {
    const got = (q: number) => { const s = clean(space()); finishTech(s, 'astronomy'); expect(whyNoCargo(s, 'probe')).toBeNull(); orderRocket(s, 'probe'); padOf(s)!.up!.progress = 1; s.finishUpgrade(padOf(s)!); for (let i = 0; i < 90 && s.s.orbit.rocket!.phase === 'fuel'; i++) run(s, 1); expect(whyNoLaunch(s)).toMatch(/cometa/);
      const mid = s.s.comet.at + COMET.secs / 2; s.s.time = mid - 28 - (1 - q) * COMET.window * COMET.secs; run(s, 1); expect(whyNoLaunch(s)).toBeNull(); launch(s); const was = s.s.stock.stardust; for (let i = 0; i < 80 && (s.s.comet.got === 0 || s.s.orbit.pods.length); i++) run(s, 1); expect(has(s, 'y_comet')).toBe(true); return s.s.stock.stardust - was; };
    const best = got(1), edge = got(0.25); expect(best).toBeGreaterThanOrEqual(8); expect(edge).toBeLessThan(best); expect(edge).toBeGreaterThanOrEqual(2);
  });
  it('cada planeta tem cinco constelações antigas, com estrelas separadas o bastante para o dedo', () => {
    for (const c of CAMPAIGN_IDS) { const s = fresh(c), H = heaven(s); expect(H.figs.length).toBe(FIGURES[c].length); expect(H.stars.filter((x) => x.home).length).toBe(3); for (const f of H.figs) { expect(f.s.length).toBe(f.def.pts.length); for (const [a, b] of f.def.lines) { expect(a).toBeLessThan(f.s.length); expect(b).toBeLessThan(f.s.length); } }
      let min = 9; for (const a of H.stars) for (const b of H.stars) if (a.i < b.i) min = Math.min(min, angle(a.d, b.d)); expect(min, c).toBeGreaterThan(0.03); expect(heaven(fresh(c)).stars[40].d).toEqual(H.stars[40].d); }
  });
  it('achar constelações acelera a pesquisa; dar nomes fica salvo', () => {
    const s = rich2(); finishTech(s, 'astronomy'); expect(whyNoStars(s)).toMatch(/Construa/); put(s, 'observatory', 14); put(s, 'powerPlant', 14); s.s.stock.coal = 300; toHour(s, 9, 0.3); run(s, 40); expect(observatory(s)).toBeTruthy(); expect(whyNoStars(s)).toMatch(/noite/); toHour(s, 9, 0.8); run(s, 2); expect(whyNoStars(s)).toBeNull();
    const H = heaven(s), f = H.figs[0], base = s.mult('research'); expect(findFigure(s, f.def.id, f.s.slice(1))).toBe(false); expect(findFigure(s, f.def.id, [...f.s, H.stars.find((x) => !x.fig)!.i])).toBe(false); expect(findFigure(s, f.def.id, f.s)).toBe(true); expect(findFigure(s, f.def.id, f.s)).toBe(false); expect(s.mult('research') / base).toBeCloseTo(1.03, 5);
    for (const g of H.figs.slice(1)) findFigure(s, g.def.id, g.s); expect(has(s, 'y_chart')).toBe(true); expect(chartMult(s)).toBeCloseTo(1.15);
    nameStar(s, 12, '  Vó   <b>Lurdes</b> '); nameSky(s, 'moon', 'Jaci'); nameSky(s, 'comet', 'Rabo de Raposa'); expect(addOwn(s, 'O Bule', [[1, 2], [2, 3], [3, 3]])).toBe(true); expect(starName(s, 12)).toBe('Vó bLurdes/b');
    const b = reload(s); expect(starName(b, 12)).toBe('Vó bLurdes/b'); expect(b.s.sky.moon).toBe('Jaci'); expect(b.s.sky.own[0].lines).toEqual([[1, 2], [2, 3]]);
    const home = H.stars.find((x) => x.home)!; expect(answerStar(s, 12)).toBe(false); expect(answerStar(s, home.i)).toBe(true); expect(s.s.trade.who[home.home!]!.known).toBe(true); expect(starName(s, home.i)).toBe(s.homeName(home.home!));
  });
});
