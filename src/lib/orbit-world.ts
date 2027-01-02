import { z } from "zod";

import {
  GROUND,
  isDeck,
  LEVELS,
  make,
  placeCandles,
  makeBoss,
  makeDrone,
  makeSaucer,
  makeToast,
  type Course,
  type Level,
  type Platform,
} from "./orbit-course";
import { mulberry32 } from "./daily";
import { canReach } from "./orbit-game";

export const PLATFORMS = ["cake", "icing", "wafer", "crumbly", "jelly", "float"] as const;
export const TREAT_KINDS = ["star", "espresso", "blossom", "card"] as const;
export const FOES = ["drone", "toast", "saucer", "boss"] as const;
export const DRIFTS = ["side", "up", "lift"] as const;
const KINDS = [...PLATFORMS, ...TREAT_KINDS, ...FOES] as const;
export type ItemKind = (typeof KINDS)[number];
export type Drift = (typeof DRIFTS)[number];

/**
 * One thing placed on a stage. `x` and `y` are the top left corner, or the middle of a treat.
 * `w` is a platform's width or how far a drone patrols. `drift` is how a moving cake moves.
 */
export interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  w: number;
  drift: Drift;
}
/** The first item is always the cake the chef starts on. */
export interface StageDoc {
  name: string;
  items: Item[];
}
export interface World {
  /** Empty until it has been saved. */
  id: string;
  name: string;
  level: Level;
  stages: StageDoc[];
}
export const MAX_STAGES = 5;
export const MAX_ITEMS = 400;
/** How far a stage may reach. */
export const BOUNDS = { right: 12000, top: -2400, bottom: 900 };

const within = (min: number, max: number) =>
  z.number().transform((n) => Math.round(Math.max(min, Math.min(max, n))));
const itemSchema = z.object({
  kind: z.enum(KINDS),
  x: within(0, BOUNDS.right),
  y: within(BOUNDS.top, BOUNDS.bottom),
  w: within(0, 1600),
  drift: z.enum(DRIFTS).catch("side"),
});
const stageSchema = z.object({
  name: z.string().transform((s) => s.trim().slice(0, 40)),
  items: z.array(itemSchema).max(MAX_ITEMS),
});

export const isPlatform = (kind: ItemKind) => (PLATFORMS as readonly string[]).includes(kind);
export const isTreat = (kind: ItemKind) => (TREAT_KINDS as readonly string[]).includes(kind);
/** Cakes and icing make the main path. */
export const isCake = (kind: ItemKind) => kind === "cake" || kind === "icing";

export const item = (kind: ItemKind, x: number, y: number, w = 0, drift: Drift = "side"): Item => ({
  kind,
  x: Math.round(x),
  y: Math.round(y),
  w: Math.round(w),
  drift,
});
/** A stage always begins on a cake under the chef's feet. */
export function withStart(stage: StageDoc): StageDoc {
  const first = stage.items[0];
  if (first && isCake(first.kind) && first.x === 0 && first.y === GROUND && first.w >= 140)
    return stage;
  return { ...stage, items: [item("cake", 0, GROUND, 420), ...stage.items] };
}
export const emptyStage = (name: string): StageDoc => ({
  name,
  items: [
    item("cake", 0, GROUND, 420),
    item("star", 260, GROUND - 38),
    item("cake", 490, GROUND - 30, 380),
  ],
});
export const newWorld = (): World => ({
  id: "",
  name: "My world",
  level: "medium",
  stages: [emptyStage("Stage one")],
});
/** Reads saved stages. Anything that isn't a stage is refused, so the game never meets it. */
export function parseStages(raw: unknown): StageDoc[] {
  return z.array(stageSchema).min(1).max(MAX_STAGES).parse(raw).map(withStart);
}

/** The size of an item on the course, for picking it up and outlining it. */
export function itemBox({ kind, x, y, w }: Item) {
  if (isTreat(kind)) return { x: x - 19, y: y - 21, w: 38, h: 42 };
  if (isCake(kind)) return { x, y, w, h: 82 };
  if (kind === "jelly") return { x, y, w, h: 34 };
  if (kind === "float") return { x, y: y - 6, w, h: 52 };
  if (isPlatform(kind)) return { x, y, w, h: 22 };
  if (kind === "drone") return { x: x + w / 2, y, w: 30, h: 30 };
  if (kind === "toast") return { x, y: y - 6, w: 30, h: 44 };
  if (kind === "saucer") return { x, y, w: 40, h: 30 };
  return { x: x - 20, y, w: 156, h: 100 };
}

const DRIFT = {
  side: { x: 45 },
  up: { y: 38 },
  lift: { y: 150, period: 8 },
} as const;

/** The cake at a spot, or the nearest one. */
function cakeAt(decks: Platform[], x: number) {
  const away = (p: Platform) => Math.max(p.x - x, x - p.x - p.w, 0);
  return decks.reduce((a, b) => (away(b) < away(a) ? b : a));
}

