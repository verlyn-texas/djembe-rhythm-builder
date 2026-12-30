import { useCallback, useEffect, useRef, useState } from 'react';
import type { Rhythm } from '../model/types';
import type { RhythmStore } from '../storage/store';
import { messageOf } from './errors';

const DELAY = 300;

/** Saves shortly after each change, and at once when the app is closed or hidden. */
export function useAutosave(store: RhythmStore, rhythm: Rhythm) {
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(rhythm);
  const pending = useRef<Rhythm | null>(null);
  const last = useRef(rhythm);

  const flush = useCallback(async () => {
    const value = pending.current;
    if (!value) return;
    pending.current = null;
    try {
      await store.save({ ...value, modifiedAt: new Date().toISOString() });
      setSaved(value);
      setError('');
    } catch (e) {
      pending.current ??= value; // Keep it for the next attempt, unless something newer waits.
      setError(messageOf(e));
    }
  }, [store]);

  useEffect(() => {
    if (last.current === rhythm) return;
    last.current = rhythm;
    pending.current = rhythm;
    const timer = setTimeout(() => void flush(), DELAY);
    return () => clearTimeout(timer);
  }, [rhythm, flush]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    const onLeave = () => void flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onLeave);
      void flush();
    };
  }, [flush]);

  return { error, isSaved: saved === rhythm, retry: flush };
}
