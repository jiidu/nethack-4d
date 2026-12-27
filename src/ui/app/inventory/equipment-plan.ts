import type { InventoryItemActionStep } from "../../../game/ui-types";
import { classifyInventoryCategory, getBlockedInventoryActionIdsForCategory } from "./actions";
import {
  resolveArmorSlot,
  resolveEquipmentSlot,
  type EquipmentLayout,
  type EquipmentSlotId,
  type InventoryEntry,
} from "./equipment-slots";

/**
 * Turns a drag between the pack and the character's slots into the NetHack
 * commands it takes, including taking off what is in the way.
 */

type EquipmentSlots = EquipmentLayout["equipped"];

/** Armor that has to come off, outermost first, before a slot can be reached. */
const coveringSlots: Partial<Record<EquipmentSlotId, readonly EquipmentSlotId[]>> = {
  body: ["cloak"],
  shirt: ["cloak", "body"],
};

const armorSlots: ReadonlySet<EquipmentSlotId> = new Set<EquipmentSlotId>([
  "head",
  "cloak",
  "body",
  "shirt",
  "hands",
  "offhand",
  "feet",
]);

const eyewearPattern = /\b(blindfold|towel|lenses)\b/i;

function step(actionId: string, entry: InventoryEntry): InventoryItemActionStep {
  return { actionId, accelerator: String(entry.item.accelerator ?? "").trim() };
}

function isArmor(entry: InventoryEntry): boolean {
  return classifyInventoryCategory(entry.category) === "armor";
}

/** Whether the item is of a kind that belongs in the slot. */
export function canEquipInSlot(entry: InventoryEntry, slot: EquipmentSlotId): boolean {
  const text = String(entry.item.text ?? "");
  const category = classifyInventoryCategory(entry.category);
  switch (slot) {
    case "weapon":
      return !getBlockedInventoryActionIdsForCategory(entry.category).has("wield");
    case "quiver":
      return category === "weapons" || category === "gems_stones";
    case "amulet":
      return category === "amulets";
    case "leftRing":
    case "rightRing":
      return category === "rings";
    case "eyes":
      return category === "tools" && eyewearPattern.test(text);
    case "alternate":
    case "light":
      // NetHack has no single command that puts a given item here.
      return false;
    default:
      return category === "armor" && resolveArmorSlot(text) === slot;
  }
}

function planArmorChange(
  equipped: EquipmentSlots,
  slot: EquipmentSlotId,
  replacement: InventoryEntry | null,
): InventoryItemActionStep[] {
  const covering = (coveringSlots[slot] ?? []).flatMap((coveringSlot) => equipped[coveringSlot] ?? []);
  const current = equipped[slot];
  return [
    ...covering.map((entry) => step("take-off", entry)),
    ...(current ? [step("take-off", current)] : []),
    ...(replacement ? [step("wear", replacement)] : []),
    ...[...covering].reverse().map((entry) => step("wear", entry)),
  ];
}

function planAccessoryChange(
  equipped: EquipmentSlots,
  slot: EquipmentSlotId,
  replacement: InventoryEntry,
): InventoryItemActionStep[] {
  const current = equipped[slot];
  const putOn = step("put-on", replacement);
  const isRingSlot = slot === "leftRing" || slot === "rightRing";
  return [
    ...(current ? [step("remove", current)] : []),
    isRingSlot ? { ...putOn, ringFinger: slot === "leftRing" ? "left" : "right" } : putOn,
  ];
}

/** Steps that put an item into a slot, or null when it does not belong there. */
export function planEquip(
  equipped: EquipmentSlots,
  entry: InventoryEntry,
  slot: EquipmentSlotId,
): InventoryItemActionStep[] | null {
  if (!canEquipInSlot(entry, slot)) {
    return null;
  }
  const currentSlot = resolveEquipmentSlot(String(entry.item.text ?? ""), entry.category);
  const isReadied = currentSlot === "alternate" || currentSlot === "quiver";
  if (currentSlot === slot || (currentSlot && !isReadied)) {
    return null;
  }
  if (slot === "weapon") {
    return [step("wield", entry)];
  }
  if (slot === "quiver") {
    return [step("quiver", entry)];
  }
  return armorSlots.has(slot)
    ? planArmorChange(equipped, slot, entry)
    : planAccessoryChange(equipped, slot, entry);
}

/** Steps that return a slot's item to the pack, or null when that is not possible. */
export function planUnequip(
  equipped: EquipmentSlots,
  slot: EquipmentSlotId,
): InventoryItemActionStep[] | null {
  const entry = equipped[slot];
  if (!entry) {
    return null;
  }
  switch (slot) {
    case "weapon":
      return [step("unwield", entry)];
    case "amulet":
    case "leftRing":
    case "rightRing":
    case "eyes":
      return [step("remove", entry)];
    case "alternate":
    case "quiver":
    case "light":
      return null;
    default:
      // The off-hand slot also shows the second weapon of a two-weapon pair.
      return isArmor(entry) ? planArmorChange(equipped, slot, null) : null;
  }
}
