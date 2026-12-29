/** Canvas drawing for the game and the share card. Reads game state, never changes it. */
import {
  RULES,
  dailyRandom,
  heightOf,
  moverPosition,
  type Block,
  type DropResult,
  type GameState,
} from "./rules";

const SLAB_HEIGHT = 34;
/** The play field is as wide as the phone, and no wider than this on bigger screens. */
const FIELD_MAX = 480;
/** Share of the screen height where the plinth's top starts. */
const PLINTH_AT = 0.74;
/** Once the tower reaches this share of the screen height, the camera follows it. */
const HORIZON = 0.5;
const POPUP_LIFE = 1.1;

export interface Palette {
  wall: string;
  wallDeep: string;
  bone: string;
  clay: string;
  clayDeep: string;
  gold: string;
  goldLight: string;
  glazes: readonly string[];
  font: string;
}

/** Colours and the typeface come from src/styles.css, so the canvas and the page match. */
export function readPalette(element: Element): Palette {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    wall: read("--background"),
    wallDeep: read("--wall-deep"),
    bone: read("--foreground"),
    clay: read("--clay"),
    clayDeep: read("--clay-deep"),
    gold: read("--gold"),
    goldLight: read("--gold-light"),
    glazes: [1, 2, 3, 4].map((n) => read(`--glaze-${n}`)),
    font: read("--font-family"),
  };
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SlabLook {
  index: number;
  gold: boolean;
  perfect: boolean;
  cut: -1 | 0 | 1;
}

/** One dipped slab: bare clay, glaze with a dripping edge, iron speckle. */
function drawSlab(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  dateKey: string,
  { x, y, width, height }: Box,
  look: SlabLook,
) {
  const unit = height / 9;
  const round = Math.min(1.7 * unit, width / 2);
  const sharp = Math.min(0.3 * unit, width / 2);
  const left = look.cut === -1 ? sharp : round;
  const right = look.cut === 1 ? sharp : round;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, [left, right, right, left]);
  ctx.clip();
  ctx.fillStyle = look.gold ? palette.gold : palette.clay;
  ctx.fillRect(x, y, width, height);

  const first = Math.floor(dailyRandom(dateKey, "glaze", 0) * palette.glazes.length);
  const glaze = palette.glazes[(first + look.index) % palette.glazes.length] ?? palette.bone;
  const phase = dailyRandom(dateKey, "drip", look.index) * 6.28;
  const drip = (px: number) => {
    const at = (px - x) / unit;
    const wave = Math.sin(at * 0.42 + phase) + 0.6 * Math.sin(at * 0.97 + phase * 2.3);
    return y + height * (0.66 + wave * 0.085);
  };
  ctx.fillStyle = look.gold ? palette.goldLight : glaze;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width, y);
  const step = Math.max(1, unit * 0.8);
  for (let px = x + width; px > x; px -= step) ctx.lineTo(px, drip(px));
  ctx.lineTo(x, drip(x));
  ctx.closePath();
  ctx.fill();

  if (!look.gold) {
    ctx.fillStyle = palette.clayDeep;
    ctx.globalAlpha = 0.45;
    const count = Math.round(width / unit / 5);
    for (let i = 0; i < count; i += 1) {
      const at = look.index * 40 + i;
      const px = x + dailyRandom(dateKey, "speck-x", at) * width;
      const py = y + (0.12 + dailyRandom(dateKey, "speck-y", at) * 0.4) * height;
      ctx.beginPath();
      ctx.arc(px, py, unit * (0.14 + dailyRandom(dateKey, "speck-r", at) * 0.2), 0, 7);
      ctx.fill();
    }
  }

  // Light on the rim, shade at the foot.
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = palette.bone;
  ctx.fillRect(x + round, y + unit * 0.7, Math.max(0, width - round * 2), unit * 0.55);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = palette.clayDeep;
  ctx.fillRect(x, y + height - unit * 1.1, width, unit * 1.1);
  ctx.restore();

  // A perfect joint is mended with gold.
  if (look.perfect && width > unit * 2) {
    ctx.fillStyle = palette.goldLight;
    ctx.beginPath();
    ctx.roundRect(x + unit, y + height - unit * 0.45, width - unit * 2, unit * 0.9, unit / 2);
    ctx.fill();
  }
}

