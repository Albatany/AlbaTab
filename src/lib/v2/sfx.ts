/*
 * Small sounds made on the spot by the browser, without any audio files. They are off until somebody
 * turns them on in the header, and that choice is kept on the device like the theme.
 */

const KEY = "albatab:sfx";
/** All sounds together stay well below the volume of a video or a song. */
const LOUDNESS = 0.4;

const listeners = new Set<() => void>();
/** For browsers that refuse to store the choice: then it lasts until the page closes. */
let chosen: boolean | undefined;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return chosen ?? false;
  }
}

export function setSound(on: boolean) {
  chosen = on;
  try {
    if (on) localStorage.setItem(KEY, "on");
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((listener) => listener());
}

export function watchSound(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

interface Desk {
  context: AudioContext;
  out: GainNode;
  hiss: AudioBuffer;
}
let desk: Desk | undefined;

function open(): Desk {
  if (desk) return desk;
  const context = new AudioContext();
  const out = context.createGain();
  out.gain.value = LOUDNESS;
  out.connect(context.destination);
  const hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  return (desk = { context, out, hiss });
}

/** A level that rises at once and fades within `length` seconds. */
function fade({ context, out }: Desk, at: number, level: number, length: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}

/** A tone that may slide down, like something heavy landing. */
function tone(on: Desk, at: number, from: number, to: number, level: number, length: number) {
  const source = on.context.createOscillator();
  source.frequency.setValueAtTime(from, at);
  source.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(fade(on, at, level, length));
  source.start(at);
  source.stop(at + length);
}

/** Filtered noise: paper, in every length and brightness. */
function rustle(on: Desk, at: number, from: number, to: number, level: number, length: number) {
  const source = on.context.createBufferSource();
  source.buffer = on.hiss;
  const filter = on.context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(fade(on, at, level, length));
  source.start(at, Math.random() * (1 - length));
  source.stop(at + length);
}

const SOUNDS = {
  /** A thermal printer feeds line by line. */
  paper(on: Desk, now: number) {
    for (let line = 0; line < 15; line += 1) rustle(on, now + line * 0.042, 3_400, 2_600, 0.16, 0.036);
  },
  /** Rubber on paper on wood. */
  stamp(on: Desk, now: number) {
    tone(on, now, 170, 52, 0.9, 0.16);
    rustle(on, now, 900, 500, 0.5, 0.06);
  },
  /** One tooth of the edge after the other lets go. */
  tear(on: Desk, now: number) {
    for (let tooth = 0; tooth < 22; tooth += 1) {
      rustle(on, now + tooth * 0.011, 1_500 + tooth * 190, 5_200, 0.2 + Math.random() * 0.25, 0.024);
    }
  },
  /** Silver rings in tones that are no multiples of each other. */
  cloche(on: Desk, now: number) {
    [[880, 0.3, 1.5], [2_430, 0.16, 0.95], [4_750, 0.08, 0.55], [7_860, 0.04, 0.3]].forEach(
      ([pitch, level, length]) => tone(on, now, pitch, pitch * 0.997, level, length),
    );
  },
};

export function play(name: keyof typeof SOUNDS) {
  if (!soundOn()) return;
  try {
    const on = open();
    void on.context.resume();
    SOUNDS[name](on, on.context.currentTime + 0.01);
  } catch {
    // No audio device, or the browser will not let the page make a sound.
  }
}
