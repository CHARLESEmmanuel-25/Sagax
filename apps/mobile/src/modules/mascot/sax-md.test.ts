/// <reference types="node" />
// SAX.md is the source of truth for Sax's voice: this test fails as soon as messages.ts drifts from it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages.ts';

const md = readFileSync(join(import.meta.dirname, '..', '..', '..', '..', '..', 'SAX.md'), 'utf8');
const section = (start: string, end: string) => md.slice(md.indexOf(start), md.indexOf(end));

const forbidden = [
  ...section('### Mots interdits', '### Mots à privilégier').matchAll(/`([^`]+)`/g),
]
  .map(([, w]) => w ?? '')
  .filter(Boolean);

const mdMessages = section('## 3. Les messages', '## 4.')
  .split('\n')
  .filter((l) => l.startsWith('- '))
  .map((l) => {
    const text = l.slice(2).trim();
    return text.startsWith('[H] ')
      ? { text: text.slice(4), humour: true }
      : { text, humour: false };
  });

const appMessages = Object.values(MESSAGES).flatMap((s) => s.messages);
/** Variables are named in English in the code ({erreurs} → {mistakes}): compare the text around them. */
const sorted = (list: { text: string; humour: boolean }[]) =>
  list
    .map((m) => ({ ...m, text: m.text.replace(/\{\w+\}/g, '{}') }))
    .sort((a, b) => a.text.localeCompare(b.text));

describe('messages.ts = SAX.md', () => {
  it('every line of SAX.md section 3, with its [H] marker, and nothing more (variable names aside)', () => {
    expect(mdMessages.length).toBeGreaterThan(40);
    expect(sorted(appMessages)).toEqual(sorted(mdMessages));
  });

  it('no message contains a forbidden word listed in SAX.md', () => {
    expect(forbidden).toContain('génie');
    const hits = appMessages.flatMap((m) =>
      forbidden
        .filter((w) => new RegExp(`(?<!\\p{L})${w}(?:e|s|es)?(?!\\p{L})`, 'iu').test(m.text))
        .map((w) => `${w}: ${m.text}`),
    );
    expect(hits).toEqual([]);
  });
});
