import { useEffect } from "react";
import { backgroundMusic } from "../../../audio/medieval-music";
import {
  t
} from "../shared/translations";
import {
  nh3dBuildLabel,
  nh3dBuildLabelDebugEnableClickCount
} from "../shared/build-info";

export interface StartupBackdropProps {
  startupMenuVisible: boolean;
  musicEnabled: boolean;
  startupBuildLabelClickCount: number;
  handleStartupBuildLabelClick: () => void;
  startupBuildLabelToastVisible: boolean;
  isDebugSessionLogsLinkVisible: boolean;
  openDebugSessionLogsDialog: () => void;
}

export function StartupBackdrop({
  startupMenuVisible,
  musicEnabled,
  startupBuildLabelClickCount,
  handleStartupBuildLabelClick,
  startupBuildLabelToastVisible,
  isDebugSessionLogsLinkVisible,
  openDebugSessionLogsDialog,
}: StartupBackdropProps) {
  // Title music on the start menus; occasional tunes with silences in play.
  useEffect(() => {
    backgroundMusic.setMode(!musicEnabled ? "off" : startupMenuVisible ? "title" : "game");
  }, [musicEnabled, startupMenuVisible]);

  return (
    startupMenuVisible ? (
      <>
        <button
          aria-label={t.debugLogs.buildLabelAria(
            nh3dBuildLabel,
            startupBuildLabelClickCount,
            nh3dBuildLabelDebugEnableClickCount,
          )}
          className="nh3d-startup-build-label"
          onClick={handleStartupBuildLabelClick}
          type="button"
        >
          {nh3dBuildLabel}
        </button>
        {startupBuildLabelToastVisible ? (
          <div aria-live="polite" className="nh3d-startup-build-label-toast">
            {t.debugLogs.enabledToast}
          </div>
        ) : null}
        {isDebugSessionLogsLinkVisible ? (
          <button
            className={`nh3d-startup-build-label-link${startupBuildLabelToastVisible ? " is-offset" : ""
              }`}
            onClick={openDebugSessionLogsDialog}
            type="button"
          >
            {t.debugLogs.openLink}
          </button>
        ) : null}
      </>
    ) : (
      // Keep the version visible during play too, without catching input.
      <div aria-hidden="true" className="nh3d-build-version-label">
        {nh3dBuildLabel}
      </div>
    )
  );
}
