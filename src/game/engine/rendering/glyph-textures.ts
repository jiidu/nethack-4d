import * as THREE from "three";
import {
  getTerminalBoxDrawingConnections,
  resolveTerminalWallStrokeWidth
} from "../../terminal/terminal-display";
import type { TileMaterialKind } from "../../glyphs";
import { getTrapLookKindForCmapGlyph, type TrapLookKind } from "../../glyphs/behavior";
import type { GlyphOverlay, GlyphOverlayMap } from "../../types";
import {
  isNh3dTilesetCombinedBackgroundRemovalForced,
  isNh3dTilesetExactBackgroundRemovalForced
} from "../../tilesets";
import { type VultureTileLookup } from "../../vulture/translation";
import type {
  VultureWallProjectionFamily,
  VultureProjectionDebugFamily,
  VultureWallProjectionLookup,
  VultureDoorProjectionContext
} from "../shared/types";
import type { EngineState } from "../runtime/engine-state";
import type { Lighting } from "./lighting";
import type { TilesetAssets } from "./tileset-assets";
import type { VultureProjection } from "./vulture-projection";
import type { VultureProjectionDebug } from "../diagnostics/vulture-projection-debug";

/** Per-channel distance from the solid chroma key still treated as background. */
export const TILESET_SOLID_CHROMA_KEY_TOLERANCE = 3;

/**
 * Sprite edges in some atlases (Nevanda) carry resampling noise: pixels a few
 * to a few dozen steps from the key colour. They are invisible against the
 * teal floor but show as specks against dark scenes. After the key pass,
 * pixels near the key that touch removed background are cleared too, as are
 * near-key specks with at most one opaque neighbour. Sprite interiors, which
 * do not touch the background, keep their colours.
 */
export const TILESET_CHROMA_FRINGE_TOLERANCE = 24;
export const TILESET_CHROMA_SPECK_TOLERANCE = 48;
const TILESET_CHROMA_FRINGE_PASSES = 2;

export function cleanChromaKeyFringe(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  key: { r: number; g: number; b: number },
): void {
  const distance = (i: number) =>
    Math.max(Math.abs(data[i] - key.r), Math.abs(data[i + 1] - key.g), Math.abs(data[i + 2] - key.b));
  for (let pass = 0; pass < TILESET_CHROMA_FRINGE_PASSES; pass += 1) {
    const clear: number[] = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        if (data[i + 3] === 0) continue;
        const d = distance(i);
        if (d > TILESET_CHROMA_SPECK_TOLERANCE) continue;
        let touchesBackground = false;
        let opaqueNeighbours = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            // Outside the tile counts as neither background nor sprite.
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            if (data[(ny * width + nx) * 4 + 3] === 0) touchesBackground = true;
            else opaqueNeighbours += 1;
          }
        }
        if ((touchesBackground && d <= TILESET_CHROMA_FRINGE_TOLERANCE) || opaqueNeighbours <= 1) {
          clear.push(i);
        }
      }
    }
    if (clear.length === 0) return;
    for (const i of clear) data[i + 3] = 0;
  }
}

export interface GlyphTexturesDependencies {
  readonly engineState: Pick<
    EngineState,
    "clientOptions"
  >;
  readonly lighting: Pick<
    Lighting,
    "patchMaterialForVignette"
  >;
  readonly tilesetAssets: Pick<
    TilesetAssets,
    "drawTilesetBackgroundReferenceTile"
    | "resolveAtlasTileIndexForRuntime"
    | "resolveTextureAnisotropyLevel"
    | "resolveTilesetAtlasImageSource"
    | "resolveTilesetBackgroundReferenceTileIndex"
    | "tileSourceSize"
    | "tileSourceHeight"
    | "tilesetBackgroundReferenceTilePixels"
    | "tilesetTexture"
    | "vultureTilesetTranslator"
  >;
  readonly vultureProjection: Pick<
    VultureProjection,
    "reprojectVultureWallTexture"
    | "resolveVultureDoorProjectionDebugFamily"
    | "resolveVultureDoorProjectionOrientation"
    | "resolveVultureWallProjectionFamily"
    | "tryDrawVulturePrebakedProjectionTexture"
  >;
  readonly vultureProjectionDebug: Pick<
    VultureProjectionDebug,
    "captureVultureWallProjectionSourcePreview"
  >;
}

/** Glyph and tile texture creation, background removal and glyph overlay resources */
type DungeonSurface = "wall" | "floor";

const DUNGEON_MOSS_COLORS: ReadonlyArray<readonly [number, number, number]> = [
  [30, 46, 22],
  [48, 72, 30],
  [72, 100, 40],
  [98, 126, 54],
];

const DUNGEON_STONE_STOPS: Record<
  "wall",
  { gamma: number; stops: Array<[number, [number, number, number]]> }
> = {
  // Near-black mortar, brown-grey stone, worn sandstone edges.
  wall: {
    gamma: 1.15,
    stops: [
      [0, [18, 14, 11]],
      [0.35, [62, 50, 40]],
      [0.65, [112, 95, 76]],
      [1, [168, 150, 122]],
    ],
  },
};

const dungeonStoneLutCache = new Map<"wall", Uint8ClampedArray>();

function getDungeonStoneLut(surface: "wall"): Uint8ClampedArray {
  const cached = dungeonStoneLutCache.get(surface);
  if (cached) {
    return cached;
  }
  const { gamma, stops } = DUNGEON_STONE_STOPS[surface];
  const lut = new Uint8ClampedArray(256 * 3);
  for (let value = 0; value < 256; value += 1) {
    const t = Math.pow(value / 255, gamma);
    let stop = 0;
    while (stop < stops.length - 2 && t > stops[stop + 1][0]) {
      stop += 1;
    }
    const [t0, c0] = stops[stop];
    const [t1, c1] = stops[stop + 1];
    const f = THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1);
    for (let channel = 0; channel < 3; channel += 1) {
      lut[value * 3 + channel] = Math.round(c0[channel] + (c1[channel] - c0[channel]) * f);
    }
  }
  dungeonStoneLutCache.set(surface, lut);
  return lut;
}

