import hills from "@/assets/orbit/candy_hills.webp.asset.json";
import sky from "@/assets/orbit/candy_sky.webp.asset.json";
import sprites from "@/assets/orbit/sprites.webp.asset.json";
import props from "@/assets/orbit/orbit_props.webp.asset.json";
import enemies from "@/assets/orbit/orbit_enemies.webp.asset.json";
import lollipop from "@/assets/orbit/lollipop.webp.asset.json";
import candle from "@/assets/orbit/candle.webp.asset.json";
import pantry from "@/assets/orbit/pantry.webp.asset.json";
import type { LookId } from "./orbit-progress";

/** Where a drawing sits in the sprite sheet, its size in world units, and its anchor point. */
interface Frame {
  /** Left out for the first sheet. */
  sheet?: "props" | "enemies";
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

/**
 * The sheet holds 3 pixels per world unit. A cake's anchor is the height where feet touch the
 * icing; the chef's is between the feet.
 */
export const FRAMES = {
  cakeBerry: { sx: 2, sy: 772, sw: 1083, sh: 302, w: 361.0, h: 100.7, ax: 0.0, ay: 17.2 },
  cakeBlue: { sx: 2, sy: 461, sw: 1083, sh: 307, w: 361.0, h: 102.3, ax: 0.0, ay: 18.4 },
  cakeChoc: { sx: 360, sy: 2, sw: 1083, sh: 311, w: 361.0, h: 103.6, ax: 0.0, ay: 19.5 },
  cakeLong: { sx: 2, sy: 1078, sw: 1878, sh: 235, w: 626.0, h: 78.2, ax: 0.0, ay: 16.7 },
  cheer: { sx: 1884, sy: 1078, sw: 140, sh: 231, w: 46.8, h: 77.1, ax: 26.3, ay: 76.5 },
  cup: { sx: 1363, sy: 1317, sw: 114, sh: 85, w: 38.0, h: 28.5, ax: 19.0, ay: 14.2 },
  fall: { sx: 768, sy: 1317, sw: 183, sh: 203, w: 61.2, h: 67.6, ax: 30.6, ay: 74.0 },
  heart: { sx: 1932, sy: 1317, sw: 72, sh: 59, w: 24.0, h: 19.8, ax: 12.0, ay: 9.9 },
  idle: { sx: 626, sy: 1317, sw: 138, sh: 224, w: 45.9, h: 74.7, ax: 25.4, ay: 74.1 },
  jump: { sx: 955, sy: 1317, sw: 138, sh: 193, w: 45.9, h: 64.4, ax: 22.0, ay: 74.0 },
  rocket: { sx: 2, sy: 2, sw: 354, sh: 455, w: 118.0, h: 151.7, ax: 59.0, ay: 151.7 },
  run0: { sx: 462, sy: 1317, sw: 160, sh: 226, w: 53.3, h: 75.3, ax: 33.1, ay: 74.7 },
  run1: { sx: 2, sy: 1317, sw: 150, sh: 227, w: 50.0, h: 75.5, ax: 29.8, ay: 75.0 },
  run2: { sx: 307, sy: 1317, sw: 151, sh: 226, w: 50.3, h: 75.4, ax: 30.0, ay: 74.8 },
  run3: { sx: 156, sy: 1317, sw: 147, sh: 227, w: 49.1, h: 75.5, ax: 29.0, ay: 75.0 },
  star: { sx: 1263, sy: 1317, sw: 96, sh: 91, w: 32.0, h: 30.5, ax: 16.0, ay: 15.2 },
  icing: { sheet: "props", sx: 2, sy: 2, sw: 1083, sh: 292, w: 361, h: 97.3, ax: 0, ay: 6 },
  float: { sheet: "props", sx: 534, sy: 298, sw: 372, sh: 251, w: 124, h: 83.7, ax: 0, ay: 16 },
  crumbly: { sheet: "props", sx: 2, sy: 736, sw: 330, sh: 53, w: 110, h: 19, ax: 0, ay: 3 },
  jelly: { sheet: "props", sx: 336, sy: 736, sw: 240, sh: 149, w: 80, h: 41, ax: 40, ay: 40 },
  blossom: { sheet: "props", sx: 580, sy: 736, sw: 114, sh: 144, w: 38, h: 48, ax: 19, ay: 24 },
  card: { sheet: "props", sx: 698, sy: 736, sw: 103, sh: 126, w: 36, h: 44, ax: 18, ay: 22 },
  jam: { sheet: "props", sx: 805, sy: 736, sw: 98, sh: 102, w: 32.7, h: 34, ax: 15, ay: 17 },
  // Enemies turn about their middle, except toast, which stands on its boots.
  toastRun0: {
    sheet: "enemies",
    sx: 793,
    sy: 452,
    sw: 153,
    sh: 169,
    w: 51.0,
    h: 56.3,
    ax: 26.1,
    ay: 56.2,
  },
  toastRun1: {
    sheet: "enemies",
    sx: 668,
    sy: 452,
    sw: 121,
    sh: 179,
    w: 40.3,
    h: 59.7,
    ax: 20.1,
    ay: 59.8,
  },
  toastRun2: {
    sheet: "enemies",
    sx: 950,
    sy: 452,
    sw: 163,
    sh: 155,
    w: 54.3,
    h: 51.7,
    ax: 22.9,
    ay: 51.8,
  },
  toastDuck: {
    sheet: "enemies",
    sx: 343,
    sy: 790,
    sw: 134,
    sh: 126,
    w: 44.7,
    h: 42.0,
    ax: 21.4,
    ay: 41.9,
  },
  toastLeap: {
    sheet: "enemies",
    sx: 523,
    sy: 452,
    sw: 141,
    sh: 180,
    w: 47.0,
    h: 60.0,
    ax: 18.1,
    ay: 59.9,
  },
  toastOut: {
    sheet: "enemies",
    sx: 1117,
    sy: 452,
    sw: 148,
    sh: 136,
    w: 49.3,
    h: 45.3,
    ax: 27.6,
    ay: 45.2,
  },
  saucerFly: {
    sheet: "enemies",
    sx: 2,
    sy: 790,
    sw: 164,
    sh: 128,
    w: 54.7,
    h: 42.7,
    ax: 27.4,
    ay: 21.3,
  },
  saucerDive: {
    sheet: "enemies",
    sx: 1269,
    sy: 452,
    sw: 166,
    sh: 132,
    w: 55.3,
    h: 44.0,
    ax: 27.7,
    ay: 22.0,
  },
  saucerClimb: {
    sheet: "enemies",
    sx: 481,
    sy: 790,
    sw: 163,
    sh: 124,
    w: 54.3,
    h: 41.3,
    ax: 27.1,
    ay: 20.7,
  },
  saucerOut: {
    sheet: "enemies",
    sx: 170,
    sy: 790,
    sw: 169,
    sh: 127,
    w: 56.3,
    h: 42.3,
    ax: 28.1,
    ay: 21.2,
  },
  bossHover: {
    sheet: "enemies",
    sx: 536,
    sy: 2,
    sw: 527,
    sh: 375,
    w: 175.7,
    h: 125.0,
    ax: 90.6,
    ay: 73.4,
  },
  bossWind: {
    sheet: "enemies",
    sx: 1067,
    sy: 2,
    sw: 531,
    sh: 367,
    w: 177.0,
    h: 122.3,
    ax: 89.8,
    ay: 71.8,
  },
  bossRoar: {
    sheet: "enemies",
    sx: 2,
    sy: 2,
    sw: 530,
    sh: 446,
    w: 176.7,
    h: 148.7,
    ax: 93.8,
    ay: 92.5,
  },
  bossHurt: {
    sheet: "enemies",
    sx: 2,
    sy: 452,
    sw: 517,
    sh: 334,
    w: 172.3,
    h: 111.3,
    ax: 95.5,
    ay: 46.5,
  },
  droneIdle: {
    sheet: "enemies",
    sx: 992,
    sy: 790,
    sw: 172,
    sh: 115,
    w: 57.3,
    h: 38.3,
    ax: 29.4,
    ay: 23.7,
  },
  droneBlink: {
    sheet: "enemies",
    sx: 648,
    sy: 790,
    sw: 164,
    sh: 117,
    w: 54.7,
    h: 39.0,
    ax: 25.2,
    ay: 23.8,
  },
  droneAlert: {
    sheet: "enemies",
    sx: 816,
    sy: 790,
    sw: 172,
    sh: 117,
    w: 57.3,
    h: 39.0,
    ax: 28.8,
    ay: 25.0,
  },
  droneOut: {
    sheet: "enemies",
    sx: 1168,
    sy: 790,
    sw: 163,
    sh: 109,
    w: 54.3,
    h: 36.3,
    ax: 24.8,
    ay: 21.1,
  },
  wafer: { sx: 1481, sy: 1317, sw: 447, sh: 81, w: 149.0, h: 26.9, ax: 0.0, ay: 3.9 },
} satisfies Record<string, Frame>;

export type SpriteName = keyof typeof FRAMES;

export interface OrbitArt {
  sky: HTMLImageElement;
  hills: HTMLImageElement;
  sprites: HTMLImageElement;
  /** The first sheet with the chef in the chosen suit. */
  chef: HTMLImageElement | HTMLCanvasElement;
  props: HTMLImageElement;
  enemies: HTMLImageElement;
  lollipop: HTMLImageElement;
  candle: HTMLImageElement;
  pantry: HTMLImageElement;
  /** Settles once every picture has loaded or failed; the game is playable either way. */
  ready: Promise<void>;
}

let art: OrbitArt | undefined;

/** Loads the pictures once; a slow connection holds the start button for eight seconds at most. */
export function loadOrbitArt(): OrbitArt {
  if (art) return art;
  const load = (url: string) => {
    const image = new Image();
    image.src = url;
    return image;
  };
  const images = {
    sky: load(sky.url),
    hills: load(hills.url),
    sprites: load(sprites.url),
    props: load(props.url),
    enemies: load(enemies.url),
    lollipop: load(lollipop.url),
    candle: load(candle.url),
    pantry: load(pantry.url),
  };
  const loaded = Promise.allSettled(Object.values(images).map((image) => image.decode()));
  const limit = new Promise((resolve) => setTimeout(resolve, 8000));
  art = {
    ...images,
    chef: images.sprites,
    ready: Promise.race([loaded, limit]).then(() => undefined),
  };
  return art;
}

export const isLoaded = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

/** How each suit turns the mint cloth into another colour: hue, then strength and lightness. */
const DYES: Record<Exclude<LookId, "mint">, [hue: number, strength: number, light: number]> = {
  berry: [322, 1.35, 0.86],
  cocoa: [24, 0.85, 0.68],
  starlight: [234, 1.7, 1],
};

/** Copies a picture with its mint parts dyed. Skin, scarf, hat and glass keep their colours. */
function dye(image: HTMLImageElement, look: Exclude<LookId, "mint">) {
  const copy = document.createElement("canvas");
  copy.width = image.naturalWidth;
  copy.height = image.naturalHeight;
  const c = copy.getContext("2d", { willReadFrequently: true });
  if (!c) return null;
  c.drawImage(image, 0, 0);
  return { copy, c, look };
}
function dyeArea(
  { c, look }: NonNullable<ReturnType<typeof dye>>,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const [hue, strength, light] = DYES[look];
  const area = c.getImageData(x, y, w, h);
  const px = area.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i]! / 255;
    const g = px[i + 1]! / 255;
    const b = px[i + 2]! / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const range = max - min;
    // Mint is mostly green with some blue: hues from 135 to 185 degrees.
    if (max !== g || range < 0.07 || px[i + 3] === 0) continue;
    const shade = 120 + (60 * (b - r)) / range;
    if (shade < 135 || shade > 185) continue;
    const l = ((max + min) / 2) * light;
    const s = Math.min(1, (range / (1 - Math.abs(max + min - 1) || 1)) * strength);
    const reach = s * Math.min(l, 1 - l);
    const channel = (n: number) => {
      const k = (n + hue / 30) % 12;
      return Math.round((l - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
    };
    px[i] = channel(0);
    px[i + 1] = channel(8);
    px[i + 2] = channel(4);
  }
  c.putImageData(area, x, y);
}

const POSES = ["idle", "run0", "run1", "run2", "run3", "jump", "fall", "cheer"] as const;
/** Puts the chef in a suit. If the picture can't be read, the mint suit stays. */
export function wearSuit(art: OrbitArt, look: LookId) {
  art.chef = art.sprites;
  if (look === "mint" || !isLoaded(art.sprites)) return;
  try {
    const dyed = dye(art.sprites, look);
    if (!dyed) return;
    for (const pose of POSES) {
      const { sx, sy, sw, sh } = FRAMES[pose];
      dyeArea(dyed, sx, sy, sw, sh);
    }
    art.chef = dyed.copy;
  } catch {
    // Mint it is.
  }
}
const dressed = new Map<string, Promise<string>>();
/** The address of a portrait with the chef in a suit. */
export function dressPortrait(url: string, look: LookId): Promise<string> {
  if (look === "mint") return Promise.resolve(url);
  const key = `${look} ${url}`;
  const known = dressed.get(key) ?? dyePortrait(url, look);
  dressed.set(key, known);
  return known;
}
async function dyePortrait(url: string, look: Exclude<LookId, "mint">): Promise<string> {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const dyed = dye(image, look);
    if (!dyed) return url;
    dyeArea(dyed, 0, 0, image.naturalWidth, image.naturalHeight);
    const blob = await new Promise<Blob | null>((done) => dyed.copy.toBlob(done, "image/webp"));
    return blob ? URL.createObjectURL(blob) : url;
  } catch {
    return url;
  }
}
