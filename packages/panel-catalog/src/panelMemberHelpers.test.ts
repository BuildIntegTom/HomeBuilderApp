import { describe, expect, it } from "vitest";
import { buildStandardPanelMembers } from "./standardPanelMembers";
import type { PanelMember, PanelSpacePoint2D, PlanSpacePoint2D } from "./componentSchema";
import {
  BOX_FACES,
  braceLongestEdgeIn,
  buildHeaderTrussWebBraces,
  buildNailer,
  buildTrussWebBraces,
  computeBraceEndCutAngleDeg,
  formatPlySpecLabel,
  GIRT_WEB_PLY_SPEC,
  PLATE_2X4_THICKNESS_IN,
  SKIN_PLY_SPEC,
  computeBraceTrapezoidCornersIn,
  computeHeaderBraceTrapezoidCornersIn,
  computePlywoodAreaSqFt,
  computeTrussWebAngleDeg,
  computeTrussWebPeakCount,
  describeBraceEndCuts,
  boxXExtentFieldOf,
  memberBoxSizeIn,
  memberFaceIndices,
  memberLocalCornersIn,
  PLATE_2X4_WIDTH_IN,
  SKIN_THICKNESS_IN,
  type HeaderBraceEndTarget,
} from "./panelMemberHelpers";

/** Shoelace signed area (x2) of a 4-point polygon — positive means CCW. */
function signedArea2x(corners: readonly PanelSpacePoint2D[]): number {
  let sum = 0;
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i]!;
    const next = corners[(i + 1) % corners.length]!;
    sum += c.xIn * next.zIn - next.xIn * c.zIn;
  }
  return sum;
}

function dist(a: PanelSpacePoint2D, b: PanelSpacePoint2D): number {
  return Math.hypot(b.xIn - a.xIn, b.zIn - a.zIn);
}

describe("computePlywoodAreaSqFt", () => {
  it("sums only plywood members at the requested thickness", () => {
    const members = buildStandardPanelMembers(40, 15.5, 120, false);
    const threeQuarterSqFt = computePlywoodAreaSqFt(members, 0.75);
    const halfSqFt = computePlywoodAreaSqFt(members, 0.5);

    const expectedThreeQuarter = members
      .filter((m) => m.material === "plywood" && m.actualDimsIn.thicknessIn === 0.75)
      .reduce((sum, m) => sum + (m.actualDimsIn.widthIn * m.actualDimsIn.lengthIn) / 144, 0);
    expect(threeQuarterSqFt).toBeCloseTo(expectedThreeQuarter, 6);
    expect(threeQuarterSqFt).toBeGreaterThan(0); // 2 skins
    expect(halfSqFt).toBeGreaterThan(0); // 2 girt webs
    expect(halfSqFt).not.toBeCloseTo(threeQuarterSqFt, 1);
  });

  it("returns 0 when no plywood member matches the thickness", () => {
    const members = buildStandardPanelMembers(40, 15.5, 120, false);
    expect(computePlywoodAreaSqFt(members, 3)).toBe(0);
  });

  it("returns 0 for an empty member list", () => {
    expect(computePlywoodAreaSqFt([], 0.75)).toBe(0);
  });
});

describe("computeTrussWebPeakCount / computeTrussWebAngleDeg", () => {
  it("uses 1 peak when a single peak already clears the 30deg minimum", () => {
    // A 36in-wide, 18in-rise door header: half-width 18, rise 18 -> 45deg with 1 peak.
    const n = computeTrussWebPeakCount(36, 18);
    expect(n).toBe(1);
    expect(computeTrussWebAngleDeg(36, 18, n)).toBeCloseTo(45, 6);
  });

  it("needs more peaks as width grows for a fixed rise, to keep every web >= 30deg", () => {
    const rise = 12;
    const narrow = computeTrussWebPeakCount(36, rise);
    const wide = computeTrussWebPeakCount(120, rise);
    expect(wide).toBeGreaterThan(narrow);
    expect(computeTrussWebAngleDeg(120, rise, wide)).toBeGreaterThanOrEqual(30 - 1e-6);
  });

  /**
   * ⚠ **This test used to assert the bug.** It read:
   *
   *     it("never returns fewer than 1 peak even for a very short rise", () =>
   *       expect(computeTrussWebPeakCount(200, 0.001)).toBeGreaterThanOrEqual(1));
   *
   * which passed, because the answer was **57,735 peaks** in a 200in header.
   * It was written to guard the FLOOR and never asked about the ceiling, so a
   * near-zero rise looked tested while being unbounded — and at a rise of
   * exactly zero the same expression is `Infinity`, which hung the browser
   * tab until the heap died (found 2026-11-14 by sweeping panel heights).
   *
   * Both halves of the real contract are asserted now.
   */
  it("gives no web at all when the gap is thinner than a brace board", () => {
    // The hang itself: a rise of exactly 0, which divided.
    expect(computeTrussWebPeakCount(200, 0)).toBe(0);
    // And the absurd-but-finite neighbourhood it sat in.
    expect(computeTrussWebPeakCount(200, 0.001)).toBe(0);
    expect(computeTrussWebPeakCount(200, 1.49)).toBe(0);
    // A negative rise — a header shallower than its own chords — is refused
    // rather than built upside down, which `Math.max(1, n)` used to allow.
    expect(computeTrussWebPeakCount(200, -3)).toBe(0);
    expect(computeTrussWebPeakCount(200, Number.NaN)).toBe(0);
  });

  it("still never returns fewer than 1 peak once a brace board does fit", () => {
    expect(computeTrussWebPeakCount(200, PLATE_2X4_THICKNESS_IN)).toBeGreaterThanOrEqual(1);
    expect(computeTrussWebPeakCount(36, 18)).toBeGreaterThanOrEqual(1);
    expect(computeTrussWebPeakCount(400, 40)).toBeGreaterThanOrEqual(1);
  });
});

