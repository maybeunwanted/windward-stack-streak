import { describe, expect, it } from "vitest";

import { LEVEL_IDS, LEVELS } from "./orbit-course";
import { playCourse, stepGame, PLAYER_H } from "./orbit-game";
import {
  ARRIVALS,
  bakeStage,
  buildStage,
  checkStage,
  CREW,
  emptyStage,
  FEATURES,
  item,
  parseStages,
  PRIZES,
  type Recipe,
} from "./orbit-world";

/** Every way of arriving, every feature and every prize, in changing company. */
const recipe = (shift: number): Recipe => ({
  name: "Everything",
  finale: "boss",
  cakes: Array.from({ length: 14 }, (_, i) => ({
    arrive: ARRIVALS[(i + shift) % ARRIVALS.length]!,
    top: i % 3 ? "cake" : "icing",
    length: (["short", "medium", "long"] as const)[i % 3]!,
    feature: FEATURES[(i * 5 + shift) % FEATURES.length]!,
    prize: PRIZES[(i + shift) % PRIZES.length]!,
    drones: 1,
    toast: 3,
    saucers: 3,
  })),
});

describe("Stage builder", () => {
  it.each(LEVEL_IDS)("lays out %s drafts so the rocket and every card can be reached", (level) => {
    for (let shift = 0; shift < 42; shift++) {
      const report = checkStage(bakeStage(recipe(shift), level, shift), level);
      expect([shift, report.stuckAt, report.cardsOutOfReach]).toEqual([shift, null, 0]);
      expect(report.doubles).toBeGreaterThanOrEqual(2);
    }
  });
  it("sends fewer enemies on easy than on hard for the same recipe", () => {
    const enemies = LEVEL_IDS.map((l) => checkStage(bakeStage(recipe(0), l), l).enemies);
    expect(enemies).toEqual(LEVEL_IDS.map((l) => 14 * CREW[l]));
  });
  it("says where the chef gets stuck when a gap is too wide", () => {
    const stage = emptyStage("Gap");
    stage.items.push(item("cake", 1500, 400, 300));
    expect(checkStage(stage, "medium").stuckAt).toBe(870);
    stage.items.push(item("wafer", 1080, 380, 200));
    expect(checkStage(stage, "medium").stuckAt).toBeNull();
  });
  it("plays a built stage by the level's rules, to the rocket", () => {
    const stage = emptyStage("Short");
    stage.items = stage.items.filter((i) => i.kind !== "star");
    const g = playCourse(buildStage(stage, "hard"), {
      day: "",
      twist: null,
      level: "hard",
      stage: 1,
      stages: 1,
    });
    expect(g.lives).toBe(LEVELS.hard.hearts);
    g.x = g.end - 60;
    g.y = 400 - PLAYER_H;
    for (let i = 0; i < 60; i++)
      stepGame(g, { left: false, right: true, jump: false, shoot: false }, 1 / 120);
    expect(g.status).toBe("won");
  });
  it("refuses saved data that isn't a stage, and always gives the chef a cake to start on", () => {
    expect(() =>
      parseStages([{ name: "x", items: [{ kind: "lava", x: 0, y: 0, w: 1 }] }]),
    ).toThrow();
    expect(() => parseStages([])).toThrow();
    const [stage] = parseStages([{ name: "x", items: [{ kind: "star", x: 5, y: 5, w: 0 }] }]);
    expect(stage?.items[0]).toMatchObject({ kind: "cake", x: 0, y: 430 });
  });
});