/** The tower's base, with rings like the outside of a turned pot. */
function drawPlinth(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  { x, y, width, height }: Box,
  unit: number,
) {
  if (height <= 0) return;
  ctx.fillStyle = palette.clayDeep;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, [unit * 1.2, unit * 1.2, 0, 0]);
  ctx.fill();
  ctx.fillStyle = palette.clay;
  ctx.fillRect(x + unit * 1.2, y, width - unit * 2.4, unit * 0.7);
  ctx.globalAlpha = 0.35;
  for (let ring = y + unit * 6; ring < y + height; ring += unit * 6) {
    ctx.fillRect(x + unit * 2, ring, width - unit * 4, unit * 0.5);
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------- Game scene ------------------------------- */

interface Particle extends Box {
  vx: number;
  vy: number;
  gravity: number;
  spin: number;
  angle: number;
  life: number;
  span: number;
  /** A broken-off slab, or a plain chip in one colour. */
  look: SlabLook | string;
}

interface Popup {
  text: string;
  x: number;
  y: number;
  color: string;
  size: number;
  life: number;
}

interface Dust {
  x: number;
  y: number;
  size: number;
  speed: number;
}

/** Things that are only seen: camera, chips, offcuts, labels, dust, shake and flash. */
export interface Scene {
  camera: number;
  shake: number;
  flash: number;
  /** Gold ring around a perfect slab, 1 when it starts. */
  ring: number;
  breeze: number;
  particles: Particle[];
  popups: Popup[];
  dust: Dust[];
}

export function createScene(): Scene {
  return {
    camera: 0,
    shake: 0,
    flash: 0,
    ring: 0,
    breeze: 0,
    particles: [],
    popups: [],
    dust: Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: 1 + Math.random() * 2,
      speed: 0.6 + Math.random() * 0.8,
    })),
  };
}

export interface Frame {
  width: number;
  height: number;
  palette: Palette;
  /** The player asked their device for less motion. */
  calm: boolean;
}

function fieldOf(frame: Frame) {
  const width = Math.min(frame.width, FIELD_MAX);
  return { left: (frame.width - width) / 2, width };
}

/** Screen position of the top edge of tower block `index`; 0 is the plinth. */
const topOf = (scene: Scene, frame: Frame, index: number) =>
  frame.height * PLINTH_AT - index * SLAB_HEIGHT + scene.camera;

function chips(
  scene: Scene,
  frame: Frame,
  at: { x: number; y: number },
  look: { count: number; color: string; power: number },
) {
  const count = frame.calm ? Math.ceil(look.count / 3) : look.count;
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const speed = look.power * (0.35 + Math.random() * 0.65);
    const life = 0.5 + Math.random() * 0.45;
    scene.particles.push({
      ...at,
      width: 4,
      height: 4,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 700,
      spin: 0,
      angle: 0,
      life,
      span: life,
      look: look.color,
    });
  }
}

function popupText(state: GameState, result: DropResult): string {
  if (result.kind === "near") return "So close";
  if (result.kind !== "perfect") return `+${result.points}`;
  if (result.gold) return `Gold ×${RULES.goldMultiplier}`;
  return state.streak > 1 ? `Perfect ×${state.streak}` : "Perfect";
}

/** Starts the effects for a slab that has just landed or missed. */
export function sceneLanded(scene: Scene, frame: Frame, state: GameState, result: DropResult) {
  const { palette, calm } = frame;
  const field = fieldOf(frame);
  const { index, kind, offcut, gold } = result;
  const top = topOf(scene, frame, index);

  if (offcut) {
    const missed = kind === "miss";
    const below = state.blocks[index - 1];
    const side = below && offcut.x < below.x ? -1 : 1;
    scene.particles.push({
      x: field.left + offcut.x * field.width,
      y: top,
      width: offcut.width * field.width,
      height: SLAB_HEIGHT,
      vx: missed ? 0 : side * (20 + Math.random() * 30),
      vy: missed ? 430 : -30,
      gravity: missed ? RULES.gravity : 1500,
      spin: calm || missed ? 0 : side * (1 + Math.random()),
      angle: 0,
      life: 1.2,
      span: 1.2,
      look: { index, gold, perfect: false, cut: missed ? 0 : side === 1 ? -1 : 1 },
    });
  }
  if (kind === "miss") {
    scene.shake = calm ? 0 : 9;
    return;
  }

  const block = state.blocks[index];
  if (!block) return;
  const x = field.left + (block.x + block.width / 2) * field.width;
  const middle = { x, y: top + SLAB_HEIGHT / 2 };
  const perfect = kind === "perfect";
  if (perfect) {
    scene.ring = 1;
    scene.flash = calm ? 0 : 1;
    chips(scene, frame, middle, { count: 16, color: palette.bone, power: 260 });
    if (gold) chips(scene, frame, middle, { count: 26, color: palette.goldLight, power: 320 });
  } else if (!calm) {
    chips(scene, frame, { x, y: top + SLAB_HEIGHT }, { count: 5, color: palette.clay, power: 120 });
  }
  // One label at a time, so quick drops stay readable.
  scene.popups = [
    {
      text: popupText(state, result),
      x,
      y: top - 14,
      color: perfect ? palette.goldLight : palette.bone,
      size: perfect ? 24 : 19,
      life: POPUP_LIFE,
    },
  ];
}