describe("computeBraceEndCutAngleDeg", () => {
  it("is 0deg (a plain square crosscut) for a perfectly vertical board", () => {
    expect(computeBraceEndCutAngleDeg(0)).toBe(0);
  });

  it("is 90deg (the cut plane runs parallel to the board's own length) for a perfectly flat board", () => {
    expect(computeBraceEndCutAngleDeg(90)).toBe(90);
  });

  it("equals the tilt magnitude regardless of which direction the board leans", () => {
    expect(computeBraceEndCutAngleDeg(42.3)).toBeCloseTo(42.3, 6);
    expect(computeBraceEndCutAngleDeg(-42.3)).toBeCloseTo(42.3, 6);
  });

  it("matches a real header brace's own tiltDeg (a level cut against the flat chord it lands on)", () => {
    const braces = buildTrussWebBraces(1, 36, 0, () => 18, 0.75, "web");
    const rise = braces.find((b) => b.memberId === "web_1_rise")!;
    // A 36in-wide, 18in-rise single-peak brace: half-width 18, rise 18 -> 45deg tilt.
    expect(computeBraceEndCutAngleDeg(rise.position.tiltDeg!)).toBeCloseTo(45, 6);
  });
});

describe("buildTrussWebBraces", () => {
  it("builds 2 braces per peak (rise + fall), all 2x4 diagonal members rotated 90deg", () => {
    const braces = buildTrussWebBraces(3, 90, 0, () => 20, 0.75, "web");
    expect(braces).toHaveLength(6);
    for (const b of braces) {
      expect(b.orientation).toBe("diagonal");
      expect(b.position.rotationDeg).toBe(90);
      expect(b.actualDimsIn.thicknessIn).toBeCloseTo(1.5, 6);
      expect(b.actualDimsIn.widthIn).toBeCloseTo(3.5, 6);
      expect(b.position.yIn).toBeCloseTo(0.75, 6);
    }
  });

  function endpoints(brace: PanelMember): { x: number; z: number }[] {
    const size = memberBoxSizeIn(brace);
    const tiltRad = (brace.position.tiltDeg! * Math.PI) / 180;
    const halfLen = size.zIn / 2;
    return [
      { x: brace.position.xIn + -Math.sin(tiltRad) * halfLen, z: brace.position.zIn + Math.cos(tiltRad) * halfLen },
      { x: brace.position.xIn - -Math.sin(tiltRad) * halfLen, z: brace.position.zIn - Math.cos(tiltRad) * halfLen },
    ];
  }

  it("flanks a small gap at an internal foot instead of pinching fall/rise to one shared point", () => {
    const braces = buildTrussWebBraces(3, 90, 0, () => 20, 0.75, "web");
    // rise_1: foot at x=0; fall_1 and rise_2 used to meet at the shared foot x=30 (90/3); fall_3 ends at x=90.
    const nearFoot = (p: { x: number; z: number }) => Math.abs(p.z) < 5; // the foot-side endpoint, near the bottom chord (z=0), not the peak (z=20)
    const fall1FootEnd = endpoints(braces.find((b) => b.memberId === "web_1_fall")!).find(nearFoot)!;
    const rise2FootEnd = endpoints(braces.find((b) => b.memberId === "web_2_rise")!).find(nearFoot)!;

    // Neither piece actually reaches the nominal shared foot (x=30) anymore — each stops
    // PEAK_GAP_IN/2 short of it, flanking a real gap instead.
    expect(fall1FootEnd.x).toBeLessThan(30);
    expect(rise2FootEnd.x).toBeGreaterThan(30);
    expect(rise2FootEnd.x - fall1FootEnd.x).toBeGreaterThan(0.5);
  });

  it("still touches the bottom chord exactly at the very first/last foot (no flanking against the continuous chord)", () => {
    const braces = buildTrussWebBraces(3, 90, 0, () => 20, 0.75, "web");
    const rise1 = endpoints(braces.find((b) => b.memberId === "web_1_rise")!);
    const fall3 = endpoints(braces.find((b) => b.memberId === "web_3_fall")!);
    expect(rise1.some((p) => Math.abs(p.x) < 1e-6 && Math.abs(p.z) < 1e-6)).toBe(true); // starts exactly at x=0
    expect(fall3.some((p) => Math.abs(p.x - 90) < 1e-6 && Math.abs(p.z) < 1e-6)).toBe(true); // ends exactly at x=90
  });

  it("flanks a small gap at a peak too (rise meeting its own fall)", () => {
    const braces = buildTrussWebBraces(1, 36, 0, () => 18, 0.75, "web");
    const nearPeak = (p: { x: number; z: number }) => Math.abs(p.z - 18) < 5;
    const risePeakEnd = endpoints(braces.find((b) => b.memberId === "web_1_rise")!).find(nearPeak)!;
    const fallPeakEnd = endpoints(braces.find((b) => b.memberId === "web_1_fall")!).find(nearPeak)!;
    expect(risePeakEnd.x).toBeLessThan(18); // short of the nominal peak (x=18)
    expect(fallPeakEnd.x).toBeGreaterThan(18);
    expect(fallPeakEnd.x - risePeakEnd.x).toBeGreaterThan(0.5);
  });

  it("follows a sloped top chord (gable-style) via topZAt", () => {
    const braces = buildTrussWebBraces(2, 40, 1, (x) => 1 + x * 0.5, 0.75, "web");
    // Peak 2 (further along X) should sit higher than peak 1, since topZAt rises with X.
    const peak1 = braces.find((b) => b.memberId === "web_1_rise")!;
    const peak2 = braces.find((b) => b.memberId === "web_2_rise")!;
    expect(peak2.position.zIn).toBeGreaterThan(peak1.position.zIn);
  });
});

