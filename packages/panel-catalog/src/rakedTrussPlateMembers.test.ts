import { describe, expect, it } from "vitest";
import {
  RAKED_TRUSS_PLATE_PERPENDICULAR_HEIGHT_IN,
  buildRakedTrussPlateMembers,
  rakedTrussPlatePlumbHeightForPitchIn,
  rakedTrussPlatePlumbHeightIn,
  rakedTrussPlateRakeLengthIn,
  rakedTrussPlateTimberHpVolume,
  type RakedTrussPlateOptions,
} from "./rakedTrussPlateMembers";
import { slopedPlaneDipRad } from "./slopedTopBoard";
import { memberLocalCornersIn } from "./panelMemberHelpers";
import { overlappingMemberPairs } from "./memberPrism";
import { PLATE_2X4_THICKNESS_IN, SKIN_THICKNESS_IN } from "./panelMemberHelpers";
import type { PanelMember } from "./componentSchema";

/**
 * ⚠⚠ **HIS 2 1/4in IS PERPENDICULAR TO THE SLOPE, NOT PLUMB** — the thing
 * this file exists to pin.
 *
 * > *"Especially on tilted panel tops that in a 2 and 1/4 in is not
 * > necessarily plumb with the Earth height, but rather perpendicular off of
 * > the slant of the panel, correct? I would imagine there's a lot of
 * > complicated math and that would change the shape maybe of the roof
 * > panels."* — Tommy, 2026-12-07
 *
 * He is right, and this app has got that conversion wrong three separate
 * times (see `roofTopAboveRooflineIn`'s own doc for the other two). So these
 * tests measure the built SOLID — the planes its faces actually lie in — and
 * never the numbers that were handed in.
 *
 * ⚠ **It does NOT change the shape of the roof panels, and that is asserted
 * here too.** A plate of uniform perpendicular thickness translates the roof
 * plane parallel to itself, so every face stays parallel and nothing is
 * ripped. The test for "unripped" is exactly that: each board's two faces
 * have the SAME gradient in x and in y.
 */

const DEPTH_IN = 15.5;
const LENGTH_IN = 192;

const opts = (over: Partial<RakedTrussPlateOptions> = {}): RakedTrussPlateOptions => ({
  lengthIn: LENGTH_IN,
  depthIn: DEPTH_IN,
  leftTopIn: 40,
  rightTopIn: 40 + (LENGTH_IN * 4) / 12,
  crossRiseIn: 0,
  ...over,
});

/** The corner cloud in VIEW space: [along the wall, up, through the depth]. */
const cloud = (m: PanelMember) =>
  memberLocalCornersIn(m).map(([xIn, upIn, yIn]) => ({ xIn, upIn, yIn }));

/** Fit `up = a + b*x + c*y` through the TOP (or BOTTOM) face of a board, by
 *  taking the extreme corner in each (x, y) column and solving least squares
 *  on three independent columns. Returns the gradients, which is what
 *  "parallel to the plane" means. */
function facePlane(m: PanelMember, which: "top" | "bottom") {
  const byCol = new Map<string, { xIn: number; yIn: number; upIn: number }>();
  for (const p of cloud(m)) {
    const key = `${p.xIn.toFixed(6)}|${p.yIn.toFixed(6)}`;
    const seen = byCol.get(key);
    if (!seen || (which === "top" ? p.upIn > seen.upIn : p.upIn < seen.upIn)) byCol.set(key, p);
  }
  const pts = [...byCol.values()];
  expect(pts.length).toBeGreaterThanOrEqual(3);
  /* Solve with three points that are not collinear in plan. */
  const [p0] = pts;
  const p1 = pts.find((p) => Math.abs(p.xIn - p0!.xIn) > 1e-6)!;
  const p2 = pts.find(
    (p) => Math.abs(p.yIn - p0!.yIn) > 1e-6 && Math.abs(p.yIn - p1.yIn) > 1e-6,
  );
  const dUpDx = (p1.upIn - p0!.upIn) / (p1.xIn - p0!.xIn);
  const dUpDy = p2 ? (p2.upIn - p0!.upIn - dUpDx * (p2.xIn - p0!.xIn)) / (p2.yIn - p0!.yIn) : 0;
  const at = (xIn: number, yIn: number) =>
    p0!.upIn + dUpDx * (xIn - p0!.xIn) + dUpDy * (yIn - p0!.yIn);
  return { dUpDx, dUpDy, at };
}

