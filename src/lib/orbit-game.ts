import { daySeed, mulberry32 } from "./daily";

export const WORLD_H = 540;
export const GROUND = 430;
export const PLAYER_W = 30;
export const PLAYER_H = 44;
export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "cake" | "wafer";
}
export interface Treat {
  x: number;
  y: number;
  taken: boolean;
  power: boolean;
}
/** Drones patrol one cake. Toast charges along the cakes and leaps gaps. Saucers swoop in by air. */
export type EnemyKind = "drone" | "toast" | "saucer";
export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where a drone turns round, or the height a saucer swoops about. */
  home: number;
  range: number;
  dir: number;
  speed: number;
  vy: number;
  /** Toast and saucers wait until the chef comes near. */
  awake: boolean;
  alive: boolean;
}
export interface Stage {
  name: string;
  /** What is new, shown before the stage starts. */
  brief: string;
  decks: number;
  gap: number;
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
    brief: "Drones patrol the cakes. Land on them!",
    decks: 9,
    gap: 65,
    droneSpeed: 48,
    toastSpeed: 85,
    saucerSpeed: 100,
    waves: [wave(1, 0, 0), wave(1, 0, 0), wave(0, 1, 0), wave(1, 0, 0), wave(1, 1, 0)],
  },
  {
    name: "Toast trouble",
    brief: "Burnt toast charges at you in pairs. Jump on it or over it.",
    decks: 10,
    gap: 70,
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
    droneSpeed: 72,
    toastSpeed: 124,
    saucerSpeed: 140,
    waves: [wave(1, 2, 1), wave(1, 1, 2), wave(0, 3, 1), wave(1, 2, 1), wave(1, 2, 2)],
  },
  {
    name: "The great bake-off",
    brief: "Everyone is after you. The rocket home is at the far end.",
    decks: 13,
    gap: 87,
    droneSpeed: 80,
    toastSpeed: 136,
    saucerSpeed: 155,
    waves: [wave(1, 2, 2), wave(1, 3, 1), wave(1, 2, 2), wave(0, 3, 3), wave(1, 3, 2)],
  },
];
/** Seconds allowed for each stage. */
export const STAGE_SECONDS = 180;
/** Toast and saucers set off once the chef is this close. */
const WAKE = 540;
export interface Input {
  left: boolean;
  right: boolean;
  jump: boolean;
}
export interface Game {
  day: string;
  /** 1 for the first stage. */
  stage: number;
  platforms: Platform[];
  treats: Treat[];
  enemies: Enemy[];
  end: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  coyote: number;
  buffer: number;
  jumpHeld: boolean;
  score: number;
  collected: number;
  /** Star pastries on offer in every stage reached so far. */
  pastries: number;
  /** Enemies the chef has landed on in this stage. */
  dunks: number;
  lives: number;
  time: number;
  power: number;
  invincible: number;
  checkpoint: number;
  /** "cleared" waits for nextStage(); "won" follows the last stage. */
  status: "play" | "cleared" | "won" | "over";
  event: string;
  eventTime: number;
  distance: number;
}
/** Ground chunks have deliberately bounded gaps. Elevated treats are optional. */
export function createCourse(
  day: string,
  stage = 1,
): Pick<Game, "platforms" | "treats" | "enemies" | "end"> {
  const random = mulberry32(daySeed(day) * 10 + stage);
  const plan = STAGES[stage - 1] ?? STAGES[0]!;
  const platforms: Platform[] = [];
  const treats: Treat[] = [];
  const enemies: Enemy[] = [];
  // The last two stages have one espresso instead of two.
  const foe = { range: 0, dir: -1, vy: 0, awake: false, alive: true };
  let x = 0;
  for (let i = 0; i < plan.decks; i++) {
    const w = i === 0 ? 620 : 300 + Math.floor(random() * 110);
    platforms.push({ x, y: GROUND, w, h: 160, kind: "cake" });
    for (let j = 0; j < 3; j++)
      treats.push({ x: x + 110 + j * 55, y: GROUND - 38, taken: false, power: false });
    if (i > 0) {
      const py = GROUND - 100;
      platforms.push({ x: x + 70, y: py, w: 145, h: 22, kind: "wafer" });
      treats.push({
        x: x + 138,
        y: py - 30,
        taken: false,
        power: i === 2 || (i === 7 && stage < 4),
      });
      const { drones, toast, saucers } = plan.waves[(i - 1) % plan.waves.length]!;
      const right = x + w;
      if (drones)
        enemies.push({
          ...foe,
          kind: "drone",
          x: right - 80,
          y: GROUND - 30,
          w: 30,
          h: 30,
          home: right - 120,
          range: 80,
          speed: plan.droneSpeed,
          awake: true,
        });
      for (let j = 0; j < toast; j++)
        enemies.push({
          ...foe,
          kind: "toast",
          x: right - 50 - j * 92 - Math.floor(random() * 12),
          y: GROUND - 38,
          w: 30,
          h: 38,
          home: 0,
          speed: plan.toastSpeed,
        });
      for (let j = 0; j < saucers; j++)
        enemies.push({
          ...foe,
          kind: "saucer",
          x: right + j * 190 + Math.floor(random() * 60),
          y: GROUND - 130,
          w: 40,
          h: 30,
          // Every other saucer flies low enough to need a jump.
          home: GROUND - ((i + j) % 2 ? 72 : 122),
          range: (i + j) % 2 ? 18 : 34,
          speed: plan.saucerSpeed,
        });
    }
    x += w + plan.gap + Math.floor(random() * 20);
  }
  return { platforms, treats, enemies, end: x - plan.gap - 65 };
}
export function newGame(day: string, stage = 1): Game {
  const course = createCourse(day, stage);
  return {
    day,
    stage,
    ...course,
    x: 55,
    y: GROUND - PLAYER_H,
    vx: 0,
    vy: 0,
    grounded: true,
    coyote: 0.1,
    buffer: 0,
    jumpHeld: false,
    score: 0,
    collected: 0,
    pastries: course.treats.filter((t) => !t.power).length,
    dunks: 0,
    lives: 3,
    time: STAGE_SECONDS,
    power: 0,
    invincible: 0,
    checkpoint: 55,
    status: "play",
    event: "Collect star pastries. Reach the rocket!",
    eventTime: 3,
    distance: 0,
  };
}
/** Starts the next stage with the points so far and one heart back, up to three. */
export function nextStage(g: Game): Game {
  const next = newGame(g.day, g.stage + 1);
  next.score = g.score;
  next.collected = g.collected;
  next.pastries += g.pastries;
  next.lives = Math.min(3, g.lives + 1);
  next.event = STAGES[g.stage]?.name ?? "";
  return next;
}
export function announce(g: Game, text: string) {
  g.event = text;
  g.eventTime = 1.8;
}
function moveEnemy(g: Game, e: Enemy, dt: number) {
  if (e.kind === "drone") {
    e.x += e.dir * e.speed * dt;
    if (e.x < e.home || e.x > e.home + e.range) e.dir *= -1;
    return;
  }
  if (!e.awake) {
    if (e.x - g.x > WAKE) return;
    e.awake = true;
  }
  e.x -= e.speed * dt;
  if (e.kind === "saucer") {
    e.y = e.home + Math.sin(e.x / 62) * e.range;
  } else {
    const bottom = e.y + e.h;
    e.vy = Math.min(850, e.vy + 1400 * dt);
    e.y += e.vy * dt;
    const deck = g.platforms.find(
      (p) => p.kind === "cake" && bottom <= p.y + 0.5 && e.x + e.w > p.x && e.x < p.x + p.w,
    );
    if (deck && e.y + e.h >= deck.y) {
      e.y = deck.y - e.h;
      // At the edge of a cake it leaps for the next one.
      e.vy = e.x < deck.x + 4 ? -520 : 0;
    }
  }
  // It never turns back, so an enemy that is dodged stays dodged.
  if (e.x < g.x - 900 || e.y > WORLD_H + 80) e.alive = false;
}
function hurt(g: Game, fall: boolean) {
  if (!fall && g.invincible > 0) return;
  g.lives--;
  g.power = 0;
  if (g.lives <= 0) {
    g.status = "over";
    announce(g, "Out of hearts");
    return;
  }
  g.invincible = 2;
  g.x = g.checkpoint;
  g.y = GROUND - PLAYER_H;
  g.vx = 0;
  g.vy = 0;
  announce(g, "Back on deck. Keep going!");
}
const DUNKS: Record<EnemyKind, string> = {
  drone: "Drone dunk!",
  toast: "Toast crunch!",
  saucer: "Saucer smash!",
};
/** Fixed 1/120 second step; no drawing or browser globals. */
export function stepGame(g: Game, input: Input, dt: number) {
  if (g.status !== "play") return;
  g.time = Math.max(0, g.time - dt);
  if (g.time === 0) {
    g.status = "over";
    announce(g, "Time is up");
    return;
  }
  g.power = Math.max(0, g.power - dt);
  g.invincible = Math.max(0, g.invincible - dt);
  g.eventTime = Math.max(0, g.eventTime - dt);
  if (input.jump && !g.jumpHeld) g.buffer = 0.14;
  else g.buffer = Math.max(0, g.buffer - dt);
  g.jumpHeld = input.jump;
  g.coyote = g.grounded ? 0.1 : Math.max(0, g.coyote - dt);
  if (g.buffer > 0 && g.coyote > 0) {
    g.vy = -570;
    g.grounded = false;
    g.coyote = 0;
    g.buffer = 0;
  }
  if (!input.jump && g.vy < -250) g.vy = -250;
  const target = (Number(input.right) - Number(input.left)) * (g.power > 0 ? 280 : 245);
  g.vx += Math.max(-1400 * dt, Math.min(1400 * dt, target - g.vx));
  g.x = Math.max(0, Math.min(g.end + 40, g.x + g.vx * dt));
  const prevBottom = g.y + PLAYER_H;
  g.vy = Math.min(850, g.vy + 1400 * dt);
  g.y += g.vy * dt;
  g.grounded = false;
  for (const p of g.platforms) {
    if (
      g.vy >= 0 &&
      prevBottom <= p.y + 0.5 &&
      g.y + PLAYER_H >= p.y &&
      g.x + PLAYER_W > p.x &&
      g.x < p.x + p.w
    ) {
      g.y = p.y - PLAYER_H;
      g.vy = 0;
      g.grounded = true;
      if (p.kind === "cake" && g.x >= p.x + 25 && g.x < p.x + p.w - 50) g.checkpoint = g.x;
    }
  }
  for (const t of g.treats) {
    if (
      !t.taken &&
      Math.abs(g.x + PLAYER_W / 2 - t.x) < 28 &&
      Math.abs(g.y + PLAYER_H / 2 - t.y) < 40
    ) {
      t.taken = true;
      if (t.power) {
        g.power = 8;
        g.score += 200;
        announce(g, "Espresso boost! 8 seconds of invincibility");
      } else {
        g.collected++;
        g.score += 100;
        announce(g, "+100 · Sweet catch!");
      }
    }
  }
  for (const e of g.enemies) {
    if (!e.alive) continue;
    moveEnemy(g, e, dt);
    if (g.x + PLAYER_W > e.x && g.x < e.x + e.w && g.y + PLAYER_H > e.y && g.y < e.y + e.h) {
      if (g.power > 0 || (g.vy > 0 && prevBottom <= e.y + 14)) {
        e.alive = false;
        g.dunks++;
        g.score += 150;
        g.vy = -360;
        announce(g, `+150 · ${DUNKS[e.kind]}`);
      } else hurt(g, false);
    }
  }
  if (g.y > WORLD_H + 80) hurt(g, true);
  g.distance = Math.max(g.distance, g.x);
  if (g.status === "play" && g.x >= g.end - 45 && g.grounded) {
    g.status = g.stage < STAGES.length ? "cleared" : "won";
    g.score += 1000 + Math.floor(g.time) * 10;
    announce(g, g.status === "won" ? "Delivery complete!" : `Stage ${g.stage} delivered!`);
  }
}
