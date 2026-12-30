import { LEVEL_IDS, LEVELS, type Level } from "@/lib/orbit-course";

/** Easy, medium or hard, with a line on what the chosen one means. */
export function LevelPicker({ level, onPick }: { level: Level; onPick: (level: Level) => void }) {
  return (
    <div className="orbit-levels">
      <div role="group" aria-label="Difficulty">
        {LEVEL_IDS.map((id) => (
          <button key={id} type="button" aria-pressed={level === id} onClick={() => onPick(id)}>
            {LEVELS[id].name}
          </button>
        ))}
      </div>
      <p role="status">{LEVELS[level].brief}</p>
    </div>
  );
}
