import type { GameOverState, PlayerStatsSnapshot } from "../../../game/ui-types";
import { t } from "../shared/translations";
import { formatTopScoreDuration } from "../scores/format";

export interface EscapeEndingSceneProps {
  gameOver: GameOverState;
  playerStats: PlayerStatsSnapshot;
}

/** Releases NetHack's held-back end-of-game questions, like pressing Enter. */
function continueToEndOfGameQuestions(): void {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true }));
}

function countKills(gameOver: GameOverState): number {
  const telemetry = gameOver.telemetry;
  if (!telemetry) return 0;
  const sum = (entries: ReadonlyArray<{ count: number }>) =>
    entries.reduce((total, entry) => total + (Number.isFinite(entry.count) ? entry.count : 0), 0);
  return sum(telemetry.weaponKills) + sum(telemetry.spellKills);
}

function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/**
 * The ending shown when the hero climbs out of the dungeon, before NetHack's
 * own end-of-game questions: dawn breaking over the hills as they step out of
 * the stairwell, then the tally of the run.
 */
export function EscapeEndingScene({ gameOver, playerStats }: EscapeEndingSceneProps) {
  if (!gameOver.active || gameOver.ending !== "escaped" || !gameOver.introPending) {
    return null;
  }
  const strings = t.dialogs.newGamePrompt;
  const kills = countKills(gameOver);
  const deepest = Math.max(gameOver.deepestLevel ?? 0, playerStats.dlevel || 0, 1);
  const name = playerStats.name?.trim() || strings.escapedHeroFallback;
  const time = formatTopScoreDuration(gameOver.elapsedSeconds);
  const story = fillTemplate(strings.escapedStory, {
    name,
    time,
    depth: deepest,
    kills,
    gold: playerStats.gold,
  });
  const stats: Array<[string, string | number]> = [
    [strings.escapedStatTime, time],
    [strings.escapedStatDepth, deepest],
    [strings.escapedStatLevel, playerStats.level],
    [strings.escapedStatKills, kills],
    [strings.escapedStatGold, playerStats.gold],
  ];

  return (
    <div className="nh3d-escape-ending-overlay" role="dialog" aria-modal="true">
    <div className="nh3d-escape-ending">
      <svg
        className="nh3d-escape-scene"
        viewBox="0 0 320 120"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nh3d-escape-sky" x1="0" y1="0" x2="0" y2="1">
            <stop className="nh3d-escape-sky-top" offset="0" />
            <stop className="nh3d-escape-sky-mid" offset="0.6" />
            <stop className="nh3d-escape-sky-low" offset="1" />
          </linearGradient>
          <radialGradient id="nh3d-escape-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffb057" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="120" fill="url(#nh3d-escape-sky)" />
        <g className="nh3d-escape-stars" fill="#dfe6ff">
          {[[18, 10], [52, 22], [90, 8], [130, 18], [176, 6], [214, 24], [262, 12], [300, 20], [240, 4], [36, 34]].map(
            ([x, y]) => <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" />,
          )}
        </g>
        <g className="nh3d-escape-sun">
          <circle cx="232" cy="74" r="34" fill="url(#nh3d-escape-glow)" />
          <circle cx="232" cy="74" r="12" fill="#ffd77a" />
        </g>
        <g className="nh3d-escape-birds" fill="none" stroke="#2a2030" strokeWidth="1">
          <path d="M0 0 l3 -2 l3 2 M6 0 l3 -2 l3 2" />
          <path d="M18 6 l2 -1.5 l2 1.5 M22 6 l2 -1.5 l2 1.5" />
        </g>
        <path
          d="M0 84 L30 74 L62 80 L96 66 L130 76 L170 68 L206 78 L246 70 L284 78 L320 72 L320 120 L0 120 Z"
          fill="#3b3550"
        />
        <path
          d="M0 96 L40 88 L84 94 L128 86 L172 92 L214 86 L262 94 L320 88 L320 120 L0 120 Z"
          fill="#2a3a2c"
        />
        {/* The stairwell the hero climbs out of. */}
        <g>
          <path d="M58 120 L58 92 Q76 74 94 92 L94 120 Z" fill="#4a4238" />
          <path d="M64 120 L64 95 Q76 82 88 95 L88 120 Z" fill="#0d0a09" />
          <rect x="64" y="110" width="24" height="3" fill="#2c241e" />
          <rect x="66" y="104" width="20" height="2" fill="#221c17" />
          <rect x="68" y="99" width="16" height="2" fill="#1a1512" />
        </g>
        <g className="nh3d-escape-hero" fill="#120e12">
          <rect x="0" y="-12" width="4" height="4" />
          <rect x="-1" y="-8" width="6" height="7" />
          <rect x="0" y="-1" width="2" height="5" />
          <rect x="3" y="-1" width="2" height="5" />
          <rect x="5" y="-14" width="1" height="10" fill="#cfd6e0" />
        </g>
        <path d="M0 108 L320 104 L320 120 L0 120 Z" fill="#1f2c21" />
      </svg>
      <div className="nh3d-escape-title">{strings.escapedTitle}</div>
      <p className="nh3d-escape-story">{story}</p>
      <dl className="nh3d-escape-stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button
        autoFocus
        className="nh3d-menu-action-button nh3d-menu-action-confirm nh3d-escape-continue"
        type="button"
        onClick={continueToEndOfGameQuestions}
      >
        {strings.escapedContinue}
      </button>
    </div>
    </div>
  );
}
