import { describe, expect, it } from 'vitest';
import { angle, offsetBearing } from '../src/core/math';
import type { Building } from '../src/sim/state';
import { CAMPAIGN_IDS } from '../src/data/campaigns';
import { CORAL, DEEPS, SUB } from '../src/data/deep';
import { VAULTS, VAULT_R, VAULT } from '../src/data/vaults';
import { R } from '../src/sim/planet/planet';
import { glow, lit, makePuzzle, rotate, solved, flip } from '../src/sim/puzzles';
import { dockAt, fishy } from '../src/sim/systems/sea';
import { finishTech } from '../src/sim/systems/research';
import { buildSub, cityDone, coralSum, deeper, deepOf, deepS, dive, roomy, waterAt, whyNoDive, whyNoSub } from '../src/sim/systems/sub';
import { act, hint, leaveVault, openVault, vault, vaultsDone } from '../src/sim/systems/vaults';
import type { Sim } from '../src/sim/sim';
import { fresh, has, people, reload, rich, run } from './kit';

/** Porto pronto e mar cheio. */
const sea = (c: (typeof CAMPAIGN_IDS)[number] = 'eden') => {
  const s = fresh(c); rich(s); for (const n of s.s.nodes) if (n.amount > 0) n.amount = 0; s.s.env.hydro = 100; s.s.env.waterQ = 80; finishTech(s, 'sailing'); finishTech(s, 'deepsea'); if (s.ice) { s.ice.local.fill(1); s.ice.update(0); }
  let h = null as unknown as Building; const all: { d: ReturnType<Sim['planet']['grid']['dir']>; L: number }[] = []; let best = null as null | { d: ReturnType<Sim['planet']['grid']['dir']>; L: number }; const g = s.planet.grid; for (let i = 0; i < g.count; i++) { const d = g.dir(i), L = angle(d, s.planet.base) * R; if (L < 130 && L > 9 && Math.abs(s.planet.h[i]) < 1.6) all.push({ d, L }); } for (const x of all.sort((a, b) => a.L - b.L)) { const k = dockAt(s, x.d); if (k && roomy(s, k) && !s.whyNot('harbor', x.d)) { best = x; h = s.place('harbor', x.d, 0, true)!; if (roomy(s, h.dock!)) break; s.demolish(h); } }
  expect(best).not.toBeNull(); let n = 0; for (let r = 9; r < 24 && n < 2; r += 1.5) for (let k = 0; k < 24 && n < 2; k++) { const d = offsetBearing(h.dir, k * 0.262, r / R); if (!s.whyNot('generator', d)) { s.place('generator', d, 0, true); n++; } } expect(n).toBe(2); for (const b of s.s.buildings) if (b.type === 'generator') b.in = { coal: 200 }; return { s, h };
};
const keep = (s: Sim) => { s.s.env.hydro = 100; s.s.env.waterQ = 80; s.s.stock.coal = 300; };
const until = (s: Sim, f: () => boolean, n = 400) => { for (let i = 0; i < n && !f(); i++) { keep(s); run(s, 1); } return f(); };

