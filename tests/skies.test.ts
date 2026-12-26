import { describe, expect, it } from 'vitest';
import { angle } from '../src/core/math';
import { FAR, FARD, FARS, TOOLS, type ToolId } from '../src/data/far';
import { EYE, RARE, WONDERS } from '../src/data/wonders';
import { PAGES } from '../src/data/guide';
import { R } from '../src/sim/planet/planet';
import { bottleKw, calmAt, chase, eyeSpot, leaveEye, steerEye, whyNoEye } from '../src/sim/systems/eye';
import { farMult, foundOf, moveOn, probeTo, sendFar, useTool, whyNoMove, whyNoTool } from '../src/sim/systems/far';
import { mistSun, startWonder, updateWonders, wish, wonderMult } from '../src/sim/systems/wonders';
import { whyNoCargo } from '../src/sim/systems/orbit';
import { finishTech } from '../src/sim/systems/research';
import { clean, fresh, has, people, put, reload, rich, run, send, space } from './kit';

const vila = (n = 6) => { const s = clean(fresh()); rich(s); people(s, n); s.s.env.hydro = 100; s.s.env.air = 60; run(s, 2); return s; };
const TK = Object.keys(TOOLS) as ToolId[];

describe('fenômenos raros', () => {
  it('cada um aparece sozinho na sua hora, sem repetir antes de os outros virem', () => {
    const s = vila(); const at: Record<string, number> = {}; for (let i = 0; i < 9000 && Object.keys(at).length < 3; i++) { s.s.time += 1; const was = s.s.wonder.on?.id; updateWonders(s, 1); const o = s.s.wonder.on; if (o && o.id !== was) at[o.id] ??= s.dayPhase; }
    for (const w of WONDERS) { expect(at[w.id], w.id).toBeGreaterThanOrEqual(w.when[0]); expect(at[w.id], w.id).toBeLessThanOrEqual(w.when[1]); }
  });
  it('a vila para e olha, e o pedido à estrela vale por um dia', () => {
    const s = vila(8); while (s.dayPhase < 0.7) s.s.time += 1; startWonder(s, 'shower'); expect(wish(s, 'spark')).toBe(true); expect(wish(s, 'health')).toBe(false); expect(wonderMult(s, 'research')).toBeGreaterThan(1.1); let n = 0; for (let i = 0; i < 40; i++) { run(s, 1); n = Math.max(n, s.s.colonists.filter((c) => c.task?.kind === 'gaze').length); } expect(n).toBeGreaterThan(1); s.s.time += RARE.wish; expect(wonderMult(s, 'research')).toBe(1);
  });
  it('a neblina junta água e abafa os painéis; o arco ajuda a colheita', () => { const s = vila(); startWonder(s, 'mist'); s.s.wonder.on!.t = 30; s.s.stock.water = 20; const a = 20; expect(mistSun(s)).toBeCloseTo(RARE.dim, 2); for (let i = 0; i < 20; i++) updateWonders(s, 1); expect(s.s.stock.water).toBeGreaterThan(a); s.s.wonder.on = null; expect(mistSun(s)).toBe(1); startWonder(s, 'bow'); expect(wonderMult(s, 'crop')).toBeGreaterThan(1); });
  it('cada fenômeno tem página no guia', () => { for (const w of WONDERS) expect(PAGES.some((p) => p.id === `w_${w.id}`), w.id).toBe(true); });
});

