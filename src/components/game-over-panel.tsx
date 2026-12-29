import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import haulerArt from "@/assets/space/hauler.webp.asset.json";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface FinishedRun {
  score: number;
  best: number;
  newBest: boolean;
}

/** From stack-streak.html, with a note when the text was copied instead of shared. */
async function shareScore({ score, best }: FinishedRun): Promise<string> {
  const msg = `I scored ${score} in Stack Streak. Can you beat ${best}?`;
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ text: msg });
      return "";
    }
    await navigator.clipboard.writeText(msg);
    return "Score copied";
  } catch (error) {
    // Closing the share sheet is not a failure.
    return error instanceof DOMException && error.name === "AbortError"
      ? ""
      : "Sharing isn't available here";
  }
}

export function GameOverPanel({
  run,
  lockMs,
  onPlayAgain,
  children,
}: {
  run: FinishedRun;
  /** The game ignores taps this long after a run ends, so a late tap can't restart it. */
  lockMs: number;
  onPlayAgain: () => void;
  children?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [locked, setLocked] = useState(true);
  const [shared, setShared] = useState("");
  const { score, best, newBest } = run;
  const diff = best - score;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setLocked(false), lockMs + 20);
    return () => clearTimeout(timer);
  }, [lockMs]);

  // Space and Enter restart the game from anywhere except a control that uses them.
  const keepKeys = (event: KeyboardEvent) => {
    if ((event.target as Element).closest("button, input, a")) event.stopPropagation();
  };

  return (
    <section
      aria-labelledby="game-over"
      onKeyDown={keepKeys}
      className={cn(
        "animate-sheet absolute inset-0 flex flex-col deck-light rounded-t-3xl bg-card [@media(min-height:700px)]:top-28",
        locked && "pointer-events-none",
      )}
    >
      {/* A cargo ship hovers over the panel wherever there is sky above it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 bottom-full hidden w-32 [@media(min-height:700px)]:block"
      >
        <img
          src={haulerArt.url}
          alt=""
          width={420}
          height={201}
          className="animate-hover relative z-10 w-full"
        />
        <div className="tractor-beam -mt-1.5 h-6 w-full" />
      </div>
      <header className="border-b px-5 pt-6 pb-5">
        <h2
          id="game-over"
          ref={heading}
          tabIndex={-1}
          className="text-base font-medium text-muted-foreground outline-none"
        >
          Game over
        </h2>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <p className="text-6xl leading-none font-extrabold tracking-tight tabular-nums">
            <span className="sr-only">Score </span>
            {score}
          </p>
          <Button
            variant="secondary"
            className="h-11 rounded-full px-5 text-[0.9375rem] font-bold hover:bg-ink/90"
            onClick={async () => setShared(await shareScore(run))}
          >
            Share score
          </Button>
        </div>
        <div className="mt-3 flex min-h-5 justify-between gap-4 text-[0.8125rem] font-medium">
          <p className={newBest ? "text-gilt" : "text-muted-foreground"}>
            {newBest ? "New best" : diff > 0 ? `${diff} short of your best` : "Matched your best"}
          </p>
          <p role="status" className="text-right text-muted-foreground">
            {shared}
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>

      <footer className="border-t px-5 py-4">
        <Button
          className="h-14 w-full rounded-full text-base font-bold"
          disabled={locked}
          onClick={onPlayAgain}
        >
          Play again
        </Button>
      </footer>
    </section>
  );
}
