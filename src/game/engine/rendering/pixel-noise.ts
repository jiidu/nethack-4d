/**
 * Small deterministic helpers for procedural pixel art.
 *
 * Everything here is a pure function of its inputs, so a texture painted
 * from the same map square always looks the same and can be cached.
 */

/**
 * Repeatable pseudo-random number in 0..1 for integer coordinates.
 *
 * The same (x, y, seed) always gives the same value. Different seeds give
 * unrelated values, so one tile can draw several independent "dice rolls"
 * (tone, grit, moss...) from the same coordinates.
 */
export function hashNoise(x: number, y: number, seed: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) & 0xffff) / 0xffff;
}

export type Rgb = readonly [number, number, number];

/** Multiplies every channel by `amount` (values are not clamped). */
export function scaleRgb(rgb: Rgb, amount: number): [number, number, number] {
  return [rgb[0] * amount, rgb[1] * amount, rgb[2] * amount];
}

/**
 * Finds the two nearest feature points (a Voronoi lookup) and the tone of
 * the nearest one. `distanceTo` measures from the pixel being painted.
 *
 * The gap between the two distances is small along the border between two
 * cells, which is how the stone and cobble patterns draw their mortar lines.
 */
export function nearestTwoPoints(
  points: ReadonlyArray<{ x: number; y: number; tone: number }>,
  distanceTo: (point: { x: number; y: number }) => number,
): { nearest: number; second: number; tone: number } {
  let nearest = Infinity;
  let second = Infinity;
  let tone = 0;
  for (const point of points) {
    const distance = distanceTo(point);
    if (distance < nearest) {
      second = nearest;
      nearest = distance;
      tone = point.tone;
    } else if (distance < second) {
      second = distance;
    }
  }
  return { nearest, second, tone };
}
