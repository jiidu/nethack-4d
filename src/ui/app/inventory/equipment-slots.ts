import type { NethackMenuItem } from "../../../game/ui-types";

/**
 * Paper-doll layout for the inventory: which body slot an item occupies,
 * worked out from NetHack's own inventory text ("(being worn)",
 * "(weapon in hand)", "(on left hand)") and the item's category header.
 */
export type EquipmentSlotId =
  | "head"
  | "eyes"
  | "amulet"
  | "cloak"
  | "body"
  | "shirt"
  | "hands"
  | "leftRing"
  | "rightRing"
  | "weapon"
  | "offhand"
  | "feet"
  | "alternate"
  | "quiver"
  | "light";

export const equipmentSlotLabels: Readonly<Record<EquipmentSlotId, string>> = {
  head: "Head",
  eyes: "Eyes",
  amulet: "Amulet",
  cloak: "Cloak",
  body: "Body",
  shirt: "Shirt",
  hands: "Gloves",
  leftRing: "Left ring",
  rightRing: "Right ring",
  weapon: "Weapon",
  offhand: "Off-hand",
  feet: "Boots",
  alternate: "Alternate",
  quiver: "Quiver",
  light: "Light",
};

export interface InventoryEntry {
  item: NethackMenuItem;
  /** Category header the item was listed under, such as "Armor". */
  category: string;
}

export interface EquipmentLayout {
  equipped: Partial<Record<EquipmentSlotId, InventoryEntry>>;
  carried: InventoryEntry[];
}

const headPattern =
  /\b(helm(et)?|hat|cap|cornuthaum|fedora|hard hat|crested|plumed|etched|visored|kabuto|chapeau|dented pot)\b/;
const cloakPattern =
  /\b(cloak|cape|robe|mummy wrapping|apron|cope|piece of cloth|alchemy smock)\b/;
const handsPattern = /\b(gloves?|gauntlets|yugake)\b/;
const feetPattern = /\b(boots|shoes|sandals|walking shoes|low boots|high boots|kutsu)\b/;
const shieldPattern = /\b(shield|buckler|aegis|tate)\b/;
const shirtPattern = /\b(shirt|t-shirt)\b/;

/** Armor subtype from the item name; anything unmatched is body armor. */
export function resolveArmorSlot(name: string): EquipmentSlotId {
  const text = name.toLowerCase();
  if (shieldPattern.test(text)) return "offhand";
  if (headPattern.test(text)) return "head";
  if (handsPattern.test(text)) return "hands";
  if (feetPattern.test(text)) return "feet";
  if (shirtPattern.test(text)) return "shirt";
  if (cloakPattern.test(text)) return "cloak";
  return "body";
}

/** The slot an inventory line occupies, or null when it is only carried. */
export function resolveEquipmentSlot(text: string, category: string): EquipmentSlotId | null {
  const lower = text.toLowerCase();
  const cat = category.toLowerCase();
  if (/\(weapon in (?:hands?|right hand)\)|\(wielded\)/.test(lower)) return "weapon";
  if (/\((?:weapon in left hand|weapon in other hand|wielded in other hand|off-hand weapon)\)/.test(lower)) return "offhand";
  if (/\(alternate weapon/.test(lower)) return "alternate";
  if (/\((?:in quiver|at the ready)/.test(lower)) return "quiver";
  if (/\(on left (?:hand|claw|paw)\)/.test(lower)) return "leftRing";
  if (/\(on right (?:hand|claw|paw)\)/.test(lower)) return "rightRing";
  if (/\((?:being worn|embedded in your skin)\)/.test(lower)) {
    if (cat.startsWith("amulet")) return "amulet";
    if (cat.startsWith("armor")) return resolveArmorSlot(lower);
    // Blindfold, towel or lenses.
    return "eyes";
  }
  if (/\(lit\)/.test(lower)) return "light";
  return null;
}

/** Splits the inventory into equipped slots and carried items, in order. */
export function buildEquipmentLayout(items: readonly NethackMenuItem[]): EquipmentLayout {
  const layout: EquipmentLayout = { equipped: {}, carried: [] };
  let category = "";
  for (const item of items) {
    if (item.isCategory) {
      category = String(item.text ?? "");
      continue;
    }
    const entry = { item, category };
    const slot = resolveEquipmentSlot(String(item.text ?? ""), category);
    if (slot && !layout.equipped[slot]) {
      layout.equipped[slot] = entry;
    } else {
      layout.carried.push(entry);
    }
  }
  return layout;
}
