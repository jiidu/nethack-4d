import { describe, expect, it } from "vitest";
import { canEquipInSlot, planEquip, planUnequip } from "./equipment-plan";
import { buildEquipmentLayout, type EquipmentSlotId, type InventoryEntry } from "./equipment-slots";

const inventory = buildEquipmentLayout([
  { isCategory: true, text: "Weapons" },
  { accelerator: "a", text: "a +0 long sword (weapon in hand)" },
  { accelerator: "b", text: "a +0 dagger (alternate weapon; not wielded)" },
  { accelerator: "c", text: "9 +0 darts" },
  { isCategory: true, text: "Armor" },
  { accelerator: "d", text: "a +0 ring mail (being worn)" },
  { accelerator: "e", text: "a +1 cloak of protection (being worn)" },
  { accelerator: "f", text: "a +0 plate mail" },
  { accelerator: "g", text: "a Hawaiian shirt" },
  { accelerator: "h", text: "a +0 helmet" },
  { accelerator: "i", text: "a +0 small shield" },
  { isCategory: true, text: "Rings" },
  { accelerator: "j", text: "a ruby ring (on left hand)" },
  { accelerator: "k", text: "a jade ring" },
  { isCategory: true, text: "Tools" },
  { accelerator: "l", text: "a blindfold" },
  { accelerator: "m", text: "a pick-axe" },
  { isCategory: true, text: "Potions" },
  { accelerator: "n", text: "a milky potion" },
]);
const { equipped } = inventory;

function carried(accelerator: string): InventoryEntry {
  const entry = [...inventory.carried, ...Object.values(equipped)].find(
    ({ item }) => item.accelerator === accelerator,
  );
  if (!entry) throw new Error(`No item ${accelerator}`);
  return entry;
}
const equip = (accelerator: string, slot: EquipmentSlotId) =>
  planEquip(equipped, carried(accelerator), slot)?.map((step) => `${step.actionId} ${step.accelerator}`) ?? null;
const unequip = (slot: EquipmentSlotId) =>
  planUnequip(equipped, slot)?.map((step) => `${step.actionId} ${step.accelerator}`) ?? null;

describe("equipment drag plans", () => {
  it("wears armor straight into a free slot", () => {
    expect(equip("h", "head")).toEqual(["wear h"]);
    expect(equip("i", "offhand")).toEqual(["wear i"]);
  });

  it("swaps armor, taking covering layers off and putting them back", () => {
    expect(equip("f", "body")).toEqual(["take-off e", "take-off d", "wear f", "wear e"]);
    expect(equip("g", "shirt")).toEqual(["take-off e", "take-off d", "wear g", "wear d", "wear e"]);
  });

  it("wields and readies items, replacing the current one", () => {
    expect(equip("b", "weapon")).toEqual(["wield b"]);
    expect(equip("m", "weapon")).toEqual(["wield m"]);
    expect(equip("c", "quiver")).toEqual(["quiver c"]);
  });

  it("names the finger for a ring and frees that finger first", () => {
    expect(planEquip(equipped, carried("k"), "leftRing")).toEqual([
      { actionId: "remove", accelerator: "j" },
      { actionId: "put-on", accelerator: "k", ringFinger: "left" },
    ]);
    expect(planEquip(equipped, carried("k"), "rightRing")).toEqual([
      { actionId: "put-on", accelerator: "k", ringFinger: "right" },
    ]);
    expect(equip("l", "eyes")).toEqual(["put-on l"]);
  });

  it("refuses items that do not belong in the slot", () => {
    expect(equip("f", "head")).toBeNull();
    expect(equip("h", "weapon")).toBeNull();
    expect(equip("n", "weapon")).not.toBeNull();
    expect(equip("n", "quiver")).toBeNull();
    expect(equip("a", "weapon")).toBeNull();
    expect(equip("j", "rightRing")).toBeNull();
    expect(canEquipInSlot(carried("b"), "alternate")).toBe(false);
  });

  it("returns equipped items to the pack", () => {
    expect(unequip("body")).toEqual(["take-off e", "take-off d", "wear e"]);
    expect(unequip("cloak")).toEqual(["take-off e"]);
    expect(unequip("weapon")).toEqual(["unwield a"]);
    expect(unequip("leftRing")).toEqual(["remove j"]);
    expect(unequip("alternate")).toBeNull();
    expect(unequip("head")).toBeNull();
  });
});
