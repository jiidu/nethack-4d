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
