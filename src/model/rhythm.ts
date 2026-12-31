/**
 * Pure editing operations. Each returns a new rhythm, sharing unchanged parts with the old
 * one, or the same object if nothing changed.
 */
import { applyTool, REST, type Tool } from './notes';
import {
  MAX_REPEAT,
  MEASURES_PER_PHRASE,
  SCHEMA_VERSION,
  type Item,
  type Phrase,
  type Rhythm,
  type Section,
  type Time,
} from './types';

export const newId = (): string => crypto.randomUUID();

export function createRhythm(name: string, time: Time, now = new Date()): Rhythm {
  const at = now.toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    name,
    time,
    createdAt: at,
    modifiedAt: at,
    sections: [createSection()],
  };
}

export const createSection = (): Section => ({ id: newId(), name: '', items: [] });

export function createPhrase(time: Time): Phrase {
  return {
    kind: 'phrase',
    id: newId(),
    name: '',
    repeat: 1,
    measures: Array.from({ length: MEASURES_PER_PHRASE }, () =>
      Array.from({ length: time }, () => REST),
    ),
  };
}

/** A copy with new ids throughout. Notes are immutable, so they can be shared. */
export function cloneItem(item: Item): Item {
  return item.kind === 'phrase'
    ? { ...item, id: newId() }
    : { ...item, id: newId(), items: item.items.map(cloneItem) };
}

export function copyRhythm(rhythm: Rhythm, name: string, now = new Date()): Rhythm {
  const at = now.toISOString();
  return {
    ...rhythm,
    id: newId(),
    name,
    createdAt: at,
    modifiedAt: at,
    sections: rhythm.sections.map((s) => ({ ...s, id: newId(), items: s.items.map(cloneItem) })),
  };
}

// ---- Tree helpers ----

/** Like map, but returns the original array if no element changed. */
function mapSame<T>(list: T[], fn: (value: T, index: number) => T): T[] {
  const result = list.map((value, i) => fn(value, i));
  return result.some((value, i) => value !== list[i]) ? result : list;
}

function mapSections(rhythm: Rhythm, fn: (section: Section) => Section): Rhythm {
  const sections = mapSame(rhythm.sections, fn);
  return sections === rhythm.sections ? rhythm : { ...rhythm, sections };
}

/** Rewrites every item list: those of sections and, from the inside out, those of groups. */
function mapLists(rhythm: Rhythm, fn: (items: Item[], containerId: string) => Item[]): Rhythm {
  const visit = (items: Item[], containerId: string): Item[] =>
    fn(
      mapSame(items, (item) => {
        if (item.kind === 'phrase') return item;
        const children = visit(item.items, item.id);
        return children === item.items ? item : { ...item, items: children };
      }),
      containerId,
    );
  return mapSections(rhythm, (section) => {
    const items = visit(section.items, section.id);
    return items === section.items ? section : { ...section, items };
  });
}

const mapItem = (rhythm: Rhythm, id: string, fn: (item: Item) => Item): Rhythm =>
  mapLists(rhythm, (items) => mapSame(items, (item) => (item.id === id ? fn(item) : item)));

interface Location {
  item: Item;
  containerId: string;
  index: number;
}

/** Every item in display order; a group comes before its contents. */
function* locations(rhythm: Rhythm): Generator<Location> {
  function* visit(items: Item[], containerId: string): Generator<Location> {
    for (const [index, item] of items.entries()) {
      yield { item, containerId, index };
      if (item.kind === 'group') yield* visit(item.items, item.id);
    }
  }
  for (const section of rhythm.sections) yield* visit(section.items, section.id);
}

function locate(rhythm: Rhythm, id: string): Location | undefined {
  // A plain loop: Safari before 18.4 has no find() on generators.
  for (const location of locations(rhythm)) if (location.item.id === id) return location;
  return undefined;
}

function contains(item: Item, id: string): boolean {
  return item.id === id || (item.kind === 'group' && item.items.some((i) => contains(i, id)));
}

/** The selected items in display order, leaving out any inside another selected item. */
export function topLevelSelection(rhythm: Rhythm, ids: ReadonlySet<string>): Location[] {
  const chosen: Location[] = [];
  for (const location of locations(rhythm)) {
    if (ids.has(location.item.id) && !chosen.some((c) => contains(c.item, location.item.id))) {
      chosen.push(location);
    }
  }
  return chosen;
}

const pruneEmptyGroups = (rhythm: Rhythm): Rhythm =>
  mapLists(rhythm, (items) => {
    const kept = items.filter((item) => item.kind === 'phrase' || item.items.length > 0);
    return kept.length === items.length ? items : kept;
  });

// ---- Items ----

export function tapNote(
  rhythm: Rhythm,
  phraseId: string,
  measure: number,
  index: number,
  tool: Tool,
): Rhythm {
  return mapItem(rhythm, phraseId, (item) => {
    if (item.kind !== 'phrase') return item;
    const measures = mapSame(item.measures, (notes, m) =>
      m === measure
        ? mapSame(notes, (note, i) => (i === index ? applyTool(note, tool) : note))
        : notes,
    );
    return measures === item.measures ? item : { ...item, measures };
  });
}

