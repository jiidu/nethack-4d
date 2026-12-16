import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FreeMovement, type FreeMovementDependencies } from "./free-movement";

/** Facing east: Camera forward = (-sin yaw, -cos yaw) = (1, 0). */
const yawFacingEast = -Math.PI / 2;

function fixture(options: { walls?: string[] } = {}) {
  const sendInput = vi.fn();
  const walls = new Set(options.walls ?? []);
  const playerPos = { x: 10, y: 5 };
  const deps = {
    camera: { cameraYaw: yawFacingEast },
    directionPrompts: { isInDirectionQuestion: false },
    gameOver: { gameOverState: { active: false } },
    inputCommands: { sendInput },
    movementInput: {
      isFpsMode: () => true,
      isFpsWasdKeyboardMovementEnabled: () => true,
      getDirectionInputFromMapDelta: (dx: number, dy: number) =>
        ({ "1,0": "l", "-1,0": "h", "0,-1": "k", "0,1": "j" } as Record<string, string>)[`${dx},${dy}`] ?? null,
    },
    playerMovement: { hasSeenPlayerPosition: true, playerPos },
    pointerLock: { isFpsPointerLockBlockedByUi: () => false },
    positionSelection: { positionInputModeActive: false },
    questionMenus: { isInQuestion: false },
    terminalRendering: { isTerminalDisplayMode: () => false },
    tileRendering: {
      tileMap: {
        get: (key: string) => (walls.has(key) ? { userData: { isWall: true } } : { userData: { isWall: false } }),
      },
    },
  } as unknown as FreeMovementDependencies;
  const movement = new FreeMovement(deps);
  return { movement, sendInput, playerPos };
}

function press(movement: FreeMovement, code: string): boolean {
  return movement.handleMovementKeyDown({ code, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false } as KeyboardEvent);
}

function run(movement: FreeMovement, seconds: number, step = 1 / 60): void {
  for (let t = 0; t < seconds; t += step) {
    vi.advanceTimersByTime(step * 1000);
    movement.update(step);
  }
}

describe("free first-person movement", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("glides inside the tile and sends one NetHack step when crossing its edge", () => {
    const { movement, sendInput } = fixture();
    expect(press(movement, "KeyW")).toBe(true);
    run(movement, 0.1);
    expect(movement.offsetX).toBeGreaterThan(0.2);
    expect(movement.offsetX).toBeLessThan(0.5);
    expect(sendInput).not.toHaveBeenCalled();
    run(movement, 0.1);
    expect(sendInput).toHaveBeenCalledTimes(1);
    expect(sendInput).toHaveBeenCalledWith("l");
    // Waiting for the runtime: overshoot is bounded and no second step is sent.
    run(movement, 0.05);
    expect(movement.offsetX).toBeLessThanOrEqual(0.5 + movement.pendingOvershootTiles + 1e-9);
    expect(sendInput).toHaveBeenCalledTimes(1);
  });

  it("re-bases the offset onto the new tile when NetHack confirms the step", () => {
    const { movement, playerPos } = fixture();
    press(movement, "KeyW");
    run(movement, 0.2);
    const before = movement.offsetX;
    playerPos.x += 1;
    movement.update(0);
    expect(movement.offsetX).toBeCloseTo(before - 1, 6);
    expect(movement.pendingStep).toBeNull();
  });

  it("stops short of a known wall without sending a step", () => {
    const { movement, sendInput } = fixture({ walls: ["11,5"] });
    press(movement, "KeyW");
    run(movement, 0.5);
    expect(sendInput).not.toHaveBeenCalled();
    expect(movement.offsetX).toBeCloseTo(0.5 - movement.wallPaddingTiles, 6);
  });

  it("eases back inside after a refused step", () => {
    const { movement } = fixture();
    press(movement, "KeyW");
    run(movement, 0.25);
    expect(movement.offsetX).toBeGreaterThan(0.5);
    movement.handleMovementKeyUp({ code: "KeyW" } as KeyboardEvent);
    run(movement, 1);
    expect(movement.pendingStep).toBeNull();
    expect(movement.offsetX).toBe(0.5);
  });

  it("glides to the tile centre after a step it did not send", () => {
    const { movement, playerPos } = fixture();
    movement.update(0);
    playerPos.y += 1;
    movement.update(0);
    expect(movement.offsetY).toBeCloseTo(1, 6);
    run(movement, 1);
    expect(movement.offsetX).toBe(0);
    expect(movement.offsetY).toBe(0);
  });

  it("leaves shifted keys to NetHack and clears held keys when blurred", () => {
    const { movement } = fixture();
    expect(movement.handleMovementKeyDown({ code: "KeyW", shiftKey: true } as KeyboardEvent)).toBe(false);
    press(movement, "ArrowUp");
    movement.clearHeldMovementKeys();
    run(movement, 0.2);
    expect(movement.offsetX).toBe(0);
  });
});
