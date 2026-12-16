import * as THREE from "three";
import { TILE_SIZE } from "../../constants";
import type { Camera } from "../camera/camera";
import type { DirectionPrompts } from "../ui/direction-prompts";
import type { GameOver } from "../ui/game-over";
import type { InputCommands } from "../input/input-commands";
import type { MovementInput } from "../input/movement-input";
import type { PlayerMovement } from "./player-movement";
import type { PointerLock } from "../input/pointer-lock";
import type { PositionSelection } from "../input/position-selection";
import type { QuestionMenus } from "../ui/question-menus";
import type { TerminalRendering } from "../rendering/terminal-rendering";
import type { TileRendering } from "../rendering/tile-rendering";

export interface FreeMovementDependencies {
  readonly camera: Pick<Camera, "cameraYaw">;
  readonly directionPrompts: Pick<DirectionPrompts, "isInDirectionQuestion">;
  readonly gameOver: Pick<GameOver, "gameOverState">;
  readonly inputCommands: Pick<InputCommands, "sendInput">;
  readonly movementInput: Pick<
    MovementInput,
    "getDirectionInputFromMapDelta"
    | "isFpsMode"
    | "isFpsWasdKeyboardMovementEnabled"
  >;
  readonly playerMovement: Pick<PlayerMovement, "hasSeenPlayerPosition" | "playerPos">;
  readonly pointerLock: Pick<PointerLock, "isFpsPointerLockBlockedByUi">;
  readonly positionSelection: Pick<PositionSelection, "positionInputModeActive">;
  readonly questionMenus: Pick<QuestionMenus, "isInQuestion">;
  readonly terminalRendering: Pick<TerminalRendering, "isTerminalDisplayMode">;
  readonly tileRendering: Pick<TileRendering, "tileMap">;
}

/** Local move axes for a held key: right = strafe, forward = walk. */
type HeldAxis = { right: number; forward: number };

const wasdAxes: Readonly<Record<string, HeldAxis>> = {
  KeyW: { right: 0, forward: 1 },
  KeyS: { right: 0, forward: -1 },
  KeyA: { right: -1, forward: 0 },
  KeyD: { right: 1, forward: 0 },
};

const arrowAxes: Readonly<Record<string, HeldAxis>> = {
  ArrowUp: { right: 0, forward: 1 },
  ArrowDown: { right: 0, forward: -1 },
  ArrowLeft: { right: -1, forward: 0 },
  ArrowRight: { right: 1, forward: 0 },
};

/**
 * Continuous first-person movement over NetHack's tile grid.
 *
 * The eye glides freely inside the player's tile (offset from the tile
 * centre, in world units). Crossing a tile edge sends one ordinary NetHack
 * step in that direction, so the game rules, turns, attacks and messages stay
 * NetHack's own. Until the runtime confirms the step the eye may overshoot
 * the edge a little; if the step is refused (wall, monster, closed door) the
 * eye eases back inside. Known walls block client-side so the player slides
 * along them. Hjkl and other step commands keep working: the offset is
 * re-based onto the new tile and eases back to it, giving a smooth glide.
 */
export class FreeMovement {
  constructor(private readonly dependencies: FreeMovementDependencies) {}

  /** World-space eye offset from the current player tile centre. */
  offsetX: number = 0;

  offsetY: number = 0;

  readonly speedTilesPerSecond: number = 3.2;

  /** Distance kept from known walls, in tiles. */
  readonly wallPaddingTiles: number = 0.22;

  /** How far past a tile edge the eye may go while a step is pending. */
  readonly pendingOvershootTiles: number = 0.32;

  /** A step the runtime has not answered within this time counts as refused. */
  readonly pendingStepTimeoutMs: number = 380;

  /** Half-life for easing back inside the allowed area after a refusal or re-base. */
  readonly settleHalfLifeMs: number = 60;

  heldKeys: Set<string> = new Set();

  pendingStep: { dx: number; dy: number; sentAtMs: number } | null = null;

  lastPlayerTile: { x: number; y: number } | null = null;

  /** Set after a step free movement did not send (hjkl, run, travel): glide to the centre. */
  recentering: boolean = false;

  isFreeMovementActive(): boolean {
    return (
      this.dependencies.movementInput.isFpsMode() &&
      !this.dependencies.terminalRendering.isTerminalDisplayMode()
    );
  }

