import { describe, expect, it } from "vitest";
import { buildStandardPanelMembers, buildStandardPanelSchema, computeStandardGirtRowCount } from "./standardPanelMembers";
import { MAX_STUD_SPACING_IN, centreNailerStudOccupiesNailerSpanIn, memberBoxSizeIn } from "./panelMemberHelpers";
import { overlappingMemberPairs } from "./memberPrism";
import { fabricationMinPanelWidthIn, standardPanelBom, standardPanelBomReferenceWidthIn } from "./data";

const WIDTH_IN = 40;
const DEPTH_IN = 15.5;
const HEIGHT_IN = 120;

function findMember(members: ReturnType<typeof buildStandardPanelMembers>, memberId: string) {
  const found = members.find((m) => m.memberId === memberId);
  if (!found) throw new Error(`member ${memberId} not found`);
  return found;
}

describe("buildStandardPanelMembers", () => {
  it("sizes the bottom/top skins to the full widthIn x depthIn footprint, stacked at the panel's bottom/top faces", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    const bottom = findMember(members, "bottom_plate_skin");
    expect(bottom.actualDimsIn).toEqual({ thicknessIn: 0.75, widthIn: DEPTH_IN, lengthIn: WIDTH_IN });
    expect(bottom.position).toEqual({ xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 });

    const top = findMember(members, "top_plate_skin");
    expect(top.actualDimsIn).toEqual({ thicknessIn: 0.75, widthIn: DEPTH_IN, lengthIn: WIDTH_IN });
    expect(top.position.zIn).toBeCloseTo(119.25, 6); // 120 - 0.75
  });

  it("insets bottom/top plate 2x4s 1.5in from each end, ext at the y=0 wythe and int at the far wythe", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    const bottomExt = findMember(members, "bottom_plate_2x4_ext");
    expect(bottomExt.actualDimsIn.lengthIn).toBeCloseTo(37, 6); // 40 - 2*1.5
    expect(bottomExt.position).toEqual({ xIn: 1.5, yIn: 0, zIn: 0.75, rotationDeg: 0 });

    const bottomInt = findMember(members, "bottom_plate_2x4_int");
    expect(bottomInt.position.yIn).toBeCloseTo(12, 6); // 15.5 - 3.5

    const topExt = findMember(members, "top_plate_2x4_ext");
    expect(topExt.position.zIn).toBeCloseTo(117.75, 6); // 120 - 0.75 - 1.5
  });

  it("places all 4 corner studs at the panel's 4 corners, spanning the full stud height between the skins", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    /* Corner posts only — a 4ft panel also carries centre nailer studs, which
       are the same role but stop at the plates rather than running the full
       height, and have their own test below. */
    const studs = members.filter((m) => m.memberId.startsWith("stud_corner_"));
    expect(studs).toHaveLength(4);
    for (const stud of studs) {
      expect(stud.actualDimsIn.lengthIn).toBeCloseTo(118.5, 6); // 120 - 2*0.75
      expect(stud.position.zIn).toBeCloseTo(0.75, 6);
    }
    const corners = studs.map((s) => ({ x: Math.round(s.position.xIn * 100) / 100, y: Math.round(s.position.yIn * 100) / 100 }));
    expect(corners).toEqual(
      expect.arrayContaining([
        { x: 0, y: 0 },
        { x: 38.5, y: 0 }, // 40 - 1.5
        { x: 0, y: 12 }, // 15.5 - 3.5
        { x: 38.5, y: 12 },
      ]),
    );
  });

  it("splits the stud span into 3 equal bays with 2 girt rows (2 bars flush to the stud doubles + 1 web resting on top)", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    const bars1 = members.filter((m) => m.role === "girt" && m.memberId.startsWith("girt_1_"));
    const bars2 = members.filter((m) => m.role === "girt" && m.memberId.startsWith("girt_2_"));
    expect(bars1).toHaveLength(2);
    expect(bars2).toHaveLength(2);

    // centerZ = 0.75 + studSpan*row/3; bar z (min-corner) = centerZ - 1.5/2
    // (bars are rolled 90deg "hotdog style" onto their 3.5in face — only
    // their 1.5in thickness is vertical now, not their 3.5in width).
    const bar1Left = findMember(members, "girt_1_bar_left");
    const bar1Right = findMember(members, "girt_1_bar_right");
    expect(bar1Left.position.zIn).toBeCloseTo(0.75 + 118.5 / 3 - 0.75, 6);
    expect(bar1Right.position.zIn).toBeCloseTo(bar1Left.position.zIn, 6);
    expect(bar1Left.actualDimsIn.lengthIn).toBeCloseTo(DEPTH_IN, 6); // spans the full depth
    // Each bar's OUTER edge is flush to its stud double's inner face,
    // extending inward by its own (now-rotated) 3.5in face.
    expect(bar1Left.position.xIn).toBeCloseTo(1.5, 6); // flush with the left stud pair's inner face
    expect(bar1Right.position.xIn).toBeCloseTo(WIDTH_IN - 1.5 - 3.5, 6); // flush with the right stud pair's inner face

    const bar2Left = findMember(members, "girt_2_bar_left");
    expect(bar2Left.position.zIn).toBeCloseTo(0.75 + (118.5 * 2) / 3 - 0.75, 6);

    // Web lies flat (Z=thickness), resting on top of both bars, overhanging
    // the stud-face span by 0.5in total.
    const girt1Web = findMember(members, "girt_1_web");
    expect(girt1Web.orientation).toBe("flat");
    expect(girt1Web.actualDimsIn.lengthIn).toBeCloseTo(WIDTH_IN - 3 + 0.5, 6); // 37.5
    expect(girt1Web.position.xIn).toBeCloseTo(1.5 - 0.25, 6); // 1.25
    expect(girt1Web.position.zIn).toBeCloseTo(bar1Left.position.zIn + 1.5, 6); // rests on top of the bars
  });

  it("omits the nailer when includeNailer is false, includes it centered on the exterior wythe when true", () => {
    const without = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    expect(without.find((m) => m.role === "nailer")).toBeUndefined();
    // 2 skins + 4 plate 2x4s + 4 corner studs + 4 girt bars + 2 girt webs,
    // plus 2 centre nailers now that the default panel is 4ft wide.
    expect(without).toHaveLength(18);

    /* ⚠ **RE-PINNED 2026-12-04, and the move is the whole point of
       `centreNailerStudOccupiesNailerSpanIn`.** This used to read the nailer
       back off a `WIDTH_IN` (40in) panel. 40in is TWO bays, so its middle is a
       bay boundary and a centre nailer stud already stands at exactly
       `WIDTH_IN / 2 - 1.75` — the optional nailer was being built on top of
       it, one confirmed-BOM board cut twice. The toggle now adds nothing at an
       even bay count, which this asserts below, and everything the rest of
       this test says about the nailer's own shape is still true and is read at
       a width where it is actually added. */
    expect(centreNailerStudOccupiesNailerSpanIn(WIDTH_IN)).toBe(true);
    expect(buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, true)).toHaveLength(18);

    const ODD_BAY_WIDTH_IN = 72; // three bays, so the middle falls inside one
    const withNailer = buildStandardPanelMembers(ODD_BAY_WIDTH_IN, DEPTH_IN, HEIGHT_IN, true);
    const nailer = findMember(withNailer, "nailer");
    expect(nailer.actualDimsIn.lengthIn).toBeCloseTo(115.5, 6); // 120 - 4.5 (deficit derived from the 120in reference)
    /* ⚠ **rotationDeg 90, and centred on 3.5in rather than 1.5in — B30.** A
       nailer LIES FLAT against the exterior face (Tommy, 2026-11-05: *"A full
       height vertical should be 90 degrees plan view rotated - and should only
       protrude into the panel it's 1.5in depth"*), which is what `buildNailer`'s
       own note claimed from the first version while the geometry stood the board
       on edge. So its wide face is the one across the panel's width, and
       centring it means offsetting by half of 3.5in. */
    /* ⚠ zIn 2.25, not 0.75 — B31. It stands ON the bottom plate, not on the
       skin: at 0.75 it ran straight through the plate 2x4 above it, which the
       overlap audit reported as `bottom_plate_2x4_ext x nailer`. His reference
       BOM has always cut this board at 115.5in on a 120in panel, which is
       exactly plate face to plate face — so the length was right all along and
       the position was not. */
    expect(nailer.position).toEqual({ xIn: ODD_BAY_WIDTH_IN / 2 - 1.75, yIn: 0, zIn: 2.25, rotationDeg: 90 });
    /* The point of the flip, measured where it bites: 1.5in into the straw
       whatever the stick, and the 3.5in face pointing out at the plasterer. */
    expect(memberBoxSizeIn(nailer)).toMatchObject({ xIn: 3.5, yIn: 1.5 });
    /* A 72in panel carries two centre nailer studs per wythe rather than one,
       so its bare count is 20 — and the nailer is the one board on top. */
    expect(buildStandardPanelMembers(ODD_BAY_WIDTH_IN, DEPTH_IN, HEIGHT_IN, false)).toHaveLength(20);
    expect(withNailer).toHaveLength(21);
  });

  it("stays parametric to a different selected width/depth (not hardcoded to the 48in x 15.5in reference)", () => {
    const members = buildStandardPanelMembers(48, 15.5, HEIGHT_IN, false);
    const bottomExt = findMember(members, "bottom_plate_2x4_ext");
    expect(bottomExt.actualDimsIn.lengthIn).toBeCloseTo(45, 6); // matches Panel Set 1's confirmed reference exactly at 48in
    const girt1Web = findMember(members, "girt_1_web");
    expect(girt1Web.actualDimsIn.lengthIn).toBeCloseTo(48 - 3 + 0.5, 6); // 45.5
  });

  it("keeps every member's footprint within the panel's own overall bounds", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, true);
    for (const m of members) {
      const size = memberBoxSizeIn(m);
      expect(m.position.xIn).toBeGreaterThanOrEqual(0);
      expect(m.position.xIn + size.xIn).toBeLessThanOrEqual(WIDTH_IN + 1e-6);
      expect(m.position.yIn).toBeGreaterThanOrEqual(0);
      expect(m.position.yIn + size.yIn).toBeLessThanOrEqual(DEPTH_IN + 1e-6);
      expect(m.position.zIn).toBeGreaterThanOrEqual(0);
      expect(m.position.zIn + size.zIn).toBeLessThanOrEqual(HEIGHT_IN + 1e-6);
    }
  });
});

