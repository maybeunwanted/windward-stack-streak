import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NAME_MAX } from "@/lib/scores";

/** Asked once, after the first run. An empty answer means anonymous. */
export function NamePrompt({ onAnswer }: { onAnswer: (name: string) => void }) {
  const [name, setName] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onAnswer(name);
  };

  return (
    <form onSubmit={submit} className="mb-7 rounded-2xl bg-accent p-4">
      <label htmlFor="player-name" className="text-base font-bold">
        Add a name to the board?
      </label>
      <p id="player-name-note" className="mt-1.5 text-[0.8125rem] leading-5 text-muted-foreground">
        It's optional, and shown with your scores.
      </p>
      <Input
        id="player-name"
        aria-describedby="player-name-note"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={NAME_MAX}
        placeholder="Up to 12 letters"
        autoComplete="nickname"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        className="mt-3 h-12 rounded-xl bg-card px-4 text-base md:text-base"
      />
      <div className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-[1fr_auto]">
        <Button
          type="submit"
          variant="outline"
          className="h-11 rounded-full border-ink bg-transparent text-sm font-bold"
          disabled={name.trim() === ""}
        >
          Use this name
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-11 rounded-full px-3 text-[0.8125rem] font-medium text-muted-foreground"
          onClick={() => onAnswer("")}
        >
          Stay anonymous
        </Button>
      </div>
    </form>
  );
}
