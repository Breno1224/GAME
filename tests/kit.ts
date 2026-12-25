import { expect, vi } from 'vitest';
import { angle, offsetBearing, type V3 } from '../src/core/math';
import type { BId } from '../src/data/buildings';
import type { CampaignId } from '../src/data/campaigns/types';
import type { CargoId } from '../src/data/orbit';
import { RES_IDS } from '../src/data/resources';
import { R } from '../src/sim/planet/planet';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';
import { launch, orderRocket, padOf, whyNoCargo, whyNoLaunch } from '../src/sim/systems/orbit';
import { finishTech } from '../src/sim/systems/research';

// Criar os quatro planetas leva alguns segundos, e mais com vários testes ao mesmo tempo.
vi.setConfig({ testTimeout: 30000 });

/** Atalhos dos testes de órbita, museu e aparência. */
export const fresh = (c: CampaignId = 'eden') => { const s = new Sim(c); s.headless = true; s.begin(); s.s.events.next = 1e9; s.s.health.next = 1e9; return s; };
export const run = (s: Sim, secs: number) => { for (let i = 0; i < secs * 10; i++) s.step(); };
export const reload = (s: Sim) => { const b = deserialize(JSON.parse(JSON.stringify(serialize(s)))); b.headless = true; return b; };
export const spot = (s: Sim, t: BId, from = 9): V3 => { for (let r = from; r < 60; r += 1.7) for (let k = 0; k < 24; k++) { const d = offsetBearing(s.planet.base, k * 0.262, r / R); if (!s.whyNot(t, d)) return d; } throw new Error('sem lugar para ' + t); };
export const put = (s: Sim, t: BId, from?: number) => s.place(t, spot(s, t, from), 0, true)!;
/** Terreno aberto: numa partida de verdade, a equipe já teria limpado parte dele. */
export const clear = (s: Sim) => { for (const n of s.s.nodes) if (n.amount > 0 && angle(n.dir, s.planet.base) * R < 45) n.amount = 0; s.explored.fill(1); };
export const rich = (s: Sim) => { clear(s); put(s, 'depot'); put(s, 'depot'); for (const r of RES_IDS) s.s.stock[r] = 300; };
/** Plataforma pronta, com energia e pesquisa feita. */
export const space = (c: CampaignId = 'eden', level = 2) => { const s = fresh(c); finishTech(s, 'rocketry'); finishTech(s, 'station'); rich(s); const p = put(s, 'launchPad', 12); p.level = level; for (let i = 0; i < 2; i++) put(s, 'powerPlant', 14); return s; };
/** Leva uma carga até a órbita sem esperar a montagem. */
export const send = (s: Sim, id: CargoId, who?: string[]) => {
  const p = padOf(s)!; expect(whyNoCargo(s, id), id).toBeNull(); orderRocket(s, id); p.up!.progress = 1; s.finishUpgrade(p); for (let i = 0; i < 90 && s.s.orbit.rocket!.phase === 'fuel'; i++) run(s, 1);
  expect(s.s.orbit.rocket!.phase).toBe('ready'); expect(whyNoLaunch(s, who)).toBeNull(); launch(s, who); for (let i = 0; i < 160 && s.s.orbit.rocket; i++) run(s, 1); expect(s.s.orbit.rocket).toBeNull();
};
/** Sem lixo não há acidente: o resultado não depende da sorte. */
export const clean = (s: Sim) => { s.s.orbit.junk = []; return s; };
export const people = (s: Sim, n: number) => { while (s.s.colonists.length < n) { const a = s.s.colonists[0]; s.s.colonists.push({ ...a, id: 'x' + s.s.colonists.length, name: 'X' + s.s.colonists.length, needs: { ...a.needs }, xp: { ...a.xp }, prio: { ...a.prio }, inv: {}, task: null, queue: [], look: { ...a.look }, apt: { ...a.apt }, soul: undefined, did: undefined, bday: undefined, years: undefined }); } };
/** A peça já está com a colônia? */
export const has = (s: Sim, id: string) => s.s.relics.some((r) => r.id === id);
