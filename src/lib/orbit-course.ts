import { daySeed, mulberry32 } from "./daily";

/** The height of the first cake. Smaller numbers are higher up, and courses climb from here. */
export const GROUND = 430;

/**
 * Cakes and icing are the main path; icing is slippery. Wafers are plain ledges. Crumbly wafers
 * drop away under the chef and come back. Jelly throws the chef up. Floats drift to and fro.
 */
export type PlatformKind = "cake" | "icing" | "wafer" | "crumbly" | "jelly" | "float";
export interface Platform {
  kind: PlatformKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Floats only: the middle of the drift, how far it goes each way, and seconds for a round. */
  homeX: number;
  homeY: number;
  driftX: number;
  driftY: number;
  period: number;
  /** How far it moved in the last step, so it can carry the chef. */
  dx: number;
  dy: number;
  /** Seconds since the chef set off a crumbly wafer or a jelly; 0 when at rest. */
  touched: number;
}
export type TreatKind = "star" | "espresso" | "blossom" | "card";
export interface Treat {
  kind: TreatKind;
  x: number;
  y: number;
  taken: boolean;
}
/**
 * Drones patrol. Toast charges along the cakes and leaps gaps. Saucers swoop in by air.
 * Jam is what the boss drops.
 */
export type EnemyKind = "drone" | "toast" | "saucer" | "jam";
export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where a drone turns round, or how far above the cakes a saucer swoops. */
  home: number;
  range: number;
  /** The cake height a saucer is following. */
  floor: number;
  dir: number;
  speed: number;
  vy: number;
  /** Toast and saucers wait until the chef comes near. */
  awake: boolean;
  alive: boolean;
}
/** The Toastmaster guards the last rocket. */
export interface Boss {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The stretch of cake it patrols, and that cake's height. */
  left: number;
  right: number;
  floor: number;
  hp: number;
  maxHp: number;
  clock: number;
  /** Seconds left in which a landing neither hurts it nor the chef. */
  stun: number;
  /** Seconds until an ember can hurt it again. */
  guard: number;
  reload: number;
  awake: boolean;
  alive: boolean;
}

export interface Stage {
  name: string;
  /** What is new, shown before the stage starts. */
  brief: string;
  decks: number;
  gap: number;
  /** Wide gaps crossed on a floating cake, and on a row of crumbly wafers. */
  floats: number;
  bridges: number;
  /** Ledges in each high route. */
  sky: number;
  droneSpeed: number;
  toastSpeed: number;
  saucerSpeed: number;
  /** The enemies waiting at each cake after the first, in turn. */
  waves: { drones: number; toast: number; saucers: number }[];
}
/** Chosen by the player. Everyone on the same level plays the same course on the same day. */
export type Level = "easy" | "medium" | "hard";
export const LEVELS: Record<
  Level,
  {
    name: string;
    brief: string;
    hearts: number;
    /** How many toast and saucers come, and how fast everything moves, against medium. */
    enemies: number;
    speed: number;
    gap: number;
    /** Places on the main path that need a double jump, and how high and wide those are. */
    doubles: number;
    ledge: number;
    chasm: number;
    bossHp: number;
    points: number;
  }
> = {
  easy: {
    name: "Easy",
    brief: "4 hearts, fewer and slower enemies. Half points.",
    hearts: 4,
    enemies: 0.6,
    speed: 0.8,
    gap: 0.85,
    doubles: 2,
    ledge: 146,
    chasm: 292,
    bossHp: 9,
    points: 0.5,
  },
  medium: {
    name: "Medium",
    brief: "3 hearts, the full crew of enemies.",
    hearts: 3,
    enemies: 1,
    speed: 1,
    gap: 1,
    doubles: 3,
    ledge: 158,
    chasm: 305,
    bossHp: 12,
    points: 1,
  },
  hard: {
    name: "Hard",
    brief: "2 hearts, more and faster enemies. Double points.",
    hearts: 2,
    enemies: 1.4,
    speed: 1.2,
    gap: 1.12,
    doubles: 4,
    ledge: 170,
    chasm: 320,
    bossHp: 16,
    points: 2,
  },
};
export const LEVEL_IDS = ["easy", "medium", "hard"] as const satisfies Level[];
/** Pulls the chef down this much less on a low gravity day. */
export const FLOATY = 0.72;

