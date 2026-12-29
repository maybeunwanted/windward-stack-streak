import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";

import skyArt from "@/assets/space/sky.webp.asset.json";
import { Leaderboard, type SendState } from "@/components/leaderboard";
import { NamePrompt } from "@/components/name-prompt";
import { StackStreak, type GameOver } from "@/components/stack-streak";
import { utcDay } from "@/lib/daily";
import { readName, saveName } from "@/lib/player-name";
import { DayClosedError, cleanName, newRunId, postScore } from "@/lib/scores";

interface Run extends GameOver {
  id: string;
}

/** The game with today's leaderboard around it. */
export function DailyChallenge({ serverTime }: { serverTime: number }) {
  // How far this device's clock is from the server's, so a wrong date can't change the challenge.
  const [clockOffset] = useState(() => serverTime - Date.now());
  const today = useCallback(() => utcDay(Date.now() + clockOffset), [clockOffset]);

  // A page left open overnight shows the new date when the player comes back.
  const [, setShownDay] = useState(today);
  useEffect(() => {
    const refresh = () => setShownDay(today());
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [today]);

  const [run, setRun] = useState<Run | null>(null);
  const [asking, setAsking] = useState(false);
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: postScore,
    networkMode: "always",
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["top-scores"] }),
  });

  const submit = ({ id, score, playDate }: Run, playerName: string) =>
    send.mutate({ id, score, playDate, playerName });

  const handleGameOver = (result: GameOver) => {
    const finished = { ...result, id: newRunId() };
    setRun(finished);
    const name = readName();
    // Scores can't be edited later, so the first one waits for the name.
    if (name === null) setAsking(true);
    else submit(finished, name);
  };

  const answer = (typed: string) => {
    if (!run) return;
    const name = cleanName(typed) ?? "";
    saveName(name);
    setAsking(false);
    submit(run, name);
  };

  let sendState: SendState = "sending";
  if (asking) sendState = "asking";
  else if (send.isSuccess) sendState = "sent";
  else if (send.isError) sendState = send.error instanceof DayClosedError ? "closed" : "failed";

  return (
    <main className="fixed inset-0 flex justify-center pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] stage:items-center stage:p-6">
      <h1 className="sr-only">Stack Streak</h1>
      {/* Wide screens: the same sky, out of focus, behind the game. */}
      <img
        src={skyArt.url}
        alt=""
        width={1152}
        height={2496}
        className="absolute inset-0 hidden size-full scale-110 object-cover object-[50%_72%] opacity-45 blur-2xl stage:block"
      />
      <div className="relative flex size-full max-w-[480px] items-center">
        <StackStreak
          today={today}
          onGameOver={handleGameOver}
          // Playing on without answering counts as staying anonymous.
          onStart={() => asking && answer("")}
        >
          {asking ? <NamePrompt onAnswer={answer} /> : null}
          {run ? (
            <Leaderboard
              run={run}
              sendState={sendState}
              onRetry={() => submit(run, readName() ?? "")}
            />
          ) : null}
        </StackStreak>
      </div>
    </main>
  );
}