export function advanceScene(scene: Scene, frame: Frame, state: GameState, seconds: number) {
  scene.shake *= 0.001 ** seconds;
  scene.flash = Math.max(0, scene.flash - seconds * 4);
  scene.ring = Math.max(0, scene.ring - seconds * 2);

  const lift = (HORIZON - PLINTH_AT) * frame.height + heightOf(state) * SLAB_HEIGHT;
  scene.camera += (Math.max(0, lift) - scene.camera) * Math.min(1, seconds * 4);

  for (const particle of scene.particles) {
    particle.vy += particle.gravity * seconds;
    particle.x += particle.vx * seconds;
    particle.y += particle.vy * seconds;
    particle.angle += particle.spin * seconds;
    particle.life -= seconds;
  }
  scene.particles = scene.particles.filter((particle) => particle.life > 0);
  for (const popup of scene.popups) {
    popup.life -= seconds;
    popup.y -= 36 * seconds;
  }
  scene.popups = scene.popups.filter((popup) => popup.life > 0);

  // Dust hangs in the kiln air and streaks along while a gust blows.
  const breeze = Math.sign(state.wind);
  scene.breeze += (breeze - scene.breeze) * Math.min(1, seconds * 5);
  if (!frame.calm) {
    for (const mote of scene.dust) {
      mote.x = (mote.x + scene.breeze * mote.speed * seconds * 0.75 + 1) % 1;
      mote.y = (mote.y + mote.speed * seconds * 0.014) % 1;
    }
  }
}

