import { expect, it } from 'vitest';
import { INSCRIPTIONS, LETTERS, TWIN, wordsOf } from '../src/data/glyphs';
import { assign, cipher, copy, done, glyphOf, letterAt, partOf, reveal } from '../src/sim/systems/lang';
import { hasRelic } from '../src/sim/systems/museum';
import { angle } from '../src/core/math';
import { R } from '../src/sim/planet/planet';
import { clear, fresh, put, reload, rich, run } from './kit';

it('todas as frases cabem no alfabeto antigo e todas as pedras têm lugar', () => {
  for (const c of ['eden', 'nexus', 'helios', 'boreas'] as const) {
    for (const q of INSCRIPTIONS[c]) for (const w of wordsOf(q.text)) for (const x of w) expect(LETTERS, `${c}: ${q.text}`).toContain(x);
    const s = fresh(c), L = s.s.lang; expect(L.stones.length).toBe(11); expect([...L.key].sort().join('')).toBe(LETTERS); expect(fresh(c).s.lang.key).toBe(L.key);
    for (const a of L.stones) for (const b of L.stones) if (a !== b) expect(angle(a.d, b.d) * R).toBeGreaterThan(12);
  }
});
it('uma pessoa copia a pedra de duas vozes e aprende as primeiras letras', () => {
  const s = fresh(); clear(s); const q = s.s.lang.stones.find((x) => x.id === TWIN.id)!; q.known = true; const c = s.s.colonists[0]; s.order(c, { kind: 'copy', poi: TWIN.id }); run(s, 70);
  expect(s.s.lang.copied).toContain(TWIN.id); expect(letterAt(s, glyphOf(s, 'A'))).toBe('A'); expect(s.s.lang.sure.length).toBe(new Set('AGUAESOL').size);
});
it('palavra certa acende, palpite errado espera e a frase completa rende', () => {
  const s = fresh('eden'); rich(s); const L = s.s.lang; copy(s, 'l0'); const seeds = s.s.stock.seeds; // PLANTE ANTES DE PARTIR
  expect(assign(s, glyphOf(s, 'P'), 'X')).toBe('ok'); expect(L.sure.length).toBe(0); for (const x of 'PLANT') expect(assign(s, glyphOf(s, x), x)).toBe('ok'); expect(L.guess[glyphOf(s, 'P')]).toBe('P');
  expect(assign(s, glyphOf(s, 'E'), 'E')).toBe('word'); expect(L.sure).toContain(glyphOf(s, 'P')); expect(assign(s, glyphOf(s, 'P'), 'Z')).toBe('no'); expect(partOf(s, 'l0')).toBeGreaterThan(0.5);
  for (const x of 'SDI') assign(s, glyphOf(s, x), x); expect(assign(s, glyphOf(s, 'R'), 'R')).toBe('read'); expect(L.read).toContain('l0'); expect(s.s.stock.seeds).toBeGreaterThan(seeds); expect(s.s.logs.some((l) => l.poi === 'lang_l0')).toBe(true);
  const again = reload(s); expect(again.s.lang.read).toContain('l0'); expect(again.s.lang.key).toBe(L.key);
});
it('a leitura marca a parte do gigante, dá peças e melhora a colônia', () => {
  const s = fresh('eden'); rich(s); const all = () => { for (let i = 0; i < 30; i++) if (!reveal(s, 'Teste')) break; }; const crop = s.mult('crop'); for (const id of ['legs', 'l1', 'l3', 'moon']) copy(s, id); all();
  expect(s.s.giant.parts.legs!.st).toBe(1); expect(s.mult('crop')).toBeCloseTo(crop * 1.08); expect(hasRelic(s, 'l_bowl')).toBe(true); expect(hasRelic(s, 'l_visor')).toBe(true);
  for (const q of INSCRIPTIONS.eden) copy(s, q.id); all(); expect(done(s)).toBe(true); expect(hasRelic(s, 'l_pen')).toBe(true); expect(cipher(s, 'vault').length).toBe(6);
});
it('a bancada decifra sozinha quando há cópia esperando', () => {
  const s = fresh(); rich(s); const b = put(s, 'workshop'); copy(s, 'legs'); s.order(s.s.colonists[0], { kind: 'decode', b: b.id }); run(s, 130); expect(s.s.lang.sure.length).toBeGreaterThan(0);
});
