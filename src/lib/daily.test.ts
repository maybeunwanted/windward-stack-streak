import { describe, expect, it } from "vitest";

import { daySeed, mulberry32, utcDay } from "./daily";

describe("daily challenge", () => {
  it("uses the UTC date, whatever the player's time zone", () => {
    expect(utcDay(Date.parse("2026-12-29T23:30:00-05:00"))).toBe("2026-12-30");
    expect(utcDay(Date.parse("2026-12-30T01:30:00+02:00"))).toBe("2026-12-29");
  });

  it("seeds with the date as an integer", () => {
    expect(daySeed("2026-12-29")).toBe(20261229);
  });

  it("gives everyone the same numbers on a date, and new ones the next day", () => {
    const draw = (day: string) => Array.from({ length: 40 }, mulberry32(daySeed(day)));
    expect(draw("2026-12-29")).toEqual(draw("2026-12-29"));
    expect(draw("2026-12-29")).not.toEqual(draw("2026-12-30"));
  });
});