describe('submarino', () => {
  it.each(CAMPAIGN_IDS)('em %s há cidade, barcos e recifes, todos ao alcance do porto', (c) => {
    const { s, h } = sea(c); expect(s.deeps.length).toBe(0); expect(whyNoSub(s, h), c).toBeNull(); const dry = s.planet.reach.reduce((a, x) => a + (x ? 1 : 0), 0); expect(buildSub(s, h)).toBe(true); expect(s.deeps.map((q) => q.def.id)).toEqual(DEEPS.map((q) => q.id)); expect(s.planet.reach.reduce((a, x) => a + (x ? 1 : 0), 0)).toBe(dry);
    s.s.sub!.prog = 1; keep(s); run(s, 1); s.s.env.hydro = 97; for (const q of s.deeps) { expect(waterAt(s, q.d), `${c} ${q.def.id}`).toBeGreaterThan(q.def.kind === 'coral' ? 1.4 : 4); expect(angle(q.d, h.dir) * R, `${c} ${q.def.id}`).toBeLessThan(125); for (const o of s.deeps) if (o !== q) expect(angle(o.d, q.d) * R, `${q.def.id} ${o.def.id}`).toBeGreaterThan(9); }
    if (s.ice) for (let i = 0; i < 40; i++) { s.ice.local.fill(1); s.ice.update(5); } for (const q of s.deeps) expect(whyNoDive(s, q.def.id), `${c} ${q.def.id}`).toBeNull();
    const b = reload(s); expect(b.deeps.map((q) => q.d)).toEqual(s.deeps.map((q) => q.d)); for (const q of s.deeps) expect(b.planet.finalDepth(b.planet.grid.cellAt(q.d))).toBeCloseTo(s.planet.finalDepth(s.planet.grid.cellAt(q.d)), 1);
  });
  it('monta, embarca, mergulha, e cada sala custa ar', () => {
    const { s, h } = sea(); people(s, 4); expect(whyNoSub(s, h)).toBeNull(); expect(buildSub(s, h)).toBe(true); expect(whyNoSub(s, h)).toMatch(/já tem/); expect(until(s, () => s.s.sub!.ph === 'dock')).toBe(true); const S = s.s.sub!, was = s.s.stock.copper;
    expect(dive(s, 'plaza', 2)).toBeNull(); expect(S.crew.length).toBe(2); expect(until(s, () => S.ph === 'out')).toBe(true); expect(s.s.colonists.filter((c) => c.aboard === S.id).length).toBe(2); expect(until(s, () => S.ph === 'look')).toBe(true); expect(S.deep).toBeGreaterThan(1.5); const b = reload(s); expect(b.s.sub!.ph).toBe('look'); run(b, 3);
    expect(until(s, () => S.ph === 'ask')).toBe(true); expect(S.air).toBeLessThan(85); expect(S.found!.text).toMatch(/coreto/); deeper(s, true); until(s, () => S.ph === 'ask' && deepS(s, 'plaza').rooms === 2); expect(deepS(s, 'plaza').rooms).toBe(2); deeper(s, false); expect(until(s, () => S.ph === 'dock')).toBe(true); expect(s.s.colonists.every((c) => c.aboard === undefined)).toBe(true); expect(s.s.stock.copper + s.capOf('copper')).toBeGreaterThan(was); expect(s.s.sub!.crew.length).toBe(0);
    until(s, () => S.air >= 99); expect(dive(s, 'plaza', 1)).toBeNull(); until(s, () => S.ph === 'ask'); expect(has(s, 'd_bell')).toBe(true); expect(s.s.logs.some((l) => l.poi === 'deep_plaza')).toBe(true); expect(cityDone(s)).toBe(false);
  });
  it('sem ar, sobe às pressas e perde metade', () => {
    const { s, h } = sea(); buildSub(s, h); until(s, () => s.s.sub!.ph === 'dock'); const S = s.s.sub!; dive(s, 'library'); until(s, () => S.ph === 'look'); S.air = 4; S.hold = { copper: 10 }; until(s, () => S.ph !== 'look'); expect(S.ph).toBe('up'); expect(S.hold.copper).toBe(5); expect(until(s, () => S.ph === 'dock')).toBe(true); expect(s.s.colonists.every((c) => c.health > 0 && c.down <= 0)).toBe(true);
  });
  it('recife replantado cresce e ajuda a pesca', () => {
    const { s, h } = sea(); buildSub(s, h); until(s, () => s.s.sub!.ph === 'dock'); s.s.wild.fish = 0.3; const was = fishy(s); expect(dive(s, 'coral1')).toBeNull(); until(s, () => deepS(s, 'coral1').coral > 0); until(s, () => s.s.sub!.ph === 'dock'); expect(whyNoDive(s, 'coral1')).toMatch(/crescendo/); s.s.deep.coral1.coral = 0.995; until(s, () => s.s.deep.coral1.coral >= 1, 60); s.s.wild.fish = 0.3; expect(fishy(s)).toBeCloseTo(was + CORAL.fish, 2); expect(coralSum(s)).toBe(1);
  });
  it('mar raso não deixa mergulhar, e demolir o porto devolve quem estava a bordo', () => {
    const { s, h } = sea(); buildSub(s, h); s.s.sub!.prog = 1; run(s, 1); s.s.env.hydro = 20; expect(whyNoDive(s, 'plaza')).toMatch(/raso|liga/); keep(s); s.s.sub!.air = 100; dive(s, 'plaza'); until(s, () => s.s.sub!.ph === 'out'); s.demolish(h); run(s, 1); expect(s.s.sub).toBeNull(); expect(s.s.colonists.every((c) => c.aboard === undefined)).toBe(true); expect(SUB.seats).toBe(2); expect(deepOf(s, 'plaza')).toBeTruthy();
  });
});