const wave = (drones: number, toast: number, saucers: number) => ({ drones, toast, saucers });
/** One mission. Every stage brings more enemies than the last, moving faster over wider gaps. */
export const STAGES: Stage[] = [
  {
    name: "Strawberry strip",
    brief: "Drones patrol the cakes. Land on them, or throw sparks from a lollipop!",
    decks: 9,
    gap: 65,
    floats: 1,
    bridges: 1,
    sky: 3,
    droneSpeed: 48,
    toastSpeed: 85,
    saucerSpeed: 100,
    waves: [wave(1, 0, 0), wave(1, 0, 0), wave(0, 1, 0), wave(1, 0, 0), wave(1, 1, 0)],
  },
  {
    name: "Toast trouble",
    brief: "Burnt toast charges at you in pairs. Jump on it, over it, or spark it.",
    decks: 10,
    gap: 70,
    floats: 1,
    bridges: 2,
    sky: 3,
    droneSpeed: 56,
    toastSpeed: 100,
    saucerSpeed: 110,
    waves: [wave(1, 1, 0), wave(0, 2, 0), wave(1, 1, 0), wave(1, 1, 0), wave(0, 2, 0)],
  },
  {
    name: "Saucer skies",
    brief: "Macaron saucers swoop in from above. Watch the air as well.",
    decks: 11,
    gap: 75,
    floats: 2,
    bridges: 2,
    sky: 4,
    droneSpeed: 64,
    toastSpeed: 112,
    saucerSpeed: 125,
    waves: [wave(1, 0, 1), wave(0, 2, 0), wave(1, 1, 1), wave(0, 2, 1), wave(1, 1, 1)],
  },
  {
    name: "Rush hour",
    brief: "Toast, drones and saucers now arrive together.",
    decks: 12,
    gap: 81,
    floats: 2,
    bridges: 3,
    sky: 4,
    droneSpeed: 72,
    toastSpeed: 124,
    saucerSpeed: 140,
    waves: [wave(1, 2, 1), wave(1, 1, 2), wave(0, 3, 1), wave(1, 2, 1), wave(1, 2, 2)],
  },
  {
    name: "The great bake-off",
    brief: "The Toastmaster guards the last rocket. Hit it when it swoops low.",
    decks: 13,
    gap: 87,
    floats: 3,
    bridges: 3,
    sky: 5,
    droneSpeed: 80,
    toastSpeed: 136,
    saucerSpeed: 155,
    waves: [wave(1, 2, 2), wave(1, 3, 1), wave(1, 2, 2), wave(0, 3, 3), wave(1, 3, 2)],
  },
];
export const CARDS_PER_STAGE = 3;

export type TwistId = "bouncy" | "floaty" | "pastries" | "sparks" | "glaze";
/** One playful rule a day, in turn, so two days running are never the same. */
export const TWISTS: { id: TwistId; name: string; brief: string }[] = [
  { id: "bouncy", name: "Extra-bouncy jelly", brief: "Berry jelly throws you far higher." },
  { id: "floaty", name: "Low gravity", brief: "Every jump floats higher and longer." },
  { id: "pastries", name: "Double pastries", brief: "Star pastries are worth 200 points." },
  { id: "sparks", name: "Spark party", brief: "You start every stage with a Swirl Lollipop." },
  { id: "glaze", name: "Glazed over", brief: "Every cake is covered in slippery icing." },
];
export function twistFor(day: string) {
  const index = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return TWISTS[index % TWISTS.length] ?? TWISTS[0]!;
}

export const make = (
  kind: PlatformKind,
  x: number,
  y: number,
  w: number,
  drift: { x?: number; y?: number; period?: number } = {},
): Platform => ({
  kind,
  x,
  y,
  w,
  h: kind === "cake" || kind === "icing" ? 95 : kind === "jelly" ? JELLY_H : 22,
  homeX: x,
  homeY: y,
  driftX: drift.x ?? 0,
  driftY: drift.y ?? 0,
  period: drift.period ?? 4.4,
  dx: 0,
  dy: 0,
  touched: 0,
});
const JELLY_H = 34;
/** Between the ledges of a tower: more than one jump can reach on any day, within a double jump. */
const TIER = 165;
/** How much higher the next cake may be. The course climbs on average. */
const RISES = [48, 36, 48, 24, 0, -36];

