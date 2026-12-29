import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import sky from "@/assets/orbit/candy_sky.webp.asset.json";
import hello from "@/assets/orbit/chef_hello.webp.asset.json";
import heart from "@/assets/orbit/heart.webp.asset.json";
import star from "@/assets/orbit/star_pastry.webp.asset.json";
import { loadOrbitArt } from "@/lib/orbit-art";
import { createOrbitPainter } from "@/lib/orbit-draw";
import {
  newGame,
  nextStage,
  stepGame,
  STAGES,
  STAGE_SECONDS,
  type Game,
  type Input,
} from "@/lib/orbit-game";
import { createOrbitSound, type SoundName } from "@/lib/orbit-sound";
import { formatDay, utcDay } from "@/lib/daily";
import { Leaderboard } from "./leaderboard";
import { NamePrompt } from "./name-prompt";
import { PausePanel, ResultPanel, StagePanel } from "./orbit-panels";
import { readName, saveName } from "@/lib/player-name";
import { cleanName, newRunId, postOrbitScore, DayClosedError } from "@/lib/scores";

interface Result {
  id: string;
  score: number;
  playDate: string;
  won: boolean;
  stage: number;
  collected: number;
  pastries: number;
  lives: number;
}

/** A light buzz on phones that support it. */
function buzz(milliseconds: number) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate?.(milliseconds);
}

const readHud = (g: Game) => ({
  stage: g.stage,
  score: g.score,
  lives: g.lives,
  time: Math.ceil(g.time),
  progress: Math.min(100, Math.round((g.distance / g.end) * 100)),
  event: g.eventTime > 0 ? g.event : "",
  power: Math.ceil(g.power),
});

