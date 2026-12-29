/** The player's name lives on this device only. "" means they chose to stay anonymous. */
const KEY = "stackStreakName";

// Private browsing can refuse storage; the answer then lasts until the page closes.
let remembered: string | null = null;

/** null until the player has been asked. */
export function readName(): string | null {
  try {
    return localStorage.getItem(KEY) ?? remembered;
  } catch {
    return remembered;
  }
}

export function saveName(name: string) {
  remembered = name;
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // Kept in memory above.
  }
}
