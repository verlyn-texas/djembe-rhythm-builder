import type { Rhythm } from '../model/types';

export interface Listing {
  rhythms: Rhythm[];
  /** Files that could not be read. They are left in place, never deleted. */
  unreadable: string[];
}

export interface RhythmStore {
  list(): Promise<Listing>;
  load(id: string): Promise<Rhythm>;
  save(rhythm: Rhythm): Promise<void>;
  remove(id: string): Promise<void>;
}
