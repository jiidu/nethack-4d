import * as THREE from "three";
import { TILE_SIZE, WALL_HEIGHT } from "../../constants";
import { MINIMAP_HEIGHT_TILES, MINIMAP_WIDTH_TILES } from "../shared/constants";
import type { EntityBillboards } from "./entity-billboards";
import type { MovementInput } from "../input/movement-input";
import type { PlayerMovement } from "../world/player-movement";
import type { RenderPipeline } from "./render-pipeline";
import type { TileRendering } from "./tile-rendering";

export interface FogOfWarDependencies {
  readonly entityBillboards: Pick<EntityBillboards, "monsterBillboards">;
  readonly movementInput: Pick<MovementInput, "isFpsMode">;
  readonly playerMovement: Pick<PlayerMovement, "playerPos">;
  readonly renderPipeline: Pick<RenderPipeline, "scene">;
  readonly tileRendering: Pick<TileRendering, "tileMap">;
}

const FOG_CELL_COUNT = MINIMAP_WIDTH_TILES * MINIMAP_HEIGHT_TILES;
const FOG_RECHECK_INTERVAL_MS = 120;
const FOG_FADE_MS = 450;

/**
 * In first person, every map square the player has not discovered yet is
 * filled with an opaque black block, so unexplored space can't be looked
 * through to rooms and corridors beyond it. A square is uncovered as soon as
 * NetHack reports it seen (from any distance the hero can see), and its block
 * fades out rather than vanishing.
 */
export class FogOfWar {
  private mesh: THREE.InstancedMesh | null = null;
  private fadeMesh: THREE.InstancedMesh | null = null;
  private material: THREE.MeshBasicMaterial | null = null;
  private fadeMaterial: THREE.MeshBasicMaterial | null = null;
  private readonly geometry = new THREE.BoxGeometry(TILE_SIZE, TILE_SIZE, WALL_HEIGHT);
  private readonly matrix = new THREE.Matrix4();
  private fogKeys = new Set<number>();
  private fadeStartMs = 0;
  private nextCheckMs = 0;

  constructor(private readonly dependencies: FogOfWarDependencies) {}

  update(timeMs: number): void {
    if (!this.dependencies.movementInput.isFpsMode()) {
      if (this.mesh) this.mesh.visible = false;
      if (this.fadeMesh) this.fadeMesh.visible = false;
      return;
    }
    this.ensureMeshes();
    const mesh = this.mesh!;
    const fadeMesh = this.fadeMesh!;
    mesh.visible = true;
    this.updateFade(timeMs);

    if (timeMs < this.nextCheckMs) {
      return;
    }
    this.nextCheckMs = timeMs + FOG_RECHECK_INTERVAL_MS;

    const cells = this.collectFogCells();
    const nextKeys = new Set<number>();
    for (const [x, y] of cells) nextKeys.add(y * MINIMAP_WIDTH_TILES + x);
    if (nextKeys.size === this.fogKeys.size && cells.every(([x, y]) => this.fogKeys.has(y * MINIMAP_WIDTH_TILES + x))) {
      return;
    }

    // Squares that just came into view fade out instead of popping.
    const revealed: number[] = [];
    for (const key of this.fogKeys) {
      if (!nextKeys.has(key)) revealed.push(key);
    }
    this.fogKeys = nextKeys;
    if (revealed.length > 0) {
      revealed.forEach((key, i) => {
        const x = key % MINIMAP_WIDTH_TILES;
        const y = Math.floor(key / MINIMAP_WIDTH_TILES);
        this.matrix.makeTranslation(x * TILE_SIZE, -y * TILE_SIZE, WALL_HEIGHT / 2);
        fadeMesh.setMatrixAt(i, this.matrix);
      });
      fadeMesh.count = revealed.length;
      fadeMesh.instanceMatrix.needsUpdate = true;
      fadeMesh.computeBoundingSphere();
      this.fadeStartMs = timeMs;
      this.updateFade(timeMs);
    }

    for (let i = 0; i < cells.length; i += 1) {
      const [x, y] = cells[i];
      this.matrix.makeTranslation(x * TILE_SIZE, -y * TILE_SIZE, WALL_HEIGHT / 2);
      mesh.setMatrixAt(i, this.matrix);
    }
    mesh.count = cells.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  /** Squares with nothing drawn on them: never seen, so still hidden. */
  collectFogCells(): Array<[number, number]> {
    const { tileMap } = this.dependencies.tileRendering;
    const { monsterBillboards } = this.dependencies.entityBillboards;
    const { playerPos } = this.dependencies.playerMovement;
    const cells: Array<[number, number]> = [];
    // Column 0 is never part of a NetHack map.
    for (let y = 0; y < MINIMAP_HEIGHT_TILES; y += 1) {
      for (let x = 1; x < MINIMAP_WIDTH_TILES; x += 1) {
        if (x === playerPos.x && y === playerPos.y) continue;
        const key = `${x},${y}`;
        const tile = tileMap.get(key);
        if ((tile && tile.visible) || monsterBillboards.has(key)) continue;
        cells.push([x, y]);
      }
    }
    return cells;
  }

  dispose(): void {
    for (const mesh of [this.mesh, this.fadeMesh]) {
      if (mesh) {
        this.dependencies.renderPipeline.scene.remove(mesh);
        mesh.dispose();
      }
    }
    this.mesh = null;
    this.fadeMesh = null;
    this.material?.dispose();
    this.material = null;
    this.fadeMaterial?.dispose();
    this.fadeMaterial = null;
    this.fogKeys = new Set();
    this.nextCheckMs = 0;
  }

  private updateFade(timeMs: number): void {
    const fadeMesh = this.fadeMesh;
    const fadeMaterial = this.fadeMaterial;
    if (!fadeMesh || !fadeMaterial) return;
    const progress = (timeMs - this.fadeStartMs) / FOG_FADE_MS;
    if (fadeMesh.count === 0 || progress >= 1) {
      fadeMesh.visible = false;
      fadeMesh.count = 0;
      return;
    }
    fadeMesh.visible = true;
    fadeMaterial.opacity = 1 - Math.max(0, progress);
  }

  private ensureMeshes(): void {
    if (this.mesh) {
      return;
    }
    const scene = this.dependencies.renderPipeline.scene;
    // Fog blocks share faces with the walls and floors next to them. Push
    // their depth back a little so known geometry always wins (no z-fight).
    const depthBias = { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 };
    this.material = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false, fog: false, ...depthBias });
    this.fadeMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      fog: false,
      ...depthBias,
      transparent: true,
      depthWrite: false,
      opacity: 1,
    });
    const createMesh = (material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(this.geometry, material, FOG_CELL_COUNT);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.userData.nh3dIgnoreWorldRay = true;
      mesh.raycast = () => {};
      scene.add(mesh);
      return mesh;
    };
    this.mesh = createMesh(this.material);
    this.fadeMesh = createMesh(this.fadeMaterial);
  }
}
