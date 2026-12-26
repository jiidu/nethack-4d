import { useEffect, useRef } from "react";
import { commonStrings } from "../shared/translations";
import { nh3dBuildLabel } from "../shared/build-info";

const moreGamesUrl = "https://jiidu.github.io/games/";

export interface StartupLogoProps {
  asciiLogoVisible: boolean;
}

/**
 * Title logo in the spirit of mid-90s fantasy RPG title screens: spiky
 * medieval capitals on an arch, blood-red paint with a gold rim and a black
 * outline, drawn small and scaled up with hard pixels. The font is
 * MedievalSharp (SIL OFL, see src/assets/fonts).
 */
const logoFontFamily = "NH4D Medieval";
const logoWidth = 420;
const logoHeight = 140;
const archWord = "NETHACK";

let logoFontPromise: Promise<void> | null = null;

function loadLogoFont(): Promise<void> {
  if (logoFontPromise) return logoFontPromise;
  logoFontPromise = (async () => {
    // The @font-face rule lives in retro-terminal.scss.
    if (typeof document === "undefined" || !document.fonts) return;
    await document.fonts.load(`88px "${logoFontFamily}"`);
  })().catch(() => undefined);
  return logoFontPromise;
}

interface PlacedGlyph {
  char: string;
  x: number;
  y: number;
  size: number;
  angle: number;
}

/** Letters along an arch: highest in the middle, larger towards the ends. */
function layoutArch(context: CanvasRenderingContext2D): PlacedGlyph[] {
  const chars = [...archWord];
  const sizes = chars.map((_, index) => {
    const t = index / (chars.length - 1);
    const edge = Math.abs(t * 2 - 1);
    return index === 0 ? 88 : 50 + 22 * edge * edge;
  });
  const widths = chars.map((char, index) => {
    context.font = `${sizes[index]}px "${logoFontFamily}"`;
    return context.measureText(char).width;
  });
  const gap = -3;
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (chars.length - 1);
  let x = (logoWidth - total) / 2;
  return chars.map((char, index) => {
    const centre = x + widths[index] / 2;
    const t = centre / logoWidth;
    const lift = Math.sin(Math.PI * t) * 30;
    const angle = (t - 0.5) * 0.5;
    const glyph = { char, x: centre, y: 106 - lift + (sizes[index] - 50) * 0.35, size: sizes[index], angle };
    x += widths[index] + gap;
    return glyph;
  });
}

function drawGlyphs(
  context: CanvasRenderingContext2D,
  glyphs: PlacedGlyph[],
  paint: (glyph: PlacedGlyph) => void,
): void {
  for (const glyph of glyphs) {
    context.save();
    context.translate(glyph.x, glyph.y);
    context.rotate(glyph.angle);
    context.font = `${glyph.size}px "${logoFontFamily}"`;
    paint(glyph);
    context.restore();
  }
}

function drawLogo(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, logoWidth, logoHeight);
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.lineJoin = "miter";
  context.miterLimit = 3;

  const arch = layoutArch(context);
  const numeral: PlacedGlyph[] = [{ char: "4D", x: logoWidth / 2, y: 132, size: 36, angle: 0 }];
  const all = [...arch, ...numeral];

  // Old gold with olive shadows, and deep blood red.
  const gold = context.createLinearGradient(0, 10, 0, 150);
  gold.addColorStop(0, "#e9cf74");
  gold.addColorStop(0.3, "#b38a2a");
  gold.addColorStop(0.55, "#5e4a12");
  gold.addColorStop(0.75, "#c9a23e");
  gold.addColorStop(1, "#4a3a0c");

  const red = context.createLinearGradient(0, 20, 0, 130);
  red.addColorStop(0, "#a8221a");
  red.addColorStop(0.5, "#6e0c0a");
  red.addColorStop(1, "#360303");

  // Black outline, then the gold rim, then the paint.
  drawGlyphs(context, all, (glyph) => {
    context.lineWidth = glyph.char === "4D" ? 7 : 9;
    context.strokeStyle = "#0c0402";
    context.strokeText(glyph.char, 0, 0);
  });
  drawGlyphs(context, all, (glyph) => {
    context.lineWidth = glyph.char === "4D" ? 3 : 4;
    context.strokeStyle = gold;
    context.strokeText(glyph.char, 0, 0);
  });
  drawGlyphs(context, arch, (glyph) => {
    context.fillStyle = red;
    context.fillText(glyph.char, 0, 0);
  });
  drawGlyphs(context, numeral, (glyph) => {
    context.fillStyle = gold;
    context.fillText(glyph.char, 0, 0);
  });

  // Painted grain: small brightness noise over everything drawn.
  const image = context.getImageData(0, 0, logoWidth, logoHeight);
  const data = image.data;
  let seed = 1337;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const grain = (random() - 0.5) * 34;
    data[i] = Math.max(0, Math.min(255, data[i] + grain));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain * 0.8));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain * 0.6));
    // Hard edges, as in a palette-based GIF.
    data[i + 3] = data[i + 3] < 110 ? 0 : 255;
  }
  context.putImageData(image, 0, 0);
}

