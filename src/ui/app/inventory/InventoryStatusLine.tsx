import { useGameStore } from "../../../state/gameStore";

/** Enough for one command's outcome without growing the line much. */
const maxShownMessages = 3;

export interface InventoryStatusLineProps {
  closeHint: string;
}

/**
 * The dialog covers the messages floating over the world, so a refusal such as
 * "You can't. It is cursed." is repeated here until it fades.
 */
export function InventoryStatusLine({ closeHint }: InventoryStatusLineProps) {
  const floatingMessages = useGameStore((state) => state.floatingMessages);
  const latestMessages = floatingMessages
    .slice(0, maxShownMessages)
    .map((message) => message.text)
    .reverse()
    .join(" ");
  return (
    <div
      className={`nh3d-inventory-close${latestMessages ? " nh3d-inventory-message" : ""}`}
      role="status"
    >
      {latestMessages || closeHint}
    </div>
  );
}
