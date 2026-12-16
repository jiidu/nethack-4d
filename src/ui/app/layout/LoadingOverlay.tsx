import { useEffect, useState } from "react";
import {
  createPortal
} from "react-dom";

export interface LoadingOverlayProps {
  loadingOverlayVisible: boolean;
  loadingSubtitle: string;
}

/** What the dungeon is pretending to do while assets load. */
export const loadingFlavorLines: readonly string[] = [
  "Waking the bats in the upper caverns",
  "Hiding a cockatrice around the next corner",
  "Scattering gold where it should not be",
  "Teaching the gnomes to hold their candles",
  "Laying traps in the dark corridors",
  "Filling the fountains with water moccasins",
  "Counting the bones of those who came before",
  "Stocking the shops with overpriced wands",
  "Sharpening the mandibles of the soldier ants",
  "Lighting the torches of Minetown",
  "Writing riddles for the Oracle",
  "Digging deeper into the Gnomish Mines",
  "Locking the chests and losing the keys",
  "Whispering curses over the unidentified scrolls",
  "Feeding the little dog",
  "Waking something in the dungeon below",
  "Rolling the dice of your fate",
];

const flavorIntervalMs = 2200;

export function LoadingOverlay({
  loadingOverlayVisible,
  loadingSubtitle,
}: LoadingOverlayProps) {
  const [flavorIndex, setFlavorIndex] = useState(() =>
    Math.floor(Math.random() * loadingFlavorLines.length),
  );

  useEffect(() => {
    if (!loadingOverlayVisible) return;
    const timer = window.setInterval(() => {
      setFlavorIndex((index) => (index + 1) % loadingFlavorLines.length);
    }, flavorIntervalMs);
    return () => window.clearInterval(timer);
  }, [loadingOverlayVisible]);

  return (
    loadingOverlayVisible && typeof document !== "undefined"
      ? createPortal(
        <div
          aria-atomic="true"
          aria-live="polite"
          className="loading"
          id="loading"
          role="status"
          tabIndex={-1}
        >
          <div className="loading-title">NetHack 4D</div>
          <div className="loading-flavor" key={flavorIndex}>
            {loadingFlavorLines[flavorIndex]}
            <span className="loading-ellipsis" aria-hidden="true" />
          </div>
          <div className="loading-subtitle">{loadingSubtitle}</div>
        </div>,
        document.body,
      )
      : null
  );
}