describe("computeStandardGirtRowCount", () => {
  it("spawns 0 girts for a panel 36in or shorter (e.g. a short sill)", () => {
    expect(computeStandardGirtRowCount(20)).toBe(0);
    expect(computeStandardGirtRowCount(36)).toBe(0); // exactly 36 is not yet "more than 36"
  });

  it("spawns 1 girt once a panel is more than 36in tall", () => {
    expect(computeStandardGirtRowCount(37)).toBe(1);
    expect(computeStandardGirtRowCount(60)).toBe(1);
    expect(computeStandardGirtRowCount(72)).toBe(1); // exactly 72 is not yet "more than 72"
  });

  it("spawns 2 girts once a panel is more than 72in tall", () => {
    expect(computeStandardGirtRowCount(73)).toBe(2);
    expect(computeStandardGirtRowCount(100)).toBe(2);
  });

  it("keeps the confirmed fixed 2-row spec at/above the real Panel Set 1 standard height (120in), not the extrapolated formula", () => {
    expect(computeStandardGirtRowCount(120)).toBe(2);
    expect(computeStandardGirtRowCount(200)).toBe(2); // a taller-than-normal custom wall still uses the confirmed spec
  });

  it("the sill's own default height (32in) lands at 0 girts", () => {
    expect(computeStandardGirtRowCount(32)).toBe(0);
  });
});

