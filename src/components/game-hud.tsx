import { useEffect, useState } from "react";

import { bestScore } from "@/game/best";
import { heightOf, isGold, type GameState } from "@/game/rules";
import { formatDay } from "@/game/share";

function WindArrow({ wind }: { wind: number }) {
  return (
    <svg
      aria-hidden="true"
      width="38"
      height="16"
      viewBox="0 0 38 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={wind < 0 ? "-scale-x-100" : undefined}
    >
      <path d="M2 8h34M30 2l6 6-6 6" />
    </svg>
  );
}

export function GameHud({ state }: { state: GameState }) {
  // Read after mount: the server that first renders the page has no saved best.
  const [saved, setSaved] = useState(0);
  useEffect(() => setSaved(bestScore()), []);
  const best = Math.max(saved, state.score);
  const goldNext = isGold(state.dateKey, heightOf(state) + 2);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] text-center">
      {state.phase === "ready" ? (
        <>
          <h1 className="text-5xl leading-none font-extrabold">Stack Streak</h1>
          <p className="mt-3 text-base font-medium">Daily challenge, {formatDay(state.dateKey)}</p>
          <p className="mt-3 text-lg font-bold">Tap to start</p>
          {best > 0 ? <p className="text-base text-muted-foreground">Best {best}</p> : null}
        </>
      ) : (
        <>
          <p className="text-6xl leading-none font-extrabold tabular-nums">
            <span className="sr-only">Score </span>
            {state.score}
          </p>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">Best {best}</p>
          {state.phase === "over" ? null : (
            <>
              <p className="flex h-6 items-center gap-4 text-base font-bold text-gold-light">
                {state.streak > 1 ? <span>Streak ×{state.streak}</span> : null}
                {goldNext ? <span>Gold next</span> : null}
              </p>
              <p aria-live="polite" className="flex h-6 items-center gap-2 text-base font-semibold">
                {state.wind !== 0 ? (
                  <>
                    {state.wind > 0 ? "Wind blowing right" : "Wind blowing left"}
                    <WindArrow wind={state.wind} />
                  </>
                ) : null}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