describe("computeBraceTrapezoidCornersIn / braceLongestEdgeIn", () => {
  // A 45deg brace from (0,0) [plumb target x=0] to (10,10) [level target
  // z=10], board width 2 — hand-derived corners (see the module's own
  // test-authoring notes) confirm the "intersect against 2 planes"
  // algorithm and the closed-form cross-check L +- W/(2*ux*uz) agree.
  const L = Math.hypot(10, 10);

  it("both plumb corners land exactly on the plumb plane, both level corners exactly on the level plane", () => {
    const corners = computeBraceTrapezoidCornersIn(0, 0, 10, 10, 2, 0, 10);
    // corners[0]/corners[3] and corners[1]/corners[2] are one plumb/level
    // pair each in SOME order — self-normalizing winding can swap which
    // index holds which, so check by property (x==plumbX or z==levelX),
    // not by fixed index.
    const plumbCount = corners.filter((c) => Math.abs(c.xIn - 0) < 1e-6).length;
    const levelCount = corners.filter((c) => Math.abs(c.zIn - 10) < 1e-6).length;
    expect(plumbCount).toBe(2);
    expect(levelCount).toBe(2);
  });

  it("the 2 centerline-parallel edges match the closed-form cross-check L +- boardWidthIn/(2*ux*uz)", () => {
    const corners = computeBraceTrapezoidCornersIn(0, 0, 10, 10, 2, 0, 10);
    const ux = 10 / L;
    const uz = 10 / L;
    const expectedLonger = L + 2 / (2 * ux * uz);
    const expectedShorter = L - 2 / (2 * ux * uz);
    expect(braceLongestEdgeIn(corners)).toBeCloseTo(expectedLonger, 6);
    // The 2 opposite-edge pairs are {e01,e23} (the 2 centerline-parallel
    // long edges — one longer, one shorter, per the +-halfWidth offset)
    // and {e12,e30} (the true short bevel-cut end faces, close to the
    // board's own width) — braceLongestEdgeIn picks whichever pair has
    // the greater TOTAL length as "the long pair", then returns its
    // longer member. Confirm both members of that identified long pair
    // reproduce the closed-form longer/shorter split.
    const e01 = dist(corners[0], corners[1]);
    const e23 = dist(corners[2], corners[3]);
    const e12 = dist(corners[1], corners[2]);
    const e30 = dist(corners[3], corners[0]);
    const longPair = e01 + e23 > e12 + e30 ? [e01, e23] : [e12, e30];
    expect(Math.max(...longPair)).toBeCloseTo(expectedLonger, 6);
    expect(Math.min(...longPair)).toBeCloseTo(expectedShorter, 6);
    // The other pair is the true short bevel-cut faces — genuinely small,
    // nowhere near the centerline length.
    const shortPair = e01 + e23 > e12 + e30 ? [e12, e30] : [e01, e23];
    expect(Math.max(...shortPair)).toBeLessThan(L / 2);
  });

  it("always returns a positive (CCW) winding, for every stud-side/direction combination a bracing style can produce", () => {
    // The 4 sign combinations of (ux,uz) a chevron/hatch brace can ever
    // produce: upper-left("/"-ish), upper-right("\"-ish), lower-left,
    // lower-right (girt-to-plate in every direction).
    const configs: [number, number, number, number, number, number][] = [
      [0, 0, 10, 10, 0, 10], // ux>0, uz>0
      [10, 0, 0, 10, 10, 10], // ux<0, uz>0
      [10, 0, 0, -10, 10, -10], // ux<0, uz<0
      [0, 10, 10, 0, 0, 0], // ux>0, uz<0
    ];
    for (const [xA, zA, xB, zB, plumbX, levelZ] of configs) {
      const corners = computeBraceTrapezoidCornersIn(xA, zA, xB, zB, 2, plumbX, levelZ);
      expect(signedArea2x(corners)).toBeGreaterThan(0);
    }
  });

  it("degenerates gracefully to a thin sliver (not NaN) when boardWidthIn is 0", () => {
    const corners = computeBraceTrapezoidCornersIn(0, 0, 10, 10, 0, 0, 10);
    for (const c of corners) {
      expect(Number.isFinite(c.xIn)).toBe(true);
      expect(Number.isFinite(c.zIn)).toBe(true);
    }
  });

  it("boundaryXIn shifts the WHOLE level end inward so its long point lands exactly on the boundary, without shrinking the board's true width", () => {
    // xB=9 sits close enough to a boundary at X=10 that the raw (unshifted)
    // level corner on that side overshoots past it — the same real
    // overshoot buildDiagonalBraces hits near a panel's own true edge.
    const raw = computeBraceTrapezoidCornersIn(0, 0, 9, 10, 2, 0, 10);
    const rawLevel = raw.filter((c) => Math.abs(c.zIn - 10) < 1e-6);
    expect(rawLevel.some((c) => c.xIn > 10)).toBe(true); // confirms this case genuinely overshoots unfixed

    const corrected = computeBraceTrapezoidCornersIn(0, 0, 9, 10, 2, 0, 10, 10);
    const correctedLevel = corrected.filter((c) => Math.abs(c.zIn - 10) < 1e-6);
    expect(correctedLevel).toHaveLength(2);
    // The long point now lands exactly on the boundary...
    expect(correctedLevel.some((c) => Math.abs(c.xIn - 10) < 1e-6)).toBe(true);
    // ...neither corner overshoots past it...
    for (const c of correctedLevel) expect(c.xIn).toBeLessThanOrEqual(10 + 1e-9);
    // ...and the cut's own true width (both corners' X-spread) is
    // unchanged from the raw, unshifted computation — a rigid shift, not a
    // clamp that would shrink it.
    const rawWidthIn = Math.abs(rawLevel[0]!.xIn - rawLevel[1]!.xIn);
    const correctedWidthIn = Math.abs(correctedLevel[0]!.xIn - correctedLevel[1]!.xIn);
    expect(correctedWidthIn).toBeCloseTo(rawWidthIn, 6);
  });

  it("boundaryXIn always locks the long point to that exact X (Tommy's own spec), even when the raw computation would have landed short of it — not just when it overshoots", () => {
    // Same brace as the closed-form test above, whose widest raw level
    // corner is ~11.4 — well short of a boundary at 20. boundaryXIn is a
    // hard target (the "long point ending where the vertical stud and the
    // plate 2x4 runner intersect" — Tommy), not a clamp that only engages
    // on overshoot, so the corrected corner must land exactly on 20 here
    // too, with the true board width still preserved.
    const raw = computeBraceTrapezoidCornersIn(0, 0, 10, 10, 2, 0, 10);
    const rawLevel = raw.filter((c) => Math.abs(c.zIn - 10) < 1e-6);
    const rawWidthIn = Math.abs(rawLevel[0]!.xIn - rawLevel[1]!.xIn);

    const corrected = computeBraceTrapezoidCornersIn(0, 0, 10, 10, 2, 0, 10, 20);
    const correctedLevel = corrected.filter((c) => Math.abs(c.zIn - 10) < 1e-6);
    expect(correctedLevel.some((c) => Math.abs(c.xIn - 20) < 1e-6)).toBe(true);
    const correctedWidthIn = Math.abs(correctedLevel[0]!.xIn - correctedLevel[1]!.xIn);
    expect(correctedWidthIn).toBeCloseTo(rawWidthIn, 6);
  });
});

