import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/game/share";
import { BOARD_SIZE, topScoresQuery } from "@/lib/scores";
import { cn } from "@/lib/utils";

export function TopScores({ playDate, runId }: { playDate: string; runId: string }) {
  const { data, isPending, isError, refetch, isFetching } = useQuery(topScoresQuery(playDate));

  return (
    <section aria-labelledby="top-title" className="mt-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="top-title" className="text-2xl font-extrabold">
          Today's top {BOARD_SIZE}
        </h2>
        <p className="shrink-0 text-sm text-muted-foreground">{formatDay(playDate)} UTC</p>
      </div>

      {isPending ? (
        <div role="status" className="mt-4 space-y-2">
          <span className="sr-only">Loading scores</span>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-11 rounded-md bg-card motion-safe:animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-4">
          <p>The scores didn't load. Check your connection.</p>
          <Button
            variant="outline"
            className="mt-3 h-11 px-5 font-bold"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {isFetching ? "Loading" : "Load scores again"}
          </Button>
        </div>
      ) : data.length === 0 ? (
        <p className="mt-4">No scores yet today. Post yours to open the board.</p>
      ) : (
        <ol className="mt-3">
          {data.map((row, i) => {
            const mine = row.id === runId;
            return (
              <li
                key={row.id}
                aria-current={mine ? "true" : undefined}
                className={cn(
                  "grid min-h-11 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-2 border-b px-2",
                  mine && "rounded-md border-transparent bg-primary text-primary-foreground",
                )}
              >
                <span className="font-semibold tabular-nums">{i + 1}</span>
                <span className="truncate font-medium">
                  {row.player_name ?? "Anonymous"}
                  {mine ? " (you)" : null}
                </span>
                <span className="text-lg font-extrabold tabular-nums">{row.score}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
