import { describe, expect, it } from "vitest";
import { buildRectangleFootprint } from "./footprint";
import { buildOctagonFootprint } from "./octagon";
import { insertBumpOut } from "./bumpOut";
import { gableEndWallIdsFor, shedTallWallId, simpleRoofPlanes } from "./simpleRoofPlanes";
import { wallTopsOpenToRoof } from "./openWallTops";
import type { Footprint } from "./types";

/**
 * ⚠⚠ **TIER 3'S BUMP IN / BUMP OUT, measured 2026-11-29.**
 *
 * Two faults, both silent, both from the same cause — a roof plane is laid on
 * the BOUNDING BOX and a jogged plan is not its own bounding box:
 *
 * 1. `gableEndWallIdsFor` called every wall facing along the ridge a gable
 *    end, so a jog's two short returns made four. The app allows exactly two
 *    and insists they be opposite, so **no pitch resolved and the building
 *    got no roof at all** — measured in the browser: 0 roof panels, $38,250
 *    against $47,600 with one.
 * 2. Whatever the gable pair, a wall set back from the eave line has the roof
 *    going by overhead with nothing in between.
 */

const PITCH = 4;
const EAVE_FT = 10;
const MIN_IN = 1.5;

/** A 24 x 16 with a stretch of its north wall pushed out or pulled in. */
function jogged(depthFt: number): Footprint {
  const base = buildRectangleFootprint(24, 16);
  return insertBumpOut(base, base.walls[0]!.id, 6, 14.5, depthFt, new Set(base.corners.map((c) => c.id)))
    .footprint;
}

const closedSetFor = (fp: Footprint, form: "peaked" | "shed") => {
  const tall = form === "shed" ? shedTallWallId(fp, { form, pitchIn12: PITCH, eaveHeightFt: EAVE_FT }) : null;
  return new Set([...gableEndWallIdsFor(fp), ...(tall ? [tall] : [])]);
};
const roofOf = (fp: Footprint, form: "peaked" | "shed") =>
  simpleRoofPlanes(fp, { form, pitchIn12: PITCH, eaveHeightFt: EAVE_FT });

describe("⚠ the gable pair is the OUTERMOST pair, not every wall facing that way", () => {
  it("is unchanged on a plain rectangle and on an octagon", () => {
    expect(gableEndWallIdsFor(buildRectangleFootprint(24, 16))).toEqual(["BC", "DA"]);
    expect(gableEndWallIdsFor(buildOctagonFootprint(16, 16))).toEqual(["23", "67"]);
  });

  it("⚠⚠ returns TWO on a bumped plan, where it used to return four", () => {
    for (const depthFt of [5, -5]) {
      const fp = jogged(depthFt);
      /* Four walls face along the ridge: the two ends and the jog's two
         returns. Only the ends are at the extremes of the ridge axis. */
      const facing = fp.walls.filter((w) => ["12", "34", "56", "70"].includes(w.id));
      expect(facing.length).toBe(4);
      expect(gableEndWallIdsFor(fp)).toEqual(["56", "70"]);
    }
  });

  it("⚠ and a pitch therefore resolves, which is what gives the building a roof", () => {
    /* The app's rule: exactly two, and opposite. Four failed it, and a
       building with no resolved pitch is drawn, counted and PRICED with no
       roof at all. */
    expect(gableEndWallIdsFor(jogged(5))).toHaveLength(2);
  });
});