/** For a "simple" (non-self-intersecting) quad with vertices in perimeter
 * order, the 2 diagonals (0-2, 1-3) intersect each other inside the shape
 * — a self-intersecting ("bowtie") quad's diagonals, by the same indexing,
 * do NOT intersect (a pair of adjacent SIDES cross instead). */
function segmentsIntersect(p1: PanelSpacePoint2D, p2: PanelSpacePoint2D, p3: PanelSpacePoint2D, p4: PanelSpacePoint2D): boolean {
  function cross(o: PanelSpacePoint2D, a: PanelSpacePoint2D, b: PanelSpacePoint2D): number {
    return (a.xIn - o.xIn) * (b.zIn - o.zIn) - (a.zIn - o.zIn) * (b.xIn - o.xIn);
  }
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  return (d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0) ? ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0)) : false;
}

/** The 2 corners (of a 4-corner trapezoid) closest to a target point —
 * robust to `computeHeaderBraceTrapezoidCornersIn`'s own winding
 * normalization, which can shift which array index holds which end's
 * corners, unlike assuming a fixed index pairing. */
function closestTwo(corners: readonly PanelSpacePoint2D[], targetXIn: number, targetZIn: number): PanelSpacePoint2D[] {
  return [...corners]
    .sort((a, b) => Math.hypot(a.xIn - targetXIn, a.zIn - targetZIn) - Math.hypot(b.xIn - targetXIn, b.zIn - targetZIn))
    .slice(0, 2);
}

describe("computeHeaderBraceTrapezoidCornersIn", () => {
  it("meets an adjacent brace's own long points at the exact shared point (a miter joint) — Tommy: 'insides of their long points meet'", () => {
    // A 3-peak header, widthIn=90, rise=20 (segWidthIn=30, peaks at X=15,45,75).
    // fall_1 (peak0 -> footRight0) and rise_2 (footLeft1 -> peak1) share an
    // internal foot at (30,0), both ends genuine brace-to-brace miters —
    // otherDirXIn/ZIn computed the same way buildHeaderTrussWebBraces does.
    const fall1Target: HeaderBraceEndTarget = { kind: "miter", otherDirXIn: 15, otherDirZIn: 20 };
    const rise2Target: HeaderBraceEndTarget = { kind: "miter", otherDirXIn: -15, otherDirZIn: 20 };
    // The other (untested) end of each board — real miter targets
    // matching a genuine 3-peak header (fall1's own peak-end meets
    // rise_1; rise2's own peak-end meets fall_2), not an arbitrary
    // placeholder — a target physically unrelated to where a board's end
    // actually sits produces meaningless extrapolated geometry there,
    // which isn't what this test means to exercise.
    const fall1PeakTarget: HeaderBraceEndTarget = { kind: "miter", otherDirXIn: -15, otherDirZIn: -20 };
    const rise2PeakTarget: HeaderBraceEndTarget = { kind: "miter", otherDirXIn: 15, otherDirZIn: -20 };

    const fall1Corners = computeHeaderBraceTrapezoidCornersIn(15, 20, 30, 0, 3.5, fall1PeakTarget, fall1Target);
    const rise2Corners = computeHeaderBraceTrapezoidCornersIn(30, 0, 45, 20, 3.5, rise2Target, rise2PeakTarget);

    const fall1FootCorners = closestTwo(fall1Corners, 30, 0);
    const rise2FootCorners = closestTwo(rise2Corners, 30, 0);
    for (const c of fall1FootCorners) {
      const match = rise2FootCorners.some((r) => Math.abs(r.xIn - c.xIn) < 1e-6 && Math.abs(r.zIn - c.zIn) < 1e-6);
      expect(match).toBe(true);
    }
  });

  it("produces a valid, non-self-intersecting quad at the header's own outer corner (a plain level end, no plumb component)", () => {
    // A 36in-wide, 1-peak (door) header: rise 18 -> peak at (18,18), 45deg
    // tilt — the same reference geometry as the existing
    // computeTrussWebPeakCount test. rise_1's own foot (i=0) is the
    // header's own left outer corner — Tommy: "there are no plum[b] cuts on
    // headers... the trapezoid has parallel cuts that meet the top and
    // bottom chords" — so both its corners land exactly on levelZIn, no X
    // constraint at this level (buildHeaderTrussWebBraces clamps the
    // resulting X into the header's own [0,widthIn] afterward — see its
    // own overshoot regression test below).
    const peakEndTarget: HeaderBraceEndTarget = { kind: "miter", otherDirXIn: 18, otherDirZIn: -18 };
    const levelTarget: HeaderBraceEndTarget = { kind: "level", levelZIn: 0 };
    const corners = computeHeaderBraceTrapezoidCornersIn(0, 0, 18, 18, 3.5, levelTarget, peakEndTarget);

    for (const c of corners) {
      expect(Number.isFinite(c.xIn)).toBe(true);
      expect(Number.isFinite(c.zIn)).toBe(true);
    }
    const levelEndCorners = closestTwo(corners, 0, 0);
    for (const c of levelEndCorners) expect(c.zIn).toBeCloseTo(0, 6);
    expect(segmentsIntersect(corners[0], corners[2], corners[1], corners[3])).toBe(true);
  });

  it("lands the outer foot's outer edge flush on the INSIDE of the header's own plywood end cap, not the bare panel edge — Tommy: 'the points of the trapezoid braced piece should be 3/4in plywood depth on the x axis towards the center of the panel'", () => {
    // Same 36in-wide, 1-peak door header as above, built through the real
    // entry point (buildHeaderTrussWebBraces). The header's own end caps
    // (buildHeaderEndCaps) are a full-height SKIN_THICKNESS_IN-wide plywood
    // sheet at each of X=0/X=widthIn — a brace foot landing flush with the
    // bare edge cuts straight through that sheet. The boundary target is
    // therefore inset by SKIN_THICKNESS_IN on each side, using the same
    // "shift the reference point, not a raw corner" mechanism as the
    // boundary-overshoot fix below, so the board's true width is preserved
    // at whatever angle it tilts.
    const members = buildHeaderTrussWebBraces(1, 36, 0, 18, 1.5, "web");
    for (const m of members) {
      for (const c of m.position.trapezoidCornersIn!) {
        expect(c.xIn).toBeGreaterThanOrEqual(-1e-9);
        expect(c.xIn).toBeLessThanOrEqual(36 + 1e-9);
      }
    }
    // Every outer foot lands exactly on its own inset boundary (not a
    // vacuous check) — one at X=SKIN_THICKNESS_IN, one at X=36-SKIN_THICKNESS_IN.
    const allX = members.flatMap((m) => m.position.trapezoidCornersIn!.map((c) => c.xIn));
    expect(allX.some((x) => Math.abs(x - SKIN_THICKNESS_IN) < 1e-6)).toBe(true);
    expect(allX.some((x) => Math.abs(x - (36 - SKIN_THICKNESS_IN)) < 1e-6)).toBe(true);

    // ...and the cap at that boundary is the FULL board-width projection
    // (PLATE_2X4_WIDTH_IN / uz, matching the peak end's own already-correct
    // cap), not half of it (an earlier bug's fingerprint — see
    // HeaderBraceLevelTarget's own doc comment).
    const rise1 = members.find((m) => m.memberId === "web_1_rise")!;
    const leftCorners = closestTwo(rise1.position.trapezoidCornersIn!, SKIN_THICKNESS_IN, 0);
    const actualCapWidthIn = Math.abs(leftCorners[0]!.xIn - leftCorners[1]!.xIn);

    /* ⚠ **`uz` IS MEASURED OFF THE BOARD, and it used to be hardcoded as
       `Math.SQRT1_2` with a comment reading "45deg brace: dx=dz=18".** That was
       the direction of the line BEFORE either end's boundary shift moved it,
       and asserting against it was pinning the 2026-11-28 over-wide-brace bug
       rather than this test's own stated intent. BOTH of this brace's ends
       carry `boundaryXIn` (the foot at the end cap, the peak at the shared
       joint), so both shift inward and the board runs at ~35.7deg off plumb,
       not 45deg — see `computeHeaderBraceTrapezoidCornersIn`'s fixed-point note.

       The intent in the sentence above is unchanged and is what is checked:
       the cap is the FULL width projection, not half of it. It is just
       projected along the direction the board really runs. */
    const tc = rise1.position.trapezoidCornersIn!;
    const atFoot = closestTwo(tc, SKIN_THICKNESS_IN, 0);
    const atPeak = tc.filter((c) => !atFoot.includes(c));
    const mid = (a: PanelSpacePoint2D, b: PanelSpacePoint2D) => ({
      xIn: (a.xIn + b.xIn) / 2,
      zIn: (a.zIn + b.zIn) / 2,
    });
    const footMid = mid(atFoot[0]!, atFoot[1]!);
    const peakMid = mid(atPeak[0]!, atPeak[1]!);
    const uz = Math.abs(peakMid.zIn - footMid.zIn) / Math.hypot(peakMid.xIn - footMid.xIn, peakMid.zIn - footMid.zIn);
    expect(actualCapWidthIn).toBeCloseTo(PLATE_2X4_WIDTH_IN / uz, 6);
    /* And the half-of-it fingerprint this test was written to catch stays
       caught: half the projection would be ~2.15in, nowhere near. */
    expect(actualCapWidthIn).toBeGreaterThan(PLATE_2X4_WIDTH_IN);
    /* ⚠ The board being TRUE is the stronger claim, and it is the one the
       old expectation got wrong: perpendicular width is the stock, exactly. */
    expect(actualCapWidthIn * uz).toBeCloseTo(PLATE_2X4_WIDTH_IN, 9);
  });
});

