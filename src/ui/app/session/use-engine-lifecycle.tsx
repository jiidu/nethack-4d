import {
  useEffect, useRef
} from "react";
import {
  Nethack3DEngine
} from "../../../game";
import type { CharacterCreationConfig, Nh3dClientOptions, Nethack3DEngineUIAdapter, Nethack3DEngineController } from "../../../game/ui-types";
import {
  registerDebugHelpers
} from "../../../app";
import type * as React from "react";

export interface UseEngineLifecycleDependencies {
  readonly canvasRootRef: React.MutableRefObject<HTMLDivElement | null>;
  readonly characterCreationConfig: CharacterCreationConfig | null;
  readonly adapter: Nethack3DEngineUIAdapter;
  readonly clientOptions: Nh3dClientOptions;
  readonly setEngineController: (controller: Nethack3DEngineController | null) => void;
}

/** Creates and disposes the game engine for the selected character. */
export function useEngineLifecycle(dependencies: UseEngineLifecycleDependencies) {
  const {
    canvasRootRef,
    characterCreationConfig,
    adapter,
    clientOptions,
    setEngineController,
  } = dependencies;

  const live = useRef<{ engine: Nethack3DEngine; config: CharacterCreationConfig | null } | null>(null);
  useEffect(() => () => {
    live.current?.engine.dispose();
    live.current = null;
    setEngineController(null);
  }, [adapter, setEngineController]);

  useEffect(() => {
    if (!canvasRootRef.current) return;
    if (live.current?.config === characterCreationConfig) return;
    live.current?.engine.dispose();
    live.current = null;
    setEngineController(null);
    if (!characterCreationConfig) return;
    const engine = new Nethack3DEngine({
      mountElement: canvasRootRef.current,
      uiAdapter: adapter,
      characterCreationConfig: characterCreationConfig,
      clientOptions,
    });
    live.current = { engine, config: characterCreationConfig };
    setEngineController(engine);
    registerDebugHelpers(engine);
  }, [adapter, characterCreationConfig, setEngineController]);

}
