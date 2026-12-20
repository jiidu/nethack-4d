import { describe, expect, it } from "vitest";
import { resolveCorridorWallVariant } from "./corridor-wall-texture";
import {
  fillCobblestone,
  paintMoss,
  recolorAsDungeonStone,
  resolveDungeonMossVariant,
  resolveDungeonSurface,
} from "./dungeon-surface-art";
import { hashNoise } from "./pixel-noise";

describe("pixel noise", () => {
  it("is repeatable and stays in 0..1", () => {
    for (let x = -5; x < 40; x += 1) {
      const value = hashNoise(x, x * 3, 7);
      expect(value).toBe(hashNoise(x, x * 3, 7));
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});

describe("dungeon surface art", () => {
  it("maps material kinds to surfaces", () => {
    expect(resolveDungeonSurface("wall")).toBe("wall");
    expect(resolveDungeonSurface("dark_wall")).toBe("wall");
    expect(resolveDungeonSurface("floor")).toBe("floor");
    expect(resolveDungeonSurface("dark")).toBe("floor");
    expect(resolveDungeonSurface("trap")).toBeNull();
  });

  it("gives moss to some walls and floors, never to other tiles", () => {
    const wallVariants = new Set<number>();
    const floorVariants = new Set<number>();
    for (let x = 0; x < 80; x += 1) {
      for (let y = 0; y < 21; y += 1) {
        wallVariants.add(resolveDungeonMossVariant("wall", x, y));
        floorVariants.add(resolveDungeonMossVariant("floor", x, y));
        expect(resolveDungeonMossVariant("trap", x, y)).toBe(0);
      }
    }
    expect([...wallVariants].sort()).toEqual([0, 1, 2, 3, 4]);
    expect([...floorVariants].sort()).toEqual([0, 1, 2]);
  });

  it("fills an opaque floor that is darker when unlit", () => {
    const size = 32;
    const data = new Uint8ClampedArray(size * size * 4);
    fillCobblestone(data, size, size, false);
    for (let i = 3; i < data.length; i += 4) {
      expect(data[i]).toBe(255);
    }
    const unlit = new Uint8ClampedArray(data.length);
    fillCobblestone(unlit, size, size, true);
    const sum = (pixels: Uint8ClampedArray) => pixels.reduce((total, value) => total + value, 0);
    expect(sum(unlit)).toBeLessThan(sum(data));
  });

  it("recolours walls without touching transparency", () => {
    const data = new Uint8ClampedArray([0, 128, 128, 255, 255, 255, 255, 0]);
    recolorAsDungeonStone(data);
    expect(data[3]).toBe(255);
    expect(data[7]).toBe(0);
    // Warm stone: red at least as strong as blue.
    expect(data[0]).toBeGreaterThanOrEqual(data[2]);
  });

  it("paints moss only on opaque pixels, the same way every time", () => {
    const size = 32;
    const make = () => {
      const data = new Uint8ClampedArray(size * size * 4).fill(120);
      for (let i = 3; i < data.length; i += 8) data[i] = 0;
      return data;
    };
    const first = make();
    const second = make();
    paintMoss(first, size, size, 2, "wall");
    paintMoss(second, size, size, 2, "wall");
    expect(first).toEqual(second);
    for (let i = 3; i < first.length; i += 8) {
      expect(first.slice(i - 3, i)).toEqual(new Uint8ClampedArray([120, 120, 120]));
    }
    expect(first).not.toEqual(make());
  });
});

describe("corridor walls", () => {
  it("uses every variant and needs a map position", () => {
    const variants = new Set<string | null>();
    for (let x = 0; x < 80; x += 1) {
      for (let y = 0; y < 21; y += 1) variants.add(resolveCorridorWallVariant(x, y));
    }
    expect([...variants].sort()).toEqual(["mossy_rock", "planks", "post", "rock"]);
    expect(resolveCorridorWallVariant(null, 3)).toBeNull();
  });
});
