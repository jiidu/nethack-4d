import { afterEach, expect, it, vi } from "vitest";
import { requestGameQuit } from "./platform";

afterEach(() => vi.unstubAllGlobals());

it.each(["http://localhost:5173", "https://example.com"])("keeps browser quit behavior on %s", async origin => {
  const close = vi.fn(), fetch = vi.fn();
  vi.stubGlobal("location", { origin, search: "" });
  vi.stubGlobal("window", { close }); vi.stubGlobal("fetch", fetch);
  await requestGameQuit();
  expect(close).toHaveBeenCalledOnce(); expect(fetch).not.toHaveBeenCalled();
});

it.each(["nh3dElectron", "nh3dAndroid"])("preserves the existing %s exit bridge", async name => {
  const close = vi.fn(), quitGame = vi.fn();
  vi.stubGlobal("location", { origin: "http://localhost" });
  vi.stubGlobal("window", { close, [name]: { quitGame } });
  await requestGameQuit();
  expect(quitGame).toHaveBeenCalledOnce(); expect(close).not.toHaveBeenCalled();
});
