import { describe, expect, it } from 'vitest';
import { ARK, ARK_ENDS, ARK_IDS, ARK_LOGS, ARK_ROOMS, ARK_THINGS, type ArkRoom } from '../src/data/ark';
import { ROOMS } from '../src/data/rooms';
import { ARK_BUILD, ARK_WINDOWS } from '../src/render/models/arkrooms';
import { roomKit } from '../src/render/models/rooms';
import { arkKit } from '../src/render/models/space';
import { solved, type PowerS } from '../src/sim/puzzles';
import type { Sim } from '../src/sim/sim';
import { arkHome, arkMult, arkThere, decideArk, departArk, doorOpen, goRoom, lightsOn, thingsIn, turnPlate, useThing, whyNoArk, whyNoDoor } from '../src/sim/systems/ark';
import { away, beamKw, padOf, whyNoCargo } from '../src/sim/systems/orbit';
import { has, people, reload, run, send, space } from './kit';

const IDS = ['eden', 'nexus', 'helios', 'boreas'] as const;
const go = (s: Sim, ids = [s.s.colonists[0].id]) => { const who = s.s.colonists.filter((c) => ids.includes(c.id)); s.s.colonists = s.s.colonists.filter((c) => !who.includes(c)); departArk(s, who); run(s, ARK.go + 3); };
const at = (s: Sim, r: ArkRoom) => { if (s.s.ark.at !== 'n_corredor' && r !== 'n_corredor') expect(goRoom(s, 'n_corredor')).toBeNull(); return goRoom(s, r); };
const board = (s: Sim) => { useThing(s, 'power'); const p = s.s.ark.puz as PowerS; let ok = false; for (let i = 0; i < p.m.length && !ok; i++) for (let k = 0; k < 4 && p.m[i] !== p.sol[i] && !ok; k++) ok = turnPlate(s, i); return ok; };
describe('Nave-mãe', () => {
  it('salas, portas e coisas batem com o desenho', () => {
    for (const r of ARK_IDS) {
      const D = ROOMS[r], free = (x: number, z: number, m = 0.27) => Math.abs(x) < D.w / 2 - 0.3 && Math.abs(z) < D.d / 2 - 0.2 && !D.solid.some(([a, b, w, d]) => Math.abs(x - a) < w + m && Math.abs(z - b) < d + m);
      for (const q of ARK_THINGS[r]) expect(free(q.x, q.z), `${r}: ${q.id}`).toBe(true); if (r !== 'n_corredor') { expect(free(D.w / 2 - 0.95, D.d / 2 - 0.95), `porta de ${r}`).toBe(true); expect(ARK_ROOMS[r].door).toBeDefined(); }
      const ids = ARK_THINGS[r].map((q) => q.id); expect(new Set(ids).size).toBe(ids.length); for (const w of ARK_WINDOWS[r]) expect(Math.abs(w.x) + w.w / 2).toBeLessThan(D.w / 2);
      for (const lit of [false, true]) { const g = roomKit(r, { fill: [], relics: [], photos: 0, grow: 0, busy: false, seed: 1, ice: false, flag: '', ark: { lit, main: lit, took: lit ? ids : [], open: [], end: null, land: '#aa8855', green: 0.4 } }).geo(); expect(g.getAttribute('position').count).toBeGreaterThan(900); expect(Array.from(g.getAttribute('position').array).every(Number.isFinite), r).toBe(true); g.dispose(); }
    }
    expect(Object.keys(ARK_BUILD).sort()).toEqual([...ARK_IDS].sort()); expect(arkKit(true).geo().getAttribute('position').count).toBeGreaterThan(500);
    const logs = ARK_IDS.flatMap((r) => ARK_THINGS[r].filter((q) => q.k === 'log').map((q) => q.id)).sort(); expect(logs).toEqual(ARK_LOGS.map((l) => l.id).sort()); for (const l of ARK_LOGS) if (typeof l.text !== 'string') for (const c of IDS) expect(l.text[c].length).toBeGreaterThan(60);
  });
  it('as células bastam em qualquer ordem: ninguém fica preso', () => {
    // Percorre todas as escolhas possíveis de porta, sempre recolhendo o que houver na sala.
    const cells = (r: ArkRoom) => ARK_THINGS[r].filter((q) => q.k === 'cell').length, seen = new Set<string>(), dfs = (open: ArkRoom[], n: number) => { const k = [...open].sort().join(); if (seen.has(k)) return; seen.add(k); if (open.includes('n_maquinas')) return; const next = ARK_IDS.filter((r) => !open.includes(r) && ARK_ROOMS[r].cost !== 'main' && (ARK_ROOMS[r].cost as number) <= n); expect(next.length, `preso com ${k}`).toBeGreaterThan(0); for (const r of next) dfs([...open, r], n - (ARK_ROOMS[r].cost as number) + cells(r)); };
    const start = ARK_IDS.filter((r) => ARK_ROOMS[r].cost === 0); dfs(start, start.reduce((a, r) => a + cells(r), 0)); expect(seen.size).toBeGreaterThan(4);
  });
  it('viagem de foguete, regras de embarque e gente contada', () => {
    const s = space('eden', 2); people(s, 5); s.s.ark.known = false; expect(whyNoCargo(s, 'tender')).toMatch(/achou/); s.s.ark.known = true; expect(whyNoCargo(s, 'tender')).toBeNull(); const n = s.s.colonists.length, ids = s.adults.slice(0, 2).map((c) => c.id);
    expect(whyNoArk(s, [])).toBeTruthy(); expect(whyNoArk(s, s.adults.map((c) => c.id))).toBeTruthy(); expect(whyNoArk(s, ids)).toBeNull(); go(s, ids); expect(s.s.ark.ph).toBe('in'); expect(s.s.colonists.length).toBe(n - 2); expect(away(s).filter((c) => ids.includes(c.id)).length).toBe(2); expect(whyNoCargo(s, 'tender')).toMatch(/gente/);
    const t = reload(s); expect(t.s.ark.crew.map((c) => c.id).sort()).toEqual([...ids].sort()); expect(arkHome(t)).toBe(true); run(t, ARK.back + 3); expect(t.s.colonists.length).toBe(n); expect(t.s.ark.ph).toBe('none'); expect(whyNoCargo(t, 'tender')).toBeNull();
  });
  it('sala por sala: luz, células, portas, livro, registros e quadro de força', () => {
    const s = space('nexus', 2); s.s.ark.known = true; people(s, 2); go(s); const A = s.s.ark; expect(A.at).toBe('n_eclusa'); expect(lightsOn(s, 'n_eclusa')).toBe(false); expect(useThing(s, 'light').ok).toBe(true); expect(useThing(s, 'light').ok).toBe(false); useThing(s, 'c_eclusa'); useThing(s, 'l_eclusa'); useThing(s, 'g_trajes'); expect(A.cells).toBe(1); expect(A.hold.polymer).toBe(14); expect(useThing(s, 'c_escola').ok).toBe(false);
    goRoom(s, 'n_corredor'); expect(whyNoDoor(s, 'n_maquinas')).toMatch(/2 células/); expect(whyNoDoor(s, 'n_ponte')).toMatch(/força/); expect(goRoom(s, 'n_ponte')).toBeTruthy(); expect(A.at).toBe('n_corredor'); expect(at(s, 'n_dormitorio')).toBeNull(); useThing(s, 'c_dormitorio'); expect(A.cells).toBe(2); expect(at(s, 'n_escola')).toBeNull(); expect(A.cells).toBe(1); useThing(s, 'c_escola'); expect(at(s, 'n_escola')).toBeNull(); expect(A.cells).toBe(2);
    expect(at(s, 'n_maquinas')).toBeNull(); expect(A.cells).toBe(0); const u = reload(s); expect(u.s.ark.open).toContain('n_maquinas'); expect(decideArk(s, 'farol')).toBe(false); expect(board(s)).toBe(true); expect(A.main).toBe(true); expect(thingsIn(s, 'n_maquinas').some((q) => q.k === 'power' || q.k === 'light')).toBe(false);
    for (const r of ARK_IDS) { expect(doorOpen(s, r)).toBe(true); if (A.at !== r) expect(at(s, r), r).toBeNull(); for (const q of ARK_THINGS[r]) if (q.k !== 'hatch' && q.k !== 'helm') useThing(s, q.id); } expect(A.seen.length).toBe(9); expect(s.s.library.torn).toContain('worlds'); expect(has(s, 'k_ark')).toBe(true); expect(has(s, 'k_shoe')).toBe(true); expect(s.s.logs.filter((l) => l.poi.startsWith('ark_l_')).length).toBe(9);
    const f0 = s.s.stock.fiber; arkHome(s); run(s, ARK.back + 2); expect(s.s.stock.fiber).toBeGreaterThan(f0); go(s); expect(A.main).toBe(true); expect(A.took.length).toBeGreaterThan(9);
  });
  it('o quadro de força tem solução em todos os planetas', () => { for (const c of IDS) { const s = space(c, 2); s.s.ark.known = true; people(s, 2); go(s); s.s.ark.at = 'n_maquinas'; useThing(s, 'power'); const p = s.s.ark.puz as PowerS; expect(solved(p), c).toBe(false); expect(solved({ ...p, m: [...p.sol] }), c).toBe(true); } });
  it('os três destinos mudam a colônia, uma vez só', () => {
    for (const e of ARK_ENDS) { const s = space('helios', 2); s.s.ark.known = true; people(s, 2); go(s); s.s.ark.main = true; s.s.ark.at = 'n_ponte'; const pad = padOf(s)!, k0 = beamKw(s, pad), b0 = s.mult('build'), r0 = s.mult('research'); expect(decideArk(s, e.id)).toBe(true); expect(decideArk(s, 'farol')).toBe(false); s.s.stock.plates = 0; arkHome(s); run(s, ARK.back + 2);
      if (e.id === 'farol') { expect(beamKw(s, pad) - k0).toBe(ARK.beam); expect(arkThere(s)).toBe(true); expect(whyNoCargo(s, 'tender')).toBeNull(); } else { expect(arkThere(s)).toBe(false); expect(whyNoCargo(s, 'tender')).toMatch(/não está/); } if (e.id === 'oficina') { expect(s.mult('build') / b0).toBeCloseTo(1.08); expect(s.s.stock.plates).toBeGreaterThan(40); } if (e.id === 'viagem') { expect(s.mult('research') / r0).toBeCloseTo(1.08); expect(arkMult(s, 'rest')).toBeGreaterThan(1); run(s, 720); expect(s.s.ark.news).toBeGreaterThan(0); } }
  });
  it('a cúpula da estação também encontra a nave, e saves antigos carregam', () => {
    const s = space('eden', 2); people(s, 4); send(s, 'core'); s.s.orbit.station!.mods.push('dome'); const c = s.s.colonists.pop()!; s.s.orbit.station!.crew.push(c); s.s.orbit.station!.sup = 999; expect(s.s.ark.known).toBe(false); run(s, ARK.spot + 5); expect(s.s.ark.known).toBe(true);
    const old = space('eden', 1); delete (old.s as { ark?: unknown }).ark; const t = reload(old); expect(t.s.ark.ph).toBe('none'); run(t, 3);
  });
});