function dungeonPixelHash(x: number, y: number, seed: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) & 0xffff) / 0xffff;
}

const COBBLE_GRID = 32;
let dungeonCobblestonePattern: Float32Array | null = null;

/**
 * Luminance of a 32x32 cobblestone tile: a 3x3 jittered Voronoi on a torus so
 * neighbouring floor squares join seamlessly, with dark mortar and grit.
 */
function getDungeonCobblestonePattern(): Float32Array {
  if (dungeonCobblestonePattern) {
    return dungeonCobblestonePattern;
  }
  const n = COBBLE_GRID;
  const cells = 3;
  const points: Array<{ x: number; y: number; tone: number }> = [];
  for (let cy = 0; cy < cells; cy += 1) {
    for (let cx = 0; cx < cells; cx += 1) {
      points.push({
        x: ((cx + 0.2 + 0.6 * dungeonPixelHash(cx, cy, 1)) * n) / cells,
        y: ((cy + 0.2 + 0.6 * dungeonPixelHash(cx, cy, 6)) * n) / cells,
        tone: dungeonPixelHash(cx, cy, 10),
      });
    }
  }
  const pattern = new Float32Array(n * n);
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      let nearest = Infinity;
      let second = Infinity;
      let tone = 0;
      for (const point of points) {
        let dx = Math.abs(x + 0.5 - point.x);
        let dy = Math.abs(y + 0.5 - point.y);
        dx = Math.min(dx, n - dx);
        dy = Math.min(dy, n - dy);
        const distance = Math.hypot(dx, dy);
        if (distance < nearest) {
          second = nearest;
          nearest = distance;
          tone = point.tone;
        } else if (distance < second) {
          second = distance;
        }
      }
      const edge = second - nearest;
      const grit = (dungeonPixelHash(x, y, 7) - 0.5) * 14;
      const base = 58 + tone * 22;
      pattern[y * n + x] =
        edge < 1.1 ? 22 + grit * 0.5 : edge < 2.2 ? base - 14 + grit : base + grit;
    }
  }
  dungeonCobblestonePattern = pattern;
  return pattern;
}