describe("buildStandardPanelMembers at a short (sill-scale) height", () => {
  it("spawns no girt rows for a 32in-tall panel (Tommy's sill default)", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, 32, false);
    expect(members.filter((m) => m.role === "girt")).toHaveLength(0);
    expect(members.filter((m) => m.role === "girt_web")).toHaveLength(0);
  });

  it("spawns exactly 1 girt row for a 50in-tall panel", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, 50, false);
    expect(members.filter((m) => m.role === "girt_web")).toHaveLength(1);
  });

  it("still spawns the full 2 girt rows at the real 120in standard height", () => {
    const members = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    expect(members.filter((m) => m.role === "girt_web")).toHaveLength(2);
  });
});

describe("memberBoxSizeIn", () => {
  const dims = { thicknessIn: 1, widthIn: 2, lengthIn: 3 };
  const basePosition = { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 };

  it("maps flat -> (length, width, thickness)", () => {
    const m = { orientation: "flat" as const, actualDimsIn: dims, position: basePosition } as Parameters<typeof memberBoxSizeIn>[0];
    expect(memberBoxSizeIn(m)).toEqual({ xIn: 3, yIn: 2, zIn: 1 });
  });

  it("maps vertical -> (thickness, width, length)", () => {
    const m = { orientation: "vertical" as const, actualDimsIn: dims, position: basePosition } as Parameters<typeof memberBoxSizeIn>[0];
    expect(memberBoxSizeIn(m)).toEqual({ xIn: 1, yIn: 2, zIn: 3 });
  });

  it("maps horizontal + 90deg -> (thickness, length, width)", () => {
    const m = {
      orientation: "horizontal" as const,
      actualDimsIn: dims,
      position: { ...basePosition, rotationDeg: 90 },
    } as Parameters<typeof memberBoxSizeIn>[0];
    expect(memberBoxSizeIn(m)).toEqual({ xIn: 1, yIn: 3, zIn: 2 });
  });

  it("maps horizontal + 0deg -> (length, thickness, width)", () => {
    const m = { orientation: "horizontal" as const, actualDimsIn: dims, position: basePosition } as Parameters<typeof memberBoxSizeIn>[0];
    expect(memberBoxSizeIn(m)).toEqual({ xIn: 3, yIn: 1, zIn: 2 });
  });
});

