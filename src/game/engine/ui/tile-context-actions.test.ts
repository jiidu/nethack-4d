import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  TileContextActions,
  type TileContextActionsDependencies,
} from "./tile-context-actions";

function fixture() {
  const selfTile = new THREE.Mesh();
  selfTile.userData.isLootLikeCharacter = true;
  const rayTile = new THREE.Mesh();
  const crosshairTile = new THREE.Mesh();
  const setFpsCrosshairContext = vi.fn();
  const sendInput = vi.fn();
  const sendMouseInput = vi.fn();
  const dependencies = {
    aimHighlights: {},
    camera: { getFpsAimDirectionFromCamera: vi.fn(() => ({ dx: 1, dy: 0, input: "l" })) },
    controllerGameplay: {},
    darkCorridorInference: { getKnownTerrainSnapshotForInferenceAtKey: vi.fn(() => null), isPetKnownAtKeyForDarkCorridorInference: vi.fn(() => false) },
    directionPrompts: { isInDirectionQuestion: false },
    engineMessages: { logClickLookTileDebug: vi.fn() },
    engineState: { session: {}, uiAdapter: { setFpsCrosshairContext } },
    entityBillboards: { monsterBillboards: new Map() },
    extendedCommands: { metaCommandModeActive: false },
    inputCommands: {
      clearAutomaticGlancePendingState: vi.fn(),
      contextualGlanceProbePrefix: "__CTX_GLANCE_PROBE__",
      executeExtendedCommand: vi.fn(),
      executeQuickAction: vi.fn(),
      sendFightDirectionalInput: vi.fn(),
      sendInput,
      sendInputSequence: vi.fn(),
      sendMouseInput,
      shouldUseLegacyTileContextLookProbe: vi.fn(() => false),
      skipNextMobileFpsClickLookPromptMessage: false,
    },
    levelTerrainCache: { parseTileStateSignature: vi.fn() },
    movementInput: { isFpsMode: vi.fn(() => true), shouldUseFpsSelfTileDirectionTarget: vi.fn(() => false) },
    playerMovement: { playerPos: { x: 4, y: 6 } },
    pointerLock: { syncFpsPointerLockForUiState: vi.fn() },
    pointerTargeting: {
      getTilePositionFromClientCoordinates: vi.fn(),
      getTileUnderFpsCrosshair: vi.fn(() => ({ key: "9,9", x: 9, y: 9, mesh: crosshairTile })),
    },
    positionSelection: { isFpsFarLookViewActive: vi.fn(() => false), positionInputModeActive: false },
    promptDialogs: {
      currentInventory: [] as { text: string }[],
      isAnyModalVisible: vi.fn(() => false),
      isInfoDialogOpen: vi.fn(() => false),
      isInventoryDialogOpen: vi.fn(() => false),
      isTextInputActive: false,
    },
    questionMenus: { isInQuestion: false },
    renderPipeline: { renderer: {} },
    terminalRendering: { resolveSlashEmTerminalCmapIndex: vi.fn(), terminalRenderOptionStates: {} },
    tileFaceTextureRotationDebug: { cycleRotation: vi.fn(), isEnabled: vi.fn(() => false) },
    tileRendering: { tileMap: new Map([["4,6", selfTile], ["7,6", rayTile], ["9,9", crosshairTile]]) },
    tileUpdates: { tileStateCache: new Map() },
    tilesetAssets: { getWorldTileScaleX: vi.fn(() => 1), resolveRuntimeVersion: vi.fn(), shouldUseVultureTiles: vi.fn(() => false) },
    worldClassification: { isLootLikeBehavior: vi.fn(() => false), isMonsterLikeBehavior: vi.fn(() => false) },
  } as unknown as TileContextActionsDependencies;
  return {
    context: new TileContextActions(dependencies),
    dependencies,
    sendInput,
    sendMouseInput,
    setFpsCrosshairContext,
  };
}

