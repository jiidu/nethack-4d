/**
 * Background music: short, dark original tunes in medieval modes,
 * synthesised with Web Audio so no audio files ship with the game. Slow
 * recorder laments over a drone, and uneasy small-organ chord pieces.
 *
 * "title" loops tunes back to back. "game" plays one tune, then stays quiet
 * for a while before the next one. Browsers only start audio after a user
 * gesture, so playback begins on the first click or key press.
 */

export type BackgroundMusicMode = "off" | "title" | "game";

interface Tune {
  readonly title: string;
  /** Seconds per unit of duration in `melody` and `chords`. */
  readonly unitSeconds: number;
  /** Space-separated `Note:units`, e.g. "A4:2 C5:4"; `R` is a rest. */
  readonly melody: string;
  /** Instrument for the melody. */
  readonly melodyVoice: "recorder" | "organ";
  /** Organ chords: space-separated `Note,Note,Note:units`; empty for none. */
  readonly chords: string;
  /** Drone notes held under the whole tune. */
  readonly drone: readonly string[];
  /** Units between tabor hits, or 0 for none. */
  readonly drumEvery: number;
}

// All tunes are original and dark: slow, minor and Phrygian, written for
// this game.
const tunes: readonly Tune[] = [
  {
    title: "Lament at the Gates of Gehennom",
    unitSeconds: 0.34,
    melodyVoice: "recorder",
    chords: "",
    drone: ["A2", "E3"],
    drumEvery: 0,
    melody: [
      "A4:4 C5:2 B4:2 A4:4 E4:4 F4:2 G4:2 A4:2 G4:2 E4:8",
      "A4:4 C5:2 D5:2 E5:4 D5:2 C5:2 B4:2 A4:2 G4:2 B4:2 A4:8 R:8",
    ].join(" "),
  },
  {
    // A slow procession in E Phrygian; the drum marks each step.
    title: "Procession of the Dead",
    unitSeconds: 0.42,
    melodyVoice: "recorder",
    chords: "",
    drone: ["E2", "B2"],
    drumEvery: 4,
    melody: [
      "E4:4 F4:4 E4:2 D4:2 E4:8 G4:4 F4:2 E4:2 D4:4 E4:8",
      "B4:4 C5:2 B4:2 A4:4 G4:4 F4:4 E4:2 F4:2 E4:12 R:8",
    ].join(" "),
  },
  {
    // Slow organ chords in D minor with a lone high voice.
    title: "Crypt Organ",
    unitSeconds: 0.6,
    melodyVoice: "organ",
    drone: [],
    drumEvery: 0,
    chords: [
      "D3,A3,F4:8 A#2,F3,D4:8 G2,D3,A#3:8 A2,E3,C#4:8",
      "D3,A3,F4:8 C3,G3,D#4:8 D3,A3,F4:8 R:4",
    ].join(" "),
    melody: [
      "R:8 A4:4 A#4:4 A4:8 G4:4 A4:4 E4:8",
      "R:4 F4:4 D#4:4 D4:12 R:4",
    ].join(" "),
  },
  {
    // Low, uneasy chords: Phrygian half steps and an unresolved ending.
    title: "Below the Castle",
    unitSeconds: 0.6,
    melodyVoice: "organ",
    drone: ["E2"],
    drumEvery: 0,
    chords: [
      "E3,G3,B3:8 F3,A3,C4:8 E3,G3,B3:8 D3,F3,A3:8",
      "C3,E3,G3:8 F3,A3,C4:8 E3,G#3,B3:12 R:4",
    ].join(" "),
    melody: "R:16 B4:6 C5:2 B4:8 R:8 G4:4 F4:4 E4:12 R:8",
  },
  {
    // Tritones and a falling chromatic line over a pedal.
    title: "The Wizard's Tower",
    unitSeconds: 0.65,
    melodyVoice: "organ",
    drone: ["C2"],
    drumEvery: 0,
    chords: [
      "C3,D#3,G3:8 C3,F#3,A3:8 C3,D#3,G3:8 B2,D3,F3:8",
      "C3,D#3,G#3:8 C3,F3,G#3:8 B2,D3,G3:12 R:4",
    ].join(" "),
    melody: "R:8 G4:4 F#4:4 F4:4 E4:4 D#4:8 R:8 D4:4 D#4:4 D4:12 R:4",
  },
];

const noteOffsets: Record<string, number> = {
  C: -9, "C#": -8, D: -7, "D#": -6, E: -5, F: -4, "F#": -3, G: -2, "G#": -1, A: 0, "A#": 1, B: 2,
};

/** Frequency in Hz for a note such as "G#4", or null for a rest. */
export function noteFrequency(note: string): number | null {
  const match = /^([A-G]#?)(\d)$/.exec(note);
  if (!match) return null;
  const semitonesFromA4 = noteOffsets[match[1]] + (Number(match[2]) - 4) * 12;
  return 440 * 2 ** (semitonesFromA4 / 12);
}

export interface ParsedNote {
  frequency: number | null;
  units: number;
}

export function parseMelody(melody: string): ParsedNote[] {
  return melody
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const [note, units] = token.split(":");
      return { frequency: noteFrequency(note), units: Number(units) || 1 };
    });
}

