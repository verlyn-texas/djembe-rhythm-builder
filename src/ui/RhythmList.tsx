import { useCallback, useEffect, useRef, useState } from 'react';
import { avoidOverwriting, fromExport, toExport } from '../io/data';
import { deliver } from '../io/deliver';
import { copyRhythm, createRhythm } from '../model/rhythm';
import type { Rhythm, Time } from '../model/types';
import type { Listing, RhythmStore } from '../storage/store';
import { Dialog } from './Dialog';
import { ExportDialog } from './ExportDialog';
import { messageOf } from './errors';

type Open = { kind: 'new' } | { kind: 'rename' | 'delete' | 'export'; rhythm: Rhythm } | null;

interface Props {
  store: RhythmStore;
  onOpen: (id: string, created: boolean) => void;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function RhythmList({ store, onOpen }: Props) {
  const [listing, setListing] = useState<Listing | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [dialog, setDialog] = useState<Open>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const close = () => setDialog(null);

  const refresh = useCallback(
    () =>
      store.list().then((result) => {
        result.rhythms.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
        setListing(result);
      }),
    [store],
  );

  /** Runs a change, then shows the list as it now is in storage. */
  const run = async (change: () => Promise<string | void>) => {
    setMessage(null);
    try {
      const text = await change();
      if (text) setMessage({ text, error: false });
    } catch (e) {
      setMessage({ text: messageOf(e), error: true });
    }
    await refresh().catch(() => {});
  };

  useEffect(() => {
    refresh().catch((e: unknown) => {
      setListing({ rhythms: [], unreadable: [] });
      setMessage({ text: messageOf(e), error: true });
    });
  }, [refresh]);

  const save = async (rhythm: Rhythm) => {
    await store.save(rhythm);
    // Ask the browser not to clear our files when space is low. It may say no.
    void navigator.storage.persist?.().catch(() => false);
  };

  const create = (name: string, time: Time) => {
    close();
    return run(async () => {
      const rhythm = createRhythm(name, time);
      await save(rhythm);
      onOpen(rhythm.id, true);
    });
  };

  const importFile = (file: File) =>
    run(async () => {
      const imported = fromExport(await file.text());
      const { rhythms: current, unreadable } = await store.list();
      const taken = [...current.map((r) => r.id), ...unreadable.map((n) => n.slice(0, -5))];
      for (const rhythm of avoidOverwriting(imported, taken)) await save(rhythm);
      return `Imported ${imported.length} ${imported.length === 1 ? 'rhythm' : 'rhythms'}.`;
    });

  const exportAll = () =>
    run(() => {
      const day = new Date().toLocaleDateString('sv'); // YYYY-MM-DD
      return deliver(toExport(rhythms), `Djembe rhythms ${day}.json`, 'application/json');
    });

  const rhythms = listing?.rhythms ?? [];
  return (
    <div className="page">
      <header className="bar">
        <h1>Rhythms</h1>
        <span className="spacer" />
        <button onClick={() => fileInput.current!.click()}>Import</button>
        <button disabled={rhythms.length === 0} onClick={() => void exportAll()}>
          Export all
        </button>
        <button className="primary" onClick={() => setDialog({ kind: 'new' })}>
          New rhythm
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Import file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void importFile(file);
          }}
        />
      </header>
      {message && (
        <p className={message.error ? 'error' : 'notice'} role="status">
          {message.text}
        </p>
      )}
      {!!listing?.unreadable.length && (
        <p className="error">
          {listing.unreadable.length} saved file(s) could not be read. They have not been deleted.
        </p>
      )}
      {listing && rhythms.length === 0 && (
        <p className="empty">No rhythms yet. Tap New rhythm to start one, or import a file.</p>
      )}
      <ul className="rhythms">
        {rhythms.map((rhythm) => (
          <li key={rhythm.id}>
            <button className="open" onClick={() => onOpen(rhythm.id, false)}>
              <strong>{rhythm.name}</strong>
              <span>
                {rhythm.time}-time · Modified {formatDate(rhythm.modifiedAt)} · Created{' '}
                {formatDate(rhythm.createdAt)}
              </span>
            </button>
            <button onClick={() => setDialog({ kind: 'rename', rhythm })}>Rename</button>
            <button onClick={() => void run(() => save(copyRhythm(rhythm, `${rhythm.name} copy`)))}>
              Copy
            </button>
            <button onClick={() => setDialog({ kind: 'export', rhythm })}>Export</button>
            <button className="danger" onClick={() => setDialog({ kind: 'delete', rhythm })}>
              Delete
            </button>
          </li>
        ))}
      </ul>

      {dialog?.kind === 'new' && (
        <NameDialog title="New rhythm" action="Create" chooseTime onClose={close} onDone={create} />
      )}
      {dialog?.kind === 'rename' && (
        <NameDialog
          title="Rename rhythm"
          action="Rename"
          name={dialog.rhythm.name}
          onClose={close}
          onDone={(name) => {
            close();
            void run(() => save({ ...dialog.rhythm, name, modifiedAt: new Date().toISOString() }));
          }}
        />
      )}
      {dialog?.kind === 'export' && <ExportDialog rhythm={dialog.rhythm} onClose={close} />}
      {dialog?.kind === 'delete' && (
        <Dialog title={`Delete “${dialog.rhythm.name}”?`} onClose={close}>
          <p>This cannot be undone.</p>
          <div className="dialog-actions">
            <button onClick={close}>Cancel</button>
            <button
              className="danger"
              onClick={() => {
                close();
                void run(() => store.remove(dialog.rhythm.id));
              }}
            >
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

interface NameDialogProps {
  title: string;
  action: string;
  name?: string;
  chooseTime?: boolean;
  onClose: () => void;
  onDone: (name: string, time: Time) => void;
}

function NameDialog({ title, action, name = '', chooseTime, onClose, onDone }: NameDialogProps) {
  const [value, setValue] = useState(name);
  const [time, setTime] = useState<Time>(4);
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onDone(value.trim(), time);
        }}
      >
        <label className="field">
          Name
          <input value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </label>
        {chooseTime && (
          <fieldset>
            <legend>Time signature (cannot be changed later)</legend>
            {([4, 3] as const).map((t) => (
              <label key={t}>
                <input type="radio" name="time" checked={time === t} onChange={() => setTime(t)} />
                {t}-time
              </label>
            ))}
          </fieldset>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={!value.trim()}>
            {action}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
