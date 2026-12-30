/** Checks data from storage and imported files. Throws an Error that says what is wrong. */
import { cloneItem, newId } from './rhythm';
import {
  ACCENTS,
  COLORS,
  MAX_REPEAT,
  MEASURES_PER_PHRASE,
  SCHEMA_VERSION,
  STROKES,
  type Item,
  type Note,
  type Rhythm,
  type Section,
  type Time,
} from './types';

const MAX_DEPTH = 50;

type Fields = Record<string, unknown>;

function fail(where: string, problem: string): never {
  throw new Error(`${where} ${problem}`);
}

function object(value: unknown, where: string): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(where, 'is not an object');
  }
  return value as Fields;
}

function array(value: unknown, where: string, length?: number): unknown[] {
  if (!Array.isArray(value)) fail(where, 'is not a list');
  if (length !== undefined && value.length !== length) fail(where, `must have ${length} entries`);
  return value;
}

function text(value: unknown, where: string): string {
  return typeof value === 'string' ? value : fail(where, 'is not text');
}

/** Ids become file names, so only allow safe characters. */
function id(value: unknown, where: string): string {
  const result = text(value, where);
  return /^[\w-]{1,64}$/.test(result) ? result : fail(where, 'is not a valid id');
}

function date(value: unknown, where: string): string {
  const time = Date.parse(text(value, where));
  return Number.isNaN(time) ? fail(where, 'is not a date') : new Date(time).toISOString();
}

function oneOf<T>(value: unknown, allowed: readonly T[], where: string): T {
  return allowed.includes(value as T) ? (value as T) : fail(where, 'has an unknown value');
}

function repeat(value: unknown, where: string): number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_REPEAT
    ? (value as number)
    : fail(where, `must be a whole number from 1 to ${MAX_REPEAT}`);
}

function parseNote(value: unknown, where: string): Note {
  const o = object(value, where);
  const stroke = oneOf(o.stroke, STROKES, `${where} stroke`);
  const accent = oneOf(o.accent, ACCENTS, `${where} accent`);
  return {
    stroke,
    accent: stroke === 'rest' ? 'none' : accent,
    color: oneOf(o.color, COLORS, `${where} color`),
  };
}

function parseItem(value: unknown, time: Time, where: string, depth: number): Item {
  if (depth > MAX_DEPTH) fail(where, 'is nested too deeply');
  const o = object(value, where);
  const common = { id: id(o.id, `${where} id`), repeat: repeat(o.repeat, `${where} repeat`) };
  if (o.kind === 'group') {
    const items = array(o.items, `${where} items`);
    return {
      kind: 'group',
      ...common,
      items: items.map((item, i) => parseItem(item, time, `${where} item ${i + 1}`, depth + 1)),
    };
  }
  if (o.kind !== 'phrase') fail(where, 'is neither a phrase nor a group');
  const measures = array(o.measures, `${where} measures`, MEASURES_PER_PHRASE);
  return {
    kind: 'phrase',
    ...common,
    name: text(o.name, `${where} name`),
    measures: measures.map((measure, m) => {
      const at = `${where} measure ${m + 1}`;
      return array(measure, at, time).map((note, n) => parseNote(note, `${at} note ${n + 1}`));
    }),
  };
}

function parseSection(value: unknown, time: Time, where: string): Section {
  const o = object(value, where);
  return {
    id: id(o.id, `${where} id`),
    name: text(o.name, `${where} name`),
    items: array(o.items, `${where} items`).map((item, i) =>
      parseItem(item, time, `${where} item ${i + 1}`, 1),
    ),
  };
}

/** Editing finds things by id, so repeated ids would make one edit change two places. */
function withUniqueIds(sections: Section[]): Section[] {
  const seen = new Set<string>();
  let repeated = false;
  const note = (value: string) => {
    repeated ||= seen.has(value);
    seen.add(value);
  };
  const visit = (item: Item) => {
    note(item.id);
    if (item.kind === 'group') item.items.forEach(visit);
  };
  for (const section of sections) {
    note(section.id);
    section.items.forEach(visit);
  }
  return repeated
    ? sections.map((s) => ({ ...s, id: newId(), items: s.items.map(cloneItem) }))
    : sections;
}

export function parseRhythm(value: unknown, where = 'Rhythm'): Rhythm {
  const o = object(value, where);
  if (typeof o.schemaVersion === 'number' && o.schemaVersion > SCHEMA_VERSION) {
    fail(where, 'was made by a newer version of this app');
  }
  if (o.schemaVersion !== SCHEMA_VERSION) fail(where, 'has an unknown version');
  const time = oneOf<Time>(o.time, [3, 4], `${where} time signature`);
  const sections = array(o.sections, `${where} sections`);
  if (sections.length === 0) fail(where, 'has no sections');
  return {
    schemaVersion: SCHEMA_VERSION,
    id: id(o.id, `${where} id`),
    name: text(o.name, `${where} name`),
    time,
    createdAt: date(o.createdAt, `${where} created date`),
    modifiedAt: date(o.modifiedAt, `${where} modified date`),
    sections: withUniqueIds(
      sections.map((section, i) => parseSection(section, time, `${where} section ${i + 1}`)),
    ),
  };
}
