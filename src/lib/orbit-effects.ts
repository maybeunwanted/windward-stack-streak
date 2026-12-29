import { PLAYER_H, PLAYER_W, type Game } from "./orbit-game";

export interface Particle {
  kind: "crumb" | "spark" | "streak" | "puff" | "flash" | "points";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  text?: string;
}

/** How the scene looks between frames. It is read from the game and never written back to it. */
export interface Effects {
  particles: Particle[];
  /** 1 at the moment of landing, jumping or being hit, then falling to 0. */
  landing: number;
  jumping: number;
  hit: number;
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

/** Watches the game for landings, pickups, stomps and hits, and moves the particles they make. */
export function createEffects() {
  const fx: Effects = { particles: [], landing: 0, jumping: 0, hit: 0, stride: 0, facing: 1 };
  let watched: Game | null = null;
  let last = snapshot(null);

  function snapshot(g: Game | null) {
    return {
      grounded: g?.grounded ?? true,
      fall: g?.vy ?? 0,
      score: g?.score ?? 0,
      collected: g?.collected ?? 0,
      power: g?.power ?? 0,
      dunks: g?.dunks ?? 0,
      lives: g?.lives ?? 0,
      x: g?.x ?? 0,
      y: g?.y ?? 0,
      alive: g?.enemies.map((e) => e.alive) ?? [],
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

  return {
    fx,
    update(g: Game, dt: number, still: boolean) {
      if (g !== watched) {
        watched = g;
        last = snapshot(g);
        Object.assign(fx, { landing: 0, jumping: 0, hit: 0, stride: 0, facing: 1 });
        fx.particles.length = 0;
      }
      if (Math.abs(g.vx) > 5) fx.facing = g.vx < 0 ? -1 : 1;
      if (g.grounded) fx.stride += Math.abs(g.x - last.x) < 40 ? Math.abs(g.x - last.x) : 0;

      if (!still) {
        const middle = g.x + PLAYER_W / 2;
        const feet = g.y + PLAYER_H;
        fx.landing = Math.max(0, fx.landing - dt * 4.5);
        fx.jumping = Math.max(0, fx.jumping - dt * 5);
        fx.hit = Math.max(0, fx.hit - dt * 3);
        for (const p of fx.particles) {
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const drag = Math.exp(-dt * (p.kind === "crumb" ? 1 : 4));
          p.vx *= drag;
          p.vy = p.vy * drag + (p.kind === "crumb" ? 420 : p.kind === "spark" ? 90 : 0) * dt;
        }

        if (g.grounded && !last.grounded) {
          fx.landing = Math.min(1, last.fall / 480);
          if (fx.landing > 0.2) dust(middle, feet, fx.landing);
        }
        if (!g.grounded && last.grounded && g.vy < 0) {
          fx.jumping = 1;
          dust(middle, feet, 0.55);
        }
        if (g.collected > last.collected) starBurst(middle, g.y + 12, GOLD);
        if (g.power > last.power) starBurst(middle, g.y + 12, MINT);
        g.enemies.forEach((e, i) => {
          // An enemy that ran off the course leaves without a bang.
          if (e.alive || !last.alive[i] || g.dunks === last.dunks) return;
          burst("puff", 9, e.x + 15, e.y + 12, BERRY, 75, 0.45, 9);
          starBurst(e.x + 15, e.y + 12, GOLD);
        });
        if (g.lives < last.lives) {
          fx.hit = 1;
          burst("puff", 8, last.x + PLAYER_W / 2, last.y + 20, CREAM, 80, 0.45, 7);
          burst("spark", 7, last.x + PLAYER_W / 2, last.y + 20, BERRY, 110, 0.6, 5);
        }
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
