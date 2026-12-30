import {
  CARDS_PER_STAGE,
  createCourse,
  GROUND,
  isDeck,
  STAGES,
  twistFor,
  type Boss,
  type Course,
  type Enemy,
  type EnemyKind,
  type Platform,
  type TwistId,
} from "./orbit-course";

/** The height of play that fits a screen when the chef stands on the first cake. */
export const WORLD_H = 540;
export const PLAYER_W = 30;
export const PLAYER_H = 44;
/** Seconds allowed for each stage. */
export const STAGE_SECONDS = 180;
/** The most a chain of defeats can multiply by. */
export const COMBO_CAP = 5;
/** Toast and saucers set off once the chef is this close. */
const WAKE = 540;
const GRAVITY = 1400;
const JUMP = -570;
const SPRING = -900;
/** Seconds a crumbly wafer holds, then the seconds until it is back. */
export const CRUMBLE = 0.75;
const REBAKE = 2.6;
/** Sparks that can fly at once. A miss has to fade before the next throw. */
const MAX_SPARKS = 2;
/** How far below the nearest cakes counts as a fall. */
const ABYSS = 190;

export interface Input {
  left: boolean;
  right: boolean;
  jump: boolean;
  shoot: boolean;
}
/** A sugar spark in flight. */
export interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}
/** Things that just happened, for sounds and effects. Whoever shows the game empties the list. */
export type CueKind =
  | "jump"
  | "pastry"
  | "espresso"
  | "blossom"
  | "card"
  | "stomp"
  | "shoot"
  | "fizz"
  | "spring"
  | "crumble"
  | "hurt"
  | "disarmed"
  | "bossHit"
  | "bossDown";
