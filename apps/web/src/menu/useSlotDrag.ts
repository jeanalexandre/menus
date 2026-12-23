import { useEventListener } from '@vueuse/core';
import { computed, ref } from 'vue';
import type { Meal } from '@menus/shared';

export interface SlotRef {
  day: number;
  meal: Meal;
}

/** Pixels a pointer must travel before a press on a handle counts as a drag. */
const DRAG_THRESHOLD = 4;

const same = (a: SlotRef, b: SlotRef) => a.day === b.day && a.meal === b.meal;

/**
 * Dragging a meal by its handle, with pointer events: one code path for finger, pen and mouse.
 * The handle carries `touch-action: none`; nothing else does, so the page still scrolls.
 */
export function useSlotDrag(options: {
  canStart: () => boolean;
  /** Whether a meal can be dropped on that slot (false: disabled). */
  accepts: (slot: SlotRef) => boolean;
  onDrop: (from: SlotRef, to: SlotRef) => void;
}) {
  const from = ref<SlotRef | null>(null);
  const over = ref<SlotRef | null>(null);
  const moved = ref(false);
  let origin = { x: 0, y: 0 };

  function slotAt(x: number, y: number): SlotRef | null {
    const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-testid="slot"]');
    if (!cell) return null;
    const day = Number(cell.dataset.day);
    const meal = cell.dataset.meal as Meal | undefined;
    return meal && Number.isInteger(day) ? { day, meal } : null;
  }

  function end() {
    from.value = null;
    over.value = null;
    moved.value = false;
  }

  function grab(slot: SlotRef, event: PointerEvent) {
    if (!options.canStart()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // No text selection, no native image drag.
    event.preventDefault();
    from.value = slot;
    origin = { x: event.clientX, y: event.clientY };
  }

  useEventListener(window, 'pointermove', (event: PointerEvent) => {
    if (!from.value) return;
    if (!moved.value) {
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < DRAG_THRESHOLD) return;
      moved.value = true;
    }
    const target = slotAt(event.clientX, event.clientY);
    over.value = target && !same(target, from.value) ? target : null;
  });

  useEventListener(window, 'pointerup', (event: PointerEvent) => {
    const start = from.value;
    if (!start) return;
    const target = moved.value ? slotAt(event.clientX, event.clientY) : null;
    end();
    if (target && !same(target, start) && options.accepts(target)) options.onDrop(start, target);
  });

  useEventListener(window, 'pointercancel', end);
  useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape') end();
  });

  const overState = computed(() =>
    over.value ? { slot: over.value, ok: options.accepts(over.value) } : null,
  );
  return { from, overState, dragging: computed(() => from.value !== null && moved.value), grab };
}
