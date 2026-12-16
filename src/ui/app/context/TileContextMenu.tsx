import {
  type CSSProperties
} from "react";
import type { FpsCrosshairContextState, FpsContextAction } from "../../../game/ui-types";
import AnimatedDialog from "../../modals/AnimatedDialog";
import type * as React from "react";
import type { CustomAction } from "../actions/action-catalog";
import { actionCatalog } from "../actions/action-catalog";
import { mobileActions } from "../menus/mobile-actions";
import { t } from "../shared/translations";

export interface TileContextMenuProps {
  isFpsPlayMode: boolean;
  fpsCrosshairContextRenderState: FpsCrosshairContextState | null;
  tileContextMenuRenderPosition: { x: number; y: number; } | null;
  fpsCrosshairContext: FpsCrosshairContextState | null;
  fpsCrosshairContextMenuRef: React.MutableRefObject<HTMLDivElement | null>;
  fpsContextTitleScroll: { containerRef: React.MutableRefObject<HTMLDivElement | null>; primaryTextRef: React.MutableRefObject<HTMLSpanElement | null>; shouldScroll: boolean; style: React.CSSProperties | undefined; };
  fpsContextTitleAnimationKey: string;
  fpsContextTitle: string;
  runFpsCrosshairContextAction: (action: FpsContextAction) => void;
  actionCommandNames: string[];
  openCharacterDialog: () => void;
  openInventoryDialog: () => void;
}

/** Everything the player can do that the target-specific buttons do not already offer. */
export function listAllActions(
  commandNames: readonly string[],
  contextual: readonly FpsContextAction[],
): CustomAction[] {
  const seen = new Set(contextual.map((action) => action.value));
  // Everyday commands come first; the long tail stays alphabetical below them.
  const common = new Set(mobileActions.map((action) => action.value));
  const catalog = actionCatalog(commandNames);
  const ordered = [
    ...catalog.filter((action) => action.kind !== "extended" || common.has(action.value)),
    ...catalog.filter((action) => action.kind === "extended" && !common.has(action.value)),
  ];
  return ordered.filter((action) => {
    // "Extended" only opens a command picker, which this list already is.
    if (action.value === "extended") {
      return false;
    }
    if (action.kind === "ui" && action.value !== "character" && action.value !== "inventory") {
      return false;
    }
    if (seen.has(action.value)) {
      return false;
    }
    seen.add(action.value);
    return true;
  });
}

export function TileContextMenu({
  isFpsPlayMode,
  fpsCrosshairContextRenderState,
  tileContextMenuRenderPosition,
  fpsCrosshairContext,
  fpsCrosshairContextMenuRef,
  fpsContextTitleScroll,
  fpsContextTitleAnimationKey,
  fpsContextTitle,
  runFpsCrosshairContextAction,
  actionCommandNames,
  openCharacterDialog,
  openInventoryDialog,
}: TileContextMenuProps) {
  const runCatalogAction = (action: CustomAction): void => {
    if (action.kind !== "ui") {
      runFpsCrosshairContextAction({ ...action, kind: action.kind });
    } else if (action.value === "character") {
      openCharacterDialog();
    } else {
      openInventoryDialog();
    }
  };
  return (
    <AnimatedDialog
      className={`nh3d-context-menu ${isFpsPlayMode &&
        fpsCrosshairContextRenderState?.autoDirectionFromFpsAim !== false &&
        tileContextMenuRenderPosition === null
        ? "nh3d-fps-crosshair-context"
        : "nh3d-tile-context-menu"
        }`}
      open={Boolean(fpsCrosshairContext)}
      ref={fpsCrosshairContextMenuRef}
      style={
        tileContextMenuRenderPosition
          ? {
            left: `${tileContextMenuRenderPosition.x}px`,
            top: `${tileContextMenuRenderPosition.y}px`,
          }
          : undefined
      }
    >
      {fpsCrosshairContextRenderState ? (
        <>
          <div
            className={`nh3d-context-menu-title${fpsContextTitleScroll.shouldScroll
              ? " nh3d-context-menu-title-scroll"
              : ""
              }`}
            ref={fpsContextTitleScroll.containerRef}
            style={fpsContextTitleScroll.style}
          >
            {fpsContextTitleScroll.shouldScroll ? (
              <span
                className="nh3d-context-menu-title-scroll-track"
                key={fpsContextTitleAnimationKey}
              >
                <span ref={fpsContextTitleScroll.primaryTextRef}>
                  {fpsContextTitle}
                </span>
                <span aria-hidden="true">{fpsContextTitle}</span>
              </span>
            ) : (
              <span
                className="nh3d-context-menu-title-text"
                ref={fpsContextTitleScroll.primaryTextRef}
              >
                {fpsContextTitle}
              </span>
            )}
          </div>
          <div className="nh3d-context-menu-actions">
            {fpsCrosshairContextRenderState.actions.map((action) => (
              <button
                className="nh3d-context-menu-button"
                key={`crosshair-${action.kind}-${action.id}-${action.value}`}
                onClick={() => runFpsCrosshairContextAction(action)}
                type="button"
              >
                {action.label}
              </button>
            ))}
          </div>
          <div className="nh3d-context-menu-section-title">
            {t.dialogs.mobileActions.actions}
          </div>
          <div className="nh3d-context-menu-actions nh3d-context-menu-all-actions">
            {listAllActions(
              actionCommandNames,
              fpsCrosshairContextRenderState.actions,
            ).map((action) => (
              <button
                className="nh3d-context-menu-button"
                key={`all-${action.id}`}
                onClick={() => runCatalogAction(action)}
                title={action.label}
                type="button"
              >
                {action.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </AnimatedDialog>
  );
}
