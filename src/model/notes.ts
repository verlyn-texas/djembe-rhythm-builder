import { ACCENTS, COLORS, STROKES, type Accent, type Note, type Stroke } from './types';

export type Tool =
  { kind: 'note' } | { kind: 'accent' } | { kind: 'color' } | { kind: 'stamp'; stamp: Stamp };

export interface Stamp {
  stroke: Stroke;
  accent: Accent;
}

export const REST: Note = { stroke: 'rest', accent: 'none', color: 'default' };

function next<T>(values: readonly T[], current: T): T {
  return values[(values.indexOf(current) + 1) % values.length]!;
}

function withStroke(note: Note, stroke: Stroke, accent: Accent): Note {
  return { ...note, stroke, accent: stroke === 'rest' ? 'none' : accent };
}

/** The result of tapping a note with a tool. Returns the same object if nothing changes. */
export function applyTool(note: Note, tool: Tool): Note {
  switch (tool.kind) {
    case 'note':
      return withStroke(note, next(STROKES, note.stroke), note.accent);
    case 'accent':
      return note.stroke === 'rest' ? note : { ...note, accent: next(ACCENTS, note.accent) };
    case 'color':
      return { ...note, color: next(COLORS, note.color) };
    case 'stamp': {
      const result = withStroke(note, tool.stamp.stroke, tool.stamp.accent);
      return result.stroke === note.stroke && result.accent === note.accent ? note : result;
    }
  }
}

/** The grace note of a flam, or null. */
export function graceStroke(accent: Accent): 'T' | 'B' | 'X' | null {
  return accent === 'flamT' ? 'T' : accent === 'flamB' ? 'B' : accent === 'flamX' ? 'X' : null;
}

const STROKE_NAMES: Record<Stroke, string> = { rest: 'rest', T: 'tone', B: 'bass', X: 'slap' };

export function describeNote({ stroke, accent, color }: Note): string {
  const grace = graceStroke(accent);
  return [
    STROKE_NAMES[stroke],
    grace && `${STROKE_NAMES[grace]} flam`,
    accent === 'muted' && 'muted',
    color !== 'default' && color,
  ]
    .filter(Boolean)
    .join(', ');
}
