import { getCookie, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { advanceStory, FRESH_STORY, type StorySave } from "./orbit-story";
import type { Level } from "./orbit-course";

const COOKIE = "orbit-story-v1";
async function owner(create: boolean) {
  setResponseHeader("Cache-Control", "private, no-store");
  let token = getCookie(COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) throw new Error("Open the story map before saving a stage.");
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
    setCookie(COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: 31536000,
    });
  }
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, "0")).join("");
}
export async function readStorySave(): Promise<StorySave> {
  const key = await owner(true);
  const { data, error } = await supabaseAdmin
    .from("orbit_story_saves")
    .select("easy,medium,hard")
    .eq("token_hash", key)
    .maybeSingle();
  if (error) throw new Error("Your story save could not be loaded. Try again.");
  if (data) return data;
  const { error: insertError } = await supabaseAdmin
    .from("orbit_story_saves")
    .upsert({ token_hash: key }, { onConflict: "token_hash", ignoreDuplicates: true });
  if (insertError) throw new Error("Your story save could not be opened. Try again.");
  return { ...FRESH_STORY };
}
export async function completeStoryStage(level: Level, completed: number): Promise<StorySave> {
  const key = await owner(false);
  const { data, error } = await supabaseAdmin
    .from("orbit_story_saves")
    .select("easy,medium,hard")
    .eq("token_hash", key)
    .single();
  if (error || !data) throw new Error("Your story save could not be found. Reopen the map.");
  const next = advanceStory(completed, data[level]);
  if (completed > data[level]) throw new Error("Finish the unlocked stages first.");
  const progress: Partial<StorySave> = { [level]: next };
  const { error: updateError } = await supabaseAdmin
    .from("orbit_story_saves")
    .update(progress)
    .eq("token_hash", key)
    .eq(level, data[level]);
  if (updateError) throw new Error("Your progress could not be saved. Try again.");
  return { ...data, [level]: next };
}
