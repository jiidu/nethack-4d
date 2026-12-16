import { describe, expect, it } from "vitest";
import { buildEquipmentLayout, resolveArmorSlot, resolveEquipmentSlot } from "./equipment-slots";

describe("equipment slots", () => {
  it("places worn armor by its kind, including unidentified names", () => {
    expect(resolveArmorSlot("an uncursed +0 dwarvish iron helm (hard hat)")).toBe("head");
    expect(resolveArmorSlot("a visored helmet")).toBe("head");
    expect(resolveArmorSlot("a dented pot")).toBe("head");
    expect(resolveArmorSlot("an uncursed +1 robe")).toBe("cloak");
    expect(resolveArmorSlot("a tattered cape")).toBe("cloak");
    expect(resolveArmorSlot("a pair of old gloves")).toBe("hands");
    expect(resolveArmorSlot("gauntlets of power")).toBe("hands");
    expect(resolveArmorSlot("a pair of jungle boots")).toBe("feet");
    expect(resolveArmorSlot("a small shield")).toBe("offhand");
    expect(resolveArmorSlot("a shield of reflection")).toBe("offhand");
    expect(resolveArmorSlot("a Hawaiian shirt")).toBe("shirt");
    expect(resolveArmorSlot("an uncursed +1 leather armor")).toBe("body");
    expect(resolveArmorSlot("a leather jacket")).toBe("body");
  });

  it("reads wielded, quivered, ring, amulet and tool states", () => {
    expect(resolveEquipmentSlot("a +0 long sword (weapon in hand)", "Weapons")).toBe("weapon");
    expect(resolveEquipmentSlot("a +0 dagger (wielded in other hand)", "Weapons")).toBe("offhand");
    expect(resolveEquipmentSlot("a +0 bow (alternate weapon; not wielded)", "Weapons")).toBe("alternate");
    expect(resolveEquipmentSlot("25 +2 darts (at the ready)", "Weapons")).toBe("quiver");
    expect(resolveEquipmentSlot("a ruby ring (on left hand)", "Rings")).toBe("leftRing");
    expect(resolveEquipmentSlot("a jade ring (on right hand)", "Rings")).toBe("rightRing");
    expect(resolveEquipmentSlot("an oval amulet (being worn)", "Amulets")).toBe("amulet");
    expect(resolveEquipmentSlot("a blindfold (being worn)", "Tools")).toBe("eyes");
    expect(resolveEquipmentSlot("an oil lamp (lit)", "Tools")).toBe("light");
    expect(resolveEquipmentSlot("an uncursed potion of sickness", "Potions")).toBeNull();
    expect(resolveEquipmentSlot("an uncursed +1 leather armor", "Armor")).toBeNull();
  });

  it("splits the inventory into equipped slots and carried items", () => {
    const layout = buildEquipmentLayout([
      { isCategory: true, text: "Weapons" },
      { accelerator: "a", text: "a +0 short sword (weapon in hand)" },
      { accelerator: "b", text: "10 +0 daggers (alternate weapon; not wielded)" },
      { isCategory: true, text: "Armor" },
      { accelerator: "c", text: "an uncursed +1 leather armor (being worn)" },
      { accelerator: "d", text: "a pair of riding gloves" },
      { isCategory: true, text: "Tools" },
      { accelerator: "e", text: "an uncursed lock pick" },
    ]);
    expect(layout.equipped.weapon?.item.accelerator).toBe("a");
    expect(layout.equipped.alternate?.item.accelerator).toBe("b");
    expect(layout.equipped.body?.item.accelerator).toBe("c");
    expect(layout.equipped.hands).toBeUndefined();
    expect(layout.carried.map((entry) => entry.item.accelerator)).toEqual(["d", "e"]);
    expect(layout.carried[0].category).toBe("Armor");
  });
});