/** Turns a stage into a course the game can play. */
export function buildStage(stage: StageDoc, level: Level): Course {
  const rules = LEVELS[level];
  const { items } = withStart(stage);
  const platforms = items
    .filter((i) => isPlatform(i.kind))
    .map((i) =>
      make(
        i.kind as Platform["kind"],
        i.x,
        i.y,
        Math.max(40, i.w),
        i.kind === "float" ? DRIFT[i.drift] : {},
      ),
    )
    .sort((a, b) => a.x - b.x);
  const decks = platforms.filter(isDeck);
  const right = decks.reduce((a, b) => (b.x + b.w > a.x + a.w ? b : a));
  const course: Course = {
    platforms,
    treats: [],
    enemies: [],
    boss: null,
    signs: [],
    end: right.x + right.w - 65,
  };
  for (const { kind, x, y, w } of items) {
    const { floor } = { floor: cakeAt(decks, x + 15).y };
    if (kind === "drone") course.enemies.push(makeDrone(x, y, Math.max(20, w), 62 * rules.speed));
    else if (kind === "toast") course.enemies.push(makeToast(x, y + 38, 112 * rules.speed));
    else if (kind === "saucer")
      course.enemies.push(
        makeSaucer(x, y, { above: Math.max(50, floor - y), range: 26, floor }, 128 * rules.speed),
      );
    else if (kind === "boss") {
      const boss = makeBoss(cakeAt(decks, x + 58), x, rules.bossHp);
      boss.y = y;
      course.boss = boss;
    } else if (isTreat(kind))
      course.treats.push({ kind: kind as (typeof TREAT_KINDS)[number], x, y, taken: false });
  }
  // A sign goes up wherever the next cake is out of reach of one jump.
  for (let i = 1; i < decks.length; i++) {
    const from = decks[i - 1]!;
    const to = decks[i]!;
    const between = platforms.some(
      (p) => !isDeck(p) && p.x + p.w > from.x + from.w - 160 && p.x < to.x + 40,
    );
    if (!between && !canReach(from, to, 1) && canReach(from, to, 2))
      course.signs.push({ x: from.x + from.w - 72, y: from.y });
  }
  course.checkpoints = placeCandles(
    decks.filter((p) => p.x !== course.boss?.left),
    platforms,
    course.boss,
  );
  return course;
}

export interface Report {
  /** Where the chef gets stuck, or null when the rocket can be reached. */
  stuckAt: number | null;
  doubles: number;
  cardsOutOfReach: number;
  enemies: number;
  notes: string[];
}
/** Follows every jump the chef can make from the start, to see what can be reached. */
export function checkStage(stage: StageDoc, level: Level): Report {
  const course = buildStage(stage, level);
  const { platforms, treats, enemies, boss, signs } = course;
  const start = platforms.find((p) => isDeck(p) && p.x === 0) ?? platforms[0]!;
  const reached = new Set([start]);
  const queue = [start];
  for (let from = queue.pop(); from; from = queue.pop())
    for (const to of platforms)
      if (!reached.has(to) && canReach(from, to, 2)) {
        reached.add(to);
        queue.push(to);
      }
  const goal = platforms.find((p) => isDeck(p) && p.x + p.w - 65 === course.end);
  const stuckAt =
    goal && reached.has(goal)
      ? null
      : Math.max(...[...reached].filter(isDeck).map((p) => p.x + p.w));
  const cards = treats.filter((t) => t.kind === "card");
  const cardsOutOfReach = cards.filter(
    (t) => ![...reached].some((p) => canReach(p, make("wafer", t.x - 20, t.y + 50, 40), 2)),
  ).length;
  const notes: string[] = [];
  if (boss && boss.right - boss.left < 420)
    notes.push("The Toastmaster needs a cake at least 560 wide under it.");
  if (stage.items.filter((i) => i.kind === "boss").length > 1)
    notes.push("Only one Toastmaster can appear in a stage. The last one placed is used.");
  if (enemies.some((e) => e.x < 330)) notes.push("An enemy stands very close to the start.");
  return { stuckAt, doubles: signs.length, cardsOutOfReach, enemies: enemies.length, notes };
}

/* ---- Drafting: the AI writes a short recipe, and this lays it out so it can be played. ---- */

export const ARRIVALS = ["hop", "climb", "drop", "bridge", "float", "chasm", "ledge"] as const;
export const FEATURES = ["none", "wafer", "steps", "jelly", "tower", "lift"] as const;
export const PRIZES = ["none", "espresso", "blossom", "card"] as const;
const count = (max: number) =>
  z.number().transform((n) => Math.max(0, Math.min(max, Math.round(n))));
export const recipeSchema = z.object({
  name: z.string().transform((s) => s.trim().slice(0, 40) || "New stage"),
  finale: z.enum(["rocket", "boss"]),
  cakes: z
    .array(
      z.object({
        arrive: z.enum(ARRIVALS),
        top: z.enum(["cake", "icing"]),
        length: z.enum(["short", "medium", "long"]),
        feature: z.enum(FEATURES),
        prize: z.enum(PRIZES),
        drones: count(1),
        toast: count(3),
        saucers: count(3),
      }),
    )
    .min(3)
    .transform((list) => list.slice(0, 14)),
});
export type Recipe = z.infer<typeof recipeSchema>;
/** The most enemies one cake may hold on each level. */
export const CREW: Record<Level, number> = { easy: 2, medium: 4, hard: 6 };