export function OrbitOven({ serverTime }: { serverTime: number }) {
  const [offset] = useState(() => serverTime - Date.now());
  const today = useCallback(() => utcDay(Date.now() + offset), [offset]);
  const [day, setDay] = useState(() => utcDay(serverTime));
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<Game | null>(null);
  const input = useRef<Input>({ left: false, right: false, jump: false });
  const [mode, setMode] = useState<"ready" | "play" | "cleared" | "result">("ready");
  const [hud, setHud] = useState({
    stage: 1,
    score: 0,
    lives: 3,
    time: STAGE_SECONDS,
    progress: 0,
    event: "",
    power: 0,
  });
  const [paused, setPaused] = useState(false),
    pauseRef = useRef(false);
  const [muted, setMuted] = useState(false),
    muteRef = useRef(false),
    [sound] = useState(createOrbitSound),
    [ready, setReady] = useState(false);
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
        stage: g.stage,
        pastries: g.pastries,
        lives: g.lives,
      };
      setResult(r);
      setMode("result");
      input.current = { left: false, right: false, jump: false };
      const name = readName();
      if (name === null) setAsking(true);
      else submit(r, name);
    };
  }, [submit]);
  const play = useCallback(
    (name: SoundName) => {
      if (!muteRef.current) sound.play(name);
    },
    [sound],
  );
  const begin = (g: Game) => {
    game.current = g;
    input.current = { left: false, right: false, jump: false };
    pauseRef.current = false;
    setPaused(false);
    setHud(readHud(g));
    setMode("play");
    play("start");
  };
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
    begin(newGame(d));
  };
  const advance = () => {
    if (game.current?.status === "cleared") begin(nextStage(game.current));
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
    const art = loadOrbitArt();
    let mounted = true;
    void art.ready.then(() => {
      if (mounted) setReady(true);
    });
    const paint = createOrbitPainter(c, art);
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
      height = 0,
      low = false;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio, 2);
      width = Math.round(r.width * dpr);
      height = Math.round(r.height * dpr);
      cv.width = width;
      cv.height = height;
      low = r.height < 480 && r.width > r.height * 1.4;
      zoom = 1;
      pan = { x: 0, y: 0 };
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
      if (!still && !pauseRef.current) clock += dt;
      const g = game.current;
      if (g && g.status === "play" && !pauseRef.current) {
        acc += dt;
        const { collected, power, lives, dunks } = g;
        while (acc >= 1 / 120) {
          stepGame(g, input.current, 1 / 120);
          acc -= 1 / 120;
        }
        // Read afresh: the steps above may have ended the stage.
        const status = g.status as Game["status"];
        if (status === "cleared") {
          play("won");
          input.current = { left: false, right: false, jump: false };
          setHud(readHud(g));
          setMode("cleared");
        } else if (status !== "play") {
          play(status === "won" ? "won" : "over");
          finishRef.current(g);
        } else if (g.lives < lives) {
          play("hurt");
          buzz(50);
        } else if (g.power > power) {
          play("espresso");
          buzz(25);
        } else if (g.dunks > dunks) {
          play("stomp");
          buzz(25);
        } else if (g.collected > collected) {
          play("pastry");
          buzz(10);
        }
      } else acc = 0;
      if (width && height)
        paint(g ?? preview, {
          width,
          height,
          clock,
          dt: pauseRef.current ? 0 : dt,
          zoom,
          pan,
          still,
          low,
          chefHidden: !g,
        });
      ui += dt;
      if (g && ui > 0.1) {
        ui = 0;
        setHud(readHud(g));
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
      mounted = false;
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
  }, [day, play]);
  useEffect(() => () => sound.close(), [sound]);
  const answer = (name: string) => {
    if (!result) return;
    const cleaned = cleanName(name) ?? "";
    saveName(cleaned);
    setAsking(false);
    submit(result, cleaned);
  };
  const share = async () => {
    if (!result) return;
    const text = result.won
      ? `I finished all ${STAGES.length} stages of Orbit Oven with ${result.score} points! Can you beat that?`
      : `I reached stage ${result.stage} of Orbit Oven with ${result.score} points! Can you get further?`;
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
    if (on && key === "jump" && mode === "play" && !paused) play("jump");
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
      <div className="orbit-shell" data-playing={mode === "play" && !paused}>
        <header className="orbit-header">
          <div>
            <h1>
              Orbit <span>Oven</span>
            </h1>
          </div>
          <div className="orbit-daily">
            Today's mission<span>{formatDay(day)}</span>
          </div>
        </header>
        <section
          className={`orbit-stage ${mode === "ready" ? "orbit-ready" : ""}`}
          aria-label="Orbit Oven platformer"
        >
          <img
            src={sky.url}
            alt=""
            width={3072}
            height={1024}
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
            <div className="orbit-hearts" role="img" aria-label={`${hud.lives} hearts remaining`}>
              {[0, 1, 2].map((i) => (
                <img
                  key={i}
                  src={heart.url}
                  alt=""
                  width={24}
                  height={24}
                  className={i < hud.lives ? "" : "orbit-heart-lost"}
                />
              ))}
            </div>
            <div className="orbit-score">
              <img src={star.url} alt="" width={24} height={24} />
              <span data-testid="orbit-score">{hud.score.toLocaleString("en")}</span>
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
              <div className="orbit-progress">
                <span>
                  Stage {hud.stage}/{STAGES.length}
                </span>
                <div role="img" aria-label={`Delivery progress ${hud.progress}%`}>
                  <div style={{ width: `${hud.progress}%` }} />
                </div>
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
            <>
              <img
                src={hello.url}
                alt="A little astronaut chef in a mint spacesuit, waving hello"
                width={384}
                height={640}
                className="orbit-hello"
              />
              <div className="orbit-intro">
                <h2>One small step. One sweet mission.</h2>
                <p>
                  Five stages of cosmic cakes, each with more trouble coming at you. Reach the
                  rocket!
                </p>
                <button className="orbit-primary" onClick={start} disabled={!ready}>
                  {ready ? "Let's bake off" : "Warming the oven"}
                  {ready ? <ArrowRight size={20} /> : null}
                </button>
                <p className="orbit-turn">Turn your phone sideways to see further ahead.</p>
              </div>
            </>
          ) : null}
          {mode === "cleared" ? (
            <StagePanel stage={hud.stage} score={hud.score} lives={hud.lives} onNext={advance} />
          ) : null}
          {paused && mode === "play" ? (
            <PausePanel
              stage={hud.stage}
              score={hud.score}
              lives={hud.lives}
              progress={hud.progress}
              onResume={togglePause}
            />
          ) : null}
          {mode === "result" && result ? (
            <ResultPanel
              won={result.won}
              stage={result.stage}
              score={result.score}
              collected={result.collected}
              pastries={result.pastries}
              lives={result.lives}
              shared={shared}
              onReplay={start}
              onShare={() => void share()}
            >
              {asking ? <NamePrompt onAnswer={answer} /> : null}
              <Leaderboard
                game="orbit"
                run={result}
                sendState={sendState}
                onRetry={() => submit(result, readName() ?? "")}
              />
            </ResultPanel>
          ) : null}
        </section>
        <footer className="orbit-controls" onContextMenu={(e) => e.preventDefault()}>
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
          <p>Arrow keys or A and D to move. Space to jump.</p>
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
    </main>
  );
}
