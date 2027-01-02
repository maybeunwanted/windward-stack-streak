import {
  CARDS_PER_STAGE,
  createCourse,
  FLOATY,
  GROUND,
  isDeck,
  LEVELS,
  STAGES,
  twistFor,
  type Boss,
  type Course,
  type Enemy,
  type EnemyKind,
  type Level,
  type Platform,
  make,
  type PantryDoor,
  type TwistId,
} from "./orbit-course";

/** The height of play that fits a screen when the chef stands on the first cake. */
export const WORLD_H = 540;
/** How long a Swirl Lollipop lasts, and how much of that one hit costs. */
export const LOLLIPOP_SECONDS = 12;
export const LOLLIPOP_HIT = 4;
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
/** The second jump, in mid-air. */
const AIR_JUMP = -540;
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
  /** Goes through a pantry door. */
  interact?: boolean;
}
/** A spark in flight. */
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
  | "flip"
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
  | "bossDown"
  | "checkpoint"
  | "secret"
  | "hint"
  | "warning"
  | "expired";
export interface Cue {
  kind: CueKind;
  x: number;
  y: number;
  /** Who was defeated. */
  who?: EnemyKind;
}
export interface Game extends Course {
  /** Empty in a world made in the stage builder, which has no twist either. */
  day: string;
  twist: TwistId | null;
  level: Level;
  /** 1 for the first stage. */
  stage: number;
  /** How many stages the mission has. */
  stages: number;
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
  /** The second jump is still there to use. */
  airJump: boolean;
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
  maxLives: number;
  time: number;
  power: number;
  /** Carrying the Swirl Lollipop, and the seconds until it melts. */
  armed: boolean;
  weaponTime: number;
  /** Seconds between nearby pantry chimes. */
  hintTime: number;
  interactHeld: boolean;
  /** Main course retained while the chef is in a bonus pantry. */
  room: {
    main: Course;
    checkpoint: Game["checkpoint"];
    distance: number;
    x: number;
    y: number;
    door: PantryDoor;
  } | null;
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

type Mission = Pick<Game, "day" | "twist" | "level" | "stage" | "stages">;
/** Starts a stage on any course: the day's own, or one from the stage builder. */
export function playCourse(course: Course, mission: Mission): Game {
  const lives = LEVELS[mission.level].hearts;
  return {
    ...mission,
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
    airJump: true,
    coyote: 0.1,
    buffer: 0,
    jumpHeld: false,
    score: 0,
    collected: 0,
    pastries: course.treats.filter((t) => t.kind === "star").length,
    stageCards: 0,
    cards: 0,
    combo: 0,
    lives,
    maxLives: lives,
    time: STAGE_SECONDS,
    power: 0,
    armed: mission.twist === "sparks",
    weaponTime: mission.twist === "sparks" ? LOLLIPOP_SECONDS : 0,
    hintTime: 0,
    interactHeld: false,
    room: null,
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
export function newGame(
  day: string,
  stage = 1,
  twist: TwistId = twistFor(day).id,
  level: Level = "medium",
): Game {
  const course = createCourse(day, stage, twist, level);
  return playCourse(course, { day, twist, level, stage, stages: STAGES.length });
}
/**
 * Starts the next stage with the points so far and one heart back, up to the level's full set.
 * A world from the stage builder passes its next course; otherwise the day decides.
 */
export function nextStage(g: Game, built?: { course: Course; name: string }): Game {
  const stage = g.stage + 1;
  const next = built
    ? playCourse(built.course, {
        day: g.day,
        twist: g.twist,
        level: g.level,
        stage,
        stages: g.stages,
      })
    : newGame(g.day, stage, g.twist ?? undefined, g.level);
  next.score = g.score;
  next.collected = g.collected;
  next.cards = g.cards;
  next.pastries += g.pastries;
  next.lives = Math.min(next.maxLives, g.lives + 1);
  if (g.armed) {
    next.armed = true;
    next.weaponTime = Math.max(next.weaponTime, g.weaponTime);
  }
  next.event = built?.name ?? STAGES[g.stage]?.name ?? "";
  return next;
}
function announce(g: Game, text: string) {
  g.event = text;
  g.eventTime = 1.8;
}
/** Adds points at the level's rate, and says how many. */
function award(g: Game, points: number) {
  const earned = Math.round(points * LEVELS[g.level].points);
  g.score += earned;
  return earned;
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
  g.cues.push({ kind: "stomp", x: e.x + e.w / 2, y: e.y + e.h / 2, who: e.kind });
  // Jam is endless, so it earns nothing.
  if (e.kind === "jam") return;
  g.combo++;
  const times = Math.min(COMBO_CAP, g.combo);
  const earned = award(g, 150 * times);
  announce(g, times > 1 ? `Combo x${times}! +${earned}` : `+${earned} · ${DEFEATS[e.kind]}`);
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
/** A touch knocks the chef away. A lollipop takes the blow when there is one, and melts sooner. */
function touch(g: Game, fromX: number) {
  if (g.invincible > 0) return;
  g.vx = g.x + PLAYER_W / 2 < fromX ? -230 : 230;
  g.vy = -270;
  if (g.armed) {
    g.weaponTime = Math.max(0, g.weaponTime - LOLLIPOP_HIT);
    g.armed = g.weaponTime > 0;
    g.invincible = 2;
    cue(g, "disarmed", g.x + PLAYER_W / 2, g.y + 20);
    announce(
      g,
      g.armed
        ? `The lollipop took the hit! -${LOLLIPOP_HIT} seconds`
        : "Lollipop melted! It saved your heart",
    );
  } else loseHeart(g, "Ouch! Keep going");
}
function fall(g: Game) {
  g.x = g.checkpoint.x;
  g.y = g.checkpoint.y - PLAYER_H;
  g.vx = 0;
  g.vy = 0;
  g.sprung = false;
  g.airJump = true;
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
  const earned = award(g, 3000);
  cue(g, "bossDown", x, y);
  announce(g, `+${earned} · Toastmaster toasted! Board the rocket`);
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
    const pace = (angry ? 230 : 175) * LEVELS[g.level].speed * dt;
    b.x += Math.max(-pace, Math.min(pace, target - b.x));
    b.reload -= dt;
    if (b.reload <= 0) {
      b.reload = (angry ? 0.8 : 1.15) / LEVELS[g.level].speed;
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
    g.airJump = true;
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
        award(g, 200);
        cue(g, "espresso", t.x, t.y);
        announce(g, "Espresso boost! 8 seconds of invincibility");
        break;
      case "blossom":
        g.armed = true;
        g.weaponTime = LOLLIPOP_SECONDS;
        award(g, 200);
        cue(g, "blossom", t.x, t.y);
        announce(g, "Swirl Lollipop! 12 seconds · tap Shoot or press F");
        break;
      case "card": {
        g.stageCards++;
        g.cards++;
        const full = g.stageCards === CARDS_PER_STAGE;
        const earned = award(g, full ? 1500 : 500);
        cue(g, "card", t.x, t.y);
        announce(
          g,
          full
            ? `+${earned} · Full recipe!`
            : `+${earned} · Recipe card ${g.stageCards} of ${CARDS_PER_STAGE}`,
        );
        break;
      }
      case "star": {
        const points = award(g, g.twist === "pastries" ? 200 : 100);
        g.collected++;
        cue(g, "pastry", t.x, t.y);
        announce(g, `+${points} · Sweet catch!`);
      }
    }
  }
}

/** The way in or out of a pantry that the chef stands next to. */
export function doorNear(g: Game): "in" | "out" | null {
  if (g.room) return g.x >= 720 ? "out" : null;
  return pantryNear(g) ? "in" : null;
}
const pantryNear = (g: Game) =>
  g.pantries?.find(
    (p) =>
      !p.visited &&
      g.grounded &&
      Math.abs(g.x + PLAYER_W / 2 - p.x) < 55 &&
      Math.abs(g.y + PLAYER_H - p.y) < 12,
  );
/** Each pantry opens once, so its sweets can't be gathered twice. */
function goThroughDoor(g: Game): boolean {
  if (g.room) {
    if (doorNear(g) !== "out") return false;
    const r = g.room;
    Object.assign(g, r.main);
    g.decks = g.platforms.filter(isDeck);
    g.checkpoint = r.checkpoint;
    g.distance = r.distance;
    g.x = r.x;
    g.y = r.y;
    g.vx = g.vy = 0;
    g.on = null;
    g.grounded = false;
    g.room = null;
    g.embers = [];
    g.airJump = true;
    announce(g, "Back to the mission. Sweet detour!");
    return true;
  }
  const door = pantryNear(g);
  if (!door) return false;
  door.found = door.visited = true;
  const main: Course = {
    platforms: g.platforms,
    treats: g.treats,
    enemies: g.enemies,
    boss: g.boss,
    signs: g.signs,
    end: g.end,
    checkpoints: g.checkpoints ?? [],
    pantries: g.pantries ?? [],
  };
  g.room = { main, checkpoint: g.checkpoint, distance: g.distance, x: g.x, y: g.y, door };
  g.platforms = [
    make("cake", 0, GROUND, 880),
    make("wafer", 260, GROUND - 90, 180),
    make("wafer", 520, GROUND - 160, 160),
  ];
  g.decks = g.platforms.filter(isDeck);
  g.treats = Array.from({ length: 8 }, (_, i) => ({
    kind: "star" as const,
    x: 170 + i * 65,
    y: GROUND - 38,
    taken: false,
  }));
  g.pastries += g.treats.length;
  g.treats.push({ kind: "blossom", x: 610, y: GROUND - 198, taken: false });
  g.enemies = [];
  g.boss = null;
  g.signs = [];
  g.checkpoints = [];
  g.pantries = [];
  g.end = 815;
  g.x = 60;
  g.y = GROUND - PLAYER_H;
  g.vx = g.vy = 0;
  g.on = null;
  g.grounded = true;
  g.airJump = true;
  g.embers = [];
  g.checkpoint = { x: 60, y: GROUND };
  cue(g, "secret", door.x, door.y - 30);
  announce(g, "Secret pantry! The way out is on the right");
  return true;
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

  const beforeWeapon = g.weaponTime;
  g.weaponTime = Math.max(0, g.weaponTime - dt);
  if (beforeWeapon > 3 && g.weaponTime <= 3) cue(g, "warning", g.x, g.y);
  if (beforeWeapon > 0 && g.weaponTime === 0) {
    g.armed = false;
    cue(g, "expired", g.x, g.y);
    announce(g, "Lollipop melted! Find another swirl");
  }
  g.hintTime = Math.max(0, g.hintTime - dt);
  const interact = Boolean(input.interact) && !g.interactHeld;
  g.interactHeld = Boolean(input.interact);
  if (interact && goThroughDoor(g)) return;

  movePlatforms(g, dt);
  if (g.on) {
    g.x += g.on.dx;
    g.y += g.on.dy;
  }

  const pressed = input.jump && !g.jumpHeld;
  if (pressed) g.buffer = 0.14;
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
  } else if (pressed && g.airJump && g.vy > AIR_JUMP) {
    // One more push off thin air, until the chef lands or bounces off something.
    g.vy = AIR_JUMP;
    g.airJump = false;
    g.sprung = false;
    g.buffer = 0;
    cue(g, "flip", g.x + PLAYER_W / 2, g.y + PLAYER_H);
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
  g.vy = Math.min(850, g.vy + GRAVITY * (g.twist === "floaty" ? FLOATY : 1) * dt);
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
    g.airJump = true;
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
  }

  if (!g.room) {
    for (const p of g.checkpoints ?? []) {
      if (
        p.lit ||
        !g.grounded ||
        Math.abs(g.x + PLAYER_W / 2 - p.x) > 36 ||
        Math.abs(g.y + PLAYER_H - p.y) > 8
      )
        continue;
      p.lit = true;
      if (p.x >= g.checkpoint.x) g.checkpoint = { x: p.x, y: p.y };
      cue(g, "checkpoint", p.x, p.y - 40);
      announce(g, "Checkpoint lit! Your batch is safe here");
    }
    for (const p of g.pantries ?? []) {
      if (p.visited || Math.hypot(g.x + PLAYER_W / 2 - p.x, g.y + PLAYER_H - p.y) > 150) continue;
      p.found = true;
      if (g.hintTime === 0) {
        cue(g, "hint", p.x, p.y - 20);
        g.hintTime = 5;
      }
    }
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
        g.airJump = true;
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
  if (g.room) return;
  g.distance = Math.max(g.distance, g.x);
  if (g.status === "play" && g.x >= g.end - 45 && g.grounded) {
    if (g.boss?.alive) {
      if (g.eventTime === 0) announce(g, "Beat the Toastmaster first!");
      return;
    }
    g.status = g.stage < g.stages ? "cleared" : "won";
    award(g, 1000 + Math.floor(g.time) * 10);
    announce(g, g.status === "won" ? "Delivery complete!" : `Stage ${g.stage} delivered!`);
  }
}

/**
 * Whether the chef can get from one platform to another with one jump or two, leaving a little
 * to spare. Moving cakes count at their nearest.
 */
export function canReach(from: Platform, to: Platform, jumps: 1 | 2): boolean {
  const gap =
    Math.max(to.homeX - from.homeX - from.w, from.homeX - to.homeX - to.w, 0) -
    from.driftX -
    to.driftX;
  const rise = from.homeY - from.driftY - to.homeY - to.driftY;
  const push = from.kind === "jelly" ? SPRING : JUMP;
  const lift = (speed: number) => (speed * speed) / (2 * GRAVITY);
  /** Seconds from the top of a jump down to the target, or null when the top is too low. */
  const drop = (top: number) => (top < rise + 6 ? null : Math.sqrt((2 * (top - rise)) / GRAVITY));
  let air = 0;
  const first = drop(lift(push));
  if (first !== null) air = -push / GRAVITY + first;
  if (jumps === 2)
    for (let t = 0.1; t < 1.4; t += 0.05) {
      const height = -push * t - (GRAVITY * t * t) / 2;
      if (height < -90) break;
      const second = drop(height + lift(AIR_JUMP));
      if (second !== null) air = Math.max(air, t - AIR_JUMP / GRAVITY + second);
    }
  // The chef can stand with one foot over each edge, and takes a moment to pick up speed.
  return air > 0 && gap <= air * 245 * 0.95 + PLAYER_W * 0.6;
}
