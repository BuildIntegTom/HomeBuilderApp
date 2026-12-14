import { describe, expect, it } from "vitest";
import { beamPocketNoteForBand, beamPocketNotesForSlot, formatBeamPocketNote } from "./beamPocketNote";
import type { MidWallBeamGeometry } from "./wallVerticalBands";

/** Coventry's ring beam as drawn: a Box Beam at 98-1/8in, 10.5in assembly
 *  (3/4in cap + 9in web + 3/4in cap), covering the whole wall. */
const coventryRingBeam: MidWallBeamGeometry = {
  startSlotIndex: 0,
  endSlotIndex: 6,
  heightIn: 98.125,
  assemblyHeightIn: 10.5,
};

const DEPTH_IN = 15.5;

describe("which panels get a pocket note", () => {
  it("notes a panel the beam actually covers", () => {
    expect(beamPocketNotesForSlot(2, 48, DEPTH_IN, [coventryRingBeam])).toHaveLength(1);
  });

  it("says nothing on a panel past the beam's end", () => {
    expect(beamPocketNotesForSlot(6, 48, DEPTH_IN, [coventryRingBeam])).toEqual([]);
    expect(beamPocketNotesForSlot(9, 48, DEPTH_IN, [coventryRingBeam])).toEqual([]);
  });

  it("treats endSlotIndex as exclusive, so the beam stops where the coverage stops", () => {
    expect(beamPocketNotesForSlot(5, 48, DEPTH_IN, [coventryRingBeam])).toHaveLength(1);
    expect(beamPocketNotesForSlot(6, 48, DEPTH_IN, [coventryRingBeam])).toHaveLength(0);
  });

  it("says nothing at all on a building with no beams — which is most of them", () => {
    expect(beamPocketNotesForSlot(0, 48, DEPTH_IN, [])).toEqual([]);
  });

  it("gives a panel under two stacked beams one note each", () => {
    const upper: MidWallBeamGeometry = { startSlotIndex: 0, endSlotIndex: 6, heightIn: 40, assemblyHeightIn: 10.5 };
    const notes = beamPocketNotesForSlot(1, 48, DEPTH_IN, [coventryRingBeam, upper]);
    expect(notes).toHaveLength(2);
    expect(notes.map((n) => n.undersideAboveFloorIn)).toEqual([98.125, 40]);
  });
});

describe("the dimensions the note carries", () => {
  const note = beamPocketNotesForSlot(2, 48, DEPTH_IN, [coventryRingBeam])[0]!;

  it("measures the underside from the storey floor, not the panel bottom", () => {
    expect(note.undersideAboveFloorIn).toBe(98.125);
    expect(note.topAboveFloorIn).toBe(108.625);
  });

  it("is as tall as the beam assembly and as deep as the wall", () => {
    expect(note.pocketHeightIn).toBe(10.5);
    expect(note.pocketDepthIn).toBe(15.5);
  });

  it("runs the panel's whole width, because a beam covers whole slots", () => {
    expect(note.runsPanelWidthIn).toBe(48);
  });

  it("carries the panel's own width, not a fixed one", () => {
    expect(beamPocketNotesForSlot(0, 15.5, DEPTH_IN, [coventryRingBeam])[0]!.runsPanelWidthIn).toBe(15.5);
  });
});

describe("how the shop reads it", () => {
  const lines = formatBeamPocketNote(beamPocketNotesForSlot(2, 48, DEPTH_IN, [coventryRingBeam])[0]!);

  it("writes eighths as a fraction, the way a tape measure is read", () => {
    expect(lines.join(" ")).toContain("98-1/8in");
    expect(lines.join(" ")).toContain("108-5/8in");
    /* And never a decimal inch, which is the thing a shop cannot measure. */
    expect(lines.join(" ")).not.toMatch(/\d\.\d/);
  });

  it("reduces the fraction rather than printing 4/8", () => {
    const half = formatBeamPocketNote({
      undersideAboveFloorIn: 96.5,
      topAboveFloorIn: 107,
      pocketHeightIn: 10.5,
      pocketDepthIn: 15.5,
      runsPanelWidthIn: 48,
    }).join(" ");
    expect(half).toContain("96-1/2in");
    expect(half).not.toContain("4/8");
  });

  it("prints a whole number plainly", () => {
    expect(
      formatBeamPocketNote({
          undersideAboveFloorIn: 96,
        topAboveFloorIn: 106,
        pocketHeightIn: 10,
        pocketDepthIn: 16,
        runsPanelWidthIn: 48,
      }).join(" "),
    ).toContain("96in above");
  });

  /** ⚠ His condition for the pocket at all: the cut is made on site, so the
   *  note has to carry BOTH its dimensions and its placement. */
  it("carries dimensions AND placement, which is the whole condition", () => {
    const text = lines.join(" ");
    expect(text).toContain("deep");
    expect(text).toContain("high");
    expect(text).toContain("above this storey's floor");
    expect(text).toContain("edge to edge");
  });

  /** ⚠ And what holds the load above the cut — half a drawing otherwise. */
  it("says what carries the beam, not only where the hole is", () => {
    expect(lines.join(" ")).toContain("four corner studs");
    expect(lines.join(" ")).toContain("one per wythe at each edge");
  });

  it("tells the crew to cut to the engineer's beam, not to the app's reservation", () => {
    expect(lines.join(" ")).toContain("not to this opening");
  });
});

