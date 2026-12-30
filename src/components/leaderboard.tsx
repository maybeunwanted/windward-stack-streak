import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/daily";
import { LEVELS, type Level } from "@/lib/orbit-course";
import { BOARD_SIZE, topScoresQuery, orbitScoresQuery } from "@/lib/scores";
import { cn } from "@/lib/utils";

/** The game's block colours, in the order it uses them. */
const HULLS = ["bg-hull-1", "bg-hull-2", "bg-hull-3", "bg-hull-4", "bg-hull-5", "bg-hull-6"];

export type SendState = "asking" | "sending" | "sent" | "failed" | "closed";

export function Leaderboard({
  run,
  sendState,
  onRetry,
  level,
}: {
  run: { id: string; score: number; playDate: string };
  sendState: SendState;
  onRetry: () => void;
  /** Set for Orbit Oven, which keeps a board for each level. Left out, it is Stack Streak's. */
  level?: Level;
}) {
  const board = useQuery(
    level ? orbitScoresQuery(run.playDate, level) : topScoresQuery(run.playDate),
  );
  const rows = board.data ?? [];
  const listed = rows.some((row) => row.id === run.id);
  // Until the new score has arrived, an empty board is still loading.
  const loading =
    board.isPending ||
    (rows.length === 0 && (sendState === "sending" || (sendState === "sent" && board.isFetching)));
  const lowest = rows.length === BOARD_SIZE ? rows.at(-1) : undefined;
  const missedBoard = sendState === "sent" && !listed && !board.isFetching && lowest;

  const reveal = useCallback((row: HTMLLIElement | null) => {
    row?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <section aria-labelledby="board-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="board-title" className="text-lg font-bold">
          Today's top {BOARD_SIZE}
        </h3>
        <p className="text-[0.8125rem] font-medium text-muted-foreground">
          {level ? `${LEVELS[level].name} · ` : ""}
          {formatDay(run.playDate)}
        </p>
      </div>

      {sendState === "failed" ? (
        <div role="alert" className="mt-4 rounded-2xl bg-accent p-4 text-sm leading-6">
          <p>Your score wasn't sent. Check your connection.</p>
          <Button
            variant="outline"
            className="mt-3 h-11 rounded-full border-ink bg-transparent px-5 text-sm font-bold"
            onClick={onRetry}
          >
            Send it again
          </Button>
        </div>
      ) : null}
      {sendState === "closed" ? (
        <p role="alert" className="mt-4 text-sm leading-6">
          This day's board has closed, so the score wasn't added. Play again for today's.
        </p>
      ) : null}
      {missedBoard ? (
        <p role="status" className="mt-3 text-sm leading-6 text-muted-foreground">
          Your {run.score} was sent. Beat {missedBoard.score} to reach the board.
        </p>
      ) : null}

      {loading ? (
        <div role="status" className="mt-4 space-y-2">
          <span className="sr-only">Loading scores</span>
          {HULLS.slice(0, 4).map((hull) => (
            <div key={hull} className="h-11 rounded-lg bg-accent motion-safe:animate-pulse" />
          ))}
        </div>
      ) : board.isError && rows.length === 0 ? (
        <div className="mt-4 text-sm leading-6">
          <p>The scores didn't load. Check your connection.</p>
          <Button
            variant="outline"
            className="mt-3 h-11 rounded-full border-ink bg-transparent px-5 text-sm font-bold"
            disabled={board.isFetching}
            onClick={() => void board.refetch()}
          >
            {board.isFetching ? "Loading" : "Load them again"}
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          {sendState === "asking"
            ? "No scores yet today. Yours will be the first."
            : "No scores yet today."}
        </p>
      ) : (
        <ol className="mt-4 space-y-1">
          {rows.map((row, i) => {
            const mine = row.id === run.id;
            return (
              <li
                key={row.id}
                ref={mine ? reveal : undefined}
                aria-current={mine ? "true" : undefined}
                className={cn(
                  "grid h-12 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg pr-3 pl-1.5",
                  mine && "hull bg-gilt text-night",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 items-center justify-center rounded-sm text-[0.8125rem] font-bold tabular-nums",
                    mine ? "text-night" : ["hull text-night", HULLS[i % HULLS.length]],
                  )}
                >
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "truncate text-sm font-medium",
                    !mine && !row.player_name && "text-muted-foreground",
                  )}
                >
                  {row.player_name ?? "Anonymous"}
                  {mine ? <span className="sr-only">, this run</span> : null}
                </span>
                <span className="text-base font-bold tabular-nums">{row.score}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