/** Lays a recipe out so that every cake can be reached on the chosen level. */
export function bakeStage(recipe: Recipe, level: Level, seed = 1): StageDoc {
  const rules = LEVELS[level];
  const random = mulberry32(seed);
  const roll = (n: number) => Math.floor(random() * n);
  const items: Item[] = [item("cake", 0, GROUND, 460)];
  const stars = (x: number, y: number, n: number, dx: number, dy = 0) => {
    for (let k = 0; k < n; k++) items.push(item("star", x + k * dx, y + k * dy));
  };
  stars(230, GROUND - 38, 3, 55);
  let x = 460;
  let y = GROUND;
  recipe.cakes.forEach((cake, i) => {
    switch (cake.arrive) {
      case "ledge":
        stars(x + 10, y - 40 - rules.ledge / 2, 2, 0, -rules.ledge / 2);
        x += 40;
        y -= rules.ledge;
        break;
      case "chasm":
        stars(x + rules.chasm * 0.22, y - 110, 3, rules.chasm * 0.28, -20);
        x += rules.chasm;
        break;
      case "bridge":
        for (let j = 0; j < 3; j++) {
          items.push(item("crumbly", x + 46 + j * 124, y - 10 * (j + 1), 78));
          stars(x + 85 + j * 124, y - 10 * (j + 1) - 38, 1, 0);
        }
        x += 418;
        y -= 40;
        break;
      case "float":
        items.push(item("float", x + 63, y - 12, 110, roll(2) ? "side" : "up"));
        stars(x + 118, y - 82, 1, 0);
        x += 236;
        y -= 24;
        break;
      default:
        x += Math.round(72 * rules.gap) + roll(16);
        y -= cake.arrive === "climb" ? 48 : cake.arrive === "drop" ? -48 : [18, 0, -18][roll(3)]!;
    }
    y = Math.max(BOUNDS.top + 900, Math.min(BOUNDS.bottom - 150, y));
    const w = { short: 300, medium: 370, long: 460 }[cake.length] + roll(3) * 10;
    items.push(item(cake.top, x, y, w));
    // A ledge or jelly just before a double jump would save the second jump.
    const next = recipe.cakes[i + 1]?.arrive;
    const feature = next === "ledge" || next === "chasm" ? "none" : cake.feature;
    let prize = { x: x + 120, y: cake.prize === "card" ? y - 205 : y - 38 };
    switch (feature) {
      case "wafer":
        items.push(item("wafer", x + 70, y - 100, 145));
        prize = { x: x + 142, y: y - 136 };
        break;
      case "steps":
        items.push(item("wafer", x + 40, y - 95, 110), item("crumbly", x + 175, y - 185, 100));
        prize = { x: x + 225, y: y - 224 };
        break;
      case "jelly":
        items.push(item("jelly", x + 30, y - 34, 78));
        stars(x + 69, y - 130, 3, 0, -60);
        prize = { x: x + 69, y: y - 320 };
        break;
      case "tower":
        for (let k = 0; k < 3; k++)
          items.push(
            item(k === 1 ? "crumbly" : "wafer", x + (k % 2 ? 160 : 40), y - 165 * (k + 1), 112),
          );
        stars(x + 210, y - 110, 1, 0);
        stars(x + 100, y - 275, 1, 0);
        prize = { x: x + 96, y: y - 495 - 60 };
        break;
      case "lift":
        items.push(item("float", x + 80, y - 215, 120, "lift"));
        stars(x + 140, y - 150, 3, 0, -80);
        items.push(item("wafer", x + 230, y - 380, 120));
        prize = { x: x + 290, y: y - 440 };
        break;
      case "none":
        break;
    }
    if (cake.prize !== "none") items.push(item(cake.prize, prize.x, prize.y));
    else if (feature === "none" || feature === "wafer") stars(x + 110, y - 38, 3, 55);

    let room = CREW[level];
    const send = (n: number) => {
      const sent = Math.min(room, n);
      room -= sent;
      return sent;
    };
    const right = x + w;
    if (send(cake.drones)) items.push(item("drone", right - 130, y - 30, 80));
    for (let j = send(cake.toast) - 1; j >= 0; j--)
      items.push(item("toast", right - 50 - j * 70, y - 38));
    for (let j = send(cake.saucers) - 1; j >= 0; j--)
      items.push(item("saucer", right + 20 + j * 190, y - ((i + j) % 2 ? 84 : 135)));
    x = right;
  });
  if (recipe.finale === "boss") {
    x += Math.round(72 * rules.gap);
    items.push(
      item("cake", x, y, 800),
      item("wafer", x + 160, y - 100, 130),
      item("wafer", x + 470, y - 100, 130),
      item("blossom", x + 62, y - 38),
      item("boss", x + 420, y - 260),
    );
  }
  return { name: recipe.name, items: items.slice(0, MAX_ITEMS) };
}