const byId = (members: PanelMember[], id: string) => members.find((m) => m.memberId === id)!;

describe("⚠⚠ the raked truss plate — his 2026-12-07 spine over the gable row", () => {
  it("is his three boards and nothing else", () => {
    const members = buildRakedTrussPlateMembers(opts());
    expect(members.map((m) => m.memberId)).toEqual([
      "raked_truss_plate_skin",
      "raked_truss_plate_2x4_exterior",
      "raked_truss_plate_2x4_interior",
    ]);
    expect(byId(members, "raked_truss_plate_skin").material).toBe("plywood");
    for (const id of ["raked_truss_plate_2x4_exterior", "raked_truss_plate_2x4_interior"]) {
      expect(byId(members, id).nominalSize).toBe("2x4");
      expect(byId(members, id).orientation).toBe("diagonal");
    }
  });

  it("⚠ the assembly is 2 1/4in — and that is the PERPENDICULAR figure", () => {
    expect(RAKED_TRUSS_PLATE_PERPENDICULAR_HEIGHT_IN).toBeCloseTo(2.25, 9);
    expect(PLATE_2X4_THICKNESS_IN + SKIN_THICKNESS_IN).toBeCloseTo(2.25, 9);
  });

  for (const [pitchIn12, crossRiseIn] of [
    [4, 0],
    [4, 2.5],
    [2, 0],
    [6, 1.75],
    [12, 3],
    [0, 0],
  ] as const) {
    describe(`at ${pitchIn12}:12 with ${crossRiseIn}in of cross rise`, () => {
      const o = opts({
        rightTopIn: 40 + (LENGTH_IN * pitchIn12) / 12,
        crossRiseIn,
      });
      const members = buildRakedTrussPlateMembers(o);
      const rakeSlope = (o.rightTopIn - o.leftTopIn) / o.lengthIn;
      const crossSlope = crossRiseIn / DEPTH_IN;
      const dipRad = slopedPlaneDipRad(rakeSlope, crossSlope);
      const skin = byId(members, "raked_truss_plate_skin");

      it("⚠ the plywood cap's TOP face is the plane the roof lands on, through both quoted corners", () => {
        const top = facePlane(skin, "top");
        /* The two numbers handed in, at the EXTERIOR depth face. */
        expect(top.at(0, 0)).toBeCloseTo(o.leftTopIn, 6);
        expect(top.at(o.lengthIn, 0)).toBeCloseTo(o.rightTopIn, 6);
        /* And the cross rise, read across the depth rather than assumed. */
        expect(top.at(0, DEPTH_IN) - top.at(0, 0)).toBeCloseTo(crossRiseIn, 6);
      });

      it("⚠⚠ measured through the SOLID, the assembly is 2.250in perpendicular", () => {
        const top = facePlane(skin, "top");
        const under = facePlane(byId(members, "raked_truss_plate_2x4_exterior"), "bottom");
        /* Vertical separation at a shared plan point, converted back. */
        const verticalIn = top.at(24, 1.75) - under.at(24, 1.75);
        expect(verticalIn * Math.cos(dipRad)).toBeCloseTo(2.25, 6);
        /* The same figure the height function reports. */
        expect(verticalIn).toBeCloseTo(rakedTrussPlatePlumbHeightIn(dipRad), 6);
      });

      it("⚠ NOT RIPPED: every board's two faces are parallel to the plane", () => {
        for (const m of members) {
          const top = facePlane(m, "top");
          const bottom = facePlane(m, "bottom");
          expect(top.dUpDx).toBeCloseTo(bottom.dUpDx, 9);
          expect(top.dUpDx).toBeCloseTo(rakeSlope, 9);
          if (crossRiseIn !== 0) {
            expect(top.dUpDy).toBeCloseTo(bottom.dUpDy, 9);
            expect(top.dUpDy).toBeCloseTo(crossSlope, 9);
          }
        }
      });

      it("⚠ both 2x4s touch the cap's underside — not inside it, not hanging under it", () => {
        const underCap = facePlane(skin, "bottom");
        for (const id of ["raked_truss_plate_2x4_exterior", "raked_truss_plate_2x4_interior"]) {
          const plateTop = facePlane(byId(members, id), "top");
          const yIn = id.endsWith("exterior") ? 1.75 : DEPTH_IN - 1.75;
          expect(plateTop.at(60, yIn)).toBeCloseTo(underCap.at(60, yIn), 6);
        }
      });

      it("⚠ no overlapping members — his standing rule", () => {
        expect(overlappingMemberPairs(members)).toEqual([]);
      });
    });
  }

  it("⚠ the plumb cost per pitch — the table his question asks for", () => {
    const got = [0, 2, 4, 6, 8, 12].map((p) => ({
      p,
      plumbIn: Number(rakedTrussPlatePlumbHeightForPitchIn(p).toFixed(4)),
    }));
    expect(got).toEqual([
      { p: 0, plumbIn: 2.25 },
      { p: 2, plumbIn: 2.281 },
      { p: 4, plumbIn: 2.3717 },
      { p: 6, plumbIn: 2.5156 },
      { p: 8, plumbIn: 2.7042 },
      { p: 12, plumbIn: 3.182 },
    ]);
    /* A flat roof is the one case where perpendicular IS plumb. */
    expect(rakedTrussPlatePlumbHeightForPitchIn(0)).toBeCloseTo(2.25, 9);
    /* And it never costs LESS than its own thickness. */
    for (const { plumbIn } of got) expect(plumbIn).toBeGreaterThanOrEqual(2.25);
  });

  it("⚠ the two height functions agree, from a pitch and from a dip", () => {
    for (const p of [0, 2, 4, 6, 8, 12]) {
      const dip = slopedPlaneDipRad(p / 12, 0);
      expect(rakedTrussPlatePlumbHeightIn(dip)).toBeCloseTo(
        rakedTrussPlatePlumbHeightForPitchIn(p),
        9,
      );
    }
  });

  it("⚠ a box facet gets NO second bevel, and emits no far-depth quad at all", () => {
    for (const m of buildRakedTrussPlateMembers(opts({ crossRiseIn: 0 }))) {
      expect(m.position.trapezoidFarCornersIn).toBeUndefined();
    }
    for (const m of buildRakedTrussPlateMembers(opts({ crossRiseIn: 2.5 }))) {
      expect(m.position.trapezoidFarCornersIn).toBeDefined();
    }
  });

  it("⚠ the cavity is measured along the RAKE, not the plan length", () => {
    const o = opts({ rightTopIn: 40 + (LENGTH_IN * 4) / 12 });
    const rakeIn = rakedTrussPlateRakeLengthIn(o.lengthIn, o.leftTopIn, o.rightTopIn);
    expect(rakeIn).toBeCloseTo(Math.hypot(192, 64), 9);
    expect(rakeIn).toBeGreaterThan(o.lengthIn);
    const hp = rakedTrussPlateTimberHpVolume(o);
    /* 8 1/2in in a 15 1/2in wall — his own figure, via the level plate. */
    expect(hp.gapWidthIn).toBeCloseTo(8.5, 9);
    expect(hp.volumeFt3).toBeCloseTo((8.5 * 1.5 * rakeIn) / 1728, 9);
  });

  it("⚠⚠ UNRIPPED MEANS ONE CUT LENGTH: the cross bevel does NOT lengthen a board", () => {
    /* Measured, and it corrected my own expectation while writing this file.
       A ripped board's two depth faces are different lengths — that is what
       makes a compound cut have a long point. These boards are NOT ripped, so
       both faces are the same plane offset by a constant `crossSlope * y`,
       their top edges are translations of each other, and the rake-length
       `hypot(length, rise)` is identical on both.

       ⚠ **That is a real shop saving in his simplification, not a rounding
       coincidence**: however hard the facet is bevelled, the plate's boards
       are still one length off one setup. Assert it, so a future "improvement"
       that starts ripping them has to come past this line. */
    const flat = buildRakedTrussPlateMembers(opts({ crossRiseIn: 0 }));
    for (const crossRiseIn of [1, 3, 6]) {
      const bevelled = buildRakedTrussPlateMembers(opts({ crossRiseIn }));
      for (const m of bevelled) {
        expect(m.actualDimsIn.lengthIn).toBeCloseTo(
          byId(flat, m.memberId).actualDimsIn.lengthIn,
          9,
        );
      }
    }
    /* And it IS the rake length, not the plan length. */
    const o = opts();
    expect(byId(flat, "raked_truss_plate_skin").actualDimsIn.lengthIn).toBeCloseTo(
      rakedTrussPlateRakeLengthIn(o.lengthIn, o.leftTopIn, o.rightTopIn),
      6,
    );
  });
});
