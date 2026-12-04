import { describe, expect, it } from "vitest";
import {
  DECK_SAFETY_GAP_NARROW_IN,
  DECK_SAFETY_GAP_SPACING_TARGET_IN,
  DECK_SAFETY_GAP_SPACING_TOLERANCE_IN,
  DECK_SAFETY_GAP_WIDE_IN,
  deckSafetyGapWidthForRunIn,
  planDeckSafetyGaps,
} from "./deckSafetyGaps";
import { FLOOR_ROOF_MIN_PANEL_WIDTH_IN } from "./floorRoofPanelMembers";

/**
 * ⚠ **HIS 2026-11-26 ASK: *"safety gaps in the floor and the roof ... would be
 * awesome as well"*, answered *"Yes, floor and roof both."***
 *
 * Every run below is one the app really plans — measured off
 * `computeDeckPanelTakeoff` on the Home tiles, 2026-12-04 — so these are not
 * invented shapes. The figures in the rule are all the WALL's, mirrored.
 */

const MIN = FLOOR_ROOF_MIN_PANEL_WIDTH_IN;
const field = (n: number) => Array.from({ length: n }, () => 24);
const sum = (ws: readonly number[]) => ws.reduce((a, b) => a + b, 0);

describe("a deck run gets the wall's own safety gaps", () => {
  it("⚠ the two widths and the threshold are the wall's, measured against the RUN", () => {
    expect(deckSafetyGapWidthForRunIn(144)).toBe(DECK_SAFETY_GAP_NARROW_IN);
    expect(deckSafetyGapWidthForRunIn(144.125)).toBe(DECK_SAFETY_GAP_WIDE_IN);
    expect(DECK_SAFETY_GAP_WIDE_IN).toBe(0.75);
    expect(DECK_SAFETY_GAP_NARROW_IN).toBe(0.5);
  });

  it("⚠⚠ the Tiny House floor: the 17in remainder pays, and the 15.5in edge does NOT", () => {
    /* Real: [15.5e, 24 x 10, 17r, 15.5e] over a 288in run. The edge panel is
       15.5 because that IS the wall thickness (his 2026-10-23), so it can
       never be the donor — the panel inboard of the gap pays. */
    const run = [15.5, ...field(10), 17, 15.5];
    expect(sum(run)).toBe(288);
    const got = planDeckSafetyGaps({
      widthsIn: run,
      gapEnd: "end",
      gapWidthIn: deckSafetyGapWidthForRunIn(288),
      minPanelWidthIn: MIN,
    });
    expect(got.notes).toEqual([]);
    expect(got.gapIndexes).toEqual([12]);
    expect(got.widthsIn.slice(-3)).toEqual([16.25, 0.75, 15.5]);
    /* ⚠ The invariant that makes a deck gap possible at all: absorbed, so the
       run is still the run and no seam after it moves. */
    expect(sum(got.widthsIn)).toBeCloseTo(288, 9);
  });

  it("⚠ and from the other end it is the other neighbour that pays", () => {
    const run = [15.5, ...field(10), 17, 15.5];
    const got = planDeckSafetyGaps({
      widthsIn: run,
      gapEnd: "start",
      gapWidthIn: 0.75,
      minPanelWidthIn: MIN,
    });
    expect(got.gapIndexes[0]).toBe(1);
    expect(got.widthsIn.slice(0, 3)).toEqual([15.5, 0.75, 23.25]);
    expect(sum(got.widthsIn)).toBeCloseTo(288, 9);
  });

  it("⚠ a roof run has no edge panel at all, and a field panel pays", () => {
    /* Real: the Tiny House roof plane, [17r, 24 x 10] over 257in — inset by
       the gable wall at each end, so there is no 15.5in edge panel. */
    const run = [17, ...field(10)];
    expect(sum(run)).toBe(257);
    const got = planDeckSafetyGaps({ widthsIn: run, gapEnd: "end", gapWidthIn: 0.75, minPanelWidthIn: MIN });
    expect(got.notes).toEqual([]);
    expect(got.widthsIn.slice(-3)).toEqual([23.25, 0.75, 24]);
    expect(sum(got.widthsIn)).toBeCloseTo(257, 9);
  });

  it("⚠⚠ a 48ft run gets TWO, the second at the joint nearest 24ft from the first", () => {
    /* Real: The Tank's floor, [15.5e, 24 x 22, 17r, 15.5e] over 576in. His
       *"approximately every 24 ft away plus or minus 4 ft whatever is
       closer"*, and nothing is resized to hit it — the gap lands on a joint
       the run already has. */
    const run = [15.5, ...field(22), 17, 15.5];
    expect(sum(run)).toBe(576);
    const got = planDeckSafetyGaps({ widthsIn: run, gapEnd: "end", gapWidthIn: 0.75, minPanelWidthIn: MIN });
    expect(got.notes).toEqual([]);
    expect(got.gapIndexes).toHaveLength(2);
    expect(sum(got.widthsIn)).toBeCloseTo(576, 9);

    /* Where they landed, measured from the run's END — the direction the rule
       walks, because that is the end his least-accessible rule picked. */
    const atIn: number[] = [];
    let cursor = 0;
    got.widthsIn.forEach((w, i) => {
      if (got.gapIndexes.includes(i)) atIn.push(576 - cursor);
      cursor += w;
    });
    /* ⚠ Measured from the END, so the ANCHOR is the smallest of them and is
       last in run order — not the first, which is the mistake this comment
       exists to stop being made again. */
    const fromEndIn = [...atIn].sort((a, b) => a - b);
    expect(fromEndIn[0]).toBeCloseTo(16.25, 9);
    const apartIn = fromEndIn[1]! - fromEndIn[0]!;
    expect(Math.abs(apartIn - DECK_SAFETY_GAP_SPACING_TARGET_IN)).toBeLessThanOrEqual(
      DECK_SAFETY_GAP_SPACING_TOLERANCE_IN,
    );
  });

  it("⚠ a 55ft run gets THREE — the Cindy, which is the longest tile", () => {
    /* Real: [15.5e, 24 x 24, 16r, 16r, 15.5e] over 663in. */
    const run = [15.5, ...field(25), 16, 16, 15.5];
    expect(sum(run)).toBe(663);
    const got = planDeckSafetyGaps({ widthsIn: run, gapEnd: "end", gapWidthIn: 0.75, minPanelWidthIn: MIN });
    expect(got.gapIndexes).toHaveLength(3);
    expect(sum(got.widthsIn)).toBeCloseTo(663, 9);
  });

  it("⚠ an octagon courtyard floor, whose every panel is a remainder, still gets one", () => {
    /* Real: [15.5, 20.9 x 5, 18.75 x 3, 19.875 x 4, 18.75 x 3, 20.9 x 5, 15.5]
       over 432in — planned off the building's corners, not the module. */
    const run = [
      15.5,
      ...Array.from({ length: 5 }, () => 20.9),
      ...Array.from({ length: 3 }, () => 18.75),
      ...Array.from({ length: 4 }, () => 19.875),
      ...Array.from({ length: 3 }, () => 18.75),
      ...Array.from({ length: 5 }, () => 20.9),
      15.5,
    ];
    const got = planDeckSafetyGaps({ widthsIn: run, gapEnd: "end", gapWidthIn: 0.75, minPanelWidthIn: MIN });
    expect(got.notes).toEqual([]);
    expect(got.gapIndexes.length).toBeGreaterThanOrEqual(1);
    expect(sum(got.widthsIn)).toBeCloseTo(sum(run), 6);
    for (const [i, w] of got.widthsIn.entries()) {
      if (got.gapIndexes.includes(i)) continue;
      expect(w, `panel ${i} left at ${w}in`).toBeGreaterThanOrEqual(MIN - 1e-9);
    }
  });

  it("⚠⚠ it says WHICH SIDE paid, because that boundary is not a module station", () => {
    /* The gap and its donor together still span one module, so the boundary
       between them is off the grid. A consumer that published it as a seam
       would have `seamStudXsForWallSlots` put a stud 3/4in from the doubled
       stud at a real joint. Inferring the donor from the widths is guesswork;
       this is the rule saying what it did. */
    const fromEnd = planDeckSafetyGaps({
      widthsIn: [15.5, ...field(10), 17, 15.5],
      gapEnd: "end",
      gapWidthIn: 0.75,
      minPanelWidthIn: MIN,
    });
    expect(fromEnd.gaps).toEqual([{ index: 12, donorSide: "before" }]);
    expect(fromEnd.widthsIn[11]).toBe(16.25);

    const fromStart = planDeckSafetyGaps({
      widthsIn: [15.5, ...field(10), 17, 15.5],
      gapEnd: "start",
      gapWidthIn: 0.75,
      minPanelWidthIn: MIN,
    });
    expect(fromStart.gaps).toEqual([{ index: 1, donorSide: "after" }]);
    expect(fromStart.widthsIn[2]).toBe(23.25);

  });

  it("⚠⚠ where its own joint cannot pay, the gap STEPS INWARD and says so", () => {
    /* `[15.5, 24, 24, 12, 15.5]` from the `end`: the terminal panel may not
       donate (15.5in IS the wall thickness) and the 12in neighbour is already
       at the minimum, so that joint is genuinely unavailable. The first
       version gave up here and shipped a deck with no erection gap at all.
       ±2ft of position is well inside his *"approximately"*. */
    const got = planDeckSafetyGaps({
      widthsIn: [15.5, 24, 24, 12, 15.5],
      gapEnd: "end",
      gapWidthIn: 0.75,
      minPanelWidthIn: MIN,
    });
    expect(got.gaps).toEqual([{ index: 3, donorSide: "before" }]);
    expect(got.widthsIn).toEqual([15.5, 24, 23.25, 0.75, 12, 15.5]);
    expect(got.notes[0]).toMatch(/1 panel further in than the end joint/);
    /* ⚠ Still conserved — moving the gap does not change what it costs. */
    expect(sum(got.widthsIn)).toBeCloseTo(91, 9);
  });

  it("⚠ REFUSES in words rather than leaving a panel under the minimum", () => {
    /* Both panels already at the 12in minimum: nothing can donate, and that
       is said out loud rather than shipping a deck with no erection gap. */
    const got = planDeckSafetyGaps({ widthsIn: [12, 12], gapEnd: "end", gapWidthIn: 0.75, minPanelWidthIn: MIN });
    expect(got.gapIndexes).toEqual([]);
    expect(got.widthsIn).toEqual([12, 12]);
    expect(got.notes[0]).toMatch(/carries no safety gap/);
  });

  it("⚠ a single-panel run has no joint to sit at, and says so", () => {
    const got = planDeckSafetyGaps({ widthsIn: [24], gapEnd: "end", gapWidthIn: 0.75, minPanelWidthIn: MIN });
    expect(got.gapIndexes).toEqual([]);
    expect(got.notes[0]).toMatch(/no joint for a safety gap/);
  });

  it("⚠⚠ no two gaps are ever adjacent, at any length the app can draw", () => {
    /* A gap beside a gap would be a 1.5in void with no panel between, and the
       spacing search is what prevents it. Swept every run from 2ft to 80ft on
       the module. */
    for (let panels = 2; panels <= 40; panels++) {
      const run = [15.5, ...field(panels), 15.5];
      const got = planDeckSafetyGaps({
        widthsIn: run,
        gapEnd: "end",
        gapWidthIn: deckSafetyGapWidthForRunIn(sum(run)),
        minPanelWidthIn: MIN,
      });
      expect(sum(got.widthsIn), `${panels} panels`).toBeCloseTo(sum(run), 6);
      for (let i = 1; i < got.gapIndexes.length; i++) {
        expect(got.gapIndexes[i]! - got.gapIndexes[i - 1]!, `${panels} panels`).toBeGreaterThan(1);
      }
      /* And one gap per ~24ft, give or take the tolerance. */
      const expected = Math.max(1, Math.floor(sum(run) / (DECK_SAFETY_GAP_SPACING_TARGET_IN + DECK_SAFETY_GAP_SPACING_TOLERANCE_IN)));
      expect(got.gapIndexes.length, `${panels} panels, ${sum(run)}in`).toBeGreaterThanOrEqual(expected);
    }
  });
});