describe("describeBraceEndCuts", () => {
  it("agrees with computeBraceEndCutAngleDeg's level/plumb split for a plain Braced-Panel-style trapezoid", () => {
    // A representative braced-panel brace: stud at x=1.5, girt at z=40;
    // plate at x=38.5 (40in-wide panel), z=100.
    const corners = computeBraceTrapezoidCornersIn(1.5, 40, 38.5, 100, 3.5, 1.5, 100);
    const [cutA, cutB] = describeBraceEndCuts(corners);
    const kinds = [cutA.kind, cutB.kind].sort();
    expect(kinds).toEqual(["level", "plumb"]);

    const centerX = (1.5 + 38.5) / 2;
    const centerZ = (40 + 100) / 2;
    const tiltDeg = (Math.atan2(-(1.5 - centerX), 40 - centerZ) * 180) / Math.PI;
    const expectedLevelDeg = computeBraceEndCutAngleDeg(tiltDeg);
    const expectedPlumbDeg = 90 - expectedLevelDeg;

    const levelCut = cutA.kind === "level" ? cutA : cutB;
    const plumbCut = cutA.kind === "plumb" ? cutA : cutB;
    expect(levelCut.angleDeg).toBeCloseTo(expectedLevelDeg, 6);
    expect(plumbCut.angleDeg).toBeCloseTo(expectedPlumbDeg, 6);
  });

  it("classifies a mitered (non-axis-aligned) end as 'angled', not plumb or level", () => {
    // 2 braces meeting at a 30/60-ish (non-axis-aligned) miter — the
    // resulting cut edge is neither purely vertical nor purely horizontal.
    const target: HeaderBraceEndTarget = { kind: "miter", otherDirXIn: 5, otherDirZIn: -1 };
    const placeholder: HeaderBraceEndTarget = { kind: "level", levelZIn: 0 };
    const corners = computeHeaderBraceTrapezoidCornersIn(0, 0, 10, 10, 3.5, placeholder, target);
    const [cutA, cutB] = describeBraceEndCuts(corners);
    // One end is the placeholder level cut, the other is the genuine
    // (non-axis-aligned) miter — at least one of the 2 should be "angled".
    expect([cutA.kind, cutB.kind]).toContain("angled");
  });
});