describe("buildStandardPanelSchema", () => {
  it("wraps the members list with the shared component schema envelope", () => {
    const schema = buildStandardPanelSchema(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    expect(schema.componentType).toBe("panel");
    expect(schema.id).toBe("standard_panel");
    expect(schema.overallDimensions).toEqual({ heightIn: HEIGHT_IN, widthIn: WIDTH_IN, depthIn: DEPTH_IN });
    expect(schema.members.length).toBeGreaterThan(0);
  });

  it("flags a deviation note when the selected width differs from the confirmed 48in reference", () => {
    const atReference = buildStandardPanelSchema(48, DEPTH_IN, HEIGHT_IN, false);
    expect(atReference.notes).toEqual([]);

    const deviated = buildStandardPanelSchema(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    expect(deviated.notes).toHaveLength(1);
    expect(deviated.notes[0]!.type).toBe("deviation");
  });
});

describe("⚠ the centre nailer that lets a 4ft panel carry 2ft floors", () => {
  /* > *"I like the idea of 4' panels potentially getting a nailer stud of
     > different type of braced piece, allowing them to work with the floor and
     > roof panels and be 4'."* — Tommy, 2026-10-23

     A floor or roof panel carries its joists on its two side edges, so at the
     2ft module a seam lands every 24in. Without a stud at mid-panel, every
     other one of those seams would land on 4ft of top plate in bending. */

  it("a 4ft panel gets one pair; a 2ft panel needs none", () => {
    const wide = buildStandardPanelMembers(48, DEPTH_IN, HEIGHT_IN, false);
    expect(wide.filter((m) => m.memberId.startsWith("stud_centre_"))).toHaveLength(2);
    const narrow = buildStandardPanelMembers(24, DEPTH_IN, HEIGHT_IN, false);
    expect(narrow.filter((m) => m.memberId.startsWith("stud_centre_"))).toHaveLength(0);
  });

  it("⚠ no stud bay is ever wider than the floor module", () => {
    /* The property that matters, swept rather than spot-checked: whatever
       width a wall tiles to, a 24in floor seam always has a stud under it. */
    for (let widthIn = 24; widthIn <= 48; widthIn += 0.125) {
      const members = buildStandardPanelMembers(widthIn, DEPTH_IN, HEIGHT_IN, false);
      const xs = [
        0,
        /* ⚠ The stud's own CENTRE, read off its box rather than assumed. B31
           laid centre nailers flat, so they are 3.5in across the width where
           they used to be 1.5in — and a hard-coded half-width quietly measured
           the bays from the wrong line. */
        ...members
          .filter((m) => m.memberId.startsWith("stud_centre_") && m.memberId.endsWith("exterior"))
          .map((m) => m.position.xIn + memberBoxSizeIn(m).xIn / 2),
        widthIn,
      ].sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) {
        expect({ widthIn, bay: xs[i]! - xs[i - 1]! <= 24 + 1e-9 }).toEqual({ widthIn, bay: true });
      }
    }
  });

  it("⚠ it sits ON the bottom plate, unlike a corner post", () => {
    /* A corner post runs the full height because it stands outside the
       plates' span in x. A centre nailer lands mid-plate, so it stops at the
       plate faces — and until it did, it measurably occupied the same space
       as all four of them. */
    const members = buildStandardPanelMembers(48, DEPTH_IN, HEIGHT_IN, false);
    const nailer = members.find((m) => m.memberId === "stud_centre_1_exterior")!;
    const corner = members.find((m) => m.memberId === "stud_corner_1")!;
    expect(nailer.position.zIn).toBeCloseTo(2.25, 9);
    expect(corner.position.zIn).toBeCloseTo(0.75, 9);
    expect(nailer.actualDimsIn.lengthIn).toBeCloseTo(corner.actualDimsIn.lengthIn - 3, 9);
  });

  it("one on each wythe, so both faces have something to nail to", () => {
    const members = buildStandardPanelMembers(48, DEPTH_IN, HEIGHT_IN, false);
    const ext = members.find((m) => m.memberId === "stud_centre_1_exterior")!;
    const int = members.find((m) => m.memberId === "stud_centre_1_interior")!;
    expect(ext.position.yIn).toBe(0);
    /* ⚠ 1.5in, not 3.5in — B31 lays a centre nailer FLAT, so it reaches into
       the panel by its thickness and shows its 3.5in face at the wythe. */
    expect(int.position.yIn).toBeCloseTo(DEPTH_IN - 1.5, 9);
    expect(memberBoxSizeIn(ext)).toMatchObject({ xIn: 3.5, yIn: 1.5 });
    expect(ext.position.xIn).toBeCloseTo(int.position.xIn, 9);
  });
});

// ---------------------------------------------------------------------------
// The optional nailer was built ON TOP of the centre nailer stud — 2026-12-04
// ---------------------------------------------------------------------------
/**
 * ⚠ **One board, built twice, on the default 48in panel.** `buildNailer`
 * centres the optional nailer at `widthIn / 2`; `centreNailerStudSpansIn` puts
 * a stud at every interior bay boundary, and when the bay count is EVEN one of
 * those boundaries IS `widthIn / 2`. Same x, same wythe, same 115.5in cut,
 * same two plate faces — `overlappingMemberPairs` called it
 * `stud_centre_1_exterior x nailer`.
 *
 * See `centreNailerStudOccupiesNailerSpanIn` for the BOM evidence that it is
 * one board rather than two that happen to touch.
 */
describe("the optional nailer and the centre nailer stud are the same board", () => {
  const DEPTH = 15.5;
  const HEIGHT = 120;
  const baysFor = (widthIn: number) => Math.max(1, Math.ceil(widthIn / MAX_STUD_SPACING_IN - 1e-9));

  it("leaves NO overlapping members at any buildable width, with the toggle on", () => {
    const overlapping: number[] = [];
    for (let widthIn = Math.ceil(fabricationMinPanelWidthIn.value); widthIn <= 144; widthIn++) {
      if (overlappingMemberPairs(buildStandardPanelMembers(widthIn, DEPTH, HEIGHT, true)).length > 0) {
        overlapping.push(widthIn);
      }
    }
    // 46 of these collided before the fix, every one of them an even bay count.
    expect(overlapping).toEqual([]);
  });

  it("⚠ 12in and 13in still overlap, and they are BELOW the fabrication minimum", () => {
    /* Recorded rather than fixed, and it is a different defect: the pairs are
       `girt_N_bar_left/right x nailer`, not the centre stud — on a panel that
       narrow the girt's two end bars meet in the middle and the nailer sits
       inside them. Unreachable, because `fabricationMinPanelWidthIn` is 15.5in
       and confirmed, and 14in is already clean. Pinned so that lowering the
       minimum cannot walk into it silently. */
    expect(fabricationMinPanelWidthIn.value).toBe(15.5);
    for (const widthIn of [12, 13]) {
      const pairs = overlappingMemberPairs(buildStandardPanelMembers(widthIn, DEPTH, HEIGHT, true));
      expect(pairs.every((p) => p.includes("bar") && p.includes("nailer"))).toBe(true);
      expect(widthIn).toBeLessThan(fabricationMinPanelWidthIn.value);
    }
    expect(overlappingMemberPairs(buildStandardPanelMembers(14, DEPTH, HEIGHT, true))).toEqual([]);
  });

  it("drops the duplicate on EVEN bay counts and keeps a real extra vertical on ODD ones", () => {
    /* The rule stated as the difference it makes, so neither half can rot:
       at 48in (2 bays) the middle is a bay BOUNDARY and the stud is already
       there; at 72in (3 bays) the middle falls INSIDE a bay and the optional
       nailer is a genuine third vertical. */
    expect(baysFor(48)).toBe(2);
    expect(centreNailerStudOccupiesNailerSpanIn(48)).toBe(true);
    expect(buildStandardPanelMembers(48, DEPTH, HEIGHT, true).filter((m) => m.role === "nailer")).toEqual([]);

    expect(baysFor(72)).toBe(3);
    expect(centreNailerStudOccupiesNailerSpanIn(72)).toBe(false);
    const nailers72 = buildStandardPanelMembers(72, DEPTH, HEIGHT, true).filter((m) => m.role === "nailer");
    expect(nailers72).toHaveLength(1);
    expect(nailers72[0]!.position.xIn).toBe(34.25);
  });

  it("the toggle changes nothing it should not — a bare panel is untouched at every width", () => {
    for (let widthIn = 16; widthIn <= 144; widthIn += 1) {
      const bare = buildStandardPanelMembers(widthIn, DEPTH, HEIGHT, false);
      const withNailer = buildStandardPanelMembers(widthIn, DEPTH, HEIGHT, true);
      const extra = withNailer.length - bare.length;
      // Exactly one added board, or none — never two, which is what it was.
      expect({ widthIn, extra }).toEqual({ widthIn, extra: centreNailerStudOccupiesNailerSpanIn(widthIn) ? 0 : 1 });
    }
  });

  /**
   * ⚠ **A SEPARATE DISCREPANCY, recorded and deliberately NOT acted on.**
   *
   * `standardPanelBom` is `confirmed` and says `studs: qty 4` plus
   * `nailer: qty 1, optional`. The app builds **six** verticals on a 48in
   * panel — four corner studs and a centre nailer stud on EACH wythe — and it
   * builds all six whether the toggle is on or off.
   *
   * That is not this fix's doing and may well be right: the second centre stud
   * arrived with B31's ring girts and the one-vertical-grid work, both long
   * after Panel Set 1 was written, and *"load bears straight down"* wants a
   * landing on both faces. But a `confirmed` BOM and the geometry disagreeing
   * about a board count is Tommy's to settle, not something to quietly
   * reconcile in either direction. Pinned here so the disagreement is visible
   * and cannot drift further.
   */
  it("⚠ the confirmed BOM says 5 boards and the app builds 6 — his call, pinned", () => {
    expect(standardPanelBom.status).toBe("confirmed");
    expect(standardPanelBom.studs.qty).toBe(4);
    expect(standardPanelBom.nailer.qty).toBe(1);
    expect(standardPanelBom.nailer.optional).toBe(true);
    const verticalsAt48 = (includeNailer: boolean) =>
      buildStandardPanelMembers(standardPanelBomReferenceWidthIn, DEPTH, HEIGHT, includeNailer).filter(
        (m) => m.orientation === "vertical",
      );
    expect(verticalsAt48(false)).toHaveLength(6);
    expect(verticalsAt48(true)).toHaveLength(6);
    // And the two centre boards are the BOM's own 115.5in nailer cut, twice.
    const centres = verticalsAt48(true).filter((m) => m.memberId.startsWith("stud_centre_"));
    expect(centres.map((m) => m.actualDimsIn.lengthIn)).toEqual([standardPanelBom.nailer.lengthIn, standardPanelBom.nailer.lengthIn]);
  });
});
