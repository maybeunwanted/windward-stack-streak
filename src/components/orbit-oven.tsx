import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Hammer,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import sky from "@/assets/orbit/candy_sky.webp.asset.json";
import blossom from "@/assets/orbit/sugar_blossom.webp.asset.json";
import card from "@/assets/orbit/recipe_card.webp.asset.json";
import heart from "@/assets/orbit/heart.webp.asset.json";
import star from "@/assets/orbit/star_pastry.webp.asset.json";
import { loadOrbitArt, wearSuit } from "@/lib/orbit-art";
import { createOrbitPainter } from "@/lib/orbit-draw";
import {
  CARDS_PER_STAGE,
  LEVELS,
  STAGES,
  twistFor,
  type Course,
  type Level,
} from "@/lib/orbit-course";
import {
  newGame,
  nextStage,
  playCourse,
  stepGame,
  STAGE_SECONDS,
  type CueKind,
  type Game,
  type Input,
} from "@/lib/orbit-game";
import { createRecorder, ghostAt, type Ghost } from "@/lib/orbit-ghost";
import {
  addRun,
  readGhost,
  readProgress,
  saveGhost,
  saveProgress,
  FRESH,
  type LookId,
  type Progress,
} from "@/lib/orbit-progress";
import { createOrbitSound, type SoundName } from "@/lib/orbit-sound";
import { formatDay, utcDay } from "@/lib/daily";
import { usePortraits } from "@/hooks/use-portraits";
import { Leaderboard } from "./leaderboard";
import { NamePrompt } from "./name-prompt";
import { LevelPicker } from "./orbit-levels";
import { PausePanel, ResultPanel, StagePanel } from "./orbit-panels";
import { SuitPicker } from "./orbit-suits";
import { readName, saveName } from "@/lib/player-name";
import { cleanName, newRunId, postOrbitScore, DayClosedError } from "@/lib/scores";

/** A world from the stage builder. It plays by the same rules, but never reaches a leaderboard. */
export interface BuiltWorld {
  name: string;
  level: Level;
  stages: { name: string; course: () => Course }[];
  /** The stage to start on, from 1. */
  from: number;
  onExit: () => void;
}

interface Result {
  id: string;
  score: number;
  playDate: string;
  won: boolean;
  level: Level;
  stage: number;
  stages: number;
  collected: number;
  pastries: number;
  cards: number;
  unlocked: string[];
}

const noInput = (): Input => ({ left: false, right: false, jump: false, shoot: false });
const KEYS: Record<string, keyof Input> = {
  arrowleft: "left",
  a: "left",
  arrowright: "right",
  d: "right",
  arrowup: "jump",
  w: "jump",
  " ": "jump",
  f: "shoot",
  z: "shoot",
  shift: "shoot",
};
/** What each happening sounds like, and how long a phone buzzes for it. */
const FEEDBACK: Partial<Record<CueKind, [sound: SoundName, buzz: number]>> = {
  jump: ["jump", 0],
  flip: ["flip", 8],
  pastry: ["pastry", 10],
  espresso: ["espresso", 25],
  blossom: ["espresso", 25],
  card: ["card", 30],
  stomp: ["stomp", 25],
  shoot: ["shoot", 0],
  spring: ["spring", 10],
  crumble: ["crumble", 0],
  hurt: ["hurt", 50],
  disarmed: ["hurt", 50],
  bossHit: ["bossHit", 30],
  bossDown: ["won", 60],
};

/** A light buzz on phones that support it. */
function buzz(milliseconds: number) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate?.(milliseconds);
}

const readHud = (g: Game) => ({
  stage: g.stage,
  stages: g.stages,
  score: g.score,
  lives: g.lives,
  maxLives: g.maxLives,
  time: Math.ceil(g.time),
  progress: Math.min(100, Math.round((g.distance / g.end) * 100)),
  event: g.eventTime > 0 ? g.event : "",
  power: Math.ceil(g.power),
  armed: g.armed,
  cards: g.stageCards,
  boss: g.boss?.awake && g.boss.alive ? Math.round((g.boss.hp / g.boss.maxHp) * 100) : null,
});

