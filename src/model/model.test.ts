import { describe, expect, it } from 'vitest';
import { avoidOverwriting, fileName, fromExport, toExport } from '../io/data';
import { historyReducer, startHistory } from './history';
import { applyTool, REST, type Tool } from './notes';
import * as R from './rhythm';
import type { Group, Item, Note, Phrase, Rhythm } from './types';

const phrase = (id: string): Phrase => ({ ...R.createPhrase(4), id, name: id });
const group = (id: string, ...items: Item[]): Group => ({ kind: 'group', id, repeat: 2, items });

/** s1: a, g(b, h(c, d)), e   s2: f */
function sample(): Rhythm {
  return {
    ...R.createRhythm('Kuku', 4),
    sections: [
      {
        id: 's1',
        name: 'Intro',
        items: [
          phrase('a'),
          group('g', phrase('b'), group('h', phrase('c'), phrase('d'))),
          phrase('e'),
        ],
      },
      { id: 's2', name: '', items: [phrase('f')] },
    ],
  };
}

const show = (items: Item[]): string =>
  items.map((i) => (i.kind === 'group' ? `${i.id}(${show(i.items)})` : i.id)).join(' ');
const shape = (r: Rhythm) => r.sections.map((s) => show(s.items)).join(' | ');

const cycle = (note: Note, tool: Tool, times: number) => {
  const seen: Note[] = [];
  for (let i = 0; i < times; i++) seen.push((note = applyTool(note, tool)));
  return seen;
};

describe('tools', () => {
  const tone: Note = { stroke: 'T', accent: 'none', color: 'default' };

  it('cycles notes, accents and colors in the agreed order', () => {
    expect(cycle(REST, { kind: 'note' }, 4).map((n) => n.stroke)).toEqual(['T', 'B', 'X', 'rest']);
    expect(cycle(tone, { kind: 'accent' }, 5).map((n) => n.accent)).toEqual([
      'flamT',
      'flamB',
      'flamX',
      'muted',
      'none',
    ]);
    expect(cycle(tone, { kind: 'color' }, 5).map((n) => n.color)).toEqual([
      'red',
      'blue',
      'green',
      'orange',
      'default',
    ]);
  });

  it('keeps the accent between strokes and drops it on a rest', () => {
    const muted: Note = { ...tone, accent: 'muted', color: 'red' };
    const [bass, slap, rest] = cycle(muted, { kind: 'note' }, 3);
    expect([bass!.accent, slap!.accent]).toEqual(['muted', 'muted']);
    expect(rest).toEqual({ stroke: 'rest', accent: 'none', color: 'red' });
  });

  it('leaves rests alone with the accent tool', () => {
    expect(applyTool(REST, { kind: 'accent' })).toBe(REST);
  });

  it('stamps a stroke and accent, keeping the color', () => {
    const tool: Tool = { kind: 'stamp', stamp: { stroke: 'X', accent: 'flamB' } };
    const stamped = applyTool({ ...tone, color: 'blue' }, tool);
    expect(stamped).toEqual({ stroke: 'X', accent: 'flamB', color: 'blue' });
    expect(applyTool(stamped, tool)).toBe(stamped);
  });
});

