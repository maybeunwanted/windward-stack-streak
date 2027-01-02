import type { Input } from "./orbit-game";

/** The parts of a browser Gamepad this game reads, so tests can make one up. */
export interface Pad {
  mapping: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}
export interface PadState extends Input {
  interact: boolean;
  up: boolean;
  down: boolean;
  pause: boolean;
  confirm: boolean;
  back: boolean;
}

/**
 * Reads a console controller in the browser's standard layout, where buttons are numbered by
 * position: 0 is the lowest of the four on the right. Other layouts could fire the wrong action,
 * so they are ignored.
 */
export function readPad(pad: Pad | null): PadState {
  const has = (i: number) => {
    const button = pad?.mapping === "standard" ? pad.buttons[i] : undefined;
    return Boolean(button?.pressed) || (button?.value ?? 0) > 0.5;
  };
  const stick = (i: number) => (pad?.mapping === "standard" ? (pad.axes[i] ?? 0) : 0);
  return {
    left: has(14) || stick(0) < -0.35,
    right: has(15) || stick(0) > 0.35,
    up: has(12) || stick(1) < -0.55,
    down: has(13) || stick(1) > 0.55,
    jump: has(0),
    shoot: has(2) || has(7),
    interact: has(1) || has(13),
    pause: has(9),
    confirm: has(0),
    back: has(1),
  };
}

/** The first controller in use. Some embedded pages may not ask for one. */
export function currentPad(): Pad | null {
  try {
    return navigator.getGamepads().find((p) => p?.mapping === "standard") ?? null;
  } catch {
    return null;
  }
}

export const mergeInput = (a: Input, b: Input): Input => ({
  left: a.left || b.left,
  right: a.right || b.right,
  jump: a.jump || b.jump,
  shoot: a.shoot || b.shoot,
  interact: Boolean(a.interact || b.interact),
});

export type Way = "left" | "right" | "up" | "down";
const panelOf = (stage: HTMLElement) =>
  stage.querySelector<HTMLElement>(".orbit-overlay") ??
  stage.querySelector<HTMLElement>(".orbit-intro");
const buttonsOf = (panel: HTMLElement) =>
  [...panel.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")].filter(
    (b) => b.getClientRects().length > 0,
  );

/** Moves the focus to the nearest button that way in the front panel. */
export function moveFocus(stage: HTMLElement, way: Way) {
  const panel = panelOf(stage);
  if (!panel) return;
  const buttons = buttonsOf(panel);
  const from = buttons.find((b) => b === document.activeElement);
  const middle = (b: Element) => {
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  let goal = panel.querySelector<HTMLButtonElement>(".orbit-primary:not(:disabled)") ?? buttons[0];
  if (from) {
    const a = middle(from);
    const flat = way === "left" || way === "right";
    const sign = way === "left" || way === "up" ? -1 : 1;
    let least = Infinity;
    goal = from;
    for (const b of buttons) {
      const to = middle(b);
      const ahead = (flat ? to.x - a.x : to.y - a.y) * sign;
      const aside = Math.abs(flat ? to.y - a.y : to.x - a.x);
      if (b === from || ahead < 6) continue;
      if (ahead + aside * 2 < least) {
        least = ahead + aside * 2;
        goal = b;
      }
    }
  }
  const ring: FocusOptions & { focusVisible: boolean } = { focusVisible: true };
  goal?.focus(ring);
}
/** Presses the button in focus, or the main one of the front panel. */
export function pressFocused(stage: HTMLElement) {
  const panel = panelOf(stage);
  if (!panel) return;
  const chosen = buttonsOf(panel).find((b) => b === document.activeElement);
  (chosen ?? panel.querySelector<HTMLButtonElement>(".orbit-primary:not(:disabled)"))?.click();
}
export function pressBack(stage: HTMLElement) {
  panelOf(stage)?.querySelector<HTMLButtonElement>("button[data-back]")?.click();
}
