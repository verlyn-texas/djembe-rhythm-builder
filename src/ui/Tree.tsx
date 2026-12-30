import { memo, type CSSProperties, type PointerEvent } from 'react';
import { describeNote } from '../model/notes';
import { MAX_REPEAT, type Group, type Item, type Phrase, type Section } from '../model/types';
import { NoteGlyph } from './NoteGlyph';
import type { DragKind } from './useDrag';

/** What the notation can ask of the editor. Must be stable, or every phrase redraws. */
export interface EditActions {
  tap: (phraseId: string, measure: number, index: number) => void;
  renamePhrase: (id: string, name: string) => void;
  renameSection: (id: string, name: string) => void;
  setRepeat: (id: string, repeat: number) => void;
  toggle: (id: string) => void;
  addPhrase: (containerId: string, index: number) => void;
  removeSection: (id: string) => void;
  startDrag: (event: PointerEvent<HTMLElement>, id: string, kind: DragKind, label: string) => void;
}

interface Shared {
  /** Null in Read mode. */
  actions: EditActions | null;
  selected: ReadonlySet<string>;
}

export const SectionView = memo(function SectionView({
  section,
  actions,
  selected,
}: Shared & { section: Section }) {
  return (
    <section className="section" data-node={section.id} aria-label={section.name || 'Section'}>
      {actions ? (
        <div className="section-head">
          <Handle
            actions={actions}
            id={section.id}
            kind="section"
            label={section.name || 'Section'}
          />
          <input
            value={section.name}
            placeholder="Section name"
            aria-label="Section name"
            onChange={(e) => actions.renameSection(section.id, e.target.value)}
          />
          <button className="danger" onClick={() => actions.removeSection(section.id)}>
            Delete section
          </button>
        </div>
      ) : (
        section.name && <h2>{section.name}</h2>
      )}
      <Items items={section.items} containerId={section.id} depth={0} {...{ actions, selected }} />
    </section>
  );
});

interface ItemsProps extends Shared {
  items: Item[];
  containerId: string;
  depth: number;
}

function Items({ items, containerId, depth, actions, selected }: ItemsProps) {
  const gap = (index: number) =>
    actions && (
      <div className="gap" data-gap="item" data-container={containerId} data-index={index} />
    );
  return (
    <div className="items">
      {gap(0)}
      {items.map((item, i) => (
        <div key={item.id} data-node={item.id}>
          {item.kind === 'phrase' ? (
            <PhraseView
              phrase={item}
              depth={depth}
              actions={actions}
              selected={selected.has(item.id)}
            />
          ) : (
            <GroupView group={item} depth={depth} actions={actions} selected={selected} />
          )}
          {gap(i + 1)}
        </div>
      ))}
      {actions && (
        <button className="add" onClick={() => actions.addPhrase(containerId, items.length)}>
          + Phrase
        </button>
      )}
    </div>
  );
}

function GroupView({ group, depth, actions, selected }: Shared & { group: Group; depth: number }) {
  const isSelected = selected.has(group.id);
  return (
    <div className={`group${isSelected ? ' selected' : ''}`} role="group" aria-label="Group">
      <div className="bracket">
        {actions && (
          <div className="item-head">
            <Handle actions={actions} id={group.id} kind="item" label="Group" />
            <Select actions={actions} id={group.id} selected={isSelected} label="Group" />
            <span className="grow">Group</span>
            <Repeat actions={actions} id={group.id} repeat={group.repeat} />
          </div>
        )}
        <Items
          items={group.items}
          containerId={group.id}
          depth={depth + 1}
          actions={actions}
          selected={selected}
        />
      </div>
      {!actions && <span className="times">{group.repeat > 1 && `×${group.repeat}`}</span>}
    </div>
  );
}

interface PhraseProps {
  phrase: Phrase;
  depth: number;
  actions: EditActions | null;
  selected: boolean;
}

const PhraseView = memo(function PhraseView({ phrase, depth, actions, selected }: PhraseProps) {
  const label = phrase.name || 'Phrase';
  return (
    <div
      className={`phrase${selected ? ' selected' : ''}`}
      style={{ '--depth': depth } as CSSProperties}
      role="group"
      aria-label={label}
    >
      {actions ? (
        <div className="item-head">
          <Handle actions={actions} id={phrase.id} kind="item" label={label} />
          <Select actions={actions} id={phrase.id} selected={selected} label={label} />
          <input
            className="grow"
            value={phrase.name}
            placeholder="Phrase name"
            aria-label="Phrase name"
            onChange={(e) => actions.renamePhrase(phrase.id, e.target.value)}
          />
          <Repeat actions={actions} id={phrase.id} repeat={phrase.repeat} />
        </div>
      ) : (
        <span className="name">{phrase.name}</span>
      )}
      <div className="notes">
        {phrase.measures.map((measure, m) => (
          <div className="measure" key={m}>
            {measure.map((note, n) => {
              const where = `Measure ${m + 1} note ${n + 1}: ${describeNote(note)}`;
              return actions ? (
                <button
                  key={n}
                  className="cell"
                  aria-label={where}
                  onClick={() => actions.tap(phrase.id, m, n)}
                >
                  <NoteGlyph note={note} />
                </button>
              ) : (
                <span key={n} className="cell" role="img" aria-label={where}>
                  <NoteGlyph note={note} />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {!actions && <span className="times">{phrase.repeat > 1 && `×${phrase.repeat}`}</span>}
    </div>
  );
});

interface ControlProps {
  actions: EditActions;
  id: string;
}

function Handle({ actions, id, kind, label }: ControlProps & { kind: DragKind; label: string }) {
  return (
    <span
      className="handle"
      role="img"
      aria-label={`Drag to move ${label}`}
      onPointerDown={(e) => actions.startDrag(e, id, kind, label)}
    >
      ⠿
    </span>
  );
}

function Select({
  actions,
  id,
  selected,
  label,
}: ControlProps & { selected: boolean; label: string }) {
  return (
    <label className="select">
      <input
        type="checkbox"
        checked={selected}
        aria-label={`Select ${label}`}
        onChange={() => actions.toggle(id)}
      />
    </label>
  );
}

function Repeat({ actions, id, repeat }: ControlProps & { repeat: number }) {
  return (
    <span className="repeat" role="group" aria-label="Times played">
      <button
        aria-label="Fewer"
        disabled={repeat <= 1}
        onClick={() => actions.setRepeat(id, repeat - 1)}
      >
        −
      </button>
      <output>×{repeat}</output>
      <button
        aria-label="More"
        disabled={repeat >= MAX_REPEAT}
        onClick={() => actions.setRepeat(id, repeat + 1)}
      >
        +
      </button>
    </span>
  );
}