const shineIntervalMs = 6500;
const shineDurationMs = 1100;

/**
 * Every few seconds a slanted band of light sweeps across the letters. The
 * finished logo is kept and the band is painted over it with source-atop, so
 * only the lettering catches the light.
 */
function startLogoShine(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return () => undefined;
  }
  const base = context.getImageData(0, 0, logoWidth, logoHeight);
  const startMs = performance.now() + 1200;
  let frame = 0;
  let shining = false;
  const tick = (nowMs: number) => {
    frame = requestAnimationFrame(tick);
    const elapsed = nowMs - startMs;
    const phase = elapsed < 0 ? -1 : elapsed % shineIntervalMs;
    if (phase < 0 || phase > shineDurationMs) {
      if (shining) {
        context.putImageData(base, 0, 0);
        shining = false;
      }
      return;
    }
    shining = true;
    const progress = phase / shineDurationMs;
    const bandWidth = 46;
    const slant = 60;
    const centre = -bandWidth - slant + progress * (logoWidth + 2 * (bandWidth + slant));
    context.putImageData(base, 0, 0);
    context.save();
    context.globalCompositeOperation = "source-atop";
    const gradient = context.createLinearGradient(centre - bandWidth, 0, centre + bandWidth, 0);
    gradient.addColorStop(0, "rgba(255, 244, 200, 0)");
    gradient.addColorStop(0.45, "rgba(255, 244, 200, 0.55)");
    gradient.addColorStop(0.5, "rgba(255, 255, 240, 0.85)");
    gradient.addColorStop(0.55, "rgba(255, 244, 200, 0.55)");
    gradient.addColorStop(1, "rgba(255, 244, 200, 0)");
    context.fillStyle = gradient;
    // Lean the band: shift it right towards the top of the logo.
    context.setTransform(1, 0, -slant / logoHeight, 1, slant, 0);
    context.fillRect(centre - bandWidth, 0, bandWidth * 2, logoHeight);
    context.restore();
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    context.putImageData(base, 0, 0);
  };
}

export function StartupLogo({ asciiLogoVisible }: StartupLogoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!asciiLogoVisible) return;
    let cancelled = false;
    let stopShine: (() => void) | null = null;
    void loadLogoFont().then(() => {
      if (!cancelled && canvasRef.current) {
        drawLogo(canvasRef.current);
        stopShine = startLogoShine(canvasRef.current);
      }
    });
    return () => {
      cancelled = true;
      stopShine?.();
    };
  }, [asciiLogoVisible]);

  if (!asciiLogoVisible) return null;
  return (
    <h1 className="nh3d-startup-title nh3d-startup-title-fantasy" aria-label={commonStrings.appName}>
      <canvas
        aria-hidden="true"
        className="nh3d-startup-logo-art"
        height={logoHeight}
        ref={canvasRef}
        width={logoWidth}
      />
      <span className="nh3d-startup-logo-byline">
        {nh3dBuildLabel} · by JP Hakoluoto ·{" "}
        <a href={moreGamesUrl} rel="noopener" target="_blank">
          More games by me
        </a>
      </span>
    </h1>
  );
}
