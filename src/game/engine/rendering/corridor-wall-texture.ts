import * as THREE from "three";
import { hashNoise, nearestTwoPoints, scaleRgb, type Rgb } from "./pixel-noise";

/**
 * Pixel-art faces for the solid rock beside corridors: timbered mine tunnel
 * boards, a support post, bare rock, or rock with moss at its foot.
 */
export type CorridorWallVariant = "planks" | "post" | "rock" | "mossy_rock";

/** Picks a face by map position: mostly timber, with some bare and mossy rock. */
export function resolveCorridorWallVariant(
  tileX: number | null,
  tileY: number | null,
): CorridorWallVariant | null {
  if (tileX === null || tileY === null) {
    return null;
  }
  const roll = Math.floor(hashNoise(tileX, tileY, 911) * 8); // 0..7
  if (roll <= 2) return "planks";
  if (roll <= 4) return "post";
  if (roll <= 6) return "rock";
  return "mossy_rock";
}

/** Texture size in pixels. */
const SIZE = 32;

const BOARD_HEIGHT = 8;
const WOOD_COLOR: Rgb = [94, 64, 40];
const BOARD_GAP_COLOR: Rgb = [34, 22, 14];
const BOARD_SEAM_COLOR: Rgb = [40, 26, 16];
const NAIL_COLOR: Rgb = [150, 140, 126];
const POST_WIDTH = 7;
const POST_COLOR: Rgb = [72, 48, 30];
const POST_EDGE_COLOR: Rgb = [30, 20, 12];

/** Four horizontal boards with dark gaps, streaky grain and nails; "post" adds a beam on the left. */
function woodPixel(x: number, y: number, withPost: boolean): Rgb {
  const board = Math.floor(y / BOARD_HEIGHT);
  const rowInBoard = y % BOARD_HEIGHT;
  const boardTone = 0.85 + hashNoise(board, 0, 31) * 0.3;
  const grain = hashNoise(Math.floor(x / 3) + board * 17, y, 53);
  let rgb: Rgb = scaleRgb(WOOD_COLOR, boardTone * (0.86 + grain * 0.22));

  if (rowInBoard === 0) rgb = BOARD_GAP_COLOR;
  else if (rowInBoard === 1) rgb = scaleRgb(rgb, 1.12); // lit top edge
  else if (rowInBoard === BOARD_HEIGHT - 1) rgb = scaleRgb(rgb, 0.72); // shaded bottom edge

  // Each board has one butt joint somewhere along it.
  const seamX = Math.floor(hashNoise(board, 1, 77) * 20) + 6;
  if (x === seamX && rowInBoard !== 0) rgb = BOARD_SEAM_COLOR;
  // Nails near both ends of every board.
  if ((x === 2 || x === SIZE - 3) && rowInBoard === 4) rgb = NAIL_COLOR;

  if (withPost && x < POST_WIDTH) {
    // Vertical support beam on the left edge.
    const beamGrain = hashNoise(x, Math.floor(y / 4), 97);
    rgb = scaleRgb(POST_COLOR, 0.85 + beamGrain * 0.2);
    if (x === 0 || x === POST_WIDTH - 1) rgb = POST_EDGE_COLOR;
    else if (x === 1) rgb = scaleRgb(rgb, 1.15);
    if (x === 3 && (y === 4 || y === SIZE - 5)) rgb = NAIL_COLOR;
  }
  return rgb;
}

const ROCK_COLOR: Rgb = [98, 87, 75];
const ROCK_CRACK_COLOR: Rgb = [26, 22, 19];
const MOSS_DARK: Rgb = [46, 70, 30];
const MOSS_LIGHT: Rgb = [74, 102, 42];

/**
 * Feature points for the rock pattern: a 2x2 block of jittered stones,
 * repeated once around every side so the cells near the texture edge are
 * complete. Order matters for ties, so it matches the original scan order.
 */
const ROCK_STONES: ReadonlyArray<{ x: number; y: number; tone: number }> = (() => {
  const stoneSize = SIZE / 2;
  const stones: Array<{ x: number; y: number; tone: number }> = [];
  for (let cellY = -1; cellY <= 2; cellY += 1) {
    for (let cellX = -1; cellX <= 2; cellX += 1) {
      // Which of the four base stones this repeated cell copies.
      const baseX = ((cellX % 2) + 2) % 2;
      const baseY = ((cellY % 2) + 2) % 2;
      stones.push({
        x: (cellX + 0.2 + 0.6 * hashNoise(baseX, baseY, 3)) * stoneSize,
        y: (cellY + 0.2 + 0.6 * hashNoise(baseX, baseY, 5)) * stoneSize,
        tone: hashNoise(baseX, baseY, 9),
      });
    }
  }
  return stones;
})();

/** Rough rock: big jittered stones with dark cracks; "mossy" grows moss over the lower part. */
function rockPixel(x: number, y: number, mossy: boolean): Rgb {
  const { nearest, second, tone } = nearestTwoPoints(ROCK_STONES, (stone) =>
    Math.hypot(x + 0.5 - stone.x, y + 0.5 - stone.y),
  );
  const grit = hashNoise(x, y, 13) - 0.5;
  let rgb: Rgb = scaleRgb(ROCK_COLOR, 0.8 + tone * 0.3 + grit * 0.22);

  const distanceFromCrack = second - nearest;
  if (distanceFromCrack < 1.2) rgb = ROCK_CRACK_COLOR;
  else if (distanceFromCrack < 2.4) rgb = scaleRgb(rgb, 0.78);

  // Moss line sits a little below the middle and wobbles per column.
  const mossLine = SIZE * 0.55 + hashNoise(x, 0, 21) * 6;
  if (mossy && y > mossLine) {
    const moss = hashNoise(x, y, 29);
    if (moss > 0.25) rgb = moss > 0.7 ? MOSS_LIGHT : MOSS_DARK;
  }
  return rgb;
}

/**
 * Builds the 32px texture for one corridor wall variant. The configured
 * wall colour only sets the overall brightness, so the dark first-person
 * default and the bright overview default both keep their contrast with
 * the floor.
 */
export function createCorridorWallTexture(
  variant: CorridorWallVariant,
  colorHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");

  const configured = new THREE.Color(colorHex);
  const configuredLuminance = configured.r * 0.299 + configured.g * 0.587 + configured.b * 0.114;
  const brightness = THREE.MathUtils.clamp(0.45 + configuredLuminance * 0.6, 0.45, 1);

  if (context) {
    const image = context.createImageData(SIZE, SIZE);
    const data = image.data;
    const isWood = variant === "planks" || variant === "post";
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const rgb = isWood ? woodPixel(x, y, variant === "post") : rockPixel(x, y, variant === "mossy_rock");
        const i = (y * SIZE + x) * 4;
        data[i] = Math.round(rgb[0] * brightness);
        data[i + 1] = Math.round(rgb[1] * brightness);
        data[i + 2] = Math.round(rgb[2] * brightness);
        data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
