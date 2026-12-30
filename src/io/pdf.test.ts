import { describe, expect, it } from 'vitest';
import { createPhrase, createRhythm } from '../model/rhythm';
import type { Item, Rhythm } from '../model/types';
import { rhythmToPdf } from './pdf';
import { brackets, paginate, pdfText, toRows } from './pdfLayout';

const phrases = (n: number): Item[] => Array.from({ length: n }, () => createPhrase(4));

function rhythm(...sections: [string, Item[]][]): Rhythm {
  return {
    ...createRhythm('Kuku', 4),
    sections: sections.map(([name, items], i) => ({ id: `s${i}`, name, items })),
  };
}

describe('PDF layout', () => {
  it('keeps every row, in order, within the page height', () => {
    const rows = toRows(rhythm(['A', phrases(7)], ['', phrases(9)], ['B', phrases(5)]));
    const pages = paginate(rows, 150, 200);
    expect(pages.flat()).toEqual(rows);
    const height = (page: typeof rows) =>
      page.reduce((sum, r) => sum + (r.kind === 'section' ? 30 : 36), 0);
    expect(height(pages[0]!)).toBeLessThanOrEqual(150);
    expect(Math.max(...pages.slice(1).map(height))).toBeLessThanOrEqual(200);
  });

  it('never leaves a section heading alone at the bottom of a page', () => {
    const rows = toRows(rhythm(['A', phrases(2)], ['B', phrases(1)]));
    const pages = paginate(rows, 30 + 72 + 40, 500); // Room for the heading but not its phrase.
    expect(pages.map((p) => p.length)).toEqual([3, 2]);
  });

  it('opens and closes a group once when it spans pages', () => {
    const inner: Item = { kind: 'group', id: 'inner', repeat: 3, items: phrases(1) };
    const outer: Item = { kind: 'group', id: 'outer', repeat: 4, items: [...phrases(4), inner] };
    const pages = paginate(toRows(rhythm(['', [outer]])), 72, 72);
    const all = pages.map((_, p) => brackets(pages, p));
    const outers = all.map((bs) => bs.find((b) => b.id === 'outer')!);
    expect(outers.map((b) => b.starts)).toEqual([true, false, false]);
    expect(outers.map((b) => b.ends)).toEqual([false, false, true]);
    expect(all[2]!.find((b) => b.id === 'inner')).toMatchObject({ depth: 1, repeat: 3 });
  });

  it('replaces characters the PDF font lacks', () => {
    expect(pdfText('Djolé ’2’ Kɛnɛ Ŋ ō 太')).toBe("Djolé '2' Kene N o ?");
  });
});

it.each([
  ['portrait', 612, 792],
  ['landscape', 792, 612],
] as const)('writes a US Letter %s PDF', async (orientation, width, height) => {
  const data = await rhythmToPdf(rhythm(['Intro', phrases(40)]), orientation);
  const content = new TextDecoder('latin1').decode(data);
  expect(content.startsWith('%PDF-')).toBe(true);
  const boxes = [...content.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
  expect(boxes.length).toBeGreaterThan(1);
  for (const [, w, h] of boxes) expect([Number(w), Number(h)]).toEqual([width, height]);
});
