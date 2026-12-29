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
export interface Enemy {
  x: number;
  y: number;
  home: number;
  range: number;
  dir: number;
  alive: boolean;
}
export interface Input {
  left: boolean;
  right: boolean;
  jump: boolean;
}
export interface Game {
  day: string;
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
  lives: number;
  time: number;
  power: number;
  invincible: number;
  checkpoint: number;
  status: "play" | "won" | "over";
  event: string;
  eventTime: number;
  distance: number;
}
/** Ground chunks have deliberately bounded gaps. Elevated treats are optional. */
export function createCourse(day: string): Pick<Game, "platforms" | "treats" | "enemies" | "end"> {
  const random = mulberry32(daySeed(day));
  const platforms: Platform[] = [];
  const treats: Treat[] = [];
  const enemies: Enemy[] = [];
  let x = 0;
  for (let i = 0; i < 12; i++) {
    const w = i === 0 ? 620 : 300 + Math.floor(random() * 110);
    platforms.push({ x, y: GROUND, w, h: 160, kind: "cake" });
    for (let j = 0; j < 3; j++)
      treats.push({ x: x + 110 + j * 55, y: GROUND - 38, taken: false, power: false });
    if (i > 0) {
      const py = GROUND - 100;
      platforms.push({ x: x + 70, y: py, w: 145, h: 22, kind: "wafer" });
      treats.push({ x: x + 138, y: py - 30, taken: false, power: i === 2 || i === 7 });
      enemies.push({
        x: x + w - 80,
        y: GROUND - 30,
        home: x + w - 120,
        range: 80,
        dir: -1,
        alive: true,
      });
    }
    x += w + 65 + Math.floor(random() * 20);
  }
  return { platforms, treats, enemies, end: x - 130 };
}
export function newGame(day: string): Game {
  return {
    day,
    ...createCourse(day),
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
    lives: 3,
    time: 180,
    power: 0,
    invincible: 0,
    checkpoint: 55,
    status: "play",
    event: "Collect star pastries. Reach the rocket!",
    eventTime: 3,
    distance: 0,
  };
}
export function announce(g: Game, text: string) {
  g.event = text;
  g.eventTime = 1.8;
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
    e.x += e.dir * 48 * dt;
    if (e.x < e.home || e.x > e.home + e.range) e.dir *= -1;
    if (g.x + PLAYER_W > e.x && g.x < e.x + 30 && g.y + PLAYER_H > e.y && g.y < e.y + 30) {
      if (g.power > 0 || (g.vy > 0 && prevBottom <= e.y + 14)) {
        e.alive = false;
        g.score += 150;
        g.vy = -360;
        announce(g, "+150 · Drone dunk!");
      } else hurt(g, false);
    }
  }
  if (g.y > WORLD_H + 80) hurt(g, true);
  g.distance = Math.max(g.distance, g.x);
  if (g.status === "play" && g.x >= g.end - 45 && g.grounded) {
    g.status = "won";
    g.score += 1000 + Math.floor(g.time) * 10;
    announce(g, "Delivery complete!");
  }
}
