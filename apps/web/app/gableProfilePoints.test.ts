import { describe, expect, it } from "vitest";
import {
  capGableTileHeights,
  computeRiseFtForPitch,
  GABLE_SHED_SNAP_THRESHOLD_IN,
  matchStandardPitchIn12,
  resolveGableProfilePoints,
  gableTileRoofTopLiftIn,
  gableWindowCapHeightsIn,
  GABLE_WINDOW_MIN_CAP_HEIGHT_IN,
  GABLE_WINDOW_MIN_RO_HEIGHT_IN,
  GABLE_WINDOW_MIN_TILE_RISE_IN,
  gableWindowFit,
  resolveHeelSeat,
} from "./gableProfilePoints";
import {
  buildGablePanelMembers,
  GABLE_PANEL_MAX_HEIGHT_IN,
  GABLE_PANEL_MIN_HEIGHT_IN,
  roofTopAboveRooflineIn,
} from "@building-integrity/panel-catalog";

describe("resolveGableProfilePoints", () => {
  it("defaults a 1-point (peaked) profile to the wall's midpoint, not explicit, not snapped", () => {
    const result = resolveGableProfilePoints([16], [null], 240);
    expect(result.pointCount).toBe(1);
    expect(result.resolvedPointXsIn).toEqual([120]);
    expect(result.pointIsExplicit).toEqual([false]);
    expect(result.pointIsSnapped).toEqual([false]);
    expect(result.isShedRoof).toBe(false);
  });

  it("defaults a 2-point (flat-top) profile to a symmetric middle-third split", () => {
    const result = resolveGableProfilePoints([16, 16], [null, null], 240);
    expect(result.pointCount).toBe(2);
    expect(result.resolvedPointXsIn).toEqual([80, 160]);
    expect(result.pointIsExplicit).toEqual([false, false]);
    expect(result.isShedRoof).toBe(false);
  });

  it("respects an explicit stored position, clamped to [0, wallWidthIn]", () => {
    const inRange = resolveGableProfilePoints([16], [50], 240);
    expect(inRange.resolvedPointXsIn).toEqual([50]);
    expect(inRange.pointIsExplicit).toEqual([true]);

    const belowRange = resolveGableProfilePoints([16], [-10], 240);
    expect(belowRange.resolvedPointXsIn).toEqual([0]);

    const aboveRange = resolveGableProfilePoints([16], [300], 240);
    expect(aboveRange.resolvedPointXsIn).toEqual([240]);
  });

  it("snaps only an explicitly-positioned point within the threshold of either end", () => {
    const atLeftEdge = resolveGableProfilePoints([16], [GABLE_SHED_SNAP_THRESHOLD_IN - 1], 240);
    expect(atLeftEdge.pointIsSnapped).toEqual([true]);
    expect(atLeftEdge.isShedRoof).toBe(true);

    const justOutsideLeft = resolveGableProfilePoints([16], [GABLE_SHED_SNAP_THRESHOLD_IN + 1], 240);
    expect(justOutsideLeft.pointIsSnapped).toEqual([false]);
    expect(justOutsideLeft.isShedRoof).toBe(false);

    const atRightEdge = resolveGableProfilePoints([16], [240 - (GABLE_SHED_SNAP_THRESHOLD_IN - 1)], 240);
    expect(atRightEdge.pointIsSnapped).toEqual([true]);

    const exactlyAtThreshold = resolveGableProfilePoints([16], [GABLE_SHED_SNAP_THRESHOLD_IN], 240);
    expect(exactlyAtThreshold.pointIsSnapped).toEqual([false]); // strictly-less-than, the boundary itself doesn't snap
  });

  it("never snaps a defaulted (non-explicit) position, even if it lands within the snap threshold", () => {
    // A narrow wall where the default midpoint itself falls inside the snap zone.
    const result = resolveGableProfilePoints([16], [null], 30);
    expect(result.resolvedPointXsIn).toEqual([15]);
    expect(result.pointIsExplicit).toEqual([false]);
    expect(result.pointIsSnapped).toEqual([false]);
    expect(result.isShedRoof).toBe(false);
  });

  it("isShedRoof is true if ANY point is snapped, in a multi-point profile", () => {
    const oneSnapped = resolveGableProfilePoints([16, 16], [5, 120], 240);
    expect(oneSnapped.pointIsSnapped).toEqual([true, false]);
    expect(oneSnapped.isShedRoof).toBe(true);
  });
});

