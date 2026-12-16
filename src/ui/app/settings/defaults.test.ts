import { afterEach, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }), location: { protocol: "https:" } });
});

import { resolveInitialClientOptionsFromPersisted } from "./defaults";

afterEach(() => vi.unstubAllGlobals());

it("defaults flattening off while respecting an explicit saved choice", () => {
  expect(resolveInitialClientOptionsFromPersisted(null).fpsFlattenEntityBillboards).toBe(false);
  expect(resolveInitialClientOptionsFromPersisted({fpsFlattenEntityBillboards:true}).fpsFlattenEntityBillboards).toBe(true);
});

it("switches earlier saved settings to first person once, then respects the player's choice", () => {
  expect(resolveInitialClientOptionsFromPersisted(null).fpsMode).toBe(true);
  const migrated = resolveInitialClientOptionsFromPersisted({ fpsMode: false });
  expect(migrated.fpsMode).toBe(true);
  expect(resolveInitialClientOptionsFromPersisted({ ...migrated, fpsMode: false }).fpsMode).toBe(false);
});
