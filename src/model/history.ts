import type { Rhythm } from './types';

const LIMIT = 200;

export interface History {
  past: Rhythm[];
  present: Rhythm;
  future: Rhythm[];
  /** Consecutive edits with the same key, such as typing one name, undo as one step. */
  key: string | null;
}

export type HistoryAction =
  { type: 'edit'; edit: (rhythm: Rhythm) => Rhythm; key?: string } | { type: 'undo' | 'redo' };

export const startHistory = (present: Rhythm): History => ({
  past: [],
  present,
  future: [],
  key: null,
});

export function historyReducer(state: History, action: HistoryAction): History {
  const { past, present, future } = state;
  if (action.type === 'edit') {
    const next = action.edit(present);
    if (next === present) return state;
    const key = action.key ?? null;
    const merge = key !== null && key === state.key;
    return {
      past: merge ? past : [...past, present].slice(-LIMIT),
      present: next,
      future: [],
      key,
    };
  }
  if (action.type === 'undo') {
    const previous = past.at(-1);
    if (!previous) return state;
    return {
      past: past.slice(0, -1),
      present: previous,
      future: [present, ...future],
      key: null,
    };
  }
  const next = future[0];
  if (!next) return state;
  return { past: [...past, present], present: next, future: future.slice(1), key: null };
}