export interface Cue {
  kind: CueKind;
  x: number;
  y: number;
}
export interface Game extends Course {
  day: string;
  twist: TwistId;
  /** 1 for the first stage. */
  stage: number;
  decks: Platform[];
  embers: Ember[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  /** What the chef stands on. */
  on: Platform | null;
  /** Thrown up by jelly, so letting go of Jump doesn't cut the flight short. */
  sprung: boolean;
  coyote: number;
  buffer: number;
  jumpHeld: boolean;
  score: number;
  collected: number;
  /** Star pastries on offer in every stage reached so far. */
  pastries: number;
  /** Recipe cards found in this stage, and in the whole mission. */
  stageCards: number;
  cards: number;
  /** Defeats since the chef last stood on something. */
  combo: number;
  lives: number;
  time: number;
  power: number;
  /** Carrying the Sugar Spark. */
  armed: boolean;
  reload: number;
  invincible: number;
  checkpoint: { x: number; y: number };
  /** "cleared" waits for nextStage(); "won" follows the last stage. */
  status: "play" | "cleared" | "won" | "over";
  event: string;
  eventTime: number;
  distance: number;
  cues: Cue[];
}

export function newGame(day: string, stage = 1, twist: TwistId = twistFor(day).id): Game {
  const course = createCourse(day, stage, twist);
  return {
    day,
    stage,
    twist,
    ...course,
    decks: course.platforms.filter(isDeck),
    embers: [],
    x: 55,
    y: GROUND - PLAYER_H,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    on: null,
    sprung: false,
    coyote: 0.1,
    buffer: 0,
    jumpHeld: false,
    score: 0,
    collected: 0,
    pastries: course.treats.filter((t) => t.kind === "star").length,
    stageCards: 0,
    cards: 0,
    combo: 0,
    lives: 3,
    time: STAGE_SECONDS,
    power: 0,
    armed: twist === "sparks",
    reload: 0,
    invincible: 0,
    checkpoint: { x: 55, y: GROUND },
    status: "play",
    event: "Collect star pastries. Reach the rocket!",
    eventTime: 3,
    distance: 0,
    cues: [],
  };
}
/** Starts the next stage with the points so far and one heart back, up to three. */
export function nextStage(g: Game): Game {
  const next = newGame(g.day, g.stage + 1, g.twist);
  next.score = g.score;
  next.collected = g.collected;
  next.cards = g.cards;
  next.pastries += g.pastries;
  next.lives = Math.min(3, g.lives + 1);
  next.armed ||= g.armed;
  next.event = STAGES[g.stage]?.name ?? "";
  return next;
}
function announce(g: Game, text: string) {
  g.event = text;
  g.eventTime = 1.8;
}
const cue = (g: Game, kind: CueKind, x: number, y: number) => g.cues.push({ kind, x, y });

/** A crumbly wafer that has dropped away can't be stood on. */
export const isSolid = (p: Platform) => p.kind !== "crumbly" || p.touched <= CRUMBLE;

/** The cake at a spot on the main path, or the nearest one when it is over a gap. */
export function deckAt(g: Pick<Game, "decks">, x: number): Platform {
  let nearest = g.decks[0]!;
  let least = Infinity;
  for (const p of g.decks) {
    const away = Math.max(p.x - x, x - p.x - p.w, 0);
    if (away < least) {
      least = away;
      nearest = p;
    }
  }
  return nearest;
}

function movePlatforms(g: Game, dt: number) {
  const clock = STAGE_SECONDS - g.time;
  for (const p of g.platforms) {
    if (p.kind === "float") {
      const turn = Math.sin((clock * Math.PI * 2) / p.period);
      p.dx = p.homeX + turn * p.driftX - p.x;
      p.dy = p.homeY + turn * p.driftY - p.y;
      p.x += p.dx;
      p.y += p.dy;
    } else if (p.touched > 0) {
      const before = p.touched;
      p.touched += dt;
      if (p.kind === "crumbly" && before <= CRUMBLE && p.touched > CRUMBLE)
        cue(g, "crumble", p.x + p.w / 2, p.y);
      if (p.touched > (p.kind === "crumbly" ? CRUMBLE + REBAKE : 0.6)) p.touched = 0;
    }
  }
}

function moveEnemy(g: Game, e: Enemy, dt: number) {
  if (e.kind === "drone") {
    e.x += e.dir * e.speed * dt;
    if (e.x < e.home) e.dir = 1;
    if (e.x > e.home + e.range) e.dir = -1;
    return;
  }
  if (!e.awake) {
    if (e.x - g.x > WAKE) return;
    e.awake = true;
  }
  e.x += e.dir * e.speed * dt;
  if (e.kind === "saucer") {
    e.floor += (deckAt(g, e.x + e.w / 2).y - e.floor) * Math.min(1, dt * 3);
    e.y = e.floor - e.home + Math.sin(e.x / 62) * e.range;
  } else {
    const bottom = e.y + e.h;
    e.vy = Math.min(e.kind === "jam" ? 330 : 850, e.vy + (e.kind === "jam" ? 420 : GRAVITY) * dt);
    e.y += e.vy * dt;
    const under = g.platforms.find(
      (p) =>
        p.kind !== "jelly" &&
        isSolid(p) &&
        bottom <= p.y - Math.min(0, p.dy) + 0.5 &&
        e.y + e.h >= p.y &&
        e.x + e.w > p.x &&
        e.x < p.x + p.w,
    );
    if (under && e.kind === "jam") {
      e.alive = false;
      cue(g, "fizz", e.x + e.w / 2, under.y - 4);
    } else if (under) {
      e.y = under.y - e.h;
      // At the edge of a cake it leaps for the next one.
      e.vy = e.x < under.x + 4 ? -580 : 0;
    }
  }
  // It never turns back, so an enemy that is dodged stays dodged.
  if (e.x < g.x - 900 || e.y > deckAt(g, e.x).y + ABYSS) e.alive = false;
}

const DEFEATS: Record<EnemyKind, string> = {
  drone: "Drone dunk!",
  toast: "Toast crunch!",
  saucer: "Saucer smash!",
  jam: "Splat!",
};
function defeat(g: Game, e: Enemy) {
  e.alive = false;
  cue(g, "stomp", e.x + e.w / 2, e.y + e.h / 2);
  // Jam is endless, so it earns nothing.
  if (e.kind === "jam") return;
  g.combo++;
  const times = Math.min(COMBO_CAP, g.combo);
  g.score += 150 * times;
  announce(g, times > 1 ? `Combo x${times}! +${150 * times}` : `+150 · ${DEFEATS[e.kind]}`);
}

function loseHeart(g: Game, why: string) {
  g.lives--;
  g.power = 0;
  g.combo = 0;
  g.invincible = 2;
  cue(g, "hurt", g.x + PLAYER_W / 2, g.y + 20);
  if (g.lives <= 0) {
    g.status = "over";
    announce(g, "Out of hearts");
  } else announce(g, why);
}
/** A touch knocks the chef away. The Sugar Spark takes the blow when there is one. */
function touch(g: Game, fromX: number) {
  if (g.invincible > 0) return;
  g.vx = g.x + PLAYER_W / 2 < fromX ? -230 : 230;
  g.vy = -270;
  if (g.armed) {
    g.armed = false;
    g.invincible = 2;
    cue(g, "disarmed", g.x + PLAYER_W / 2, g.y + 20);
    announce(g, "Sugar Spark lost! It saved your heart");
  } else loseHeart(g, "Ouch! Keep going");
}
function fall(g: Game) {
  g.x = g.checkpoint.x;
  g.y = g.checkpoint.y - PLAYER_H;
  g.vx = 0;
  g.vy = 0;
  g.sprung = false;
  loseHeart(g, "Back on deck. Keep going!");
}

function hitBoss(g: Game, b: Boss, damage: number) {
  b.hp = Math.max(0, b.hp - damage);
  const x = b.x + b.w / 2;
  const y = b.y + b.h / 2;
  if (b.hp > 0) {
    cue(g, "bossHit", x, y);
    return;
  }
  b.alive = false;
  for (const e of g.enemies) if (e.kind === "jam") e.alive = false;
  g.score += 3000;
  cue(g, "bossDown", x, y);
  announce(g, "+3000 · Toastmaster toasted! Board the rocket");
}
/** Hovers after the chef dropping jam, stops for a moment as a warning, then swoops low. */
export const BOSS_ROUND = { hover: 3.8, warn: 0.7, low: 2.3 };
function moveBoss(g: Game, b: Boss, dt: number) {
  if (!b.awake) {
    if (g.x < b.left + 40) return;
    b.awake = true;
    announce(g, "The Toastmaster! Hit it when it swoops low");
  }
  b.clock += dt;
  b.stun = Math.max(0, b.stun - dt);
  b.guard = Math.max(0, b.guard - dt);
  const { hover, warn, low } = BOSS_ROUND;
  const moment = b.clock % (hover + warn + low);
  const angry = b.hp <= b.maxHp / 2;
  const swoop = moment > hover + warn && b.stun === 0;
  if (moment < hover) {
    const aim = g.x + PLAYER_W / 2 - b.w / 2 + Math.sin(b.clock * 1.3) * 130;
    const target = Math.max(b.left, Math.min(b.right, aim));
    const pace = (angry ? 230 : 175) * dt;
    b.x += Math.max(-pace, Math.min(pace, target - b.x));
    b.reload -= dt;
    if (b.reload <= 0) {
      b.reload = angry ? 0.8 : 1.15;
      g.enemies.push({
        kind: "jam",
        x: b.x + b.w / 2 - 12,
        y: b.y + b.h - 6,
        w: 24,
        h: 24,
        home: 0,
        range: 0,
        floor: b.floor,
        dir: g.x < b.x + b.w / 2 ? -1 : 1,
        speed: 50,
        vy: 0,
        awake: true,
        alive: true,
      });
    }
  }
  const height = swoop ? b.h + 2 : 240;
  b.y += (b.floor - height - b.y) * Math.min(1, dt * (swoop ? 5 : 3));

  for (const s of g.embers) {
    if (s.life <= 0 || s.x < b.x || s.x > b.x + b.w || s.y < b.y || s.y > b.y + b.h) continue;
    s.life = 0;
    if (b.guard > 0) continue;
    b.guard = 0.25;
    hitBoss(g, b, 1);
    if (!b.alive) return;
  }
}
function meetBoss(g: Game, b: Boss, prevBottom: number) {
  if (
    b.stun > 0 ||
    g.x + PLAYER_W <= b.x + 6 ||
    g.x >= b.x + b.w - 6 ||
    g.y + PLAYER_H <= b.y ||
    g.y >= b.y + b.h
  )
    return;
  if (g.power > 0 || (g.vy > 0 && prevBottom <= b.y + 18)) {
    b.stun = 1.3;
    g.vy = -540;
    g.sprung = true;
    hitBoss(g, b, 3);
  } else touch(g, b.x + b.w / 2);
}

function throwSpark(g: Game) {
  g.reload = 0.3;
  const x = g.x + PLAYER_W / 2 + g.facing * 18;
  g.embers.push({ x, y: g.y + 20, vx: g.facing * 400 + g.vx * 0.4, vy: 40, life: 1.5 });
  cue(g, "shoot", x, g.y + 20);
}
function moveSparks(g: Game, dt: number) {
  for (const s of g.embers) {
    const before = s.y;
    s.life -= dt;
    s.vy = Math.min(700, s.vy + 1300 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    for (const p of g.platforms) {
      if (s.x < p.x || s.x > p.x + p.w || !isSolid(p)) continue;
      if (s.vy > 0 && before <= p.y + 0.5 && s.y >= p.y) {
        s.y = p.y;
        s.vy = -310;
      } else if (isDeck(p) && s.y > p.y + 8 && s.y < p.y + p.h) s.life = 0;
    }
    for (const e of g.enemies) {
      if (!e.alive || s.life <= 0) continue;
      if (s.x > e.x - 7 && s.x < e.x + e.w + 7 && s.y > e.y - 7 && s.y < e.y + e.h + 7) {
        s.life = 0;
        defeat(g, e);
      }
    }
  }
}

function takeTreats(g: Game) {
  for (const t of g.treats) {
    if (
      t.taken ||
      Math.abs(g.x + PLAYER_W / 2 - t.x) >= 28 ||
      Math.abs(g.y + PLAYER_H / 2 - t.y) >= 40
    )
      continue;
    t.taken = true;
    switch (t.kind) {
      case "espresso":
        g.power = 8;
        g.score += 200;
        cue(g, "espresso", t.x, t.y);
        announce(g, "Espresso boost! 8 seconds of invincibility");
        break;
      case "blossom":
        g.armed = true;
        g.score += 200;
        cue(g, "blossom", t.x, t.y);
        announce(g, "Sugar Spark! Tap the flower or press F");
        break;
      case "card": {
        g.stageCards++;
        g.cards++;
        const full = g.stageCards === CARDS_PER_STAGE;
        g.score += full ? 1500 : 500;
        cue(g, "card", t.x, t.y);
        announce(
          g,
          full
            ? "+1500 · Full recipe!"
            : `+500 · Recipe card ${g.stageCards} of ${CARDS_PER_STAGE}`,
        );
        break;
      }
      case "star": {
        const points = g.twist === "pastries" ? 200 : 100;
        g.collected++;
        g.score += points;
        cue(g, "pastry", t.x, t.y);
        announce(g, `+${points} · Sweet catch!`);
      }
    }
  }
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
  g.reload = Math.max(0, g.reload - dt);

  movePlatforms(g, dt);
  if (g.on) {
    g.x += g.on.dx;
    g.y += g.on.dy;
  }

  if (input.jump && !g.jumpHeld) g.buffer = 0.14;
  else g.buffer = Math.max(0, g.buffer - dt);
  g.jumpHeld = input.jump;
  g.coyote = g.grounded ? 0.1 : Math.max(0, g.coyote - dt);
  if (g.buffer > 0 && g.coyote > 0) {
    g.vy = JUMP;
    cue(g, "jump", g.x + PLAYER_W / 2, g.y + PLAYER_H);
    g.grounded = false;
    g.on = null;
    g.coyote = 0;
    g.buffer = 0;
  }
  if (g.vy >= 0) g.sprung = false;
  if (!input.jump && !g.sprung && g.vy < -250) g.vy = -250;

  const way = Number(input.right) - Number(input.left);
  if (way !== 0) g.facing = way > 0 ? 1 : -1;
  if (input.shoot && g.armed && g.reload === 0 && g.embers.length < MAX_SPARKS) throwSpark(g);
  const target = way * (g.power > 0 ? 280 : 245);
  const grip = (g.on?.kind === "icing" ? 430 : 1400) * dt;
  g.vx += Math.max(-grip, Math.min(grip, target - g.vx));
  g.x = Math.max(0, Math.min(g.end + 40, g.x + g.vx * dt));

  const prevBottom = g.y + PLAYER_H;
  const rode = g.on;
  g.vy = Math.min(850, g.vy + GRAVITY * (g.twist === "floaty" ? 0.72 : 1) * dt);
  g.y += g.vy * dt;
  g.grounded = false;
  g.on = null;
  for (const p of g.platforms) {
    if (
      g.vy < 0 ||
      !isSolid(p) ||
      prevBottom > p.y - (p === rode ? 0 : Math.max(0, p.dy)) + 0.5 ||
      g.y + PLAYER_H < p.y ||
      g.x + PLAYER_W <= p.x ||
      g.x >= p.x + p.w
    )
      continue;
    g.y = p.y - PLAYER_H;
    if (p.kind === "jelly") {
      g.vy = SPRING * (g.twist === "bouncy" ? 1.25 : 1);
      g.sprung = true;
      p.touched = 0.001;
      cue(g, "spring", p.x + p.w / 2, p.y);
      break;
    }
    g.vy = 0;
    g.grounded = true;
    g.on = p;
    g.combo = 0;
    if (p.kind === "crumbly" && p.touched === 0) p.touched = 0.001;
    // Far enough from the edge that a held button doesn't cost the next heart as well.
    if (isDeck(p) && g.x >= p.x + 25) g.checkpoint = { x: Math.min(g.x, p.x + p.w - 150), y: p.y };
  }

  takeTreats(g);
  moveSparks(g, dt);
  for (const e of g.enemies) {
    if (!e.alive) continue;
    moveEnemy(g, e, dt);
    if (
      e.alive &&
      g.x + PLAYER_W > e.x &&
      g.x < e.x + e.w &&
      g.y + PLAYER_H > e.y &&
      g.y < e.y + e.h
    ) {
      if (g.power > 0 || (g.vy > 0 && prevBottom <= e.y + 14)) {
        defeat(g, e);
        g.vy = -360;
      } else touch(g, e.x + e.w / 2);
    }
  }
  if (g.boss?.alive) {
    moveBoss(g, g.boss, dt);
    if (g.boss.alive && g.boss.awake) meetBoss(g, g.boss, prevBottom);
  }
  g.embers = g.embers.filter((s) => {
    if (s.life > 0) return true;
    cue(g, "fizz", s.x, s.y);
    return false;
  });

  if (g.status === "play" && g.y + PLAYER_H > deckAt(g, g.x).y + ABYSS + PLAYER_H) fall(g);
  g.distance = Math.max(g.distance, g.x);
  if (g.status === "play" && g.x >= g.end - 45 && g.grounded) {
    if (g.boss?.alive) {
      if (g.eventTime === 0) announce(g, "Beat the Toastmaster first!");
      return;
    }
    g.status = g.stage < STAGES.length ? "cleared" : "won";
    g.score += 1000 + Math.floor(g.time) * 10;
    announce(g, g.status === "won" ? "Delivery complete!" : `Stage ${g.stage} delivered!`);
  }
}
