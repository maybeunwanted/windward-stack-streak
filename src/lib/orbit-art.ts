import hills from "@/assets/orbit/candy_hills.webp.asset.json";
import sky from "@/assets/orbit/candy_sky.webp.asset.json";
import sprites from "@/assets/orbit/sprites.webp.asset.json";
import saucer from "@/assets/orbit/macaron_saucer.webp.asset.json";
import toast from "@/assets/orbit/burnt_toast.webp.asset.json";

/** Where a drawing sits in the sprite sheet, its size in world units, and its anchor point. */
interface Frame {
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
  drone: { sx: 1097, sy: 1317, sw: 162, sh: 109, w: 54.0, h: 36.2, ax: 27.0, ay: 18.1 },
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
  wafer: { sx: 1481, sy: 1317, sw: 447, sh: 81, w: 149.0, h: 26.9, ax: 0.0, ay: 3.9 },
} satisfies Record<string, Frame>;

export type SpriteName = keyof typeof FRAMES;

export interface OrbitArt {
  sky: HTMLImageElement;
  hills: HTMLImageElement;
  sprites: HTMLImageElement;
  toast: HTMLImageElement;
  saucer: HTMLImageElement;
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
    toast: load(toast.url),
    saucer: load(saucer.url),
  };
  const loaded = Promise.allSettled(Object.values(images).map((image) => image.decode()));
  const limit = new Promise((resolve) => setTimeout(resolve, 8000));
  art = { ...images, ready: Promise.race([loaded, limit]).then(() => undefined) };
  return art;
}

export const isLoaded = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;