const campo = (n = 4) => { const s = vila(n); finishTech(s, 'balloon' as never); s.finish(put(s, 'balloonPad')); const b = s.s.balloons[0]; b.fuel = 100; return { s, b }; };
const raio = (s: ReturnType<typeof vila>) => { s.s.events.active = [{ id: 'lightning', t: 0, warn: 0, dur: 400, power: 1 } as never]; };
describe('olho da tempestade', () => {
  it('só dá para ir com tempestade no céu, tanque cheio e alguém livre', () => { const { s, b } = campo(); expect(whyNoEye(s, b)).toBeTruthy(); raio(s); expect(whyNoEye(s, b)).toBeNull(); b.fuel = 8; expect(whyNoEye(s, b)).toBeTruthy(); expect(angle(eyeSpot(s), s.planet.base) * R).toBeGreaterThan(EYE.far * 0.5); });
  it('entra, colhe raios e volta com a garrafa cheia de energia', () => {
    const { s, b } = campo(); raio(s); expect(chase(s, b)).toBeNull(); for (let i = 0; i < 400 && s.s.eye.ph !== 'in'; i++) run(s, 1); expect(s.s.eye.ph).toBe('in');
    for (let i = 0; i < 900 && s.s.eye.ph === 'in'; i++) { const E = s.s.eye, c = calmAt(E.n, E.t + 0.35).c - E.y - E.vy * 0.25; steerEye(s, Math.abs(c) < 0.04 ? 0 : c > 0 ? 1 : -1); s.step(); } expect(s.s.eye.q).toBeGreaterThan(60); expect(s.s.eye.cloth).toBeGreaterThan(40);
    for (let i = 0; i < 500 && s.s.eye.ph !== 'off'; i++) run(s, 1); expect(s.s.eye.n).toBe(1); expect(s.s.eye.jar).toBeGreaterThan(100); expect(bottleKw(s, s.s.buildings.find((x) => x.type === 'capsule')!)).toBeGreaterThan(10); expect(has(s, 'k_bolt')).toBe(true); expect(s.s.colonists.every((c) => c.aboard === undefined)).toBe(true);
  });
  it('sem ninguém no comando a tripulação se vira, e dá para sair antes', () => { const { s, b } = campo(); raio(s); chase(s, b); for (let i = 0; i < 400 && s.s.eye.ph !== 'in'; i++) run(s, 1); run(s, 12); expect(s.s.eye.q).toBeGreaterThan(8); const q = s.s.eye.q; leaveEye(s); expect(s.s.eye.ph).toBe('back'); expect(s.s.eye.q).toBe(q); const r = reload(s); for (let i = 0; i < 500 && r.s.eye.ph !== 'off'; i++) run(r, 1); expect(r.s.eye.n).toBe(1); });
  it('o canal calmo cabe sempre na tela e muda a cada viagem', () => { for (let n = 0; n < 12; n++) for (let t = 0; t < EYE.time; t += 0.5) { const k = calmAt(n, t); expect(k.c - k.w / 2).toBeGreaterThan(-0.08); expect(k.c + k.w / 2).toBeLessThan(1.08); } expect(calmAt(1, 12).c).not.toBeCloseTo(calmAt(2, 12).c, 3); });
});

describe('sondas distantes', () => {
  it('foguete leva a sonda, e só uma por mundo', () => { const s = space(); finishTech(s, 'deepspace' as never); expect(whyNoCargo(s, 'farGiant')).toBeNull(); send(s, 'farGiant'); expect(probeTo(s, 'giant')?.ph).toBe('cruise'); expect(whyNoCargo(s, 'farGiant')).toMatch(/sonda/); expect(whyNoCargo(s, 'farIce')).toBeNull(); });
  it('a energia não dá para tudo: uma sonda não faz as nove descobertas', () => {
    const s = vila(); sendFar(s, 'ice'); run(s, FAR.cruise + 2); const p = probeTo(s, 'ice')!; expect(p.ph).toBe('there'); expect(has(s, FARD.ice.relic)).toBe(true);
    for (let st = 0; st < 3; st++) { for (const k of TK) if (!whyNoTool(s, p, k)) { useTool(s, p, k); expect(whyNoMove(s, p)).toBeTruthy(); run(s, FAR.signal + 1); } moveOn(s, p); } const n = foundOf(s, 'ice').length; expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThan(9);
    // A segunda sonda completa o que faltou.
    for (let i = 0; i < 4 && foundOf(s, 'ice').length < 9; i++) { s.s.far.list = []; sendFar(s, 'ice'); const q = probeTo(s, 'ice')!; q.ph = 'there'; for (let st = 0; st < 3; st++) { for (const k of TK) if (!whyNoTool(s, q, k)) { useTool(s, q, k); run(s, FAR.signal + 1); } if (st < 2) moveOn(s, q); } } expect(foundOf(s, 'ice').length).toBe(9); expect(farMult(s, FARD.ice.prize.k)).toBeGreaterThan(1.02);
  });
  it('textos completos e viagem guardada no salvamento', () => { for (const f of FARS) for (const st of f.stages) for (const k of TK) expect(st.finds[k].text.length, `${f.id} ${st.id} ${k}`).toBeGreaterThan(30); const s = vila(); sendFar(s, 'giant'); run(s, 20); const r = reload(s); expect(probeTo(r, 'giant')!.t).toBeCloseTo(probeTo(s, 'giant')!.t, 3); });
});