describe('ruínas com enigmas', () => {
  it('todo enigma começa fechado e tem solução', () => {
    for (let seed = 1; seed < 240; seed++) for (const v of VAULTS) for (const d of v.doors) { const p = makePuzzle(d, seed * 37); if (p.kind === 'echo') { expect(p.notes.length).toBe(d.size); continue; } expect(solved(p), `${d.kind} ${seed}`).toBe(false); if (p.kind === 'code') { expect(new Set(p.key).size).toBe(d.size); continue; } p.m = [...p.sol]; expect(solved(p), `${d.kind} ${seed} solução`).toBe(true); if (p.kind === 'light') expect(glow(p).size).toBe(p.gems.length); else expect(lit(p).size).toBe(p.n * p.n); }
  });
  it('quatro salas por planeta, em terra firme e fora do caminho', () => {
    for (const c of CAMPAIGN_IDS) { const s = fresh(c); expect(s.s.vaults.map((v) => v.id), c).toEqual(['v1', 'v2', 'v3', 'v4']); for (const v of s.s.vaults) { const cell = s.planet.grid.cellAt(v.d), L = angle(v.d, s.planet.base) * R; expect(s.planet.reach[cell], `${c} ${v.id}`).toBeTruthy(); expect(s.planet.finalDepth(cell)).toBeLessThan(0); expect(L).toBeGreaterThan(VAULT[v.id].dist[0] * 0.5); expect(s.nav.find(s.planet.base, v.d, VAULT_R + 1.7, 0.97, 99), `${c} ${v.id} rota`).not.toBeNull(); expect(s.nav.find(s.planet.base, v.d, VAULT_R + 1.7, 0.05, 98), `${c} ${v.id} rota seca`).not.toBeNull(); expect(s.whyNot('bench', v.d)).not.toBeNull(); } const b = reload(s); expect(b.s.vaults.map((v) => v.d)).toEqual(s.s.vaults.map((v) => v.d)); expect(b.planet.h[b.planet.grid.cellAt(s.s.vaults[0].d)]).toBeCloseTo(s.planet.h[s.planet.grid.cellAt(s.s.vaults[0].d)], 4); }
  });
  it('alguém anda até a porta, o tempo para, e a porta abre com a resposta certa', () => {
    const s = fresh(); rich(s); s.explored.fill(1); run(s, 1); const v = vault(s, 'v1')!, c = s.s.colonists[0]; expect(v.known).toBe(true); s.order(c, { kind: 'enter', poi: 'v1' }); for (let i = 0; i < 90 && !s.s.vaultAt; i++) run(s, 1); expect(s.s.vaultAt!.who).toBe(c.id);
    const t = s.s.time; s.advance(1); expect(s.s.time).toBe(t); const p = v.p!; expect(p.kind).toBe('power'); if (p.kind !== 'power') return; let r: string = 'ok'; for (let i = 0; i < p.m.length && r !== 'open'; i++) for (let k = 0; k < 4 && p.m[i] !== p.sol[i] && r !== 'open'; k++) r = act(s, { k: 'rot', i });
    expect(r).toBe('open'); expect(v.open).toBe(1); expect(s.s.logs.some((l) => l.poi === 'vault_v1_0')).toBe(true); openVault(s, 'v1', c.id); const e = v.p!; expect(e.kind).toBe('echo'); if (e.kind !== 'echo') return; expect(act(s, { k: 'echo', seq: [9, 9, 9] })).toBe('no'); while (v.open < 2) act(s, { k: 'echo', seq: e.notes.slice(0, e.len) }); expect(has(s, 'v_disc')).toBe(true); leaveVault(s); expect(s.s.vaultAt).toBeNull();
  });
  it('a fechadura responde com pistas e a ÍRIS sempre consegue ajudar', () => {
    const s = fresh(); openVault(s, 'v2', 'alex'); const p = vault(s, 'v2')!.p!; if (p.kind !== 'code') throw new Error('esperava símbolos'); const wrong = p.key.map((_, i) => p.key[(i + 1) % p.n]); expect(act(s, { k: 'guess', v: wrong })).toBe('no'); expect(p.tries[0]).toEqual({ g: wrong, hit: 0, near: p.n }); expect(hint(s)).toMatch(/1º símbolo/); const b = reload(s); expect((vault(b, 'v2')!.p as typeof p).tries.length).toBe(1); expect(act(s, { k: 'guess', v: [...p.key] })).toBe('open');
    openVault(s, 'v2', 'alex'); for (let i = 0; i < 30 && vault(s, 'v2')!.open < 2; i++) hint(s); expect(vault(s, 'v2')!.open).toBe(2); for (const id of ['v1', 'v3', 'v4']) { const v = vault(s, id)!; v.open = 2; } expect(vaultsDone(s)).toBe(true);
    const q = makePuzzle({ kind: 'power', size: 4 }, 5); if (q.kind === 'power') { const a = q.m[3]; for (let i = 0; i < 4; i++) rotate(q, 3); expect(q.m[3]).toBe(a); } const l = makePuzzle({ kind: 'light', size: 5 }, 5); if (l.kind === 'light') { const a = [...l.m]; l.m.forEach((_, i) => { flip(l, i); flip(l, i); }); expect(l.m).toEqual(a); }
  });
});
