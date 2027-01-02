export type SoundName =
  | "start"
  | "jump"
  | "flip"
  | "pastry"
  | "espresso"
  | "card"
  | "shoot"
  | "spring"
  | "crumble"
  | "stomp"
  | "bossHit"
  | "hurt"
  | "won"
  | "over"
  | "checkpoint"
  | "secret"
  | "hint"
  | "warning";

/** Each sound is a short run of notes: pitch in hertz, start and length in seconds. */
const SOUNDS: Record<SoundName, { wave: OscillatorType; slide: number; notes: number[][] }> = {
  checkpoint: {
    wave: "sine",
    slide: 1,
    notes: [
      [620, 0, 0.13],
      [930, 0.08, 0.2],
      [1240, 0.18, 0.3],
    ],
  },
  secret: {
    wave: "triangle",
    slide: 1,
    notes: [
      [587, 0, 0.12],
      [740, 0.1, 0.12],
      [1109, 0.23, 0.35],
    ],
  },
  hint: {
    wave: "sine",
    slide: 1.3,
    notes: [
      [1400, 0, 0.1],
      [1800, 0.1, 0.12],
    ],
  },
  warning: {
    wave: "triangle",
    slide: 0.8,
    notes: [
      [660, 0, 0.08],
      [660, 0.14, 0.08],
      [660, 0.28, 0.08],
    ],
  },
  start: {
    wave: "sine",
    slide: 1.2,
    notes: [
      [440, 0, 0.16],
      [660, 0.09, 0.2],
    ],
  },
  jump: { wave: "sine", slide: 1.7, notes: [[330, 0, 0.13]] },
  flip: {
    wave: "sine",
    slide: 1.9,
    notes: [
      [440, 0, 0.1],
      [660, 0.05, 0.13],
    ],
  },
  pastry: {
    wave: "sine",
    slide: 1,
    notes: [
      [880, 0, 0.12],
      [1320, 0.055, 0.2],
    ],
  },
  espresso: {
    wave: "triangle",
    slide: 1,
    notes: [
      [523, 0, 0.14],
      [659, 0.07, 0.14],
      [784, 0.14, 0.14],
      [1047, 0.21, 0.3],
    ],
  },
  card: {
    wave: "triangle",
    slide: 1,
    notes: [
      [784, 0, 0.12],
      [988, 0.08, 0.12],
      [1175, 0.16, 0.12],
      [1568, 0.24, 0.4],
    ],
  },
  shoot: { wave: "square", slide: 0.5, notes: [[720, 0, 0.09]] },
  spring: { wave: "sine", slide: 3.2, notes: [[210, 0, 0.26]] },
  crumble: {
    wave: "square",
    slide: 0.6,
    notes: [
      [150, 0, 0.07],
      [110, 0.06, 0.09],
    ],
  },
  bossHit: {
    wave: "sawtooth",
    slide: 0.4,
    notes: [
      [300, 0, 0.18],
      [620, 0.06, 0.16],
    ],
  },
  stomp: {
    wave: "triangle",
    slide: 0.45,
    notes: [
      [420, 0, 0.16],
      [880, 0.07, 0.14],
    ],
  },
  hurt: { wave: "triangle", slide: 0.5, notes: [[330, 0, 0.3]] },
  won: {
    wave: "triangle",
    slide: 1,
    notes: [
      [523, 0, 0.16],
      [659, 0.12, 0.16],
      [784, 0.24, 0.16],
      [1047, 0.36, 0.5],
    ],
  },
  over: {
    wave: "sine",
    slide: 0.9,
    notes: [
      [440, 0, 0.2],
      [349, 0.16, 0.2],
      [262, 0.32, 0.4],
    ],
  },
};

export function createOrbitSound() {
  let context: AudioContext | null = null;
  return {
    play(name: SoundName) {
      try {
        const audio = (context ??= new AudioContext());
        void audio.resume();
        const { wave, slide, notes } = SOUNDS[name];
        for (const [pitch = 440, delay = 0, length = 0.15] of notes) {
          const from = audio.currentTime + delay;
          const tone = audio.createOscillator();
          const volume = audio.createGain();
          tone.type = wave;
          tone.frequency.setValueAtTime(pitch, from);
          tone.frequency.exponentialRampToValueAtTime(pitch * slide, from + length);
          volume.gain.setValueAtTime(0.0001, from);
          volume.gain.exponentialRampToValueAtTime(0.05, from + 0.012);
          volume.gain.exponentialRampToValueAtTime(0.0001, from + length);
          tone.connect(volume).connect(audio.destination);
          tone.start(from);
          tone.stop(from + length + 0.02);
        }
      } catch {
        /* Sound is optional. */
      }
    },
    close() {
      void context?.close();
      context = null;
    },
  };
}
