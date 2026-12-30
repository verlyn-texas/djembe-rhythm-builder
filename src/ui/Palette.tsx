import type { Stamp, Tool } from '../model/notes';
import { ACCENTS, STROKES, type Accent, type Stroke } from '../model/types';
import { NoteGlyph } from './NoteGlyph';

const TOOLS = [
  { kind: 'note', label: 'Note', help: 'Tap a note to cycle rest, tone, bass, slap.' },
  { kind: 'accent', label: 'Accent', help: 'Tap a note to cycle T, B and X flams, then muted.' },
  { kind: 'color', label: 'Color', help: 'Tap a note to cycle its color.' },
  { kind: 'stamp', label: 'Stamp', help: 'Tap a note to replace it with the one chosen here.' },
] as const;

const STROKE_LABELS: Record<Stroke, string> = { rest: 'Rest', T: 'Tone', B: 'Bass', X: 'Slap' };
const ACCENT_LABELS: Record<Accent, string> = {
  none: 'No accent',
  flamT: 'T flam',
  flamB: 'B flam',
  flamX: 'X flam',
  muted: 'Muted',
};

interface Props {
  kind: Tool['kind'];
  stamp: Stamp;
  onKind: (kind: Tool['kind']) => void;
  onStamp: (stamp: Stamp) => void;
}

export function Palette({ kind, stamp, onKind, onStamp }: Props) {
  const stampNote = (change: Partial<Stamp>) =>
    ({ ...stamp, ...change, color: 'default' }) as const;
  return (
    <div className="palette">
      <div className="segments" role="group" aria-label="Tool">
        {TOOLS.map((tool) => (
          <button
            key={tool.kind}
            aria-pressed={kind === tool.kind}
            onClick={() => onKind(tool.kind)}
          >
            {tool.label}
          </button>
        ))}
      </div>
      {kind === 'stamp' ? (
        <>
          <div className="segments glyphs" role="group" aria-label="Stamp note">
            {STROKES.map((stroke) => (
              <button
                key={stroke}
                aria-label={STROKE_LABELS[stroke]}
                aria-pressed={stamp.stroke === stroke}
                onClick={() =>
                  onStamp({ stroke, accent: stroke === 'rest' ? 'none' : stamp.accent })
                }
              >
                <NoteGlyph note={stampNote({ stroke, accent: 'none' })} />
              </button>
            ))}
          </div>
          <div className="segments glyphs" role="group" aria-label="Stamp accent">
            {ACCENTS.map((accent) => (
              <button
                key={accent}
                aria-label={ACCENT_LABELS[accent]}
                aria-pressed={stamp.accent === accent}
                disabled={stamp.stroke === 'rest' && accent !== 'none'}
                onClick={() => onStamp({ ...stamp, accent })}
              >
                <NoteGlyph note={stampNote({ accent })} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <span className="help">{TOOLS.find((tool) => tool.kind === kind)!.help}</span>
      )}
    </div>
  );
}
