import { describe, expect, it } from 'vitest';
import { angle, offsetBearing, type V3 } from '../src/core/math';
import type { BId } from '../src/data/buildings';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import type { CampaignId } from '../src/data/campaigns/types';
import { SEASON } from '../src/data/seasons';
import { VOLCANO } from '../src/data/volcano';
import { deserialize, serialize } from '../src/sim/save';
import { R } from '../src/sim/planet/planet';
import { Sim } from '../src/sim/sim';
import { comfort, layPath, liftPath, pathAt } from '../src/sim/systems/decor';
import { record, SNAP_MAX, unpackLife, packLife, MAP_W, MAP_H } from '../src/sim/systems/evolution';
import { iceLock, thawPct } from '../src/sim/systems/ice';
import { addRobot, setRobotRole } from '../src/sim/systems/robots';
import { dockAt, harborSpot, islesFrom, orderPost, whyNoHarbor } from '../src/sim/systems/sea';
import { addPhoto, PHOTO_MAX } from '../src/game/photos';
import { season, sfx } from '../src/sim/systems/seasons';
import { ash, begin } from '../src/sim/systems/volcano';
import { finishTech } from '../src/sim/systems/research';

const fresh = (c: CampaignId = 'eden') => { const s = new Sim(c); s.headless = true; s.begin(); return s; };
const run = (s: Sim, secs: number) => { for (let i = 0; i < secs * 10; i++) s.step(); };
const reload = (s: Sim) => { const b = deserialize(JSON.parse(JSON.stringify(serialize(s)))); b.headless = true; return b; };
const spot = (s: Sim, t: BId, at: V3 = s.planet.base, from = 8): V3 => { for (let r = from; r < 60; r += 1.7) for (let k = 0; k < 24; k++) { const d = offsetBearing(at, k * 0.262, r / R); if (!s.whyNot(t, d)) return d; } throw new Error('sem lugar para ' + t); };
const put = (s: Sim, t: BId, at?: V3, from?: number) => s.place(t, spot(s, t, at, from), 0, true)!;
const idle = (s: Sim) => s.s.colonists.forEach((c) => { for (const k in c.prio) c.prio[k as 'build'] = 0; });

describe('estações', () => {
  it('viram com o tempo e mudam com o estado do planeta', () => {
    const s = fresh(), first = season(s).id; s.s.time = SEASON - 0.5; run(s, 3);
    expect(season(s).id).not.toBe(first);
    const dead = season(s).name; s.s.season.v = 2; expect(season(s).name).not.toBe(dead);
  });
  it('mexem no sol, no vento ou na lavoura, com virada gradual', () => {
    const s = fresh(); let moved = 0;
    for (let n = 0; n < 4; n++) for (const v of [0, 1, 2] as const) { s.s.season = { n, v }; s.s.time = SEASON / 2; const mid = sfx(s, 'sun'); s.s.time = 0; if (mid !== 1) moved++; expect(sfx(s, 'sun')).toBe(1); }
    expect(moved).toBeGreaterThan(3);
  });
  it('planeta frio e planeta quente têm estações diferentes', () => { expect(season(fresh('boreas')).name).not.toBe(season(fresh('eden')).name); });
});

