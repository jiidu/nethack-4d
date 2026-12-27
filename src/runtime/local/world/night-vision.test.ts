import { afterEach, describe, expect, it, vi } from "vitest";
import { nightVisionRange, RuntimeNightVision } from "./night-vision";

const heroAnchorPointer = 1000;
const nightVisionPointer = heroAnchorPointer + 898;
const xrayPointer = nightVisionPointer + 4;
const globalScope = globalThis as { nethackGlobal?: unknown };

afterEach(() => {
  delete globalScope.nethackGlobal;
  vi.restoreAllMocks();
});

function fixture(nightVision: number, xray: number) {
  const memory = new Map([[nightVisionPointer, nightVision], [xrayPointer, xray]]);
  const setValue = vi.fn((pointer: number, value: number) => { memory.set(pointer, value); });
  const system = new RuntimeNightVision({
    coordinator: {
      runtimeVersion: "3.6.7",
      nethackModule: { getValue: (pointer: number) => memory.get(pointer), setValue },
    },
  });
  const helpers = { getPointerValue: (..._args: unknown[]): unknown => 0 };
  const globals = {};
  globalScope.nethackGlobal = { helpers, globals };
  system.installHeroPointerCapture();
  // NetHack replaces the helper and binds its globals to it while starting.
  helpers.getPointerValue = () => 0;
  const boundReader = helpers.getPointerValue.bind(null, "u.uz.dnum", heroAnchorPointer, "0");
  Object.assign(globals, { u: { uz: Object.defineProperty({}, "dnum", { get: boundReader }) } });
  return { system, memory, setValue };
}

describe("night vision", () => {
  it("widens the vanilla range and writes only when it differs", () => {
    const { system, memory, setValue } = fixture(1, -1);
    system.ensureRange();
    system.ensureRange();
    expect(memory.get(nightVisionPointer)).toBe(nightVisionRange);
    expect(setValue).toHaveBeenCalledOnce();
  });

  it("widens again after a restored game brings the vanilla range back", () => {
    const { system, memory } = fixture(1, -1);
    system.ensureRange();
    memory.set(nightVisionPointer, 1);
    system.ensureRange();
    expect(memory.get(nightVisionPointer)).toBe(nightVisionRange);
  });

  it.each([[7341, -1], [1, 90000]])("leaves unexpected memory (%i, %i) alone", (nightVision, xray) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { system, setValue } = fixture(nightVision, xray);
    system.ensureRange();
    system.ensureRange();
    expect(setValue).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
  });
});