describe("computeRiseFtForPitch", () => {
  it("computes rise for a shed run (full wall width)", () => {
    // 20ft wall (240in), 4/12 pitch -> 240 * 4/12 = 80in = 6.6666...ft, rounded to the nearest inch.
    expect(computeRiseFtForPitch(4, 240)).toBeCloseTo(80 / 12, 6);
  });

  it("computes rise for a centered-peak run (half the wall width)", () => {
    // 20ft wall, centered peak run = 120in, 12/12 pitch -> 120in rise = 10ft exactly.
    expect(computeRiseFtForPitch(12, 120)).toBe(10);
  });

  it("rounds the rise to the nearest inch", () => {
    // 100in run, 6/12 pitch -> 50in exactly -> 50/12ft.
    expect(computeRiseFtForPitch(6, 100)).toBeCloseTo(50 / 12, 6);
  });

  it("adds a flat heel offset on top of the sloped portion's own rise", () => {
    // 100in run, 6/12 pitch -> 50in sloped rise, +6in heel -> 56/12ft.
    expect(computeRiseFtForPitch(6, 100, 6)).toBeCloseTo(56 / 12, 6);
  });
});

describe("resolveHeelSeat", () => {
  it("returns zero offsets when heel is disabled", () => {
    expect(resolveHeelSeat(240, 40, 0, 1)).toEqual({ runOffsetIn: 0, heelOffsetIn: 0 });
  });

  it("returns a one-seat offset for a shed's own single (far) eligible corner", () => {
    // Mirrors gableTiledRow.ts's resolveAnchors: cornerCount=1 -> seatWidthNeededIn = 40, fits in a 240in wall.
    expect(resolveHeelSeat(240, 40, 6, 1)).toEqual({ runOffsetIn: 40, heelOffsetIn: 6 });
  });

  it("returns a two-seat offset for a centered peak's own two eligible corners", () => {
    expect(resolveHeelSeat(240, 40, 6, 2)).toEqual({ runOffsetIn: 40, heelOffsetIn: 6 });
  });

  it("falls back to zero offsets when the seat(s) needed wouldn't fit the wall", () => {
    // cornerCount=2 needs 2*40=80in of seat; a 60in wall can't fit it.
    expect(resolveHeelSeat(60, 40, 6, 2)).toEqual({ runOffsetIn: 0, heelOffsetIn: 0 });
  });

  it("panel-depth mode: returns an insetIn-wide run offset with no heel bump", () => {
    expect(resolveHeelSeat(240, 40, 6, 1, "panel-depth", 5.5)).toEqual({ runOffsetIn: 5.5, heelOffsetIn: 0 });
  });

  it("panel-depth mode: ignores heelHeightIn/standardWidthIn entirely", () => {
    expect(resolveHeelSeat(240, 999, 999, 2, "panel-depth", 5.5)).toEqual({ runOffsetIn: 5.5, heelOffsetIn: 0 });
  });

  it("panel-depth mode: falls back to zero offsets when insetIn is 0 or the seat(s) wouldn't fit", () => {
    expect(resolveHeelSeat(240, 40, 6, 1, "panel-depth", 0)).toEqual({ runOffsetIn: 0, heelOffsetIn: 0 });
    expect(resolveHeelSeat(10, 40, 6, 2, "panel-depth", 5.5)).toEqual({ runOffsetIn: 0, heelOffsetIn: 0 });
  });
});

