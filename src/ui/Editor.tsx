import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { historyReducer, startHistory } from '../model/history';
import type { Stamp, Tool } from '../model/notes';
import * as R from '../model/rhythm';
import type { Rhythm } from '../model/types';
import type { RhythmStore } from '../storage/store';
import type { Clipboard } from './App';
import { ExportDialog } from './ExportDialog';
import { messageOf } from './errors';
import { Palette } from './Palette';
import { SectionView, type EditActions } from './Tree';
import { useAutosave } from './useAutosave';
import { useDrag, type Drop } from './useDrag';

interface Shared {
  store: RhythmStore;
  startInEdit: boolean;
  clipboard: Clipboard | null;
  onCopy: (clipboard: Clipboard) => void;
  onClose: () => void;
}

export function EditorPage({ id, ...shared }: Shared & { id: string }) {
  const { store, onClose } = shared;
  const [rhythm, setRhythm] = useState<Rhythm | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    store.load(id).then(setRhythm, (e: unknown) => setError(messageOf(e)));
  }, [store, id]);
  if (rhythm) return <Editor initial={rhythm} {...shared} />;
  return (
    <div className="page">
      <header className="bar">
        <button onClick={onClose}>‹ Rhythms</button>
      </header>
      {error && <p className="error">This rhythm could not be opened: {error}</p>}
    </div>
  );
}

const NONE: ReadonlySet<string> = new Set();

