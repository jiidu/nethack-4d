import { useMemo, useState } from "react";
import type * as React from "react";
import { createPortal } from "react-dom";
import type { InventoryItemActionStep, NethackMenuItem } from "../../../game/ui-types";
import {
  buildEquipmentLayout,
  equipmentSlotLabels,
  type EquipmentSlotId,
  type InventoryEntry,
} from "./equipment-slots";
import { planEquip, planUnequip } from "./equipment-plan";
import {
  useEquipmentDrag,
  type DropTarget,
  type EquipmentDragSource,
} from "./use-equipment-drag";
import {
  isMenuItemTileApplicable,
  resolveMenuItemFallbackGlyph,
  resolveMenuItemTileIndex,
} from "../tilesets/menu-glyphs";

export interface InventoryEquipmentViewProps {
  items: NethackMenuItem[];
  tilesUiEnabled: boolean;
  renderMenuItemTilePreview: (item: NethackMenuItem | null | undefined, tileId: number | null) => JSX.Element | null;
  inventoryContextActionsEnabled: boolean;
  activeAccelerator: string | null;
  onOpenItem: (item: NethackMenuItem, clientX: number, clientY: number, anchorRect: DOMRect, focusMenu: boolean) => void;
  onCloseItemMenu: () => void;
  onRunSteps: (steps: InventoryItemActionStep[]) => void;
}

/** Slot order around the figure: [left column, right column] per row. */
const figureRows: ReadonlyArray<readonly [EquipmentSlotId, EquipmentSlotId]> = [
  ["head", "eyes"],
  ["amulet", "cloak"],
  ["weapon", "offhand"],
  ["hands", "body"],
  ["leftRing", "rightRing"],
  ["shirt", "feet"],
];
const readySlots: readonly EquipmentSlotId[] = ["alternate", "quiver", "light"];

function itemAccelerator(item: NethackMenuItem): string {
  return typeof item.accelerator === "string" ? item.accelerator.trim() : "";
}

function CharacterFigure() {
  return (
    <svg className="nh3d-equipment-figure-art" viewBox="0 0 100 220" aria-hidden="true">
      <circle cx="50" cy="24" r="16" />
      <path d="M30 48 h40 l14 12 -6 62 -10 -2 2 -44 -2 0 0 64 -4 0 -4 68 -12 0 -2 -60 -2 60 -12 0 -4 -68 -4 0 0 -64 -2 0 2 44 -10 2 -6 -62 z" />
    </svg>
  );
}

