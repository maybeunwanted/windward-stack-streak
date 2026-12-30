import { LEVEL_IDS, type Level } from "./orbit-course";
import type { Ghost } from "./orbit-ghost";

/** Suits are for fun: they never change how the game plays. */
export const LOOKS = [
  { id: "mint", name: "Mint", goal: "", swatch: "#58cfae" },
  { id: "berry", name: "Berry", goal: "Find 5 recipe cards", swatch: "#d63fa4" },
  { id: "cocoa", name: "Cocoa", goal: "Reach stage 4", swatch: "#9a6238" },
  { id: "starlight", name: "Starlight", goal: "Beat the Toastmaster", swatch: "#6f7cf5" },
] as const;
export type LookId = (typeof LOOKS)[number]["id"];

/** Kept on this device only, like the player's name. */
export interface Progress {
  look: LookId;
  /** The difficulty chosen last. */
  level: Level;
  /** Recipe cards found over all runs. */
  cards: number;
  bestStage: number;
  beatBoss: boolean;
}
export const FRESH: Progress = {
  look: "mint",
  level: "medium",
  cards: 0,
  bestStage: 1,
  beatBoss: false,
};

export function isUnlocked(p: Progress, look: LookId): boolean {
  switch (look) {
    case "mint":
      return true;
    case "berry":
      return p.cards >= 5;
    case "cocoa":
      return p.bestStage >= 4;
    case "starlight":
      return p.beatBoss;
  }
}
/** Adds a finished run, and says which suits it unlocked. */
export function addRun(p: Progress, run: { cards: number; stage: number; beatBoss: boolean }) {
  const progress: Progress = {
    ...p,
    cards: p.cards + run.cards,
    bestStage: Math.max(p.bestStage, run.stage),
    beatBoss: p.beatBoss || run.beatBoss,
  };
  const unlocked = LOOKS.filter((l) => !isUnlocked(p, l.id) && isUnlocked(progress, l.id));
  return { progress, unlocked: unlocked.map((l) => l.name) };
}

const PROGRESS_KEY = "orbitProgress";
const GHOST_KEY = "orbitGhost";
// Private browsing can refuse storage; these then last until the page closes.
const memory = new Map<string, string>();

function read(key: string): unknown {
  let text = memory.get(key);
  try {
    text ??= localStorage.getItem(key) ?? undefined;
  } catch {
    // Kept in memory above.
  }
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  const text = JSON.stringify(value);
  memory.set(key, text);
  try {
    localStorage.setItem(key, text);
  } catch {
    // Kept in memory above.
  }
}

export function readProgress(): Progress {
  const saved = read(PROGRESS_KEY);
  const progress: Progress = { ...FRESH, ...(saved && typeof saved === "object" ? saved : {}) };
  if (!LEVEL_IDS.includes(progress.level)) progress.level = "medium";
  return isUnlocked(progress, progress.look) ? progress : { ...progress, look: "mint" };
}
export const saveProgress = (progress: Progress) => write(PROGRESS_KEY, progress);

/** Each level has its own course, so each keeps its own ghost. */
const ghostKey = (level: Level) => (level === "medium" ? GHOST_KEY : `${GHOST_KEY}-${level}`);
export function readGhost(day: string, level: Level): Ghost | null {
  const saved = read(ghostKey(level)) as Ghost | null;
  return saved?.day === day && Array.isArray(saved.stages) ? saved : null;
}
/** Keeps the better of two runs from the same day. */
export function saveGhost(run: Ghost, level: Level) {
  const best = readGhost(run.day, level);
  if (!best || run.score > best.score) write(ghostKey(level), run);
}