export function OrbitOven({ serverTime, world }: { serverTime: number; world?: BuiltWorld }) {
  const [offset] = useState(() => serverTime - Date.now());
  const today = useCallback(() => utcDay(Date.now() + offset), [offset]);
  const [day, setDay] = useState(() => utcDay(serverTime));
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<Game | null>(null);
  const input = useRef<Input>(noInput());
  const [mode, setMode] = useState<"ready" | "play" | "cleared" | "result">("ready");
  const [hud, setHud] = useState<ReturnType<typeof readHud>>({
    stage: 1,
    stages: STAGES.length,
    score: 0,
    lives: 3,
    maxLives: 3,
    time: STAGE_SECONDS,
    progress: 0,
    event: "",
    power: 0,
    armed: false,
    cards: 0,
    boss: null,
  });
  const twist = twistFor(day);
  // Fresh until the page has loaded: the server can't know what this device has unlocked.
  const [progress, setProgress] = useState(FRESH);
  const progressRef = useRef(progress);
  const keep = useCallback((next: Progress) => {
    progressRef.current = next;
    setProgress(next);
  }, []);
  useEffect(() => keep(readProgress()), [keep]);
  const portraits = usePortraits(progress.look);
  const recorder = useRef<ReturnType<typeof createRecorder> | null>(null);
  const ghost = useRef<Ghost | null>(null);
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
      mutateScore({
        id: run.id,
        score: run.score,
        playDate: run.playDate,
        playerName: name,
        level: run.level,
      }),
    [mutateScore],
  );
  const finishRef = useRef<(g: Game) => void>(() => {});
  useEffect(() => {
    finishRef.current = (g) => {
      const run = {
        id: newRunId(),
        score: g.score,
        playDate: g.day,
        won: g.status === "won",
        level: g.level,
        collected: g.collected,
        stage: g.stage,
        stages: g.stages,
        pastries: g.pastries,
        cards: g.cards,
      };
      setMode("result");
      input.current = noInput();
      if (world) {
        setResult({ ...run, unlocked: [] });
        return;
      }
      const { progress: next, unlocked } = addRun(progressRef.current, {
        cards: g.cards,
        stage: g.stage,
        beatBoss: g.boss?.alive === false,
      });
      keep(next);
      saveProgress(next);
      if (recorder.current) saveGhost(recorder.current.finish(g.score), g.level);
      const r = { ...run, unlocked };
      setResult(r);
      const name = readName();
      if (name === null) setAsking(true);
      else submit(r, name);
    };
  }, [submit, keep, world]);
  const play = useCallback(
    (name: SoundName) => {
      if (!muteRef.current) sound.play(name);
    },
    [sound],
  );
  const begin = (g: Game) => {
    game.current = g;
    input.current = noInput();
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
    if (world) {
      const course = world.stages[world.from - 1]?.course();
      if (!course) return;
      const { level, stages, from } = world;
      begin(
        playCourse(course, { day: "", twist: null, level, stage: from, stages: stages.length }),
      );
      return;
    }
    const d = today();
    setDay(d);
    recorder.current = createRecorder(d);
    const { level } = progressRef.current;
    ghost.current = readGhost(d, level);
    begin(newGame(d, 1, twistFor(d).id, level));
  };
  /** Back to the start screen, to change suits. */
  const goHome = () => {
    if (world) {
      world.onExit();
      return;
    }
    if (asking && result) {
      saveName("");
      submit(result, "");
    }
    setAsking(false);
    setResult(null);
    setShared(false);
    game.current = null;
    setHud(readHud(newGame(day)));
    setMode("ready");
  };
  const choose = (change: { look: LookId } | { level: Level }) => {
    const next = { ...progressRef.current, ...change };
    keep(next);
    saveProgress(next);
  };
  const advance = () => {
    const g = game.current;
    if (g?.status !== "cleared") return;
    const built = world?.stages[g.stage];
    begin(nextStage(g, built && { course: built.course(), name: built.name }));
  };
  const comingUp = () => {
    const built = world?.stages[hud.stage];
    if (built)
      return {
        name: built.name,
        brief: `Next up in ${world?.name}.`,
        boss: built.course().boss !== null,
      };
    const stage = STAGES[hud.stage];
    return {
      name: stage?.name ?? "",
      brief: stage?.brief ?? "",
      boss: hud.stage + 1 === STAGES.length,
    };
  };
  // A test from the builder skips the start screen.
  const startRef = useRef(start);
  startRef.current = start;
  const testing = Boolean(world);
  useEffect(() => {
    if (testing && ready) startRef.current();
  }, [testing, ready]);
  const togglePause = () => {
    pauseRef.current = !pauseRef.current;
    setPaused(pauseRef.current);
    input.current = noInput();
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
    // Nothing behind the words on the start screen but cake and sky.
    preview.treats = [];
    preview.enemies = [];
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
    const down = (e: globalThis.PointerEvent) => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const move = (e: globalThis.PointerEvent) => {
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
    const up = (e: globalThis.PointerEvent) => {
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
        while (acc >= 1 / 120) {
          stepGame(g, input.current, 1 / 120);
          acc -= 1 / 120;
        }
        recorder.current?.track(g);
        // Read afresh: the steps above may have ended the stage.
        const status = g.status as Game["status"];
        if (status === "cleared") {
          play("won");
          input.current = noInput();
          setHud(readHud(g));
          setMode("cleared");
        } else if (status !== "play") {
          play(status === "won" ? "won" : "over");
          finishRef.current(g);
        }
      } else acc = 0;
      const cues = g?.cues.splice(0) ?? [];
      for (const kind of new Set(cues.map((q) => q.kind))) {
        const [name, length] = FEEDBACK[kind] ?? [];
        if (name) play(name);
        if (length) buzz(length);
      }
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
          cues,
          ghost: g?.status === "play" ? ghostAt(ghost.current, g) : null,
        });
      ui += dt;
      if (g && ui > 0.1) {
        ui = 0;
        setHud(readHud(g));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = (e: globalThis.KeyboardEvent, on: boolean) => {
      if (e.target instanceof HTMLElement && e.target.closest("button,input,a")) return;
      const action = KEYS[e.key.toLowerCase()];
      if (!action) return;
      e.preventDefault();
      input.current[action] = on;
    };
    const kd = (e: globalThis.KeyboardEvent) => key(e, true),
      ku = (e: globalThis.KeyboardEvent) => key(e, false);
    const blur = () => {
      input.current = noInput();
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
  useEffect(() => {
    const art = loadOrbitArt();
    let current = true;
    void art.ready.then(() => {
      if (current) wearSuit(art, progress.look);
    });
    return () => {
      current = false;
    };
  }, [progress.look]);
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
      ? `I finished all ${result.stages} stages of Orbit Oven on ${LEVELS[result.level].name.toLowerCase()} with ${result.score} points! Can you beat that?`
      : `I reached stage ${result.stage} of Orbit Oven on ${LEVELS[result.level].name.toLowerCase()} with ${result.score} points! Can you get further?`;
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
  /** An on-screen button acts for as long as it is held. */
  const hold = (key: keyof Input) => {
    const set = (on: boolean) => {
      input.current[key] = on;
    };
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      },
      onPointerUp: () => set(false),
      onPointerCancel: () => set(false),
      onLostPointerCapture: () => set(false),
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.key === " " || e.key === "Enter") set(true);
      },
      onKeyUp: () => set(false),
    };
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
            {world ? "Test play" : "Today's mission"}
            <span>{world ? world.name : formatDay(day)}</span>
          </div>
        </header>
        <section
          className={`orbit-stage ${mode === "ready" && !world ? "orbit-ready" : ""}`}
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
            aria-label="Space bakery game. Use arrow keys or A and D to move; Space, W or Up to jump, and again in mid-air for a double jump; F, Z or Shift to shoot."
            data-testid="orbit-canvas"
          />
          <div className="orbit-hud">
            <div className="orbit-hearts" role="img" aria-label={`${hud.lives} hearts remaining`}>
              {Array.from({ length: hud.maxLives }, (_, i) => (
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
            {world ? (
              <button className="orbit-icon" aria-label="Back to builder" onClick={world.onExit}>
                <Hammer size={18} />
              </button>
            ) : null}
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
                  Stage {hud.stage}/{hud.stages}
                </span>
                {hud.boss === null ? (
                  <div role="img" aria-label={`Delivery progress ${hud.progress}%`}>
                    <div style={{ width: `${hud.progress}%` }} />
                  </div>
                ) : (
                  <div
                    className="orbit-boss"
                    role="img"
                    aria-label={`Toastmaster health ${hud.boss}%`}
                  >
                    <div style={{ width: `${hud.boss}%` }} />
                  </div>
                )}
                <span
                  className="orbit-cards"
                  role="img"
                  aria-label={`${hud.cards} of ${CARDS_PER_STAGE} recipe cards`}
                >
                  <img src={card.url} alt="" width={131} height={160} />
                  {hud.cards}/{CARDS_PER_STAGE}
                </span>
              </div>
              {hud.event ? (
                <p className="orbit-event" role="status">
                  {hud.event}
                </p>
              ) : null}
              {hud.power > 0 ? <p className="orbit-power">Espresso boost · {hud.power}s</p> : null}
            </>
          ) : null}
          {mode === "ready" && !world ? (
            <>
              <img
                src={portraits.hello}
                alt="A little astronaut chef in a mint spacesuit, waving hello"
                width={384}
                height={640}
                className="orbit-hello"
              />
              <div className="orbit-intro">
                <h2>One small step. One sweet mission.</h2>
                <p>
                  Five stages, secret recipe cards up high, and a boss guarding the last rocket.
                </p>
                <p className="orbit-twist">
                  <strong>Today's twist: {twist.name}</strong>
                  {twist.brief}
                </p>
                <LevelPicker level={progress.level} onPick={(level) => choose({ level })} />
                <button className="orbit-primary" onClick={start} disabled={!ready}>
                  {ready ? "Let's bake off" : "Warming the oven"}
                  {ready ? <ArrowRight size={20} /> : null}
                </button>
                <SuitPicker progress={progress} onPick={(look) => choose({ look })} />
                <p className="orbit-turn">Turn your phone sideways to see further ahead.</p>
              </div>
            </>
          ) : null}
          {mode === "cleared" ? (
            <StagePanel
              stage={hud.stage}
              score={hud.score}
              lives={hud.lives}
              maxLives={hud.maxLives}
              cards={hud.cards}
              next={comingUp()}
              onNext={advance}
            />
          ) : null}
          {paused && mode === "play" ? (
            <PausePanel
              stage={hud.stage}
              stages={hud.stages}
              score={hud.score}
              lives={hud.lives}
              progress={hud.progress}
              portrait={portraits.hello}
              onResume={togglePause}
            />
          ) : null}
          {mode === "result" && result ? (
            <ResultPanel
              won={result.won}
              stage={result.stage}
              stages={result.stages}
              built={testing}
              score={result.score}
              collected={result.collected}
              pastries={result.pastries}
              cards={result.cards}
              unlocked={result.unlocked}
              portrait={result.won ? portraits.cheer : portraits.oops}
              shared={shared}
              onReplay={start}
              onHome={goHome}
              onShare={() => void share()}
            >
              {asking ? <NamePrompt onAnswer={answer} /> : null}
              {world ? null : (
                <Leaderboard
                  level={result.level}
                  run={result}
                  sendState={sendState}
                  onRetry={() => submit(result, readName() ?? "")}
                />
              )}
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
                {...hold(k)}
              >
                {k === "left" ? <ArrowLeft /> : <ArrowRight />}
              </button>
            ))}
          </div>
          <p>
            Arrow keys or A and D to move. Space to jump, twice for a double jump. F, Z or Shift to
            shoot.
          </p>
          <div className="orbit-move">
            <button
              aria-label={hud.armed ? "Shoot" : "Shoot. Find a sugar blossom first"}
              className="orbit-control orbit-shoot"
              data-armed={hud.armed}
              {...hold("shoot")}
            >
              <img src={blossom.url} alt="" width={126} height={160} draggable={false} />
            </button>
            <button aria-label="Jump" className="orbit-control orbit-jump" {...hold("jump")}>
              <ArrowUp />
              <span>Jump</span>
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
