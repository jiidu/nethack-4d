import type { EngineState } from "../runtime/engine-state";
import type { GameOver } from "./game-over";
import type { PromptDialogs } from "./prompt-dialogs";
import type { QuestionMenus } from "./question-menus";
import type { RingFinger } from "../../ui-types";

export interface InventoryActionsDependencies {
  readonly engineState: Pick<EngineState, "session">;
  readonly gameOver: Pick<GameOver, "gameOverState">;
  readonly promptDialogs: Pick<
    PromptDialogs,
    "concealInventoryDialog"
    | "hideInventoryDialog"
    | "isInfoDialogVisible"
    | "isInventoryDialogVisible"
    | "requestSilentInventoryRefresh"
    | "showInventoryDialog"
  >;
  readonly questionMenus: Pick<QuestionMenus, "isInQuestion">;
}

export interface InventoryAction {
  /** Sends the command to NetHack. Returns false when there was nothing to do. */
  submit(): boolean;
  /** Answer for NetHack's "Which ring-finger, Right or Left?" question. */
  ringFinger?: RingFinger;
}

const ringFingerQuestionPattern = /which ring-finger/i;
const ringFingerAnswers: Readonly<Record<RingFinger, string>> = { left: "l", right: "r" };

/**
 * - `submitted`: the command was sent, but no inventory refresh behind it yet.
 * - `refreshing`: a refresh was sent after the command. NetHack only serves it
 *   at the next command prompt, so its arrival means the command is finished.
 */
type InventoryActionPhase = "idle" | "submitted" | "refreshing";

/**
 * Runs commands picked in the inventory dialog one at a time, so the dialog can
 * stay open and one drag can take off, put on and wear several items.
 */
export class InventoryActions {
  private queuedActions: InventoryAction[] = [];

  private phase: InventoryActionPhase = "idle";

  private pendingRingFinger: RingFinger | null = null;

  /** The dialog made way for a prompt and comes back after the command. */
  private shouldReopenDialog = false;

  constructor(private readonly dependencies: InventoryActionsDependencies) {}

  enqueue(...actions: InventoryAction[]): void {
    this.queuedActions.push(...actions);
    if (this.phase === "idle") {
      this.runNextAction();
    }
  }

  /** Forgets everything in progress; the player closed the inventory. */
  cancel(): void {
    this.queuedActions = [];
    this.phase = "idle";
    this.pendingRingFinger = null;
    this.shouldReopenDialog = false;
  }

  handleInventoryRefreshRequested(): void {
    if (this.phase === "submitted") {
      this.phase = "refreshing";
    }
  }

  handleInventoryRefreshed(): void {
    if (this.phase !== "refreshing") {
      return;
    }
    this.phase = "idle";
    this.pendingRingFinger = null;
    this.runNextAction();
    this.reopenDialogIfReady();
  }

  /** Answers a question the player already answered by choosing a ring slot. */
  tryAnswerQuestion(questionText: string): boolean {
    if (!this.pendingRingFinger || !ringFingerQuestionPattern.test(questionText)) {
      return false;
    }
    this.dependencies.engineState.session?.sendInput(ringFingerAnswers[this.pendingRingFinger]);
    this.pendingRingFinger = null;
    return true;
  }

  /** The command asks a question; the dialog returns once it has finished. */
  makeWayForPrompt(): void {
    if (this.phase !== "idle") {
      this.concealDialogForNow();
    }
  }

  /**
   * An information window needs the screen until it is closed. NetHack may show
   * it after the command itself has finished, so this ignores the phase.
   */
  makeWayForInformation(): void {
    this.concealDialogForNow();
  }

  /** The command needs a target on the map, so the player returns to the world. */
  makeWayForMap(): void {
    if (this.phase !== "idle") {
      this.dependencies.promptDialogs.hideInventoryDialog();
    }
  }

  reopenDialogIfReady(): void {
    if (
      !this.shouldReopenDialog ||
      this.phase !== "idle" ||
      this.dependencies.promptDialogs.isInfoDialogVisible ||
      this.dependencies.questionMenus.isInQuestion ||
      this.dependencies.gameOver.gameOverState.active
    ) {
      return;
    }
    this.shouldReopenDialog = false;
    this.dependencies.promptDialogs.showInventoryDialog();
  }

  private concealDialogForNow(): void {
    if (this.dependencies.promptDialogs.isInventoryDialogVisible) {
      this.shouldReopenDialog = true;
      this.dependencies.promptDialogs.concealInventoryDialog();
    }
  }

  private runNextAction(): void {
    while (this.phase === "idle") {
      const action = this.queuedActions.shift();
      if (!action) {
        return;
      }
      if (action.submit()) {
        this.phase = "submitted";
        this.pendingRingFinger = action.ringFinger ?? null;
        this.dependencies.promptDialogs.requestSilentInventoryRefresh("inventory-action");
      }
    }
  }
}
