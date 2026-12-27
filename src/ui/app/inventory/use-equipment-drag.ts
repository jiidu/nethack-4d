import { useCallback, useEffect, useRef, useState } from "react";
import type * as React from "react";
import type { EquipmentSlotId, InventoryEntry } from "./equipment-slots";

/** Pointer travel that turns a press into a drag instead of a click. */
const dragStartDistancePx = 6;
/** A finger has to rest this long first, so swiping still scrolls the pack. */
const touchHoldMs = 220;

export type DropTarget = { kind: "slot"; slot: EquipmentSlotId } | { kind: "pack" };

export interface EquipmentDragSource {
  entry: InventoryEntry;
  /** The slot the item was picked up from, or null when it was in the pack. */
  slot: EquipmentSlotId | null;
}

export interface EquipmentDragState extends EquipmentDragSource {
  x: number;
  y: number;
  target: DropTarget | null;
}

interface PressState {
  source: EquipmentDragSource;
  pointerId: number;
  startX: number;
  startY: number;
  isTouch: boolean;
  holdTimer: number | null;
}

function resolveDropTarget(x: number, y: number): DropTarget | null {
  const element = document.elementFromPoint(x, y);
  const slot = element?.closest<HTMLElement>("[data-nh3d-equipment-slot]");
  if (slot) {
    return { kind: "slot", slot: slot.dataset.nh3dEquipmentSlot as EquipmentSlotId };
  }
  return element?.closest("[data-nh3d-equipment-pack]") ? { kind: "pack" } : null;
}

/** Pointer-driven dragging, because native drag and drop ignores touch. */
export function useEquipmentDrag(
  onDrop: (source: EquipmentDragSource, target: DropTarget) => void,
) {
  const [drag, setDrag] = useState<EquipmentDragState | null>(null);
  const dragRef = useRef<EquipmentDragState | null>(null);
  const pressRef = useRef<PressState | null>(null);
  const suppressClickRef = useRef(false);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  const updateDrag = useCallback((next: EquipmentDragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  const endPress = useCallback(() => {
    const holdTimer = pressRef.current?.holdTimer;
    if (holdTimer) {
      window.clearTimeout(holdTimer);
    }
    pressRef.current = null;
    updateDrag(null);
  }, [updateDrag]);

  useEffect(() => {
    const moveDrag = (source: EquipmentDragSource, x: number, y: number) =>
      updateDrag({ ...source, x, y, target: resolveDropTarget(x, y) });

    const handleMove = (event: PointerEvent): void => {
      const press = pressRef.current;
      if (!press || press.pointerId !== event.pointerId) {
        return;
      }
      if (!dragRef.current) {
        const travel = Math.hypot(event.clientX - press.startX, event.clientY - press.startY);
        if (travel < dragStartDistancePx) {
          return;
        }
        if (press.isTouch) {
          endPress();
          return;
        }
      }
      moveDrag(press.source, event.clientX, event.clientY);
    };
    const handleUp = (event: PointerEvent): void => {
      const press = pressRef.current;
      if (!press || press.pointerId !== event.pointerId) {
        return;
      }
      const isDragging = dragRef.current !== null;
      endPress();
      if (!isDragging) {
        return;
      }
      // The browser fires a click after this release; it must not open the menu.
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
      const target = resolveDropTarget(event.clientX, event.clientY);
      if (target) {
        onDropRef.current(press.source, target);
      }
    };
    const handleCancel = (event: PointerEvent): void => {
      if (pressRef.current?.pointerId === event.pointerId) {
        endPress();
      }
    };
    const preventScrollWhileDragging = (event: TouchEvent): void => {
      if (dragRef.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
    window.addEventListener("touchmove", preventScrollWhileDragging, { passive: false });
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
      window.removeEventListener("touchmove", preventScrollWhileDragging);
      const holdTimer = pressRef.current?.holdTimer;
      if (holdTimer) {
        window.clearTimeout(holdTimer);
      }
    };
  }, [endPress, updateDrag]);

  const beginPress = useCallback(
    (event: React.PointerEvent<HTMLElement>, source: EquipmentDragSource): void => {
      if (event.button !== 0 || !event.isPrimary) {
        return;
      }
      endPress();
      const { clientX: startX, clientY: startY, pointerId } = event;
      const isTouch = event.pointerType === "touch";
      const holdTimer = isTouch
        ? window.setTimeout(
            () => updateDrag({ ...source, x: startX, y: startY, target: null }),
            touchHoldMs,
          )
        : null;
      pressRef.current = { source, pointerId, startX, startY, isTouch, holdTimer };
    },
    [endPress, updateDrag],
  );

  const shouldIgnoreClick = useCallback(
    () => dragRef.current !== null || suppressClickRef.current,
    [],
  );

  return { drag, beginPress, shouldIgnoreClick } as const;
}
