import { memo } from 'react';
import { graceStroke } from '../model/notes';
import type { Note } from '../model/types';

/** One note as drawn on screen. The PDF draws the same shapes in io/pdf.ts. */
export const NoteGlyph = memo(function NoteGlyph({ note }: { note: Note }) {
  const grace = graceStroke(note.accent);
  return (
    <svg className={`glyph ink-${note.color}`} viewBox="0 0 40 48" aria-hidden="true">
      <text x={grace ? 23 : 20} y={36} fontSize={27}>
        {note.stroke === 'rest' ? '-' : note.stroke}
      </text>
      {grace && (
        <text x={7} y={20} fontSize={16}>
          {grace}
        </text>
      )}
      {note.accent === 'muted' && <path d="M9 13 C14 3 26 3 31 13" />}
    </svg>
  );
});