describe("⚠ a wall the roof passes over", () => {
  it("is nothing at all on a plain rectangle, peaked or shed", () => {
    const fp = buildRectangleFootprint(24, 16);
    for (const form of ["peaked", "shed"] as const) {
      expect(wallTopsOpenToRoof(fp, roofOf(fp, form), EAVE_FT, closedSetFor(fp, form), MIN_IN)).toEqual([]);
    }
  });

  it("⚠⚠ is four walls on a bump OUT, and the tallest is the jog's own return", () => {
    const fp = jogged(5);
    const open = wallTopsOpenToRoof(fp, roofOf(fp, "peaked"), EAVE_FT, closedSetFor(fp, "peaked"), MIN_IN);
    expect(open).toHaveLength(4);
    /* The jog is 5ft deep at 4:12, so the roof clears the main wall by
       5 x 4 / 12 = 1ft 8in = 20in. */
    expect(open[0]!.aboveEaveIn).toBeCloseTo(20, 6);
    /* Sorted worst first, so a report can lead with it. */
    for (let i = 1; i < open.length; i++) {
      expect(open[i - 1]!.aboveEaveIn).toBeGreaterThanOrEqual(open[i]!.aboveEaveIn);
    }
    /* And each one carries its own length, so a report can say how much. */
    for (const o of open) expect(o.lengthFt).toBeGreaterThan(0);
  });

  it("⚠ is the same story for a bump IN", () => {
    const fp = jogged(-5);
    const open = wallTopsOpenToRoof(fp, roofOf(fp, "peaked"), EAVE_FT, closedSetFor(fp, "peaked"), MIN_IN);
    expect(open.length).toBeGreaterThan(0);
    expect(open[0]!.aboveEaveIn).toBeCloseTo(20, 6);
  });

  it("grows with the pitch, because it is the roof's climb over the setback", () => {
    const fp = jogged(5);
    const closed = closedSetFor(fp, "peaked");
    const at = (pitchIn12: number) =>
      wallTopsOpenToRoof(
        fp,
        simpleRoofPlanes(fp, { form: "peaked", pitchIn12, eaveHeightFt: EAVE_FT }),
        EAVE_FT,
        closed,
        MIN_IN,
      )[0]!.aboveEaveIn;
    expect(at(4)).toBeCloseTo(20, 6);
    expect(at(8)).toBeCloseTo(40, 6);
    expect(at(12)).toBeCloseTo(60, 6);
  });

  /**
   * ⚠⚠ **AN OCTAGON HAS THE SAME SETBACK AND IT IS NOT A FAULT**, which is
   * the distinction the caller has to get right. Its chamfer facets stand
   * back from the bounding box too — but a MITERED shape gives every wall
   * with roof above it its own gable row, Tommy's *"some very unique gable
   * panels"*. So the octagon's walls arrive here already CLOSED, and the
   * function says nothing.
   */
  it("⚠ says nothing about an octagon once its own gable rows are counted as closed", () => {
    const fp = buildOctagonFootprint(16, 16);
    const roof = roofOf(fp, "peaked");
    /* What the app really passes on a mitered shape: every wall that got a
       row, which is every wall with roof above it. */
    const everyWallWithRoof = new Set(
      wallTopsOpenToRoof(fp, roof, EAVE_FT, new Set<string>(), MIN_IN).map((o) => o.wallId),
    );
    expect(everyWallWithRoof.size).toBeGreaterThan(0);
    expect(wallTopsOpenToRoof(fp, roof, EAVE_FT, everyWallWithRoof, MIN_IN)).toEqual([]);
  });

  it("says nothing when the roof itself was refused", () => {
    const fp = jogged(5);
    const refused = simpleRoofPlanes(fp, { form: "peaked", pitchIn12: -1, eaveHeightFt: EAVE_FT });
    expect(refused.refusal).not.toBeNull();
    expect(wallTopsOpenToRoof(fp, refused, EAVE_FT, new Set<string>(), MIN_IN)).toEqual([]);
  });

  it("⚠ honours the minimum, so a tolerance is not reported as a hole", () => {
    const fp = jogged(5);
    const roof = roofOf(fp, "peaked");
    const closed = closedSetFor(fp, "peaked");
    expect(wallTopsOpenToRoof(fp, roof, EAVE_FT, closed, MIN_IN).length).toBeGreaterThan(0);
    /* Nothing on this building clears its wall by more than 20in. */
    expect(wallTopsOpenToRoof(fp, roof, EAVE_FT, closed, 24)).toEqual([]);
  });
});
