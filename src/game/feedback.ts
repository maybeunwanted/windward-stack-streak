/** Sounds and vibration. Browsers allow both only after the player has tapped. */
import type { DropResult } from "./rules";

let audio: AudioContext | null = null;

/** Call from a tap or key press: phones keep sound off until then. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    // No sound on this device; the game plays on without it.
  }
}

function tone(
  frequency: number,
  seconds: number,
  type: OscillatorType,
  volume: number,
  slide?: number,
) {
  if (!audio) return;
  const start = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slide) oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

/** A perfect drop rings one semitone higher for each step of the streak. */
export function playDrop(result: DropResult, streak: number) {
  if (result.kind === "miss") {
    tone(150, 0.3, "sine", 0.14, 0.35);
  } else if (result.kind === "perfect") {
    tone(392 * 2 ** (Math.min(streak, 12) / 12), 0.22, "triangle", 0.14);
    if (result.gold) tone(1046, 0.35, "triangle", 0.1);
  } else {
    tone(180, 0.14, "sine", 0.14, 0.5);
  }
}

export function playGameOver() {
  tone(330, 0.7, "sawtooth", 0.06, 0.35);
  try {
    navigator.vibrate?.([40, 60, 40]);
  } catch {
    // Vibration is optional.
  }
}
