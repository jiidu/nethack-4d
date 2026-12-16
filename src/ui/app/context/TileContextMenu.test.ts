import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }), location: { protocol: "https:" } });
});

import { listAllActions } from "./TileContextMenu";

it("lists every command once, everyday ones first, without repeating the target's own actions", () => {
  const actions = listAllActions(
    ["adjust", "kick", "wield"],
    [{ id: "kick", label: "Kick", kind: "extended", value: "kick" }],
  );
  const values = actions.map((action) => action.value);
  expect(new Set(values).size).toBe(values.length);
  expect(values).not.toContain("kick");
  expect(values).not.toContain("menu");
  expect(values.slice(0, 2)).toEqual(["character", "inventory"]);
  expect(values.indexOf("wield")).toBeLessThan(values.indexOf("adjust"));
});
