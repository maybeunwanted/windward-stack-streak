/**
 * Stack Streak rules.
 *
 * Pure: no DOM, no canvas, no clock, no Math.random. The same date and the same
 * tap timings always give the same run, so everything here can be unit tested.
 *
 * Sideways positions are fractions of the play field (0 to 1). Heights are in
 * points, times in seconds unless a name says otherwise.
 */

export const RULES = {
  baseX: 0.2,
  baseWidth: 0.6,
  /** How far above its resting place a block slides. */
  gap: 40,
  gravity: 2400,

  startSpeed: 0.45,
  speedPerBlock: 0.012,
  maxSpeed: 1.15,

  /** How far off centre still counts as perfect; tightens as the tower grows. */
  tolerance: 0.034,
  minTolerance: 0.009,
  toleranceDecay: 0.975,
  /** The first blocks are more forgiving. */
  graceBlocks: 3,
  graceFactor: 1.6,
  nearFactor: 2.2,
  minOverlap: 0.006,

  maxStreakBonus: 8,
  goldMultiplier: 3,
  goldAfter: 4,
  goldChance: 0.4,

  /** A gust starts after every tenth block. */
  windEvery: 10,
  windPower: 0.12,
  windSeconds: 3.2,

  /** The run moves in steps of this size, so the frame rate cannot change it. */
  stepMs: 4,
} as const;

export type Phase = "ready" | "sliding" | "falling" | "over";
export type DropKind = "perfect" | "near" | "trim" | "miss";

export interface Block {
  /** Left edge. */
  readonly x: number;
  readonly width: number;
  readonly gold: boolean;
  readonly perfect: boolean;
  /** Side that was cut off: -1 left, 1 right, 0 none. */
  readonly cut: -1 | 0 | 1;
}

export interface Mover {
  /** Left edge. */
  readonly x: number;
  readonly width: number;
  readonly gold: boolean;
  readonly direction: -1 | 1;
}

export interface DropResult {
  /** Position in the tower; 0 is the base. */
  readonly index: number;
  readonly kind: DropKind;
  readonly gold: boolean;
  readonly points: number;
  /** The piece that breaks off, or the whole block on a miss. */
  readonly offcut: { readonly x: number; readonly width: number } | null;
}

export interface GameState {
  readonly dateKey: string;
  readonly phase: Phase;
  /** Landed blocks, bottom first. Index 0 is the base. */
  readonly blocks: readonly Block[];
  readonly mover: Mover;
  /** Distance and speed of the falling block. */
  readonly fallen: number;
  readonly fallSpeed: number;
  /** Current sideways push, 0 when calm: negative is left, positive is right. */
  readonly wind: number;
  readonly windLeft: number;
  readonly score: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly last: DropResult | null;
  /** Time not yet used by a whole step. */
  readonly carryMs: number;
}

/* ------------------------------ Daily course ------------------------------ */