describe('vulcões', () => {
  it('nascem sempre no mesmo lugar, longe da base e fora de locais históricos', () => {
    for (const c of CAMPAIGN_IDS) {
      const a = fresh(c), b = fresh(c); expect(a.s.volcanoes.length, c).toBe(a.def.volcanoes);
      a.s.volcanoes.forEach((v, i) => { expect(angle(v.d, b.s.volcanoes[i].d)).toBe(0); expect(angle(v.d, a.planet.base) * R).toBeGreaterThan(50); for (const p of a.planet.pois) expect(angle(p.dir, v.d) * R).toBeGreaterThan(VOLCANO.radius); });
      for (const p of a.planet.pois) for (const fill of [0.1, 0.97]) expect(a.nav.find(a.planet.base, p.dir, (p.def.radius ?? 5) + 1.6, fill), `${p.def.id} @${fill}`).toBeTruthy();
    }
  }, 60000);
  it('a forte solta lava e pedras que a leve não solta, e deixa minério', () => {
    const go = (strong: boolean) => { const s = fresh(); let bombs = 0; s.bus.on('bomb', () => { bombs++; }); s.s.events.next = 1e9; const v = s.s.volcanoes[0]; begin(s, v, 0, strong); const ore = s.s.nodes.filter((n) => n.amount > 0).length; run(s, 70); const a = ash(s); run(s, 130); return { s, bombs, a, flows: v.flows.length, cells: v.flows.reduce((n, f) => n + f.n, 0), ore: s.s.nodes.filter((n) => n.amount > 0).length - ore, over: !s.s.events.active.length, v }; };
    const light = go(false), strong = go(true);
    expect(light.over && strong.over).toBe(true);
    expect(strong.bombs).toBeGreaterThan(light.bombs * 2); expect(strong.flows).toBeGreaterThan(light.flows); expect(strong.cells).toBeGreaterThan(light.cells * 2);
    expect(strong.a).toBeGreaterThan(light.a); expect(strong.ore).toBeGreaterThan(0); expect(strong.v.count).toBe(1);
  });
  it('a lava bloqueia a passagem enquanto está quente e libera depois', () => {
    const s = fresh(); s.s.events.next = 1e9; const v = s.s.volcanoes[0], before = s.planet.obst.reduce((a, b) => a + b, 0); begin(s, v, 0, true); run(s, 60 + 110);
    expect(s.planet.obst.reduce((a, b) => a + b, 0)).toBeGreaterThan(before + 5);
    const c = reload(s); expect(c.planet.obst.reduce((a, b) => a + b, 0)).toBe(s.planet.obst.reduce((a, b) => a + b, 0));
    s.s.nodes.forEach((n) => { n.marked = false; }); run(s, 110); for (const f of v.flows) expect(f.heat).toBeLessThan(0.35);
  });
  it('a estação sismológica avisa antes e evita a erupção forte', () => {
    const s = fresh(); finishTech(s, 'geology'); s.s.events.next = 1e9; idle(s); const v = s.s.volcanoes[0];
    s.explored.fill(1); const g = put(s, 'seismo', v.d, 18); g.in = { iron: 50, pipes: 50, water: 50, parts: 50, plates: 50 }; const sun = put(s, 'generator', g.dir, 5); sun.in = { coal: 90 };
    v.at = 1; v.p = 0.6; let warn = 0, strong = false; s.bus.on('event', ({ e, phase }) => { if (phase === 'warn') { warn = e.warn; strong = !!e.strong; } });
    for (let i = 0; i < 700 && !warn; i++) { sun.in = { coal: 40 }; for (const k in g.in) g.in[k as 'iron'] = 50; run(s, 1); }
    expect(warn).toBeGreaterThan(100); expect(strong).toBe(false);
  }, 60000);
});

describe('mar e barcos', () => {
  const coast = (s: Sim) => { const g = s.planet.grid, out: V3[] = []; for (let c = 0; c < g.count; c += 11) { const d = g.dir(c); if (angle(d, s.planet.base) * R < 170 && !whyNoHarbor(s, d) && !s.whyNot('harbor', d)) out.push(d); } return out.sort((a, b) => angle(a, s.planet.base) - angle(b, s.planet.base)); };
  it('sem água não há porto; com o mar de volta, os barcos pescam e acham ilhas', () => {
    for (const id of ['eden', 'nexus'] as const) {
      const s = fresh(id); finishTech(s, 'sailing'); s.explored.fill(1); idle(s); const early = coast(s).length;
      s.s.env.hydro = 95; s.s.env.waterQ = 90; const later = coast(s); expect(later.length, id).toBeGreaterThan(early); expect(later.length, id).toBeGreaterThan(20);
      expect(s.isles.length, id).toBeGreaterThan(0);
    }
  }, 60000);
  it('do porto saem pesca e exploração de verdade', () => {
    const s = fresh('eden'); finishTech(s, 'sailing'); s.explored.fill(1); idle(s); s.s.env.hydro = 95; s.s.env.waterQ = 95; s.s.events.next = 1e9; s.s.volcanoes.forEach((v) => { v.p = -9; });
    const at = coast(s).sort((a, b) => angle(a, s.isles[0].shore) - angle(b, s.isles[0].shore)).find((d) => dockAt(s, d))!, h = s.place('harbor', at, 0, true)!; expect(h.dock).toBeTruthy(); expect(s.s.boats.length).toBe(1);
    const p = put(s, 'generator', h.dir, 5); s.s.wild.fish = 1; const b = s.s.boats[0]; b.role = 'fish'; s.s.stock.food = 10;
    for (let i = 0; i < 40; i++) { p.in = { coal: 40 }; s.s.env.hydro = 95; s.s.wild.fish = 1; run(s, 5); }
    expect(s.s.stats.gathered.food ?? 0, `${b.phase} ${b.why} pw${h.pw} ${JSON.stringify(b.cargo)} ${b.t}`).toBeGreaterThan(5);
    b.role = 'isle'; for (let i = 0; i < 160 && !s.s.isles.some((o) => o.done); i++) { p.in = { coal: 40 }; s.s.env.hydro = 95; run(s, 5); }
    const i = s.s.isles.findIndex((o) => o.done); expect(i, b.why).toBeGreaterThanOrEqual(0);
    s.give({ planks: 60, plates: 60, parts: 60, bricks: 60, electronics: 60, wood: 90, pipes: 60 }); expect(orderPost(s, i)).toBe(true);
    for (let k = 0; k < 160 && s.s.isles[i].post !== 2; k++) { p.in = { coal: 40 }; s.s.env.hydro = 95; run(s, 5); }
    expect(s.s.isles[i].post).toBe(2);
    const c = reload(s); expect(c.s.boats[0].name).toBe(b.name); run(c, 20);
  }, 30000);
});

