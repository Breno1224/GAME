import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));
/** Primeiro argumento de cada `pow(` escrito em código da placa de vídeo. */
function bases(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/(?<![.\w])pow\(/g)) { let d = 0, i = m.index! + m[0].length; const s = i; for (; i < src.length; i++) { const c = src[i]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) break; } out.push(src.slice(s, i).trim()); }
  return out;
}

it('nenhuma potência recebe base que possa ficar negativa: no celular isso vira clarão branco', () => {
  const bad = files('src').flatMap((f) => bases(readFileSync(f, 'utf8')).filter((b) => !/^(max|abs|clamp|smoothstep)\(/.test(b)).map((b) => `${f}: ${b.slice(0, 60)}`));
  expect(bad).toEqual([]);
});
it('o verificador encontra uma base sem proteção', () => { expect(bases('a = pow(1.0 - q.y, 2.0) + pow(max(b, 0.0), 1.5);')).toEqual(['1.0 - q.y', 'max(b, 0.0)']); });
