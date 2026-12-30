import { useState } from "react";
import { Lock } from "lucide-react";

import { isUnlocked, LOOKS, type LookId, type Progress } from "@/lib/orbit-progress";

export function SuitPicker({
  progress,
  onPick,
}: {
  progress: Progress;
  onPick: (look: LookId) => void;
}) {
  const [asked, setAsked] = useState<LookId | null>(null);
  const shown = LOOKS.find((l) => l.id === (asked ?? progress.look)) ?? LOOKS[0];
  const locked = !isUnlocked(progress, shown.id);
  return (
    <div className="orbit-suits">
      <div role="group" aria-label="Suit">
        {LOOKS.map((l) => {
          const open = isUnlocked(progress, l.id);
          return (
            <button
              key={l.id}
              style={{ background: l.swatch }}
              aria-pressed={progress.look === l.id}
              aria-label={open ? `${l.name} suit` : `${l.name} suit, locked. ${l.goal}`}
              onClick={() => {
                setAsked(l.id);
                if (open) onPick(l.id);
              }}
            >
              {open ? null : <Lock size={14} strokeWidth={3} />}
            </button>
          );
        })}
      </div>
      <span role="status">
        {shown.name} suit
        {locked ? <small>{shown.goal}</small> : null}
      </span>
    </div>
  );
}
