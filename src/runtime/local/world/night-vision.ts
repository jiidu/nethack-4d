import type { NethackRuntimeVersion } from "../../types";
import type { RuntimeCoordinator } from "../runtime-coordinator";

/**
 * How many squares the hero sees in the dark, such as along an unlit corridor.
 * NetHack's own value is 1, which reveals only the adjacent squares.
 */
export const nightVisionRange = 3;

const vanillaNightVisionRange = 1;
/** `u.xray_range` is -1 without x-ray vision; NetHack never sets more than this. */
const noXrayVisionRange = -1;
const maximumXrayVisionRange = 15;
const int32Bytes = 4;

/** The only member of `struct you` that every runtime exports by address. */
const heroAnchorGlobalName = "u.uz.dnum";

/**
 * Byte distance from `u.uz.dnum` to `u.nv_range`, measured from the runtime
 * builds in public/. `u.xray_range` follows directly after it.
 */
const nightVisionOffsetByRuntime: Readonly<Record<NethackRuntimeVersion, number>> = {
  "3.6.7": 898,
  "5.0": 924,
  slashem: 966,
};

interface NethackGlobal {
  readonly helpers?: { getPointerValue: PointerReader };
  readonly globals?: { readonly u?: { readonly uz?: { readonly dnum?: number } } };
}

type PointerReader = (name: string, pointer: number, type: string) => unknown;

/** The object through which the WASM module shares its state; absent before startup. */
function getNethackGlobal(): NethackGlobal | undefined {
  return (globalThis as { nethackGlobal?: NethackGlobal }).nethackGlobal;
}

export interface RuntimeNightVisionDependencies {
  readonly coordinator: Pick<RuntimeCoordinator, "nethackModule" | "runtimeVersion">;
}

/**
 * Widens the hero's night vision through NetHack's own `u.nv_range`, so line of
 * sight, monsters and remembered squares keep following the game's rules.
 */
export class RuntimeNightVision {
  private heroAnchorPointer: number | null = null;

  private isUnsupportedLayout = false;

  constructor(private readonly deps: RuntimeNightVisionDependencies) {}

  /**
   * NetHack binds its exported globals to whatever `getPointerValue` helper is
   * installed when they are created. Watching that helper is the only way to
   * learn an exported global's address; call this before `main` runs.
   */
  installHeroPointerCapture(): void {
    const helpers = getNethackGlobal()?.helpers;
    if (!helpers) {
      return;
    }
    const captureHeroPointer = (reader: PointerReader): PointerReader =>
      (name, pointer, type) => {
        if (name === heroAnchorGlobalName) {
          this.heroAnchorPointer = pointer;
        }
        return reader(name, pointer, type);
      };
    let currentReader = captureHeroPointer(helpers.getPointerValue);
    Object.defineProperty(helpers, "getPointerValue", {
      configurable: true,
      enumerable: true,
      get: () => currentReader,
      set: (reader: PointerReader) => {
        currentReader = captureHeroPointer(reader);
      },
    });
  }

  /**
   * Called at every command prompt: starting a character and restoring a save
   * both overwrite the value. The next step then recalculates what is seen.
   */
  ensureRange(): void {
    const nightVisionPointer = this.resolveNightVisionPointer();
    if (nightVisionPointer === null) {
      return;
    }
    const { nethackModule } = this.deps.coordinator;
    const currentRange = nethackModule.getValue(nightVisionPointer, "i32");
    if (currentRange === nightVisionRange) {
      return;
    }
    const xrayRange = nethackModule.getValue(nightVisionPointer + int32Bytes, "i32");
    const isExpectedLayout =
      currentRange === vanillaNightVisionRange &&
      xrayRange >= noXrayVisionRange &&
      xrayRange <= maximumXrayVisionRange;
    if (!isExpectedLayout) {
      // A rebuilt runtime may have moved the field; never write blindly.
      this.isUnsupportedLayout = true;
      console.warn("Night vision range left unchanged: unexpected runtime memory layout", {
        runtimeVersion: this.deps.coordinator.runtimeVersion,
        currentRange,
        xrayRange,
      });
      return;
    }
    nethackModule.setValue(nightVisionPointer, nightVisionRange, "i32");
  }

  private resolveNightVisionPointer(): number | null {
    if (this.isUnsupportedLayout) {
      return null;
    }
    if (this.heroAnchorPointer === null) {
      // Reading the global runs the captured helper, which records the address.
      void getNethackGlobal()?.globals?.u?.uz?.dnum;
    }
    return this.heroAnchorPointer === null
      ? null
      : this.heroAnchorPointer + nightVisionOffsetByRuntime[this.deps.coordinator.runtimeVersion];
  }
}