describe('robôs ajudantes', () => {
  it('trabalham sem comer, gastam bateria e voltam para recarregar', () => {
    const s = fresh(); finishTech(s, 'robots'); idle(s); s.s.events.next = 1e9; const h = put(s, 'robotBay'), g = put(s, 'generator');
    const r = addRobot(s, h, 'gather'); for (const n of s.s.nodes) if (n.type === 'tree' && angle(n.dir, s.planet.base) * R < 40) n.marked = true;
    const w = s.s.stock.wood; for (let i = 0; i < 20; i++) { g.in = { coal: 40 }; run(s, 5); }
    expect(s.s.stock.wood).toBeGreaterThan(w + 5); expect(r.bat).toBeLessThan(90);
    r.bat = 3; let charged = false; for (let i = 0; i < 24; i++) { g.in = { coal: 40 }; run(s, 5); if (r.bat > 80) charged = true; } expect(charged).toBe(true);
    expect(r.needs.food).toBe(100);
  });
  it('a função muda o que ele aceita fazer, e o salvamento guarda', () => {
    const s = fresh(); finishTech(s, 'robots'); idle(s); const h = put(s, 'robotBay'), r = addRobot(s, h, 'build'); s.give({ wood: 60, stone: 60, planks: 60, fiber: 60 });
    const site = s.place('shelter', spot(s, 'shelter'), 0)!; run(s, 90); expect(site.state).toBe('active');
    setRobotRole(r, 'repair'); const b = s.active('shelter')[0]; b.hp = 50; s.give({ parts: 30, plates: 30 }); run(s, 60); expect(b.hp).toBeGreaterThan(60);
    const c = reload(s); expect(c.s.robots[0].mode).toBe('repair'); run(c, 5);
  });
  it('a oficina monta até o limite e para', () => {
    const s = fresh(); finishTech(s, 'robots'); idle(s); const h = put(s, 'robotBay'), g = put(s, 'generator'), g2 = put(s, 'generator');
    for (let i = 0; i < 90; i++) { g.in = { coal: 40 }; g2.in = { coal: 40 }; h.in = { plates: 60, parts: 60, electronics: 60, battery: 60 }; run(s, 5); }
    expect(s.s.robots.length).toBe(3);
  });
});

describe('decoração', () => {
  it('variedade aconchega mais que repetição', () => {
    const a = fresh(), b = fresh(); for (const s of [a, b]) finishTech(s, 'sawmill');
    const c0 = comfort(a); for (let i = 0; i < 3; i++) put(a, 'bench'); a.s.time += 6; b.s.time += 6; put(b, 'bench'); put(b, 'garden'); put(b, 'banner');
    expect(comfort(a)).toBeGreaterThan(c0); expect(comfort(b)).toBeGreaterThan(comfort(a));
  });
  it('caminho gasta pedra, preenche a linha e pode ser retirado', () => {
    const s = fresh(); s.give({ stone: 60 }); const st = s.s.stock.stone, a = spot(s, 'path', s.planet.base, 9), b = offsetBearing(a, 1, 8 / R);
    layPath(s, a); const n = layPath(s, b, a); expect(n).toBeGreaterThan(1); expect(s.s.stock.stone).toBe(st - 1 - n);
    const c = reload(s); expect(c.s.paths.length).toBe(n + 1); expect(c.paved.size).toBe(s.paved.size);
    liftPath(s, pathAt(s, a)); expect(s.s.paths.length).toBe(n);
  });
});