  resolveHeldAxis(code: string): HeldAxis | null {
    if (arrowAxes[code]) {
      return arrowAxes[code];
    }
    if (wasdAxes[code] && this.dependencies.movementInput.isFpsWasdKeyboardMovementEnabled()) {
      return wasdAxes[code];
    }
    return null;
  }

  /**
   * Claims WASD/arrow key presses for free movement. Returns true when the
   * key was consumed; shifted and modified keys fall through to NetHack's
   * own handling (Shift+direction still fights or runs).
   */
  handleMovementKeyDown(event: KeyboardEvent): boolean {
    if (
      !this.isFreeMovementActive() ||
      event.shiftKey ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !this.resolveHeldAxis(event.code)
    ) {
      return false;
    }
    this.heldKeys.add(event.code);
    return true;
  }

  handleMovementKeyUp(event: KeyboardEvent): void {
    this.heldKeys.delete(event.code);
  }

  clearHeldMovementKeys(): void {
    this.heldKeys.clear();
  }

  isMovementBlockedByGameState(): boolean {
    return (
      !this.dependencies.playerMovement.hasSeenPlayerPosition ||
      this.dependencies.questionMenus.isInQuestion ||
      this.dependencies.directionPrompts.isInDirectionQuestion ||
      this.dependencies.positionSelection.positionInputModeActive ||
      this.dependencies.gameOver.gameOverState.active ||
      this.dependencies.pointerLock.isFpsPointerLockBlockedByUi()
    );
  }

  isKnownWallTile(tileX: number, tileY: number): boolean {
    const mesh = this.dependencies.tileRendering.tileMap.get(`${tileX},${tileY}`);
    return mesh?.userData?.isWall === true;
  }

  /** Re-bases the offset when NetHack moves the player, keeping the eye still. */
  syncPlayerTile(): void {
    const player = this.dependencies.playerMovement.playerPos;
    const last = this.lastPlayerTile;
    if (!last) {
      this.lastPlayerTile = { x: player.x, y: player.y };
      return;
    }
    if (last.x === player.x && last.y === player.y) {
      return;
    }
    const tileDx = player.x - last.x;
    const tileDy = player.y - last.y;
    if (Math.abs(tileDx) <= 1 && Math.abs(tileDy) <= 1) {
      // World y grows northwards while NetHack's tile y grows southwards.
      this.offsetX -= tileDx * TILE_SIZE;
      this.offsetY += tileDy * TILE_SIZE;
    } else {
      // Teleport, level change or a long jump: start centred.
      this.offsetX = 0;
      this.offsetY = 0;
    }
    this.recentering = this.pendingStep === null;
    this.pendingStep = null;
    this.lastPlayerTile = { x: player.x, y: player.y };
  }

  update(deltaSeconds: number): void {
    if (!this.isFreeMovementActive()) {
      this.reset();
      return;
    }
    this.syncPlayerTile();

    const nowMs = Date.now();
    if (this.pendingStep && nowMs - this.pendingStep.sentAtMs > this.pendingStepTimeoutMs) {
      this.pendingStep = null;
    }

    const blocked = this.isMovementBlockedByGameState();
    if (blocked) {
      this.heldKeys.clear();
    }

    let right = 0;
    let forward = 0;
    for (const code of this.heldKeys) {
      const axis = this.resolveHeldAxis(code);
      if (axis) {
        right += axis.right;
        forward += axis.forward;
      }
    }
    right = THREE.MathUtils.clamp(right, -1, 1);
    forward = THREE.MathUtils.clamp(forward, -1, 1);

    let proposedX = this.offsetX;
    let proposedY = this.offsetY;
    if (!blocked && (right !== 0 || forward !== 0)) {
      const length = Math.hypot(right, forward);
      const distance = (this.speedTilesPerSecond * TILE_SIZE * deltaSeconds) / length;
      // Matches Camera.updateCamera: forward = (-sin yaw, -cos yaw).
      const yaw = this.dependencies.camera.cameraYaw;
      const forwardX = -Math.sin(yaw);
      const forwardY = -Math.cos(yaw);
      const rightX = -Math.cos(yaw);
      const rightY = Math.sin(yaw);
      proposedX += (forwardX * forward + rightX * right) * distance;
      proposedY += (forwardY * forward + rightY * right) * distance;
      this.maybeRequestStep(proposedX, proposedY, nowMs);
    }

    const settleAlpha =
      1 - Math.exp((-Math.LN2 * deltaSeconds * 1000) / this.settleHalfLifeMs);
    if (proposedX !== this.offsetX || proposedY !== this.offsetY) {
      this.recentering = false;
    } else if (this.recentering) {
      this.offsetX = THREE.MathUtils.lerp(this.offsetX, 0, settleAlpha);
      this.offsetY = THREE.MathUtils.lerp(this.offsetY, 0, settleAlpha);
      if (Math.hypot(this.offsetX, this.offsetY) < TILE_SIZE * 0.005) {
        this.offsetX = 0;
        this.offsetY = 0;
        this.recentering = false;
      }
      return;
    }

    const bounds = this.resolveAllowedBounds();
    this.offsetX = this.constrainAxis(this.offsetX, proposedX, bounds.minX, bounds.maxX, settleAlpha);
    this.offsetY = this.constrainAxis(this.offsetY, proposedY, bounds.minY, bounds.maxY, settleAlpha);
  }