export const renamePhrase = (rhythm: Rhythm, id: string, name: string): Rhythm =>
  mapItem(rhythm, id, (item) =>
    item.kind === 'phrase' && item.name !== name ? { ...item, name } : item,
  );

export function setRepeat(rhythm: Rhythm, id: string, repeat: number): Rhythm {
  const value = Math.min(MAX_REPEAT, Math.max(1, Math.round(repeat)));
  return mapItem(rhythm, id, (item) => (item.repeat === value ? item : { ...item, repeat: value }));
}

/** Inserts into a section or group, before position `index`. */
export function insertItems(
  rhythm: Rhythm,
  containerId: string,
  index: number,
  added: Item[],
): Rhythm {
  return mapLists(rhythm, (items, id) =>
    id === containerId ? [...items.slice(0, index), ...added, ...items.slice(index)] : items,
  );
}

export function removeItems(rhythm: Rhythm, ids: ReadonlySet<string>): Rhythm {
  const removed = mapLists(rhythm, (items) => {
    const kept = items.filter((item) => !ids.has(item.id));
    return kept.length === items.length ? items : kept;
  });
  return pruneEmptyGroups(removed);
}

/** Moves an item before position `index` of a container, counted before the item is removed. */
export function moveItem(rhythm: Rhythm, id: string, containerId: string, index: number): Rhythm {
  const from = locate(rhythm, id);
  if (!from || contains(from.item, containerId)) return rhythm;
  let target = index;
  if (from.containerId === containerId) {
    if (index === from.index || index === from.index + 1) return rhythm;
    if (index > from.index) target -= 1;
  }
  const without = mapLists(rhythm, (items) =>
    items.some((i) => i.id === id) ? items.filter((i) => i.id !== id) : items,
  );
  // Prune last: the target container must still exist when inserting.
  return pruneEmptyGroups(insertItems(without, containerId, target, [from.item]));
}

/** Pastes copies after the last selected item, or at the end of the rhythm. */
export function pasteItems(
  rhythm: Rhythm,
  selected: ReadonlySet<string>,
  items: Item[],
): { rhythm: Rhythm; ids: string[] } {
  const copies = items.map(cloneItem);
  const after = topLevelSelection(rhythm, selected).at(-1);
  const end = rhythm.sections.at(-1)!;
  return {
    rhythm: after
      ? insertItems(rhythm, after.containerId, after.index + 1, copies)
      : insertItems(rhythm, end.id, end.items.length, copies),
    ids: copies.map((c) => c.id),
  };
}

// ---- Groups ----

/** Only neighbors within one section or group can be grouped. */
export function canGroup(rhythm: Rhythm, ids: ReadonlySet<string>): boolean {
  const chosen = topLevelSelection(rhythm, ids);
  const first = chosen[0];
  return (
    !!first &&
    chosen.every((c, i) => c.containerId === first.containerId && c.index === first.index + i)
  );
}

export function groupItems(
  rhythm: Rhythm,
  ids: ReadonlySet<string>,
): { rhythm: Rhythm; id: string } | null {
  if (!canGroup(rhythm, ids)) return null;
  const chosen = topLevelSelection(rhythm, ids);
  const { containerId, index } = chosen[0]!;
  const id = newId();
  const group: Item = { kind: 'group', id, repeat: 2, items: chosen.map((c) => c.item) };
  return {
    id,
    rhythm: mapLists(rhythm, (items, container) =>
      container === containerId ? items.toSpliced(index, chosen.length, group) : items,
    ),
  };
}

export const ungroup = (rhythm: Rhythm, id: string): Rhythm =>
  mapLists(rhythm, (items) =>
    items.some((i) => i.id === id && i.kind === 'group')
      ? items.flatMap((i) => (i.id === id && i.kind === 'group' ? i.items : [i]))
      : items,
  );

// ---- Sections ----

export const addSection = (rhythm: Rhythm): Rhythm => ({
  ...rhythm,
  sections: [...rhythm.sections, createSection()],
});

export const renameSection = (rhythm: Rhythm, id: string, name: string): Rhythm =>
  mapSections(rhythm, (s) => (s.id === id && s.name !== name ? { ...s, name } : s));

/** Removes a section and its contents. A rhythm always keeps at least one section. */
export function removeSection(rhythm: Rhythm, id: string): Rhythm {
  const sections = rhythm.sections.filter((s) => s.id !== id);
  return { ...rhythm, sections: sections.length ? sections : [createSection()] };
}

/** Moves a section before position `index`, counted before the section is removed. */
export function moveSection(rhythm: Rhythm, id: string, index: number): Rhythm {
  const from = rhythm.sections.findIndex((s) => s.id === id);
  if (from < 0 || index === from || index === from + 1) return rhythm;
  const section = rhythm.sections[from]!;
  const sections = rhythm.sections.toSpliced(from, 1);
  sections.splice(index > from ? index - 1 : index, 0, section);
  return { ...rhythm, sections };
}
