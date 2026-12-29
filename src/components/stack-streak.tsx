import { useEffect, useRef, useState, type ReactNode } from "react";

import { GameOverPanel, type FinishedRun } from "@/components/game-over-panel";
import { daySeed, formatDay, mulberry32 } from "@/lib/daily";

export interface GameOver {
  score: number;
  /** UTC date, for example "2026-12-29". */
  playDate: string;
}

interface StackStreakProps {
  /** Today's UTC date. Read when a run starts and when it ends. */
  today: () => string;
  /** Called once when a run ends. */
  onGameOver: (result: GameOver) => void;
  /** Called when a run starts. */
  onStart?: () => void;
  /** Shown on the game-over panel, under the score. */
  children?: ReactNode;
}

/* ---- From stack-streak.html. The README lists every difference from that file. ---- */

const T = {
  s0: 0.45,
  sUp: 0.012,
  sMax: 1.15,
  tolPx0: 5.6,
  tolMinPx: 0.5,
  tolDecay: 0.978,
  graceN: 3,
  graceMul: 1.6,
  nearMul: 2.2,
  minOv: 0.006,
  windEvery: 10,
  windPow: 0.01,
  windDur: 3.2,
  goldAfter: 4,
  goldChance: 0.4,
  goldMul: 3,
  comboCap: 8,
  gravity: 2400,
  gap: 40,
  horizon: 0.42,
  ground: 90,
  BH: 28,
  baseX: 0.2,
  baseW: 0.6,
  maxStep: 0.05,
  lockMs: 700,
  shake: 9,
  flash: 0.5,
  popLife: 1.1,
};
const GLAZE = ["#E4A15B", "#8FB9A8", "#C96F5B", "#7C8FC2", "#C7A6DB", "#A7C77A"];
const GILT = "#F2D27A";
const INK = "#F7F1E8";
const KEY = "stackStreakBest";

interface Block {
  x: number;
  w: number;
  gold: boolean;
  glow: number;
}
interface Mover {
  x: number;
  w: number;
  dir: number;
  gold: boolean;
}
interface Falling {
  x: number;
  w: number;
  y: number;
  vy: number;
  gold: boolean;
  miss: boolean;
}
interface Part {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  max: number;
  c: string;
  w: number;
  h: number;
}
interface Pop {
  txt: string;
  x: number;
  y: number;
  c: string;
  size: number;
  life: number;
}

interface Hooks {
  today: () => string;
  onStart: () => void;
  onOver: (run: FinishedRun) => void;
}

