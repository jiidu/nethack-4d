import * as THREE from "three";
import type { BillboardShatter } from "./billboard-shatter";
import type { EntityBillboards } from "../rendering/entity-billboards";
import type { EngineState } from "../runtime/engine-state";
import type { MovementInput } from "../input/movement-input";
import type { PlayerMovement } from "../world/player-movement";
import type { RenderPipeline } from "../rendering/render-pipeline";
import type { TileRendering } from "../rendering/tile-rendering";

export interface LootReachHighlightDependencies {
  readonly billboardShatter: Pick<BillboardShatter, "resolveMonsterBillboardTextureSource">;
  readonly engineState: Pick<EngineState, "clientOptions">;
  readonly entityBillboards: Pick<
    EntityBillboards,
    "monsterBillboards" | "getMonsterBillboardPitchLockedProxyMesh" | "getMonsterBillboardFlatProxyMesh"
  >;
  readonly movementInput: Pick<MovementInput, "isFpsMode">;
  readonly playerMovement: Pick<PlayerMovement, "playerPos">;
  readonly renderPipeline: Pick<RenderPipeline, "scene">;
  readonly tileRendering: Pick<TileRendering, "tileMap">;
}

type OutlineObject = THREE.Sprite | THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

interface OutlineEntry {
  outline: OutlineObject;
  target: THREE.Object3D;
  map: THREE.Texture;
}

/** Outline thickness in pixels, for a tile of REFERENCE_TILE_SIZE pixels. */
const outlinePaddingPx = 2;
/** Larger tiles get a proportionally thicker outline. */
const REFERENCE_TILE_SIZE = 32;
/** Outline textures kept in memory; the oldest is dropped beyond this. */
const MAX_CACHED_OUTLINE_TEXTURES = 64;
/** Outline brightness pulses between 0.2 and 1.0 at about one beat per second. */
const PULSE_SPEED = 0.006;

/** A white silhouette of an item texture, padded on every side. */
interface OutlineTexture {
  texture: THREE.CanvasTexture;
  /** Outline size divided by sprite size, per axis (always > 1). */
  padRatioX: number;
  padRatioY: number;
  /** Padding as a fraction of the outline texture, per axis. */
  padX: number;
  padY: number;
}

/**
 * In first person, items the player can reach (own square or adjacent, where
 * "Pick Up" works) get a pulsing white outline drawn behind their sprite.
 */
export class LootReachHighlight {
  private readonly entries = new Map<string, OutlineEntry>();
  private readonly outlineTextures = new Map<THREE.Texture, OutlineTexture>();
  private readonly planeGeometry = new THREE.PlaneGeometry(1, 1);

  constructor(private readonly dependencies: LootReachHighlightDependencies) {}

  update(timeMs: number): void {
    const wanted = this.dependencies.movementInput.isFpsMode() ? this.collectReachableLoot() : new Map();
    for (const [key, entry] of this.entries) {
      const target = wanted.get(key);
      if (!target || target !== entry.target || this.resolveMap(target) !== entry.map) {
        this.removeEntry(key);
      }
    }
    const pulse = 0.6 + 0.4 * Math.sin(timeMs * PULSE_SPEED);
    for (const [key, target] of wanted) {
      let entry = this.entries.get(key);
      if (!entry) {
        const created = this.createEntry(target);
        if (!created) continue;
        entry = created;
        this.entries.set(key, entry);
      }
      this.syncOutline(entry, pulse);
    }
  }

  clear(): void {
    for (const key of [...this.entries.keys()]) this.removeEntry(key);
  }

