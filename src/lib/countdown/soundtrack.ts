import { COUNT, CUT, END, RUN_UP } from "./draw";
import { beats, type Show } from "./show";

/**
 * The countdown's music: synthwave, made from nothing but oscillators and
 * noise, so there are no audio files. At 120 BPM every second is two beats, so
 * the numbers land on the beat. A bassline runs from the start, drums join as
 * the year's days light up, a snare roll climbs into the power cut, and at
 * midnight it drops into D major.
 *
 * It's rendered into a buffer before it's needed. Playing that costs nothing at
 * midnight, and it can join in at any second. Times are the countdown's own:
 * 0 is the start of the count, COUNT is midnight.
 */

/** Seconds of music before the count, for the walk to the gate. */
export const LEAD = RUN_UP;
export const SOUND_SECONDS = LEAD + END;
/** The numbers 10 to 1. */
export const TICKS = Array.from({ length: 10 }, (_, i) => COUNT - 10 + i);

/** Nothing in it is above 9 kHz, and at this rate a slow phone is done in time. */
const RATE = 24_000;

/** How far the sound has opened after each of the 12 seconds, 0 to 1. */
export function buildUp(show: Show): number[] {
  const all = beats(show);
  const total = Math.max(
    1,
    all.reduce((sum, b) => sum + b.active, 0),
  );
  let lit = 0;
  // Partly time, so a year with one busy month still builds.
  return all.map((b, i) => {
    lit += b.active;
    return 0.4 * ((i + 1) / COUNT) + 0.6 * (lit / total);
  });
}

/** Same numbers every time, so the same year always sounds the same. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BEAT = 0.5;
const STEP = BEAT / 4;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

type Chord = { from: number; to: number; bass: number; pad: number[]; arp: number[] };
/** Bm, G, D, A: three seconds each, and the A wants to go home to D. */
const VERSE: Chord[] = [
  { from: 0, to: 3, bass: 47, pad: [59, 62, 66], arp: [71, 74, 78, 83] },
  { from: 3, to: 6, bass: 43, pad: [59, 62, 67], arp: [71, 74, 79, 83] },
  { from: 6, to: 9, bass: 50, pad: [57, 62, 66], arp: [69, 74, 78, 81] },
  { from: 9, to: CUT, bass: 45, pad: [57, 61, 64], arp: [69, 73, 76, 81] },
];
/** After midnight: D, G, and D to ring out. */
const DROP: Chord[] = [
  { from: 12, to: 13, bass: 38, pad: [57, 62, 66, 69, 74], arp: [74, 78, 81, 86] },
  { from: 13, to: 14, bass: 43, pad: [59, 62, 67, 71, 74], arp: [74, 79, 83, 86] },
  { from: 14, to: END, bass: 38, pad: [57, 62, 66, 69, 76], arp: [74, 78, 81, 86] },
];
/** The tune over the drop: start, length, note. */
const HOOK = [
  [12, 0.25, 78],
  [12.25, 0.25, 81],
  [12.5, 0.45, 86],
  [13, 0.25, 83],
  [13.25, 0.25, 81],
  [13.5, 0.2, 78],
  [13.75, 0.2, 81],
  [14, 1.6, 86],
];

/** Moments from `from` up to, not including, `to`. */
const every = (gap: number, from: number, to: number) =>
  Array.from({ length: Math.ceil((to - from) / gap - 1e-6) }, (_, i) => from + i * gap);

function room(ctx: BaseAudioContext, rand: () => number): AudioBuffer {
  const seconds = 2.2;
  const buffer = ctx.createBuffer(2, Math.floor(RATE * seconds), RATE);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < data.length; i++) {
      // Smoothed noise: a warm room, without hiss.
      soft += (rand() * 2 - 1 - soft) * 0.3;
      data[i] = soft * (1 - i / data.length) ** 3;
    }
  }
  return buffer;
}

