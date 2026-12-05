import { describe, expect, it } from "vitest";
import { computeGableTiledRow, retileWithOpenings, type GableWallJointSpan, type RoofProfilePoint } from "@building-integrity/geometry";
import {
  COLUMN_TOTAL_WIDTH_IN,
  gableHeelHeightDefaultIn,
  trussPlateInsetDefaultIn,
} from "@building-integrity/panel-catalog";

/**
 * ⚠⚠ **A TRUSS-PLATE-INSET GABLE OVER A SHORT WALL IS BUILT AS PANELS A
 * QUARTER OF AN INCH WIDE. KNOWN, MEASURED 2026-12-04, PINNED — NOT FIXED.**
 *
 * Found by adding the length axis to `gablePeakSweep.test.ts`: that file sweeps
 * the PEAK across three fixed wall lengths, and nothing in the repo had ever
 * swept the wall itself. On a 96in gable wall with a ridge column and the truss
 * plate inset, the whole row comes back as **two 1in tiles** —
 * `[x48 +1in] [x49 +1in]`, a two-inch gable above an eight-foot wall. At 122in
 * the tiles are **0.25in**.
 *
 * A gable tile is framed with a 1 1/2in stud at each edge, so anything under
 * `GABLE_MIN_JOINT_ALIGNED_TILE_IN` (3in, derived from the panel in
 * `gableTiledRow.ts`) is two studs with nothing between them. These tiles are
 * NOT marked `isSafetyGap` and are NOT demoted by the too-short-to-build rule,
 * so `Building3DView` builds them and they reach a cut list.
 *
 * ### The measurement, every inch from 36in to 600in, peak RE-CENTRED
 *
 * | gable ends | sub-3in tiles |
 * | --- | --- |
 * | full height (**his default**, `gable_ends_full_height`) | **none at any length** |
 * | truss-plate inset + heel (the Settings toggle) | **two bands, 12 lengths**: 96-101in and 122-127in |
 *
 * Widths run 0.25in to 2.25in. Each band is exactly 6in wide and they sit 26in
 * apart.
 *
 * ⚠⚠ **THOSE TWELVE LENGTHS ARE THE BEST CASE, and reading this file alone
 * would understate the defect by forty times.** They are what a peak
 * RE-DERIVED from the new shape gives. A peak CARRIED through the resize —
 * which is what page.tsx actually does, via `remapEndAnchoredPositions` —
 * slivers **every length from 96in to 576in with no gaps** when it sits 24in
 * from a corner. The full table, per peak policy, and the no-gaps pin, are in
 * `gablePeakSweep.test.ts` ("an off-joint peak slivers an inset gable at EVERY
 * length"). **The cause is the peak's position relative to the joints the
 * gable row must honour, not the wall's length** — which makes it
 * `roof_follows_the_shape` seen from the gable's side.
 *
 * ### Why this is pinned and not fixed
 *
 * ⚠ **The fix is a building decision and it is Tommy's.** A gable this shallow
 * can honestly be built three ways: build NOTHING over the wall (the triangle
 * is too shallow to panelize), widen the row so the sliver is absorbed into a
 * real panel, or fold it into a neighbour the way `deckPanelCut` folds a deck
 * sliver. Those are three different buildings, and the sliver here sits beside
 * anchors — a ridge-column edge, a gable window edge — that may not be moved.
 *
 * ⚠ **It is NOT the gable sliver collapse in `computeGableTiledRow`.** That was
 * the first suspect and it is falsified: deleting its `e - prev < minEighths`
 * branch outright leaves all 60 sweeps in `gablePeakSweep.test.ts` passing. The
 * row's own EXTENT is what is wrong — it covers 2in of a 96in wall — not the
 * edges inside it.
 *
 * **This file exists so the re-centred bands cannot widen or move unnoticed**,
 * and so that the one configuration he actually ships — full-height gable ends
 * — is pinned clean at every length. When the decision lands both files should
 * go red, and be replaced by the rule.
 */
describe("⚠ sub-3in gable tiles on a short inset gable — known, pinned, unfixed", () => {
  const STANDARD_IN = 48;
  const CORNER_IN = 15.5;
  const EAVE_IN = 120;

  /** The wall's own joints, cumulative — `gableWallJointSpansFor`'s shape. */
  function wallJointSpans(lengthIn: number): GableWallJointSpan[] {
    const spans: GableWallJointSpan[] = [];
    let cursor = 0;
    for (const slot of retileWithOpenings(lengthIn, STANDARD_IN, CORNER_IN, "end", true, true, [], true, true).slots) {
      spans.push({ xStartIn: cursor, xEndIn: cursor + slot.widthIn, isSafetyGap: slot.type === "safety-gap" });
      cursor += slot.widthIn;
    }
    return spans;
  }

  function slimTileWidthsAt(lengthIn: number, inset: boolean): number[] {
    const points: RoofProfilePoint[] = [
      { xIn: Math.round(lengthIn / 2), heightIn: EAVE_IN + (lengthIn / 2) * (4 / 12), isExplicitPosition: true },
    ];
    return computeGableTiledRow(
      lengthIn,
      EAVE_IN,
      points,
      STANDARD_IN,
      inset ? trussPlateInsetDefaultIn.value : 0,
      true,
      inset ? gableHeelHeightDefaultIn.value : 0,
      "truss-heel",
      [],
      COLUMN_TOTAL_WIDTH_IN,
      0,
      lengthIn,
      wallJointSpans(lengthIn),
      0,
    )
      .filter((tile) => !tile.isSafetyGap && tile.widthIn < 3)
      .map((tile) => tile.widthIn);
  }

  /**
   * ⚠ **Both bands below were measured AT these two values, and both are
   * `pending-BI-confirmation`** — so a change to either re-bases the whole
   * measurement. Asserted here rather than copied into the geometry package
   * (which cannot import the catalog) so that a moved default goes red and the
   * bands get re-measured instead of silently meaning something else.
   */
  it("is pinned against the inset and heel the bands were measured at", () => {
    expect(trussPlateInsetDefaultIn.value).toBe(5.5);
    expect(gableHeelHeightDefaultIn.value).toBe(6);
    expect(trussPlateInsetDefaultIn.status).toBe("pending-BI-confirmation");
    expect(gableHeelHeightDefaultIn.status).toBe("pending-BI-confirmation");
    expect(COLUMN_TOTAL_WIDTH_IN).toBe(25.5);
  });

  it("never happens on a FULL-HEIGHT gable — his default — at any length from 36in to 600in", () => {
    const hits: string[] = [];
    for (let lengthIn = 36; lengthIn <= 600; lengthIn++) {
      const slim = slimTileWidthsAt(lengthIn, false);
      if (slim.length > 0) hits.push(`${lengthIn}in: ${slim.join("/")}`);
    }
    expect(hits.slice(0, 10)).toEqual([]);
    expect(hits.length).toBe(0);
  });

  it("happens on an INSET gable at exactly twelve lengths, in two 6in bands", () => {
    const hits: Record<number, number[]> = {};
    for (let lengthIn = 36; lengthIn <= 600; lengthIn++) {
      const slim = slimTileWidthsAt(lengthIn, true);
      if (slim.length > 0) hits[lengthIn] = slim;
    }
    expect(Object.keys(hits).map(Number)).toEqual([96, 97, 98, 99, 100, 101, 122, 123, 124, 125, 126, 127]);
    // The narrowest thing the app will currently build and call a panel.
    expect(Math.min(...Object.values(hits).flat())).toBe(0.25);
    expect(Math.max(...Object.values(hits).flat())).toBe(2.25);
    expect(hits[96]).toEqual([1, 1]);
  });
});
