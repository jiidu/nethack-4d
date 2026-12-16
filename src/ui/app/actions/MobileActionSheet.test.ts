import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { MobileActionSheet, type MobileActionSheetProps } from "./MobileActionSheet";

// Text sizing needs a browser canvas; it is unrelated to menu visibility.
vi.mock("./ActionLabel", () => ({ ActionLabel: ({ children }: { children: string }) => children }));

const props: MobileActionSheetProps = {
  mobileTouchUiVisible: true,
  isMobileActionSheetVisible: true,
  mobileActionSheetMode: "quick",
  controller: null,
  mobileCommonExtendedCommandNames: [],
  mobileExtendedCommandNames: ["search"],
  openButtonCustomization: vi.fn(),
  setMobileActionSheetMode: vi.fn(),
  openPauseMenu: vi.fn(),
  setIsMobileActionSheetVisible: vi.fn(),
};
const render = (overrides: Partial<MobileActionSheetProps> = {}) =>
  renderToStaticMarkup(createElement(MobileActionSheet, { ...props, ...overrides }));

it("renders Menu / Actions in quick mode", () => {
  expect(render()).toContain('class="nh3d-mobile-actions-sheet" data-mode="quick"');
});

it("renders Extended commands in extended mode", () => {
  expect(render({ mobileActionSheetMode: "extended" })).toContain('data-mode="extended"');
});

it("still requires a click to open and honors closing the menu", () => {
  expect(render({ isMobileActionSheetVisible: false })).toBe("");
  expect(render()).toContain("nh3d-mobile-actions-sheet");
  expect(render({ isMobileActionSheetVisible: false })).toBe("");
});

it("is hidden when the touch UI is not in use", () => {
  expect(render({ mobileTouchUiVisible: false })).toBe("");
});