function resolveDungeonSurface(materialKind: TileMaterialKind | null): DungeonSurface | null {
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

/**
 * Pick a moss pattern for a map square: about half of the walls and a quarter
 * of the floors get one of four patterns, so moss doesn't repeat on every tile.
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
  const roll = Math.floor(dungeonPixelHash(tileX, tileY, 4242) * 8);
  const mossyRolls = surface === "wall" ? 4 : 2;
  return roll < mossyRolls ? roll + 1 : 0;
}

export class GlyphTextures {
  constructor(private readonly dependencies: GlyphTexturesDependencies) {}

  glyphOverlayMap: GlyphOverlayMap = new Map();

  glyphTextureCache: Map<
    string,
    { texture: THREE.CanvasTexture; refCount: number }
  > = new Map();

  tilesetBackgroundTilePixelsCache: Map<number, Uint8ClampedArray> =
    new Map();

  readonly asciiFriendlyGlyphTextColor: string = "#F7FFF9";

  acquireGlyphTexture(
    textureKey: string,
    factory: () => THREE.CanvasTexture,
  ): THREE.CanvasTexture {
    const cached = this.glyphTextureCache.get(textureKey);
    if (cached) {
      cached.refCount += 1;
      return cached.texture;
    }

    const texture = factory();
    this.glyphTextureCache.set(textureKey, { texture, refCount: 1 });
    return texture;
  }

  releaseGlyphTexture(textureKey: string): void {
    if (!textureKey) {
      return;
    }
    const cached = this.glyphTextureCache.get(textureKey);
    if (!cached) {
      return;
    }

    cached.refCount -= 1;
    if (cached.refCount <= 0) {
      cached.texture.dispose();
      this.glyphTextureCache.delete(textureKey);
    }
  }

  disposeGlyphOverlay(overlay: GlyphOverlay): void {
    this.releaseGlyphTexture(overlay.textureKey);
    overlay.texture = null;
    overlay.textureKey = "";
    overlay.material.dispose();
  }

  toneColor(hex: string, factor: number): string {
    const color = new THREE.Color(`#${hex}`);
    color.multiplyScalar(THREE.MathUtils.clamp(factor, 0, 1));
    return color.getHexString();
  }

  relativeLuminance(color: THREE.Color): number {
    const channel = (value: number): number => {
      if (value <= 0.03928) return value / 12.92;
      return Math.pow((value + 0.055) / 1.055, 2.4);
    };
    const r = channel(color.r);
    const g = channel(color.g);
    const b = channel(color.b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  contrastRatio(background: THREE.Color, text: THREE.Color): number {
    const l1 = this.relativeLuminance(background);
    const l2 = this.relativeLuminance(text);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  ensureTextContrast(
    tonedBackgroundHex: string,
    textColor: string,
    minContrast: number = 4.5,
  ): string {
    const background = new THREE.Color(`#${tonedBackgroundHex}`);
    const text = new THREE.Color();
    text.set(textColor || "#ffffff");

    if (this.contrastRatio(background, text) >= minContrast) {
      return background.getHexString();
    }

    for (let i = 0; i < 6; i++) {
      background.multiplyScalar(0.85);
      if (this.contrastRatio(background, text) >= minContrast) {
        return background.getHexString();
      }
    }

    return background.getHexString();
  }

  setMaterialFaceSide(
    material: THREE.Material | null | undefined,
    side: THREE.Side,
  ): void {
    if (
      material instanceof THREE.MeshBasicMaterial ||
      material instanceof THREE.MeshLambertMaterial
    ) {
      if (material.side !== side) {
        material.side = side;
        material.needsUpdate = true;
      }
    }
  }

  setMaterialAlphaCutout(
    material: THREE.Material | null | undefined,
    enabled: boolean,
  ): void {
    if (
      material instanceof THREE.MeshBasicMaterial ||
      material instanceof THREE.MeshLambertMaterial
    ) {
      const nextAlphaTest = enabled ? 0.01 : 0;
      if (Math.abs((material.alphaTest ?? 0) - nextAlphaTest) > 0.0001) {
        material.alphaTest = nextAlphaTest;
        material.needsUpdate = true;
      }
    }
  }

  ensureGlyphOverlay(
    key: string,
    baseMaterial: THREE.MeshLambertMaterial,
  ): GlyphOverlay {
    const baseColorHex = baseMaterial.color.getHexString();
    let overlay = this.glyphOverlayMap.get(key);
    const needsNewOverlay =
      !overlay ||
      overlay.baseColorHex !== baseColorHex ||
      overlay.material instanceof THREE.MeshLambertMaterial === true;

    if (needsNewOverlay) {
      if (overlay) {
        this.disposeGlyphOverlay(overlay);
      }

      const materialClone = new THREE.MeshBasicMaterial({
        color: 0xdddddd,
        transparent: true,
        opacity: 1,
      });

      // Patch the newly created overlay material
      this.dependencies.lighting.patchMaterialForVignette(materialClone);

      overlay = {
        texture: null,
        material: materialClone,
        baseColorHex,
        textureKey: "",
      };
      this.glyphOverlayMap.set(key, overlay);
    }

    return overlay!;
  }

  createTileTexture(
    tileIndex: number,
    darkenFactor: number = 1,
    applyChromaKey: boolean = false,
    sourceContext: {
      sourceGlyph?: number | null;
      materialKind?: TileMaterialKind | null;
      tileX?: number | null;
      tileY?: number | null;
      useBackgroundReferenceTile?: boolean | null;
      forceBackgroundRemoval?: boolean | null;
      floorUnderlayGlyph?: number | null;
      floorUnderlayTileIndex?: number | null;
      floorUnderlayUseBackgroundReferenceTile?: boolean | null;
      floorUnderlayMaterialKind?: TileMaterialKind | null;
      vultureLookup?: VultureWallProjectionLookup | null;
      projectionFamilyOverride?: VultureWallProjectionFamily | null;
      doorProjection?: VultureDoorProjectionContext | null;
      /** 0 = no moss; 1..N picks one of the moss patterns (see resolveDungeonMossVariant). */
      mossVariant?: number | null;
    } = {},
  ): THREE.CanvasTexture {
    const size = this.dependencies.tilesetAssets.tileSourceSize;
    const height = this.dependencies.tilesetAssets.tileSourceHeight ?? size;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      throw new Error("Failed to create tile texture canvas context");
    }

    context.clearRect(0, 0, size, height);

    const sourceGlyph =
      typeof sourceContext.sourceGlyph === "number" &&
      Number.isFinite(sourceContext.sourceGlyph)
        ? Math.trunc(sourceContext.sourceGlyph)
        : null;
    const materialKind =
      typeof sourceContext.materialKind === "string"
        ? (sourceContext.materialKind as TileMaterialKind)
        : null;
    const tileX =
      typeof sourceContext.tileX === "number" &&
      Number.isFinite(sourceContext.tileX)
        ? Math.trunc(sourceContext.tileX)
        : null;
    const tileY =
      typeof sourceContext.tileY === "number" &&
      Number.isFinite(sourceContext.tileY)
        ? Math.trunc(sourceContext.tileY)
        : null;
    const useBackgroundReferenceTile =
      sourceContext.useBackgroundReferenceTile === true;
    const forceBackgroundRemoval =
      sourceContext.forceBackgroundRemoval === true;
    const floorUnderlayGlyph =
      typeof sourceContext.floorUnderlayGlyph === "number" &&
      Number.isFinite(sourceContext.floorUnderlayGlyph)
        ? Math.trunc(sourceContext.floorUnderlayGlyph)
        : null;
    const floorUnderlayTileIndex =
      typeof sourceContext.floorUnderlayTileIndex === "number" &&
      Number.isFinite(sourceContext.floorUnderlayTileIndex)
        ? Math.trunc(sourceContext.floorUnderlayTileIndex)
        : null;
    const floorUnderlayUseBackgroundReferenceTile =
      sourceContext.floorUnderlayUseBackgroundReferenceTile === true;
    const floorUnderlayMaterialKind =
      typeof sourceContext.floorUnderlayMaterialKind === "string"
        ? (sourceContext.floorUnderlayMaterialKind as TileMaterialKind)
        : null;
    const vultureLookup: VultureWallProjectionLookup | null =
      sourceContext.vultureLookup &&
      typeof sourceContext.vultureLookup.category === "string" &&
      typeof sourceContext.vultureLookup.name === "string" &&
      (sourceContext.vultureLookup.projection === "sprite" ||
        sourceContext.vultureLookup.projection === "iso_floor")
        ? (sourceContext.vultureLookup as VultureWallProjectionLookup)
        : null;
    const projectionFamilyOverride =
      sourceContext.projectionFamilyOverride === "ew" ||
      sourceContext.projectionFamilyOverride === "sn"
        ? sourceContext.projectionFamilyOverride
        : null;
    const doorProjection: VultureDoorProjectionContext | null =
      sourceContext.doorProjection &&
      (sourceContext.doorProjection.state === "open" ||
        sourceContext.doorProjection.state === "closed") &&
      (sourceContext.doorProjection.side === "front" ||
        sourceContext.doorProjection.side === "back") &&
      (sourceContext.doorProjection.orientation === "ew" ||
        sourceContext.doorProjection.orientation === "sn")
        ? {
            state: sourceContext.doorProjection.state,
            side: sourceContext.doorProjection.side,
            orientation: sourceContext.doorProjection.orientation,
          }
        : null;
    const normalizedTileIndex =
      Number.isFinite(tileIndex) && tileIndex >= 0 ? Math.trunc(tileIndex) : -1;
    if (
      !applyChromaKey &&
      (floorUnderlayUseBackgroundReferenceTile ||
        floorUnderlayGlyph !== null ||
        (floorUnderlayTileIndex !== null && floorUnderlayTileIndex >= 0))
    ) {
      const floorUnderlayTexture = this.createTileTexture(
        floorUnderlayTileIndex ?? -1,
        1,
        false,
        {
          sourceGlyph: floorUnderlayGlyph,
          materialKind: floorUnderlayMaterialKind,
          tileX,
          tileY,
          useBackgroundReferenceTile: floorUnderlayUseBackgroundReferenceTile,
        },
      );
      const floorUnderlayImage = floorUnderlayTexture.image;
      if (floorUnderlayImage) {
        context.drawImage(floorUnderlayImage, 0, 0, size, height);
      }
      floorUnderlayTexture.dispose();
    }
    let resolvedLookup: VultureTileLookup | null = vultureLookup;
    if (
      !applyChromaKey &&
      resolvedLookup === null &&
      this.dependencies.tilesetAssets.vultureTilesetTranslator &&
      (sourceGlyph !== null || normalizedTileIndex >= 0)
    ) {
      resolvedLookup = this.dependencies.tilesetAssets.vultureTilesetTranslator.resolveLookupForTile({
        glyph: sourceGlyph ?? -1,
        tileIndex: normalizedTileIndex >= 0 ? normalizedTileIndex : null,
        tileX,
        tileY,
        materialKind,
        forBillboard: false,
      });
    }
    let translatedDrawSucceeded = false;
    if (!applyChromaKey && useBackgroundReferenceTile) {
      translatedDrawSucceeded = this.dependencies.tilesetAssets.drawTilesetBackgroundReferenceTile(
        context,
        size,
        height,
      );
    }
    let usedPrebakedProjectionTexture = false;
    if (!applyChromaKey && resolvedLookup) {
      usedPrebakedProjectionTexture =
        this.dependencies.vultureProjection.tryDrawVulturePrebakedProjectionTexture({
          context,
          size,
          lookup: resolvedLookup,
          projectionFamilyOverride,
          doorProjection,
        });
      translatedDrawSucceeded = usedPrebakedProjectionTexture;
    }
    if (this.dependencies.tilesetAssets.vultureTilesetTranslator) {
      if (!translatedDrawSucceeded && vultureLookup) {
        translatedDrawSucceeded = this.dependencies.tilesetAssets.vultureTilesetTranslator.drawLookupTile({
          context,
          size,
          lookup: vultureLookup,
          forBillboard: applyChromaKey,
        });
      } else if (
        !translatedDrawSucceeded &&
        !applyChromaKey &&
        resolvedLookup
      ) {
        translatedDrawSucceeded = this.dependencies.tilesetAssets.vultureTilesetTranslator.drawLookupTile({
          context,
          size,
          lookup: resolvedLookup,
          forBillboard: false,
        });
      } else if (
        !translatedDrawSucceeded &&
        (sourceGlyph !== null || normalizedTileIndex >= 0)
      ) {
        translatedDrawSucceeded =
          this.dependencies.tilesetAssets.vultureTilesetTranslator.drawTranslatedTile({
            context,
            size,
            glyph: sourceGlyph ?? -1,
            tileIndex: normalizedTileIndex >= 0 ? normalizedTileIndex : null,
            tileX,
            tileY,
            materialKind,
            forBillboard: applyChromaKey,
          });
      }
      if (!translatedDrawSucceeded && !this.dependencies.tilesetAssets.tilesetTexture) {
        this.dependencies.tilesetAssets.vultureTilesetTranslator.drawFallbackTile(
          context,
          size,
          applyChromaKey,
        );
        translatedDrawSucceeded = true;
      }
    }

    if (
      translatedDrawSucceeded &&
      !applyChromaKey &&
      !usedPrebakedProjectionTexture
    ) {
      if (
        resolvedLookup === null &&
        this.dependencies.tilesetAssets.vultureTilesetTranslator &&
        (sourceGlyph !== null || normalizedTileIndex >= 0)
      ) {
        resolvedLookup = this.dependencies.tilesetAssets.vultureTilesetTranslator.resolveLookupForTile({
          glyph: sourceGlyph ?? -1,
          tileIndex: normalizedTileIndex >= 0 ? normalizedTileIndex : null,
          tileX,
          tileY,
          materialKind,
          forBillboard: false,
        });
      }
      if (resolvedLookup?.projection === "iso_floor") {
        this.dependencies.vultureProjectionDebug.captureVultureWallProjectionSourcePreview(
          context,
          size,
          "floor",
          resolvedLookup,
        );
        this.dependencies.vultureProjection.reprojectVultureWallTexture(
          context,
          size,
          "floor",
          resolvedLookup,
        );
      }

      const projectionFamily: VultureProjectionDebugFamily | null = (() => {
        if (doorProjection) {
          const orientation =
            doorProjection.orientation ??
            projectionFamilyOverride ??
            this.dependencies.vultureProjection.resolveVultureDoorProjectionOrientation(resolvedLookup);
          if (orientation === "ew" || orientation === "sn") {
            return this.dependencies.vultureProjection.resolveVultureDoorProjectionDebugFamily(
              doorProjection.state,
              orientation,
            );
          }
          return null;
        }
        return (
          projectionFamilyOverride ??
          (resolvedLookup?.category === "wall"
            ? this.dependencies.vultureProjection.resolveVultureWallProjectionFamily(
                resolvedLookup as VultureWallProjectionLookup,
              )
            : null)
        );
      })();
      if (projectionFamily) {
        if (resolvedLookup) {
          this.dependencies.vultureProjectionDebug.captureVultureWallProjectionSourcePreview(
            context,
            size,
            projectionFamily,
            resolvedLookup,
          );
        }
        this.dependencies.vultureProjection.reprojectVultureWallTexture(
          context,
          size,
          projectionFamily,
          resolvedLookup,
          doorProjection?.side ?? null,
        );
      }
    }

    const shouldApplyBackgroundRemoval =
      (applyChromaKey || forceBackgroundRemoval) &&
      this.dependencies.engineState.clientOptions.tilesetBackgroundRemovalMode !== "none";

    const atlasImage = !translatedDrawSucceeded
      ? this.dependencies.tilesetAssets.resolveTilesetAtlasImageSource()
      : null;
    if (!translatedDrawSucceeded && !vultureLookup && atlasImage) {
      const img = atlasImage;
      const width = Math.trunc(img.width);
      const tilesPerRow = Math.floor(width / size);
      const tileRows = Math.floor(img.height / height);
      const tileCount =
        tilesPerRow > 0 && tileRows > 0 ? tilesPerRow * tileRows : 0;
      if (tilesPerRow > 0 && tileCount > 0) {
        const atlasTileIndex = Math.max(
          0,
          this.dependencies.tilesetAssets.resolveAtlasTileIndexForRuntime(tileIndex, tileCount),
        );
        const sx = (atlasTileIndex % tilesPerRow) * size;
        const sy = Math.floor(atlasTileIndex / tilesPerRow) * height;

        // Draw the specific tile from the atlas
        context.drawImage(img, sx, sy, size, height, 0, 0, size, height);

        if (shouldApplyBackgroundRemoval) {
          this.applyTilesetBillboardBackgroundRemoval(
            context,
            img,
            size,
            tileCount,
            tilesPerRow,
            height,
          );
        }
      }
    }

    if (!applyChromaKey && !this.dependencies.tilesetAssets.vultureTilesetTranslator) {
      const dungeonSurface = resolveDungeonSurface(materialKind);
      if (dungeonSurface === "floor") {
        // Replace the tileset floor (and its dot marker) with cobblestone.
        this.drawDungeonCobblestoneFloor(context, size, height, materialKind === "dark");
      } else if (dungeonSurface === "wall") {
        this.applyDungeonStoneWallGrade(context, size, height);
      }
      const trapLook =
        materialKind === "trap" && typeof sourceContext.sourceGlyph === "number"
          ? getTrapLookKindForCmapGlyph(sourceContext.sourceGlyph)
          : null;
      if (trapLook) {
        // Replace the tileset's trap icon with a trap built into the floor.
        this.drawDungeonCobblestoneFloor(context, size, height, false);
        drawDungeonTrap(context, size, height, trapLook);
      }
      if (dungeonSurface) {
        const mossVariant = Math.trunc(Number(sourceContext.mossVariant) || 0);
        if (mossVariant > 0) {
          this.applyDungeonMoss(context, size, height, mossVariant, dungeonSurface);
        }
      }
    }

    // Apply darkening if needed (for shadows/fog of war)
    if (darkenFactor < 1) {
      const alpha = THREE.MathUtils.clamp(1 - darkenFactor, 0, 1);
      // Use source-atop to preserve transparency if chroma key was applied
      context.globalCompositeOperation = shouldApplyBackgroundRemoval
        ? "source-atop"
        : "source-over";
      context.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      context.fillRect(0, 0, size, height);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    texture.magFilter = THREE.NearestFilter; // Keep pixel art sharp
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.anisotropy = this.dependencies.tilesetAssets.resolveTextureAnisotropyLevel();

    return texture;
  }

  /**
   * Recolor a wall tile into warm, dark dungeon stone by brightness, so cool
   * tileset walls (such as Nevanda's teal bricks) read as a cave, not a clinic.
   */
  applyDungeonStoneWallGrade(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
  ): void {
    const lut = getDungeonStoneLut("wall");
    const imageData = context.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const luminance =
        (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      const lutIndex = Math.min(255, Math.max(0, Math.round(luminance))) * 3;
      data[i] = lut[lutIndex];
      data[i + 1] = lut[lutIndex + 1];
      data[i + 2] = lut[lutIndex + 2];
    }
    context.putImageData(imageData, 0, 0);
  }

  /** Seamless pixel-art cobblestones on a 32px grid, scaled to the tile size. */
  drawDungeonCobblestoneFloor(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    unlit: boolean,
  ): void {
    const pattern = getDungeonCobblestonePattern();
    const imageData = context.createImageData(width, height);
    const data = imageData.data;
    const brightness = unlit ? 0.6 : 1;
    for (let y = 0; y < height; y += 1) {
      const gy = Math.min(COBBLE_GRID - 1, Math.floor((y * COBBLE_GRID) / height));
      for (let x = 0; x < width; x += 1) {
        const gx = Math.min(COBBLE_GRID - 1, Math.floor((x * COBBLE_GRID) / width));
        const luminance = pattern[gy * COBBLE_GRID + gx] * brightness;
        const i = (y * width + x) * 4;
        data[i] = Math.round(luminance * 1.08);
        data[i + 1] = Math.round(luminance * 0.95);
        data[i + 2] = Math.round(luminance * 0.8);
        data[i + 3] = 255;
      }
    }
    context.putImageData(imageData, 0, 0);
  }

  /** Paint a few ragged clumps of pixel-art moss; the pattern depends only on the variant. */
  applyDungeonMoss(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    variant: number,
    surface: DungeonSurface,
  ): void {
    let seed = (variant * 7919 + (surface === "floor" ? 104729 : 13)) >>> 0;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const minAxis = Math.min(width, height);
    const strength = surface === "floor" ? 0.7 : 1;
    const blobCount = 1 + Math.floor(random() * 3);
    const blobs: Array<{ x: number; y: number; radius: number }> = [];
    for (let b = 0; b < blobCount; b += 1) {
      blobs.push({
        x: random() * width,
        y: random() * height,
        radius: (0.12 + random() * 0.16) * minAxis * strength,
      });
    }
    // Tile sources are pixel art; scale the noise grid so a 32px tile and a
    // larger one get moss "pixels" of the same apparent size.
    const pixelScale = Math.max(1, Math.round(minAxis / 32));
    const imageData = context.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        if (data[i + 3] === 0) {
          continue;
        }
        const gx = Math.floor(x / pixelScale);
        const gy = Math.floor(y / pixelScale);
        const cx = (gx + 0.5) * pixelScale;
        const cy = (gy + 0.5) * pixelScale;
        let coverage = 0;
        for (const blob of blobs) {
          const distance = Math.hypot(cx - blob.x, cy - blob.y) / blob.radius;
          coverage = Math.max(coverage, 1 - distance);
        }
        coverage += (dungeonPixelHash(gx, gy, variant) - 0.5) * 0.45;
        if (coverage <= 0) {
          continue;
        }
        const luminance =
          (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
        const shade = Math.min(
          DUNGEON_MOSS_COLORS.length - 1,
          Math.floor(luminance * 3.2 + dungeonPixelHash(gx, gy, variant + 99) * 1.2),
        );
        const [mr, mg, mb] = DUNGEON_MOSS_COLORS[shade];
        const k = Math.min(1, coverage * 2.2);
        data[i] = Math.round(data[i] + (mr - data[i]) * k);
        data[i + 1] = Math.round(data[i + 1] + (mg - data[i + 1]) * k);
        data[i + 2] = Math.round(data[i + 2] + (mb - data[i + 2]) * k);
      }
    }
    context.putImageData(imageData, 0, 0);
  }

  parseSolidChromaKeyColorHex(
    rawHex: string,
  ): { r: number; g: number; b: number } | null {
    const match = String(rawHex || "")
      .trim()
      .match(/^#?([0-9a-fA-F]{6})$/);
    if (!match) {
      return null;
    }
    const hex = match[1];
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
    };
  }

  applySolidColorChromaKey(
    context: CanvasRenderingContext2D,
    tileSize: number,
    tileHeight: number = tileSize,
  ): void {
    const solidColor = this.parseSolidChromaKeyColorHex(
      this.dependencies.engineState.clientOptions.tilesetSolidChromaKeyColorHex,
    );
    if (!solidColor) {
      return;
    }
    const imageData = context.getImageData(0, 0, tileSize, tileHeight);
    const data = imageData.data;
    // Browsers colour-manage atlases that carry cHRM/iCCP colour metadata (the
    // built-in 3.6 Nevanda and Absurdly Evil do), which shifts scattered
    // background pixels by a step or two. An exact match left those visible as
    // an opaque speckled "net" around sprites and in their death shards.
    const tolerance = TILESET_SOLID_CHROMA_KEY_TOLERANCE;
    for (let i = 0; i < data.length; i += 4) {
      if (
        Math.abs(data[i] - solidColor.r) <= tolerance &&
        Math.abs(data[i + 1] - solidColor.g) <= tolerance &&
        Math.abs(data[i + 2] - solidColor.b) <= tolerance
      ) {
        data[i + 3] = 0;
      }
    }
    cleanChromaKeyFringe(data, tileSize, tileHeight, solidColor);
    context.putImageData(imageData, 0, 0);
  }

  applyTilesetBillboardBackgroundRemoval(
    context: CanvasRenderingContext2D,
    atlasImage: HTMLImageElement | HTMLCanvasElement,
    tileSize: number,
    tileCount: number,
    tilesPerRow: number,
    tileHeight: number = tileSize,
  ): void {
    if (this.dependencies.engineState.clientOptions.tilesetBackgroundRemovalMode === "none") {
      return;
    }
    if (this.dependencies.engineState.clientOptions.tilesetBackgroundRemovalMode === "solid") {
      this.applySolidColorChromaKey(context, tileSize, tileHeight);
      return;
    }
    this.applyTilesetBackgroundRemoval(
      context,
      atlasImage,
      tileSize,
      tileCount,
      tilesPerRow,
      tileHeight,
    );
    if (
      isNh3dTilesetCombinedBackgroundRemovalForced(
        this.dependencies.engineState.clientOptions.tilesetPath,
      )
    ) {
      this.applySolidColorChromaKey(context, tileSize, tileHeight);
    }
  }

  getTilesetBackgroundTilePixels(
    atlasImage: HTMLImageElement | HTMLCanvasElement,
    tileSize: number,
    tileIndex: number,
    tileCount: number,
    tilesPerRow: number,
    tileHeight: number = tileSize,
  ): Uint8ClampedArray | null {
    const normalizedTileIndex = Math.trunc(tileIndex);
    if (
      !Number.isFinite(normalizedTileIndex) ||
      normalizedTileIndex < 0 ||
      normalizedTileIndex >= tileCount ||
      tilesPerRow <= 0
    ) {
      return null;
    }

    const cached =
      this.tilesetBackgroundTilePixelsCache.get(normalizedTileIndex);
    if (cached) {
      return cached;
    }

    const canvas = document.createElement("canvas");
    canvas.width = tileSize;
    canvas.height = tileHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      return null;
    }

    const sx = (normalizedTileIndex % tilesPerRow) * tileSize;
    const sy = Math.floor(normalizedTileIndex / tilesPerRow) * tileHeight;
    context.clearRect(0, 0, tileSize, tileHeight);
    context.drawImage(
      atlasImage,
      sx,
      sy,
      tileSize,
      tileHeight,
      0,
      0,
      tileSize,
      tileHeight,
    );
    const pixels = context.getImageData(0, 0, tileSize, tileHeight).data;
    this.tilesetBackgroundTilePixelsCache.set(normalizedTileIndex, pixels);
    return pixels;
  }

  applyTilesetBackgroundRemoval(
    context: CanvasRenderingContext2D,
    atlasImage: HTMLImageElement | HTMLCanvasElement,
    tileSize: number,
    tileCount: number,
    tilesPerRow: number,
    tileHeight: number = tileSize,
  ): void {
    const backgroundPixels =
      this.dependencies.tilesetAssets.tilesetBackgroundReferenceTilePixels ??
      this.getTilesetBackgroundTilePixels(
        atlasImage,
        tileSize,
        this.dependencies.tilesetAssets.resolveTilesetBackgroundReferenceTileIndex(),
        tileCount,
        tilesPerRow,
        tileHeight,
      );
    if (!backgroundPixels) {
      return;
    }

    const imageData = context.getImageData(0, 0, tileSize, tileHeight);
    const data = imageData.data;
    // Per-channel color-difference threshold where background removal begins.
    // Pixels with max(R/G/B delta) <= this are treated as pure background (fully transparent).
    const alphaSoftMin = 12;
    // Per-channel color-difference threshold where background removal stops.
    // Pixels with max(R/G/B delta) >= this are treated as full foreground (keep full alpha).
    // Values between min/max are linearly feathered for smoother edges.
    const alphaSoftMax = 40;
    // Some tilesets (e.g. PixelHack) require exact-color removal: only pixels
    // that exactly match the reference background tile are cleared, with no
    // tolerance or feathering that would erode flat, indexed-color sprites.
    const exactRemoval = isNh3dTilesetExactBackgroundRemovalForced(
      this.dependencies.engineState.clientOptions.tilesetPath,
    );

    for (let i = 0; i < data.length; i += 4) {
      const sourceAlpha = data[i + 3];
      if (sourceAlpha === 0) {
        continue;
      }

      const deltaR = Math.abs(data[i] - backgroundPixels[i]);
      const deltaG = Math.abs(data[i + 1] - backgroundPixels[i + 1]);
      const deltaB = Math.abs(data[i + 2] - backgroundPixels[i + 2]);
      const delta = Math.max(deltaR, deltaG, deltaB);
      const visibility = exactRemoval
        ? delta === 0
          ? 0
          : 1
        : THREE.MathUtils.clamp(
            (delta - alphaSoftMin) / (alphaSoftMax - alphaSoftMin),
            0,
            1,
          );
      const nextAlpha = Math.round(sourceAlpha * visibility);
      data[i + 3] = nextAlpha;
      if (nextAlpha === 0) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
    }

    context.putImageData(imageData, 0, 0);
  }

  createGlyphTexture(
    baseColorHex: string,
    glyphChar: string,
    textColor: string,
    darkenFactor: number = 1,
    size: number = 256,
    drawFloorGrid: boolean = false,
    backgroundColorHex: string | null = null,
  ): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Failed to create glyph texture canvas context");
    }
    this.drawGlyphTextureToCanvas(
      context,
      size,
      baseColorHex,
      glyphChar,
      textColor,
      darkenFactor,
      drawFloorGrid,
      backgroundColorHex,
    );

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    texture.anisotropy = this.dependencies.tilesetAssets.resolveTextureAnisotropyLevel();
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;

    return texture;
  }

  drawGlyphTextureToCanvas(
    context: CanvasRenderingContext2D,
    size: number,
    baseColorHex: string,
    glyphChar: string,
    textColor: string,
    darkenFactor: number = 1,
    drawFloorGrid: boolean = false,
    backgroundColorHex: string | null = null,
  ): void {
    context.clearRect(0, 0, size, size);

    if (backgroundColorHex && backgroundColorHex.length > 0) {
      context.fillStyle = backgroundColorHex;
    } else {
      const tonedBackground = this.toneColor(
        baseColorHex,
        0.8 * THREE.MathUtils.clamp(darkenFactor, 0, 1),
      );
      const contrastBackground = this.ensureTextContrast(
        tonedBackground,
        textColor,
      );
      context.fillStyle = `#${contrastBackground}`;
    }
    context.fillRect(0, 0, size, size);

    if (drawFloorGrid) {
      const gridLineWidth = Math.max(2, Math.floor(size * 0.02));
      const inset = gridLineWidth * 0.5;
      context.lineWidth = gridLineWidth;
      context.strokeStyle = "rgba(8, 12, 16, 0.26)";
      context.strokeRect(
        inset,
        inset,
        size - gridLineWidth,
        size - gridLineWidth,
      );
    }

    const trimmed = glyphChar.trim();
    if (trimmed.length === 0) {
      return;
    }

    if (
      this.drawConnectedBoxDrawingGlyph(
        context,
        size,
        size,
        trimmed,
        textColor,
      )
    ) {
      return;
    }

    const fontSize = Math.floor(size * 0.6);
    context.font = `bold ${fontSize}px monospace`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = textColor;
    context.fillText(trimmed, size / 2, size / 2);
  }

  drawConnectedBoxDrawingGlyph(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    displayChar: string,
    colorHex: string,
  ): boolean {
    const connections = getTerminalBoxDrawingConnections(displayChar);
    if (!connections) {
      return false;
    }

    // Font glyphs carry side bearings, so adjacent IBM/DEC wall characters
    // never quite meet. Draw their arms as solid, integer-aligned rectangles
    // that reach the texture edges instead.
    const strokeWidth = resolveTerminalWallStrokeWidth(width);
    const verticalStrokeStart = Math.floor((width - strokeWidth) / 2);
    const verticalStrokeEnd = verticalStrokeStart + strokeWidth;
    const horizontalStrokeStart = Math.floor((height - strokeWidth) / 2);
    const horizontalStrokeEnd = horizontalStrokeStart + strokeWidth;
    context.fillStyle = colorHex;

    if (connections.left || connections.right) {
      const startX = connections.left ? 0 : verticalStrokeStart;
      const endX = connections.right ? width : verticalStrokeEnd;
      context.fillRect(
        startX,
        horizontalStrokeStart,
        endX - startX,
        strokeWidth,
      );
    }
    if (connections.up || connections.down) {
      const startY = connections.up ? 0 : horizontalStrokeStart;
      const endY = connections.down ? height : horizontalStrokeEnd;
      context.fillRect(
        verticalStrokeStart,
        startY,
        strokeWidth,
        endY - startY,
      );
    }
    return true;
  }
}

