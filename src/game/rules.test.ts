// @vitest-environment node
// The rules must run without a browser, so this file runs without a DOM.
import { describe, expect, it } from "vitest";

import {
  RULES,
  advance,
  createGame,
  gustAfter,
  heightOf,
  isGold,
  moverPosition,
  pointsFor,
  tap,
  toleranceFor,
  utcDateKey,
  type GameState,
} from "./rules";

const DAY = "2026-12-29";

function topOf(state: GameState) {
  const top = state.blocks[state.blocks.length - 1];
  if (!top) throw new Error("no tower");
  return top;
}

const started = () => tap(createGame(DAY));

/** Drops the current block `offset` away from the centre of the tower. */
function landAt(state: GameState, offset: number): GameState {
  const falling = tap({ ...state, mover: { ...state.mover, x: topOf(state).x + offset } });
  let next = falling;
  while (next.phase === "falling") next = advance(next, RULES.stepMs);
  return next;
}

const course = (day: string) =>
  Array.from({ length: 60 }, (_, i) => [gustAfter(day, i + 1), isGold(day, i + 1)]);

describe("daily challenge", () => {
  it("uses the UTC date, whatever the player's time zone", () => {
    expect(utcDateKey(Date.parse("2026-12-29T23:30:00-05:00"))).toBe("2026-12-30");
    expect(utcDateKey(Date.parse("2026-12-30T01:30:00+02:00"))).toBe("2026-12-29");
  });

  it("gives the same wind and gold on the same date, and a new course the next day", () => {
    expect(course(DAY)).toEqual(course(DAY));
    expect(course(DAY)).not.toEqual(course("2026-12-30"));
  });

  it("gives a careful and a careless player the same gold and gusts", () => {
    let careful = started();
    let careless = started();
    for (let i = 1; i <= 14; i += 1) {
      expect(careful.mover.gold).toBe(isGold(DAY, i));
      expect(careless.mover.gold).toBe(isGold(DAY, i));
      careful = landAt(careful, 0);
      careless = landAt(careless, 0.041 - (i > 3 ? 0.005 : -0.02));
      const gust = gustAfter(DAY, i);
      if (gust !== 0) {
        expect(careful.wind).toBeCloseTo(gust * RULES.windPower);
        expect(careless.wind).toBeCloseTo(gust * RULES.windPower);
      }
    }
    expect(careless.streak).toBe(0);
  });

  it("starts a gust after every tenth block and at no other time", () => {
    for (let landed = 1; landed <= 200; landed += 1) {
      expect(gustAfter(DAY, landed) !== 0).toBe(landed % 10 === 0);
    }
  });

  it("has no gold in the first four blocks", () => {
    for (let i = 1; i <= RULES.goldAfter; i += 1) expect(isGold(DAY, i)).toBe(false);
    expect(course(DAY).some(([, gold]) => gold)).toBe(true);
  });
});

describe("dropping", () => {
  it("waits for the first tap", () => {
    const ready = createGame(DAY);
    expect(advance(ready, 5000)).toBe(ready);
    expect(advance(tap(ready), 100).mover.x).toBeCloseTo(0.045);
  });

  it("cuts off the overhang and ends the streak", () => {
    const streaking = landAt(started(), 0);
    expect(streaking.streak).toBe(1);

    const right = landAt(streaking, 0.1);
    expect(topOf(right).x).toBeCloseTo(0.3);
    expect(topOf(right).width).toBeCloseTo(0.5);
    expect(right.last?.offcut?.x).toBeCloseTo(0.8);
    expect(right.last?.offcut?.width).toBeCloseTo(0.1);
    expect(right.streak).toBe(0);
    expect(right.bestStreak).toBe(1);

    const left = landAt(streaking, -0.1);
    expect(topOf(left).x).toBeCloseTo(0.2);
    expect(left.last?.offcut?.x).toBeCloseTo(0.1);
  });

  it("keeps the tower's position and width on a perfect drop", () => {
    let state = started();
    for (let i = 1; i <= 6; i += 1) {
      state = landAt(state, RULES.minTolerance);
      expect(state.streak).toBe(i);
      expect(topOf(state)).toMatchObject({ x: 0.2, width: 0.6 });
    }
  });

  it("is forgiving for three blocks, then tightens to a limit", () => {
    expect(toleranceFor(2)).toBeCloseTo(0.0544);
    expect(toleranceFor(3)).toBeCloseTo(0.034);
    expect(toleranceFor(4)).toBeCloseTo(0.03315);
    expect(toleranceFor(500)).toBe(0.009);
  });

  it("ends the run on a miss and ignores later taps", () => {
    const scored = landAt(started(), 0);
    const over = landAt(scored, 0.6);
    expect(over.phase).toBe("over");
    expect(over.score).toBe(scored.score);
    expect(heightOf(over)).toBe(1);
    expect(advance(tap(over), 1000)).toBe(over);
  });
});

describe("score", () => {
  it("adds the streak up to eight", () => {
    expect(pointsFor(0, false)).toBe(1);
    expect(pointsFor(1, false)).toBe(2);
    expect(pointsFor(8, false)).toBe(9);
    expect(pointsFor(40, false)).toBe(9);
  });

  it("triples gold only on a perfect drop", () => {
    expect(pointsFor(0, true)).toBe(1);
    expect(pointsFor(1, true)).toBe(6);
    expect(pointsFor(8, true)).toBe(27);
  });
});

describe("wind", () => {
  it("pushes the sliding block, not the falling one, and dies down", () => {
    const calm = started();
    const windy = { ...calm, wind: RULES.windPower, windLeft: RULES.windSeconds };
    expect(advance(windy, 400).mover.x - advance(calm, 400).mover.x).toBeCloseTo(0.048);

    const falling = tap(advance(windy, 400));
    expect(advance(falling, 100).mover.x).toBe(falling.mover.x);

    expect(advance(windy, 3300).wind).toBe(0);
  });
});

describe("time", () => {
  it("gives the same run at any frame rate", () => {
    const play = (frame: number) => {
      let state = started();
      for (const wait of [440, 1320, 480]) {
        for (let t = 0; t < wait; t += frame) state = advance(state, frame);
        state = tap(state);
        for (let t = 0; t < 240; t += frame) state = advance(state, frame);
      }
      return state;
    };
    expect(heightOf(play(40))).toBeGreaterThan(0);
    expect(play(1)).toEqual(play(40));
    expect(play(8)).toEqual(play(40));
  });

  it("keeps the block on the field", () => {
    let state: GameState = { ...started(), wind: RULES.windPower, windLeft: RULES.windSeconds };
    for (let i = 0; i < 800; i += 1) {
      state = advance(state, 17);
      const { x } = moverPosition(state);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1 - RULES.baseWidth + 1e-9);
    }
  });
});
