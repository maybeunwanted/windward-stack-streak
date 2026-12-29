import { useCallback, useEffect, useRef, useState } from "react";

import { GameHud } from "@/components/game-hud";
import { Result } from "@/components/result";
import { useGame } from "@/game/use-game";

export function Game({ serverTime }: { serverTime: number }) {
  // How far this device's clock is from the server's, measured once on load.
  const [clockOffset] = useState(() => serverTime - Date.now());
  const now = useCallback(() => Date.now() + clockOffset, [clockOffset]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLButtonElement>(null);
  const { state, run, tap, restart } = useGame(canvasRef, now);

  // Space or Enter drops from anywhere on the game screen, focused or not.
  const playing = run === null;
  useEffect(() => {
    if (!playing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      if (!event.repeat) tap();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playing, tap]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-background select-none">
      <button
        ref={surfaceRef}
        type="button"
        aria-label="Drop the block"
        inert={!playing}
        // pointerdown, not click: the drop must happen the moment the finger lands.
        onPointerDown={(event) => {
          if (event.button === 0) tap();
        }}
        onContextMenu={(event) => event.preventDefault()}
        className="absolute inset-0 size-full touch-none outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <canvas ref={canvasRef} className="size-full" />
      </button>
      {run ? (
        <Result
          key={run.id}
          run={run}
          now={now}
          onPlayAgain={() => {
            restart();
            requestAnimationFrame(() => surfaceRef.current?.focus({ preventScroll: true }));
          }}
        />
      ) : (
        <GameHud state={state} />
      )}
    </main>
  );
}
