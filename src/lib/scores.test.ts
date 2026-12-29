import { describe, expect, it } from "vitest";

import { cleanName } from "./scores";

describe("player name", () => {
  it("is optional: an empty name posts as anonymous", () => {
    expect(cleanName("")).toBeNull();
    expect(cleanName("   ")).toBeNull();
  });

  it("is never longer than 12 characters", () => {
    expect(cleanName("  Andrei  ")).toBe("Andrei");
    expect(cleanName("abcdefghijklmnop")).toBe("abcdefghijkl");
    expect(cleanName("abcdefghijk mnop")).toBe("abcdefghijk");
  });
});
