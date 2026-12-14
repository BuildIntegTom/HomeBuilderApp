import { describe, expect, it } from "vitest";
import type { PanelSlot } from "./types";
import {
  segmentIsCarriedBelow,
  segmentOverlapIn,
  shearSegmentForSlot,
  wallShearSegments,
  worstSegmentAspectRatio,
} from "./wallShearSegments";

const WALL_HEIGHT_IN = 108; /* a 9ft wall, the height Larry's K9 is drawn at */

const slot = (type: PanelSlot["type"], widthIn: number): PanelSlot => ({ type, widthIn });

/** A plain 24ft wall as this app tiles one: corner, standards, corner, gap. */
const plainWall: PanelSlot[] = [
  slot("corner", 15.5),
  slot("standard", 48),
  slot("standard", 48),
  slot("standard", 48),
  slot("standard", 48),
  slot("standard", 48),
  slot("corner", 15.5),
  slot("safety-gap", 0.75),
];

describe("a wall with no openings is one segment", () => {
  const segments = wallShearSegments(plainWall, WALL_HEIGHT_IN);

  it("ties every panel into a single shear line", () => {
    expect(segments).toHaveLength(1);
    expect(segments[0]!.panelCount).toBe(7);
    expect(segments[0]!.widthIn).toBeCloseTo(271);
  });

  /** ⚠⚠ THE WHOLE POINT. Per panel the two 15.5in corners read 6.97:1 and the
   *  app flagged them as past a 3.0 maximum. In the segment they are part of a
   *  22.6ft shear line at 0.40:1 — inside any limit anyone has proposed. */
  it("puts the 15.5in corner panels in a 0.40:1 segment, not a 6.97:1 element", () => {
    expect(segments[0]!.aspectRatio).toBeCloseTo(0.3985, 3);
    /* what the per-panel reading said about the same board */
    expect(WALL_HEIGHT_IN / 15.5).toBeCloseTo(6.97, 2);
  });

  it("names its own two ends rather than leaving them to be inferred", () => {
    expect(segments[0]!.startBoundary).toBe("wall-end");
    expect(segments[0]!.endBoundary).toBe("safety-gap");
  });
});

describe("an opening breaks the line", () => {
  /** corner | standard | WINDOW | standard | standard | corner */
  const withWindow: PanelSlot[] = [
    slot("corner", 15.5),
    slot("standard", 48),
    slot("window", 48),
    slot("standard", 48),
    slot("standard", 48),
    slot("corner", 15.5),
  ];
  const segments = wallShearSegments(withWindow, WALL_HEIGHT_IN);

  it("gives the piers either side of it their own segments", () => {
    expect(segments).toHaveLength(2);
    expect(segments.map((s) => s.widthIn)).toEqual([63.5, 111.5]);
  });

  it("says the opening is what ended the first one and started the second", () => {
    expect(segments[0]!.endBoundary).toBe("opening");
    expect(segments[1]!.startBoundary).toBe("opening");
  });

  it("treats a door the same way", () => {
    const withDoor = [slot("standard", 48), slot("door", 40), slot("standard", 48)];
    expect(wallShearSegments(withDoor, WALL_HEIGHT_IN)).toHaveLength(2);
  });

  /** A Big Header is the beam over a wide opening, not a full-height panel. */
  it("treats a big header as an opening", () => {
    const withHeader = [slot("standard", 48), slot("big-header", 96), slot("standard", 48)];
    const segs = wallShearSegments(withHeader, WALL_HEIGHT_IN);
    expect(segs).toHaveLength(2);
    expect(segs[0]!.endBoundary).toBe("opening");
  });

  /** An emptied slot is a framed void and carries nothing. */
  it("treats an emptied slot as a void that breaks the line", () => {
    const withVoid = [slot("standard", 48), slot("open", 48), slot("standard", 48)];
    const segs = wallShearSegments(withVoid, WALL_HEIGHT_IN);
    expect(segs).toHaveLength(2);
    expect(segs[0]!.endBoundary).toBe("void");
  });
});

/**
 * ⚠⚠ **SEGMENTING IS NOT A BLANKET EXEMPTION, and this is the case that
 * proves it.** A narrow pier between two openings is a narrow SEGMENT, and
 * that is exactly what an aspect limit is for. Modelling per segment rescues
 * a corner panel in a long run; it does not rescue this.
 */
describe("a narrow pier between two windows stays narrow", () => {
  const pier: PanelSlot[] = [
    slot("standard", 48),
    slot("window", 48),
    slot("column", 15.5),
    slot("window", 48),
    slot("standard", 48),
  ];
  const segments = wallShearSegments(pier, WALL_HEIGHT_IN);

  it("reports the 15.5in column as its own 6.97:1 segment", () => {
    expect(segments).toHaveLength(3);
    const middle = segments[1]!;
    expect(middle.widthIn).toBe(15.5);
    expect(middle.aspectRatio).toBeCloseTo(6.97, 2);
    expect(middle.startBoundary).toBe("opening");
    expect(middle.endBoundary).toBe("opening");
  });

  it("is the wall's worst ratio, which is what a check should read", () => {
    expect(worstSegmentAspectRatio(segments)).toBeCloseTo(6.97, 2);
  });
});

