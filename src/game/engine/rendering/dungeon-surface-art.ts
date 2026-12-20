import * as THREE from "three";
import type { TileMaterialKind } from "../../glyphs";
import { getTrapLookKindForCmapGlyph } from "../../glyphs/behavior";
import { drawFloorTrap } from "./floor-trap-art";
import { hashNoise, nearestTwoPoints, type Rgb } from "./pixel-noise";

/**
 * Repaints tileset floor, wall and trap tiles so the dungeon reads as old
 * stone: cobblestone floors, warm stone walls, traps built into the floor
 * and the odd patch of moss.
 *
 * The pixel functions work on raw RGBA arrays; `paintDungeonSurface` is the
 * canvas entry point used when a tile texture is created.
 */

export type DungeonSurface = "wall" | "floor";

/** Pixel-art detail is designed on this grid and scaled to the tile size. */
const ART_GRID = 32;

export function resolveDungeonSurface(materialKind: TileMaterialKind | null): DungeonSurface | null {
  switch (materialKind) {
    case "wall":
    case "dark_wall":
      return "wall";
    case "floor":
    case "dark":
      return "floor";
    default:
      return null;
  }
}

/** Moss pattern count; variant 0 means "no moss". */
const MOSS_VARIANT_COUNT = 4;

/**
 * Picks a moss pattern for a map square: about half of the walls and a
 * quarter of the floors get one of the patterns, so moss doesn't repeat on
 * every tile. Returns 0 for no moss, otherwise 1..MOSS_VARIANT_COUNT.
 */
export function resolveDungeonMossVariant(
  materialKind: TileMaterialKind | null,
  tileX: number | null,
  tileY: number | null,
): number {
  const surface = resolveDungeonSurface(materialKind);
  if (!surface || tileX === null || tileY === null) {
    return 0;
  }
  const roll = Math.floor(hashNoise(tileX, tileY, 4242) * 8);
  const mossyRolls = surface === "wall" ? MOSS_VARIANT_COUNT : MOSS_VARIANT_COUNT / 2;
  return roll < mossyRolls ? roll + 1 : 0;
}

export interface DungeonSurfaceOptions {
  materialKind: TileMaterialKind | null;
  /** NetHack glyph the tile shows; needed to pick the look of a trap. */
  sourceGlyph: number | null;
  /** 0 for none, otherwise a pattern from resolveDungeonMossVariant. */
  mossVariant: number;
}

/** Repaints a freshly drawn tile canvas as dungeon stone, if it is a floor, wall or trap. */
export function paintDungeonSurface(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  { materialKind, sourceGlyph, mossVariant }: DungeonSurfaceOptions,
): void {
  const surface = resolveDungeonSurface(materialKind);
  const trapLook =
    materialKind === "trap" && sourceGlyph !== null ? getTrapLookKindForCmapGlyph(sourceGlyph) : null;
  const paintsMoss = surface !== null && mossVariant > 0;
  if (!surface && !trapLook) {
    return;
  }

  if (surface === "floor") {
    // Replace the tileset floor (and its dot marker) with cobblestone.
    const image = context.createImageData(width, height);
    fillCobblestone(image.data, width, height, materialKind === "dark");
    context.putImageData(image, 0, 0);
  } else if (surface === "wall") {
    const image = context.getImageData(0, 0, width, height);
    recolorAsDungeonStone(image.data);
    context.putImageData(image, 0, 0);
  }

  if (trapLook) {
    // Replace the tileset's trap icon with a trap built into the floor.
    const image = context.createImageData(width, height);
    fillCobblestone(image.data, width, height, false);
    context.putImageData(image, 0, 0);
    drawFloorTrap(context, width, height, trapLook);
  }

  if (paintsMoss) {
    const image = context.getImageData(0, 0, width, height);
    paintMoss(image.data, width, height, mossVariant, surface);
    context.putImageData(image, 0, 0);
  }
}

// ---------------------------------------------------------------------------
// Walls: recolour by brightness into warm stone
// ---------------------------------------------------------------------------

