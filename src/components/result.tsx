import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { TopScores } from "@/components/top-scores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { utcDateKey } from "@/game/rules";
import { describeRun, formatDay, renderShareCard, shareRun, type ShareOutcome } from "@/game/share";
import type { Run } from "@/game/use-game";
import { BOARD_SIZE, DayClosedError, NAME_MAX, postScore, topScoresQuery } from "@/lib/scores";
import { cn } from "@/lib/utils";

const NAME_KEY = "stack-streak-name";

const SHARE_MESSAGE: Record<ShareOutcome, string> = {
  shared: "Shared.",
  copied: "Score and link copied. Paste them anywhere.",
  cancelled: "",
  failed: "Sharing isn't available here. Save the image instead.",
};

function readSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    // Private browsing can refuse storage; the name is then just not remembered.
  }
}

function ShareCard({ run }: { run: Run }) {
  const { state } = run;
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");

  // Drawn ahead of the tap: phones open the share sheet only straight after one.
  useEffect(() => {
    let current = true;
    let url: string | null = null;
    renderShareCard(state).then(
      (file) => {
        if (!current) return;
        url = URL.createObjectURL(file);
        setCard({ file, url });
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [state]);

  return (
    <section aria-label="Share card">
      <div className="mx-auto aspect-[4/5] w-60 overflow-hidden rounded-lg bg-card shadow-xl ring-1 ring-border">
        {card ? (
          <img
            src={card.url}
            width={1080}
            height={1350}
            alt={`Share card: ${state.score} points, ${describeRun(state)}, ${formatDay(state.dateKey, true)}`}
            className="size-full"
          />
        ) : failed ? (
          <p className="flex size-full items-center justify-center p-6 text-center">
            The card couldn't be drawn, but you can still share your score.
          </p>
        ) : null}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button
          variant="outline"
          className="h-12 text-base font-bold"
          onClick={async () => setMessage(SHARE_MESSAGE[await shareRun(state, card?.file ?? null)])}
        >
          Share score
        </Button>
        {card ? (
          <Button asChild variant="outline" className="h-12 text-base font-bold">
            <a href={card.url} download={card.file.name}>
              Save image
            </a>
          </Button>
        ) : (
          <Button variant="outline" className="h-12 text-base font-bold" disabled>
            Save image
          </Button>
        )}
      </div>
      <p role="status" className="mt-2 text-center text-sm font-medium empty:hidden">
        {message}
      </p>
    </section>
  );
}

function PostScore({ run, today }: { run: Run; today: string }) {
  const { state, id } = run;
  const queryClient = useQueryClient();
  const [name, setName] = useState(readSavedName);
  const board = useQuery(topScoresQuery(today));
  const post = useMutation({
    mutationFn: postScore,
    networkMode: "always",
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["top-scores"] }),
  });

  if (state.score === 0) {
    return <p className="mt-8">Land one block to earn a place on today's board.</p>;
  }

  if (post.isSuccess) {
    const place = (board.data?.findIndex((row) => row.id === id) ?? -1) + 1;
    const last = board.data?.at(-1);
    let message = "Score posted.";
    if (state.dateKey !== today) {
      message = `Score posted for ${formatDay(state.dateKey)}. A new course has started since.`;
    } else if (place > 0) {
      message = `Score posted. You're number ${place} today.`;
    } else if (!board.isFetching && board.data?.length === BOARD_SIZE && last) {
      message = `Score posted. Beat ${last.score} to reach the top ${BOARD_SIZE}.`;
    }
    return (
      <p role="status" className="mt-8 text-lg font-bold text-gold-light">
        {message}
      </p>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (post.isPending) return;
    saveName(name);
    post.mutate({ id, playerName: name, score: state.score, playDate: state.dateKey });
  };

  return (
    <form onSubmit={submit} className="mt-8">
      <label htmlFor="player-name" className="text-base font-bold">
        Name, if you want one
      </label>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <Input
          id="player-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NAME_MAX}
          placeholder="Anonymous"
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="send"
          className="h-12 bg-card text-base md:text-base"
        />
        <Button type="submit" className="h-12 px-5 text-base font-bold" disabled={post.isPending}>
          {post.isPending ? "Posting" : "Post score"}
        </Button>
      </div>
      {post.isError ? (
        <p role="alert" className="mt-3 font-medium">
          {post.error instanceof DayClosedError
            ? "This course has closed, so the score can't be posted. Play again for today's."
            : "Your score wasn't posted. Check your connection, then post it again."}
        </p>
      ) : null}
    </form>
  );
}

export function Result({
  run,
  now,
  onPlayAgain,
}: {
  run: Run;
  now: () => number;
  onPlayAgain: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [today] = useState(() => utcDateKey(now()));
  const newBest = run.state.score > run.previousBest;
  const behind = run.previousBest - run.state.score;

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <div className="animate-result absolute inset-0 flex flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-md px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-10">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-center text-3xl font-extrabold outline-none"
          >
            Game over<span className="sr-only">. You scored {run.state.score}.</span>
          </h1>
          <p className={cn("mt-1 mb-5 text-center font-medium", newBest && "text-gold-light")}>
            {newBest
              ? "New best"
              : behind > 0
                ? `${behind} short of your best`
                : "Matched your best"}
          </p>
          <ShareCard run={run} />
          <PostScore run={run} today={today} />
          <TopScores playDate={today} runId={run.id} />
        </div>
      </div>
      <div className="border-t bg-background px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <Button
          className="mx-auto flex h-14 w-full max-w-md text-lg font-extrabold"
          onClick={onPlayAgain}
        >
          Play again
        </Button>
      </div>
    </div>
  );
}
