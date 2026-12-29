import { CARD, drawShareCard, readPalette } from "./draw";
import { bestScore } from "./best";
import { heightOf, type GameState } from "./rules";

/** "2026-12-29" to "29 Dec 2026", in UTC like the course itself. */
export function formatDay(dateKey: string, withYear = false): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${dateKey}T00:00:00Z`));
}

export function describeRun(state: GameState): string {
  const height = heightOf(state);
  return `${height} ${height === 1 ? "block" : "blocks"}, best streak ${state.bestStreak}`;
}

export const gameLink = () => `${window.location.origin}/`;

export const shareText = (state: GameState) =>
  `I scored ${state.score} in Stack Streak. Can you beat ${Math.max(bestScore(), state.score)}?`;

export async function renderShareCard(state: GameState): Promise<File> {
  const palette = readPalette(document.documentElement);
  // Canvas text does not wait for web fonts, so load the weights it uses first.
  await Promise.allSettled(
    [500, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${palette.font}`)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  drawShareCard(ctx, palette, state, {
    score: String(state.score),
    detail: describeRun(state),
    date: formatDay(state.dateKey, true),
    link: window.location.host,
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The card could not be drawn");
  return new File([blob], `stack-streak-${state.dateKey}.png`, { type: "image/png" });
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/** Opens the phone's share sheet, or copies the text and link where there is none. */
export async function shareRun(state: GameState, card: File | null): Promise<ShareOutcome> {
  const url = gameLink();
  const text = shareText(state);
  if (typeof navigator.share === "function") {
    // Some apps drop `url` when an image is attached, so the text carries it too.
    const withCard = card ? { files: [card], text: `${text} ${url}` } : null;
    const payload =
      withCard && navigator.canShare?.(withCard) ? withCard : { title: "Stack Streak", text, url };
    try {
      await navigator.share(payload);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
