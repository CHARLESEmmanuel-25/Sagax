/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { saxFile } from './sax-file.ts';

const here = import.meta.dirname;
const docs = join(here, '..', '..', '..', '..', '..', 'docs', 'design', 'illustrations');

describe('<Sax mood level size /> picks the right SVG', () => {
  it('mood and level map to the design file name', () => {
    expect(saxFile('joy', 1)).toBe('sax-joie-n01.svg');
    expect(saxFile('thinking', 4)).toBe('sax-pense-n04.svg');
    expect(saxFile('oops', 10)).toBe('sax-oups-n10.svg');
  });

  it('beyond 10 keeps n10, below 1 keeps n01', () => {
    expect(saxFile('neutral', 14)).toBe('sax-neutre-n10.svg');
    expect(saxFile('encourage', 0)).toBe('sax-encourage-n01.svg');
    expect(saxFile('encourage', Number.NaN)).toBe('sax-encourage-n01.svg');
  });

  it('every mood × level file exists in the app', () => {
    const files = readdirSync(join(here, 'assets'));
    const moods = ['neutral', 'joy', 'thinking', 'encourage', 'oops'] as const;
    for (const mood of moods)
      for (let level = 1; level <= 10; level++) expect(files).toContain(saxFile(mood, level));
  });
});

describe('SVG copies match docs/design (the visual reference)', () => {
  const pairs = [
    [join(here, 'assets'), join(docs, 'sax')],
    [join(here, '..', 'ui', 'assets'), join(docs, 'escaliers')],
  ] as const;
  for (const [app, ref] of pairs)
    it(ref.split('/').pop() ?? ref, () => {
      const names = readdirSync(ref).filter((f) => f.endsWith('.svg'));
      expect(readdirSync(app).sort()).toEqual(names.sort());
      for (const n of names)
        expect(readFileSync(join(app, n), 'utf8'), n).toBe(readFileSync(join(ref, n), 'utf8'));
    });
});
