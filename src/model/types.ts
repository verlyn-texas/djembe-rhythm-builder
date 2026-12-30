export const SCHEMA_VERSION = 1;
export const MEASURES_PER_PHRASE = 4;
export const MAX_REPEAT = 99;

export const STROKES = ['rest', 'T', 'B', 'X'] as const;
export const ACCENTS = ['none', 'flamT', 'flamB', 'flamX', 'muted'] as const;
export const COLORS = ['default', 'red', 'blue', 'green', 'orange'] as const;

export type Stroke = (typeof STROKES)[number];
export type Accent = (typeof ACCENTS)[number];
export type Color = (typeof COLORS)[number];

/** Notes per measure. */
export type Time = 3 | 4;

/** A rest never has an accent. */
export interface Note {
  stroke: Stroke;
  accent: Accent;
  color: Color;
}

export interface Phrase {
  kind: 'phrase';
  id: string;
  name: string;
  /** Total number of times played. */
  repeat: number;
  measures: Note[][];
}

export interface Group {
  kind: 'group';
  id: string;
  repeat: number;
  items: Item[];
}

export type Item = Phrase | Group;

export interface Section {
  id: string;
  name: string;
  items: Item[];
}

export interface Rhythm {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  name: string;
  time: Time;
  createdAt: string;
  modifiedAt: string;
  sections: Section[];
}