describe("looking a slot up", () => {
  const segments = wallShearSegments(plainWall, WALL_HEIGHT_IN);

  it("finds the segment a corner panel belongs to", () => {
    expect(shearSegmentForSlot(segments, 0)?.widthIn).toBeCloseTo(271);
    expect(shearSegmentForSlot(segments, 6)?.widthIn).toBeCloseTo(271);
  });

  it("returns null for the safety gap, which is in no shear line", () => {
    expect(shearSegmentForSlot(segments, 7)).toBeNull();
  });

  it("returns null for an opening", () => {
    const segs = wallShearSegments([slot("standard", 48), slot("window", 48)], WALL_HEIGHT_IN);
    expect(shearSegmentForSlot(segs, 1)).toBeNull();
  });
});

describe("walls with nothing to report", () => {
  it("returns no segments for a wall that is all opening", () => {
    expect(wallShearSegments([slot("window", 48), slot("door", 40)], WALL_HEIGHT_IN)).toEqual([]);
    expect(worstSegmentAspectRatio([])).toBeNull();
  });

  it("returns no segments for an empty wall", () => {
    expect(wallShearSegments([], WALL_HEIGHT_IN)).toEqual([]);
  });

  /** A safety gap on its own is a spacer, not a one-panel segment. */
  it("does not make a segment out of a bare safety gap", () => {
    expect(wallShearSegments([slot("safety-gap", 0.75)], WALL_HEIGHT_IN)).toEqual([]);
  });
});

describe("⚠⚠ where a segment is, in inches — what makes storeys comparable", () => {
  it("the first segment starts at the wall's own zero", () => {
    const segs = wallShearSegments(plainWall, WALL_HEIGHT_IN);
    expect(segs[0]!.startIn).toBeCloseTo(0, 9);
    expect(segs[0]!.endIn).toBeCloseTo(271, 9);
    expect(segs[0]!.endIn - segs[0]!.startIn).toBeCloseTo(segs[0]!.widthIn, 9);
  });

  it("⚠ an OPENING advances the position even though it is not in a segment", () => {
    /* The defect this guards: a walk that only advanced inside a run would
       put every segment past a window 48in too far left, and then every
       cross-storey comparison would be against the wrong stretch of wall. */
    const wall: PanelSlot[] = [slot("standard", 48), slot("window", 48), slot("standard", 48)];
    const segs = wallShearSegments(wall, WALL_HEIGHT_IN);
    expect(segs).toHaveLength(2);
    expect(segs[0]!.startIn).toBeCloseTo(0, 9);
    expect(segs[0]!.endIn).toBeCloseTo(48, 9);
    expect(segs[1]!.startIn).toBeCloseTo(96, 9);
    expect(segs[1]!.endIn).toBeCloseTo(144, 9);
  });

  it("every segment's span agrees with the running sum of the slots before it", () => {
    const wall: PanelSlot[] = [
      slot("corner", 15.5),
      slot("standard", 40),
      slot("door", 40),
      slot("standard", 48),
      slot("window", 61.5),
      slot("standard", 32),
      slot("corner", 15.5),
    ];
    const segs = wallShearSegments(wall, WALL_HEIGHT_IN);
    for (const seg of segs) {
      const before = wall.slice(0, seg.startSlotIndex).reduce((sum, sl) => sum + sl.widthIn, 0);
      expect(seg.startIn).toBeCloseTo(before, 9);
    }
  });
});

describe("⚠⚠ segmentIsCarriedBelow — does this pier's chord reach the foundation", () => {
  const below = wallShearSegments(plainWall, WALL_HEIGHT_IN);

  it("an unbroken wall below carries anything above it", () => {
    expect(segmentIsCarriedBelow(below, 48, 96)).toBe(true);
    expect(segmentIsCarriedBelow(below, 0, 271)).toBe(true);
  });

  it("⚠ a pier standing over a ground-floor opening is NOT carried", () => {
    const groundWithWindow = wallShearSegments(
      [slot("standard", 48), slot("window", 48), slot("standard", 48)],
      WALL_HEIGHT_IN,
    );
    /* The upper pier sits squarely over the window. */
    expect(segmentIsCarriedBelow(groundWithWindow, 56, 88)).toBe(false);
    /* Over the ground pier it is fine. */
    expect(segmentIsCarriedBelow(groundWithWindow, 4, 40)).toBe(true);
  });

  it("⚠⚠ TWO segments that between them span the interval do NOT count as one", () => {
    /* The mistake this function exists to prevent: a union is not a chord.
       An opening between the two is exactly what breaks the load path. */
    const split = wallShearSegments(
      [slot("standard", 48), slot("window", 48), slot("standard", 48)],
      WALL_HEIGHT_IN,
    );
    expect(segmentIsCarriedBelow(split, 0, 144)).toBe(false);
  });

  it("forgives a tiling eighth, because the two storeys are tiled independently", () => {
    expect(segmentIsCarriedBelow(below, -0.125, 271.125)).toBe(true);
    expect(segmentIsCarriedBelow(below, -4, 275)).toBe(false);
  });

  it("nothing below carries nothing", () => {
    expect(segmentIsCarriedBelow([], 0, 48)).toBe(false);
  });
});

describe("segmentOverlapIn", () => {
  const segs = wallShearSegments(
    [slot("standard", 48), slot("window", 48), slot("standard", 48)],
    WALL_HEIGHT_IN,
  );

  it("measures the shared stretch, and is zero when there is none", () => {
    expect(segmentOverlapIn(segs[0]!, 24, 72)).toBeCloseTo(24, 9);
    expect(segmentOverlapIn(segs[0]!, 96, 144)).toBe(0);
    expect(segmentOverlapIn(segs[1]!, 0, 48)).toBe(0);
  });

  it("a fully contained interval overlaps by its own length", () => {
    expect(segmentOverlapIn(segs[1]!, 100, 120)).toBeCloseTo(20, 9);
  });
});
