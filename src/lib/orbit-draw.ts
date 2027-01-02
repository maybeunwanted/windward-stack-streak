import { FRAMES, isLoaded, type OrbitArt, type SpriteName } from "./orbit-art";
import {
  GROUND,
  isDeck,
  type Boss,
  type Enemy,
  type Platform,
  type Checkpoint,
  type PantryDoor,
} from "./orbit-course";
import { createEffects, type Effects, type Particle } from "./orbit-effects";
import {
  BOSS_ROUND,
  CRUMBLE,
  deckAt,
  isSolid,
  PLAYER_H,
  PLAYER_W,
  WORLD_H,
  type Cue,
  type Game,
} from "./orbit-game";

type Context = CanvasRenderingContext2D;

export interface OrbitView {
  width: number;
  height: number;
  /** Seconds of play, for bobbing and spinning. It stands still while paused. */
  clock: number;
  dt: number;
  zoom: number;
  pan: { x: number; y: number };
  /** The player prefers reduced motion. */
  still: boolean;
  /** A phone held sideways: the empty sky above the jumps is cropped, so everything is larger. */
  low: boolean;
  /** The start screen shows a large portrait of the chef instead. */
  chefHidden: boolean;
  /** What happened since the last frame. */
  cues: Cue[];
  /** The player's best run today, at this moment of the stage. */
  ghost: { x: number; y: number; vx: number; vy: number } | null;
  /** The stage builder looks where it likes: the world's top left corner, and pixels per unit. */
  free?: { x: number; y: number; scale: number };
}

const TAU = Math.PI * 2;
const PLUM = "#2c1236";
const GOLD = "#ffd35c";
const MINT = "#7df0cf";
const CAKES: SpriteName[] = ["cakeChoc", "cakeBlue", "cakeBerry"];
const RUN: SpriteName[] = ["run0", "run1", "run2", "run3"];
/** World units run per drawn pose. */
const STRIDE = 25;
/** The least course a narrow screen shows, so enemies can be seen coming. */
const MIN_SPAN = 450;
/** How much of the world a low screen shows, measured up from the bottom. */
const LOW_HEIGHT = 430;
/** A light over the sky that gives each stage its own time of day. */
const MOODS = [
  null,
  ["rgb(255 176 84 / 0.05)", "rgb(255 138 60 / 0.42)"],
  ["rgb(20 60 150 / 0.4)", "rgb(40 190 190 / 0.3)"],
  ["rgb(30 8 90 / 0.55)", "rgb(120 40 190 / 0.3)"],
  ["rgb(90 0 50 / 0.5)", "rgb(255 60 60 / 0.38)"],
] as const;

/** Plain colours, drawn only when the sprite sheet could not load, so the game stays playable. */
const PLAIN: Partial<Record<SpriteName, string>> = {
  star: GOLD,
  cup: "#fff4dc",
  rocket: "#fff4dc",
  wafer: "#dda66b",
  cakeLong: "#e8a552",
  cakeBerry: "#e8a552",
  cakeChoc: "#6b3f34",
  cakeBlue: "#f3cf5e",
  icing: "#a9dcf7",
  float: "#c9a4ec",
  crumbly: "#e9c07c",
  jelly: "#d8234f",
  blossom: "#ffb52e",
  card: GOLD,
  droneIdle: "#f0609a",
  toastRun0: "#8a4a22",
  saucerFly: "#4fc4b4",
  bossHover: "#e23a72",
  jam: "#c4163f",
};
const TREATS = { star: "star", espresso: "cup", blossom: "blossom", card: "card" } as const;

function tracePastryStar(c: Context, x: number, y: number, r: number, turn: number) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = turn + (i * Math.PI) / 5 - Math.PI / 2;
    const reach = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  c.closePath();
}

/** A soft round light, painted once: canvas blur is too slow to repeat every frame on a phone. */
function makeGlow(color: string) {
  const glow = document.createElement("canvas");
  glow.width = glow.height = 128;
  const c = glow.getContext("2d");
  if (c) {
    const light = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, color);
    light.addColorStop(0.35, `${color}88`);
    light.addColorStop(1, `${color}00`);
    c.fillStyle = light;
    c.fillRect(0, 0, 128, 128);
  }
  return glow;
}

