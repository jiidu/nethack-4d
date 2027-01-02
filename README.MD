# NetHack 4D

**NetHack where the fourth dimension is time.**

NetHack 4D is a project to build a real-time, tileless version of NetHack that stays true to the original in every other respect. Turns give way to continuous time and the grid to free movement, while the monsters, items, roles and dungeons remain the ones NetHack players know.

The aim is to bring NetHack's exciting world and story into a faster, more approachable form.

**[Play in your browser](https://jiidu.github.io/nethack-4d/)**

![A dungeon corridor in first person, with a monster and a chest ahead](docs/promo-screenshot.png)

More games by me: [Jiidu's Workshop](https://jiidu.github.io/workshop/#games).

## Project Status

This is an early work in progress. The game is still turn-based and uses a grid.

- [ ] Real-time play on the existing grid
- [ ] Continuous time in the game engine
- [ ] Free, tileless movement

## Supported Platforms

Desktop computers (Linux, Windows and macOS) are the priority during development. Other platforms, such as Android and mobile browsers, may still work but are not actively tested.

## About NetHack

[NetHack](https://www.nethack.org/) is a single-player dungeon exploration game, one of the oldest and best-known roguelikes. The player picks a role, such as Valkyrie, Wizard or Samurai, along with a race and alignment, and descends through the randomly generated levels of the Dungeons of Doom. The goal is to find the Amulet of Yendor in the depths of Gehennom, carry it back up and offer it to their god to ascend to demigodhood.

The game is known for its depth. Almost every item, monster and dungeon feature can interact with the others, and the game anticipates a remarkable number of unusual player actions, which gave rise to the community saying "The DevTeam thinks of everything." Death is permanent: a fallen character cannot be restored, and every game starts over with a new dungeon.

In its original form NetHack is played in a text terminal. The map is drawn with ASCII characters: `@` is the player, letters are monsters, and symbols such as `#`, `.` and `+` mark corridors, floors and doors. Tile-based graphical interfaces arrived later, but the terminal remains the classic way to play.

### History

- **Rogue (1980):** Michael Toy, Glenn Wichman and Ken Arnold created Rogue, which gave the whole genre its name.
- **Hack (1982):** Jay Fenlason and fellow students wrote Hack, inspired by Rogue. Andries Brouwer later expanded it considerably and distributed it over Usenet.
- **NetHack 1.0 (1987):** Mike Stephenson, Izchak Miller and Janet Walz released NetHack, based on Hack. The "Net" in the name refers to development over the internet: contributors around the world collaborated through Usenet. The group became known as the NetHack DevTeam.
- **NetHack 3.x:** The 3.0 series (1989) brought the game its familiar shape. Version 3.4.3 (2003) stayed current for over a decade and became the version many players learned on. Version 3.6.0 (2015) restarted active development, and 3.6.7 (2023) is the final 3.6 release.
- **Open source and variants:** NetHack has always been distributed as source code under the NetHack General Public License. That has produced many variants, such as SLASH'EM, which adds roles, monsters and items.

The shopkeeper Izchak in the Minetown lighting shop is named in memory of Izchak Miller, one of NetHack's original developers.

NetHack 4D runs the real NetHack game: the start menu offers NetHack 3.6.7 and SLASH'EM. NetHack 5.0 support is still in the code but hidden from the menu for now, while development focuses on 3.6.7.

## Credits and Origins

NetHack 4D is made by [JP Hakoluoto](https://github.com/jiidu). It is a fork of [NetHack 3D](https://github.com/JamesIV4/nethack-3d) by JamesIV4. It is an unofficial fan project and is not affiliated with the NetHack DevTeam or the NetHack 4 variant.

## Run Locally

1. `npm i`
2. `npm run dev`
3. Open `http://localhost:5173/`

## Scripts

### Development and Checks

- `npm run dev` - Start Vite dev server.
- `npm run check:tsc` - Check TypeScript and subsystem contracts without building.
- `npm test` - Run regression tests, including engine input, world state, and rendering resources.
- `npm run build` - Build production bundles.
- `npm run build:electron` - Build bundles with Electron-safe relative asset paths.
- `npm run ensure:rollup-native` - Manually repair a missing Rollup native optional dependency on the build machine. Normal build/dev commands rely on the dependencies installed by npm and do not run this repair check.
- `npm run preview` - Preview production build locally.

### Desktop Packages

- `npm run electron:dev` - Run Electron against the Vite dev server.
- `npm run electron:pack:mac` - Build an unpacked macOS app bundle to `release/` for local testing.
- `npm run electron:dist:mac` - Build a macOS DMG to `release/` (pass `-- --universal` to produce a universal macOS build).
- `npm run electron:dist:win` - Build and package a Windows NSIS `.exe` installer (x64) to `release/`.
- `npm run electron:dist:win:portable` - Build and package a portable Windows `.exe` for x64 to `release/`.
- `npm run electron:dist:linux:appimage` - Build and package a Linux AppImage (x64) to `release/` (uses WSL automatically on Windows, stages Linux runtime deps, and includes Linux icon assets).
- `npm run electron:dist:all` - Build Electron assets once, then package the Windows x64 setup and portable executables, and Linux AppImage back to back.
- `npm run electron:dist:all:parallel` - Same as above, but packages Windows and Linux at the same time after the shared Electron build.

On Windows, AppImage packaging builds the web assets with Windows Node, then syncs the packaging inputs to `~/.cache/nethack3d/appimage/<checkout-id>/` inside WSL. Linux dependencies and packaging intermediates stay there; only finished artifacts and build diagnostics are copied back to `release/`. WSL needs Linux Node/npm, `rsync`, and `libcups.so.2`. The first run installs dependencies; subsequent runs reuse them until package metadata, `.npmrc`, or the Linux Node version changes. Each stage prints its elapsed time.

Set `NH3D_SKIP_ELECTRON_BUILD=1` only when `dist/` already contains a current Electron build. `NH3D_ELECTRON_OUTPUT_DIR` changes the Windows artifact destination. The combined release scripts retain their shared-build and parallel packaging behavior. `NH3D_APPIMAGE_PREPARE_ONLY=1` stages the current build and dependencies; `NH3D_APPIMAGE_SKIP_PREPARE=1` packages that existing staged snapshot. An interrupted process may leave a workspace `lock` directory; remove that empty directory only after confirming no AppImage build is running.

### Android Packages

- `npm run android:add` - Create the native Android project with Capacitor (run once).
- `npm run android:sync` - Build web assets and sync them into the Android project.
- `npm run android:release` - Build web assets, sync Android, and create a signed release APK without opening Android Studio. Output: `release/NetHack 3D <version> Android.apk`.
- `npm run android:open` - Open the Android project in Android Studio.
- `npm run android:sync` followed by `npx cap run android` - Build and sync web assets, then run on a connected Android device/emulator.

### Game Data Updates

- `npm run glyphs:generate` - Regenerate glyph catalog from runtime artifacts.
- `npm run glyphs:check` - Verify checked-in glyph catalog is up to date.

### Android release signing

Once, copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your existing release keystore path, alias, and passwords. Use the same key used for previous releases so installed apps can be updated. The local properties file and `.jks`/`.keystore` files are ignored by Git. Use forward slashes for Windows paths; relative keystore paths resolve from `android/`.

Then run `npm run android:release`. Java and the Android SDK must be installed; the script detects Android Studio's bundled Java and default SDK without opening the IDE. `npm run android:release -- --check` checks prerequisites and the signing configuration without building (passwords are checked during signing). For automation, `NH3D_ANDROID_STORE_FILE`, `NH3D_ANDROID_STORE_PASSWORD`, `NH3D_ANDROID_KEY_ALIAS`, and `NH3D_ANDROID_KEY_PASSWORD` override the corresponding properties.

## Architecture

[src/main.tsx](src/main.tsx) mounts [App.tsx](src/ui/App.tsx). The [React UI feature modules](src/ui/README.md) own startup, dialogs, client options and interaction state; the app composition wires them to the engine and UI adapter. [Nethack3DEngine.ts](src/game/Nethack3DEngine.ts) coordinates startup, runtime events, frame updates, options, and disposal, and preserves the public controller API used by the UI.

Rendering, input, camera, world presentation, menus, audio, and diagnostics live in focused classes under [src/game/engine/](src/game/engine/README.md). Each subsystem owns its state and declares the specific members it uses from neighboring systems. NetHack's authoritative game state and rules continue to run in WASM inside the worker.

[LocalNetHackRuntime.ts](src/runtime/LocalNetHackRuntime.ts) coordinates the worker-facing API, callback dispatch, startup and shutdown. Its [runtime subsystems](src/runtime/local/README.md) own input waits, menus, map and status caches, callback decoding, and persistence, with explicit dependencies assembled before WASM starts.

```mermaid
flowchart LR
  UI[React UI] -->|controller calls| Engine[Engine coordinator]
  Engine --> Systems[Engine subsystems]
  Systems -->|commands| Bridge[WorkerRuntimeBridge]
  Bridge --> Runtime[LocalNetHackRuntime coordinator]
  Runtime --> RuntimeSystems[Runtime subsystems]
  RuntimeSystems <--> WASM[NetHack WASM]
  Runtime -->|runtime events| Bridge
  Bridge -->|runtime events| Engine
  Engine -->|UI adapter and store| UI
  Systems -->|UI adapter and store| UI
```

| Area                                                  | Entry point                                                                                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Engine composition and dependencies                   | [create-engine-systems.ts](src/game/engine/create-engine-systems.ts)                                                                   |
| Rendering and visual effects                          | [rendering/](src/game/engine/rendering/), [effects/](src/game/engine/effects/)                                                         |
| Commands, devices, and camera                         | [input/](src/game/engine/input/), [camera/](src/game/engine/camera/)                                                                   |
| Terrain caches, tile updates, and entity movement     | [world/](src/game/engine/world/)                                                                                                       |
| Menus, minimap, and status presentation               | [ui/](src/game/engine/ui/)                                                                                                             |
| Sound, haptics, and developer panels                  | [audio/](src/game/engine/audio/), [diagnostics/](src/game/engine/diagnostics/)                                                         |
| React state bridge                                    | [engineUiAdapter.ts](src/state/engineUiAdapter.ts), [gameStore.ts](src/state/gameStore.ts)                                             |
| Worker transport and host                             | [WorkerRuntimeBridge.ts](src/runtime/WorkerRuntimeBridge.ts), [runtime-worker.ts](src/runtime/runtime-worker.ts)                       |
| Runtime API and subsystem assembly                    | [LocalNetHackRuntime.ts](src/runtime/LocalNetHackRuntime.ts), [create-runtime-systems.ts](src/runtime/local/create-runtime-systems.ts) |
| NetHack callbacks, input waits, state and persistence | [Runtime ownership guide](src/runtime/local/README.md), [RuntimeInputBroker.ts](src/runtime/input/RuntimeInputBroker.ts)               |
| Glyph classification and fallback catalogs            | [glyphs/](src/game/glyphs/)                                                                                                            |
| Browser debug helpers                                 | [app.ts](src/app.ts)                                                                                                                   |

For task-to-file maps and ownership rules, start with the [engine guide](src/game/engine/README.md), [runtime guide](src/runtime/local/README.md), and [React UI guide](src/ui/README.md). The [world/runtime flow guide](docs/engine-world-runtime.md) covers map updates, under-player items, level transitions, and movement. Contributor and agent references include the [project structure](.agents/rules/project-structure.md), [code hotspots](.agents/rules/logic-hotspots.md), [movement and input flow](.agents/rules/movement-flow.md), and [WASM pointer troubleshooting](docs/pointer-abi-troubleshooting.md).

## Credits

- NetHack 3.6.7 to 5.0 tile-order translation logic is adapted from [`horlogeislux/tileto370`](https://github.com/horlogeislux/tileto370) (MIT License).

## License

This repository has no single license that covers all of it:

- **NetHack** and its variants are under the [NetHack General Public License](imported/nethack-3.6.7/dat/license).
- **The 3D client** comes from [NetHack 3D](https://github.com/JamesIV4/nethack-3d) by JamesIV4. Its `package.json` says ISC, but the project has no license file.

## GitHub Pages Deploy

1. Push this repo to GitHub.
2. In repository settings, go to `Settings > Pages`.
3. Set `Source` to `GitHub Actions`.
4. Ensure your deploy branch matches `.github/workflows/deploy-gh-pages.yml` (`main` by default).
5. Push to `main` (or run the workflow manually).

The workflow builds with Vite and deploys the `dist/` folder.

## GitHub Actions Desktop Builds

- `.github/workflows/build-macos-electron.yml` builds the macOS Electron app on `macos-latest`.
- Manual runs upload the generated DMG as a workflow artifact and will also publish it when a matching release tag already exists.
- Tag pushes like `1.2.2` also upload the macOS DMG to the matching GitHub Release.