/**
 * Draws a trap as part of the floor (on a 32-unit grid scaled to the tile):
 * a pressure plate, loose boards, iron jaws, a pit, a hole, carved runes or a
 * web, rather than a picture of what the trap does.
 */
function drawDungeonTrap(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: TrapLookKind,
): void {
  const sx = width / 32;
  const sy = height / 32;
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    context.fillStyle = color;
    context.fillRect(Math.round(x * sx), Math.round(y * sy), Math.max(1, Math.round(w * sx)), Math.max(1, Math.round(h * sy)));
  };
  context.save();
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  switch (kind) {
    case "plate": {
      // A square slab set into the floor, its seam a dark groove.
      px(8, 8, 16, 16, "#211a14");
      px(9, 9, 14, 14, "#5f5548");
      px(9, 9, 14, 1, "#786c5c");
      px(9, 9, 1, 14, "#716553");
      px(9, 22, 14, 1, "#3d352c");
      px(22, 9, 1, 14, "#40382f");
      px(12, 13, 3, 1, "#5d5347");
      px(17, 18, 4, 1, "#5d5347");
      for (const [x, y] of [[11, 11], [20, 11], [11, 20], [20, 20]]) {
        px(x, y, 1, 1, "#2a221b");
      }
      break;
    }
    case "squeaky": {
      // Three loose, worn boards laid over the stone.
      const boards: Array<[number, string, string]> = [
        [8, "#6b4a2c", "#8a6440"],
        [14, "#5f4127", "#7c5937"],
        [20, "#694829", "#86603b"],
      ];
      px(6, 7, 20, 19, "#1d1610");
      for (const [y, base, light] of boards) {
        px(7, y, 18, 5, base);
        px(7, y, 18, 1, light);
        px(7, y + 4, 18, 1, "#3e2a19");
        px(10, y + 2, 5, 1, "#4f3620");
        px(18, y + 1, 4, 1, "#4f3620");
        px(8, y + 2, 1, 1, "#2a1c10");
        px(23, y + 2, 1, 1, "#2a1c10");
      }
      break;
    }
    case "bear": {
      // Open iron jaws with a trigger plate in the middle.
      context.lineWidth = Math.max(1, 2 * sx);
      context.strokeStyle = "#2b2a2b";
      context.beginPath();
      context.ellipse(16 * sx, 16 * sy, 10 * sx, 8 * sy, 0, 0, Math.PI * 2);
      context.stroke();
      context.lineWidth = Math.max(1, sx);
      context.strokeStyle = "#8a8a88";
      context.beginPath();
      context.ellipse(16 * sx, 15.5 * sy, 10 * sx, 8 * sy, 0, Math.PI, Math.PI * 2);
      context.stroke();
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 12) * Math.PI * 2;
        const x = 16 + Math.cos(angle) * 8;
        const y = 16 + Math.sin(angle) * 6.3;
        px(x - 0.5, y - 0.5, 1.5, 1.5, "#a9a7a1");
      }
      px(13, 13, 6, 6, "#3b3733");
      px(14, 14, 4, 4, "#5c564e");
      px(5, 15, 3, 2, "#4a4642");
      px(24, 15, 3, 2, "#4a4642");
      break;
    }
    case "pit":
    case "hole": {
      // A ragged opening that falls away into darkness.
      const deep = kind === "hole";
      const rx = deep ? 10.5 : 11.5;
      const ry = deep ? 9.5 : 10.5;
      const rings: Array<[number, string]> = deep
        ? [[1, "#2a221b"], [0.82, "#0d0a08"], [0.6, "#000000"]]
        : [[1, "#2a221b"], [0.86, "#1a1411"], [0.62, "#0e0b09"], [0.35, "#060504"]];
      for (const [scale, color] of rings) {
        context.fillStyle = color;
        context.beginPath();
        for (let i = 0; i < 18; i += 1) {
          const angle = (i / 18) * Math.PI * 2;
          const jag = 0.86 + 0.14 * Math.abs(Math.sin(i * 2.7 + 1.3));
          const x = (16 + Math.cos(angle) * rx * scale * jag) * sx;
          const y = (16 + Math.sin(angle) * ry * scale * jag) * sy;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.closePath();
        context.fill();
      }
      // Lit upper lip of the far wall.
      px(9, 7, 14, 1, "#3d342b");
      break;
    }
    case "runes": {
      // A faint carved circle with runes, glowing a little.
      context.lineWidth = Math.max(1, sx);
      context.strokeStyle = "rgba(120, 150, 210, 0.75)";
      context.beginPath();
      context.arc(16 * sx, 16 * sy, 10 * sx, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(90, 115, 175, 0.6)";
      context.beginPath();
      context.arc(16 * sx, 16 * sy, 6.5 * sx, 0, Math.PI * 2);
      context.stroke();
      const glow = "rgba(150, 180, 235, 0.85)";
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        const x = 16 + Math.cos(angle) * 8.2;
        const y = 16 + Math.sin(angle) * 8.2;
        px(x - 0.5, y - 1, 1, 2, glow);
        px(x - 0.5 + (i % 2 ? 1 : -1), y - 1, 1, 1, glow);
      }
      px(15, 15, 2, 2, glow);
      break;
    }
    case "web": {
      // Grey strands spun between the stones.
      context.lineWidth = Math.max(1, 0.8 * sx);
      context.strokeStyle = "rgba(205, 205, 200, 0.7)";
      context.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + 0.2;
        context.moveTo(16 * sx, 16 * sy);
        context.lineTo((16 + Math.cos(angle) * 15) * sx, (16 + Math.sin(angle) * 15) * sy);
      }
      for (const radius of [4, 8, 12]) {
        for (let i = 0; i <= 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2 + 0.2;
          const x = (16 + Math.cos(angle) * radius) * sx;
          const y = (16 + Math.sin(angle) * radius) * sy;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
      }
      context.stroke();
      break;
    }
  }
  context.restore();
}
