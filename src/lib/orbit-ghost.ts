import { STAGE_SECONDS, type Game } from "./orbit-game";

/** The player's best run of one day: for each stage, x and y in turn, ten times a second. */
export interface Ghost {
  day: string;
  score: number;
  stages: number[][];
}
const RATE = 10;

export function createRecorder(day: string) {
  const stages: number[][] = [];
  return {
    /** Call after the game has moved. It only reads the game. */
    track(g: Game) {
      const path = (stages[g.stage - 1] ??= []);
      while (path.length / 2 <= (STAGE_SECONDS - g.time) * RATE)
        // While the chef is in a pantry, the ghost waits at its door.
        path.push(Math.round(g.room?.x ?? g.x), Math.round(g.room?.y ?? g.y));
    },
    finish: (score: number): Ghost => ({ day, score, stages }),
  };
}

/** Where the ghost is at this moment of the stage, or null once it has left it. */
export function ghostAt(ghost: Ghost | null, g: Game) {
  const path = ghost?.day === g.day ? ghost.stages[g.stage - 1] : undefined;
  if (!path) return null;
  const moment = (STAGE_SECONDS - g.time) * RATE;
  const i = Math.floor(moment) * 2;
  const [x, y, nextX, nextY] = path.slice(i, i + 4);
  if (x === undefined || y === undefined || nextX === undefined || nextY === undefined) return null;
  const part = moment - Math.floor(moment);
  // A respawn is a jump cut, not a glide.
  const glide = Math.abs(nextX - x) < 80 && Math.abs(nextY - y) < 130 ? part : 0;
  return {
    x: x + (nextX - x) * glide,
    y: y + (nextY - y) * glide,
    vx: (nextX - x) * RATE,
    vy: (nextY - y) * RATE,
  };
}