export function InventoryEquipmentView({
  items,
  tilesUiEnabled,
  renderMenuItemTilePreview,
  inventoryContextActionsEnabled,
  activeAccelerator,
  onOpenItem,
  onCloseItemMenu,
  onRunSteps,
}: InventoryEquipmentViewProps) {
  const layout = useMemo(() => buildEquipmentLayout(items), [items]);
  const [detailText, setDetailText] = useState<string>("");

  const planDrop = ({ entry, slot }: EquipmentDragSource, target: DropTarget) => {
    if (target.kind === "slot") {
      return planEquip(layout.equipped, entry, target.slot);
    }
    return slot ? planUnequip(layout.equipped, slot) : null;
  };
  const { drag, beginPress, shouldIgnoreClick } = useEquipmentDrag((source, target) => {
    const steps = planDrop(source, target);
    if (steps) {
      onCloseItemMenu();
      onRunSteps(steps);
    }
  });

  /** Marks where the dragged item can go, and the place it is over right now. */
  const dropTargetClass = (target: DropTarget, isOver: boolean): string => {
    if (!drag || !planDrop(drag, target)) {
      return "";
    }
    return isOver ? " is-drop-target is-drop-over" : " is-drop-target";
  };
  const slotDropClass = (slot: EquipmentSlotId): string =>
    dropTargetClass(
      { kind: "slot", slot },
      drag?.target?.kind === "slot" && drag.target.slot === slot,
    );

  const renderIcon = (item: NethackMenuItem) => {
    const tileApplicable = isMenuItemTileApplicable(item);
    const tileIndex = tilesUiEnabled && tileApplicable ? resolveMenuItemTileIndex(item) : null;
    const preview = tilesUiEnabled && tileApplicable ? renderMenuItemTilePreview(item, tileIndex) : null;
    return preview ? (
      <span className="nh3d-equipment-icon-art">{preview}</span>
    ) : (
      <span className="nh3d-equipment-icon-glyph">{resolveMenuItemFallbackGlyph(item)}</span>
    );
  };

  const itemHandlers = (entry: InventoryEntry, slot: EquipmentSlotId | null) => {
    const accelerator = itemAccelerator(entry.item);
    const text = String(entry.item.text ?? "");
    return {
      title: `${accelerator ? `${accelerator}) ` : ""}${text}`,
      disabled: !inventoryContextActionsEnabled,
      onMouseEnter: () => setDetailText(text),
      onFocus: () => setDetailText(text),
      // The browser would otherwise drag the icon image itself.
      onDragStart: (event: React.DragEvent) => event.preventDefault(),
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
        if (inventoryContextActionsEnabled) {
          beginPress(event, { entry, slot });
        }
      },
      onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
        if (shouldIgnoreClick()) {
          return;
        }
        if (activeAccelerator && activeAccelerator === accelerator) {
          onCloseItemMenu();
          return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        const fromKeyboard = event.detail === 0;
        onOpenItem(
          entry.item,
          fromKeyboard ? rect.right : event.clientX,
          fromKeyboard ? rect.top + rect.height / 2 : event.clientY,
          rect,
          fromKeyboard,
        );
      },
      onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        // A long press on a touch screen drags the item instead.
        if (shouldIgnoreClick()) {
          return;
        }
        onOpenItem(entry.item, event.clientX, event.clientY, event.currentTarget.getBoundingClientRect(), false);
      },
    };
  };

  const renderSlot = (slot: EquipmentSlotId) => {
    const entry = layout.equipped[slot];
    const label = equipmentSlotLabels[slot];
    if (!entry) {
      return (
        <div
          className={`nh3d-equipment-slot nh3d-equipment-slot-empty nh3d-equipment-slot-${slot}${slotDropClass(slot)}`}
          data-nh3d-equipment-slot={slot}
          key={slot}
        >
          <span className="nh3d-equipment-slot-box" aria-hidden="true" />
          <span className="nh3d-equipment-slot-label">{label}</span>
        </div>
      );
    }
    const accelerator = itemAccelerator(entry.item);
    return (
      <button
        type="button"
        key={slot}
        className={`nh3d-equipment-slot nh3d-equipment-slot-${slot}${activeAccelerator === accelerator ? " is-selected" : ""}${slotDropClass(slot)}`}
        data-nh3d-accelerator={accelerator}
        data-nh3d-equipment-slot={slot}
        {...itemHandlers(entry, slot)}
      >
        <span className="nh3d-equipment-slot-box">
          {renderIcon(entry.item)}
          {accelerator ? <span className="nh3d-equipment-key">{accelerator}</span> : null}
        </span>
        <span className="nh3d-equipment-slot-label">{label}</span>
      </button>
    );
  };

  return (
    <div className="nh3d-equipment-view">
      <div className="nh3d-equipment-columns">
        <section className="nh3d-equipment-doll" aria-label="Equipped">
          <div className="nh3d-equipment-section-title">Equipped</div>
          <div className="nh3d-equipment-doll-grid">
            {figureRows.map(([left, right]) => (
              <div className="nh3d-equipment-doll-row" key={left}>
                {renderSlot(left)}
                <span className="nh3d-equipment-doll-spacer" aria-hidden="true" />
                {renderSlot(right)}
              </div>
            ))}
            <div className="nh3d-equipment-figure">
              <CharacterFigure />
            </div>
          </div>
          <div className="nh3d-equipment-ready-row">
            {readySlots.map((slot) => renderSlot(slot))}
          </div>
        </section>
        <section
          className={`nh3d-equipment-pack${dropTargetClass({ kind: "pack" }, drag?.target?.kind === "pack")}`}
          aria-label="Carried"
          data-nh3d-equipment-pack
        >
          <div className="nh3d-equipment-section-title">
            Carried <span className="nh3d-equipment-count">({layout.carried.length})</span>
          </div>
          {layout.carried.length === 0 ? (
            <div className="nh3d-inventory-empty">Nothing else is carried.</div>
          ) : (
            <div className="nh3d-equipment-pack-grid">
              {layout.carried.map((entry, index) => {
                const accelerator = itemAccelerator(entry.item);
                return (
                  <button
                    type="button"
                    key={`${accelerator}-${index}`}
                    className={`nh3d-equipment-pack-cell${activeAccelerator === accelerator ? " is-selected" : ""}`}
                    data-nh3d-accelerator={accelerator}
                    {...itemHandlers(entry, null)}
                  >
                    {renderIcon(entry.item)}
                    {accelerator ? <span className="nh3d-equipment-key">{accelerator}</span> : null}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <div className="nh3d-equipment-detail" aria-live="polite">
        {detailText || "Hover or focus an item to see it. Click it for actions, or drag it to a slot."}
      </div>
      {drag
        ? createPortal(
            <div className="nh3d-equipment-drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
              {renderIcon(drag.entry.item)}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
