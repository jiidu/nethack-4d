# NetHack 4D

**NetHack where the fourth dimension is time.**

NetHack 4D is a project to build a real-time, tileless version of NetHack that stays true to the original in every other respect. Turns give way to continuous time and the grid to free movement, while the monsters, items, roles and dungeons remain the ones NetHack players know.

The aim is to bring NetHack's exciting world and story into a faster, more approachable form.

**[Play in your browser](https://jiidu.github.io/nethack-4d/)**

## Project Status

This is an early work in progress. The game currently plays like NetHack 3D, the project it is built on: it is still turn-based and uses a grid.

- [ ] Real-time play on the existing grid
- [ ] Continuous time in the game engine
- [ ] Free, tileless movement

## Supported Platforms

Desktop computers (Linux, Windows and macOS) are the priority during development. Other platforms inherited from NetHack 3D, such as Android and mobile browsers, may still work but are not actively tested.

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

NetHack 4D is a fork of [NetHack 3D](https://github.com/JamesIV4/nethack-3d) by JamesIV4, which provides the 3D client, interface and engine integration. It is an unofficial fan project and is not affiliated with the NetHack DevTeam or the NetHack 4 variant.

The rest of this README comes from NetHack 3D and describes the features this project inherits. Its download links and release notes refer to NetHack 3D.

---

## About NetHack 3D

Classic NetHack, presented as an interactive 3D dungeon. Play from above, step inside in first person, or use an authentic terminal view. The original NetHack game rules and depth are preserved.

**[Play NetHack 3D in your browser](https://jamesiv4.github.io/nethack-3d/) · [Download NetHack 3D](https://github.com/JamesIV4/nethack-3d/releases/latest)**

[Ways to play](#ways-to-play) · [Features](#features) · [Screenshots](#screenshots) · [Run locally](#run-locally)

[Privacy Policy](https://jamesiv4.github.io/nethack-3d/privacy.html)

## New in 1.6.0

Up to **40% better GPU performance**, customizable hotbars, and two new tilesets headline this release. DuskHack and Geoduck join the built-in artwork, and NetHack 5 players can start without possessions in **Pauper Mode**. Greatly improved communcation between the internal NetHack builds and the 3D client, allowing for smoother, more responsive gameplay. Sounds now preload during loading, alongside improvements to inventory prompts, terrain updates, and Vulture rendering.

## Get the Game

### Windows, macOS and Android

Choose your platform's package from the [Releases page](https://github.com/JamesIV4/nethack-3d/releases/latest). Windows builds include an x64 installer and portable app; the legacy 32-bit portable package is no longer produced.

Note: The macOS desktop build is packaged as an unsigned DMG from GitHub Actions.
On first launch, macOS may ask you to right-click the app and choose `Open`.

### iPhone and iPad

On iPhone/iPad, open the play link in Safari, tap the Share button, then tap `Add to Home Screen`.
Launch it from your Home Screen for a web app fullscreen experience.

### Steam Deck (SteamOS) / Linux AppImage

1. [Download the latest Linux release](https://github.com/JamesIV4/nethack-3d/releases/latest) from the Releases page in Desktop mode.
2. Add the AppImage directly to Steam using "Add Non-Steam Game to My Library".
3. Keep Steam compatibility/proton disabled for this native Linux launch path.
4. Linux launch option notes:
   - `--windowed`: launch in a normal framed window instead of fullscreen.
   - `--borderless`: launch in a frameless non-fullscreen window that covers the display without using native fullscreen mode.
5. Recommended Steam Input profile tweak: Set left trackpad to Left Joystick, and trackpad click to the A button. Movement and common actions are very simple this way!

## Ways to Play

| View                  | Experience                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| Overhead 3D           | Survey the dungeon, pan and rotate the camera, and zoom from individual tiles to a whole-level overview.        |
| First person          | Explore from inside the dungeon with mouse, touch, or controller input.                                         |
| Terminal              | Play in a crisp, zoomable grid with the active game's native characters, colors, symbol sets, and highlighting. |

### Graphics to Suit Your Game

Use graphical tiles, 3D ASCII, or Vulture artwork in the overhead and first-person 3D views. Vulture brings its isometric artwork into a full 3D scene; ASCII offers NetHack 3D, Classic, and Terminal color schemes. Terminal mode has its own message-log gutter.

## Features

### Authentic NetHack, Your Choice of Variant

Choose **NetHack 5.0**, **NetHack 3.6.7**, or **Slash'Em**, with separate saves for each. Create a character or roll a random hero, save your character preferences, and resume long-running adventures. Configure startup options such as autopickup, pet names, and native highlighting, plus variant-specific choices including Explore Mode and NetHack 5's tutorial and Pauper Mode.

### Controls That Fit Your Setup

- **Keyboard and mouse:** classic commands, extended-command autocomplete, clickable dungeon targets, and inventory context actions.
- **Controller:** radial action menus and movement confirmation for careful navigation from the couch.
- **Touch:** tap/swipe movement, quick actions, a mobile message log, and first-person look/run gestures.
- **Custom hotbars:** independently configure desktop, mobile, and Menu / Actions layouts in **Options → Hotbar**. Search commands, add or remove buttons, reorder them, or restore defaults. Layouts save immediately.

### Artwork and Custom Tilesets

Built-in choices include **Vulture, Absurdly Evil, DawnHack, DuskHack, Geoduck, NetHack Modern, Nevanda, PixelHack, RZTiles, and Vanilla NetHack Tiles**.

Import and manage your own tilesets with built-in background removal. Rectangular tiles keep their proportions, including Geoduck's automatically detected 15×25 artwork. Set a custom tile height during import, or turn off **Match blocks to tile aspect ratio** in Display options to retain square dungeon cells.

### Information at a Glance

Track health, power, attributes, armor, gold, hunger, experience, time, and dungeon location in the HUD. A scalable minimap offers alternate color schemes and drag-to-center navigation. Live messages, inventory categories, keyboard hints, item quantities, and multi-pickup selection make common tasks accessible without memorizing every command.

Native pet, item-pile, and standout highlighting are supported, including overhead heart markers for pets. Optional floating damage, healing, stat, and experience indicators provide immediate feedback.

### Sound, Lighting and Combat Effects

Dynamic lighting surrounds the player, while defeated monsters can shatter into pieces with blood mist and ground splatter. Customize the effects and movement animation to your taste. Sound effects accompany exploration and combat, and you can create and edit your own sound packs directly in the game.

## Gameplay Video

[![NetHack 3D](https://img.youtube.com/vi/LNk3G-lV77k/0.jpg)](https://www.youtube.com/watch?v=LNk3G-lV77k)

## Screenshots

<table>
  <tr>
    <th>Combat in the Gnomish Mines</th>
    <th>Shatter monsters into pieces!</th>
  </tr>
  <tr>
    <td><a href="docs/screenshots/combat-gnomish-mines.png"><img src="docs/screenshots/combat-gnomish-mines.png" alt="Combat in the Gnomish Mines"></a></td>
    <td><a href="docs/screenshots/combat-effects.png"><img src="docs/screenshots/combat-effects.png" alt="Shatter monsters into pieces!"></a></td>
  </tr>
  <tr>
    <th>Multiple tile sets</th>
    <th>Beautiful UI</th>
  </tr>
  <tr>
    <td><a href="docs/screenshots/tile-sets.png"><img src="docs/screenshots/tile-sets.png" alt="Multiple tile sets"></a></td>
    <td><a href="docs/screenshots/inventory-panel.png"><img src="docs/screenshots/inventory-panel.png" alt="Beautiful UI"></a></td>
  </tr>
  <tr>
    <td colspan="2"><a href="docs/screenshots/terminal-mode.png"><img src="docs/screenshots/terminal-mode.png" alt="Terminal mode"></a></td>
  </tr>
</table>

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
