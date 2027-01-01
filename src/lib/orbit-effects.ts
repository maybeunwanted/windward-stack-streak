import type { EnemyKind } from "./orbit-course";
import { PLAYER_H, PLAYER_W, type Cue, type Game } from "./orbit-game";

export interface Particle {
  kind: "crumb" | "spark" | "streak" | "puff" | "flash" | "points" | "beaten";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  text?: string;
  /** For "beaten": who tumbles off the screen. */
  who?: EnemyKind | "boss";
}

/** How the scene looks between frames. It is read from the game and never written back to it. */
export interface Effects {
  particles: Particle[];
  /** 1 at the moment of landing, jumping or being hit, then falling to 0. */
  landing: number;
  jumping: number;
  hit: number;
  throwing: number;
  /** 1 at the start of a double jump's somersault, falling to 0. */
  flip: number;
  /** Ground covered while running, which picks the running frame. */
  stride: number;
  facing: 1 | -1;
}

const MAX_PARTICLES = 180;
const CREAM = "#fff4dc";
const SPONGE = "#e8a552";
const GOLD = "#ffd35c";
const MINT = "#7df0cf";
const BERRY = "#f0609a";
const JAM = "#d8234f";

/** Watches the game for landings, pickups, stomps and hits, and moves the particles they make. */
export function createEffects() {
  const rest = { landing: 0, jumping: 0, hit: 0, throwing: 0, flip: 0, stride: 0 };
  const fx: Effects = { particles: [], ...rest, facing: 1 };
  let watched: Game | null = null;
  let last = snapshot(null);

  function snapshot(g: Game | null) {
    return {
      grounded: g?.grounded ?? true,
      fall: g?.vy ?? 0,
      score: g?.score ?? 0,
      x: g?.x ?? 0,
      sprung: g?.sprung ?? false,
    };
  }

  function burst(
    kind: Particle["kind"],
    count: number,
    x: number,
    y: number,
    color: string,
    speed: number,
    seconds: number,
    size: number,
  ) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random() * 0.7) / count) * Math.PI * 2;
      const pace = speed * (0.5 + Math.random() * 0.7);
      const life = seconds * (0.7 + Math.random() * 0.5);
      fx.particles.push({
        kind,
        x,
        y,
        vx: Math.cos(angle) * pace,
        vy: Math.sin(angle) * pace,
        life,
        maxLife: life,
        size: size * (0.7 + Math.random() * 0.6),
        color,
      });
    }
  }

  function starBurst(x: number, y: number, color: string) {
    const flash = { kind: "flash", x, y, vx: 0, vy: 0, color } as const;
    fx.particles.push({ ...flash, life: 0.3, maxLife: 0.3, size: 58 });
    burst("streak", 11, x, y, color, 190, 0.32, 11);
    burst("spark", 7, x, y, color, 150, 0.6, 7);
  }

  function dust(x: number, y: number, strength: number) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const life = 0.3 + Math.random() * 0.2;
        fx.particles.push({
          kind: i < 2 ? "puff" : "crumb",
          x: x + side * 6,
          y: y - 1,
          vx: side * (25 + Math.random() * 65) * strength,
          vy: -(12 + Math.random() * (i < 2 ? 18 : 75)) * strength,
          life,
          maxLife: life,
          size: i < 2 ? 5 + Math.random() * 3 : 1.6 + Math.random() * 1.6,
          color: i < 2 ? CREAM : SPONGE,
        });
      }
    }
  }

  function tumble(who: EnemyKind | "boss", x: number, y: number) {
    const life = who === "boss" ? 2.2 : 1.3;
    const away = x < (watched?.x ?? 0) ? -1 : 1;
    fx.particles.push({
      kind: "beaten",
      who,
      x,
      y,
      vx: away * (60 + Math.random() * 70),
      vy: who === "boss" ? -260 : -330,
      life,
      maxLife: life,
      size: away * (who === "boss" ? 1.6 : 6),
      color: GOLD,
    });
  }

  function show({ kind, x, y, who }: Cue) {
    switch (kind) {
      case "checkpoint":
      case "secret":
        return starBurst(x, y, MINT);
      case "expired":
        return burst("puff", 6, x, y, BERRY, 60, 0.5, 5);
      case "flip":
        fx.flip = 1;
        burst("puff", 8, x, y, "#d5fff0", 85, 0.35, 5);
        return burst("streak", 6, x, y, MINT, 120, 0.25, 9);
      case "pastry":
        return starBurst(x, y, GOLD);
      case "espresso":
        return starBurst(x, y, MINT);
      case "blossom":
      case "card":
        starBurst(x, y, GOLD);
        return burst("spark", 9, x, y, kind === "card" ? CREAM : "#ff9a3c", 210, 0.8, 8);
      case "stomp":
        if (who && who !== "jam") tumble(who, x, y);
        burst("puff", 7, x, y, who === "toast" ? SPONGE : BERRY, 75, 0.45, 8);
        return starBurst(x, y, GOLD);
      case "shoot":
        fx.throwing = 1;
        return burst("streak", 5, x, y, GOLD, 90, 0.2, 7);
      case "fizz":
        burst("puff", 3, x, y, CREAM, 30, 0.25, 4);
        return burst("spark", 4, x, y, GOLD, 80, 0.35, 4);
      case "spring":
        burst("crumb", 10, x, y, JAM, 130, 0.5, 2.6);
        return burst("puff", 5, x, y, "#ff8fae", 60, 0.35, 6);
      case "crumble":
        return burst("crumb", 14, x, y + 6, SPONGE, 90, 0.7, 3);
      case "disarmed":
        fx.hit = 0.6;
        return burst("spark", 9, x, y, GOLD, 150, 0.7, 7);
      case "hurt":
        fx.hit = 1;
        burst("puff", 8, x, y, CREAM, 80, 0.45, 7);
        return burst("spark", 7, x, y, BERRY, 110, 0.6, 5);
      case "bossHit":
        starBurst(x, y - 25, GOLD);
        return burst("crumb", 12, x, y - 20, "#c9ccd6", 190, 0.7, 3);
      case "bossDown":
        fx.hit = 0.5;
        tumble("boss", x, y);
        for (const side of [-40, 0, 40]) {
          starBurst(x + side, y + side / 3, side ? GOLD : MINT);
          burst("puff", 10, x + side, y, BERRY, 130, 0.9, 16);
        }
        return burst("crumb", 30, x, y, SPONGE, 260, 1.2, 4);
    }
  }

  return {
    fx,
    update(g: Game, dt: number, calm: boolean, cues: Cue[]) {
      if (g !== watched) {
        watched = g;
        last = snapshot(g);
        Object.assign(fx, rest);
        fx.particles.length = 0;
      }
      fx.facing = g.facing;
      if (g.grounded) fx.stride += Math.abs(g.x - last.x) < 40 ? Math.abs(g.x - last.x) : 0;

      if (!calm) {
        const middle = g.x + PLAYER_W / 2;
        const feet = g.y + PLAYER_H;
        fx.landing = Math.max(0, fx.landing - dt * 4.5);
        fx.jumping = Math.max(0, fx.jumping - dt * 5);
        fx.hit = Math.max(0, fx.hit - dt * 3);
        fx.throwing = Math.max(0, fx.throwing - dt * 6);
        fx.flip = Math.max(0, fx.flip - dt * 2.7);
        // Charging toast kicks up crumbs.
        for (const e of g.enemies) {
          if (e.kind !== "toast" || !e.alive || !e.awake || e.vy !== 0) continue;
          if (Math.abs(e.x - g.x) > 620 || Math.random() > dt * 9) continue;
          fx.particles.push({
            kind: Math.random() < 0.4 ? "puff" : "crumb",
            x: e.x + e.w,
            y: e.y + e.h - 2,
            vx: 30 + Math.random() * 50,
            vy: -20 - Math.random() * 60,
            life: 0.35,
            maxLife: 0.35,
            size: 2 + Math.random() * 1.4,
            color: SPONGE,
          });
        }
        for (const p of fx.particles) {
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const drag = Math.exp(-dt * (p.kind === "beaten" ? 0 : p.kind === "crumb" ? 1 : 4));
          p.vx *= drag;
          p.vy =
            p.vy * drag +
            (p.kind === "beaten" ? 1000 : p.kind === "crumb" ? 420 : p.kind === "spark" ? 90 : 0) *
              dt;
        }

        if (g.grounded && !last.grounded) {
          fx.landing = Math.min(1, last.fall / 480);
          if (fx.landing > 0.2) dust(middle, feet, fx.landing);
        }
        if (!g.grounded && g.vy < 0 && (last.grounded || (g.sprung && !last.sprung))) {
          fx.jumping = 1;
          dust(middle, feet, 0.55);
        }
        cues.forEach(show);
        if (g.score > last.score && g.status === "play") {
          fx.particles.push({
            kind: "points",
            x: middle,
            y: g.y - 34,
            vx: 0,
            vy: -75,
            life: 0.8,
            maxLife: 0.8,
            size: 15,
            color: CREAM,
            text: `+${g.score - last.score}`,
          });
        }
        fx.particles = fx.particles.filter((p) => p.life > 0).slice(-MAX_PARTICLES);
      }
      last = snapshot(g);
    },
  };
}