describe("FPS context target", () => {
  it("keeps an explicit ray target through updates and probes instead of following the head crosshair", () => {
    const f = fixture();

    f.context.openFpsCrosshairContextMenu({ x: 4, y: 6 });
    f.context.updateFpsCrosshairContextMenu();

    expect(f.dependencies.pointerTargeting.getTileUnderFpsCrosshair).not.toHaveBeenCalled();
    expect(f.context.activeContextActionTile).toEqual({ x: 4, y: 6 });
    expect(f.sendInput).toHaveBeenCalledExactlyOnceWith(":", { keepContextMenuOpen: true });
    expect(f.sendMouseInput).not.toHaveBeenCalled();
    expect(f.setFpsCrosshairContext).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tileX: 4,
        tileY: 6,
        actions: expect.arrayContaining([expect.objectContaining({ id: "eat" })]),
      }),
    );
  });

  it("probes a remote explicit ray target, then restores desktop crosshair targeting after close", () => {
    const f = fixture();

    f.context.openFpsCrosshairContextMenu({ x: 7, y: 6 });

    expect(f.context.activeContextActionTile).toEqual({ x: 7, y: 6 });
    expect(f.dependencies.pointerTargeting.getTileUnderFpsCrosshair).not.toHaveBeenCalled();
    expect(f.sendMouseInput).toHaveBeenCalledExactlyOnceWith(7, 6, 0, {
      keepContextMenuOpen: true,
    });
    f.context.closeFpsCrosshairContextMenu(false);
    f.context.openFpsCrosshairContextMenu();

    expect(f.dependencies.pointerTargeting.getTileUnderFpsCrosshair).toHaveBeenCalledOnce();
    expect(f.context.activeContextActionTile).toEqual({ x: 9, y: 9 });
  });
});

describe("FPS left-click attack", () => {
  it("attacks an adjacent monster but never a pet", () => {
    const f = fixture();
    expect(f.context.tryRunFpsMeleePrimaryClickAction()).toBe(false);
    f.dependencies.entityBillboards.monsterBillboards.set("5,6", new THREE.Sprite());
    expect(f.context.tryRunFpsMeleePrimaryClickAction()).toBe(true);
    expect(f.sendInput).toHaveBeenCalledExactlyOnceWith("l");
    vi.mocked(f.dependencies.darkCorridorInference.isPetKnownAtKeyForDarkCorridorInference).mockReturnValue(true);
    expect(f.context.tryRunFpsMeleePrimaryClickAction()).toBe(true);
    expect(f.sendInput).toHaveBeenCalledOnce();
  });

  it("fires at a distant monster only when ammunition is readied", () => {
    const f = fixture();
    f.dependencies.entityBillboards.monsterBillboards.set("9,9", new THREE.Sprite());
    f.context.runFpsAttackPrimaryClickAction();
    expect(f.dependencies.inputCommands.executeExtendedCommand).not.toHaveBeenCalled();
    expect(f.dependencies.inputCommands.sendFightDirectionalInput).toHaveBeenCalledOnce();
    f.dependencies.promptDialogs.currentInventory.push({ text: "12 +0 daggers (in quiver)" });
    f.context.runFpsAttackPrimaryClickAction();
    expect(f.dependencies.inputCommands.executeExtendedCommand).toHaveBeenCalledExactlyOnceWith("fire", true, true);
  });
});