describe("capGableTileHeights", () => {
  it("passes true heights through untouched when the taller edge already fits under the cap", () => {
    expect(capGableTileHeights(60, 90, 96)).toEqual({ leftEdgeHeightIn: 60, rightEdgeHeightIn: 90 });
  });

  it("stays sloped at the exact boundary — tallerIn === capHeightIn does not trigger flattening", () => {
    expect(capGableTileHeights(60, 96, 96)).toEqual({ leftEdgeHeightIn: 60, rightEdgeHeightIn: 96 });
  });

  it("flattens both edges to the cap when both true edges are above it", () => {
    // Both 100 and 110 exceed 96 -> flat at 96, gaps are each edge's own overflow.
    const result = capGableTileHeights(100, 110, 96);
    expect(result.leftEdgeHeightIn).toBe(96);
    expect(result.rightEdgeHeightIn).toBe(96);
    expect(result.verticalGapIn).toEqual({ leftIn: 4, rightIn: 14 });
  });

  it("flattens a straddling tile to its own shorter TRUE edge, not the cap — one gap is exactly 0", () => {
    // Left (80) is under the 96 cap, right (110) is over it. Flattening to
    // 80 (not 96) never makes the panel stick up past the true roofline on
    // the left, where the roof is only 80in — flattening to 96 would.
    const result = capGableTileHeights(80, 110, 96);
    expect(result.leftEdgeHeightIn).toBe(80);
    expect(result.rightEdgeHeightIn).toBe(80);
    expect(result.verticalGapIn).toEqual({ leftIn: 0, rightIn: 30 });
  });

  it("straddling case, mirrored (right edge is the shorter true one)", () => {
    const result = capGableTileHeights(110, 80, 96);
    expect(result.leftEdgeHeightIn).toBe(80);
    expect(result.rightEdgeHeightIn).toBe(80);
    expect(result.verticalGapIn).toEqual({ leftIn: 30, rightIn: 0 });
  });

  it("an already-flat tile above the cap flattens to the cap itself, same as the general 2-edges-over case", () => {
    expect(capGableTileHeights(120, 120, 96)).toEqual({
      leftEdgeHeightIn: 96,
      rightEdgeHeightIn: 96,
      verticalGapIn: { leftIn: 24, rightIn: 24 },
    });
  });

  it("an already-flat tile under the cap passes through with no gap", () => {
    expect(capGableTileHeights(60, 60, 96)).toEqual({ leftEdgeHeightIn: 60, rightEdgeHeightIn: 60 });
  });
});

describe("matchStandardPitchIn12", () => {
  it("matches an exact pitch", () => {
    expect(matchStandardPitchIn12(80, 240)).toBe(4); // 80/240*12 = 4
  });

  it("matches within half an inch of rise (rounding tolerance)", () => {
    expect(matchStandardPitchIn12(80.3, 240)).toBe(4);
    expect(matchStandardPitchIn12(79.7, 240)).toBe(4);
  });

  it("returns null when rise is not close to any standard pitch", () => {
    expect(matchStandardPitchIn12(85, 240)).toBeNull(); // 5in off from the nearest (4/12 = 80in)
  });

  it("returns null when the nearest pitch falls outside the 2-12/12 selectable range", () => {
    expect(matchStandardPitchIn12(5, 240)).toBeNull(); // ~0.25/12, below the 2/12 floor
    expect(matchStandardPitchIn12(260, 240)).toBeNull(); // 13/12, above the 12/12 ceiling
  });

  it("returns null for a non-positive run", () => {
    expect(matchStandardPitchIn12(80, 0)).toBeNull();
    expect(matchStandardPitchIn12(80, -10)).toBeNull();
  });
});

