import { parseRhythm } from '../model/parse';
import { newId } from '../model/rhythm';
import type { Rhythm } from '../model/types';

const FORMAT = 'djembe-rhythm-builder';

export function toExport(rhythms: Rhythm[], now = new Date()): string {
  return JSON.stringify(
    { format: FORMAT, version: 1, exportedAt: now.toISOString(), rhythms },
    null,
    1,
  );
}

/** Reads an export. Throws if any part is invalid, so an import is all or nothing. */
export function fromExport(content: string): Rhythm[] {
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('This file is not a rhythm export.');
  }
  const file = data as { format?: unknown; version?: unknown; rhythms?: unknown } | null;
  if (file?.format !== FORMAT || !Array.isArray(file.rhythms)) {
    throw new Error('This file is not a rhythm export.');
  }
  if (file.version !== 1) throw new Error('This file was made by a newer version of this app.');
  return file.rhythms.map((rhythm, i) => parseRhythm(rhythm, `Rhythm ${i + 1}`));
}

/** Gives a new id and name to each rhythm whose id is taken, so nothing is overwritten. */
export function avoidOverwriting(imported: Rhythm[], existing: Iterable<string>): Rhythm[] {
  const taken = new Set(existing);
  return imported.map((rhythm) => {
    const result = taken.has(rhythm.id)
      ? { ...rhythm, id: newId(), name: `${rhythm.name} (imported)` }
      : rhythm;
    taken.add(result.id);
    return result;
  });
}

export function fileName(name: string, extension: string): string {
  const safe = name
    .replace(/[\\/:*?"<>|]/g, '-')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f]/g, '')
    .replace(/^\.+/, '')
    .trim();
  return `${safe || 'Rhythm'}.${extension}`;
}