describe("FPS left-click on items", () => {
  it("opens the action menu for an item under the crosshair or next to the player", () => {
    const f = fixture();
    const openMenu = vi.spyOn(f.context, "openFpsCrosshairContextMenu").mockImplementation(() => {});
    expect(f.context.tryOpenFpsLootContextMenuOnPrimaryClick()).toBe(false);

    const crosshairItem = f.dependencies.tileRendering.tileMap.get("9,9")!;
    crosshairItem.userData.isLootLikeCharacter = true;
    expect(f.context.tryOpenFpsLootContextMenuOnPrimaryClick()).toBe(true);
    expect(openMenu).toHaveBeenLastCalledWith();

    crosshairItem.userData.isLootLikeCharacter = false;
    const adjacentChest = new THREE.Mesh();
    adjacentChest.userData.isLootLikeCharacter = true;
    f.dependencies.tileRendering.tileMap.set("5,6", adjacentChest);
    expect(f.context.tryOpenFpsLootContextMenuOnPrimaryClick()).toBe(true);
    expect(openMenu).toHaveBeenLastCalledWith({ x: 5, y: 6 });
  });

  it("leaves monsters standing on items and the player's own tile to the attack", () => {
    const f = fixture();
    const openMenu = vi.spyOn(f.context, "openFpsCrosshairContextMenu").mockImplementation(() => {});
    vi.mocked(f.dependencies.pointerTargeting.getTileUnderFpsCrosshair).mockReturnValue({
      key: "4,6", x: 4, y: 6, mesh: f.dependencies.tileRendering.tileMap.get("4,6")!,
    } as never);
    const monsterOnItem = new THREE.Mesh();
    monsterOnItem.userData.isMonsterLikeCharacter = true;
    f.dependencies.tileRendering.tileMap.set("5,6", monsterOnItem);
    f.dependencies.entityBillboards.monsterBillboards.set("5,6", new THREE.Sprite());
    expect(f.context.tryOpenFpsLootContextMenuOnPrimaryClick()).toBe(false);
    expect(openMenu).not.toHaveBeenCalled();
  });

  it("treats a standing item sprite as an item, not a monster", () => {
    const f = fixture();
    const openMenu = vi.spyOn(f.context, "openFpsCrosshairContextMenu").mockImplementation(() => {});
    const chest = new THREE.Mesh();
    chest.userData.isLootLikeCharacter = true;
    f.dependencies.tileRendering.tileMap.set("5,6", chest);
    f.dependencies.entityBillboards.monsterBillboards.set("5,6", new THREE.Sprite());
    expect(f.context.tryRunFpsMeleePrimaryClickAction()).toBe(false);
    expect(f.context.tryOpenFpsLootContextMenuOnPrimaryClick()).toBe(true);
    expect(openMenu).toHaveBeenLastCalledWith({ x: 5, y: 6 });
  });

  it("offers Pick Up, Loot and stairs on an adjacent square as step-then-act", () => {
    const f = fixture();
    (f.dependencies.movementInput as unknown as Record<string, unknown>).getDirectionInputFromMapDelta =
      vi.fn((dx: number, dy: number) => (dx === 1 && dy === 0 ? "l" : null));
    const chest = new THREE.Mesh();
    chest.userData.isLootLikeCharacter = true;
    const itemActions = f.context.getFpsCrosshairActionsForTile("5,6", chest);
    expect(itemActions).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "contextual", label: "Pick Up", value: "step:l:pickup" }),
      expect.objectContaining({ kind: "contextual", label: "Loot", value: "step:l:loot" }),
    ]));
    const stairs = new THREE.Mesh();
    stairs.userData.materialKind = "stairs_down";
    const stairActions = f.context.getFpsCrosshairActionsForTile("5,6", stairs);
    expect(stairActions).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "contextual", value: "step:l:descend" }),
    ]));
    const farChest = f.context.getFpsCrosshairActionsForTile("8,6", chest);
    expect(farChest.some((action) => action.label === "Pick Up")).toBe(false);
  });

  it("offers Quaff and Dip at an adjacent fountain as step-then-act", () => {
    const f = fixture();
    (f.dependencies.movementInput as unknown as Record<string, unknown>).getDirectionInputFromMapDelta =
      vi.fn((dx: number, dy: number) => (dx === 1 && dy === 0 ? "l" : null));
    const fountain = new THREE.Mesh();
    fountain.userData.materialKind = "fountain";
    const actions = f.context.getFpsCrosshairActionsForTile("5,6", fountain, "water", "a fountain");
    expect(actions).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "contextual", label: "Quaff", value: "step:l:quaff" }),
      expect.objectContaining({ kind: "contextual", label: "Dip", value: "step:l:dip" }),
    ]));
    expect(actions.some((action) => action.kind === "quick" && action.id === "quaff")).toBe(false);
    const throne = new THREE.Mesh();
    throne.userData.materialKind = "feature";
    const throneActions = f.context.getFpsCrosshairActionsForTile("5,6", throne, "feature", "an opulent throne");
    expect(throneActions).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "contextual", label: "Sit", value: "step:l:sit" }),
    ]));
  });
});