describe("⚠ gableTileRoofTopLiftIn — the gable's own top, as fabricated", () => {
  /* ⚠ **ASSERT THE JUNCTION, NOT EITHER SIDE OF IT.** Four rounds of "the
     gable isn't flush" all came from one distance measured in the wrong
     frame, and none of them broke a test. So these tests don't check the
     arithmetic against a copy of itself — they check that the panel the SHOP
     is told to build is one `buildGablePanelMembers` will accept, and that it
     reaches the same roof top `roofTopAboveRooflineIn` puts the roof at. */
  const EAVE_IN = 120;
  const DEPTH_IN = 15.5;
  const tile = (widthIn: number, riseLeftIn: number, riseRightIn: number) => ({
    widthIn,
    leftEdgeHeightIn: EAVE_IN + riseLeftIn,
    rightEdgeHeightIn: EAVE_IN + riseRightIn,
  });

  it("⚠ lifts a gable by the roof's PLUMB thickness — the same figure the roof's own anchor uses", () => {
    /* 16 3/8in through a 15 1/2in panel at 4:12, not 15 1/2in. Read from the
       one function, so flush is true by construction. */
    for (const pitchIn12 of [0, 2, 4, 6, 9, 12]) {
      const liftIn = gableTileRoofTopLiftIn(tile(48, 0, 16), "roof-top", DEPTH_IN, pitchIn12, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN);
      expect({ pitchIn12, liftIn }).toEqual({ pitchIn12, liftIn: roofTopAboveRooflineIn(DEPTH_IN, pitchIn12) });
    }
  });

  it("falls back to the TILE'S OWN RAKE when no pitch is resolved, rather than silently lifting nothing", () => {
    /* A missing pitch used to make the lift zero, which read on screen as
       "still not tall enough". roofTrussLayoutContext withholds itself on
       several shapes; the rake the tile is already cut to IS the pitch. */
    const liftIn = gableTileRoofTopLiftIn(tile(48, 0, 16), "roof-top", DEPTH_IN, undefined, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN);
    expect(liftIn).toBeCloseTo(roofTopAboveRooflineIn(DEPTH_IN, 4), 9);
    expect(liftIn).toBeGreaterThan(DEPTH_IN);
  });

  it("⚠ makes a SHED'S LOW CORNER a panel the builder will actually build", () => {
    /* The whole point. With the truss heel seat off, a shed's gable row runs
       to the corner where its roofline height is ZERO — and an unlifted tile
       there asked for a panel shorter than its own two skins, which
       buildGablePanelMembers answers with negative studs' worth of refusal. */
    const corner = tile(48, 0, 4);
    const liftIn = gableTileRoofTopLiftIn(corner, "roof-top", DEPTH_IN, 4, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN);
    const leftLocalIn = corner.leftEdgeHeightIn + liftIn - EAVE_IN;
    const rightLocalIn = corner.rightEdgeHeightIn + liftIn - EAVE_IN;
    expect(leftLocalIn).toBeGreaterThanOrEqual(GABLE_PANEL_MIN_HEIGHT_IN);
    const lifted = buildGablePanelMembers(corner.widthIn, DEPTH_IN, leftLocalIn, rightLocalIn, false);
    expect(lifted.filter((m) => m.memberId.startsWith("stud_corner_"))).toHaveLength(4);
    /* ...and UNLIFTED the same tile is a sliver: it still builds, because a
       gable tapering to nothing is a real triangle rather than an error, but
       its tapered edge carries no stud at all. That is the panel the cut list
       was describing before the lift reached it. */
    const unlifted = buildGablePanelMembers(corner.widthIn, DEPTH_IN, 0, 4, false);
    expect(unlifted.filter((m) => m.role === "stud")).toHaveLength(2);
  });

  it("leaves the tile's own RAKE untouched — both edges rise by the same amount", () => {
    const sloped = tile(48, 10, 26);
    const liftIn = gableTileRoofTopLiftIn(sloped, "roof-top", DEPTH_IN, 4, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN);
    const rakeBefore = sloped.rightEdgeHeightIn - sloped.leftEdgeHeightIn;
    const rakeAfter = sloped.rightEdgeHeightIn + liftIn - (sloped.leftEdgeHeightIn + liftIn);
    expect(rakeAfter).toBe(rakeBefore);
  });

  it("lifts NOTHING when the truss heel seat holds the row at the roofline", () => {
    expect(gableTileRoofTopLiftIn(tile(48, 0, 16), "at-roofline", DEPTH_IN, 4, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN)).toBe(0);
  });

  it("⚠ is CLAMPED to the fabrication ceiling, because the builder enforces it by THROWING", () => {
    /* And a throw inside the 3D view's memo takes the whole viewport, not one
       panel. A tile already at the ceiling gets no lift at all; one just
       under it gets only the room that is left. */
    const atCeiling = tile(48, GABLE_PANEL_MAX_HEIGHT_IN, GABLE_PANEL_MAX_HEIGHT_IN);
    expect(gableTileRoofTopLiftIn(atCeiling, "roof-top", DEPTH_IN, 4, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN)).toBe(0);
    const nearCeiling = tile(48, GABLE_PANEL_MAX_HEIGHT_IN - 2, GABLE_PANEL_MAX_HEIGHT_IN - 2);
    expect(gableTileRoofTopLiftIn(nearCeiling, "roof-top", DEPTH_IN, 4, EAVE_IN, GABLE_PANEL_MAX_HEIGHT_IN)).toBe(2);
    /* Which is exactly the point: the clamped height still builds. */
    const localIn = nearCeiling.leftEdgeHeightIn + 2 - EAVE_IN;
    expect(() => buildGablePanelMembers(48, DEPTH_IN, localIn, localIn, false)).not.toThrow();
  });
});

