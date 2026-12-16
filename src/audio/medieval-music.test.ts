import { describe, expect, it } from "vitest";
import { noteFrequency, parseChords, parseMelody } from "./medieval-music";

describe("medieval music notation", () => {
  it("converts note names to equal-tempered frequencies", () => {
    expect(noteFrequency("A4")).toBeCloseTo(440);
    expect(noteFrequency("A2")).toBeCloseTo(110);
    expect(noteFrequency("C5")).toBeCloseTo(523.25, 1);
    expect(noteFrequency("G#4")).toBeCloseTo(415.3, 1);
    expect(noteFrequency("R")).toBeNull();
  });

  it("parses notes, rests and durations", () => {
    expect(parseMelody("A4:2  R:3 E5:1")).toEqual([
      { frequency: 440, units: 2 },
      { frequency: null, units: 3 },
      { frequency: expect.closeTo(659.26, 1), units: 1 },
    ]);
  });

  it("parses organ chords", () => {
    const [chord, rest] = parseChords("A2,E3,A3:8 R:4");
    expect(chord.units).toBe(8);
    expect(chord.frequencies.map(Math.round)).toEqual([110, 165, 220]);
    expect(rest).toEqual({ frequencies: [], units: 4 });
  });
});