function compose(ctx: BaseAudioContext, show: Show) {
  const rand = random(2027);
  const at = (t: number) => t + LEAD;
  const gain = (value: number, to: AudioNode) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, to: AudioNode, q = 0.7) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  };

  // The way out: a soft top, a limiter, and a fade once midnight has landed.
  const master = gain(0, ctx.destination);
  master.gain.setValueAtTime(0.8, 0);
  master.gain.setValueAtTime(0.8, at(COUNT + 1.5));
  master.gain.linearRampToValueAtTime(0.35, at(COUNT + 2.8));
  master.gain.linearRampToValueAtTime(0, at(END - 0.05));
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.knee.value = 10;
  limit.ratio.value = 12;
  limit.attack.value = 0.004;
  limit.release.value = 0.16;
  limit.connect(master);
  const out = filter("lowpass", 9000, limit);

  const reverb = ctx.createConvolver();
  reverb.buffer = room(ctx, rand);
  reverb.connect(out);
  const wet = gain(0.3, reverb);

  // Everything before midnight goes through here, so the power cut takes it all.
  // It gets louder with the days that are lit, and leaves room for the drop.
  const city = gain(0.3, out);
  city.gain.setValueAtTime(0.3, at(0));
  buildUp(show).forEach((level, i) => {
    city.gain.linearRampToValueAtTime(0.3 + 0.35 * level, at(Math.min(i + 0.6, CUT)));
  });
  city.gain.linearRampToValueAtTime(0, at(CUT + 0.05));
  const night = gain(1.25, out);

  const kicks = [...every(BEAT, 4, 11.5), ...every(BEAT, 12, 14.5)];
  /** Makes room for the kick, which gives the synths their bounce. */
  const pump = (to: AudioNode) => {
    const node = gain(1, to);
    for (const t of kicks) {
      node.gain.setValueAtTime(1, at(t));
      node.gain.linearRampToValueAtTime(0.3, at(t + 0.015));
      node.gain.linearRampToValueAtTime(1, at(t + 0.34));
    }
    return node;
  };
  const cityPump = pump(city);
  const nightPump = pump(night);
  cityPump.connect(wet);
  nightPump.connect(wet);

  /** Echoes on the off-beat, left and right. */
  const echo = (to: AudioNode) => {
    const input = gain(1, to);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = STEP * 3;
    const back = gain(0.38, delay);
    const side = ctx.createStereoPanner();
    side.pan.value = 0.5;
    input.connect(delay);
    delay.connect(back);
    delay.connect(side).connect(gain(0.4, to));
    return input;
  };

  /** One synth playing notes in a row. Each lets go before the next begins. */
  const line = (
    type: OscillatorType,
    to: AudioNode,
    notes: { t: number; midi: number; length: number; volume: number }[],
    detune = 0,
  ) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    const level = gain(0, to);
    osc.connect(level);
    for (const { t, midi, length, volume } of notes) {
      osc.frequency.setValueAtTime(hz(midi), at(t));
      level.gain.setValueAtTime(0, at(t));
      level.gain.linearRampToValueAtTime(volume, at(t + 0.006));
      level.gain.exponentialRampToValueAtTime(volume * 0.02, at(t + length * 0.9));
      level.gain.linearRampToValueAtTime(0, at(t + length * 0.98));
    }
    osc.start(at(notes[0].t));
    osc.stop(at(notes.at(-1)!.t + 2));
  };

  /** Held chords from slightly detuned saws. */
  const chords = (list: Chord[], to: AudioNode, volume: number) => {
    for (const { from, to: end, pad } of list) {
      for (const midi of pad) {
        for (const side of [-1, 1]) {
          const osc = ctx.createOscillator();
          osc.type = "sawtooth";
          osc.frequency.value = hz(midi);
          osc.detune.value = side * 9;
          const level = gain(0, to);
          const start = from === 0 ? -LEAD : from;
          level.gain.setValueAtTime(0, at(start));
          level.gain.linearRampToValueAtTime(volume, at(from === 0 ? 0.3 : from + 0.02));
          level.gain.setValueAtTime(volume, at(end - 0.03));
          level.gain.linearRampToValueAtTime(0, at(end));
          const place = ctx.createStereoPanner();
          place.pan.value = side * 0.6;
          osc.connect(place).connect(level);
          osc.start(at(start));
          osc.stop(at(end));
        }
      }
    }
  };

  /** Turns a filter up with the days that are lit. */
  const opens = (node: BiquadFilterNode, low: number, high: number) => {
    const f = node.frequency;
    f.setValueAtTime(low, 0);
    buildUp(show).forEach((level, i) => {
      const to = low + (high - low) * level ** 1.6;
      f.linearRampToValueAtTime(to, at(Math.min(i + 0.6, CUT)));
    });
  };

  // Chords.
  const padTone = filter("lowpass", 300, cityPump);
  opens(padTone, 300, 2600);
  chords(VERSE, padTone, 0.026);
  chords(DROP, filter("lowpass", 4200, nightPump), 0.036);

  // The bassline: a gallop between two octaves, all the way through.
  const gallop = [0, 0, 12, 0, 0, 12, 0, 12];
  const bassline = (list: Chord[]) =>
    list.flatMap(({ from, to, bass }) =>
      every(STEP, from, Math.min(to, 14)).map((t, i) => ({
        t,
        midi: bass + gallop[i % 8],
        length: STEP,
        volume: i % 4 ? 0.13 : 0.17,
      })),
    );
  const bassTone = filter("lowpass", 260, cityPump, 4);
  opens(bassTone, 260, 1500);
  line("sawtooth", bassTone, bassline(VERSE));
  line("triangle", cityPump, bassline(VERSE));
  line("sawtooth", filter("lowpass", 1500, nightPump, 3), bassline(DROP));
  line("sine", nightPump, [
    ...bassline(DROP).map((n) => ({ ...n, volume: n.volume * 1.4 })),
    { t: 14, midi: 38, length: 1.9, volume: 0.24 },
  ]);

  // The arpeggio comes in with the second chord.
  const climb = [0, 1, 2, 3, 2, 1, 2, 3];
  const arpeggio = (list: Chord[], volume: (t: number) => number) =>
    list.flatMap(({ from, to, arp }) =>
      every(STEP, from, to - 0.05).map((t, i) => ({
        t,
        midi: arp[climb[i % 8]],
        length: STEP,
        volume: volume(t),
      })),
    );
  const arpTone = filter("lowpass", 900, echo(cityPump));
  opens(arpTone, 900, 4200);
  line(
    "square",
    arpTone,
    arpeggio(VERSE.slice(1), (t) => 0.03 + 0.034 * ((t - 3) / 9)),
  );
  line(
    "square",
    filter("lowpass", 4000, echo(nightPump)),
    arpeggio(DROP, () => 0.032),
  );

  // The tune at midnight, on two voices.
  const hook = HOOK.map(([t, length, midi]) => ({ t, midi, length, volume: 0.095 }));
  const hookTone = filter("lowpass", 3800, echo(night));
  hookTone.connect(wet);
  line("sawtooth", hookTone, hook, -7);
  line(
    "square",
    hookTone,
    hook.map((n) => ({ ...n, volume: 0.055 })),
    7,
  );

  // A blip on each of the last 10 numbers. The last three step up.
  const blips = TICKS.map((t, i) => ({
    t,
    midi: i < 7 ? 81 : [83, 85, 88][i - 7],
    length: 0.16,
    volume: 0.1,
  }));
  const blipTone = filter("lowpass", 3000, echo(city));
  line("triangle", blipTone, blips);
  line(
    "square",
    blipTone,
    blips.map((n) => ({ ...n, volume: 0.03 })),
  );

  // Drums.
  const drum = ctx.createOscillator();
  const thump = gain(0, out);
  drum.connect(thump);
  for (const t of kicks) {
    drum.frequency.setValueAtTime(150, at(t));
    drum.frequency.exponentialRampToValueAtTime(48, at(t + 0.09));
    thump.gain.setValueAtTime(0, at(t));
    thump.gain.linearRampToValueAtTime(t < COUNT ? 0.2 + 0.015 * t : 0.62, at(t + 0.004));
    thump.gain.exponentialRampToValueAtTime(0.002, at(t + 0.26));
    thump.gain.linearRampToValueAtTime(0, at(t + 0.28));
  }
  drum.start(at(4));
  drum.stop(at(END));

  const hiss = ctx.createBuffer(1, RATE * 2, RATE);
  const grain = hiss.getChannelData(0);
  for (let i = 0; i < grain.length; i++) grain[i] = rand() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = hiss;
  noise.loop = true;
  noise.start(0);
  noise.stop(at(END));
  /** Short bursts of noise through a filter: hats, claps and the roll. */
  const bursts = (
    tone: BiquadFilterNode,
    hits: { t: number; length: number; volume: number }[],
  ) => {
    const { gain: level } = ((node) => (noise.connect(node).connect(tone), node))(ctx.createGain());
    level.setValueAtTime(0, 0);
    for (const { t, length, volume } of hits) {
      level.setValueAtTime(0, at(t));
      level.linearRampToValueAtTime(volume, at(t + 0.002));
      level.exponentialRampToValueAtTime(volume * 0.01, at(t + length * 0.9));
      level.linearRampToValueAtTime(0, at(t + length));
    }
  };
  bursts(filter("highpass", 6500, out), [
    ...every(BEAT, 4.25, 8).map((t) => ({ t, length: 0.06, volume: 0.07 })),
    ...every(STEP, 8, CUT).map((t, i) => ({ t, length: 0.05, volume: i % 4 === 2 ? 0.08 : 0.035 })),
    ...every(STEP, 12, 14).map((t, i) => ({ t, length: 0.06, volume: i % 4 === 2 ? 0.1 : 0.045 })),
  ]);
  const clapTone = filter("bandpass", 1700, out, 0.8);
  clapTone.connect(wet);
  bursts(
    clapTone,
    [...every(1, 6.5, 10), 12.5, 13.5].map((t) => ({
      t,
      length: 0.2,
      volume: t < COUNT ? 0.2 : 0.32,
    })),
  );
  // The roll: twice as fast for the last half second.
  const roll = [...every(STEP, 10, 11), ...every(STEP / 2, 11, CUT - 0.03)];
  bursts(
    filter("bandpass", 2100, city, 0.7),
    roll.map((t, i) => ({ t, length: 0.055, volume: 0.06 + 0.24 * (i / roll.length) })),
  );

  // Air rising into the cut, and the hit at midnight.
  const rising = filter("bandpass", 400, city, 1.4);
  rising.frequency.setValueAtTime(400, at(8));
  rising.frequency.exponentialRampToValueAtTime(4500, at(CUT));
  const air = gain(0, rising);
  air.gain.setValueAtTime(0, at(8));
  air.gain.linearRampToValueAtTime(0.14, at(CUT));
  noise.connect(air);
  const falling = filter("lowpass", 5000, out);
  falling.connect(wet);
  falling.frequency.setValueAtTime(5000, at(COUNT));
  falling.frequency.exponentialRampToValueAtTime(300, at(COUNT + 1.6));
  bursts(falling, [{ t: COUNT, length: 1.8, volume: 0.2 }]);
}

const made = new WeakMap<Show, Promise<AudioBuffer>>();

/** The finished music for a year. Made once, outside the page's own thread. */
export function soundtrack(show: Show): Promise<AudioBuffer> {
  let music = made.get(show);
  if (!music) {
    const ctx = new OfflineAudioContext(2, Math.ceil(SOUND_SECONDS * RATE), RATE);
    compose(ctx, show);
    music = ctx.startRendering();
    made.set(show, music);
  }
  return music;
}
