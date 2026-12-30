import { beforeEach, describe, expect, it } from "vitest";
import { newGame, stepGame } from "./orbit-game";
import { createRecorder, ghostAt } from "./orbit-ghost";
import { addRun, isUnlocked, readGhost, readProgress, saveGhost } from "./orbit-progress";

describe("Suits", () => {
  it("unlocks berry after 5 cards, cocoa at stage 4 and starlight by beating the boss", () => {
    const start = readProgress();
    const first = addRun(start, { cards: 4, stage: 3, beatBoss: false });
    expect(first.unlocked).toEqual([]);
    const second = addRun(first.progress, { cards: 1, stage: 4, beatBoss: false });
    expect(second.unlocked).toEqual(["Berry", "Cocoa"]);
    expect(isUnlocked(second.progress, "starlight")).toBe(false);
    const third = addRun(second.progress, { cards: 0, stage: 5, beatBoss: true });
    expect(third.unlocked).toEqual(["Starlight"]);
  });
});

describe("Ghost baker", () => {
  beforeEach(() => localStorage.clear());
  it("replays the run at the moments it happened", () => {
    const right = { left: false, right: true, jump: false, shoot: false };
    const g = newGame("2026-12-29");
    const recorder = createRecorder(g.day);
    let middle = 0;
    for (let i = 1; i <= 240; i++) {
      stepGame(g, right, 1 / 120);
      recorder.track(g);
      if (i === 120) middle = g.x;
    }
    const again = newGame("2026-12-29");
    again.time -= 1;
    const ghost = ghostAt(recorder.finish(500), again)!;
    expect(Math.abs(ghost.x - middle)).toBeLessThan(5);
    expect(ghostAt(recorder.finish(500), newGame("2026-12-30"))).toBeNull();
  });
  it("keeps a ghost for each level", () => {
    saveGhost({ day: "2026-12-29", score: 900, stages: [[1, 1]] }, "easy");
    expect(readGhost("2026-12-29", "easy")?.score).toBe(900);
    expect(readGhost("2026-12-29", "hard")).toBeNull();
  });
  it("keeps the best run of the day and forgets it the next day", () => {
    saveGhost({ day: "2026-12-29", score: 900, stages: [[1, 1]] }, "medium");
    saveGhost({ day: "2026-12-29", score: 400, stages: [[2, 2]] }, "medium");
    expect(readGhost("2026-12-29", "medium")?.score).toBe(900);
    expect(readGhost("2026-12-30", "medium")).toBeNull();
    saveGhost({ day: "2026-12-30", score: 100, stages: [[3, 3]] }, "medium");
    expect(readGhost("2026-12-30", "medium")?.score).toBe(100);
  });
});