/** Colour ramp from dark to light: near-black mortar, brown-grey stone, worn sandstone edges. */
const WALL_STONE_RAMP: ReadonlyArray<readonly [position: number, color: Rgb]> = [
  [0, [18, 14, 11]],
  [0.35, [62, 50, 40]],
  [0.65, [112, 95, 76]],
  [1, [168, 150, 122]],
];
/** Above 1 pushes mid-tones darker. */
const WALL_STONE_GAMMA = 1.15;

let wallStoneLookup: Uint8ClampedArray | null = null;

/** RGB for every brightness 0..255, read along WALL_STONE_RAMP. Built once. */
function getWallStoneLookup(): Uint8ClampedArray {
  if (wallStoneLookup) {
    return wallStoneLookup;
  }
  const lookup = new Uint8ClampedArray(256 * 3);
  for (let brightness = 0; brightness < 256; brightness += 1) {
    const t = Math.pow(brightness / 255, WALL_STONE_GAMMA);
    let segment = 0;
    while (segment < WALL_STONE_RAMP.length - 2 && t > WALL_STONE_RAMP[segment + 1][0]) {
      segment += 1;
    }
    const [startPosition, startColor] = WALL_STONE_RAMP[segment];
    const [endPosition, endColor] = WALL_STONE_RAMP[segment + 1];
    const blend = THREE.MathUtils.clamp((t - startPosition) / (endPosition - startPosition), 0, 1);
    for (let channel = 0; channel < 3; channel += 1) {
      lookup[brightness * 3 + channel] = Math.round(
        startColor[channel] + (endColor[channel] - startColor[channel]) * blend,
      );
    }
  }
  wallStoneLookup = lookup;
  return lookup;
}

/**
 * Recolours a wall tile into warm, dark dungeon stone by brightness, so cool
 * tileset walls (such as Nevanda's teal bricks) read as a cave, not a clinic.
 * Alpha is left untouched.
 */
export function recolorAsDungeonStone(data: Uint8ClampedArray): void {
  const lookup = getWallStoneLookup();
  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
    const lookupIndex = Math.min(255, Math.max(0, Math.round(brightness))) * 3;
    data[i] = lookup[lookupIndex];
    data[i + 1] = lookup[lookupIndex + 1];
    data[i + 2] = lookup[lookupIndex + 2];
  }
}

// ---------------------------------------------------------------------------
// Floors: seamless cobblestone
// ---------------------------------------------------------------------------

/** Cobbles per side of one floor tile. */
const COBBLES_PER_SIDE = 3;
const UNLIT_FLOOR_BRIGHTNESS = 0.6;

let cobblestoneBrightness: Float32Array | null = null;

/**
 * Brightness (0..255) of a 32x32 cobblestone tile, built once.
 *
 * Each cobble is a cell around a jittered point. Distances wrap around the
 * tile edges, so neighbouring floor squares join without a seam. Pixels on
 * a cell border become dark mortar, pixels near it a darker rim, and every
 * pixel gets a little grit.
 */
function getCobblestoneBrightness(): Float32Array {
  if (cobblestoneBrightness) {
    return cobblestoneBrightness;
  }
  const size = ART_GRID;
  const cobbles: Array<{ x: number; y: number; tone: number }> = [];
  for (let cellY = 0; cellY < COBBLES_PER_SIDE; cellY += 1) {
    for (let cellX = 0; cellX < COBBLES_PER_SIDE; cellX += 1) {
      cobbles.push({
        x: ((cellX + 0.2 + 0.6 * hashNoise(cellX, cellY, 1)) * size) / COBBLES_PER_SIDE,
        y: ((cellY + 0.2 + 0.6 * hashNoise(cellX, cellY, 6)) * size) / COBBLES_PER_SIDE,
        tone: hashNoise(cellX, cellY, 10),
      });
    }
  }

  const pattern = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const { nearest, second, tone } = nearestTwoPoints(cobbles, (cobble) => {
        const dx = Math.abs(x + 0.5 - cobble.x);
        const dy = Math.abs(y + 0.5 - cobble.y);
        // Wrap around the tile edge so the pattern tiles seamlessly.
        return Math.hypot(Math.min(dx, size - dx), Math.min(dy, size - dy));
      });
      const distanceFromBorder = second - nearest;
      const grit = (hashNoise(x, y, 7) - 0.5) * 14;
      const cobbleBrightness = 58 + tone * 22;
      let brightness: number;
      if (distanceFromBorder < 1.1) {
        brightness = 22 + grit * 0.5; // mortar
      } else if (distanceFromBorder < 2.2) {
        brightness = cobbleBrightness - 14 + grit; // worn rim
      } else {
        brightness = cobbleBrightness + grit;
      }
      pattern[y * size + x] = brightness;
    }
  }
  cobblestoneBrightness = pattern;
  return pattern;
}