describe('editing', () => {
  it.each([3, 4] as const)('creates phrases of 4 measures of rests in %i-time', (time) => {
    const { measures } = R.createPhrase(time);
    expect(measures.map((m) => m.length)).toEqual([time, time, time, time]);
    expect(measures.flat().every((n) => n.stroke === 'rest')).toBe(true);
  });

  it('changes only the tapped note, even though new notes share one object', () => {
    const before = sample();
    const after = R.tapNote(before, 'c', 1, 2, { kind: 'note' });
    const c = R.topLevelSelection(after, new Set(['c']))[0]!.item as Phrase;
    expect(c.measures.map((m) => m.map((n) => n.stroke).join())).toEqual([
      'rest,rest,rest,rest',
      'rest,rest,T,rest',
      'rest,rest,rest,rest',
      'rest,rest,rest,rest',
    ]);
    expect(after.sections[1]).toBe(before.sections[1]);
    expect(R.tapNote(before, 'c', 1, 2, { kind: 'accent' })).toBe(before);
  });

  it('limits repeats to 1–99', () => {
    const repeat = (n: number) => R.setRepeat(sample(), 'a', n).sections[0]!.items[0]!.repeat;
    expect([repeat(0), repeat(4), repeat(100)]).toEqual([1, 4, 99]);
  });

  it.each([
    ['down within a list', 'a', 's1', 3, 'g(b h(c d)) e a | f'],
    ['up within a list', 'e', 's1', 0, 'e a g(b h(c d)) | f'],
    ['into a nested group', 'a', 'h', 1, 'g(b h(c a d)) e | f'],
    ['out of a group', 'c', 's1', 0, 'c a g(b h(d)) e | f'],
    ['between sections', 'g', 's2', 1, 'a e | f g(b h(c d))'],
  ])('moves %s', (_, id, container, index, expected) => {
    expect(shape(R.moveItem(sample(), id, container, index))).toBe(expected);
  });

  it('ignores moves that change nothing or put a group inside itself', () => {
    const r = sample();
    expect(R.moveItem(r, 'g', 's1', 1)).toBe(r);
    expect(R.moveItem(r, 'g', 's1', 2)).toBe(r);
    expect(R.moveItem(r, 'g', 'h', 0)).toBe(r);
    expect(R.moveItem(r, 'g', 'g', 0)).toBe(r);
  });

  it('removes groups left empty by a move or delete', () => {
    expect(shape(R.removeItems(sample(), new Set(['b', 'c', 'd'])))).toBe('a e | f');
    const one = R.removeItems(sample(), new Set(['d']));
    expect(shape(R.moveItem(one, 'c', 's2', 0))).toBe('a g(b) e | c f');
  });

  it('groups neighbors, including existing groups, and ungroups', () => {
    const r = sample();
    const grouped = R.groupItems(r, new Set(['a', 'g', 'c']))!;
    expect(shape(grouped.rhythm)).toBe(`${grouped.id}(a g(b h(c d))) e | f`);
    expect(shape(R.ungroup(grouped.rhythm, grouped.id))).toBe(shape(r));
    expect(R.canGroup(r, new Set(['a', 'e']))).toBe(false);
    expect(R.canGroup(r, new Set(['e', 'f']))).toBe(false);
    expect(R.canGroup(r, new Set())).toBe(false);
  });

  it('pastes independent copies after the selection, or at the end', () => {
    const r = sample();
    const copied = R.topLevelSelection(r, new Set(['g'])).map((l) => l.item);
    const { rhythm, ids } = R.pasteItems(r, new Set(['b']), copied);
    const pasted = R.topLevelSelection(rhythm, new Set(ids))[0]!;
    expect([pasted.containerId, pasted.index]).toEqual(['g', 1]);
    expect(show([pasted.item])).not.toMatch(/\b[bcdgh]\b(?!-)\(/);
    expect(shape(R.pasteItems(r, new Set(), copied).rhythm)).toMatch(/\| f .+\(/);
  });

  it('moves and removes sections, always keeping one', () => {
    const r = sample();
    expect(shape(R.moveSection(r, 's1', 2))).toBe('f | a g(b h(c d)) e');
    expect(R.moveSection(r, 's1', 1)).toBe(r);
    const none = R.removeSection(R.removeSection(r, 's1'), 's2');
    expect(none.sections).toHaveLength(1);
    expect(none.sections[0]!.items).toEqual([]);
  });
});

describe('undo', () => {
  it('undoes and redoes, treating typing in one name as one step', () => {
    let h = startHistory(sample());
    const start = h.present;
    for (const name of ['C', 'Ca', 'Call']) {
      h = historyReducer(h, {
        type: 'edit',
        edit: (r) => R.renamePhrase(r, 'a', name),
        key: 'name:a',
      });
    }
    const named = h.present;
    h = historyReducer(h, { type: 'edit', edit: (r) => r });
    h = historyReducer(h, { type: 'undo' });
    expect(h.present).toBe(start);
    h = historyReducer(h, { type: 'redo' });
    expect(h.present).toBe(named);
    expect(historyReducer(h, { type: 'redo' })).toBe(h);
  });
});

describe('import and export', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const edit = (change: (r: any) => void) => {
    const data = JSON.parse(toExport([sample()]));
    change(data.rhythms[0]);
    return JSON.stringify(data);
  };

  it('returns exported rhythms unchanged', () => {
    let r = R.tapNote(sample(), 'd', 3, 3, {
      kind: 'stamp',
      stamp: { stroke: 'X', accent: 'flamT' },
    });
    r = R.tapNote(r, 'd', 3, 3, { kind: 'color' });
    expect(fromExport(toExport([r]))).toEqual([r]);
  });

  it.each<[string, string]>([
    ['text that is not JSON', 'hello'],
    ['null', 'null'],
    ['unrelated JSON', '{"rhythms":[]}'],
    ['a newer version', edit((r) => (r.schemaVersion = 2))],
    ['a missing measure', edit((r) => r.sections[0].items[0].measures.pop())],
    ['a wrong time signature', edit((r) => (r.time = 3))],
    ['an unknown stroke', edit((r) => (r.sections[0].items[0].measures[0][0].stroke = 'Q'))],
    ['a bad repeat', edit((r) => (r.sections[0].items[1].repeat = 0))],
    ['an id that is a path', edit((r) => (r.id = '../x'))],
    ['no sections', edit((r) => (r.sections = []))],
  ])('rejects %s', (_, content) => {
    expect(() => fromExport(content)).toThrow();
  });

  it('repairs repeated ids', () => {
    const [r] = fromExport(edit((x) => x.sections[1].items.push(x.sections[0].items[0])));
    const ids = [...shape(r!).matchAll(/[\w-]{36}/g)].map((m) => m[0]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(9);
  });

  it('never reuses an existing id', () => {
    const r = sample();
    const [same] = avoidOverwriting([r], []);
    expect(same).toBe(r);
    const [first, second] = avoidOverwriting([r, r], [r.id]);
    expect(new Set([r.id, first!.id, second!.id]).size).toBe(3);
    expect(first!.name).toBe('Kuku (imported)');
  });

  it('makes safe file names', () => {
    expect(fileName('Djolé 3/4', 'pdf')).toBe('Djolé 3-4.pdf');
    expect(fileName('  ', 'json')).toBe('Rhythm.json');
  });
});