export interface ParsedChord {
  frequencies: number[];
  units: number;
}

export function parseChords(chords: string): ParsedChord[] {
  return chords
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const [notes, units] = token.split(":");
      const frequencies = notes
        .split(",")
        .map(noteFrequency)
        .filter((frequency): frequency is number => frequency !== null);
      return { frequencies, units: Number(units) || 1 };
    });
}

const masterVolume = 0.16;
const fadeSeconds = 2.5;
const gameSilenceSecondsMin = 60;
const gameSilenceSecondsMax = 150;

class BackgroundMusic {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private mode: BackgroundMusicMode = "off";
  private nextTuneTimer: ReturnType<typeof setTimeout> | null = null;
  private activeNodes: AudioScheduledSourceNode[] = [];
  private lastTuneIndex = -1;
  private gestureListenerInstalled = false;

  setMode(mode: BackgroundMusicMode): void {
    if (mode === this.mode) return;
    const previous = this.mode;
    this.mode = mode;
    this.clearTimer();
    if (mode === "off") {
      this.fadeOutAndStop();
      return;
    }
    // Title music starts at once; in play the first tune comes after a short pause.
    if (previous === "title" && mode === "game") {
      this.fadeOutAndStop();
      this.scheduleNextTune(8);
      return;
    }
    if (mode === "game") {
      this.scheduleNextTune(8);
      return;
    }
    this.fadeOutAndStop();
    this.scheduleNextTune(previous === "off" ? 0 : fadeSeconds);
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    const AudioContextClass =
      typeof window === "undefined"
        ? undefined
        : window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.context.destination);
    return this.context;
  }

  private installGestureListener(): void {
    if (this.gestureListenerInstalled || typeof window === "undefined") return;
    this.gestureListenerInstalled = true;
    const resume = () => {
      if (!this.context || this.context.state !== "suspended") return;
      void this.context.resume();
    };
    window.addEventListener("pointerdown", resume, true);
    window.addEventListener("keydown", resume, true);
  }

  private clearTimer(): void {
    if (this.nextTuneTimer !== null) {
      clearTimeout(this.nextTuneTimer);
      this.nextTuneTimer = null;
    }
  }

  private scheduleNextTune(delaySeconds: number): void {
    this.clearTimer();
    this.nextTuneTimer = setTimeout(() => {
      this.nextTuneTimer = null;
      this.playNextTune();
    }, delaySeconds * 1000);
  }

  private pickTuneIndex(): number {
    if (tunes.length === 1) return 0;
    let index = Math.floor(Math.random() * tunes.length);
    if (index === this.lastTuneIndex) index = (index + 1) % tunes.length;
    this.lastTuneIndex = index;
    return index;
  }

  private playNextTune(): void {
    if (this.mode === "off") return;
    const context = this.ensureContext();
    if (!context || !this.master) return;
    this.installGestureListener();
    if (context.state === "suspended") {
      // No user gesture yet: try again shortly.
      void context.resume().catch(() => undefined);
      this.scheduleNextTune(1);
      return;
    }
    this.stopNodes();
    const tune = tunes[this.pickTuneIndex()];
    const duration = this.scheduleTune(context, this.master, tune, context.currentTime + 0.1);
    const now = context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(masterVolume, now + 1);
    const pause =
      this.mode === "game"
        ? gameSilenceSecondsMin + Math.random() * (gameSilenceSecondsMax - gameSilenceSecondsMin)
        : 2;
    this.scheduleNextTune(duration + pause);
  }

  /** Schedules every voice of one tune; returns its length in seconds. */
  private scheduleTune(context: AudioContext, output: AudioNode, tune: Tune, start: number): number {
    const notes = parseMelody(tune.melody);
    const chords = parseChords(tune.chords);
    const melodyUnits = notes.reduce((sum, note) => sum + note.units, 0);
    const chordUnits = chords.reduce((sum, chord) => sum + chord.units, 0);
    const totalUnits = Math.max(melodyUnits, chordUnits);
    const length = totalUnits * tune.unitSeconds;

    let time = start;
    for (const note of notes) {
      const noteLength = note.units * tune.unitSeconds;
      if (note.frequency !== null) {
        if (tune.melodyVoice === "organ") this.playOrganNote(context, output, note.frequency, time, noteLength, 0.16);
        else this.playLeadNote(context, output, note.frequency, time, noteLength);
      }
      time += noteLength;
    }
    time = start;
    for (const chord of chords) {
      const chordLength = chord.units * tune.unitSeconds;
      for (const frequency of chord.frequencies) {
        this.playOrganNote(context, output, frequency, time, chordLength, 0.12);
      }
      time += chordLength;
    }
    for (const droneNote of tune.drone) {
      const frequency = noteFrequency(droneNote);
      if (frequency !== null) this.playDrone(context, output, frequency, start, length);
    }
    if (tune.drumEvery > 0) {
      for (let unit = 0; unit < totalUnits; unit += tune.drumEvery) {
        this.playDrum(context, output, start + unit * tune.unitSeconds, unit % (tune.drumEvery * 2) === 0);
      }
    }
    return length;
  }

  private track<T extends AudioScheduledSourceNode>(node: T): T {
    this.activeNodes.push(node);
    node.onended = () => {
      const index = this.activeNodes.indexOf(node);
      if (index >= 0) this.activeNodes.splice(index, 1);
    };
    return node;
  }

  private playLeadNote(context: AudioContext, output: AudioNode, frequency: number, start: number, length: number): void {
    // Recorder-like: a triangle with a soft square overtone and gentle vibrato.
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2400;
    gain.connect(filter).connect(output);
    const attack = 0.03;
    const release = Math.min(0.08, length * 0.3);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.5, start + attack);
    gain.gain.setValueAtTime(0.42, start + Math.max(attack, length - release));
    gain.gain.linearRampToValueAtTime(0, start + length);

    const vibrato = this.track(context.createOscillator());
    const vibratoDepth = context.createGain();
    vibrato.frequency.value = 5;
    vibratoDepth.gain.value = frequency * 0.004;
    vibrato.connect(vibratoDepth);

    for (const [type, level] of [["triangle", 1], ["square", 0.08]] as const) {
      const oscillator = this.track(context.createOscillator());
      const voice = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      vibratoDepth.connect(oscillator.frequency);
      voice.gain.value = level;
      oscillator.connect(voice).connect(gain);
      oscillator.start(start);
      oscillator.stop(start + length + 0.02);
    }
    vibrato.start(start);
    vibrato.stop(start + length + 0.02);
  }

  /** Small pipe organ: a few sine harmonics, slow swell, slight tremolo. */
  private playOrganNote(
    context: AudioContext,
    output: AudioNode,
    frequency: number,
    start: number,
    length: number,
    level: number,
  ): void {
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    gain.connect(filter).connect(output);
    const attack = Math.min(0.35, length * 0.3);
    const release = Math.min(0.6, length * 0.3);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.setValueAtTime(level, start + Math.max(attack, length - release));
    gain.gain.linearRampToValueAtTime(0, start + length);

    const tremolo = this.track(context.createOscillator());
    const tremoloDepth = context.createGain();
    tremolo.frequency.value = 4.2;
    tremoloDepth.gain.value = level * 0.12;
    tremolo.connect(tremoloDepth).connect(gain.gain);
    tremolo.start(start);
    tremolo.stop(start + length + 0.05);

    // Drawbar-like mix: fundamental, octave, twelfth, a touch of sub-octave.
    for (const [ratio, amount] of [[1, 1], [2, 0.5], [3, 0.25], [0.5, 0.3]] as const) {
      const oscillator = this.track(context.createOscillator());
      const voice = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency * ratio;
      voice.gain.value = amount;
      oscillator.connect(voice).connect(gain);
      oscillator.start(start);
      oscillator.stop(start + length + 0.05);
    }
  }

  private playDrone(context: AudioContext, output: AudioNode, frequency: number, start: number, length: number): void {
    const oscillator = this.track(context.createOscillator());
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = frequency;
    filter.type = "lowpass";
    filter.frequency.value = 500;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.09, start + 1.5);
    gain.gain.setValueAtTime(0.09, start + Math.max(1.5, length - 1.5));
    gain.gain.linearRampToValueAtTime(0, start + length);
    oscillator.connect(filter).connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  }

  private noiseBuffer: AudioBuffer | null = null;

  private playDrum(context: AudioContext, output: AudioNode, start: number, accent: boolean): void {
    if (!this.noiseBuffer) {
      this.noiseBuffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.45), context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const source = this.track(context.createBufferSource());
    source.buffer = this.noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 95;
    filter.Q.value = 1.2;
    const gain = context.createGain();
    gain.gain.setValueAtTime(accent ? 1.1 : 0.6, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
    source.connect(filter).connect(gain).connect(output);
    source.start(start);
    source.stop(start + 0.45);
  }

  private stopNodes(): void {
    for (const node of this.activeNodes.splice(0)) {
      try {
        node.onended = null;
        node.stop();
      } catch {
        // Already stopped.
      }
    }
  }

  private fadeOutAndStop(): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    const nodes = this.activeNodes.splice(0);
    for (const node of nodes) {
      try {
        node.onended = null;
        node.stop(now + fadeSeconds);
      } catch {
        // Already stopped.
      }
    }
  }
}

export const backgroundMusic = new BackgroundMusic();
export const backgroundMusicTuneTitles = tunes.map((tune) => tune.title);
