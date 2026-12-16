/**
 * Picks the direction a new first-person game should face: the one with the
 * longest run of known open floor, so the hero does not start out staring at
 * a wall. Ties go to the first direction in `facingDirections` (orthogonal
 * before diagonal).
 */
export type TileOpenness = (x: number, y: number) => "open" | "blocked" | "unknown";

export const facingDirections: ReadonlyArray<readonly [number, number]> = [
  [0, -1], [1, 0], [0, 1], [-1, 0],
  [1, -1], [1, 1], [-1, 1], [-1, -1],
];

const maxScanSteps = 8;

export function chooseOpenFacing(
  playerX: number,
  playerY: number,
  openness: TileOpenness,
): { dx: number; dy: number } | null {
  let best: { dx: number; dy: number; score: number } | null = null;
  for (const [dx, dy] of facingDirections) {
    let score = 0;
    for (let step = 1; step <= maxScanSteps; step += 1) {
      const state = openness(playerX + dx * step, playerY + dy * step);
      if (state !== "open") break;
      score += 1;
    }
    if (!best || score > best.score) best = { dx, dy, score };
  }
  return best && best.score > 0 ? { dx: best.dx, dy: best.dy } : null;
}

/** Camera yaw that looks along map direction (dx, dy); north (0, -1) is PI. */
export function yawForMapDirection(dx: number, dy: number): number {
  return Math.atan2(-dx, dy);
}
