import type { TrapLookKind } from "../../glyphs/behavior";

/**
 * Draws a trap as part of the floor (on a 32-unit grid scaled to the tile):
 * a pressure plate, loose boards, iron jaws, a pit, a hole, carved runes or a
 * web, rather than a picture of what the trap does.
 */
export function drawFloorTrap(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: TrapLookKind,
): void {
  // Scale from the 32-unit design grid to the real tile size.
  const sx = width / 32;
  const sy = height / 32;
  /** Fills a rectangle given in design-grid units; never thinner than one pixel. */
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    context.fillStyle = color;
    context.fillRect(Math.round(x * sx), Math.round(y * sy), Math.max(1, Math.round(w * sx)), Math.max(1, Math.round(h * sy)));
  };
  context.save();
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  switch (kind) {
    case "plate": {
      // A square slab set into the floor, its seam a dark groove.
      rect(8, 8, 16, 16, "#211a14");
      rect(9, 9, 14, 14, "#5f5548");
      rect(9, 9, 14, 1, "#786c5c");
      rect(9, 9, 1, 14, "#716553");
      rect(9, 22, 14, 1, "#3d352c");
      rect(22, 9, 1, 14, "#40382f");
      rect(12, 13, 3, 1, "#5d5347");
      rect(17, 18, 4, 1, "#5d5347");
      for (const [x, y] of [[11, 11], [20, 11], [11, 20], [20, 20]]) {
        rect(x, y, 1, 1, "#2a221b");
      }
      break;
    }
    case "squeaky": {
      // Three loose, worn boards laid over the stone.
      const boards: Array<[number, string, string]> = [
        [8, "#6b4a2c", "#8a6440"],
        [14, "#5f4127", "#7c5937"],
        [20, "#694829", "#86603b"],
      ];
      rect(6, 7, 20, 19, "#1d1610");
      for (const [y, base, light] of boards) {
        rect(7, y, 18, 5, base);
        rect(7, y, 18, 1, light);
        rect(7, y + 4, 18, 1, "#3e2a19");
        rect(10, y + 2, 5, 1, "#4f3620");
        rect(18, y + 1, 4, 1, "#4f3620");
        rect(8, y + 2, 1, 1, "#2a1c10");
        rect(23, y + 2, 1, 1, "#2a1c10");
      }
      break;
    }
    case "bear": {
      // Open iron jaws with a trigger plate in the middle.
      context.lineWidth = Math.max(1, 2 * sx);
      context.strokeStyle = "#2b2a2b";
      context.beginPath();
      context.ellipse(16 * sx, 16 * sy, 10 * sx, 8 * sy, 0, 0, Math.PI * 2);
      context.stroke();
      context.lineWidth = Math.max(1, sx);
      context.strokeStyle = "#8a8a88";
      context.beginPath();
      context.ellipse(16 * sx, 15.5 * sy, 10 * sx, 8 * sy, 0, Math.PI, Math.PI * 2);
      context.stroke();
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 12) * Math.PI * 2;
        const x = 16 + Math.cos(angle) * 8;
        const y = 16 + Math.sin(angle) * 6.3;
        rect(x - 0.5, y - 0.5, 1.5, 1.5, "#a9a7a1");
      }
      rect(13, 13, 6, 6, "#3b3733");
      rect(14, 14, 4, 4, "#5c564e");
      rect(5, 15, 3, 2, "#4a4642");
      rect(24, 15, 3, 2, "#4a4642");
      break;
    }
    case "pit":
    case "hole": {
      // A ragged opening that falls away into darkness.
      const deep = kind === "hole";
      const rx = deep ? 10.5 : 11.5;
      const ry = deep ? 9.5 : 10.5;
      const rings: Array<[number, string]> = deep
        ? [[1, "#2a221b"], [0.82, "#0d0a08"], [0.6, "#000000"]]
        : [[1, "#2a221b"], [0.86, "#1a1411"], [0.62, "#0e0b09"], [0.35, "#060504"]];
      for (const [scale, color] of rings) {
        context.fillStyle = color;
        context.beginPath();
        for (let i = 0; i < 18; i += 1) {
          const angle = (i / 18) * Math.PI * 2;
          const jag = 0.86 + 0.14 * Math.abs(Math.sin(i * 2.7 + 1.3));
          const x = (16 + Math.cos(angle) * rx * scale * jag) * sx;
          const y = (16 + Math.sin(angle) * ry * scale * jag) * sy;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.closePath();
        context.fill();
      }
      // Lit upper lip of the far wall.
      rect(9, 7, 14, 1, "#3d342b");
      break;
    }
    case "runes": {
      // A faint carved circle with runes, glowing a little.
      context.lineWidth = Math.max(1, sx);
      context.strokeStyle = "rgba(120, 150, 210, 0.75)";
      context.beginPath();
      context.arc(16 * sx, 16 * sy, 10 * sx, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(90, 115, 175, 0.6)";
      context.beginPath();
      context.arc(16 * sx, 16 * sy, 6.5 * sx, 0, Math.PI * 2);
      context.stroke();
      const glow = "rgba(150, 180, 235, 0.85)";
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        const x = 16 + Math.cos(angle) * 8.2;
        const y = 16 + Math.sin(angle) * 8.2;
        rect(x - 0.5, y - 1, 1, 2, glow);
        rect(x - 0.5 + (i % 2 ? 1 : -1), y - 1, 1, 1, glow);
      }
      rect(15, 15, 2, 2, glow);
      break;
    }
    case "web": {
      // Grey strands spun between the stones.
      context.lineWidth = Math.max(1, 0.8 * sx);
      context.strokeStyle = "rgba(205, 205, 200, 0.7)";
      context.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + 0.2;
        context.moveTo(16 * sx, 16 * sy);
        context.lineTo((16 + Math.cos(angle) * 15) * sx, (16 + Math.sin(angle) * 15) * sy);
      }
      for (const radius of [4, 8, 12]) {
        for (let i = 0; i <= 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2 + 0.2;
          const x = (16 + Math.cos(angle) * radius) * sx;
          const y = (16 + Math.sin(angle) * radius) * sy;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
      }
      context.stroke();
      break;
    }
  }
  context.restore();
}
