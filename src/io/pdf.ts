import type { jsPDF } from 'jspdf';
import { graceStroke } from '../model/notes';
import type { Color, Note, Rhythm } from '../model/types';
import { brackets, paginate, pdfText, ROW_HEIGHT, toRows, type Row } from './pdfLayout';

export type Orientation = 'portrait' | 'landscape';

const MARGIN = 40;
const TITLE_HEIGHT = 48;
const FOOTER_HEIGHT = 20;

/** The light-mode note colors; keep in step with styles.css. */
const INK: Record<Color, string> = {
  default: '#1f1a17',
  red: '#c62828',
  blue: '#1558d6',
  green: '#1e7d32',
  orange: '#d06a00',
};
const GRAY = '#6b6259';
const LINE = '#b9aea3';

export async function rhythmToPdf(rhythm: Rhythm, orientation: Orientation): Promise<ArrayBuffer> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const body = height - 2 * MARGIN - FOOTER_HEIGHT;

  const rows = toRows(rhythm);
  const pages = paginate(rows, body - TITLE_HEIGHT, body);

  // Columns: brackets and name, notes, then repeat counts with the outermost at the right.
  const depth = Math.max(0, ...rows.map((r) => (r.kind === 'phrase' ? r.groups.length : 0)));
  const indent = Math.min(9, 60 / Math.max(1, depth));
  const repeatWidth = Math.min(28, 140 / (depth + 1));
  const notesX = MARGIN + depth * indent + (orientation === 'portrait' ? 96 : 150);
  const repeatsX = width - MARGIN - (depth + 1) * repeatWidth;
  const count = rhythm.time * 4;
  const cell = Math.min(32, (repeatsX - 6 - notesX) / count);

  doc.setProperties({ title: pdfText(rhythm.name) });
  pages.forEach((page, p) => {
    if (p > 0) doc.addPage('letter', orientation);
    let y = MARGIN;
    if (p === 0) {
      text(doc, fit(doc, rhythm.name, width - 2 * MARGIN - 70, 20, true), MARGIN, y + 18, {
        size: 20,
        bold: true,
      });
      text(doc, `${rhythm.time}-time`, width - MARGIN, y + 18, {
        size: 12,
        color: GRAY,
        align: 'right',
      });
      y += TITLE_HEIGHT;
    }
    const tops: number[] = [];
    for (const row of page) {
      tops.push(y);
      drawRow(row, y);
      y += ROW_HEIGHT[row.kind];
    }
    for (const b of brackets(pages, p)) {
      const top = tops[b.first]! + 4 + b.depth;
      const bottom = tops[b.last]! + ROW_HEIGHT.phrase - 4 - b.depth;
      const left = MARGIN + b.depth * indent + 1;
      const right = width - MARGIN - b.depth * repeatWidth - 2;
      doc.setDrawColor(GRAY).setLineWidth(1);
      for (const [x, tick] of [
        [left, 4],
        [right, -4],
      ] as const) {
        doc.line(x, top, x, bottom);
        if (b.starts) doc.line(x, top, x + tick, top);
        if (b.ends) doc.line(x, bottom, x + tick, bottom);
      }
      if (b.ends && b.repeat > 1) {
        text(doc, `×${b.repeat}`, right - 4, (top + bottom) / 2 + 4, {
          size: 11,
          bold: true,
          align: 'right',
        });
      }
    }
    const footer = height - MARGIN;
    text(doc, fit(doc, rhythm.name, width / 2, 9), MARGIN, footer, { size: 9, color: GRAY });
    text(doc, `${p + 1} / ${pages.length}`, width - MARGIN, footer, {
      size: 9,
      color: GRAY,
      align: 'right',
    });
  });
  return doc.output('arraybuffer');

  function drawRow(row: Row, y: number) {
    if (row.kind === 'section') {
      text(doc, fit(doc, row.name, width - 2 * MARGIN, 13, true), MARGIN, y + 21, {
        size: 13,
        bold: true,
      });
      return;
    }
    const { phrase, groups } = row;
    const middle = y + ROW_HEIGHT.phrase / 2;
    const nameX = MARGIN + groups.length * indent + (groups.length ? 3 : 0);
    text(doc, fit(doc, phrase.name, notesX - nameX - 6, 10), nameX, middle + 3.5, { size: 10 });

    const top = y + 4;
    const bottom = y + ROW_HEIGHT.phrase - 4;
    doc.setDrawColor(LINE).setLineWidth(0.8);
    doc.rect(notesX, top, count * cell, bottom - top);
    phrase.measures.forEach((measure, m) => {
      const x = notesX + m * rhythm.time * cell;
      if (m > 0) doc.setDrawColor(LINE).line(x, top, x, bottom);
      measure.forEach((note, n) => drawNote(doc, note, x + (n + 0.5) * cell, middle, cell));
    });
    if (phrase.repeat > 1) {
      text(doc, `×${phrase.repeat}`, notesX + count * cell + 5, middle + 4, {
        size: 11,
        bold: true,
      });
    }
  }
}

function drawNote(doc: jsPDF, note: Note, x: number, y: number, cell: number) {
  const color = INK[note.color];
  const size = Math.min(15, cell * 0.72);
  const grace = graceStroke(note.accent);
  const label = note.stroke === 'rest' ? '-' : note.stroke;
  text(doc, label, x + (grace ? size * 0.12 : 0), y + size * 0.42, {
    size,
    color,
    bold: true,
    align: 'center',
  });
  if (grace) {
    text(doc, grace, x - size * 0.52, y - size * 0.12, {
      size: size * 0.58,
      color,
      bold: true,
      align: 'center',
    });
  }
  if (note.accent === 'muted') {
    const w = size * 0.8;
    const h = size * 0.42;
    doc.setDrawColor(color).setLineWidth(1.1);
    doc.lines([[w * 0.25, -h, w * 0.75, -h, w, 0]], x - w / 2, y - size * 0.42);
  }
}

interface TextStyle {
  size: number;
  bold?: boolean;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

function text(doc: jsPDF, value: string, x: number, y: number, style: TextStyle) {
  const { size, bold = false, color = INK.default, align = 'left' } = style;
  doc
    .setFont('helvetica', bold ? 'bold' : 'normal')
    .setFontSize(size)
    .setTextColor(color);
  doc.text(pdfText(value), x, y, { align });
}

/** Shortens text to a width, ending it with "..." if anything was cut. */
function fit(doc: jsPDF, value: string, width: number, size: number, bold = false): string {
  doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
  let result = pdfText(value);
  if (doc.getTextWidth(result) <= width) return result;
  while (result && doc.getTextWidth(`${result}...`) > width) result = result.slice(0, -1);
  return `${result.trimEnd()}...`;
}