describe('antes e depois', () => {
  it('guarda retratos sem crescer para sempre', () => {
    const s = fresh(); expect(s.s.past.length).toBe(1); for (let i = 0; i < 90; i++) { s.s.time += 240; record(s); }
    expect(s.s.past.length).toBeLessThanOrEqual(SNAP_MAX); expect(s.s.past[0].t).toBe(0); expect(JSON.stringify(s.s.past).length).toBeLessThan(90000);
  });
  it('compacta o mapa sem perder o desenho', () => { const v = new Float32Array(MAP_W * MAP_H).map((_, i) => (i % 97 > 60 ? 1 : i % 5 ? 0 : 0.6)), u = unpackLife(packLife(v)); for (let i = 0; i < v.length; i++) expect(Math.abs(u[i] - v[i])).toBeLessThan(0.04); });
});

describe('planeta de gelo', () => {
  it('não deixa plantar no gelo, só onde aqueceu', () => {
    const s = fresh('boreas'); expect(thawPct(s)).toBeLessThan(3); const far = offsetBearing(s.planet.base, 0.7, 40 / R); s.explored.fill(1);
    expect(s.ice!.melted(s.planet.grid.cellAt(far))).toBe(false); expect(s.ice!.melted(s.planet.baseCell)).toBe(true); expect(() => spot(s, 'field', s.planet.base, 5)).not.toThrow();
    let cold = 0; for (let k = 0; k < 24; k++) if (/congelado/.test(s.whyNot('field', offsetBearing(s.planet.base, k * 0.262, 34 / R)) ?? '')) cold++; expect(cold).toBeGreaterThan(5);
  });
  it('braseiro ao lado solta o local preso', () => {
    const s = fresh('boreas'); const site = s.planet.pois.find((p) => p.def.frozen)!; s.explored.fill(1); expect(iceLock(s, site.def.id)).toMatch(/Preso/);
    const b = put(s, 'brazier', site.dir, 6); for (let i = 0; i < 24; i++) { b.in = { coal: 20, wood: 20 }; run(s, 5); } expect(iceLock(s, site.def.id)).toBeNull();
  });
  it('derrete com a temperatura do planeta e some por completo no fim', () => {
    const s = fresh('boreas'); const at = (t: number) => { s.s.env.temp = t; s.ice!.update(1); return thawPct(s); }; const a = at(-40), b = at(-20), c = at(-5), d = at(8);
    expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b + 10); expect(d).toBeGreaterThan(97);
  });
  it('braseiros e espelhos não aparecem nos outros mundos', () => { for (const c of CAMPAIGN_IDS) expect(fresh(c).exists('sunMirror')).toBe(c === 'boreas'); });
});

describe('salvamentos antigos', () => {
  it('carregam sem nenhum dos campos novos', () => {
    const s = fresh('nexus'); run(s, 30); const d = JSON.parse(JSON.stringify(serialize(s))); for (const k of ['season', 'volcanoes', 'boats', 'isles', 'robots', 'paths', 'past', 'photos']) delete (d.state ?? d.s ?? d)[k];
    const b = deserialize(d); b.headless = true; run(b, 30); expect(b.s.volcanoes.length).toBe(2); expect(b.s.past.length).toBeGreaterThan(0); expect(b.s.isles.length).toBe(b.isles.length);
  });
});

describe('margem do porto e fotos', () => {
  it('Eden tem uma ilha alcançável no primeiro mar que enche perto da base', () => {
    const s = fresh(); s.explored.fill(1); s.s.env.hydro = 10; const d = harborSpot(s); expect(d).not.toBeNull(); expect(angle(d!, s.planet.base) * R).toBeLessThan(90); expect(islesFrom(s, d!)).toBeGreaterThan(0);
  });
  it('com o mar congelado, a busca responde na hora que não há margem', () => {
    const s = fresh('boreas'); s.explored.fill(1); harborSpot(s); const t = performance.now(); expect(harborSpot(s)).toBeNull(); expect(performance.now() - t).toBeLessThan(1500);
  });
  it('o álbum tem limite, mas nunca perde a primeira foto nem as que a pessoa tirou', () => {
    const s = fresh(); addPhoto(s, { t: 1, label: 'Pouso', img: 'a', auto: true }); addPhoto(s, { t: 2, label: 'Minha', img: 'b' }); for (let i = 0; i < 20; i++) addPhoto(s, { t: 3 + i, label: `Missão ${i}`, img: 'c', auto: true });
    const l = s.s.photos; expect(l.length).toBe(PHOTO_MAX); expect(l[0].label).toBe('Pouso'); expect(l.some((p) => p.label === 'Minha')).toBe(true); expect(l[l.length - 1].label).toBe('Missão 19'); expect(reload(s).s.photos.length).toBe(PHOTO_MAX);
  });
});
