import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import { bestScore, saveBest } from "./best";
import {
  advanceScene,
  createScene,
  drawGame,
  readPalette,
  sceneLanded,
  type Frame,
  type Scene,
} from "./draw";
import { playDrop, playGameOver, unlockSound } from "./feedback";
import { advance, createGame, tap as tapRules, utcDateKey, type GameState } from "./rules";

export interface Run {
  id: string;
  state: GameState;
  /** Best on this device before this run. */
  previousBest: number;
}

/** Time to watch the missed block fall before the result appears. */
const RESULT_DELAY = 0.8;

function newRunId(): string {
  // randomUUID exists only on secure pages; a phone on a local network is not one.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte, i) => {
    const value = i === 6 ? (byte & 0x0f) | 0x40 : i === 8 ? (byte & 0x3f) | 0x80 : byte;
    return value.toString(16).padStart(2, "0");
  }).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/**
 * Connects the rules to the screen: feeds them elapsed time and taps, and draws
 * the result on the canvas each frame. The returned state changes only when the
 * text around the canvas has something new to show.
 */
export function useGame(canvasRef: RefObject<HTMLCanvasElement | null>, now: () => number) {
  const [view, setView] = useState(() => createGame(utcDateKey(now())));
  const [run, setRun] = useState<Run | null>(null);
  const live = useRef(view);
  const scene = useRef<Scene | null>(null);

  const show = useCallback((next: GameState) => {
    live.current = next;
    setView(next);
  }, []);

  const tap = useCallback(() => {
    unlockSound();
    const next = tapRules(live.current);
    if (next !== live.current) show(next);
  }, [show]);

  const restart = useCallback(() => {
    scene.current = createScene();
    setRun(null);
    // "Play again" was the starting tap, so the new run is already moving.
    unlockSound();
    show(tapRules(createGame(utcDateKey(now()))));
  }, [now, show]);

  const finished = run !== null;
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    // The result covers the game, so stop drawing behind it.
    if (!canvas || !ctx || finished) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const effects = scene.current ?? createScene();
    scene.current = effects;
    const frame: Frame = { width: 0, height: 0, palette: readPalette(canvas), calm: false };
    let request = 0;
    let previous = performance.now();
    let overFor = 0;

    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 3);
      frame.width = canvas.clientWidth;
      frame.height = canvas.clientHeight;
      canvas.width = Math.round(frame.width * ratio);
      canvas.height = Math.round(frame.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    fit();

    const tick = (time: number) => {
      // A phone that was locked or switched away resumes where it stopped.
      const ms = Math.min(50, Math.max(0, time - previous));
      previous = time;
      frame.calm = motion.matches;

      if (live.current.phase === "ready") {
        const today = utcDateKey(now());
        if (live.current.dateKey !== today) show(createGame(today));
      }

      const before = live.current;
      const state = advance(before, ms);
      if (state.last !== before.last && state.last) {
        sceneLanded(effects, frame, state, state.last);
        playDrop(state.last, state.streak);
        show(state);
      } else if (state.wind !== before.wind) {
        show(state);
      } else {
        live.current = state;
      }

      advanceScene(effects, frame, state, ms / 1000);
      drawGame(ctx, effects, frame, state);

      if (state.phase === "over") {
        overFor += ms / 1000;
        if (overFor >= RESULT_DELAY) {
          const previousBest = bestScore();
          saveBest(state.score);
          playGameOver();
          setRun({ id: newRunId(), state, previousBest });
          return;
        }
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
    };
  }, [canvasRef, finished, now, show]);

  return { state: view, run, tap, restart };
}