describe("buildHeaderTrussWebBraces", () => {
  it("builds 2 braces per peak, every one a true trapezoid with a finite tilt and positive longest edge", () => {
    const members = buildHeaderTrussWebBraces(3, 90, 0, 20, 1.5, "web");
    expect(members).toHaveLength(6);
    for (const m of members) {
      expect(m.position.trapezoidCornersIn).toBeDefined();
      expect(m.position.tiltDeg).toBeDefined();
      expect(Number.isFinite(m.position.tiltDeg!)).toBe(true);
      expect(m.actualDimsIn.lengthIn).toBeGreaterThan(0);
      expect(Number.isFinite(m.actualDimsIn.lengthIn)).toBe(true);
    }
  });

  it("meets every adjacent pair's long points at exactly ONE shared point per joint, with no gap and no overlap (unlike buildTrussWebBraces' own PEAK_GAP_IN retreat)", () => {
    // Regression test for the exact bug reported live: an earlier
    // (miter-based) version made BOTH boards land on the SAME 2-point
    // interval at a peak/internal foot — which sounds like "meeting" but
    // actually means both boards' solid bodies overlapped in a wedge right
    // at the joint (each board's own quadrilateral claimed the ENTIRE
    // shared interval as its own edge). The fix (level cuts, each with its
    // own boundaryXIn at the shared joint) instead gives each board just
    // ONE corner pinned to the joint's own X, with its OTHER corner
    // extending outward on its own side only — so the two boards' own
    // X-ranges are adjacent, touching at exactly one point, never
    // overlapping.
    const members = buildHeaderTrussWebBraces(2, 60, 0, 20, 1.5, "web");
    const byId = new Map(members.map((m) => [m.memberId, m]));
    const rise1 = byId.get("web_1_rise")!;
    const fall1 = byId.get("web_1_fall")!;
    const rise2 = byId.get("web_2_rise")!;
    const fall2 = byId.get("web_2_fall")!;

    // Peak 1 (X=15,Z=20): rise_1 and fall_1 meet there — exactly one
    // shared corner, not both of each board's own 2 corners.
    const rise1Peak = closestTwo(rise1.position.trapezoidCornersIn!, 15, 20);
    const fall1Peak = closestTwo(fall1.position.trapezoidCornersIn!, 15, 20);
    const sharedPeak = rise1Peak.filter((c) => fall1Peak.some((f) => Math.abs(f.xIn - c.xIn) < 1e-6 && Math.abs(f.zIn - c.zIn) < 1e-6));
    expect(sharedPeak).toHaveLength(1);
    expect(sharedPeak[0]!.xIn).toBeCloseTo(15, 6);
    // rise_1 (approaching from the left) never extends past the peak;
    // fall_1 (approaching from the right) never extends before it —
    // adjacent, non-overlapping X-ranges meeting exactly at X=15.
    expect(Math.max(...rise1Peak.map((c) => c.xIn))).toBeCloseTo(15, 6);
    expect(Math.min(...fall1Peak.map((c) => c.xIn))).toBeCloseTo(15, 6);

    // Internal foot between triangle 1 and 2 (X=30,Z=0): fall_1 and rise_2
    // meet there — same "exactly one shared point, adjacent ranges" shape.
    const fall1Foot = closestTwo(fall1.position.trapezoidCornersIn!, 30, 0);
    const rise2Foot = closestTwo(rise2.position.trapezoidCornersIn!, 30, 0);
    const sharedFoot = fall1Foot.filter((c) => rise2Foot.some((r) => Math.abs(r.xIn - c.xIn) < 1e-6 && Math.abs(r.zIn - c.zIn) < 1e-6));
    expect(sharedFoot).toHaveLength(1);
    expect(sharedFoot[0]!.xIn).toBeCloseTo(30, 6);
    expect(Math.max(...fall1Foot.map((c) => c.xIn))).toBeCloseTo(30, 6);
    expect(Math.min(...rise2Foot.map((c) => c.xIn))).toBeCloseTo(30, 6);

    // The header's own left/right outer ends are corner clips, flush to
    // X=SKIN_THICKNESS_IN / X=widthIn-SKIN_THICKNESS_IN — the INSIDE face of
    // the header's own plywood end cap (buildHeaderEndCaps), not the bare
    // panel edge itself (Tommy: "the points of the trapezoid braced piece
    // should be 3/4in plywood depth on the x axis towards the center of the
    // panel"). At this brace angle (2-peak/60in/rise 20), the board is wide
    // enough relative to its tilt that only ONE of its 2 long edges can
    // land exactly on that boundary without the OTHER overshooting past the
    // bottom chord's own face (Z<0) — a real limitation of a 4-corner prism
    // at a steep inside-corner angle (a true birdsmouth notch is out of
    // scope — see computeHeaderBraceTrapezoidCornersIn's own doc comment),
    // not a bug: the discarded edge falls back to a level cut instead of
    // overshooting. So the real guarantee checked here is "no overshoot,
    // and at least one edge is genuinely flush on the inset boundary"
    // rather than "both edges flush."
    const rise1Foot = closestTwo(rise1.position.trapezoidCornersIn!, SKIN_THICKNESS_IN, 0);
    for (const c of rise1Foot) expect(c.zIn).toBeGreaterThanOrEqual(-1e-6);
    expect(rise1Foot.some((c) => Math.abs(c.xIn - SKIN_THICKNESS_IN) < 1e-6)).toBe(true);

    const fall2Foot = closestTwo(fall2.position.trapezoidCornersIn!, 60 - SKIN_THICKNESS_IN, 0);
    for (const c of fall2Foot) expect(c.zIn).toBeGreaterThanOrEqual(-1e-6);
    expect(fall2Foot.some((c) => Math.abs(c.xIn - (60 - SKIN_THICKNESS_IN)) < 1e-6)).toBe(true);
  });

  it("does not affect buildTrussWebBraces (gable/classic-truss) — still plain tilted boxes, no trapezoidCornersIn", () => {
    const members = buildTrussWebBraces(2, 60, 0, () => 20, 1.5, "web");
    for (const m of members) {
      expect(m.position.trapezoidCornersIn).toBeUndefined();
      expect(m.position.tiltDeg).toBeDefined();
    }
  });
});

