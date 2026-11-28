import { describe, expect, it } from "vitest";
import { findAbsorbedCornerWalls } from "./absorbedCornerWalls";
import { retileWithOpenings, safetyGapWidthForRunIn, TILER_MIN_PANEL_WIDTH_IN, tileWall } from "./tiling";
import type { PanelSlot } from "./types";

const NOMINAL_IN = 25.5;
const NOMINAL_PAIR_IN = 2 * NOMINAL_IN; // 51in

/**
 * The top of the corner-absorb band for a wall of this length: a middle is
 * absorbed only while it cannot hold the run's own safety gap PLUS one legal
 * panel. Derived rather than written out, because the FLOOR moved on
 * 2026-11-28 (24in -> 15.5in, the panel's own depth) and with it this whole
 * band -- measured, from 51.125in-75.375in down to 51.25in-66.875in. Three
 * cases below were sized for the old band and had to be re-sized; deriving the
 * edge means the next floor change re-sizes them by itself.
 */
const bandTopIn = (lengthIn: number): number =>
  NOMINAL_PAIR_IN + TILER_MIN_PANEL_WIDTH_IN + safetyGapWidthForRunIn(lengthIn);

describe("findAbsorbedCornerWalls", () => {
  it("reports a wall whose corner pair absorbed a sub-minimum middle", () => {
    const slots = tileWall(61.75, 40, NOMINAL_IN, "end", true, true).slots;
    expect(findAbsorbedCornerWalls({ AB: slots }, NOMINAL_IN)).toEqual([
      { wallId: "AB", cornerWidthsIn: [30.875, 30.875], absorbedIn: 10.75, nominalCornerWidthIn: NOMINAL_IN },
    ]);
  });

  it("reports the absorbed amount as exactly the middle that had nowhere to go", () => {
    // 64in wall: 51in of nominal corners, 13in of middle. That 13in is what
    // the pair took, and the shop can read it straight off the entry.
    // WAS 72in/21in until 2026-11-28. A 21in middle is no longer absorbed at
    // all -- it now holds a 1/2in gap and a 20.5in panel, which is legal at the
    // 15.5in floor and was not at 24in. The case still has to be a wall INSIDE
    // the band, so it moved; the behaviour under test did not change.
    const slots = tileWall(64, 40, NOMINAL_IN, "end", true, true).slots;
    const [entry] = findAbsorbedCornerWalls({ CD: slots }, NOMINAL_IN);
    expect(entry!.absorbedIn).toBe(13);
    expect(entry!.cornerWidthsIn).toEqual([32, 32]);
  });

  it("reports the wider corner first when the odd eighth makes them differ", () => {
    // 66-7/8in -- one eighth under the band top, so an odd number of eighths
    // is shared between two corners. Was 74.875in, for the reason above.
    const slots = tileWall(66.875, 40, NOMINAL_IN, "end", true, true).slots;
    expect(findAbsorbedCornerWalls({ AB: slots }, NOMINAL_IN)[0]!.cornerWidthsIn).toEqual([33.5, 33.375]);
  });

  it("is silent on an ordinary wall with nominal corners and a real middle", () => {
    // Exactly AT the band top: the middle can just hold the run's own gap plus
    // one legal panel, so nothing is absorbed. The edge is derived -- it has
    // moved twice (out by the gap's 1/2in on 2026-10-01, then in by 8.5in when
    // the floor dropped on 2026-11-28) and a literal was wrong both times.
    expect(findAbsorbedCornerWalls({ AB: tileWall(bandTopIn(67), 40, NOMINAL_IN, "end", true, true).slots }, NOMINAL_IN)).toEqual([]);
    expect(findAbsorbedCornerWalls({ AB: tileWall(75.5, 40, NOMINAL_IN, "end", true, true).slots }, NOMINAL_IN)).toEqual([]);
    expect(findAbsorbedCornerWalls({ AB: tileWall(360, 40, NOMINAL_IN, "end", true, true).slots }, NOMINAL_IN)).toEqual([]);
    // Exactly 51in: the pair fits at nominal width with a zero middle, so
    // nothing was absorbed and nothing is reported.
    expect(findAbsorbedCornerWalls({ AB: tileWall(51, 40, NOMINAL_IN, "end", true, true).slots }, NOMINAL_IN)).toEqual([]);
  });

  it("is silent on the merged corner, deliberately — that rule predates this one", () => {
    expect(findAbsorbedCornerWalls({ AB: tileWall(48, 40, NOMINAL_IN, "end", true, true).slots }, NOMINAL_IN)).toEqual([]);
  });

  it("is silent on a wall owning only one corner, however short", () => {
    expect(findAbsorbedCornerWalls({ AB: tileWall(40, 40, NOMINAL_IN, "end", true, false).slots }, NOMINAL_IN)).toEqual([]);
  });

  it("still reports a band wall that kept an opening", () => {
    // Corners at 27in each with a 20in window between them — the opening is
    // not a fabricated panel, so it does not disqualify the shape.
    const slots: PanelSlot[] = [
      { type: "corner", widthIn: 27 },
      { type: "window", widthIn: 20 },
      { type: "corner", widthIn: 27 },
    ];
    expect(findAbsorbedCornerWalls({ AB: slots }, NOMINAL_IN)).toEqual([
      { wallId: "AB", cornerWidthsIn: [27, 27], absorbedIn: 3, nominalCornerWidthIn: NOMINAL_IN },
    ]);
  });

  it("covers an octagon's safety-oct-corner variant, which is still a corner panel", () => {
    const slots: PanelSlot[] = [
      { type: "safety-oct-corner", widthIn: 30 },
      { type: "corner", widthIn: 30 },
    ];
    expect(findAbsorbedCornerWalls({ "01": slots }, NOMINAL_IN)).toHaveLength(1);
  });

  it("handles an empty or absent slot map without inventing anything", () => {
    expect(findAbsorbedCornerWalls({}, NOMINAL_IN)).toEqual([]);
    expect(findAbsorbedCornerWalls({ AB: [] }, NOMINAL_IN)).toEqual([]);
  });

  it("fires on exactly the band and nowhere else, swept every eighth from 24in to 200in", () => {
    for (let eighths = 24 * 8; eighths <= 200 * 8; eighths++) {
      const lengthIn = eighths / 8;
      const slots = tileWall(lengthIn, 40, NOMINAL_IN, "end", true, true).slots;
      const reported = findAbsorbedCornerWalls({ AB: slots }, NOMINAL_IN).length === 1;
      // The middle must hold the run's own safety gap AND one legal panel, so
      // the top edge is the nominal pair plus both. MEASURED on 2026-11-28
      // after the floor dropped to 15.5in: 51.25in to 66.875in inclusive,
      // where it was 51.125in to 75.375in. Derived rather than re-typed --
      // this assertion has now been re-pointed twice.
      expect(reported).toBe(lengthIn > NOMINAL_PAIR_IN && lengthIn < bandTopIn(lengthIn));
    }
  });

  it("reports a band wall that kept a COLUMN, which it used to miss entirely", () => {
    /* The defect this covers: a column sat in the disqualifier list alongside
       standard/braced, so a band wall carrying one reported NOTHING. A column
       is a reservation like a window or a door, not a fabricated plain panel.

       THE TILER CAN NO LONGER PRODUCE THIS SHAPE, AND THAT IS WHY THE SLOTS
       ARE NOW HAND-BUILT. It used to: a 70in wall with a 16.75in column tiled
       to corner 26.625 | column 16.75 | corner 26.625, because its 19in middle
       was under the old 24in floor (so the corners absorbed it) and still wide
       enough to keep the 16.75in reservation. Those two cannot both hold at the
       15.5in floor -- the band top is now a 16in middle, narrower than the
       column it would have to keep -- so MEASURED on 2026-11-28, every band
       wall carrying a column DROPS the reservation instead. The walk's own
       behaviour is unchanged and still needs covering, so the shape is
       asserted directly rather than deleted with the tiling that reached it. */
    const withColumn: PanelSlot[] = [
      { type: "corner", widthIn: 26.625 },
      { type: "column", widthIn: 16.75 },
      { type: "corner", widthIn: 26.625 },
    ];
    expect(findAbsorbedCornerWalls({ AB: withColumn }, NOMINAL_IN)).toEqual([
      { wallId: "AB", cornerWidthsIn: [26.625, 26.625], absorbedIn: 2.25, nominalCornerWidthIn: NOMINAL_IN },
    ]);
    // What the tiler does with that wall NOW: nominal corners, and the column
    // dropped rather than kept. Pinned so the supersession above is a measured
    // fact in the suite and not only a comment.
    const tiled = retileWithOpenings(70, 40, NOMINAL_IN, "end", true, true, [
      { beforeStandardCount: 0, type: "column", widthIn: 16.75 },
    ]).slots;
    expect(tiled.filter((s) => s.type === "corner").map((s) => s.widthIn)).toEqual([NOMINAL_IN, NOMINAL_IN]);
    expect(findAbsorbedCornerWalls({ AB: tiled }, NOMINAL_IN)).toEqual([]);
  });

  it("is still silent when a fabricated plain panel sits between the corners", () => {
    // The shape test that has to keep working: wide corners AND a standard
    // panel is not the absorbed shape (and the tiler cannot produce it).
    const slots: PanelSlot[] = [
      { type: "corner", widthIn: 30 },
      { type: "standard", widthIn: 40 },
      { type: "corner", widthIn: 30 },
    ];
    expect(findAbsorbedCornerWalls({ AB: slots }, NOMINAL_IN)).toEqual([]);
  });

  // -------------------------------------------------------------------------
  // THE 39in SQUARE BALE CORNER (2026-09-26)
  //
  // This file's own doc comment already named Square Bale as the reason
  // `nominalCornerWidthIn` is carried on the record — but no test ever passed
  // 39in, so the value the app really does tile Square Bale corners at was
  // never exercised here. Both halves matter: the record shape works at 39in,
  // AND the tiler must never hand it a widened bale corner to report.
  // -------------------------------------------------------------------------
  const BALE_IN = 39;

  it("measures an absorbed pair against the 39in bale nominal, not against 25.5in", () => {
    const slots: PanelSlot[] = [
      { type: "corner", widthIn: 42 },
      { type: "corner", widthIn: 42 },
    ];
    expect(findAbsorbedCornerWalls({ AB: slots }, BALE_IN)).toEqual([
      { wallId: "AB", cornerWidthsIn: [42, 42], absorbedIn: 6, nominalCornerWidthIn: BALE_IN },
    ]);
    // Measured against the WRONG nominal the same pair reads as 33in absorbed,
    // which is why the nominal travels on the record instead of being looked up.
    expect(findAbsorbedCornerWalls({ AB: slots }, NOMINAL_IN)[0]!.absorbedIn).toBe(33);
  });

  it("never has anything to report under Square Bale, because bale corners do not widen", () => {
    // `cornerMayWiden: false` — Tommy: "No — refuse instead." Swept across the
    // whole moved 78in-102.5in band: no absorbed pair is ever produced, so this
    // entry never fires and the wall is refused by name instead.
    for (let eighths = 78 * 8; eighths <= 102 * 8; eighths++) {
      const lengthIn = eighths / 8;
      const slots = tileWall(lengthIn, 39, BALE_IN, "end", true, true, true, false).slots;
      expect(findAbsorbedCornerWalls({ AB: slots }, BALE_IN)).toEqual([]);
    }
  });
});