/**
 * ⚠ **A WINDOW IN A SHORT GABLE TILE USED TO TAKE THE WHOLE PAGE.**
 *
 * The 3D view capped the gable above a gable window at
 * `max(0, localHeight - roTopZIn)` per edge, where `roTopZIn` is the window's
 * sill plus its height — a number with no relation to how tall the tile is.
 * In a short tile both edges clamp to 0, and `buildGablePanelMembers` refuses
 * a panel of no height by THROWING, inside the render.
 */
describe("⚠ the gable cap above a gable window", () => {
  const MIN = GABLE_PANEL_MIN_HEIGHT_IN;
  const DEPTH_IN = 15.5;

  it("reports no cap when the window's head reaches the roofline on both edges", () => {
    /* A 30in tile with a 36in sill and a 24in window: the head is at 60in,
       30in of it above the tile's own tallest edge. */
    expect(gableWindowCapHeightsIn(30, 20, 60, MIN)).toEqual({ kind: "none", exceedsRooflineIn: 30 });
  });

  it("⚠ and that is exactly the case that threw, so the two agree", () => {
    const leftLocalIn = 30;
    const rightLocalIn = 20;
    const roTopZIn = 60;
    /* What the old call site computed... */
    const oldLeftIn = Math.max(0, leftLocalIn - roTopZIn);
    const oldRightIn = Math.max(0, rightLocalIn - roTopZIn);
    expect({ oldLeftIn, oldRightIn }).toEqual({ oldLeftIn: 0, oldRightIn: 0 });
    /* ...and what the builder does with it. This is the page going down. */
    expect(() => buildGablePanelMembers(24, DEPTH_IN, oldLeftIn, oldRightIn, false)).toThrow(
      /reaches the 1.5in it needs/,
    );
    /* The helper refuses to ask the question instead. */
    expect(gableWindowCapHeightsIn(leftLocalIn, rightLocalIn, roTopZIn, MIN).kind).toBe("none");
  });

  it("builds the cap when the window fits, and the builder accepts it", () => {
    /* A 96in tile, 36in sill, 24in window: 36in of gable above the head on
       the tall edge and 24in on the short one. */
    const cap = gableWindowCapHeightsIn(96, 84, 60, MIN);
    expect(cap).toEqual({ kind: "cap", leftIn: 36, rightIn: 24 });
    /* The guard and the builder have to agree about what is buildable, or one
       of them is deciding on its own. */
    if (cap.kind !== "cap") throw new Error("unreachable");
    expect(() => buildGablePanelMembers(48, DEPTH_IN, cap.leftIn, cap.rightIn, false)).not.toThrow();
  });

  it("⚠ keeps a cap that only ONE edge can carry — a triangle is a real part", () => {
    /* The short edge lands on the roofline and the tall edge still has 10in.
       `buildGablePanelMembers` refuses on the TALLER edge only, by design:
       *"We can take little gable end panels all the way to the end."* */
    const cap = gableWindowCapHeightsIn(70, 55, 60, MIN);
    expect(cap).toEqual({ kind: "cap", leftIn: 10, rightIn: 0 });
    if (cap.kind !== "cap") throw new Error("unreachable");
    expect(() => buildGablePanelMembers(48, DEPTH_IN, cap.leftIn, cap.rightIn, false)).not.toThrow();
  });

  it("⚠ distinguishes a window that LANDS on the roofline from one standing THROUGH it", () => {
    /* Both produce no cap, and a bare clamp cannot tell them apart — which is
       why the refusal carries the figure. Landing exactly on it is fine; 4in
       through it is a part that does not fit, and nobody reports that yet. */
    expect(gableWindowCapHeightsIn(60, 48, 60, MIN)).toEqual({ kind: "none", exceedsRooflineIn: 0 });
    expect(gableWindowCapHeightsIn(96, 84, 100, MIN)).toEqual({ kind: "none", exceedsRooflineIn: 4 });
  });
});