/** UTC calendar date, for example "2026-12-29". */
export function utcDateKey(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/** Deterministic number in [0, 1) for a date, a purpose and a position. */
export function dailyRandom(dateKey: string, purpose: string, position: number): number {
  const text = `${dateKey}|${purpose}|${position}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x1_0000_0000;
}

/** Whether block number `index` is gold today. Never depends on how a run is going. */
export function isGold(dateKey: string, index: number): boolean {
  return index > RULES.goldAfter && dailyRandom(dateKey, "gold", index) < RULES.goldChance;
}

/** The gust that starts once `landed` blocks are down: -1 left, 1 right, 0 none. */
export function gustAfter(dateKey: string, landed: number): -1 | 0 | 1 {
  if (landed < 1 || landed % RULES.windEvery !== 0) return 0;
  return dailyRandom(dateKey, "wind", landed / RULES.windEvery) < 0.5 ? -1 : 1;
}

/* ---------------------------------- Run ----------------------------------- */

/** Blocks landed on the base. */
export function heightOf(state: GameState): number {
  return state.blocks.length - 1;
}

export function speedFor(landed: number): number {
  return Math.min(RULES.maxSpeed, RULES.startSpeed + landed * RULES.speedPerBlock);
}

export function toleranceFor(landed: number): number {
  return landed < RULES.graceBlocks
    ? RULES.tolerance * RULES.graceFactor
    : Math.max(
        RULES.minTolerance,
        RULES.tolerance * RULES.toleranceDecay ** (landed - RULES.graceBlocks),
      );
}

/** Points for a block that landed. `streak` already counts this drop when it was perfect. */
export function pointsFor(streak: number, gold: boolean): number {
  if (streak === 0) return 1;
  const points = 1 + Math.min(streak, RULES.maxStreakBonus);
  return gold ? points * RULES.goldMultiplier : points;
}

function createMover(dateKey: string, landed: number, width: number): Mover {
  const direction = landed % 2 === 1 ? -1 : 1;
  return {
    x: direction === 1 ? 0 : 1 - width,
    width,
    direction,
    gold: isGold(dateKey, landed + 1),
  };
}

export function createGame(dateKey: string): GameState {
  return {
    dateKey,
    phase: "ready",
    blocks: [{ x: RULES.baseX, width: RULES.baseWidth, gold: false, perfect: false, cut: 0 }],
    mover: createMover(dateKey, 0, RULES.baseWidth),
    fallen: 0,
    fallSpeed: 0,
    wind: 0,
    windLeft: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    last: null,
    carryMs: 0,
  };
}

/** One tap: starts the run, then lets go of each sliding block. Ignored in other phases. */
export function tap(state: GameState): GameState {
  if (state.phase === "ready") return { ...state, phase: "sliding", carryMs: 0 };
  if (state.phase === "sliding") return { ...state, phase: "falling", fallen: 0, fallSpeed: 0 };
  return state;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function slide(state: GameState, seconds: number): Mover {
  const { mover } = state;
  const limit = 1 - mover.width;
  let direction = mover.direction;
  let x = mover.x + direction * speedFor(heightOf(state)) * seconds;
  if (x < 0 || x > limit) {
    direction = direction === 1 ? -1 : 1;
    x = clamp(x, 0, limit);
  }
  return { ...mover, direction, x: clamp(x + state.wind * seconds, 0, limit) };
}

/** Where to draw the block being placed: smooth between steps. */
export function moverPosition(state: GameState): { x: number; fallen: number } {
  if (state.phase !== "sliding") return { x: state.mover.x, fallen: state.fallen };
  return { x: slide(state, state.carryMs / 1000).x, fallen: 0 };
}

function land(state: GameState): GameState {
  const { mover, blocks, dateKey } = state;
  const landed = heightOf(state);
  const below = blocks[landed];
  if (!below) return state;

  const index = landed + 1;
  const { x, width, gold } = mover;
  const left = Math.max(x, below.x);
  const overlap = Math.min(x + width, below.x + below.width) - left;

  if (overlap < RULES.minOverlap) {
    return {
      ...state,
      phase: "over",
      streak: 0,
      wind: 0,
      windLeft: 0,
      last: { index, kind: "miss", gold, points: 0, offcut: { x, width } },
    };
  }

  const offset = Math.abs(x + width / 2 - (below.x + below.width / 2));
  const tolerance = toleranceFor(landed);
  const perfect = offset <= tolerance;
  const streak = perfect ? state.streak + 1 : 0;
  const points = pointsFor(streak, gold);
  const block: Block = perfect
    ? { x: below.x, width: below.width, gold, perfect: true, cut: 0 }
    : { x: left, width: overlap, gold, perfect: false, cut: x < below.x ? -1 : 1 };
  const gust = gustAfter(dateKey, index);

  return {
    ...state,
    phase: "sliding",
    blocks: [...blocks, block],
    mover: createMover(dateKey, index, block.width),
    fallen: 0,
    fallSpeed: 0,
    wind: gust === 0 ? state.wind : gust * RULES.windPower,
    windLeft: gust === 0 ? state.windLeft : RULES.windSeconds,
    score: state.score + points,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    last: {
      index,
      kind: perfect ? "perfect" : offset < tolerance * RULES.nearFactor ? "near" : "trim",
      gold,
      points,
      offcut: perfect
        ? null
        : x < below.x
          ? { x, width: below.x - x }
          : { x: below.x + below.width, width: x + width - below.x - below.width },
    },
  };
}

function step(state: GameState): GameState {
  const seconds = RULES.stepMs / 1000;
  const windLeft = Math.max(0, state.windLeft - seconds);
  const next = { ...state, windLeft, wind: windLeft > 0 ? state.wind : 0 };
  if (next.phase === "sliding") return { ...next, mover: slide(next, seconds) };

  const fallSpeed = next.fallSpeed + RULES.gravity * seconds;
  const fallen = next.fallen + fallSpeed * seconds;
  return fallen >= RULES.gap ? land(next) : { ...next, fallSpeed, fallen };
}

/** Moves the run forward. The result does not depend on the frame rate. */
export function advance(state: GameState, ms: number): GameState {
  let next = state;
  let left = state.carryMs + Math.max(0, ms);
  while (left >= RULES.stepMs && (next.phase === "sliding" || next.phase === "falling")) {
    next = step(next);
    left -= RULES.stepMs;
  }
  if (next.phase === "ready" || next.phase === "over") return next;
  return { ...next, carryMs: left };
}
