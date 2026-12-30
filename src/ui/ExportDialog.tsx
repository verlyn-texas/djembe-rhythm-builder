import { useState } from 'react';
import { fileName, toExport } from '../io/data';
import { deliver } from '../io/deliver';
import { rhythmToPdf, type Orientation } from '../io/pdf';
import type { Rhythm } from '../model/types';
import { Dialog } from './Dialog';
import { messageOf } from './errors';

export function ExportDialog({ rhythm, onClose }: { rhythm: Rhythm; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
      onClose();
    } catch (e) {
      setError(`Export failed: ${messageOf(e)}`);
      setBusy(false);
    }
  };
  const data = () =>
    run(() => deliver(toExport([rhythm]), fileName(rhythm.name, 'json'), 'application/json'));
  const pdf = (orientation: Orientation) =>
    run(async () =>
      deliver(
        await rhythmToPdf(rhythm, orientation),
        fileName(rhythm.name, 'pdf'),
        'application/pdf',
      ),
    );

  return (
    <Dialog title={`Export “${rhythm.name}”`} onClose={onClose}>
      <div className="choices">
        <button disabled={busy} onClick={() => void pdf('portrait')}>
          PDF, US Letter portrait
        </button>
        <button disabled={busy} onClick={() => void pdf('landscape')}>
          PDF, US Letter landscape
        </button>
        <button disabled={busy} onClick={() => void data()}>
          Data file, for backup or import
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="dialog-actions">
        <button onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
