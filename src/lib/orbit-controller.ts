import type { Input } from "./orbit-game";
/** Standard mapping only; no vendor button symbols or copyrighted console artwork. */
export interface Pad { mapping: string; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] }
export function readPad(p: Pad | null): { input: Input; pause: boolean; confirm: boolean; back: boolean } {
  const has = (i: number) => Boolean(p?.buttons[i]?.pressed || (p?.buttons[i]?.value ?? 0) > 0.5);
  const axis = p?.axes[0] ?? 0;
  const supported = p?.mapping === "standard";
  return { input: { left: supported && (axis < -0.3 || has(14)), right: supported && (axis > 0.3 || has(15)), jump: supported && has(0), shoot: supported && (has(2) || has(7)), interact: supported && (has(1) || has(13)) }, pause: supported && has(9), confirm: supported && has(0), back: supported && has(1) };
}
export function mergeInput(a: Input, b: Input): Input {
  return { left: a.left || b.left, right: a.right || b.right, jump: a.jump || b.jump, shoot: a.shoot || b.shoot, interact: Boolean(a.interact || b.interact) };
}