/** Fills the whole tile with opaque, slightly warm cobblestone. */
export function fillCobblestone(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  unlit: boolean,
): void {
  const pattern = getCobblestoneBrightness();
  const lightLevel = unlit ? UNLIT_FLOOR_BRIGHTNESS : 1;
  for (let y = 0; y < height; y += 1) {
    const patternY = Math.min(ART_GRID - 1, Math.floor((y * ART_GRID) / height));
    for (let x = 0; x < width; x += 1) {
      const patternX = Math.min(ART_GRID - 1, Math.floor((x * ART_GRID) / width));
      const brightness = pattern[patternY * ART_GRID + patternX] * lightLevel;
      const i = (y * width + x) * 4;
      // Tint towards warm brown: more red, less blue.
      data[i] = Math.round(brightness * 1.08);
      data[i + 1] = Math.round(brightness * 0.95);
      data[i + 2] = Math.round(brightness * 0.8);
      data[i + 3] = 255;
    }
  }
}

// ---------------------------------------------------------------------------
// Moss
// ---------------------------------------------------------------------------

/** Moss shades from shadow to highlight. */
const MOSS_COLORS: readonly Rgb[] = [
  [30, 46, 22],
  [48, 72, 30],
  [72, 100, 40],
  [98, 126, 54],
];

/** Small seeded random number generator, so each moss variant always looks the same. */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/**
 * Paints one to three ragged clumps of pixel-art moss over opaque pixels.
 * The clumps depend only on the variant and surface, never on the map square.
 */
export function paintMoss(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  variant: number,
  surface: DungeonSurface,
): void {
  const random = createSeededRandom(variant * 7919 + (surface === "floor" ? 104729 : 13));
  const shortSide = Math.min(width, height);
  // Floor moss is sparser than wall moss.
  const clumpScale = surface === "floor" ? 0.7 : 1;
  const clumpCount = 1 + Math.floor(random() * 3);
  const clumps: Array<{ x: number; y: number; radius: number }> = [];
  for (let c = 0; c < clumpCount; c += 1) {
    clumps.push({
      x: random() * width,
      y: random() * height,
      radius: (0.12 + random() * 0.16) * shortSide * clumpScale,
    });
  }

  // Tile sources are pixel art: work on a coarse grid so a 32px tile and a
  // larger one get moss "pixels" of the same apparent size.
  const mossPixelSize = Math.max(1, Math.round(shortSide / ART_GRID));
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) {
        continue;
      }
      const cellX = Math.floor(x / mossPixelSize);
      const cellY = Math.floor(y / mossPixelSize);
      const cellCenterX = (cellX + 0.5) * mossPixelSize;
      const cellCenterY = (cellY + 0.5) * mossPixelSize;

      // 1 at a clump centre, falling to 0 at its edge, with a ragged border.
      let coverage = 0;
      for (const clump of clumps) {
        const distance = Math.hypot(cellCenterX - clump.x, cellCenterY - clump.y) / clump.radius;
        coverage = Math.max(coverage, 1 - distance);
      }
      coverage += (hashNoise(cellX, cellY, variant) - 0.5) * 0.45;
      if (coverage <= 0) {
        continue;
      }

      // Brighter stone under the moss gets a lighter shade of green.
      const brightness = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
      const shadeIndex = Math.min(
        MOSS_COLORS.length - 1,
        Math.floor(brightness * 3.2 + hashNoise(cellX, cellY, variant + 99) * 1.2),
      );
      const [mossR, mossG, mossB] = MOSS_COLORS[shadeIndex];
      const mix = Math.min(1, coverage * 2.2);
      data[i] = Math.round(data[i] + (mossR - data[i]) * mix);
      data[i + 1] = Math.round(data[i + 1] + (mossG - data[i + 1]) * mix);
      data[i + 2] = Math.round(data[i + 2] + (mossB - data[i + 2]) * mix);
    }
  }
}