/** Draws the game. It only reads the game's state, so a new look can't change a score. */
export function createOrbitPainter(c: Context, art: OrbitArt) {
  const effects = createEffects();
  const goldGlow = makeGlow(GOLD);
  const mintGlow = makeGlow(MINT);
  const warmGlow = makeGlow("#ff9a5c");

  const light = (glow: HTMLCanvasElement, x: number, y: number, r: number, alpha: number) => {
    c.globalAlpha = alpha;
    c.drawImage(glow, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  };

  const sprite = (name: SpriteName, x: number, y: number, width?: number) => {
    const f = FRAMES[name];
    const sheet = "sheet" in f ? art[f.sheet] : art.sprites;
    if (isLoaded(sheet)) {
      const w = width ?? f.w;
      c.drawImage(sheet, f.sx, f.sy, f.sw, f.sh, x - f.ax, y - f.ay, w, f.h);
      return;
    }
    c.fillStyle = PLAIN[name] ?? MINT;
    c.beginPath();
    const top = width ? y : y - f.ay;
    c.roundRect(x - f.ax, top, width ?? f.w, f.h - (width ? f.ay : 0), 8);
    c.fill();
  };

  /** A long cake repeats its middle, mirrored each time so the edges meet, and keeps its ends. */
  function slab(name: SpriteName, x: number, y: number, width: number) {
    const f = FRAMES[name];
    const sheet = "sheet" in f ? art[f.sheet] : art.sprites;
    if (width < f.w * 1.45 || !isLoaded(sheet)) return sprite(name, x, y, width);
    const end = 60;
    const k = f.sw / f.w;
    const top = y - f.ay;
    const middle = f.w - end * 2;
    const count = Math.max(1, Math.round((width - end * 2) / middle / 2) * 2 + 1);
    const w = (width - end * 2) / count;
    for (let i = 0; i < count; i++) {
      c.save();
      c.translate(x + end + w * (i + 0.5), top);
      if (i % 2) c.scale(-1, 1);
      c.drawImage(sheet, f.sx + end * k, f.sy, middle * k, f.sh, -w / 2 - 0.4, 0, w + 0.8, f.h);
      c.restore();
    }
    c.drawImage(sheet, f.sx, f.sy, end * k, f.sh, x, top, end, f.h);
    const right = f.sx + f.sw - end * k;
    c.drawImage(sheet, right, f.sy, end * k, f.sh, x + width - end, top, end, f.h);
  }

  function platform(p: Platform, cake: number, stage: number, view: OrbitView) {
    const wobble = view.still ? 0 : 1;
    switch (p.kind) {
      case "wafer":
        return sprite("wafer", p.x - 2, p.y, p.w + 4);
      case "icing":
        return slab("icing", p.x - 3, p.y, p.w + 6);
      case "cake":
        return p.w > 500
          ? slab("cakeLong", p.x - 3, p.y, p.w + 6)
          : sprite(CAKES[(cake + stage - 2) % CAKES.length] ?? "cakeBerry", p.x - 3, p.y, p.w + 6);
      case "float": {
        const glow = 15 + Math.sin(view.clock * 17 + p.homeX) * 3 * wobble;
        for (const side of [0.2, 0.8]) light(mintGlow, p.x + p.w * side, p.y + 58, glow, 0.7);
        return sprite("float", p.x - 3, p.y, p.w + 6);
      }
      case "jelly": {
        const wave = p.touched > 0 ? Math.exp(-p.touched * 5) * Math.cos(p.touched * 24) : 0;
        const idle = Math.sin(view.clock * 2.4 + p.x) * 0.02;
        const squash = (wave * 0.4 + idle) * wobble;
        c.save();
        c.translate(p.x + p.w / 2, p.y + p.h + 3);
        c.scale(1 + squash * 0.6, 1 - squash);
        sprite("jelly", 0, 0);
        c.restore();
        return;
      }
      case "crumbly": {
        const gone = p.touched - CRUMBLE;
        c.save();
        if (gone > 0) {
          // It drops out of sight, and rises again just before it can be stood on.
          const back = Math.max(0, (gone - 2.1) / 0.5);
          c.globalAlpha = back > 0 ? back * 0.8 : Math.max(0, 1 - gone * 2.5);
          c.translate(0, back > 0 ? (1 - back) * 14 : gone * gone * 420);
        } else if (p.touched > 0) {
          const shake = (p.touched / CRUMBLE) * 2.6 * wobble;
          c.translate(Math.sin(p.touched * 90) * shake, Math.cos(p.touched * 70) * shake * 0.5);
        }
        sprite("crumbly", p.x - 1, p.y, p.w + 2);
        c.restore();
      }
    }
  }

  function backdrop(
    view: OrbitView,
    stage: number,
    camera: number,
    cameraEnd: number,
    scale: number,
    altitude: number,
  ) {
    const { width, height } = view;
    if (isLoaded(art.sky)) {
      // The sky drifts slowly enough that its far edge never comes into view.
      const ratio = art.sky.naturalWidth / art.sky.naturalHeight;
      // Its lower part is cropped at first, and shows more of its top as the chef climbs.
      const w = Math.max(width, height * 1.25 * ratio);
      const spare = Math.min(w - width, cameraEnd * scale * 0.14);
      const shift = cameraEnd > 0 ? (camera / cameraEnd) * spare : 0;
      const above = (w / ratio - height) * (1 - Math.min(1, altitude / 1100));
      c.drawImage(art.sky, -shift, -above, w, w / ratio);
    }
    if (isLoaded(art.hills)) {
      const h = height * 0.42;
      const w = (h * art.hills.naturalWidth) / art.hills.naturalHeight;
      const offset = camera * scale * 0.32;
      const y = height - h + altitude * scale * 0.3;
      // Every other copy is mirrored, so neighbouring edges always meet.
      for (let i = Math.floor(offset / w); i * w - offset < width; i++) {
        c.save();
        c.translate(i * w - offset, y);
        if (i % 2) {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        c.drawImage(art.hills, 0, 0, w + 1, h);
        c.restore();
      }
      // Warm haze pushes the hills back behind the course.
      const haze = c.createLinearGradient(0, y, 0, y + h);
      haze.addColorStop(0, "rgb(255 158 170 / 0)");
      haze.addColorStop(0.55, "rgb(236 122 178 / 0.34)");
      haze.addColorStop(1, "rgb(92 38 128 / 0.55)");
      c.fillStyle = haze;
      c.fillRect(0, y, width, h);
    }
    const mood = MOODS[(stage - 1) % MOODS.length];
    if (mood) {
      const tint = c.createLinearGradient(0, 0, 0, height);
      tint.addColorStop(0, mood[0]);
      tint.addColorStop(1, mood[1]);
      c.fillStyle = tint;
      c.fillRect(0, 0, width, height);
    }
  }

  const wrap = (n: number, size: number) => ((n % size) + size) % size;
  function sugarDust(camera: number, top: number, span: number, tall: number, clock: number) {
    c.fillStyle = "#fff4dc";
    for (let i = 0; i < 34; i++) {
      const depth = 0.35 + (i % 4) * 0.15;
      const across = i * 137.5 + clock * (4 + (i % 5)) - camera * depth;
      const x = camera + wrap(across, span);
      const y = top + wrap(i * 71.3 - top * depth, tall) + Math.sin(clock * 0.8 + i) * 6;
      c.globalAlpha = 0.25 + (i % 4) * 0.13;
      c.beginPath();
      c.arc(x, y, i % 6 === 0 ? 2.1 : 1.1, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  /** A jet of fire from a nozzle, pointing along `angle`, never the same length twice. */
  function flame(x: number, y: number, angle: number, size: number, view: OrbitView, seed: number) {
    const flicker = view.still
      ? 0
      : Math.sin(view.clock * 31 + seed) * 0.16 + Math.sin(view.clock * 53 + seed * 3) * 0.12;
    const length = size * (1.5 + flicker);
    light(warmGlow, x, y, size * 1.7, 0.7);
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    for (const [scale, color] of [
      [1, "#ff6a2b"],
      [0.68, "#ffb03a"],
      [0.38, "#fff0b0"],
    ] as const) {
      const w = size * 0.42 * scale;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, -w);
      c.quadraticCurveTo(length * scale * 0.55, -w * 1.5, length * scale, 0);
      c.quadraticCurveTo(length * scale * 0.55, w * 1.5, 0, w);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  /** How each enemy moved since the last frame, for landings and leaning into turns. */
  const motion = new WeakMap<Enemy | Boss, { x: number; vy: number; land: number; lean: number }>();
  function moved(e: Enemy | Boss, vy: number, view: OrbitView) {
    const m = motion.get(e) ?? { x: e.x, vy, land: 0, lean: 0 };
    motion.set(e, m);
    if (view.dt > 0) {
      const pace = (e.x - m.x) / view.dt;
      m.lean += (Math.max(-1, Math.min(1, pace / 160)) - m.lean) * Math.min(1, view.dt * 6);
      m.land = m.vy > 120 && vy <= 0 ? 1 : Math.max(0, m.land - view.dt * 5);
      m.x = e.x;
      m.vy = vy;
    }
    if (view.still) m.land = m.lean = 0;
    return m;
  }

  function drone(g: Game, e: Enemy, seed: number, view: OrbitView) {
    const { lean } = moved(e, 0, view);
    const cx = e.x + 15;
    const cy = e.y + 13 + Math.sin(view.clock * 4 + seed) * 2.2;
    const away = Math.hypot(g.x + 15 - cx, g.y + 22 - cy);
    const alert = !view.chefHidden && away < 185;
    const blink = (view.clock + seed * 0.7) % 2.8 < 0.13;
    const buzz = alert && !view.still ? Math.sin(view.clock * 60) * 0.9 : 0;
    light(alert ? warmGlow : mintGlow, cx, cy + 17, alert ? 21 : 15, 0.6);
    c.save();
    c.translate(cx + buzz, cy);
    c.rotate(lean * 0.3);
    // It looks where it is going, or at the chef when alarmed.
    c.scale((alert ? g.x < e.x : e.dir < 0) ? 1 : -1, 1);
    const lift = alert ? -15 : 0;
    for (const side of [-1, 1]) {
      const hub = side * 23;
      c.strokeStyle = PLUM;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(hub, 4 + lift);
      c.lineTo(hub, -5 + lift);
      c.stroke();
      c.globalAlpha = 0.35;
      c.fillStyle = "#d5fff0";
      c.beginPath();
      c.ellipse(hub, -5 + lift, 12, 2.6, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
      const blade = view.still ? 11 : 11 * Math.cos(view.clock * (alert ? 52 : 34) + side);
      c.strokeStyle = "#d5fff0";
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(hub - blade, -5 + lift);
      c.lineTo(hub + blade, -5 + lift);
      c.stroke();
    }
    sprite(alert ? "droneAlert" : blink ? "droneBlink" : "droneIdle", 0, 0);
    c.restore();
  }

  function shadow(g: Game, x: number, feet: number, wide: number) {
    const floor = deckAt(g, x);
    if (x < floor.x || x > floor.x + floor.w || floor.y < feet - 6) return;
    const near = Math.max(0, 1 - (floor.y - feet) / 170);
    c.globalAlpha = 0.08 + near * 0.22;
    c.fillStyle = PLUM;
    c.beginPath();
    c.ellipse(x, floor.y + 2, wide * (0.5 + near * 0.5), 1.8 + near * 1.6, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }

  function toast(g: Game, e: Enemy, seed: number, view: OrbitView) {
    const { land } = moved(e, e.vy, view);
    const x = e.x + e.w / 2;
    const feet = e.y + e.h;
    const under = deckAt(g, x);
    const airborne = e.vy !== 0;
    // It gathers itself just before the edge, where the rules make it leap.
    const gathering = e.awake && !airborne && e.x - under.x < 30 && e.x > under.x;
    const idle = Math.sin(view.clock * 3.2 + seed);
    const step = Math.floor(e.x / 21);
    const pose: SpriteName = !e.awake
      ? idle > 0.55
        ? "toastDuck"
        : "toastRun1"
      : airborne
        ? "toastLeap"
        : gathering || land > 0.45
          ? "toastDuck"
          : ((["toastRun0", "toastRun1", "toastRun2", "toastRun1"] as const)[
              ((step % 4) + 4) % 4
            ] ?? "toastRun0");
    const stretch = view.still
      ? 0
      : airborne
        ? Math.min(0.14, Math.abs(e.vy) * 0.00026)
        : -land * 0.16 - (gathering ? 0.1 : 0) + (e.awake ? 0 : idle * 0.025);
    const hop =
      view.still || airborne || !e.awake ? 0 : Math.abs(Math.sin((e.x / 42) * Math.PI)) * 3;
    shadow(g, x, feet, 19);
    c.save();
    c.translate(x, feet + 3 - hop);
    // Leans into the charge, noses up in a leap and down again as it drops.
    c.rotate(airborne ? Math.max(-0.26, Math.min(0.15, -e.vy * 0.0004)) : e.awake ? -0.07 : 0);
    c.scale(1 - stretch * 0.7, 1 + stretch);
    sprite(pose, 0, 0);
    c.restore();
  }

  function saucer(g: Game, e: Enemy, seed: number, view: OrbitView) {
    moved(e, 0, view);
    const x = e.x + e.w / 2;
    const y = e.y + e.h / 2 - 2;
    const ahead = e.x - g.x;
    const near = e.awake && !view.chefHidden && ahead > -20 && ahead < 210;
    // The rules swing it along a wave, so its nose follows the slope.
    const slope = e.awake ? -Math.cos(e.x / 62) : Math.sin(view.clock * 1.6 + seed) * 0.2;
    const pose = near || slope > 0.45 ? "saucerDive" : slope < -0.45 ? "saucerClimb" : "saucerFly";
    const [fx, fy, angle] =
      pose === "saucerDive"
        ? [25, -3, -0.35]
        : pose === "saucerClimb"
          ? [24, 13, 0.36]
          : [26, 6, 0.06];
    shadow(g, x, e.y + e.h, 22);
    c.save();
    c.translate(x, y + (near && !view.still ? Math.sin(view.clock * 46) * 0.8 : 0));
    c.rotate(slope * -0.06);
    flame(fx, fy, angle, near ? 16 : e.awake ? 12 : 7, view, seed);
    sprite(pose, 0, 0);
    c.restore();
  }

  function jam(e: Enemy, view: OrbitView) {
    const fall = view.still ? 0 : Math.min(0.22, Math.abs(e.vy) * 0.0007);
    c.save();
    c.translate(e.x + e.w / 2, e.y + e.h / 2);
    c.rotate(e.vy * 0.0012 * e.dir);
    c.scale(1 - fall * 0.6, 1 + fall + Math.sin(view.clock * 13 + e.speed) * 0.04);
    sprite("jam", 0, 0);
    c.restore();
  }

  function enemy(g: Game, e: Enemy, seed: number, view: OrbitView) {
    switch (e.kind) {
      case "drone":
        return drone(g, e, seed, view);
      case "toast":
        return toast(g, e, seed, view);
      case "saucer":
        return saucer(g, e, seed, view);
      case "jam":
        return jam(e, view);
    }
  }

  function toastmaster(g: Game, b: Boss, view: OrbitView) {
    const { lean } = moved(b, 0, view);
    const x = b.x + b.w / 2;
    const { hover, warn, low } = BOSS_ROUND;
    const moment = b.clock % (hover + warn + low);
    const warning = b.awake && moment > hover && moment < hover + warn;
    const attack = b.awake && moment >= hover + warn;
    const hurt = b.stun > 0 || b.guard > 0;
    // 0 to 1 over the wind-up: it sinks into itself and shakes harder and harder.
    const tension = warning ? (moment - hover) / warn : 0;
    const beat = view.still ? 0 : 1;
    const shake = Math.sin(view.clock * 70) * tension * 4 * beat;
    const pose = hurt ? "bossHurt" : warning ? "bossWind" : attack ? "bossRoar" : "bossHover";
    const squash = beat * (tension * 0.12 - (attack && !hurt ? 0.05 : 0));
    shadow(g, x, b.y + b.h, 62);
    if (warning) light(goldGlow, x, b.y + b.h / 2, 90 + tension * 55, 0.4 + tension * 0.4);
    if (attack && !hurt) light(warmGlow, x, b.y + b.h / 2, 125, 0.75);
    c.save();
    c.translate(x + shake, b.y + b.h / 2 + Math.sin(view.clock * 3) * 4 * beat);
    c.rotate((b.stun > 0 ? Math.sin(view.clock * 22) * 0.14 : lean * 0.16) * beat);
    c.scale(1 + squash * 0.7, 1 - squash);
    const thrust = warning ? 13 : attack ? 24 : 19;
    if (b.stun === 0)
      [
        [-33, 33],
        [-3, 43],
        [26, 38],
      ].forEach(([fx = 0, fy = 0], i) =>
        flame(fx, fy, Math.PI / 2 - lean * 0.4, thrust, view, i * 2),
      );
    if (hurt && b.stun === 0 && Math.floor(view.clock * 16) % 2 === 0) c.globalAlpha = 0.6;
    sprite(pose, 0, 0);
    // The painted blades stand still, so a blur spins over them.
    if (!view.still) {
      const spin = Math.abs(Math.sin(view.clock * (b.stun > 0 ? 9 : 27)));
      c.fillStyle = "#ffd9e8";
      for (const [px, py] of [
        [-68, 0],
        [75, 12],
      ] as const) {
        c.globalAlpha = 0.16 + spin * 0.2;
        c.beginPath();
        c.ellipse(px, py, 5 + spin * 11, 27, 0.05, 0, TAU);
        c.fill();
      }
    }
    c.restore();
    c.globalAlpha = 1;
    if (b.stun > 0)
      for (let i = 0; i < 3; i++) {
        const angle = view.clock * 5 + (i * TAU) / 3;
        tracePastryStar(c, x + Math.cos(angle) * 52, b.y - 22 + Math.sin(angle) * 10, 7, angle);
        c.fillStyle = GOLD;
        c.strokeStyle = PLUM;
        c.lineWidth = 2;
        c.stroke();
        c.fill();
      }
  }

  /** A little board before a place that one jump can't clear. */
  function jumpSign(x: number, y: number, view: OrbitView) {
    const nod = view.still ? 0 : Math.sin(view.clock * 3) * 2.5;
    c.strokeStyle = PLUM;
    c.lineWidth = 2.5;
    c.fillStyle = "#c98a4b";
    c.beginPath();
    c.roundRect(x - 3.5, y - 34, 7, 36, 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#fff4dc";
    c.beginPath();
    c.roundRect(x - 22, y - 78, 44, 47, 9);
    c.fill();
    c.stroke();
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = 5.5;
    [0, 1].forEach((i) => {
      const top = y - 66 + i * 14 - nod * (1 - i * 0.4);
      c.strokeStyle = i ? "#c22c6b" : "#2aa88a";
      c.beginPath();
      c.moveTo(x - 10, top + 9);
      c.lineTo(x, top);
      c.lineTo(x + 10, top + 9);
      c.stroke();
    });
  }

  function checkpoint(p: Checkpoint, view: OrbitView) {
    if (p.lit) light(goldGlow, p.x, p.y - 60, 70, 0.5);
    if (isLoaded(art.candle)) c.drawImage(art.candle, p.x - 23, p.y - 80, 46, 80);
    if (p.lit) {
      const sway = view.still ? 0 : Math.sin(view.clock * 10) * 2;
      c.fillStyle = GOLD;
      c.strokeStyle = PLUM;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(p.x, p.y - 102);
      c.bezierCurveTo(p.x + 11 + sway, p.y - 86, p.x + 8, p.y - 79, p.x, p.y - 79);
      c.bezierCurveTo(p.x - 8, p.y - 79, p.x - 10, p.y - 90, p.x, p.y - 102);
      c.fill();
      c.stroke();
    }
  }
  function pantryDoor(p: PantryDoor, view: OrbitView, exit = false) {
    c.save();
    c.translate(p.x, p.y);
    c.fillStyle = p.visited ? "#63404e" : "#e8c48b";
    c.strokeStyle = PLUM;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-21, -56, 42, 55, [20, 20, 3, 3]);
    c.fill();
    c.stroke();
    c.strokeStyle = p.visited ? "#94667c" : "#b47449";
    c.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(-16 + i * 10, -43);
      c.lineTo(-16 + i * 10, -6);
      c.stroke();
    }
    if (!p.visited) {
      c.strokeStyle = MINT;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-9, -49);
      c.lineTo(3, -36);
      c.lineTo(-3, -24);
      c.lineTo(10, -10);
      c.stroke();
      for (let i = 0; i < 4; i++) {
        const angle = (view.still ? i : view.clock + i) * 1.7;
        c.fillStyle = i % 2 ? GOLD : MINT;
        c.beginPath();
        c.arc(Math.cos(angle) * 27, -30 + Math.sin(angle) * 28, 2, 0, TAU);
        c.fill();
      }
    }
    if (exit || p.found) {
      c.fillStyle = "#fff4dc";
      c.font = "700 10px Unbounded, sans-serif";
      c.textAlign = "center";
      c.fillText(exit ? "Exit" : p.visited ? "Empty pantry" : "Odd wafer…", 0, -65);
    }
    c.restore();
  }

  function sparks(g: Game, view: OrbitView) {
    for (const s of g.embers) {
      light(goldGlow, s.x, s.y, 19, 0.9);
      c.fillStyle = "#ff9a3c";
      for (let i = 1; i <= 3; i++) {
        c.globalAlpha = 0.6 - i * 0.15;
        c.beginPath();
        c.arc(s.x - s.vx * i * 0.018, s.y - s.vy * i * 0.018, 5 - i, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
      tracePastryStar(c, s.x, s.y, 9, view.clock * 14);
      c.strokeStyle = PLUM;
      c.lineWidth = 2.4;
      c.stroke();
      c.fillStyle = "#ffe58a";
      c.fill();
    }
  }

  function ghostBaker(ghost: NonNullable<OrbitView["ghost"]>, view: OrbitView) {
    const x = ghost.x + PLAYER_W / 2;
    const feet = ghost.y + PLAYER_H;
    const running = Math.abs(ghost.vx) > 25;
    const pose: SpriteName =
      Math.abs(ghost.vy) > 40
        ? ghost.vy < 0
          ? "jump"
          : "fall"
        : running
          ? (RUN[Math.floor(view.clock * 9) % RUN.length] ?? "run0")
          : "idle";
    c.save();
    c.globalAlpha = 0.4;
    c.translate(x, feet + 1);
    c.scale(ghost.vx < -25 ? -1 : 1, 1);
    chefSprite(pose);
    c.restore();
    c.globalAlpha = 0.75;
    c.fillStyle = "#e9dcff";
    c.font = "700 10px Unbounded, sans-serif";
    c.textAlign = "center";
    c.fillText("Your best", x, feet - 82);
    c.globalAlpha = 1;
  }

  /** A sign at the right edge for each enemy that is on its way but not yet in view. */
  function warnings(g: Game, view: OrbitView, edge: number, top: number, bottom: number) {
    for (const e of g.enemies) {
      if (!e.alive || !e.awake || e.kind === "drone" || e.x < edge || e.x > edge + 260) continue;
      if (e.y + e.h < top || e.y > bottom) continue;
      const near = 1 - (e.x - edge) / 260;
      const r = 11 + near * 4 + (view.still ? 0 : Math.sin(view.clock * 12) * 1.2);
      const x = edge - 24;
      const y = Math.min(e.y + e.h / 2, deckAt(g, e.x).y - 22);
      c.globalAlpha = 0.45 + near * 0.55;
      c.fillStyle = "#ff4f7f";
      c.strokeStyle = PLUM;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(x + r + 8, y);
      c.arc(x, y, r, 0.6, TAU - 0.6);
      c.closePath();
      c.stroke();
      c.fill();
      c.fillStyle = "#fff4dc";
      c.font = `800 ${r * 1.35}px Unbounded, sans-serif`;
      c.textAlign = "center";
      c.fillText("!", x, y + r * 0.48);
      c.globalAlpha = 1;
    }
  }

  function rocket(g: Game, view: OrbitView) {
    const x = g.end + 10;
    const floor = deckAt(g, g.end).y;
    const flicker = Math.sin(view.clock * 13) * 0.5 + Math.sin(view.clock * 31) * 0.5;
    light(goldGlow, x, floor - 80, 125, 0.3);
    light(warmGlow, x, floor - 6, 40 + flicker * 4, 0.85);
    sprite("rocket", x, floor + 3);
  }

  function shadowUnderChef(g: Game) {
    const feet = g.y + PLAYER_H;
    let floor = Infinity;
    for (const p of g.platforms)
      if (p.y >= feet - 1 && isSolid(p) && g.x + PLAYER_W > p.x && g.x < p.x + p.w)
        floor = Math.min(floor, p.y);
    if (floor === Infinity) return;
    const near = Math.max(0, 1 - (floor - feet) / 170);
    c.globalAlpha = 0.12 + near * 0.22;
    c.fillStyle = PLUM;
    c.beginPath();
    c.ellipse(g.x + PLAYER_W / 2, floor + 2, 11 + near * 9, 2.2 + near * 1.6, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }

  function chefPose(g: Game, fx: Effects): SpriteName {
    if (g.status === "won" || g.status === "cleared") return "cheer";
    if (!g.grounded) return g.vy < 90 ? "jump" : "fall";
    if (Math.abs(g.vx) > 25) return RUN[Math.floor(fx.stride / STRIDE) % RUN.length] ?? "run0";
    return "idle";
  }

  const chefSprite = (pose: SpriteName) => {
    const f = FRAMES[pose];
    if (isLoaded(art.sprites))
      c.drawImage(art.chef, f.sx, f.sy, f.sw, f.sh, -f.ax, -f.ay, f.w, f.h);
    else sprite(pose, 0, 0);
  };

  function chef(g: Game, fx: Effects, view: OrbitView) {
    const x = g.x + PLAYER_W / 2;
    const feet = g.y + PLAYER_H;
    if (g.armed) {
      if (isLoaded(art.lollipop)) {
        c.save();
        c.translate(x + g.facing * 25, feet - 22);
        c.rotate(g.facing * 0.35);
        c.drawImage(art.lollipop, -11, -40, 22, 40);
        c.restore();
      }
      light(goldGlow, x, feet - 36, 58 + Math.sin(view.clock * 5) * 3, 0.55);
      // Two sparks circle the chef while there are more to throw.
      for (const turn of [0, Math.PI]) {
        const angle = view.clock * 3.4 + turn;
        const y = feet - 34 + Math.sin(angle) * 9;
        tracePastryStar(c, x + Math.cos(angle) * 33, y, 5.5, angle * 2);
        c.strokeStyle = PLUM;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = GOLD;
        c.fill();
      }
    }
    if (g.power > 0) {
      const pulse = Math.sin(view.clock * 7) * 3;
      // The glow flutters in the last two seconds, as a warning.
      const ending = g.power < 2 && !view.still && Math.floor(view.clock * 9) % 2 === 0;
      light(mintGlow, x, feet - 36, 62 + pulse, ending ? 0.35 : 0.85);
      c.strokeStyle = MINT;
      c.lineWidth = 2;
      c.globalAlpha = ending ? 0.3 : 0.9;
      c.beginPath();
      c.ellipse(x, feet - 36, 37 + pulse * 0.6, 45 + pulse * 0.6, 0, 0, TAU);
      c.stroke();
      c.globalAlpha = 1;
    }
    const breathe = g.grounded && Math.abs(g.vx) < 25 ? Math.sin(view.clock * 2.6) * 0.012 : 0;
    const stretch = view.still
      ? 0
      : fx.jumping * 0.12 + (g.grounded ? 0 : Math.abs(g.vy) * 0.00009) - fx.landing * 0.17;
    c.save();
    if (fx.flip > 0 && !g.grounded) {
      // A somersault about the middle of the body.
      const turn = 1 - fx.flip;
      c.translate(x, feet - 34);
      c.rotate(fx.facing * TAU * turn * (2 - turn));
      c.translate(-x, 34 - feet);
    }
    c.translate(x, feet + 1);
    c.rotate(fx.throwing * fx.facing * 0.16);
    c.rotate(g.grounded ? 0 : fx.facing * Math.max(-0.1, Math.min(0.1, g.vy * 0.00018)));
    c.scale(fx.facing * (1 - stretch * 0.8), 1 + stretch + breathe);
    if (g.invincible > 0 && Math.floor(g.invincible * 9) % 2 === 0) c.globalAlpha = 0.4;
    chefSprite(chefPose(g, fx));
    c.restore();
  }

  function particle(p: Particle) {
    const left = Math.max(0, p.life / p.maxLife);
    c.globalAlpha = Math.min(1, left * 1.6);
    c.fillStyle = p.color;
    switch (p.kind) {
      case "flash":
        light(p.color === MINT ? mintGlow : goldGlow, p.x, p.y, p.size * (1.3 - left * 0.5), left);
        break;
      case "streak": {
        const pace = Math.hypot(p.vx, p.vy) || 1;
        c.strokeStyle = p.color;
        c.lineWidth = 2.4 * left;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x + (p.vx / pace) * p.size * left, p.y + (p.vy / pace) * p.size * left);
        c.stroke();
        break;
      }
      case "spark":
        tracePastryStar(c, p.x, p.y, p.size * (0.5 + left * 0.5), p.life * 5);
        c.strokeStyle = PLUM;
        c.lineWidth = 1.4;
        c.stroke();
        c.fill();
        break;
      case "points":
        c.font = `800 ${p.size}px Unbounded, sans-serif`;
        c.textAlign = "center";
        c.lineJoin = "round";
        c.lineWidth = 5;
        c.strokeStyle = PLUM;
        c.strokeText(p.text ?? "", p.x, p.y);
        c.fillText(p.text ?? "", p.x, p.y);
        break;
      case "puff":
        c.globalAlpha = left * 0.75;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1.5 - left * 0.7), 0, TAU);
        c.fill();
        break;
      case "beaten": {
        const out = {
          drone: "droneOut",
          toast: "toastOut",
          saucer: "saucerOut",
          boss: "bossHurt",
          jam: "jam",
        } as const;
        c.globalAlpha = Math.min(1, left * 3);
        c.save();
        c.translate(p.x, p.y);
        c.rotate((p.maxLife - p.life) * p.size);
        // Toast stands on its boots, so it is moved to turn about its middle.
        sprite(out[p.who ?? "jam"], 0, p.who === "toast" ? 23 : 0);
        c.restore();
        break;
      }
      case "crumb":
        c.beginPath();
        c.arc(p.x, p.y, p.size, 0, TAU);
        c.fill();
    }
    c.globalAlpha = 1;
  }

  let followed: Game | null = null;
  let top = 0;
  /** Eases the view up after the chef, and looks further down during a long drop. */
  function lookUp(g: Game, tall: number, dt: number) {
    // Spare height goes mostly to the sky, the rest under the cakes. A low screen drops the sky.
    const home = tall > WORLD_H ? (WORLD_H - tall) * 0.6 : WORLD_H - tall;
    const deck = deckAt(g, g.x + PLAYER_W / 2).y;
    const resting = home + deck - GROUND;
    const dropping = g.vy > 330 && deck - g.y > 190;
    // The Toastmaster hovers above the chef, so the view makes room for it.
    const room = g.boss?.awake && g.boss.alive ? 20 : 0;
    const target = Math.min(resting - room, g.y - tall * (dropping ? 0.24 : 0.42));
    if (g !== followed) {
      followed = g;
      top = target;
    } else top += (target - top) * (1 - Math.exp(-dt * (dropping ? 7 : 4.5)));
    // The chef never leaves the view, except when falling off the course.
    top = Math.min(top, g.y - tall * 0.2);
    if (g.y + PLAYER_H <= deck + 1) top = Math.max(top, g.y + PLAYER_H - tall * 0.84);
    return home - top;
  }

  return function draw(g: Game, view: OrbitView) {
    const { width, height, zoom, pan, still } = view;
    effects.update(g, view.dt, still, view.cues);
    const fx = effects.fx;
    const { free } = view;
    const scale =
      free?.scale ?? Math.min(height / (view.low ? LOW_HEIGHT : WORLD_H), width / MIN_SPAN);
    const span = width / scale / zoom;
    const cameraEnd = Math.max(0, g.end - span + 140);
    const camera =
      free?.x ?? Math.max(0, Math.min(cameraEnd, g.x - span * (span < 700 ? 0.2 : 0.3)));
    const altitude = Math.max(0, free ? -free.y : lookUp(g, height / scale, view.dt));
    if (free) top = free.y;
    const shake = Math.sin(view.clock * 75) * fx.hit * fx.hit * 7 * scale;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, width, height);
    if (g.room && isLoaded(art.pantry)) c.drawImage(art.pantry, 0, 0, width, height);
    else
      backdrop(
        view,
        g.stages > 5 ? Math.floor((g.stage - 1) / 20) + 1 : g.stage,
        Math.max(0, Math.min(camera, cameraEnd)),
        cameraEnd,
        scale,
        altitude,
      );

    c.save();
    c.translate(pan.x + shake, pan.y);
    c.scale(scale * zoom, scale * zoom);
    c.translate(-camera, -top);
    const tall = height / scale / zoom;
    sugarDust(camera, top, span, tall, view.clock);

    const visible = (left: number, right: number) =>
      right > camera - 60 && left < camera + span + 60;
    let cakes = 0;
    for (const p of g.platforms) {
      // The first cake is the long one; the rest take turns.
      const cake = isDeck(p) ? cakes++ : 0;
      if (visible(p.x, p.x + p.w)) platform(p, cake, g.stage, view);
    }
    for (const sign of g.signs) if (visible(sign.x, sign.x)) jumpSign(sign.x, sign.y, view);
    for (const p of g.checkpoints ?? []) if (visible(p.x, p.x)) checkpoint(p, view);
    for (const p of g.pantries ?? []) if (visible(p.x, p.x)) pantryDoor(p, view);
    if (g.room) pantryDoor({ x: 790, y: GROUND, found: true, visited: false }, view, true);
    else if (visible(g.end - 60, g.end + 130)) rocket(g, view);

    for (const t of g.treats) {
      if (t.taken || !visible(t.x, t.x)) continue;
      const y = t.y + Math.sin(view.clock * 3 + t.x) * 3;
      const beat = Math.sin(view.clock * 4 + t.x) * 2;
      const prize = t.kind === "blossom" || t.kind === "card";
      const reach = (prize ? 46 : t.kind === "espresso" ? 38 : 29) + beat;
      light(t.kind === "espresso" ? mintGlow : goldGlow, t.x, y, reach, prize ? 0.95 : 0.75);
      c.save();
      c.translate(t.x, y);
      c.rotate(Math.sin(view.clock * 1.8 + t.x) * 0.14);
      // A card turns to show it is something special.
      if (t.kind === "card" && !still) c.scale(0.72 + Math.cos(view.clock * 2.6) * 0.28, 1);
      if (t.kind === "blossom" && isLoaded(art.lollipop))
        c.drawImage(art.lollipop, -16, -27, 32, 54);
      else sprite(TREATS[t.kind], 0, 0);
      c.restore();
    }
    g.enemies.forEach((e, i) => {
      if (e.alive && visible(e.x, e.x + e.w)) enemy(g, e, i, view);
    });

    if (g.boss?.alive && visible(g.boss.x - 40, g.boss.x + g.boss.w + 40))
      toastmaster(g, g.boss, view);
    sparks(g, view);
    if (view.ghost) ghostBaker(view.ghost, view);
    if (!view.chefHidden) {
      shadowUnderChef(g);
      chef(g, fx, view);
    }
    for (const p of fx.particles) particle(p);
    if (g.status === "play") warnings(g, view, camera + span, top, top + tall);
    c.restore();

    if (fx.hit > 0) {
      const sting = c.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.3,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.7,
      );
      sting.addColorStop(0, "rgb(240 64 120 / 0)");
      sting.addColorStop(1, `rgb(240 64 120 / ${0.65 * fx.hit})`);
      c.fillStyle = sting;
      c.fillRect(0, 0, width, height);
    }
  };
}