describe("buildNailer", () => {
  it("centers the nailer by default (offsetIn = 0)", () => {
    const nailer = buildNailer(40, 120);
    /* Half its 3.5in face — B30 lays the nailer flat. */
    expect(nailer.position.xIn).toBeCloseTo(40 / 2 - 3.5 / 2, 6);
  });

  it("⚠ lays the nailer FLAT: 3.5in out at the plasterer, 1.5in into the straw", () => {
    /* > *"A full height vertical should be 90 degrees plan view rotated - and
       > should only protrude into the panel it's 1.5in depth."* — Tommy,
       2026-11-05. The function's own note has said the 3.5in face points
       outward since the first version; until B30 the box did the opposite. */
    const box = memberBoxSizeIn(buildNailer(40, 120));
    expect(box).toEqual({ xIn: 3.5, yIn: 1.5, zIn: 115.5 });
  });

  it("slides the nailer by offsetIn from its centered position", () => {
    const centered = buildNailer(40, 120);
    const slid = buildNailer(40, 120, 6);
    expect(slid.position.xIn).toBeCloseTo(centered.position.xIn + 6, 6);
  });
});

describe("memberFaceIndices / plan-polygon prism members", () => {
  function polygonMember(ring: PlanSpacePoint2D[], overrides: Partial<PanelMember> = {}): PanelMember {
    return {
      memberId: "poly",
      material: "wire_mesh",
      speciesGrade: null,
      plySpec: null,
      nominalSize: null,
      actualDimsIn: { thicknessIn: 0.125, widthIn: 10, lengthIn: 10 },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0, planPolygonCornersIn: ring },
      role: "skin",
      qty: 1,
      ...overrides,
    };
  }

  /** Plan-space (X-Y) shoelace of a ring — the same normalization
   * `memberFaceIndices` does internally, recomputed here independently. */
  function planArea2x(ring: PlanSpacePoint2D[]): number {
    let sum = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      sum += a.xIn * b.yIn - b.xIn * a.yIn;
    }
    return sum;
  }

  const square: PlanSpacePoint2D[] = [
    { xIn: 0, yIn: 0 },
    { xIn: 10, yIn: 0 },
    { xIn: 10, yIn: 10 },
    { xIn: 0, yIn: 10 },
  ];
  /** An L, i.e. one genuinely reflex (concave) vertex at (5,5). */
  const lShape: PlanSpacePoint2D[] = [
    { xIn: 0, yIn: 0 },
    { xIn: 10, yIn: 0 },
    { xIn: 10, yIn: 5 },
    { xIn: 5, yIn: 5 },
    { xIn: 5, yIn: 10 },
    { xIn: 0, yIn: 10 },
  ];

  it("returns BOX_FACES verbatim for every member that has no plan polygon", () => {
    const plain = polygonMember(square, { position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 } });
    expect(memberFaceIndices(plain)).toBe(BOX_FACES);
    for (const m of buildStandardPanelMembers(40, 15.5, 120, false)) {
      expect(memberFaceIndices(m)).toBe(BOX_FACES);
    }
  });

  it("lets trapezoidCornersIn win when a member carries both (the builders must never set both)", () => {
    const trapezoid = computeBraceTrapezoidCornersIn(0, 0, 40, 60, 3.5, 0, 60);
    const both = polygonMember(square, {
      position: { xIn: 0, yIn: 1, zIn: 0, rotationDeg: 0, trapezoidCornersIn: trapezoid, planPolygonCornersIn: square },
    });
    expect(memberFaceIndices(both)).toBe(BOX_FACES);
    expect(memberLocalCornersIn(both)).toHaveLength(8);
  });

  it("extrudes a plan ring UPWARD from position.zIn by thicknessIn, treating ring Y as view-space depth", () => {
    const member = polygonMember(lShape, {
      position: { xIn: 0, yIn: 0, zIn: -3, rotationDeg: 0, planPolygonCornersIn: lShape },
    });
    const corners = memberLocalCornersIn(member);
    expect(corners).toHaveLength(12);
    // Bottom ring first, then the top ring — the i <-> i+n pairing the side
    // quads assume.
    lShape.forEach((p, i) => {
      expect(corners[i]).toEqual([p.xIn, -3, p.yIn]);
      expect(corners[i + lShape.length]).toEqual([p.xIn, -3 + 0.125, p.yIn]);
    });
  });

  it("does not add position.xIn/yIn to the ring — plan corners are already absolute", () => {
    const member = polygonMember(square, {
      position: { xIn: 100, yIn: 50, zIn: 0, rotationDeg: 0, planPolygonCornersIn: square },
    });
    const xs = memberLocalCornersIn(member).map(([x]) => x);
    expect(Math.max(...xs)).toBe(10);
  });

  it("emits n side quads plus n-2 triangles per cap, and never a face with more than 4 vertices", () => {
    for (const ring of [square, lShape]) {
      const faces = memberFaceIndices(polygonMember(ring));
      const n = ring.length;
      expect(faces.filter((f) => f.length === 4)).toHaveLength(n);
      expect(faces.filter((f) => f.length === 3)).toHaveLength(2 * (n - 2));
      for (const f of faces) expect(f.length).toBeLessThanOrEqual(4);
    }
  });

  it("references every corner index exactly once or more, always within 1..2n", () => {
    const faces = memberFaceIndices(polygonMember(lShape));
    const n = lShape.length;
    for (const f of faces) {
      for (const i of f) {
        expect(i).toBeGreaterThanOrEqual(1);
        expect(i).toBeLessThanOrEqual(2 * n);
      }
    }
    expect(new Set(faces.flat()).size).toBe(2 * n);
  });

  it("triangulates a concave ring into n-2 triangles whose areas sum to the ring's own area", () => {
    // Acceptance criterion for the ear clipper itself: the caps must cover
    // exactly the polygon, no more (which an overlapping fan would) and no
    // less (which a fan across a reflex vertex would).
    const faces = memberFaceIndices(polygonMember(lShape));
    const n = lShape.length;
    const bottomTris = faces.filter((f) => f.length === 3 && f.every((i) => i <= n));
    expect(bottomTris).toHaveLength(n - 2);
    let area = 0;
    for (const [a, b, c] of bottomTris) {
      const p = lShape[a! - 1]!;
      const q = lShape[b! - 1]!;
      const r = lShape[c! - 1]!;
      area += Math.abs((q.xIn - p.xIn) * (r.yIn - p.yIn) - (q.yIn - p.yIn) * (r.xIn - p.xIn)) / 2;
    }
    expect(area).toBeCloseTo(Math.abs(planArea2x(lShape)) / 2, 6);
    expect(area).toBeCloseTo(75, 6); // 10x10 minus the 5x5 bite
  });

  it("produces the same face count for a ring and its own reversal (winding self-normalizes)", () => {
    const forward = memberFaceIndices(polygonMember(lShape));
    const reversed = memberFaceIndices(polygonMember([...lShape].reverse()));
    expect(reversed).toHaveLength(forward.length);
    expect(planArea2x(lShape)).toBe(-planArea2x([...lShape].reverse()));
  });

  it("orients cap faces outward — bottom normals point down, top up — for either ring winding", () => {
    for (const ring of [lShape, [...lShape].reverse()]) {
      const member = polygonMember(ring);
      const corners = memberLocalCornersIn(member);
      const n = ring.length;
      for (const face of memberFaceIndices(member)) {
        if (face.length !== 3) continue;
        const [p, q, r] = face.map((i) => corners[i - 1]!);
        const u = [q![0] - p![0], q![1] - p![1], q![2] - p![2]];
        const v = [r![0] - p![0], r![1] - p![1], r![2] - p![2]];
        const normalY = u[2]! * v[0]! - u[0]! * v[2]!;
        const isTopCap = face.every((i) => i > n);
        expect(Math.sign(normalY)).toBe(isTopCap ? 1 : -1);
      }
    }
  });

  it("drops duplicate and collinear ring points rather than emitting zero-area cap triangles", () => {
    // A band boundary landing exactly on a footprint vertex produces both.
    const withNoise: PlanSpacePoint2D[] = [
      { xIn: 0, yIn: 0 },
      { xIn: 5, yIn: 0 }, // collinear midpoint
      { xIn: 10, yIn: 0 },
      { xIn: 10, yIn: 0 }, // exact duplicate
      { xIn: 10, yIn: 10 },
      { xIn: 0, yIn: 10 },
    ];
    const faces = memberFaceIndices(polygonMember(withNoise));
    expect(memberLocalCornersIn(polygonMember(withNoise))).toHaveLength(2 * withNoise.length);
    const bottomTris = faces.filter((f) => f.length === 3 && f.every((i) => i <= withNoise.length));
    expect(bottomTris).toHaveLength(2); // the clean square's 4-2, not 6-2
    let area = 0;
    for (const [a, b, c] of bottomTris) {
      const p = withNoise[a! - 1]!;
      const q = withNoise[b! - 1]!;
      const r = withNoise[c! - 1]!;
      area += Math.abs((q.xIn - p.xIn) * (r.yIn - p.yIn) - (q.yIn - p.yIn) * (r.xIn - p.xIn)) / 2;
    }
    expect(area).toBeCloseTo(100, 6);
  });

  it("returns no faces for a degenerate ring of fewer than 3 points", () => {
    const stub: PlanSpacePoint2D[] = [
      { xIn: 0, yIn: 0 },
      { xIn: 1, yIn: 1 },
    ];
    expect(memberFaceIndices(polygonMember(stub))).toEqual([]);
  });
});
describe("formatPlySpecLabel", () => {
  it("renders both real specs the way a reader (and an order) needs them", () => {
    expect(formatPlySpecLabel(SKIN_PLY_SPEC)).toBe("3/4in 5-ply CDX");
    expect(formatPlySpecLabel(GIRT_WEB_PLY_SPEC)).toBe("1/2in 3-ply CDX");
  });

  it("keeps the PLY COUNT, which is the part the two sheets differ on besides thickness", () => {
    // 5-ply against 3-ply. The Material Totals rows said neither, and whoever
    // orders sheets needs both.
    expect(formatPlySpecLabel(SKIN_PLY_SPEC)).toContain("5-ply");
    expect(formatPlySpecLabel(GIRT_WEB_PLY_SPEC)).toContain("3-ply");
  });

  it("passes an unrecognised spec through rather than throwing or dropping it", () => {
    expect(formatPlySpecLabel("1in_marine")).toBe("1in marine");
    expect(formatPlySpecLabel("")).toBe("");
  });
});