const foe = { range: 0, floor: 0, dir: -1, vy: 0, awake: false, alive: true };
/** `left` and `range` say where it patrols; `y` is the height of its body. */
export const makeDrone = (left: number, y: number, range: number, speed: number): Enemy => ({
  ...foe,
  kind: "drone",
  x: left + range / 2,
  y,
  w: 30,
  h: 30,
  home: left,
  range,
  speed,
  awake: true,
});
export const makeToast = (x: number, floor: number, speed: number): Enemy => ({
  ...foe,
  kind: "toast",
  x,
  y: floor - 38,
  w: 30,
  h: 38,
  home: 0,
  speed,
});
export const makeSaucer = (
  x: number,
  y: number,
  swoop: { above: number; range: number; floor: number },
  speed: number,
): Enemy => ({
  ...foe,
  kind: "saucer",
  x,
  y,
  w: 40,
  h: 30,
  home: swoop.above,
  range: swoop.range,
  floor: swoop.floor,
  speed,
});
/** Patrols one cake, starting over `x`. */
export const makeBoss = (deck: Platform, x: number, hp: number): Boss => ({
  x,
  y: deck.y - 420,
  w: 116,
  h: 84,
  left: deck.x + 10,
  right: deck.x + deck.w - 130,
  floor: deck.y,
  hp,
  maxHp: hp,
  clock: 0,
  stun: 0,
  guard: 0,
  reload: 1,
  awake: false,
  alive: true,
});

export const isDeck = (p: Platform) => p.kind === "cake" || p.kind === "icing";

/** A frosting candle. Once it burns, the chef comes back to it after a fall. */
export interface Checkpoint {
  x: number;
  y: number;
  lit: boolean;
}
/** An odd-looking door in a cake, leading to a bonus room. It opens once. */
export interface PantryDoor {
  x: number;
  y: number;
  found: boolean;
  visited: boolean;
}

export interface Course {
  platforms: Platform[];
  treats: Treat[];
  enemies: Enemy[];
  boss: Boss | null;
  /** Signs that say "jump twice", just before a place that needs it. */
  signs: { x: number; y: number }[];
  end: number;
  checkpoints?: Checkpoint[];
  pantries?: PantryDoor[];
}

/** A candle on every other cake, and one right before the Toastmaster. */
export function placeCandles(decks: Platform[], platforms: Platform[], boss: Boss | null) {
  const candles: Checkpoint[] = decks
    .filter((_, i) => i % 2 === 0)
    .map((p) => {
      // Jelly stands near the left edge, and would hide the candle.
      const jelly = platforms.some((j) => j.kind === "jelly" && j.x >= p.x && j.x < p.x + 90);
      return { x: p.x + (p.x === 0 ? 250 : jelly ? 168 : 70), y: p.y, lit: false };
    });
  if (boss) candles.push({ x: boss.left + 30, y: boss.floor, lit: false });
  return candles;
}

/**
 * Builds a stage from the date and level alone. The main path takes plain jumps, except at the
 * signs: there a high ledge or a wide gap needs a double jump, and nothing nearby gives a lift.
 * Jelly, high routes and recipe cards are optional.
 */