/**
 * ⚠⚠ **WHICH STACKED PANEL GETS THE NOTE.** A slot covered by N beams is
 * built as up to N+1 stacked panels; the note belongs on the one whose top
 * the beam lands on, because that is the panel whose corner studs carry it
 * and the one a crew is standing at when they cut.
 */
describe("the band the note lands on", () => {
  const lower: MidWallBeamGeometry = { startSlotIndex: 0, endSlotIndex: 6, heightIn: 40, assemblyHeightIn: 10.5 };

  it("puts Coventry's single beam on the panel below it", () => {
    expect(beamPocketNoteForBand(2, 0, 48, DEPTH_IN, [coventryRingBeam])?.undersideAboveFloorIn).toBe(98.125);
  });

  it("gives the band above the top beam no note — it bears, it does not carry", () => {
    expect(beamPocketNoteForBand(2, 1, 48, DEPTH_IN, [coventryRingBeam])).toBeNull();
  });

  it("hands each stacked panel its own beam, bottom band first", () => {
    const beams = [coventryRingBeam, lower];
    expect(beamPocketNoteForBand(2, 0, 48, DEPTH_IN, beams)?.undersideAboveFloorIn).toBe(40);
    expect(beamPocketNoteForBand(2, 1, 48, DEPTH_IN, beams)?.undersideAboveFloorIn).toBe(98.125);
    expect(beamPocketNoteForBand(2, 2, 48, DEPTH_IN, beams)).toBeNull();
  });

  /** ⚠ The silent one: a wall whose beams were added top-first. Without the
   *  height sort each panel would be handed the other's dimensions, and both
   *  notes would look perfectly plausible on paper. */
  it("reads beams in height order, not the order they were added", () => {
    const addedTopFirst = [coventryRingBeam, lower];
    const addedBottomFirst = [lower, coventryRingBeam];
    for (const bandIndex of [0, 1, 2]) {
      expect(beamPocketNoteForBand(2, bandIndex, 48, DEPTH_IN, addedTopFirst)).toEqual(
        beamPocketNoteForBand(2, bandIndex, 48, DEPTH_IN, addedBottomFirst),
      );
    }
  });

  it("says nothing on a slot no beam covers, whatever the band", () => {
    expect(beamPocketNoteForBand(9, 0, 48, DEPTH_IN, [coventryRingBeam])).toBeNull();
  });

  it("says nothing on a building with no beams", () => {
    expect(beamPocketNoteForBand(0, 0, 48, DEPTH_IN, [])).toBeNull();
  });
});

/**
 * ⚠ **A VALUE UNDER AN INCH IS A BARE FRACTION.** The first build printed
 * `0-3/4in` on a real shop sheet, which no tape measure or cut list writes.
 * Found by reading the sheet in the browser, not by any of these tests.
 */
describe("inches under one", () => {
  const lines = (n: number): string =>
    formatBeamPocketNote({
      undersideAboveFloorIn: n,
      topAboveFloorIn: n + 10.5,
      pocketHeightIn: 10.5,
      pocketDepthIn: 15.5,
      runsPanelWidthIn: n,
    }).join(" ");

  it("writes three quarters of an inch as 3/4in, never 0-3/4in", () => {
    expect(lines(0.75)).toContain("3/4in");
    expect(lines(0.75)).not.toContain("0-3/4in");
  });

  it("writes a half inch as 1/2in", () => {
    /* ⚠ Matched on the UNDERSIDE line, not the whole note: the pocket's own
       `10-1/2in high` contains `0-`, so a bare substring check on the note
       fails against correct output. */
    expect(lines(0.5)).toContain("Underside: 1/2in above");
  });

  it("still writes a plain zero as 0in", () => {
    expect(lines(0)).toContain("0in");
  });
});