describe("⚠ which dims field is a member's extent ACROSS THE PANEL'S WIDTH", () => {
  /* `boxXExtentFieldOf` is the inverse of `memberBoxSizeIn`'s X case, and the
     roof's plan mitre uses it to SHORTEN a board across the width. If the two
     ever disagree, a cut writes a new size into a field the model does not
     read from — the piece changes on the cut list and not in the building, or
     the other way round, and no other gate can see it. So this checks the
     round trip over every orientation and rotation the mapping knows. */
  const ORIENTATIONS = ["flat", "horizontal", "vertical", "diagonal"] as const;
  const ROTATIONS = [0, 90, 180] as const;

  const member = (orientation: (typeof ORIENTATIONS)[number], rotationDeg: number): PanelMember => ({
    memberId: "m",
    material: "dimensional_lumber",
    speciesGrade: null,
    plySpec: null,
    nominalSize: "2x4",
    /* Three distinct values, so which one came back is unambiguous. */
    actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 96 },
    orientation,
    position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg },
    role: "stud",
    qty: 1,
  });

  it("names the field `memberBoxSizeIn` actually reads the X extent from", () => {
    for (const orientation of ORIENTATIONS) {
      for (const rotationDeg of ROTATIONS) {
        const m = member(orientation, rotationDeg);
        const label = `${orientation}/${rotationDeg}`;
        expect(m.actualDimsIn[boxXExtentFieldOf(m)], label).toBe(memberBoxSizeIn(m).xIn);
      }
    }
  });

  it("⚠ and rewriting that field is what moves the X extent — the whole point", () => {
    for (const orientation of ORIENTATIONS) {
      for (const rotationDeg of ROTATIONS) {
        const m = member(orientation, rotationDeg);
        const trimmed: PanelMember = {
          ...m,
          actualDimsIn: { ...m.actualDimsIn, [boxXExtentFieldOf(m)]: 7.25 },
        };
        expect(memberBoxSizeIn(trimmed).xIn, `${orientation}/${rotationDeg}`).toBe(7.25);
      }
    }
  });
});
