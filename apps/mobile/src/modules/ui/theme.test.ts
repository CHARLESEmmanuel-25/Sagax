/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { colors, nightColors, radius, shadows, spacing, type } from './theme.ts';

const repo = join(import.meta.dirname, '..', '..', '..', '..', '..');
const tokens = JSON.parse(readFileSync(join(repo, 'docs/design/charte/tokens.json'), 'utf8'));
type Token = { name: string; value: string | { jour: string; nuit: string } };

const camel = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
const day = (v: Token['value']) => (typeof v === 'string' ? v : v.jour);
const night = (v: Token['value']) => (typeof v === 'string' ? v : v.nuit);
const px = (v: string) => Number(v.replace('px', ''));

describe('theme.ts = docs/design/charte/tokens.json', () => {
  const colorTokens: Token[] = tokens.color.tokens;
  const resolve = (v: string) =>
    v.replace(/^\{(.+)\}$/, (_, ref: string) => {
      const target = colorTokens.find((t) => t.name === ref);
      return target ? day(target.value) : v;
    });

  it('every colour token, theme jour and nuit, nothing more', () => {
    for (const t of colorTokens) {
      const key = camel(t.name) as keyof typeof colors;
      expect(colors[key], t.name).toBe(resolve(day(t.value)));
      expect(nightColors[key], t.name).toBe(resolve(night(t.value)));
    }
    expect(Object.keys(colors)).toHaveLength(colorTokens.length);
  });

  it('radii', () => {
    for (const t of tokens.radius.tokens as { name: string; value: string }[]) {
      expect(radius[t.name.replace('radius-', '') as keyof typeof radius], t.name).toBe(
        px(t.value),
      );
    }
  });

  it('spacing', () => {
    for (const t of tokens.spacing.tokens as { name: string; value: string }[]) {
      expect(spacing(Number(t.name.replace('space-', ''))), t.name).toBe(px(t.value));
    }
  });

  it('shadows (theme jour)', () => {
    for (const t of tokens.shadow.tokens as Token[]) {
      expect(shadows[camel(t.name) as keyof typeof shadows], t.name).toBe(day(t.value));
    }
  });

  it('type scale: sizes and line heights', () => {
    const styles = tokens.type.groups.flatMap(
      (g: { styles: { name: string; fontSize: string; lineHeight: number }[] }) => g.styles,
    );
    for (const s of styles) {
      const mine = type[s.name as keyof typeof type];
      expect(mine.fontSize, s.name).toBe(px(s.fontSize));
      expect(mine.lineHeight, s.name).toBe(Math.round(px(s.fontSize) * s.lineHeight));
    }
  });
});

describe('no hard-coded colour outside theme.ts', () => {
  it('no hex, rgb() or named colour in the app source', () => {
    const root = join(import.meta.dirname, '..', '..');
    const files = (readdirSync(root, { recursive: true }) as string[]).filter(
      (f) => /\.tsx?$/.test(f) && !/theme\.ts$|\.test\.ts$/.test(f),
    );
    const COLOUR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(|'(white|black|red)'/;
    expect(files.filter((f) => COLOUR.test(readFileSync(join(root, f), 'utf8')))).toEqual([]);
  });
});