function Editor({
  initial,
  store,
  startInEdit,
  clipboard,
  onCopy,
  onClose,
}: Shared & { initial: Rhythm }) {
  const [history, dispatch] = useReducer(historyReducer, initial, startHistory);
  const rhythm = history.present;
  const [editing, setEditing] = useState(startInEdit);
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState(NONE);
  const [toolKind, setToolKind] = useState<Tool['kind']>('note');
  const [stamp, setStamp] = useState<Stamp>({ stroke: 'X', accent: 'none' });
  const autosave = useAutosave(store, rhythm);

  const tool = useRef<Tool>({ kind: 'note' });
  useEffect(() => {
    tool.current = toolKind === 'stamp' ? { kind: 'stamp', stamp } : { kind: toolKind };
  }, [toolKind, stamp]);

  const edit = useCallback(
    (change: (rhythm: Rhythm) => Rhythm, key?: string) =>
      dispatch({ type: 'edit', edit: change, key }),
    [],
  );

  const drop = useCallback(
    ({ id, kind, containerId, index }: Drop) =>
      edit((r) =>
        kind === 'section' ? R.moveSection(r, id, index) : R.moveItem(r, id, containerId, index),
      ),
    [edit],
  );
  const { state: drag, start: startDrag } = useDrag(drop);

  const { time } = initial;
  const actions = useMemo<EditActions>(
    () => ({
      tap: (id, measure, index) => {
        const current = tool.current;
        edit((r) => R.tapNote(r, id, measure, index, current));
      },
      renamePhrase: (id, name) => edit((r) => R.renamePhrase(r, id, name), `name:${id}`),
      renameSection: (id, name) => edit((r) => R.renameSection(r, id, name), `name:${id}`),
      setRepeat: (id, repeat) => edit((r) => R.setRepeat(r, id, repeat)),
      toggle: (id) =>
        setSelected((old) => {
          const next = new Set(old);
          if (!next.delete(id)) next.add(id);
          return next;
        }),
      addPhrase: (containerId, index) => {
        const phrase = R.createPhrase(time);
        edit((r) => R.insertItems(r, containerId, index, [phrase]));
      },
      removeSection: (id) => edit((r) => R.removeSection(r, id)),
      startDrag,
    }),
    [edit, startDrag, time],
  );

  // Undo and delete can remove selected items, so only count those that still exist.
  const chosen = useMemo(() => R.topLevelSelection(rhythm, selected), [rhythm, selected]);
  const onlyGroup =
    chosen.length === 1 && chosen[0]!.item.kind === 'group' ? chosen[0]!.item : null;
  const canPaste = clipboard?.time === time;

  const paste = () => {
    if (!clipboard) return;
    const result = R.pasteItems(rhythm, selected, clipboard.items);
    edit(() => result.rhythm);
    setSelected(new Set(result.ids));
  };
  const group = () => {
    const result = R.groupItems(rhythm, selected);
    if (!result) return;
    edit(() => result.rhythm);
    setSelected(new Set([result.id]));
  };
  const remove = () => {
    edit((r) => R.removeItems(r, new Set(chosen.map((c) => c.item.id))));
    setSelected(NONE);
  };
  const setMode = (value: boolean) => {
    setEditing(value);
    setSelected(NONE);
  };

  const isEmpty = rhythm.sections.every((s) => s.items.length === 0);
  return (
    <div className={`page editor ${editing ? 'editing' : 'reading'}`}>
      <div className="editor-head">
        <header className="bar">
          <button onClick={onClose}>‹ Rhythms</button>
          <h1>{rhythm.name}</h1>
          <span className="muted">{time}-time</span>
          <span className="spacer" />
          {editing && (
            <>
              <span className="muted" role="status">
                {autosave.error ? '' : autosave.isSaved ? 'Saved' : 'Saving…'}
              </span>
              <button
                aria-label="Undo"
                disabled={history.past.length === 0}
                onClick={() => dispatch({ type: 'undo' })}
              >
                ↶
              </button>
              <button
                aria-label="Redo"
                disabled={history.future.length === 0}
                onClick={() => dispatch({ type: 'redo' })}
              >
                ↷
              </button>
            </>
          )}
          <div className="segments" role="group" aria-label="Mode">
            <button aria-pressed={!editing} onClick={() => setMode(false)}>
              Read
            </button>
            <button aria-pressed={editing} onClick={() => setMode(true)}>
              Edit
            </button>
          </div>
          <button onClick={() => setExporting(true)}>Export</button>
        </header>
        {editing && (
          <>
            <Palette kind={toolKind} stamp={stamp} onKind={setToolKind} onStamp={setStamp} />
            <div className="selection" role="group" aria-label="Selection">
              <span className="muted">
                {chosen.length ? `${chosen.length} selected` : 'Tick phrases to copy or group'}
              </span>
              <button
                disabled={!chosen.length}
                onClick={() => onCopy({ time, items: chosen.map((c) => c.item) })}
              >
                Copy
              </button>
              <button disabled={!canPaste} onClick={paste}>
                Paste
              </button>
              <button disabled={!R.canGroup(rhythm, selected)} onClick={group}>
                Group
              </button>
              <button
                disabled={!onlyGroup}
                onClick={() => {
                  edit((r) => R.ungroup(r, onlyGroup!.id));
                  setSelected(NONE);
                }}
              >
                Ungroup
              </button>
              <button className="danger" disabled={!chosen.length} onClick={remove}>
                Delete
              </button>
              {clipboard && !canPaste && (
                <span className="muted">
                  Copied from {clipboard.time}-time, so it can’t go here.
                </span>
              )}
            </div>
          </>
        )}
        {autosave.error && (
          <p className="error" role="alert">
            Your latest changes are not saved: {autosave.error}{' '}
            <button onClick={() => void autosave.retry()}>Try again</button>
          </p>
        )}
      </div>

      <main>
        {!editing && isEmpty && <p className="empty">Nothing here yet. Tap Edit to add phrases.</p>}
        {editing && <div className="gap" data-gap="section" data-index={0} />}
        {rhythm.sections.map((section, i) => (
          <div key={section.id}>
            <SectionView section={section} actions={editing ? actions : null} selected={selected} />
            {editing && <div className="gap" data-gap="section" data-index={i + 1} />}
          </div>
        ))}
        {editing && (
          <button className="add" onClick={() => edit(R.addSection)}>
            + Section
          </button>
        )}
      </main>

      {drag && (
        <>
          {drag.line && <div className="drop-line" style={drag.line} />}
          <div className="drag-label" style={{ left: drag.x, top: drag.y }}>
            {drag.label}
          </div>
        </>
      )}
      {exporting && <ExportDialog rhythm={rhythm} onClose={() => setExporting(false)} />}
    </div>
  );
}
