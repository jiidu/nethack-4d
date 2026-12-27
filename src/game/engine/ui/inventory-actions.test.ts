import { describe, expect, it, vi } from "vitest";
import { InventoryActions, type InventoryActionsDependencies } from "./inventory-actions";

function fixture() {
  const sendInput = vi.fn();
  const questionMenus = { isInQuestion: false };
  const promptDialogs = {
    isInfoDialogVisible: false,
    isInventoryDialogVisible: true,
    concealInventoryDialog: vi.fn(() => { promptDialogs.isInventoryDialogVisible = false; }),
    hideInventoryDialog: vi.fn(() => {
      actions.cancel();
      promptDialogs.isInventoryDialogVisible = false;
    }),
    showInventoryDialog: vi.fn(() => { promptDialogs.isInventoryDialogVisible = true; }),
    requestSilentInventoryRefresh: vi.fn(() => {
      actions.handleInventoryRefreshRequested();
      return true;
    }),
  };
  const actions: InventoryActions = new InventoryActions({
    engineState: { session: { sendInput } },
    gameOver: { gameOverState: { active: false } },
    promptDialogs,
    questionMenus,
  } as unknown as InventoryActionsDependencies);
  return { actions, promptDialogs, questionMenus, sendInput };
}

describe("inventory actions", () => {
  it("keeps the dialog open and starts each action after the previous one", () => {
    const { actions, promptDialogs } = fixture();
    const first = vi.fn(() => true);
    const second = vi.fn(() => true);
    actions.enqueue({ submit: first }, { submit: second });
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
    actions.handleInventoryRefreshed();
    expect(second).toHaveBeenCalledOnce();
    actions.handleInventoryRefreshed();
    expect(promptDialogs.isInventoryDialogVisible).toBe(true);
    expect(promptDialogs.concealInventoryDialog).not.toHaveBeenCalled();
  });

  it("ignores a refresh that was requested before the action", () => {
    const { actions, promptDialogs } = fixture();
    promptDialogs.requestSilentInventoryRefresh.mockImplementationOnce(() => false);
    const second = vi.fn(() => true);
    actions.enqueue({ submit: () => true }, { submit: second });
    actions.handleInventoryRefreshed();
    expect(second).not.toHaveBeenCalled();
    actions.handleInventoryRefreshRequested();
    actions.handleInventoryRefreshed();
    expect(second).toHaveBeenCalledOnce();
  });

  it("skips actions that have nothing to do", () => {
    const { actions } = fixture();
    const second = vi.fn(() => true);
    actions.enqueue({ submit: () => false }, { submit: second });
    expect(second).toHaveBeenCalledOnce();
  });

  it("hides the dialog for a prompt and brings it back afterwards", () => {
    const { actions, promptDialogs } = fixture();
    actions.enqueue({ submit: () => true });
    actions.makeWayForPrompt();
    expect(promptDialogs.isInventoryDialogVisible).toBe(false);
    promptDialogs.isInfoDialogVisible = true;
    actions.handleInventoryRefreshed();
    expect(promptDialogs.isInventoryDialogVisible).toBe(false);
    promptDialogs.isInfoDialogVisible = false;
    actions.reopenDialogIfReady();
    expect(promptDialogs.isInventoryDialogVisible).toBe(true);
  });

  it("steps aside for an information window even after the command finished", () => {
    const { actions, promptDialogs } = fixture();
    actions.makeWayForInformation();
    expect(promptDialogs.isInventoryDialogVisible).toBe(false);
    actions.reopenDialogIfReady();
    expect(promptDialogs.isInventoryDialogVisible).toBe(true);
  });

  it("leaves the dialog closed when a target is picked on the map", () => {
    const { actions, promptDialogs } = fixture();
    const second = vi.fn(() => true);
    actions.enqueue({ submit: () => true }, { submit: second });
    actions.makeWayForMap();
    actions.handleInventoryRefreshed();
    expect(promptDialogs.isInventoryDialogVisible).toBe(false);
    expect(second).not.toHaveBeenCalled();
  });

  it("answers the finger question once, only for a ring put on by slot", () => {
    const { actions, sendInput } = fixture();
    const question = "Which ring-finger, Right or Left?";
    expect(actions.tryAnswerQuestion(question)).toBe(false);
    actions.enqueue({ submit: () => true, ringFinger: "left" });
    expect(actions.tryAnswerQuestion("Really put it on?")).toBe(false);
    expect(actions.tryAnswerQuestion(question)).toBe(true);
    expect(sendInput).toHaveBeenCalledExactlyOnceWith("l");
    expect(actions.tryAnswerQuestion(question)).toBe(false);
  });
});
