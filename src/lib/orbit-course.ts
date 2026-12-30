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
const wave = (drones: number, toast: number, saucers: number) => ({ drones, toast, saucers });
/** One mission. Every stage brings more enemies than the last, moving faster over wider gaps. */
export const STAGES: Stage[] = [
  {
    name: "Strawberry strip",
    brief: "Drones patrol the cakes. Land on them, or throw sugar sparks!",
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
  { id: "sparks", name: "Spark party", brief: "You start every stage with sugar sparks." },
  { id: "glaze", name: "Glazed over", brief: "Every cake is covered in slippery icing." },
];
export function twistFor(day: string) {
  const index = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return TWISTS[index % TWISTS.length] ?? TWISTS[0]!;
}

const make = (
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
/** The height of one jump, with a little to spare. */
const TIER = 94;
/** How much higher the next cake may be. The course climbs on average. */
const RISES = [48, 36, 48, 24, 0, -36];

export const isDeck = (p: Platform) => p.kind === "cake" || p.kind === "icing";

export interface Course {
  platforms: Platform[];
  treats: Treat[];
  enemies: Enemy[];
  boss: Boss | null;
  end: number;
}

/**
 * Builds a stage from the date alone. Every gap on the main path is within one plain jump;
 * jelly, high routes and recipe cards are optional.
 */
export function createCourse(day: string, stage = 1, twist: TwistId = twistFor(day).id): Course {
  const random = mulberry32(daySeed(day) * 10 + stage);
  const plan = STAGES[stage - 1] ?? STAGES[0]!;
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
  const foe = { range: 0, floor: 0, dir: -1, vy: 0, awake: false, alive: true };
  const drone = (left: number, range: number, y: number) =>
    enemies.push({
      ...foe,
      kind: "drone",
      x: left + range / 2,
      y: y - 30,
      w: 30,
      h: 30,
      home: left,
      range,
      speed: plan.droneSpeed,
      awake: true,
    });

  const last = plan.decks - 1;
  const crossings = shuffle(
    Array.from({ length: last - 1 }, (_, i) =>
      i < plan.floats ? "float" : i < plan.floats + plan.bridges ? "crumbly" : "hop",
    ),
  );
  const climbs = [2, Math.round(last / 2), last - 2];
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
      const rise = RISES[roll(RISES.length)] ?? 0;
      const crossing = i > 1 ? crossings[i - 2] : "hop";
      if (crossing === "float") {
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
      } else x += plan.gap + roll(20);
      y -= rise;
    }
    const w = i === 0 ? 620 : 300 + roll(110);
    const slick = twist === "glaze" || (i > 2 && random() < 0.3);
    decks.push(add(slick ? "icing" : "cake", x, y, w));
    const right = x + w;
    for (let j = 0; j < 3; j++) treat("star", x + 110 + j * 55, y - 38);

    const climb = climbs.indexOf(i);
    if (climb >= 0) {
      const way = ways[climb];
      if (way === "tower") {
        for (let k = 0; k < 5; k++)
          add(
            stage > 2 && k === 3 ? "crumbly" : "wafer",
            x + (k % 2 ? 160 : 40),
            y - TIER * (k + 1),
            112,
          );
        treat("star", x + 216, y - TIER * 2 - 34);
        treat("star", x + 216, y - TIER * 4 - 34);
        heights.push({ x: x + 215, y: y - TIER * 5 });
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
      if (shape === 1) {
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
      const { drones, toast, saucers } = plan.waves[(i - 1) % plan.waves.length]!;
      if (drones) drone(right - 120, 80, y);
      for (let j = 0; j < toast; j++)
        enemies.push({
          ...foe,
          kind: "toast",
          x: right - 50 - j * 92 - roll(12),
          y: y - 38,
          w: 30,
          h: 38,
          home: 0,
          speed: plan.toastSpeed,
        });
      for (let j = 0; j < saucers; j++)
        enemies.push({
          ...foe,
          kind: "saucer",
          x: right + j * 190 + roll(60),
          y: y - 130,
          w: 40,
          h: 30,
          // Every other saucer flies low enough to need a jump.
          home: (i + j) % 2 ? 72 : 122,
          range: (i + j) % 2 ? 18 : 34,
          floor: y,
          speed: plan.saucerSpeed,
        });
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
  if (stage === STAGES.length) {
    x += plan.gap;
    const w = 800;
    add(twist === "glaze" ? "icing" : "cake", x, y, w);
    add("wafer", x + 160, y - 100, 130);
    add("wafer", x + 470, y - 100, 130);
    treat("blossom", x + 62, y - 38);
    boss = {
      x: x + 420,
      y: y - 420,
      w: 116,
      h: 84,
      left: x + 10,
      right: x + w - 130,
      floor: y,
      hp: 12,
      maxHp: 12,
      clock: 0,
      stun: 0,
      guard: 0,
      reload: 1,
      awake: false,
      alive: true,
    };
    x += w;
  }
  return { platforms, treats, enemies, boss, end: x - 65 };
}
