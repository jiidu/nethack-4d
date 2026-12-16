import { describe, expect, it } from "vitest";
import { chooseOpenFacing, yawForMapDirection } from "./initial-facing";

const mapFrom = (rows: string[]) => (x: number, y: number) => {
  const cell = rows[y]?.[x];
  if (cell === undefined || cell === " ") return "unknown" as const;
  return cell === "#" ? ("blocked" as const) : ("open" as const);
};

describe("initial facing", () => {
  it("faces the longest open run instead of the adjacent wall", () => {
    const openness = mapFrom([
      "#######",
      "#@....#",
      "#.....#",
      "#######",
    ]);
    expect(chooseOpenFacing(1, 1, openness)).toEqual({ dx: 1, dy: 0 });
  });

  it("returns null when every direction is blocked or unknown", () => {
    expect(chooseOpenFacing(1, 1, mapFrom(["###", "#@#", "###"]))).toBeNull();
  });

  it("maps directions to camera yaw (north is PI)", () => {
    // Camera forward in world space is (-sin yaw, -cos yaw); map y grows south.
    const forward = (dx: number, dy: number) => {
      const yaw = yawForMapDirection(dx, dy);
      return [Math.round(-Math.sin(yaw)), Math.round(Math.cos(yaw))];
    };
    expect(forward(0, -1)).toEqual([0, -1]);
    expect(forward(1, 0)).toEqual([1, 0]);
    expect(forward(0, 1)).toEqual([0, 1]);
    expect(Math.abs(Math.cos(yawForMapDirection(0, -1)) + 1)).toBeLessThan(1e-9);
  });
});
