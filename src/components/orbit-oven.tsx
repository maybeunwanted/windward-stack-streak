import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Star,
  Rocket,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import art from "@/assets/orbit/bakery.webp.asset.json";
import { drawOrbit } from "@/lib/orbit-draw";
import { newGame, stepGame, type Game, type Input } from "@/lib/orbit-game";
import { formatDay, utcDay } from "@/lib/daily";
import { Leaderboard } from "./leaderboard";
import { NamePrompt } from "./name-prompt";
import { readName, saveName } from "@/lib/player-name";
import { cleanName, newRunId, postOrbitScore, DayClosedError } from "@/lib/scores";

interface Result {
  id: string;
  score: number;
  playDate: string;
  won: boolean;
  collected: number;
}
export function OrbitOven({ serverTime }: { serverTime: number }) {
  const [offset] = useState(() => serverTime - Date.now());
  const today = useCallback(() => utcDay(Date.now() + offset), [offset]);
  const [day, setDay] = useState(() => utcDay(serverTime));
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<Game | null>(null);
  const input = useRef<Input>({ left: false, right: false, jump: false });
  const [mode, setMode] = useState<"ready" | "play" | "result">("ready");
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    time: 180,
    progress: 0,
    event: "",
    power: 0,
  });
  const [paused, setPaused] = useState(false),
    pauseRef = useRef(false);
  const [muted, setMuted] = useState(false),
    muteRef = useRef(false),
    audio = useRef<AudioContext | null>(null);
  const [result, setResult] = useState<Result | null>(null),
    [asking, setAsking] = useState(false),
    [shared, setShared] = useState(false);
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: postOrbitScore,
    networkMode: "always",
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orbit-scores"] }),
  });
  const mutateScore = send.mutate;
  const submit = useCallback(
    (run: Result, name: string) =>
      mutateScore({ id: run.id, score: run.score, playDate: run.playDate, playerName: name }),
    [mutateScore],
  );
  const finishRef = useRef<(g: Game) => void>(() => {});
  useEffect(() => {
    finishRef.current = (g) => {
      const r = {
        id: newRunId(),
        score: g.score,
        playDate: g.day,
        won: g.status === "won",
        collected: g.collected,
      };
      setResult(r);
      setMode("result");
      input.current = { left: false, right: false, jump: false };
      const name = readName();
      if (name === null) setAsking(true);
      else submit(r, name);
    };
  }, [submit]);
  const beep = useCallback((freq: number) => {
    if (muteRef.current) return;
    try {
      const a = audio.current ?? new AudioContext();
      audio.current = a;
      void a.resume();
      const o = a.createOscillator(),
        v = a.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, a.currentTime);
      o.frequency.exponentialRampToValueAtTime(freq * 1.5, a.currentTime + 0.12);
      v.gain.setValueAtTime(0.045, a.currentTime);
      v.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.16);
      o.connect(v);
      v.connect(a.destination);
      o.start();
      o.stop(a.currentTime + 0.17);
    } catch {
      /* Sound is optional. */
    }
  }, []);
  const start = () => {
    if (asking && result) {
      saveName("");
      submit(result, "");
    }
    send.reset();
    setAsking(false);
    setResult(null);
    setShared(false);
    const d = today();
    setDay(d);
    game.current = newGame(d);
    input.current = { left: false, right: false, jump: false };
    pauseRef.current = false;
    setPaused(false);
    setHud({
      score: 0,
      lives: 3,
      time: 180,
      progress: 0,
      event: "Collect star pastries. Reach the rocket!",
      power: 0,
    });
    setMode("play");
    beep(440);
  };
  const togglePause = () => {
    pauseRef.current = !pauseRef.current;
    setPaused(pauseRef.current);
    input.current = { left: false, right: false, jump: false };
  };
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const c = cv.getContext("2d");
    if (!c) return;
    const sky = new Image();
    sky.src = art.url;
    const preview = newGame(day);
    preview.x = 160;
    let raf = 0,
      last = performance.now(),
      acc = 0,
      ui = 0,
      clock = 0,
      zoom = 1,
      pan = { x: 0, y: 0 };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0,
      height = 0;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio, 2);
      width = Math.round(r.width * dpr);
      height = Math.round(r.height * dpr);
      cv.width = width;
      cv.height = height;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = cv.getBoundingClientRect(),
        ratio = cv.width / rect.width;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      const next = Math.max(0.8, Math.min(1.4, zoom * Math.exp(-dy * 0.0015)));
      const k = next / zoom;
      const px = (e.clientX - rect.left) * ratio,
        py = (e.clientY - rect.top) * ratio;
      pan = { x: px - (px - pan.x) * k, y: py - (py - pan.y) * k };
      zoom = next;
    };
    cv.addEventListener("wheel", wheel, { passive: false });
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const down = (e: PointerEvent) => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const a = [...pointers.values()];
      if (a.length === 2) {
        const p = a[0]!,
          q = a[1]!,
          d = Math.hypot(p.x - q.x, p.y - q.y);
        if (pinch) {
          const rect = cv.getBoundingClientRect(),
            r = cv.width / rect.width,
            next = Math.max(0.8, Math.min(1.4, (zoom * d) / pinch)),
            k = next / zoom,
            px = ((p.x + q.x) / 2 - rect.left) * r,
            py = ((p.y + q.y) / 2 - rect.top) * r;
          pan = { x: px - (px - pan.x) * k, y: py - (py - pan.y) * k };
          zoom = next;
        }
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinch = 0;
    };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      clock += dt;
      const g = game.current;
      if (g && g.status === "play" && !pauseRef.current) {
        acc += dt;
        const old = g.score;
        while (acc >= 1 / 120) {
          stepGame(g, input.current, 1 / 120);
          acc -= 1 / 120;
        }
        if (g.score > old) beep(g.power > 0 ? 740 : 620);
        if (g.status !== "play") finishRef.current(g);
      } else acc = 0;
      if (width && height)
        drawOrbit(c, g ?? preview, width, height, sky, still ? 0 : clock, zoom, pan, still);
      ui += dt;
      if (g && ui > 0.1) {
        ui = 0;
        setHud({
          score: g.score,
          lives: g.lives,
          time: Math.ceil(g.time),
          progress: Math.min(100, Math.round((g.distance / g.end) * 100)),
          event: g.eventTime > 0 ? g.event : "",
          power: Math.ceil(g.power),
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = (e: KeyboardEvent, on: boolean) => {
      if (e.target instanceof HTMLElement && e.target.closest("button,input,a")) return;
      const k = e.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w"].includes(k)) {
        e.preventDefault();
        if (k === "arrowleft" || k === "a") input.current.left = on;
        if (k === "arrowright" || k === "d") input.current.right = on;
        if (k === "arrowup" || k === " " || k === "w") input.current.jump = on;
      }
    };
    const kd = (e: KeyboardEvent) => key(e, true),
      ku = (e: KeyboardEvent) => key(e, false);
    const blur = () => {
      input.current = { left: false, right: false, jump: false };
      if (game.current?.status === "play") {
        pauseRef.current = true;
        setPaused(true);
      }
    };
    const visibility = () => {
      if (document.hidden) blur();
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv.removeEventListener("wheel", wheel);
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [day, beep]);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  const answer = (name: string) => {
    if (!result) return;
    const cleaned = cleanName(name) ?? "";
    saveName(cleaned);
    setAsking(false);
    submit(result, cleaned);
  };
  const share = async () => {
    if (!result) return;
    const text = `I scored ${result.score} in Orbit Oven! Can you deliver more star pastries?`;
    try {
      if (navigator.share)
        await navigator.share({ title: "Orbit Oven", text, url: location.origin });
      else {
        await navigator.clipboard.writeText(`${text} ${location.origin}`);
        setShared(true);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setShared(false);
    }
  };
  const control = (key: keyof Input, on: boolean) => {
    input.current[key] = on;
    if (on && key === "jump") beep(360);
  };
  const sendState = asking
    ? "asking"
    : send.isSuccess
      ? "sent"
      : send.isError
        ? send.error instanceof DayClosedError
          ? "closed"
          : "failed"
        : "sending";
  return (
    <main className="orbit-page">
      <div className="orbit-shell">
        <header className="orbit-header">
          <div>
            <p className="orbit-eyebrow">Freshly baked in space</p>
            <h1>
              Orbit <span>Oven</span>
              <span className="orbit-title-star" aria-hidden="true">
                ✦
              </span>
            </h1>
          </div>
          <div className="orbit-daily">
            <span className="orbit-live" />
            Today's mission<span>{formatDay(day)}</span>
          </div>
        </header>
        <section
          className={`orbit-stage ${mode === "ready" ? "orbit-ready" : ""}`}
          aria-label="Orbit Oven platformer"
        >
          <img
            src={art.url}
            alt=""
            width={1792}
            height={1008}
            fetchPriority="high"
            className="orbit-backdrop"
          />
          <canvas
            ref={canvas}
            className="orbit-canvas"
            aria-label="Space bakery game. Use arrow keys or A and D to move; Space, W or Up to jump."
            data-testid="orbit-canvas"
          />
          <div className="orbit-hud">
            <div className="orbit-hearts" aria-label={`${hud.lives} hearts remaining`}>
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  size={19}
                  fill={i < hud.lives ? "currentColor" : "none"}
                  className={i < hud.lives ? "" : "opacity-30"}
                />
              ))}
            </div>
            <div className="orbit-score">
              <Star size={16} fill="currentColor" />
              <span data-testid="orbit-score">{hud.score.toLocaleString()}</span>
            </div>
            <div className="orbit-time">
              {Math.floor(hud.time / 60)}:{String(hud.time % 60).padStart(2, "0")}
            </div>
            <button
              className="orbit-icon"
              aria-label={muted ? "Turn sound on" : "Turn sound off"}
              onClick={() => {
                muteRef.current = !muted;
                setMuted(!muted);
              }}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            {mode === "play" ? (
              <button
                className="orbit-icon"
                aria-label={paused ? "Resume game" : "Pause game"}
                onClick={togglePause}
              >
                {paused ? <Play size={18} /> : <Pause size={18} />}
              </button>
            ) : null}
          </div>
          {mode === "play" ? (
            <>
              <div className="orbit-progress" aria-label={`Delivery progress ${hud.progress}%`}>
                <div style={{ width: `${hud.progress}%` }} />
              </div>
              {hud.event ? (
                <p className="orbit-event" role="status">
                  {hud.event}
                </p>
              ) : null}
              {hud.power > 0 ? <p className="orbit-power">Espresso boost · {hud.power}s</p> : null}
            </>
          ) : null}
          {mode === "ready" ? (
            <div className="orbit-intro">
              <span className="orbit-pill">A little chef. A giant leap.</span>
              <h2>
                One small step.
                <br />
                <span>One sweet mission.</span>
              </h2>
              <p>
                Hop across cosmic cakes, collect star pastries,
                <br className="hidden sm:block" /> and get our space chef to the rocket.
              </p>
              <button className="orbit-primary" onClick={start}>
                <Rocket size={19} />
                Let's bake off <ArrowRight size={18} />
              </button>
              <div className="orbit-intro-note">
                <span>3 hearts</span>
                <span>180 seconds</span>
                <span>New course daily</span>
              </div>
            </div>
          ) : null}
          {paused && mode === "play" ? (
            <div className="orbit-pause">
              <h2>Taking a breather</h2>
              <p>Your mission is paused.</p>
              <button className="orbit-primary" onClick={togglePause}>
                <Play size={18} />
                Keep baking
              </button>
            </div>
          ) : null}
          {mode === "result" && result ? (
            <div className="orbit-result">
              <div className="orbit-result-inner">
                <p className="orbit-eyebrow">
                  {result.won ? "Fresh delivery, chef!" : "A delicious attempt"}
                </p>
                <h2>{result.won ? "Mission complete!" : "Next batch, better."}</h2>
                <div className="orbit-result-score">
                  {result.score.toLocaleString()}
                  <span>points · {result.collected} star pastries</span>
                </div>
                <div className="orbit-result-actions">
                  <button className="orbit-primary" onClick={start}>
                    <RotateCcw size={17} />
                    Bake again
                  </button>
                  <button className="orbit-secondary" onClick={() => void share()}>
                    {shared ? "Score copied" : "Share score"}
                  </button>
                </div>
                {asking ? <NamePrompt onAnswer={answer} /> : null}
                <Leaderboard
                  game="orbit"
                  run={result}
                  sendState={sendState}
                  onRetry={() => submit(result, readName() ?? "")}
                />
              </div>
            </div>
          ) : null}
        </section>
        <footer className="orbit-controls">
          <div className="orbit-move">
            {(["left", "right"] as const).map((k) => (
              <button
                key={k}
                aria-label={k === "left" ? "Move left" : "Move right"}
                className="orbit-control"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  control(k, true);
                }}
                onPointerUp={() => control(k, false)}
                onPointerCancel={() => control(k, false)}
                onLostPointerCapture={() => control(k, false)}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") control(k, true);
                }}
                onKeyUp={() => control(k, false)}
              >
                {k === "left" ? <ArrowLeft /> : <ArrowRight />}
              </button>
            ))}
          </div>
          <p>
            <span>Made of stardust & sugar</span>
            <br />← → / A D to move · Space to jump
          </p>
          <button
            aria-label="Jump"
            className="orbit-control orbit-jump"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              control("jump", true);
            }}
            onPointerUp={() => control("jump", false)}
            onPointerCancel={() => control("jump", false)}
            onLostPointerCapture={() => control("jump", false)}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") control("jump", true);
            }}
            onKeyUp={() => control("jump", false)}
          >
            <ArrowUp />
            <span>Jump</span>
          </button>
        </footer>
      </div>
      <p className="orbit-bottom">Same universe today. A whole new adventure tomorrow.</p>
    </main>
  );
}
