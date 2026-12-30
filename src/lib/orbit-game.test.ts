import { describe, expect, it } from "vitest";
import { createCourse, GROUND, isDeck, STAGES, twistFor, type EnemyKind } from "./orbit-course";
import {
  deckAt,
  newGame as newDay,
  nextStage,
  stepGame,
  PLAYER_H,
  PLAYER_W,
  type Game,
  type Input,
} from "./orbit-game";

const idle: Input = { left: false, right: false, jump: false, shoot: false };
/** A day whose twist (extra-bouncy jelly) leaves points, speed and jumps as they are. */
const newGame = (day: string, stage = 1) => newDay(day, stage, "bouncy");
const run = (g: Game, input: Input, seconds: number) => {
  for (let i = 0; i < seconds * 120; i++) stepGame(g, input, 1 / 120);
};
/** Puts the chef on a platform with nothing else around. */
const standOn = (g: Game, p: Game["platforms"][number]) => {
  g.enemies = [];
  g.treats = [];
  g.x = p.x + p.w / 2 - PLAYER_W / 2;
  g.y = p.y - PLAYER_H;
  g.vy = 0;
};
describe("Orbit Oven rules", () => {
  it("gives everyone the same course on the same UTC day and changes it tomorrow", () => {
    expect(createCourse("2026-12-29")).toEqual(createCourse("2026-12-29"));
    expect(createCourse("2026-12-30")).not.toEqual(createCourse("2026-12-29"));
  });
  it("keeps every gap and step on the main path within one plain jump", () => {
    for (let day = 1; day <= 31; day++) {
      for (let stage = 1; stage <= STAGES.length; stage++) {
        const { platforms } = createCourse(`2026-12-${String(day).padStart(2, "0")}`, stage);
        const decks = platforms.filter(isDeck);
        for (let i = 1; i < decks.length; i++) {
          const from = decks[i - 1]!;
          const to = decks[i]!;
          const stones = platforms.filter((p) => p.x >= from.x + from.w && p.x + p.w <= to.x);
          const path = [from, ...stones.filter((p) => Math.abs(p.homeY - to.y) < 90), to];
          for (let j = 1; j < path.length; j++) {
            const a = path[j - 1]!;
            const b = path[j]!;
            const gap = b.homeX + b.driftX - (a.homeX - a.driftX) - a.w;
            expect(gap).toBeLessThanOrEqual(110);
            expect(a.homeY + a.driftY - (b.homeY - b.driftY)).toBeLessThanOrEqual(80);
          }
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
    g.treats = [];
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
  it("climbs far above the first cake in every stage", () => {
    STAGES.forEach((_, i) => {
      const top = Math.min(...createCourse("2026-12-29", i + 1).platforms.map((p) => p.y));
      expect(GROUND - top).toBeGreaterThan(450);
    });
  });
  it("hides three recipe cards in every stage, with a bonus for the full recipe", () => {
    const g = newGame("2026-12-29");
    const cards = g.treats.filter((t) => t.kind === "card");
    expect(cards).toHaveLength(3);
    g.enemies = [];
    g.treats = cards;
    for (const t of cards) {
      g.x = t.x - 15;
      g.y = t.y - 22;
      stepGame(g, idle, 1 / 120);
    }
    expect([g.cards, g.score]).toEqual([3, 2500]);
  });
  it("gives an espresso eight seconds of power and 200 points", () => {
    const g = newGame("2026-12-29");
    const t = g.treats.find((t) => t.kind === "espresso")!;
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
  it("brings the chef back at least 100 short of the edge after running off a cake", () => {
    const g = newGame("2026-12-29");
    const deck = g.decks[0]!;
    standOn(g, deck);
    for (let i = 0; i < 600 && g.lives === 3; i++) stepGame(g, { ...idle, right: true }, 1 / 120);
    expect(g.lives).toBe(2);
    expect(g.x + PLAYER_W).toBeLessThanOrEqual(deck.x + deck.w - 100);
  });
  it("throws a spark that defeats an enemy ahead, only once a blossom is picked up", () => {
    const g = newGame("2026-12-29");
    const blossom = g.treats.find((t) => t.kind === "blossom")!;
    const e = g.enemies[0]!;
    standOn(g, g.decks[0]!);
    g.enemies = [e];
    Object.assign(e, { x: g.x + 150, home: g.x + 150, range: 1, speed: 0 });
    run(g, { ...idle, shoot: true }, 1);
    expect(e.alive).toBe(true);
    g.treats = [Object.assign(blossom, { x: g.x + 15, y: g.y + 22 })];
    run(g, { ...idle, shoot: true }, 1);
    expect(g.armed).toBe(true);
    expect(e.alive).toBe(false);
    expect(g.score).toBe(200 + 150);
  });
  it("loses the weapon instead of a heart when touched, then a heart", () => {
    const g = newGame("2026-12-29");
    const e = g.enemies[0]!;
    g.armed = true;
    const meet = () => {
      g.invincible = 0;
      g.x = e.x;
      g.y = e.y - 5;
      g.vy = 0;
      stepGame(g, idle, 1 / 120);
    };
    meet();
    expect([g.armed, g.lives]).toEqual([false, 3]);
    meet();
    expect(g.lives).toBe(2);
  });
  it("multiplies defeats chained without touching down, and starts again after landing", () => {
    const g = newGame("2026-12-29");
    const foes = g.enemies.slice(0, 3);
    g.enemies = foes;
    g.treats = [];
    const stomp = (e: (typeof foes)[number]) => {
      g.x = e.x;
      g.y = e.y - PLAYER_H;
      g.vy = 100;
      stepGame(g, idle, 1 / 120);
    };
    stomp(foes[0]!);
    stomp(foes[1]!);
    expect(g.score).toBe(150 + 300);
    run(g, idle, 1.5);
    expect(g.grounded).toBe(true);
    stomp(foes[2]!);
    expect(g.score).toBe(150 + 300 + 150);
  });
  it("throws the chef far higher from jelly than a jump can", () => {
    const g = newDay("2026-12-29", 1, "glaze");
    const jelly = g.platforms.find((p) => p.kind === "jelly")!;
    standOn(g, jelly);
    g.y -= 20;
    let top = g.y;
    for (let i = 0; i < 120; i++) {
      stepGame(g, idle, 1 / 120);
      top = Math.min(top, g.y);
    }
    expect(jelly.y - PLAYER_H - top).toBeGreaterThan(250);
  });
  it("drops a crumbly wafer under the chef and bakes it again", () => {
    const g = newGame("2026-12-29");
    const wafer = g.platforms.find((p) => p.kind === "crumbly")!;
    standOn(g, wafer);
    run(g, idle, 0.5);
    expect(g.on).toBe(wafer);
    run(g, idle, 0.5);
    expect(g.on).not.toBe(wafer);
    standOn(g, g.decks[0]!);
    run(g, idle, 3);
    standOn(g, wafer);
    run(g, idle, 0.2);
    expect(g.on).toBe(wafer);
  });
  it("carries the chef on a moving cake", () => {
    const g = newGame("2026-12-29");
    const float = g.platforms.find((p) => p.kind === "float")!;
    standOn(g, float);
    const offset = g.x - float.x;
    run(g, idle, 3);
    expect(g.on).toBe(float);
    expect(g.x - float.x).toBeCloseTo(offset, 3);
  });
  it("slides further on icing than on cake", () => {
    const slide = (twist: "bouncy" | "glaze") => {
      const g = newDay("2026-12-29", 1, twist);
      standOn(g, g.decks[0]!);
      run(g, { ...idle, right: true }, 0.8);
      const x = g.x;
      run(g, idle, 0.5);
      return g.x - x;
    };
    expect(slide("glaze")).toBeGreaterThan(slide("bouncy") * 2);
  });
  it("changes the kitchen twist every day, the same for everyone", () => {
    const week = [27, 28, 29, 30, 31].map((d) => twistFor(`2026-12-${d}`).id);
    expect(new Set(week).size).toBe(5);
    expect(newDay("2026-12-29").twist).toBe(week[2]);
  });
  it("doubles pastry points on a double pastries day", () => {
    const g = newDay("2026-12-29", 1, "pastries");
    g.x = g.treats[0]!.x - 15;
    stepGame(g, idle, 1 / 120);
    expect(g.score).toBe(200);
  });
  it("puts a boss before the last rocket only, beaten by landings and sparks", () => {
    for (let stage = 1; stage < STAGES.length; stage++)
      expect(newGame("2026-12-29", stage).boss).toBeNull();
    const g = newGame("2026-12-29", STAGES.length);
    const b = g.boss!;
    standOn(g, deckAt(g, g.end));
    g.x = g.end - 40;
    stepGame(g, idle, 1 / 120);
    expect(g.status).toBe("play");
    b.x = g.x - 20;
    b.y = b.floor - 86;
    g.y = b.y - PLAYER_H - 1;
    g.vy = 200;
    stepGame(g, idle, 1 / 120);
    expect(b.hp).toBe(b.maxHp - 3);
    b.hp = 1;
    g.embers = [{ x: b.x + 50, y: b.y + 40, vx: 0, vy: 0, life: 1 }];
    stepGame(g, idle, 1 / 120);
    expect(b.alive).toBe(false);
    expect(g.score).toBe(3000);
    run(g, idle, 3);
    expect(g.status).toBe("won");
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
    standOn(g, deckAt(g, g.end));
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
    g.boss = null;
    standOn(g, deckAt(g, g.end));
    g.x = g.end - 40;
    g.time = 100;
    stepGame(g, idle, 1 / 120);
    expect(g.status).toBe("won");
    expect(g.score).toBe(1990);
    stepGame(g, idle, 1 / 120);
    expect(g.score).toBe(1990);
  });
});