  /** Visible item object (sprite or its FPS proxy) per reachable square. */
  private collectReachableLoot(): Map<string, THREE.Object3D> {
    const result = new Map<string, THREE.Object3D>();
    const { playerPos } = this.dependencies.playerMovement;
    const { monsterBillboards } = this.dependencies.entityBillboards;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const key = `${playerPos.x + dx},${playerPos.y + dy}`;
        const userData = this.dependencies.tileRendering.tileMap.get(key)?.userData;
        if (userData?.isLootLikeCharacter !== true || userData?.isMonsterLikeCharacter === true) continue;
        const sprite = monsterBillboards.get(key);
        if (!sprite) continue;
        const visible = this.resolveVisibleObject(sprite);
        if (visible) result.set(key, visible);
      }
    }
    return result;
  }

  private resolveVisibleObject(sprite: THREE.Sprite): THREE.Object3D | null {
    const pitchProxy = this.dependencies.entityBillboards.getMonsterBillboardPitchLockedProxyMesh(sprite);
    if (pitchProxy?.visible) return pitchProxy;
    const flatProxy = this.dependencies.entityBillboards.getMonsterBillboardFlatProxyMesh(sprite);
    if (flatProxy?.visible) return flatProxy;
    return sprite.visible ? sprite : null;
  }

  private resolveMap(target: THREE.Object3D): THREE.Texture | null {
    const material = (target as THREE.Mesh | THREE.Sprite).material as
      | THREE.SpriteMaterial
      | THREE.MeshBasicMaterial
      | undefined;
    return material?.map ?? null;
  }

  private getOutlineTexture(map: THREE.Texture): OutlineTexture | null {
    const cached = this.outlineTextures.get(map);
    if (cached) return cached;
    const sourceInfo = this.dependencies.billboardShatter.resolveMonsterBillboardTextureSource(map);
    if (!sourceInfo || typeof document === "undefined") return null;
    const { source, width, height } = sourceInfo;
    // Pad in proportion to the texture so thin and large tiles look alike.
    const padX = Math.max(1, Math.round((outlinePaddingPx * width) / REFERENCE_TILE_SIZE));
    const padY = Math.max(1, Math.round((outlinePaddingPx * height) / REFERENCE_TILE_SIZE));
    const canvas = document.createElement("canvas");
    canvas.width = width + padX * 2;
    canvas.height = height + padY * 2;
    const context = canvas.getContext("2d");
    if (!context) return null;
    // Stamp the sprite around itself, then paint the stamp white: a silhouette
    // a few pixels larger than the item.
    for (let oy = -padY; oy <= padY; oy += 1) {
      for (let ox = -padX; ox <= padX; ox += 1) {
        context.drawImage(source, padX + ox, padY + oy, width, height);
      }
    }
    context.globalCompositeOperation = "source-in";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = map.magFilter;
    texture.minFilter = map.minFilter;
    texture.colorSpace = map.colorSpace;
    texture.flipY = map.flipY;
    const created: OutlineTexture = {
      texture,
      padRatioX: canvas.width / width,
      padRatioY: canvas.height / height,
      padX: padX / canvas.width,
      padY: padY / canvas.height,
    };
    this.outlineTextures.set(map, created);
    if (this.outlineTextures.size > MAX_CACHED_OUTLINE_TEXTURES) {
      // Maps keep insertion order, so the first entry is the oldest.
      const [oldestMap, oldest] = this.outlineTextures.entries().next().value!;
      this.outlineTextures.delete(oldestMap);
      oldest.texture.dispose();
    }
    return created;
  }

  private createEntry(target: THREE.Object3D): OutlineEntry | null {
    const map = this.resolveMap(target);
    if (!map) return null;
    const outlineTexture = this.getOutlineTexture(map);
    if (!outlineTexture) return null;
    const isSprite = target instanceof THREE.Sprite;
    const sourceMaterial = (target as THREE.Sprite | THREE.Mesh).material as THREE.Material;
    const outline: OutlineObject = isSprite
      ? new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: outlineTexture.texture,
            transparent: true,
            depthWrite: false,
            depthTest: sourceMaterial.depthTest,
            toneMapped: false,
          }),
        )
      : new THREE.Mesh(
          this.planeGeometry,
          new THREE.MeshBasicMaterial({
            map: outlineTexture.texture,
            transparent: true,
            depthWrite: false,
            depthTest: sourceMaterial.depthTest,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
        );
    outline.frustumCulled = false;
    outline.userData.isLootReachOutline = true;
    this.dependencies.renderPipeline.scene.add(outline);
    return { outline, target, map };
  }

  private syncOutline(entry: OutlineEntry, pulse: number): void {
    const { outline, target } = entry;
    const outlineTexture = this.outlineTextures.get(entry.map);
    if (!outlineTexture) return;
    outline.visible = target.visible;
    outline.position.copy(target.position);
    outline.quaternion.copy(target.quaternion);
    outline.scale.set(
      target.scale.x * outlineTexture.padRatioX,
      target.scale.y * outlineTexture.padRatioY,
      target.scale.z,
    );
    outline.renderOrder = target.renderOrder - 0.01;
    if (outline instanceof THREE.Sprite && target instanceof THREE.Sprite) {
      // Keep the sprite's anchor (e.g. its feet) at the same place.
      outline.center.set(
        outlineTexture.padX + target.center.x * (1 - 2 * outlineTexture.padX),
        outlineTexture.padY + target.center.y * (1 - 2 * outlineTexture.padY),
      );
    }
    (outline.material as THREE.SpriteMaterial | THREE.MeshBasicMaterial).opacity = pulse;
  }

  private removeEntry(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.dependencies.renderPipeline.scene.remove(entry.outline);
    (entry.outline.material as THREE.Material).dispose();
    this.entries.delete(key);
  }
}
