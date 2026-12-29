import cruiserArt from "@/assets/space/cruiser.webp.asset.json";
import fighterArt from "@/assets/space/fighter.webp.asset.json";
import haulerArt from "@/assets/space/hauler.webp.asset.json";
import padArt from "@/assets/space/pad.webp.asset.json";

/*
 * The space around the game: sky, launch pad, ships and the look of a block.
 * It only draws. Nothing here can change where a block lands or what it scores.
 */

/** Hull colours in block order. `--hull-1` to `--hull-6` in styles.css hold the same values. */
const HULLS = ["#35c4b5", "#eef1ee", "#ff7a42", "#4b8dea", "#b58bf5", "#f2668c"].map(shades);
const GOLD = shades("#ffc94a");
const TEAL = "#5ff2e2";
const FLAME = "#58c8ff";
const LIT = "#ffe7ae";

/** Where the deck lies in the launch pad picture, as a share of its width. */
const PAD_DECK = 0.0125;

interface Ship {
  art: HTMLImageElement;
  /** Exhaust positions, as a share of the picture's height. */
  jets: number[];
}
interface Traveller {
  ship: Ship;
  x: number;
  y: number;
  vx: number;
  w: number;
}
interface Leaving {
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
}
interface Ring {
  x: number;
  y: number;
  w: number;
  life: number;
  gold: boolean;
}

/** The block in the cargo ship's beam, in pixels. */
export interface Cargo {
  /** Changes with every new block, so the scene knows when one was dropped. */
  id: object;
  x: number;
  y: number;
  w: number;
  dir: number;
  /** Pixels per second. */
  speed: number;
}

function shades(hex: string) {
  const mix = (to: number, amount: number) =>
    `rgb(${[1, 3, 5]
      .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount) + to * amount))
      .join(" ")})`;
  return { light: mix(255, 0.3), base: mix(8, 0.1), dark: mix(8, 0.62), edge: mix(6, 0.8) };
}

function picture(url: string) {
  const image = new Image();
  image.src = url;
  return image;
}

const loaded = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

