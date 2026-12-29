/** Best score on this device. Private browsing can refuse storage; best is then 0. */
const KEY = "stackStreakBest";

export function bestScore(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score: number) {
  try {
    if (score > bestScore()) localStorage.setItem(KEY, String(score));
  } catch {
    // Nothing to do: the run itself is unaffected.
  }
}
