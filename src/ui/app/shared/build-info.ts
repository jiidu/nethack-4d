/** Build version, commit and debug-unlock presentation. */
export const nh3dAppVersion =
  typeof import.meta.env.VITE_NH3D_APP_VERSION === "string" &&
    import.meta.env.VITE_NH3D_APP_VERSION.trim()
    ? import.meta.env.VITE_NH3D_APP_VERSION.trim()
    : "0.0.0";

export const nh3dBuildCommitSha =
  typeof import.meta.env.VITE_NH3D_BUILD_COMMIT_SHA === "string"
    ? import.meta.env.VITE_NH3D_BUILD_COMMIT_SHA.trim()
    : "";

export const nh3dBuildDate =
  typeof import.meta.env.VITE_NH3D_BUILD_DATE === "string"
    ? import.meta.env.VITE_NH3D_BUILD_DATE.trim()
    : "";

/**
 * Version shown on screen at all times: package.json version plus build date,
 * e.g. v0.1.0-16-12-2026. Bump the package.json patch number (0.1.0 -> 0.1.1
 * -> 0.1.2) for each release.
 */
export const nh3dBuildLabel = nh3dBuildDate
  ? `v${nh3dAppVersion}-${nh3dBuildDate}`
  : `v${nh3dAppVersion}`;

export const nh3dBuildLabelDebugEnableClickCount = 10;
