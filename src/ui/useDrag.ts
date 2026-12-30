import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

export type DragKind = 'item' | 'section';

export interface DragState {
  label: string;
  x: number;
  y: number;
  /** Where the item would land, in window coordinates. */
  line: { left: number; top: number; width: number } | null;
}

export interface Drop {
  id: string;
  kind: DragKind;
  /** Empty for sections. */
  containerId: string;
  index: number;
}

const START_DISTANCE = 4;
const SCROLL_EDGE = 90;
const SCROLL_SPEED = 14;

/**
 * Dragging for finger, Pencil and mouse. (HTML drag and drop needs a long press on iPad.)
 * Items can land on any [data-gap] element of their kind that is outside the dragged item.
 */
export function useDrag(onDrop: (drop: Drop) => void) {
  const [state, setState] = useState<DragState | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = useCallback(
    (event: PointerEvent<HTMLElement>, id: string, kind: DragKind, label: string) => {
      if (event.button !== 0 || stop.current) return;
      event.preventDefault();
      const handle = event.currentTarget;
      const { pointerId } = event;
      const origin = { x: event.clientX, y: event.clientY };
      let { x, y } = origin;
      let active = false;
      let target: HTMLElement | null = null;
      let frame = 0;
      const dragged = handle.closest<HTMLElement>('[data-node]')!;

      const update = () => {
        let best = Infinity;
        target = null;
        for (const gap of document.querySelectorAll<HTMLElement>(`[data-gap="${kind}"]`)) {
          // The gap after an item is inside its wrapper, but is still a valid place to land.
          const owner = gap.parentElement!.closest('[data-node]');
          if (owner !== dragged && dragged.contains(gap)) continue;
          if (owner === dragged && gap.parentElement !== dragged) continue;
          const box = gap.getBoundingClientRect();
          const distance = Math.abs(box.top + box.height / 2 - y);
          if (distance < best) {
            best = distance;
            target = gap;
          }
        }
        const box = target?.getBoundingClientRect();
        setState({
          label,
          x,
          y,
          line: box ? { left: box.left, top: box.top + box.height / 2, width: box.width } : null,
        });
      };
      const tick = () => {
        const top = document.querySelector('.editor-head')?.getBoundingClientRect().bottom ?? 0;
        const speed =
          y < top + SCROLL_EDGE / 2
            ? -SCROLL_SPEED
            : y > window.innerHeight - SCROLL_EDGE
              ? SCROLL_SPEED
              : 0;
        if (speed) {
          window.scrollBy(0, speed);
          update();
        }
        frame = requestAnimationFrame(tick);
      };
      const move = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        ({ clientX: x, clientY: y } = e);
        if (!active) {
          if (Math.hypot(x - origin.x, y - origin.y) < START_DISTANCE) return;
          active = true;
          dragged.classList.add('dragging');
          frame = requestAnimationFrame(tick);
        }
        update();
      };
      const finish = () => {
        cancelAnimationFrame(frame);
        dragged.classList.remove('dragging');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        stop.current = null;
        setState(null);
      };
      const up = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        finish();
        if (active && target) {
          onDrop({
            id,
            kind,
            containerId: target.dataset.container ?? '',
            index: Number(target.dataset.index),
          });
        }
      };
      const cancel = (e: globalThis.PointerEvent) => {
        if (e.pointerId === pointerId) finish();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      stop.current = finish;
    },
    [onDrop],
  );
  return { state, start };
}