  /** Sends one NetHack step when the proposed position leaves the tile. */
  maybeRequestStep(proposedX: number, proposedY: number, nowMs: number): void {
    if (this.pendingStep) {
      return;
    }
    const half = TILE_SIZE * 0.5;
    const player = this.dependencies.playerMovement.playerPos;
    let dx = proposedX > half ? 1 : proposedX < -half ? -1 : 0;
    // Positive world y is north, which is tile y - 1.
    let dy = proposedY > half ? -1 : proposedY < -half ? 1 : 0;
    if (dx !== 0 && this.isKnownWallTile(player.x + dx, player.y)) {
      dx = 0;
    }
    if (dy !== 0 && this.isKnownWallTile(player.x, player.y + dy)) {
      dy = 0;
    }
    if (dx !== 0 && dy !== 0 && this.isKnownWallTile(player.x + dx, player.y + dy)) {
      // Corner into a wall: step along the axis that is further past its edge.
      if (Math.abs(proposedX) >= Math.abs(proposedY)) {
        dy = 0;
      } else {
        dx = 0;
      }
    }
    if (dx === 0 && dy === 0) {
      return;
    }
    const input = this.dependencies.movementInput.getDirectionInputFromMapDelta(dx, dy);
    if (!input) {
      return;
    }
    this.pendingStep = { dx, dy, sentAtMs: nowMs };
    this.dependencies.inputCommands.sendInput(input);
  }

  /** Area the eye may occupy now: the tile, minus wall padding, plus pending overshoot. */
  resolveAllowedBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    const half = TILE_SIZE * 0.5;
    const padding = TILE_SIZE * this.wallPaddingTiles;
    const overshoot = TILE_SIZE * this.pendingOvershootTiles;
    const player = this.dependencies.playerMovement.playerPos;
    const pending = this.pendingStep;
    const edge = (wall: boolean, pendingTowards: boolean): number =>
      wall ? half - padding : pendingTowards ? half + overshoot : half;
    return {
      minX: -edge(this.isKnownWallTile(player.x - 1, player.y), pending?.dx === -1),
      maxX: edge(this.isKnownWallTile(player.x + 1, player.y), pending?.dx === 1),
      minY: -edge(this.isKnownWallTile(player.x, player.y + 1), pending?.dy === 1),
      maxY: edge(this.isKnownWallTile(player.x, player.y - 1), pending?.dy === -1),
    };
  }

  /**
   * Hard-stops movement at the bounds, but eases a position that is already
   * outside them (after a refused step or a re-base) back in smoothly.
   */
  constrainAxis(
    current: number,
    proposed: number,
    min: number,
    max: number,
    settleAlpha: number,
  ): number {
    if (proposed > max) {
      if (current <= max) {
        return max;
      }
      const settled = Math.min(current, THREE.MathUtils.lerp(current, max, settleAlpha));
      return settled - max < TILE_SIZE * 0.002 ? max : settled;
    }
    if (proposed < min) {
      if (current >= min) {
        return min;
      }
      const settled = Math.max(current, THREE.MathUtils.lerp(current, min, settleAlpha));
      return min - settled < TILE_SIZE * 0.002 ? min : settled;
    }
    return proposed;
  }

  reset(): void {
    this.offsetX = 0;
    this.offsetY = 0;
    this.pendingStep = null;
    this.heldKeys.clear();
    this.lastPlayerTile = null;
    this.recentering = false;
  }
}