/** Runs the game on a canvas. Returns the tap action and a way to stop. */
function startGame(cv: HTMLCanvasElement, hooks: Hooks) {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ctx = cv.getContext("2d")!;
  let S = 0,
    H = 0,
    dpr = 1,
    state: "ready" | "play" | "over" = "ready",
    blocks: Block[] = [],
    mover: Mover | null = null,
    falling: Falling | null = null,
    parts: Part[] = [],
    pops: Pop[] = [];
  let combo = 0,
    score = 0,
    count = 0,
    best = 0,
    newBest = false,
    overAt = 0,
    camCur = 0,
    shake = 0,
    flash = 0,
    wind = 0,
    windT = 0,
    windDir = 0,
    goldNext = false,
    t = 0,
    audio: AudioContext | null = null,
    last = performance.now();
  let goldRandom = mulberry32(daySeed(hooks.today()));
  try {
    best = +(localStorage.getItem(KEY) || 0) || 0;
  } catch {
    // Storage can be blocked; best then starts at 0.
  }
  const groundY = () => H - T.ground;
  const topY = () => groundY() - blocks.length * T.BH + camCur;
  const moverY = () => topY() - T.BH - T.gap;
  const tol = () =>
    Math.max(
      T.tolMinPx,
      T.tolPx0 * Math.pow(T.tolDecay, count) * (count < T.graceN ? T.graceMul : 1),
    ) / (S || 390);
  const speed = () => Math.min(T.sMax, T.s0 + count * T.sUp);
  const glaze = (i: number) => GLAZE[i % GLAZE.length]!;

  function resize() {
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    S = r.width;
    H = r.height;
    cv.width = Math.round(S * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function reset() {
    goldRandom = mulberry32(daySeed(hooks.today()));
    blocks = [{ x: T.baseX, w: T.baseW, gold: false, glow: 0 }];
    mover = null;
    falling = null;
    parts = [];
    pops = [];
    combo = 0;
    score = 0;
    count = 0;
    camCur = 0;
    wind = 0;
    windT = 0;
    windDir = 0;
    goldNext = false;
    newBest = false;
    state = "play";
    spawn();
  }
  function spawn() {
    const top = blocks[blocks.length - 1]!,
      dir = count % 2 ? -1 : 1;
    mover = { x: dir > 0 ? 0 : 1 - top.w, w: top.w, dir, gold: goldNext };
    goldNext = false;
  }
  function act() {
    unlock();
    if (state === "ready") {
      // The page may have been open since yesterday.
      goldRandom = mulberry32(daySeed(hooks.today()));
      state = "play";
      hooks.onStart();
      return;
    }
    if (state === "over") {
      if (performance.now() - overAt > T.lockMs) {
        reset();
        hooks.onStart();
      }
      return;
    }
    if (state === "play" && mover && !falling) {
      falling = {
        x: mover.x,
        w: mover.w,
        y: moverY(),
        vy: 0,
        gold: mover.gold,
        miss: false,
      };
      mover = null;
    }
  }

  function unlock() {
    try {
      if (!audio) {
        const Audio =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audio = new Audio();
      }
      if (audio.state === "suspended") void audio.resume();
    } catch {
      // No sound on this device.
    }
  }
  function tone(f: number, d: number, type: OscillatorType, v: number, slide?: number) {
    if (!audio) return;
    const n = audio.currentTime,
      o = audio.createOscillator(),
      g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, n);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, n + d);
    g.gain.setValueAtTime(v, n);
    g.gain.exponentialRampToValueAtTime(0.0001, n + d);
    o.connect(g);
    g.connect(audio.destination);
    o.start(n);
    o.stop(n + d + 0.05);
  }
  function burst(x: number, y: number, n: number, c: string, power: number) {
    if (RM) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4,
        v = (power || 260) * (0.35 + Math.random() * 0.65),
        L = 0.5 + Math.random() * 0.45;
      parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 700,
        life: L,
        max: L,
        c,
        w: 3,
        h: 3,
      });
    }
  }
  function debris(x: number, y: number, w: number, c: string) {
    parts.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 40,
      vy: -30,
      g: 1500,
      life: 1.2,
      max: 1.2,
      c,
      w,
      h: T.BH,
    });
  }
  function say(txt: string, x: number, y: number, c: string, size: number) {
    pops.push({ txt, x, y, c, size, life: T.popLife });
  }

  function gameOver() {
    falling = null;
    state = "over";
    overAt = performance.now();
    if (score > best) {
      best = score;
      newBest = true;
      try {
        localStorage.setItem(KEY, String(best));
      } catch {
        // Best is then kept only while the page is open.
      }
    }
    tone(330, 0.7, "sawtooth", 0.06, 0.35);
    hooks.onOver({ score, best, newBest });
    try {
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    } catch {
      // Vibration is optional.
    }
  }

  function land(f: Falling) {
    const p = blocks[blocks.length - 1]!;
    const L = Math.max(f.x, p.x),
      R = Math.min(f.x + f.w, p.x + p.w),
      ov = R - L;
    if (ov < T.minOv) {
      f.miss = true;
      combo = 0;
      shake = RM ? 0 : T.shake;
      tone(150, 0.3, "sine", 0.14, 0.35);
      return;
    }
    const off = f.x + f.w / 2 - (p.x + p.w / 2),
      perfect = Math.abs(off) <= tol();
    const top = topY() - T.BH,
      col = glaze(blocks.length),
      nb: Block = { x: L, w: ov, gold: f.gold, glow: 0 };
    if (perfect) {
      nb.x = p.x;
      nb.w = p.w;
      nb.glow = 1;
    } else if (f.x < p.x) debris(f.x * S, top, (p.x - f.x) * S, col);
    else debris((p.x + p.w) * S, top, (f.x + f.w - p.x - p.w) * S, col);
    combo = perfect ? combo + 1 : 0;
    const gp = f.gold && perfect,
      pts = (perfect ? 1 + Math.min(combo, T.comboCap) : 1) * (gp ? T.goldMul : 1);
    score += pts;
    const cx = (nb.x + nb.w / 2) * S;
    if (perfect) {
      burst(cx, top + T.BH / 2, RM ? 5 : 16, INK, 260);
      flash = RM ? 0 : T.flash;
      tone(392 * Math.pow(2, Math.min(combo, 12) / 12), 0.22, "triangle", 0.14);
    } else {
      burst(cx, top + T.BH, RM ? 0 : 5, INK, 120);
      tone(180, 0.14, "sine", 0.14, 0.5);
    }
    if (gp) {
      burst(cx, top + T.BH / 2, RM ? 6 : 26, GILT, 320);
      tone(1046, 0.35, "triangle", 0.1);
    }
    say(
      gp
        ? "Gold ×3"
        : perfect
          ? combo > 1
            ? `Perfect ×${combo}`
            : "Perfect"
          : Math.abs(off) < tol() * T.nearMul
            ? "So close"
            : `+${pts}`,
      cx,
      top - 12,
      gp ? GILT : INK,
      perfect ? 18 : 15,
    );
    // One number per landed block, so the draw for block 12 is the same for everyone.
    const draw = goldRandom();
    if (combo >= T.goldAfter && draw < T.goldChance) goldNext = true;
    blocks.push(nb);
    count++;
    falling = null;
    if (count % T.windEvery === 0) {
      windDir = -windDir || 1;
      wind = windDir * T.windPow;
      windT = T.windDur;
      say("Wind", S / 2, H * 0.34, "#CFE6F0", 16);
    }
    spawn();
  }

  function update(dt: number) {
    t += dt;
    shake *= Math.pow(0.001, dt);
    flash = Math.max(0, flash - dt * 2.2);
    if (windT > 0) {
      windT -= dt;
      if (windT <= 0) wind = 0;
    }
    camCur +=
      (Math.max(0, T.horizon * H - groundY() + blocks.length * T.BH) - camCur) *
      Math.min(1, dt * 4);
    for (const b of blocks) if (b.glow > 0) b.glow = Math.max(0, b.glow - dt * 2.5);
    if (state === "play" && mover) {
      mover.x += mover.dir * speed() * dt;
      if (mover.x < 0 || mover.x + mover.w > 1) {
        mover.dir *= -1;
        mover.x = Math.min(Math.max(mover.x, 0), 1 - mover.w);
      }
      mover.x = Math.min(Math.max(mover.x + wind * dt, 0), 1 - mover.w);
    }
    if (falling) {
      falling.vy += T.gravity * dt;
      falling.y += falling.vy * dt;
      if (falling.miss) {
        if (falling.y > H + 80) gameOver();
      } else if (falling.y >= topY() - T.BH) land(falling);
    }
    for (const p of parts) {
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    parts = parts.filter((p) => p.life > 0);
    for (const p of pops) {
      p.life -= dt;
      p.y -= 36 * dt;
    }
    pops = pops.filter((p) => p.life > 0);
    if (wind && !RM && Math.random() < 0.5)
      parts.push({
        x: windDir > 0 ? -30 : S + 30,
        y: Math.random() * H,
        vx: windDir * (360 + Math.random() * 180),
        vy: 0,
        g: 0,
        life: 0.9,
        max: 0.9,
        c: "rgba(247,241,232,0.28)",
        w: 26,
        h: 1.5,
      });
  }

  function drawBlock(x: number, y: number, w: number, gold: boolean, idx: number, glow: number) {
    ctx.fillStyle = gold ? GILT : glaze(idx);
    ctx.fillRect(x, y, w, T.BH);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = "rgba(20,18,42,0.22)";
    ctx.fillRect(x, y + T.BH - 4, w, 4);
    if (gold && !RM) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, T.BH);
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(x - 30 + ((t * 140) % (w + 60)), y, 12, T.BH);
      ctx.restore();
    }
    if (glow > 0) {
      ctx.strokeStyle = `rgba(255,246,224,${glow * 0.8})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, y - 1, w + 2, T.BH + 2);
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const hue = (206 + count * 1.6) % 360;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${hue},32%,13%)`);
    sky.addColorStop(1, `hsl(${(hue + 34) % 360},42%,33%)`);
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, S + 40, H + 40);
    for (let L = 0; L < 2; L++) {
      const base = H * (0.74 + L * 0.08) + camCur * (0.2 + L * 0.15);
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= S + 12; x += 12)
        ctx.lineTo(x, base - 18 * Math.sin(x * 0.013 + L * 2.1) - 10 * Math.sin(x * 0.031 + L));
      ctx.lineTo(S, H);
      ctx.closePath();
      ctx.fillStyle = `hsla(${(hue + 180) % 360},30%,${9 + L * 6}%,${0.55 + L * 0.3})`;
      ctx.fill();
    }
    blocks.forEach((b, i) => {
      const y = groundY() - (i + 1) * T.BH + camCur;
      if (y < H && y > -T.BH) drawBlock(b.x * S, y, b.w * S, b.gold, i, b.glow);
    });
    if (mover) drawBlock(mover.x * S, moverY(), mover.w * S, mover.gold, blocks.length, 0);
    if (falling) drawBlock(falling.x * S, falling.y, falling.w * S, falling.gold, blocks.length, 0);
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
    ctx.globalAlpha = 1;
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,246,224,${flash * 0.14})`;
      ctx.fillRect(0, 0, S, H);
    }
    ctx.textAlign = "center";
    for (const p of pops) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.c;
      ctx.font = `600 ${p.size}px Unbounded,system-ui,sans-serif`;
      ctx.fillText(p.txt, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = "700 44px Unbounded,system-ui,sans-serif";
    ctx.fillText(String(score), 24, 64);
    ctx.font = "500 13px Unbounded,system-ui,sans-serif";
    ctx.globalAlpha = 0.7;
    ctx.fillText(`Best ${best}`, 26, 88);
    ctx.globalAlpha = 1;
    if (combo > 1) {
      ctx.fillStyle = GILT;
      ctx.fillText(`Streak ×${combo}`, 26, 108);
    }
    if (goldNext && state === "play") {
      ctx.fillStyle = GILT;
      ctx.fillText("Gold next", 26, 126);
    }
    if (wind && windT > 0) {
      ctx.fillStyle = "#CFE6F0";
      ctx.fillText(windDir > 0 ? "Wind blowing right" : "Wind blowing left", 26, 144);
    }
    ctx.textAlign = "center";
    if (state === "ready") {
      ctx.fillStyle = INK;
      ctx.font = "800 40px Unbounded,system-ui,sans-serif";
      ctx.fillText("Stack Streak", S / 2, H * 0.3);
      ctx.font = "500 15px Unbounded,system-ui,sans-serif";
      ctx.globalAlpha = 0.75;
      ctx.fillText("Tap to start", S / 2, H * 0.3 + 34);
      ctx.globalAlpha = 1;
    }
    if (state === "over") {
      ctx.fillStyle = "rgba(20,18,42,0.8)";
      ctx.fillRect(0, 0, S, H);
      ctx.fillStyle = INK;
      ctx.font = "800 34px Unbounded,system-ui,sans-serif";
      ctx.fillText("Game over", S / 2, H * 0.36);
      ctx.font = "600 20px Unbounded,system-ui,sans-serif";
      ctx.fillText(`Score ${score}`, S / 2, H * 0.36 + 46);
      const diff = best - score;
      ctx.fillStyle = newBest ? GILT : INK;
      ctx.font = "500 15px Unbounded,system-ui,sans-serif";
      ctx.fillText(
        newBest ? "New best" : diff > 0 ? `${diff} short of your best` : "Matched your best",
        S / 2,
        H * 0.36 + 78,
      );
      if (performance.now() - overAt > T.lockMs) {
        ctx.fillStyle = INK;
        ctx.globalAlpha = 0.75;
        ctx.fillText("Tap to play again", S / 2, H * 0.36 + 122);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  let request = 0;
  function frame(now: number) {
    const dt = Math.min(T.maxStep, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    request = requestAnimationFrame(frame);
  }

  const listening = new AbortController();
  const { signal } = listening;
  document.addEventListener(
    "visibilitychange",
    () => {
      last = performance.now();
    },
    { signal },
  );
  addEventListener("resize", resize, { signal });
  cv.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      act();
    },
    { signal },
  );
  addEventListener(
    "keydown",
    (e) => {
      if ((e.code === "Space" || e.code === "Enter") && !e.repeat) {
        e.preventDefault();
        act();
      }
    },
    { signal },
  );
  if (document.fonts) void document.fonts.load("700 44px Unbounded");
  resize();
  reset();
  state = "ready";
  request = requestAnimationFrame(frame);

  return {
    act,
    stop() {
      cancelAnimationFrame(request);
      listening.abort();
      void audio?.close();
    },
  };
}

/* ---------------------------------- Component ---------------------------------- */

export function StackStreak({ today, onGameOver, onStart, children }: StackStreakProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const game = useRef<ReturnType<typeof startGame> | null>(null);
  const [ready, setReady] = useState(true);
  const [over, setOver] = useState<FinishedRun | null>(null);

  // The game loop lives as long as the page, so it reads the newest callbacks from here.
  const props = useRef({ today, onGameOver, onStart });
  useEffect(() => {
    props.current = { today, onGameOver, onStart };
  });

  useEffect(() => {
    if (!canvasRef.current) return;
    const running = startGame(canvasRef.current, {
      today: () => props.current.today(),
      onStart: () => {
        setReady(false);
        setOver(null);
        props.current.onStart?.();
      },
      onOver: (run) => {
        setOver(run);
        props.current.onGameOver({ score: run.score, playDate: props.current.today() });
      },
    });
    game.current = running;
    return () => running.stop();
  }, []);

  return (
    <div className="relative size-full overflow-hidden bg-night stage:h-[min(100%,56rem)] stage:rounded-4xl stage:shadow-2xl">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Stack Streak. Tap or press space to drop the block."
        className="block size-full touch-none select-none [-webkit-tap-highlight-color:transparent]"
      />
      {ready ? (
        <p className="pointer-events-none absolute inset-x-0 top-[calc(30%+4.25rem)] flex flex-col items-center gap-1 px-4 text-center">
          <span className="text-[0.8125rem] font-medium text-gilt">Today's challenge</span>
          <span className="text-base font-bold">{formatDay(today())}</span>
        </p>
      ) : null}
      {over ? (
        <GameOverPanel run={over} lockMs={T.lockMs} onPlayAgain={() => game.current?.act()}>
          {children}
        </GameOverPanel>
      ) : null}
    </div>
  );
}
