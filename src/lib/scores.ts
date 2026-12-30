import { queryOptions } from "@tanstack/react-query";

import type { Level } from "@/lib/orbit-course";
import { supabase } from "@/integrations/supabase/client";

export const NAME_MAX = 12;
export const BOARD_SIZE = 20;

export interface NewScore {
  /** Made once per run, so sending the same run twice cannot add it twice. */
  id: string;
  playerName: string;
  score: number;
  playDate: string;
}

/** A new uuid. randomUUID exists only on secure pages; a phone on a local network is not one. */
export function newRunId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte, i) => {
    const value = i === 6 ? (byte & 0x0f) | 0x40 : i === 8 ? (byte & 0x3f) | 0x80 : byte;
    return value.toString(16).padStart(2, "0");
  }).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** Trims a typed name to what the table accepts; an empty name means anonymous. */
export function cleanName(raw: string): string | null {
  const name = Array.from(raw.replace(/\s+/g, " ").trim()).slice(0, NAME_MAX).join("").trim();
  return name === "" ? null : name;
}

/** Raised when the run's day has closed and the board no longer takes it. */
export class DayClosedError extends Error {}

export async function postScore({ id, playerName, score, playDate }: NewScore): Promise<void> {
  // No .select(): a score outside the top 20 is saved but cannot be read back.
  const { error } = await supabase
    .from("scores")
    .insert({ id, player_name: cleanName(playerName), score, play_date: playDate });
  if (!error || error.code === "23505") return;
  if (error.code === "42501") throw new DayClosedError(error.message);
  throw new Error(error.message);
}

export const topScoresQuery = (playDate: string) =>
  queryOptions({
    queryKey: ["top-scores", playDate],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("scores")
        .select("id, player_name, score")
        .eq("play_date", playDate)
        .order("score", { ascending: false })
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(BOARD_SIZE)
        .abortSignal(signal);
      if (error) throw new Error(error.message);
      return data;
    },
    networkMode: "always",
    retry: 1,
  });

/** Separate competition: old stacking scores never enter the platformer's board. */
export async function postOrbitScore({
  id,
  playerName,
  score,
  playDate,
  level,
}: NewScore & { level: Level }): Promise<void> {
  const { error } = await supabase.from("orbit_scores").insert({
    id,
    player_name: cleanName(playerName),
    score,
    play_date: playDate,
    level,
  });
  if (!error || error.code === "23505") return;
  if (error.code === "42501") throw new DayClosedError(error.message);
  throw new Error(error.message);
}

/** Each level has its own top 20, because their points and enemies differ. */
export const orbitScoresQuery = (playDate: string, level: Level) =>
  queryOptions({
    queryKey: ["orbit-scores", playDate, level],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("orbit_scores")
        .select("id, player_name, score")
        .eq("play_date", playDate)
        .eq("level", level)
        .order("score", { ascending: false })
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(BOARD_SIZE)
        .abortSignal(signal);
      if (error) throw new Error(error.message);
      return data;
    },
    networkMode: "always",
    retry: 1,
  });
