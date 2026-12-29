import { describe, expect, it } from "vitest";
import {
  createCourse,
  newGame,
  nextStage,
  stepGame,
  GROUND,
  PLAYER_H,
  STAGES,
  type EnemyKind,
} from "./orbit-game";
const idle = { left: false, right: false, jump: false };
describe("Orbit Oven rules", () => {
  it("gives everyone the same course on the same UTC day and changes it tomorrow", () => {
    expect(createCourse("2026-12-29")).toEqual(createCourse("2026-12-29"));
    expect(createCourse("2026-12-30")).not.toEqual(createCourse("2026-12-29"));
  });
  it("bounds every required ground gap below the full jump range", () => {
    for (let day = 1; day <= 31; day++) {
      for (let stage = 1; stage <= STAGES.length; stage++) {
        const ground = createCourse(
          `2026-12-${String(day).padStart(2, "0")}`,
          stage,
        ).platforms.filter((p) => p.kind === "cake");
        for (let i = 1; i < ground.length; i++) {
          const prev = ground[i - 1]!;
          expect(ground[i]!.x - prev.x - prev.w).toBeLessThanOrEqual(110);
        }
      }
    }
  });
  it("ends a run when the 180-second timer expires", () => {
    const g = newGame("2026-12-29");
    g.time = 1 / 240;
    stepGame(g, idle, 1 / 120);
    expect(g.time).toBe(0);
    expect(g.status).toBe("over");
  });
  it("awards 150 points when a falling chef stomps a drone", () => {
    const g = newGame("2026-12-29");
    const e = g.enemies[0]!;
    g.x = e.x;
    g.y = e.y - PLAYER_H;
    g.vy = 100;
    stepGame(g, idle, 1 / 120);
    expect(e.alive).toBe(false);
    expect(g.score).toBe(150);
  });
  it("awards a pastry once, for 100 points", () => {
    const g = newGame("2026-12-29");
    const t = g.treats[0]!;
    g.x = t.x - 15;
    stepGame(g, idle, 1 / 120);
    stepGame(g, idle, 1 / 120);
    expect(g.score).toBe(100);
    expect(g.collected).toBe(1);
  });
  it("jumps from a deck and lands back on it", () => {
    const g = newGame("2026-12-29");
    stepGame(g, { ...idle, jump: true }, 1 / 120);
    expect(g.y).toBeLessThan(GROUND - PLAYER_H);
    for (let i = 0; i < 160; i++) stepGame(g, idle, 1 / 120);
    expect(g.grounded).toBe(true);
    expect(g.y).toBe(GROUND - PLAYER_H);
  });
  it("gives an espresso eight seconds of power and 200 points", () => {
    const g = newGame("2026-12-29");
    const t = g.treats.find((t) => t.power)!;
    g.x = t.x - 15;
    g.y = t.y - 22;
    stepGame(g, idle, 1 / 120);
    expect(g.power).toBe(8);
    expect(g.score).toBe(200);
  });
  it("takes one heart per fall and ends after three", () => {
    const g = newGame("2026-12-29");
    for (let i = 0; i < 3; i++) {
      g.y = 800;
      stepGame(g, idle, 1 / 120);
    }
    expect(g.lives).toBe(0);
    expect(g.status).toBe("over");
  });
  it("puts more enemies in every stage than in the one before", () => {
    const counts = STAGES.map((_, i) => createCourse("2026-12-29", i + 1).enemies.length);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1]!);
  });
  it.each<EnemyKind>(["toast", "saucer"])("sends %s at the chef once the chef is near", (kind) => {
    const g = newGame("2026-12-29", 4);
    const e = g.enemies.find((e) => e.kind === kind)!;
    g.enemies = [e];
    const start = e.x;
    g.x = 0;
    e.x = 700;
    stepGame(g, idle, 1 / 120);
    expect(e.x).toBe(700);
    e.x = Math.min(start, 500);
    for (let i = 0; i < 60; i++) stepGame(g, idle, 1 / 120);
    expect(e.x).toBeLessThan(Math.min(start, 500) - 40);
  });
  it("carries points into the next stage and gives one heart back, up to three", () => {
    const g = newGame("2026-12-29");
    g.lives = 1;
    g.x = g.end - 40;
    stepGame(g, idle, 1 / 120);
    expect(g.status).toBe("cleared");
    const next = nextStage(g);
    expect([next.stage, next.score, next.lives, next.status]).toEqual([2, g.score, 2, "play"]);
    next.lives = 3;
    expect(nextStage(next).lives).toBe(3);
  });
  it("awards the delivery bonus once and freezes the final score", () => {
    const g = newGame("2026-12-29", STAGES.length);
    g.x = g.end - 40;
    g.time = 100;
    stepGame(g, idle, 1 / 120);
    expect(g.status).toBe("won");
    expect(g.score).toBe(1990);
    stepGame(g, idle, 1 / 120);
    expect(g.score).toBe(1990);
  });
});