describe("gableWindowFit — the panel comes first (Tommy, 2026-11-19)", () => {
  /* > "gable windows on a shed rectangle (tiny house) seem to be like drawn
     > right, but theres an obvious gap. the tilted part should be flush with
     > the top of the roof line like all the other gable panels and the window
     > RO space should be under it with no sill." */

  it("⚠ measures the SHORT edge, which is the whole correction", () => {
    /* The real Tiny House tile that produced the gap: 60.9in at its tall edge,
       51.2in at its short one. Sized off the tall edge a 48in window leaves
       12.9in / 3.2in — flush, but 3.2in is not a panel. */
    const fit = gableWindowFit(60.9, 51.2, 48);
    expect(fit.fits).toBe(true);
    expect(fit.shrunk).toBe(true);
    expect(fit.roTopZIn).toBeCloseTo(51.2 - GABLE_WINDOW_MIN_CAP_HEIGHT_IN, 9);
    /* The SHORT edge gets exactly the minimum; the tall edge gets more. */
    expect(Math.min(fit.capLeftIn, fit.capRightIn)).toBeCloseTo(GABLE_WINDOW_MIN_CAP_HEIGHT_IN, 9);
    expect(Math.max(fit.capLeftIn, fit.capRightIn)).toBeCloseTo(60.9 - 35.2, 9);
  });

  it("⚠ never lets the short edge fall below the minimum, over the whole slope", () => {
    /* A sweep rather than a case: every tile a 4:12 shed on a 16ft depth can
       produce, at the real 18.4in tile width (a 1/3 fall across the tile). */
    for (let tallIn = 1; tallIn <= 66.25; tallIn += 0.25) {
      const shortIn = Math.max(0, tallIn - 18.4 / 3);
      const fit = gableWindowFit(tallIn, shortIn, 48);
      if (!fit.fits) {
        expect(shortIn).toBeLessThanOrEqual(GABLE_WINDOW_MIN_CAP_HEIGHT_IN);
        continue;
      }
      expect(Math.min(fit.capLeftIn, fit.capRightIn)).toBeGreaterThanOrEqual(
        GABLE_WINDOW_MIN_CAP_HEIGHT_IN - 1e-9,
      );
      /* And the panel is always FLUSH: cap + opening is the roofline exactly. */
      expect(fit.roTopZIn + fit.capLeftIn).toBeCloseTo(tallIn, 9);
      expect(fit.roTopZIn + fit.capRightIn).toBeCloseTo(shortIn, 9);
      expect(fit.roTopZIn).toBeGreaterThan(0);
    }
  });

  it("leaves a tall tile's window at its full requested height", () => {
    const fit = gableWindowFit(120, 110, 48);
    expect(fit.shrunk).toBe(false);
    expect(fit.roTopZIn).toBe(48);
    expect(Math.min(fit.capLeftIn, fit.capRightIn)).toBeCloseTo(62, 9);
  });

  it("⚠ refuses a tile with no room under the panel, rather than returning 0", () => {
    const fit = gableWindowFit(20, GABLE_WINDOW_MIN_CAP_HEIGHT_IN, 48);
    expect(fit.fits).toBe(false);
    expect(fit.why).toContain("No window fits here");
  });

  it("⚠ the seeder's threshold is the panel PLUS a real opening, not 1.5in", () => {
    /* The old guard was `windowHeight + GABLE_PANEL_MIN_HEIGHT_IN`, and that
       constant is two sheets of plywood with nothing between them. */
    expect(GABLE_WINDOW_MIN_TILE_RISE_IN).toBe(
      GABLE_WINDOW_MIN_RO_HEIGHT_IN + GABLE_WINDOW_MIN_CAP_HEIGHT_IN,
    );
    expect(GABLE_WINDOW_MIN_CAP_HEIGHT_IN).toBeGreaterThan(GABLE_PANEL_MIN_HEIGHT_IN);
    /* A tile exactly at the threshold must actually fit a window at the
       minimum opening — a threshold that admits a tile the fit then refuses
       would be two rules disagreeing again. */
    const edge = gableWindowFit(GABLE_WINDOW_MIN_TILE_RISE_IN, GABLE_WINDOW_MIN_TILE_RISE_IN, 48);
    expect(edge.fits).toBe(true);
    expect(edge.roTopZIn).toBeCloseTo(GABLE_WINDOW_MIN_RO_HEIGHT_IN, 9);
  });
});