export function createCourse(
  day: string,
  stage = 1,
  twist: TwistId = twistFor(day).id,
  level: Level = "medium",
  custom?: { plan: Stage; boss: boolean },
): Course {
  const rules = LEVELS[level];
  const random = mulberry32(daySeed(day) * 10 + stage);
  const plan = custom?.plan ?? STAGES[stage - 1] ?? STAGES[0]!;
  const roll = (n: number) => Math.floor(random() * n);
  const shuffle = <T>(list: T[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = roll(i + 1);
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };
  const platforms: Platform[] = [];
  const treats: Treat[] = [];
  const enemies: Enemy[] = [];
  const decks: Platform[] = [];
  const add = (...args: Parameters<typeof make>) => {
    const p = make(...args);
    platforms.push(p);
    return p;
  };
  const treat = (kind: TreatKind, x: number, y: number) =>
    treats.push({ kind, x, y, taken: false });
  const signs: Course["signs"] = [];
  const drone = (left: number, range: number, y: number) =>
    enemies.push(makeDrone(left, y - 30, range, plan.droneSpeed * rules.speed));
  // Carries the fraction over, so 0.6 of one enemy a cake becomes three on every five cakes.
  const owed = { drones: 0.5, toast: 0.5, saucers: 0.5 };
  const crew = (kind: keyof typeof owed, planned: number) => {
    owed[kind] += planned * (kind === "drones" ? Math.min(1, rules.enemies) : rules.enemies);
    const count = Math.floor(owed[kind]);
    owed[kind] -= count;
    return count;
  };

  const last = plan.decks - 1;
  const climbs = [2, Math.round(last / 2), last - 2];
  // What leads to each cake. A climb gives height, so none stands just before a double jump.
  const crossings = new Map<number, "float" | "crumbly" | "ledge" | "chasm">();
  const cakes = Array.from({ length: last - 1 }, (_, i) => i + 2);
  shuffle(cakes.filter((i) => !climbs.includes(i - 1)))
    .slice(0, rules.doubles)
    .forEach((i, n) => crossings.set(i, n % 2 ? "chasm" : "ledge"));
  shuffle(cakes.filter((i) => !crossings.has(i)))
    .slice(0, plan.floats + plan.bridges)
    .forEach((i, n) => crossings.set(i, n < plan.floats ? "float" : "crumbly"));
  const needsDouble = (i: number) => ["ledge", "chasm"].includes(crossings.get(i) ?? "");
  // Low gravity makes every jump higher and longer, so these grow with it.
  const reach = twist === "floaty" ? 1 / FLOATY : 1;
  const ways = shuffle(["tower", "jelly", "lift"]);
  const plain = (from: number) => {
    let i = from;
    while (climbs.includes(i)) i++;
    return i;
  };
  const blossoms = [1, plain(5)];
  // The last two stages have one espresso instead of two.
  const espressos = stage < 4 ? [3, plain(7)] : [3];
  const heights: { x: number; y: number }[] = [];

  let x = 0;
  let y = GROUND;
  for (let i = 0; i <= last; i++) {
    if (i > 0) {
      const usual = RISES[roll(RISES.length)] ?? 0;
      const crossing = crossings.get(i);
      const rise =
        crossing === "ledge" ? Math.round(rules.ledge * reach) : crossing === "chasm" ? 0 : usual;
      if (crossing === "ledge") {
        for (const k of [1, 2]) treat("star", x + 10, y - 40 - (rise * k) / 2);
        x += 40;
      } else if (crossing === "chasm") {
        const gap = Math.round(rules.chasm * reach);
        for (const [across, up] of [
          [0.22, 100],
          [0.5, 165],
          [0.78, 120],
        ] as const)
          treat("star", x + gap * across, y - up);
        x += gap;
      } else if (crossing === "float") {
        const drift = random() < 0.5 ? { x: 45 } : { y: 38 };
        add("float", x + 63, y - rise / 2, 110, drift);
        treat("star", x + 118, y - rise / 2 - 70);
        x += 236;
      } else if (crossing === "crumbly") {
        const planks = stage > 3 ? 4 : 3;
        for (let j = 0; j < planks; j++) {
          const plank = add("crumbly", x + 46 + j * 124, y - (rise * (j + 1)) / (planks + 1), 78);
          treat("star", plank.x + 39, plank.y - 38);
        }
        x += 46 + planks * 124;
      } else x += Math.round(plan.gap * rules.gap) + roll(20);
      y -= rise;
    }
    const w = i === 0 ? 620 : 300 + roll(110);
    const slick = twist === "glaze" || (i > 2 && random() < 0.3);
    decks.push(add(slick ? "icing" : "cake", x, y, w));
    const right = x + w;
    for (let j = 0; j < 3; j++) treat("star", x + 110 + j * 55, y - 38);

    if (needsDouble(i + 1)) signs.push({ x: right - 72, y });
    const climb = climbs.indexOf(i);
    if (climb >= 0) {
      const way = ways[climb];
      if (way === "tower") {
        for (let k = 0; k < 3; k++)
          add(
            stage > 2 && k === 1 ? "crumbly" : "wafer",
            x + (k % 2 ? 160 : 40),
            y - TIER * (k + 1),
            112,
          );
        for (let k = 0; k < 3; k++) treat("star", x + (k % 2 ? 100 : 210), y - TIER * k - 110);
        heights.push({ x: x + 215, y: y - TIER * 3 });
      } else if (way === "jelly") {
        add("jelly", x + 50, y - JELLY_H, 78);
        for (let k = 0; k < 3; k++) treat("star", x + 89, y - 130 - k * 60);
        add("wafer", x + 140, y - 262, 160);
        add("jelly", x + 218, y - 262 - JELLY_H, 78);
        for (let k = 0; k < 2; k++) treat("star", x + 257, y - 400 - k * 60);
        heights.push({ x: x + 320, y: y - 490 });
      } else {
        add("float", x + 70, y - 250, 120, { y: 205, period: 8.5 });
        for (let k = 0; k < 3; k++) treat("star", x + 130, y - 170 - k * 100);
        heights.push({ x: x + 250, y: y - 460 });
      }
    } else if (i > 0) {
      const prize = blossoms.includes(i) ? "blossom" : espressos.includes(i) ? "espresso" : null;
      const shape = prize ? 0 : roll(3);
      if (needsDouble(i + 1)) {
        // Kept flat: a ledge here would save the second jump.
        if (prize) treat(prize, x + 70, y - 38);
      } else if (shape === 1) {
        add("jelly", x + 22, y - JELLY_H, 78);
        for (let k = 0; k < 3; k++) treat("star", x + 61, y - 140 - k * 65);
      } else {
        add("wafer", x + 70, y - 100, 145);
        treat(prize ?? "star", x + 138, y - 134);
        if (shape === 2) {
          add("crumbly", x + 235, y - 185, 100);
          treat("star", x + 262, y - 222);
          treat("star", x + 308, y - 222);
        }
      }
    }

    if (i > 0) {
      const planned = plan.waves[(i - 1) % plan.waves.length]!;
      if (crew("drones", planned.drones)) drone(right - 120, 80, y);
      const toast = crew("toast", planned.toast);
      for (let j = 0; j < toast; j++)
        enemies.push(makeToast(right - 50 - j * 70 - roll(12), y, plan.toastSpeed * rules.speed));
      const saucers = crew("saucers", planned.saucers);
      for (let j = 0; j < saucers; j++) {
        // Every other saucer flies low enough to need a jump.
        const low = (i + j) % 2 === 1;
        enemies.push(
          makeSaucer(
            right + j * 190 + roll(60),
            y - 130,
            { above: low ? 72 : 122, range: low ? 18 : 34, floor: y },
            plan.saucerSpeed * rules.speed,
          ),
        );
      }
    }
    x += w;
  }

  // High routes run on from the top of each climb, and end at a recipe card.
  for (const top of heights) {
    let sx = top.x;
    let sy = top.y;
    for (let k = 0; k < plan.sky; k++) {
      const goal = k === plan.sky - 1;
      const w = goal ? 136 : 100 + roll(36);
      const kind = goal || k === 0 ? "wafer" : (["wafer", "crumbly", "float"] as const)[roll(3)]!;
      add(kind, sx, sy, w, kind === "float" ? { x: 22, period: 3.6 } : {});
      if (goal) {
        treat("card", sx + w / 2, sy - 86);
        if (stage > 2) drone(sx + 8, w - 46, sy);
      } else for (const side of [0.3, 0.7]) treat("star", sx + w * side, sy - 38);
      sx += w;
      if (goal) break;
      sx += 58 + roll(24);
      sy += [-32, 0, 28][roll(3)] ?? 0;
    }
    // Pastries mark a safe way down.
    const under = decks.reduce((a, b) =>
      Math.abs(b.x + b.w / 2 - sx - 60) < Math.abs(a.x + a.w / 2 - sx - 60) ? b : a,
    );
    const drop = Math.max(under.x + 50, Math.min(under.x + under.w - 50, sx + 60));
    for (let k = 1; k <= 3; k++) treat("star", drop, sy + ((under.y - sy) * k) / 4);
  }

  let boss: Boss | null = null;
  if (custom ? custom.boss : stage === STAGES.length) {
    x += Math.round(plan.gap * rules.gap);
    const w = 800;
    const arena = add(twist === "glaze" ? "icing" : "cake", x, y, w);
    add("wafer", x + 160, y - 100, 130);
    add("wafer", x + 470, y - 100, 130);
    treat("blossom", x + 62, y - 38);
    boss = makeBoss(arena, x + 420, rules.bossHp + Math.max(0, Math.floor((stage - 1) / 10)));
    x += w;
  }
  const checkpoints = placeCandles(decks, platforms, boss);
  // One pantry a stage, on a cake the seed picks: never the first, the last or one with a sign.
  const quiet = decks.filter((_, i) => i > 0 && i < last && !needsDouble(i + 1));
  const host = quiet[roll(quiet.length)] ?? decks[0]!;
  const pantries = [{ x: host.x + host.w - 90, y: host.y, found: false, visited: false }];
  return { platforms, treats, enemies, boss, signs, checkpoints, pantries, end: x - 65 };
}
