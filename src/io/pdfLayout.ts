/** Decides what goes on which PDF page. Has no PDF library dependency, so it is easy to test. */
import type { Item, Phrase, Rhythm } from '../model/types';

export interface GroupRef {
  id: string;
  repeat: number;
}

export type Row =
  | { kind: 'section'; name: string }
  /** `groups` lists the enclosing groups, outermost first. */
  | { kind: 'phrase'; phrase: Phrase; groups: GroupRef[] };

export const ROW_HEIGHT = { section: 30, phrase: 36 };

export function toRows(rhythm: Rhythm): Row[] {
  const rows: Row[] = [];
  const visit = (items: Item[], groups: GroupRef[]) => {
    for (const item of items) {
      if (item.kind === 'phrase') rows.push({ kind: 'phrase', phrase: item, groups });
      else visit(item.items, [...groups, { id: item.id, repeat: item.repeat }]);
    }
  };
  for (const section of rhythm.sections) {
    if (section.name.trim()) rows.push({ kind: 'section', name: section.name });
    visit(section.items, []);
  }
  return rows;
}

/** Splits rows into pages. A section heading stays with the row after it. */
export function paginate(rows: Row[], firstHeight: number, otherHeight: number): Row[][] {
  const pages: Row[][] = [[]];
  let left = firstHeight;
  rows.forEach((row, i) => {
    const next = rows[i + 1];
    const height = ROW_HEIGHT[row.kind];
    const needed = height + (row.kind === 'section' && next ? ROW_HEIGHT[next.kind] : 0);
    if (needed > left && pages.at(-1)!.length > 0) {
      pages.push([]);
      left = otherHeight;
    }
    pages.at(-1)!.push(row);
    left -= height;
  });
  return pages;
}

export interface Bracket extends GroupRef {
  depth: number;
  first: number;
  last: number;
  /** False where the group continues on the previous or next page. */
  starts: boolean;
  ends: boolean;
}

/** The group brackets to draw on one page, as row positions on that page. */
export function brackets(pages: Row[][], page: number): Bracket[] {
  const has = (rows: Row[] | undefined, id: string) =>
    !!rows?.some((r) => r.kind === 'phrase' && r.groups.some((g) => g.id === id));
  const found = new Map<string, Bracket>();
  pages[page]!.forEach((row, i) => {
    if (row.kind !== 'phrase') return;
    row.groups.forEach((group, depth) => {
      const bracket = found.get(group.id);
      if (bracket) bracket.last = i;
      else {
        found.set(group.id, {
          ...group,
          depth,
          first: i,
          last: i,
          starts: !has(pages[page - 1], group.id),
          ends: !has(pages[page + 1], group.id),
        });
      }
    });
  });
  return [...found.values()];
}

const REPLACEMENTS: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  ɛ: 'e',
  Ɛ: 'E',
  ɔ: 'o',
  Ɔ: 'O',
  ŋ: 'n',
  Ŋ: 'N',
  ɲ: 'n',
  Ɲ: 'N',
};

/** The built-in PDF fonts only cover Latin-1, so replace what they cannot show. */
export function pdfText(text: string): string {
  return Array.from(text.normalize('NFC'), (char) => {
    if (char <= 'ÿ') return char;
    const base = REPLACEMENTS[char] ?? char.normalize('NFD').replace(/\p{M}/gu, '');
    return base <= 'ÿ' ? base : (REPLACEMENTS[base] ?? '?');
  }).join('');
}