export function drawGame(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  frame: Frame,
  state: GameState,
) {
  const { width, height, palette, calm } = frame;
  const field = fieldOf(frame);
  const newest = heightOf(state);
  const boxOf = (block: Pick<Block, "x" | "width">, y: number): Box => ({
    x: field.left + block.x * field.width,
    y,
    width: block.width * field.width,
    height: SLAB_HEIGHT,
  });

  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  if (scene.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * scene.shake, (Math.random() - 0.5) * scene.shake);
  }

  // Kiln arch behind the tower. It lights up for a moment on a perfect drop.
  const arch = field.width * 0.43;
  ctx.beginPath();
  ctx.roundRect(width / 2 - arch, height * 0.27, arch * 2, height, [arch, arch, 0, 0]);
  ctx.fillStyle = palette.wallDeep;
  ctx.fill();
  if (scene.flash > 0) {
    ctx.globalAlpha = scene.flash * 0.16;
    ctx.fillStyle = palette.goldLight;
    ctx.fill();
  }

  ctx.fillStyle = palette.bone;
  for (const mote of scene.dust) {
    ctx.globalAlpha = 0.1 + mote.size * 0.09;
    const length = mote.size * (1 + Math.abs(scene.breeze) * 9);
    ctx.beginPath();
    ctx.roundRect(mote.x * width, mote.y * height, length, mote.size, mote.size / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  state.blocks.forEach((block, index) => {
    const y = topOf(scene, frame, index);
    if (y > height || (index > 0 && y < -SLAB_HEIGHT)) return;
    const box = boxOf(block, y);
    if (index === 0) {
      drawPlinth(ctx, palette, { ...box, height: height - y + 20 }, SLAB_HEIGHT / 9);
    } else {
      drawSlab(ctx, palette, state.dateKey, box, { index, ...block });
    }
  });

  const top = state.blocks[newest];
  if (scene.ring > 0 && top && !calm) {
    const grow = (1 - scene.ring) * 26;
    const box = boxOf(top, topOf(scene, frame, newest));
    ctx.strokeStyle = palette.goldLight;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = scene.ring;
    ctx.beginPath();
    ctx.roundRect(
      box.x - grow,
      box.y - grow,
      box.width + grow * 2,
      box.height + grow * 2,
      6 + grow,
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (state.phase !== "over") {
    const { x, fallen } = moverPosition(state);
    const { mover } = state;
    const y = topOf(scene, frame, newest + 1) - RULES.gap + fallen;
    drawSlab(ctx, palette, state.dateKey, boxOf({ x, width: mover.width }, y), {
      index: newest + 1,
      gold: mover.gold,
      perfect: false,
      cut: 0,
    });
  }

  for (const particle of scene.particles) {
    const { look } = particle;
    ctx.save();
    ctx.translate(particle.x + particle.width / 2, particle.y + particle.height / 2);
    ctx.rotate(particle.angle);
    const box = { ...particle, x: -particle.width / 2, y: -particle.height / 2 };
    if (typeof look === "string") {
      ctx.globalAlpha = Math.max(0, particle.life / particle.span);
      ctx.fillStyle = look;
      ctx.fillRect(box.x, box.y, box.width, box.height);
    } else {
      drawSlab(ctx, palette, state.dateKey, box, look);
    }
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (const popup of scene.popups) {
    ctx.globalAlpha = Math.min(1, popup.life * 2);
    ctx.fillStyle = popup.color;
    ctx.font = `800 ${popup.size}px ${palette.font}`;
    // Keep the label on screen when the tower stands near an edge.
    const half = ctx.measureText(popup.text).width / 2 + 10;
    ctx.fillText(popup.text, Math.min(Math.max(popup.x, half), width - half), popup.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ------------------------------- Share card ------------------------------- */

export const CARD = { width: 1080, height: 1350 } as const;

export interface CardText {
  score: string;
  detail: string;
  date: string;
  link: string;
}

export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  state: GameState,
  text: CardText,
) {
  const { width, height } = CARD;
  const margin = 72;
  const floor = height - 150;

  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, width, height);
  const arch = 400;
  ctx.fillStyle = palette.wallDeep;
  ctx.beginPath();
  ctx.roundRect(width / 2 - arch, 330, arch * 2, height, [arch, arch, 0, 0]);
  ctx.fill();

  // The top of the tower, standing on the plinth when the whole tower fits.
  const tall = 88;
  const wide = 880;
  const first = Math.max(0, state.blocks.length - 7);
  const visible = state.blocks.slice(first);
  const left = Math.min(...visible.map((block) => block.x));
  const right = Math.max(...visible.map((block) => block.x + block.width));
  let y = floor;
  visible.forEach((block, i) => {
    const index = first + i;
    const slabHeight = index === 0 ? tall / 2 : tall;
    y -= slabHeight;
    const box = {
      x: width / 2 + (block.x - (left + right) / 2) * wide,
      y,
      width: block.width * wide,
      height: slabHeight,
    };
    if (index === 0) drawPlinth(ctx, palette, box, tall / 9);
    else drawSlab(ctx, palette, state.dateKey, box, { index, ...block });
  });

  const fit = (words: string, weight: number, size: number) => {
    let fitted = size;
    do {
      ctx.font = `${weight} ${fitted}px ${palette.font}`;
      fitted -= 2;
    } while (fitted > 20 && ctx.measureText(words).width > width - margin * 2);
  };

  ctx.fillStyle = palette.bone;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `800 50px ${palette.font}`;
  ctx.fillText("Stack Streak", margin, 118);
  ctx.textAlign = "right";
  ctx.font = `500 38px ${palette.font}`;
  ctx.fillText(text.date, width - margin, 116);

  ctx.textAlign = "center";
  fit(text.score, 800, 250);
  ctx.fillText(text.score, width / 2, 382);
  fit(text.detail, 500, 42);
  ctx.fillText(text.detail, width / 2, 464);

  ctx.fillRect(0, floor, width, height - floor);
  ctx.fillStyle = palette.wallDeep;
  ctx.textBaseline = "middle";
  fit(text.link, 700, 44);
  ctx.fillText(text.link, width / 2, (floor + height) / 2);
}