export function createSpaceScene(
  ctx: CanvasRenderingContext2D,
  sky: HTMLImageElement,
  blockHeight: number,
  still: boolean,
) {
  const hauler: Ship = { art: picture(haulerArt.url), jets: [0.38, 0.72] };
  const fighter: Ship = { art: picture(fighterArt.url), jets: [0.53] };
  const cruiser: Ship = { art: picture(cruiserArt.url), jets: [0.44, 0.62, 0.79] };
  const pad = picture(padArt.url);

  let S = 0,
    H = 0,
    skyRoom = 0,
    t = 0,
    climbed = 0,
    cargo: Cargo | null = null,
    arriving = 0,
    face = 1,
    nextFlight = 1.6,
    traffic: Traveller[] = [],
    leaving: Leaving[] = [],
    rings: Ring[] = [];

  const stars = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 0.5 + Math.random() ** 3 * 1.5,
    depth: 0.12 + Math.random() * 0.4,
    phase: Math.random() * 7,
  }));

  /* A soft round light, drawn once per colour and then stamped wherever it is needed. */
  const lights = new Map<string, HTMLCanvasElement>();
  function light(color: string) {
    let stamp = lights.get(color);
    if (!stamp) {
      stamp = document.createElement("canvas");
      stamp.width = stamp.height = 64;
      const c = stamp.getContext("2d")!;
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, color);
      g.addColorStop(0.35, `color-mix(in srgb, ${color} 34%, transparent)`);
      g.addColorStop(1, "transparent");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
      lights.set(color, stamp);
    }
    return stamp;
  }
  function glow(x: number, y: number, w: number, h: number, color: string, alpha: number) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(light(color), x - w / 2, y - h / 2, w, h);
    ctx.restore();
  }

  function resize(width: number, height: number) {
    S = width;
    H = height;
    // The picture is taller than the screen, so there is something to climb through.
    skyRoom = Math.max(0, sky.offsetHeight - H);
    traffic = [
      { ship: cruiser, x: S * 0.34, y: H * 0.55, vx: still ? 0 : 7, w: Math.min(230, S * 0.56) },
    ];
  }

  const shipHeight = ({ art }: Ship, w: number) => (w * art.naturalHeight) / art.naturalWidth;

  /** Draws a ship centred on x and y. A `facing` of -1 looks left; in between, it is turning. */
  function drawShip(ship: Ship, x: number, y: number, w: number, facing: number, power: number) {
    if (!loaded(ship.art)) return;
    const h = shipHeight(ship, w);
    const turn = Math.abs(facing) < 0.2 ? 0.2 * (facing < 0 ? -1 : 1) : facing;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(turn, 1);
    for (const jet of ship.jets) {
      const jy = (jet - 0.5) * h;
      const flicker = still ? 1 : 0.85 + 0.15 * Math.sin(t * 41 + jet * 20);
      const length = w * 0.34 * power * flicker;
      glow(-w / 2 - length * 0.3, jy, length * 1.7, h * 0.3, FLAME, 0.9);
      glow(-w / 2 - length * 0.08, jy, length * 0.7, h * 0.16, "#ffffff", 0.95);
    }
    ctx.drawImage(ship.art, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function launch() {
    const right = Math.random() < 0.5 ? 1 : -1;
    const y = H * (0.16 + Math.random() * 0.4);
    const edge = right > 0 ? -60 : S + 60;
    const busy = traffic.some((s) => s.ship === cruiser);
    if (!busy && Math.random() < 0.4) {
      const w = S * 0.6;
      traffic.push({ ship: cruiser, x: right > 0 ? -w / 2 : S + w / 2, y, vx: right * 13, w });
      return;
    }
    const w = 34 + Math.random() * 26;
    const vx = right * (110 + w * 2);
    const wing = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < wing; i++)
      traffic.push({
        ship: fighter,
        x: edge - right * Math.ceil(i / 2) * w * 1.05,
        y: y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * w * 0.5,
        vx,
        w: w * (1 - i * 0.06),
      });
  }

  function update(dt: number, camera: number, next: Cargo | null) {
    t += dt;
    climbed = camera;
    if (next?.id !== cargo?.id) {
      if (cargo && !still)
        leaving.push({
          x: cargo.x + cargo.w / 2,
          y: haulerY(cargo),
          vx: cargo.dir * cargo.speed,
          vy: 0,
          face,
        });
      if (next) {
        arriving = still ? 0 : 1;
        face = next.dir;
      }
    }
    cargo = next;
    if (loaded(hauler.art)) arriving = Math.max(0, arriving - dt * 3.2);
    if (cargo) face += (cargo.dir - face) * Math.min(1, dt * 14);
    for (const s of leaving) {
      s.vx += Math.sign(s.vx || 1) * 1500 * dt;
      s.vy -= 620 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    leaving = leaving.filter((s) => s.x > -120 && s.x < S + 120);
    for (const r of rings) r.life -= dt * 1.9;
    rings = rings.filter((r) => r.life > 0);
    if (still) return;
    for (const s of traffic) s.x += s.vx * dt;
    traffic = traffic.filter((s) => (s.vx > 0 ? s.x < S + s.w : s.x > -s.w));
    nextFlight -= dt;
    if (nextFlight <= 0) {
      nextFlight = 3.5 + Math.random() * 4.5;
      launch();
    }
  }

  function drawSky() {
    // The sky is a page image under the canvas: moving it costs a phone far less than redrawing it.
    sky.style.transform = `translateY(${skyRoom * (1 - Math.exp(-climbed / 900))}px)`;
    ctx.fillStyle = "#dff6ff";
    for (const star of stars) {
      // The start screen keeps its horizon clear of stars.
      const y = (star.y * H + climbed * star.depth) % H;
      if (climbed < 400 && y > H * 0.7) continue;
      ctx.globalAlpha = still ? 0.6 : 0.45 + 0.4 * Math.sin(t * 1.7 + star.phase);
      ctx.fillRect(star.x * S, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    for (const s of traffic) {
      const far = s.ship === cruiser;
      drawShip(s.ship, s.x, s.y + climbed * 0.04, s.w, Math.sign(s.vx) || 1, far ? 0.35 : 1);
    }
  }

  function drawPad(groundY: number) {
    if (!loaded(pad) || groundY > H + 40) return;
    const h = (S * pad.naturalHeight) / pad.naturalWidth;
    ctx.drawImage(pad, 0, groundY - S * PAD_DECK, S, h);
  }

  /** Light around the top of the tower that builds with the streak. */
  function drawStreakLight(x: number, y: number, w: number, strength: number) {
    if (strength <= 0) return;
    const pulse = still ? 1 : 0.88 + 0.12 * Math.sin(t * 6);
    glow(x + w / 2, y + 70, w + 190, 320, TEAL, strength * 0.5 * pulse);
  }

  /** `origin` is where the hull pattern starts, so a trimmed block looks sliced, not redrawn. */
  function drawBlock(
    x: number,
    y: number,
    w: number,
    origin: number,
    gold: boolean,
    index: number,
    shine: number,
  ) {
    const h = blockHeight;
    const hull = gold ? GOLD : HULLS[index % HULLS.length]!;
    if (gold) glow(x + w / 2, y + h / 2, w + 90, h + 80, GOLD.light, 0.6);

    const body = ctx.createLinearGradient(0, y, 0, y + h);
    body.addColorStop(0, hull.light);
    body.addColorStop(0.3, hull.base);
    body.addColorStop(0.55, hull.base);
    body.addColorStop(1, hull.dark);
    ctx.fillStyle = body;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    // A recessed band with lit windows, between two seams.
    ctx.fillStyle = hull.edge;
    ctx.fillRect(x, y + 10, w, 9);
    ctx.fillStyle = "rgb(255 255 255 / 0.22)";
    ctx.fillRect(x, y + 19, w, 1);
    const step = 13;
    for (let k = 0, wx = origin + 5; wx < x + w; k++, wx += step) {
      if (wx + step < x) continue;
      if (k % 5 === 4) {
        // Every fifth bay is a bulkhead.
        ctx.fillStyle = hull.base;
        ctx.fillRect(wx - 2, y + 9, step - 1, 11);
        ctx.fillStyle = hull.edge;
        ctx.fillRect(wx + 3, y + 2, 1.5, h - 4);
        ctx.fillRect(wx - 1, y + 13, 2, 3);
        ctx.fillRect(wx + 7, y + 13, 2, 3);
        continue;
      }
      const lit = gold || shine > 0 || (index * 7 + k * 5) % 11 < 7;
      ctx.fillStyle = lit ? (gold ? "#fffbe8" : LIT) : "rgb(255 255 255 / 0.12)";
      ctx.fillRect(wx, y + 12, 8, 4.5);
    }
    if (gold && !still) {
      const sx = x - 40 + ((t * 170) % (w + 90));
      ctx.fillStyle = "rgb(255 255 255 / 0.5)";
      ctx.beginPath();
      ctx.moveTo(sx + 12, y);
      ctx.lineTo(sx + 26, y);
      ctx.lineTo(sx + 14, y + h);
      ctx.lineTo(sx, y + h);
      ctx.fill();
    }
    ctx.restore();

    // Space on the left side, the planet's glow on the right.
    const side = ctx.createLinearGradient(x, 0, x + w, 0);
    side.addColorStop(0, "rgb(4 14 34 / 0.62)");
    side.addColorStop(0.42, "rgb(4 14 34 / 0.08)");
    side.addColorStop(0.72, "rgb(255 150 90 / 0)");
    side.addColorStop(1, "rgb(255 168 110 / 0.34)");
    ctx.fillStyle = side;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "rgb(255 255 255 / 0.55)";
    ctx.fillRect(x, y, w, 1.5);
    ctx.fillStyle = "rgb(4 11 20 / 0.55)";
    ctx.fillRect(x, y + h - 2, w, 2);
    if (w > 6) {
      ctx.fillStyle = "rgb(4 11 20 / 0.3)";
      ctx.fillRect(x, y, 2, h);
      ctx.fillStyle = "rgb(255 214 180 / 0.8)";
      ctx.fillRect(x + w - 1.5, y, 1.5, h);
    }

    if (shine > 0) {
      glow(x + w / 2, y + h / 2, w * 1.25 + 40, h * 3.4, TEAL, shine * 0.5);
      ctx.strokeStyle = `rgb(223 255 250 / ${shine})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
  }

  const haulerWidth = () => Math.min(124, S * 0.32);
  const haulerY = (c: Cargo) =>
    c.y - 18 - (loaded(hauler.art) ? shipHeight(hauler, haulerWidth()) / 2 : 0);

  /** The ship carrying the block, its tractor beam, and any ship that just dropped one. */
  function drawHaulers() {
    const w = haulerWidth();
    for (const s of leaving) drawShip(hauler, s.x, s.y, w, s.face, 1.7);
    if (!cargo || !loaded(hauler.art)) return;
    const away = arriving * arriving;
    const cx = cargo.x + cargo.w / 2;
    const x = cx - cargo.dir * away * S * 0.45;
    const y = haulerY(cargo) - away * 70 + (still ? 0 : Math.sin(t * 3.2) * 1.4);
    const bottom = y + shipHeight(hauler, w) / 2 - 2;
    const hold = (1 - arriving) * (still ? 1 : 0.86 + 0.14 * Math.sin(t * 23));

    const beam = ctx.createLinearGradient(0, bottom, 0, cargo.y + blockHeight);
    beam.addColorStop(0, `rgb(95 242 226 / ${0.8 * hold})`);
    beam.addColorStop(0.55, `rgb(95 242 226 / ${0.32 * hold})`);
    beam.addColorStop(1, "rgb(95 242 226 / 0)");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 6, bottom);
    ctx.lineTo(x + 6, bottom);
    ctx.lineTo(cargo.x + cargo.w, cargo.y);
    ctx.lineTo(cargo.x + cargo.w, cargo.y + blockHeight);
    ctx.lineTo(cargo.x, cargo.y + blockHeight);
    ctx.lineTo(cargo.x, cargo.y);
    ctx.fill();
    ctx.restore();
    drawShip(hauler, x, y, w, face, 1);
    glow(x, bottom, 46, 22, TEAL, hold);
  }

  function ring(x: number, y: number, w: number, gold: boolean) {
    if (!still) rings.push({ x, y, w, life: 1, gold });
  }
  function drawRings() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const r of rings) {
      const out = 1 - r.life ** 3;
      ctx.globalAlpha = r.life;
      ctx.strokeStyle = r.gold ? GOLD.base : TEAL;
      ctx.lineWidth = 1 + r.life * 3;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.w / 2 + out * 130, 8 + out * 34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpark(x: number, y: number, color: string, alpha: number) {
    glow(x, y, 16, 16, color, alpha);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.globalAlpha = 1;
  }

  /** Darkens the top corner so the score stays readable over the nebula. */
  function drawScoreShade() {
    const shade = ctx.createRadialGradient(60, 60, 0, 60, 60, 240);
    shade.addColorStop(0, "rgb(4 11 20 / 0.72)");
    shade.addColorStop(1, "rgb(4 11 20 / 0)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 300, 300);
  }

  /** False while the pad and cargo ship are still loading. A picture that failed counts as done. */
  const settled = () => pad.complete && hauler.art.complete;

  return {
    settled,
    resize,
    update,
    ring,
    drawSky,
    drawPad,
    drawStreakLight,
    drawBlock,
    drawHaulers,
    drawRings,
    drawSpark,
    drawScoreShade,
  };
}
